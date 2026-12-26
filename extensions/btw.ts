/**
 * BTW side chat - asks focused questions without adding them to the main chat.
 *
 * /btw opens the side pane, /btw <question> opens it and asks immediately,
 * /btw inject folds a summary into the main chat, and /btw reset clears the
 * side thread. The side session uses the active model, starts with the main
 * conversation as context, and can use the read, bash, edit, and write tools.
 * Completed exchanges are persisted as custom session entries and restored on
 * reload; resetting the thread persists a reset marker.
 *
 * Credits: adapted from https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/btw.ts
 * (Apache-2.0). Behavioural and design deviations from that version:
 * - Side and summary requests use Pi 1.12's low-level Agent and
 *   ctx.modelRegistry.streamSimple(), sharing the active provider and auth
 *   runtime instead of relying on older createAgentSession assumptions.
 * - The capturing overlay occupies the right half of the screen at full height
 *   minus the footer row, rather than forming an 80% centered box, so the main
 *   chat remains visible.
 * - /btw reopens the existing thread without a continuation/reset prompt.
 *   Injection and reset are explicit command arguments, and closing the pane
 *   no longer opens another prompt.
 * - The complete transcript uses ScrollView with PageUp/PageDown and
 *   fullscreen mousewheel support instead of showing only the last six
 *   exchanges. Streaming follows the end only while the reader is there, and
 *   the typed draft survives closing and reopening the pane.
 */

import {
	Agent,
	type AgentEvent,
	type AgentMessage,
	type ThinkingLevel,
} from "@earendil-works/pi-agent-core";
import { type AssistantMessage, type TextContent, uuidv7 } from "@earendil-works/pi-ai";
import {
	buildSessionContext,
	convertToLlm,
	createCodingTools,
	type ExtensionAPI,
	type ExtensionCommandContext,
	type ExtensionContext,
	getMarkdownTheme,
	type KeybindingsManager,
	type Theme,
} from "@earendil-works/pi-coding-agent";
import {
	type Component,
	type Focusable,
	Input,
	Markdown,
	type OverlayHandle,
	ScrollView,
	type TUI,
	type TuiMouseEvent,
	type TuiMouseEventResult,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

const BTW_ENTRY_TYPE = "btw-thread-entry";
const BTW_RESET_TYPE = "btw-thread-reset";
const BTW_TOOL_NAMES = new Set(["read", "bash", "edit", "write"]);
const CURRENT_DATE_FOOTER_PATTERN =
	/\nCurrent date and time:[^\n]*(?:\nCurrent working directory:[^\n]*)?$/u;
const WORKING_DIRECTORY_FOOTER_PATTERN = /\nCurrent working directory:[^\n]*$/u;

const BTW_SYSTEM_PROMPT = [
	"You are BTW, a side-channel assistant embedded in the user's coding agent.",
	"You have access to the main conversation context — use it to give informed answers.",
	"Help with focused questions, planning, and quick explorations.",
	"Be direct and practical.",
].join(" ");

const BTW_SUMMARY_PROMPT =
	"Summarize this side conversation for handoff into the main conversation. Keep key decisions, findings, risks, and next actions. Output only the summary.";

type BtwDetails = {
	question: string;
	answer: string;
	timestamp: number;
	provider: string;
	model: string;
	thinkingLevel: ThinkingLevel;
	usage?: AssistantMessage["usage"];
};

type BtwResetDetails = {
	timestamp: number;
};

type OverlayRuntime = {
	handle?: OverlayHandle;
	refresh?: () => void;
	close?: () => void;
	finish?: () => void;
	setDraft?: (value: string) => void;
	closed?: boolean;
};

type SideSessionRuntime = {
	session: Agent;
	modelKey: string;
	unsubscribe: () => void;
};

type ToolCallInfo = {
	toolCallId: string;
	toolName: string;
	args: string;
	status: "running" | "done" | "error";
};

function stripDynamicSystemPromptFooter(systemPrompt: string): string {
	return systemPrompt
		.replace(CURRENT_DATE_FOOTER_PATTERN, "")
		.replace(WORKING_DIRECTORY_FOOTER_PATTERN, "")
		.trim();
}

function extractText(parts: AssistantMessage["content"]): string {
	return parts
		.filter((part): part is TextContent => part.type === "text")
		.map((part) => part.text)
		.join("\n")
		.trim();
}

function extractEventAssistantText(message: unknown): string {
	if (!message || typeof message !== "object") {
		return "";
	}

	const maybeMessage = message as { role?: unknown; content?: unknown };
	if (maybeMessage.role !== "assistant" || !Array.isArray(maybeMessage.content)) {
		return "";
	}

	return maybeMessage.content
		.filter((part): part is TextContent => {
			if (!part || typeof part !== "object") {
				return false;
			}
			const candidate = part as { type?: unknown; text?: unknown };
			return candidate.type === "text" && typeof candidate.text === "string";
		})
		.map((part) => part.text)
		.join("\n")
		.trim();
}

function getLastAssistantMessage(session: Agent): AssistantMessage | null {
	for (let index = session.state.messages.length - 1; index >= 0; index--) {
		const message = session.state.messages[index];
		if (message?.role === "assistant") {
			return message as AssistantMessage;
		}
	}

	return null;
}

function buildSeedMessages(ctx: ExtensionContext, thread: BtwDetails[]): AgentMessage[] {
	const seed: AgentMessage[] = [];

	try {
		const contextMessages = buildSessionContext(
			ctx.sessionManager.getEntries(),
			ctx.sessionManager.getLeafId(),
		).messages;
		seed.push(...contextMessages);
	} catch {
		// Ignore context seed failures and continue with an empty side thread.
	}

	for (const item of thread) {
		seed.push(
			{
				role: "user",
				content: [{ type: "text", text: item.question }],
				timestamp: item.timestamp,
			},
			{
				role: "assistant",
				content: [{ type: "text", text: item.answer }],
				provider: item.provider,
				model: item.model,
				api: ctx.model?.api ?? "openai-responses",
				usage: item.usage ?? {
					input: 0,
					output: 0,
					cacheRead: 0,
					cacheWrite: 0,
					totalTokens: 0,
					cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
				},
				stopReason: "stop",
				timestamp: item.timestamp,
			},
		);
	}

	return seed;
}

function formatThread(thread: BtwDetails[]): string {
	return thread
		.map((item) => `User: ${item.question.trim()}\nAssistant: ${item.answer.trim()}`)
		.join("\n\n---\n\n");
}

function notify(
	ctx: ExtensionContext | ExtensionCommandContext,
	message: string,
	level: "info" | "warning" | "error",
): void {
	if (ctx.hasUI) {
		ctx.ui.notify(message, level);
	}
}

function renderUserQuestion(question: string, width: number, theme: Theme): string[] {
	const prefix = theme.fg("accent", theme.bold("You: "));
	return question
		.trim()
		.split("\n")
		.flatMap((line, index) => {
			const content = `${index === 0 ? prefix : " ".repeat(5)}${line}`;
			const wrapped = wrapTextWithAnsi(content, Math.max(1, width));
			return wrapped.length > 0 ? wrapped : [""];
		});
}

export class BtwOverlay implements Component, Focusable {
	readonly capturesViewportInput = true;
	private readonly input: Input;
	private readonly tui: TUI;
	private readonly theme: Theme;
	private readonly keybindings: KeybindingsManager;
	private readonly getTranscript: (width: number, theme: Theme) => string[];
	private readonly getStatus: () => string;
	private readonly onSubmitCallback: (value: string) => void;
	private readonly onDismissCallback: () => void;
	private readonly onDraftChange: (value: string) => void;
	private readonly scrollView: ScrollView;
	private _focused = false;

	get focused(): boolean {
		return this._focused;
	}

	set focused(value: boolean) {
		this._focused = value;
		this.input.focused = value;
	}

	constructor(
		tui: TUI,
		theme: Theme,
		keybindings: KeybindingsManager,
		getTranscript: (width: number, theme: Theme) => string[],
		getStatus: () => string,
		onSubmit: (value: string) => void,
		onDismiss: () => void,
		onDraftChange: (value: string) => void,
	) {
		this.tui = tui;
		this.theme = theme;
		this.keybindings = keybindings;
		this.getTranscript = getTranscript;
		this.getStatus = getStatus;
		this.onSubmitCallback = onSubmit;
		this.onDismissCallback = onDismiss;
		this.onDraftChange = onDraftChange;

		const transcript: Component = {
			render: (width) => this.getTranscript(width, this.theme),
			invalidate: () => {},
		};
		this.scrollView = new ScrollView(transcript, { follow: "end", overscroll: "contain" });

		this.input = new Input();
		this.input.onSubmit = (value) => {
			this.onDraftChange(value);
			this.onSubmitCallback(value);
		};
		this.input.onEscape = () => {
			this.onDismissCallback();
		};
	}

	handleInput(data: string): void {
		if (this.keybindings.matches(data, "tui.select.cancel")) {
			this.onDismissCallback();
			return;
		}

		if (
			this.keybindings.matches(data, "tui.altScreen.pageUp") ||
			this.keybindings.matches(data, "tui.select.pageUp")
		) {
			this.scrollPage(-1);
			return;
		}
		if (
			this.keybindings.matches(data, "tui.altScreen.pageDown") ||
			this.keybindings.matches(data, "tui.select.pageDown")
		) {
			this.scrollPage(1);
			return;
		}

		this.input.handleInput(data);
		this.onDraftChange(this.input.getValue());
	}

	handleMouse(event: TuiMouseEvent): TuiMouseEventResult | undefined {
		if (event.type !== "wheel" || !event.wheelDelta) {
			return undefined;
		}

		this.scrollView.scrollBy(event.wheelDelta);
		this.tui.requestRender();
		return { handled: true };
	}

	setDraft(value: string): void {
		if (this.input.getValue() !== value) {
			this.input.setValue(value);
		}
		this.tui.requestRender();
	}

	getDraft(): string {
		return this.input.getValue();
	}

	invalidate(): void {
		this.input.invalidate();
		this.scrollView.invalidate();
	}

	private scrollPage(direction: -1 | 1): void {
		this.scrollView.scrollBy(direction * Math.max(1, this.scrollView.viewportHeight));
		this.tui.requestRender();
	}

	private frameLine(content: string, innerWidth: number): string {
		const truncated = truncateToWidth(content, innerWidth, "");
		const padding = Math.max(0, innerWidth - visibleWidth(truncated));
		return `${this.theme.fg("borderMuted", "│")}${truncated}${" ".repeat(padding)}${this.theme.fg("borderMuted", "│")}`;
	}

	private borderLine(innerWidth: number, edge: "top" | "bottom"): string {
		const left = edge === "top" ? "┌" : "└";
		const right = edge === "top" ? "┐" : "┘";
		return this.theme.fg("borderMuted", `${left}${"─".repeat(innerWidth)}${right}`);
	}

	render(width: number): string[] {
		const panelWidth = Math.max(1, Math.floor(width));
		const panelHeight = Math.max(1, this.tui.terminal.rows - 1);

		// There is not enough room for a frame on extremely narrow terminals. Keep
		// the transcript scrollable rather than emitting lines wider than requested.
		if (panelWidth < 3) {
			const transcript = this.scrollView.render(panelWidth);
			this.scrollView.updateLayout(transcript.length, panelHeight, () => this.tui.requestRender());
			const start = this.scrollView.scrollTop;
			return Array.from({ length: panelHeight }, (_, row) =>
				truncateToWidth(transcript[start + row] ?? "", panelWidth, ""),
			);
		}

		const innerWidth = panelWidth - 2;
		const chromeHeight = 9;
		const transcriptHeight = Math.max(0, panelHeight - chromeHeight);
		const transcript = this.scrollView.render(innerWidth);
		this.scrollView.updateLayout(transcript.length, transcriptHeight, () =>
			this.tui.requestRender(),
		);
		const scrollTop = this.scrollView.scrollTop;
		const visibleTranscript = transcript.slice(scrollTop, scrollTop + transcriptHeight);
		const transcriptPadding = Math.max(0, transcriptHeight - visibleTranscript.length);
		const status = this.getStatus();
		const inputLine = this.input.render(innerWidth)[0] ?? "";

		const lines = [
			this.borderLine(innerWidth, "top"),
			this.frameLine(this.theme.fg("accent", this.theme.bold(" BTW side chat ")), innerWidth),
			this.frameLine(
				this.theme.fg("dim", "Side conversation · PgUp/PgDn/wheel scroll · Esc closes"),
				innerWidth,
			),
			this.theme.fg("borderMuted", `├${"─".repeat(innerWidth)}┤`),
		];

		for (const line of visibleTranscript) {
			lines.push(this.frameLine(line, innerWidth));
		}
		for (let index = 0; index < transcriptPadding; index++) {
			lines.push(this.frameLine("", innerWidth));
		}

		lines.push(this.theme.fg("borderMuted", `├${"─".repeat(innerWidth)}┤`));
		lines.push(this.frameLine(this.theme.fg("warning", status), innerWidth));
		lines.push(
			`${this.theme.fg("borderMuted", "│")}${inputLine}${this.theme.fg("borderMuted", "│")}`,
		);
		lines.push(this.frameLine(this.theme.fg("dim", "Enter submit · Esc close"), innerWidth));
		lines.push(this.borderLine(innerWidth, "bottom"));

		return lines.slice(0, panelHeight);
	}
}

export default function (pi: ExtensionAPI) {
	let thread: BtwDetails[] = [];
	let threadGeneration = 0;
	let pendingQuestion: string | null = null;
	let pendingAnswer = "";
	let pendingError: string | null = null;
	let pendingToolCalls: ToolCallInfo[] = [];
	let sideBusy = false;
	let overlayStatus = "Ready";
	let overlayDraft = "";
	let overlayRuntime: OverlayRuntime | null = null;
	let activeSideSession: SideSessionRuntime | null = null;
	let overlayRefreshTimer: ReturnType<typeof setTimeout> | null = null;

	const mdTheme = getMarkdownTheme();

	function getModelKey(ctx: ExtensionContext): string {
		const model = ctx.model;
		return model ? `${model.provider}/${model.id}` : "none";
	}

	function renderMarkdownLines(text: string, width: number): string[] {
		if (!text) return [];
		try {
			const md = new Markdown(text, 0, 0, mdTheme);
			return [...md.render(width)];
		} catch {
			return text.split("\n").flatMap((line) => {
				const wrapped = wrapTextWithAnsi(line, Math.max(1, width));
				return wrapped.length > 0 ? wrapped : [""];
			});
		}
	}

	function formatToolArgs(toolName: string, args: unknown): string {
		if (!args || typeof args !== "object") return "";
		const values = args as Record<string, unknown>;
		switch (toolName) {
			case "bash":
				return typeof values.command === "string"
					? truncateToWidth(values.command.split("\n")[0] ?? "", 50, "…")
					: "";
			case "read":
			case "write":
			case "edit":
				return typeof values.path === "string" ? values.path : "";
			default: {
				const first = Object.values(values)[0];
				return typeof first === "string"
					? truncateToWidth(first.split("\n")[0] ?? "", 40, "…")
					: "";
			}
		}
	}

	function renderToolCallLines(toolCalls: ToolCallInfo[], theme: Theme, width: number): string[] {
		const lines: string[] = [];
		for (const toolCall of toolCalls) {
			const icon = toolCall.status === "running" ? "⚙" : toolCall.status === "error" ? "✗" : "✓";
			const color =
				toolCall.status === "error" ? "error" : toolCall.status === "done" ? "success" : "dim";
			const label = theme.fg(color, `${icon} `) + theme.fg("toolTitle", toolCall.toolName);
			const argsText = toolCall.args ? theme.fg("dim", ` ${toolCall.args}`) : "";
			lines.push(truncateToWidth(`  ${label}${argsText}`, width, ""));
		}
		return lines;
	}

	function getTranscriptLines(width: number, theme: Theme): string[] {
		try {
			return getTranscriptLinesInner(width, theme);
		} catch (error) {
			return [
				theme.fg(
					"error",
					`Render error: ${error instanceof Error ? error.message : String(error)}`,
				),
			];
		}
	}

	function getTranscriptLinesInner(width: number, theme: Theme): string[] {
		if (thread.length === 0 && !pendingQuestion && !pendingAnswer && !pendingError) {
			return [theme.fg("dim", "No BTW messages yet. Type a question below.")];
		}

		const lines: string[] = [];
		for (const item of thread) {
			lines.push(...renderUserQuestion(item.question, width, theme));
			lines.push("");
			lines.push(...renderMarkdownLines(item.answer, width));
			lines.push("");
		}

		if (pendingQuestion) {
			lines.push(...renderUserQuestion(pendingQuestion, width, theme));

			if (pendingToolCalls.length > 0) {
				lines.push(...renderToolCallLines(pendingToolCalls, theme, width));
			}

			if (pendingError) {
				lines.push(theme.fg("error", `❌ ${pendingError}`));
			} else if (pendingAnswer) {
				lines.push("");
				lines.push(...renderMarkdownLines(pendingAnswer, width));
			} else if (pendingToolCalls.length === 0) {
				lines.push(theme.fg("dim", "…"));
			}
		}

		while (lines.length > 0 && lines[lines.length - 1] === "") {
			lines.pop();
		}
		return lines;
	}

	function syncOverlay(): void {
		overlayRuntime?.refresh?.();
	}

	function scheduleOverlayRefresh(): void {
		if (overlayRefreshTimer) {
			return;
		}

		overlayRefreshTimer = setTimeout(() => {
			overlayRefreshTimer = null;
			syncOverlay();
		}, 16);
	}

	function setOverlayStatus(status: string, throttled = false): void {
		overlayStatus = status;
		if (throttled) {
			scheduleOverlayRefresh();
		} else {
			syncOverlay();
		}
	}

	function dismissOverlay(): void {
		const runtime = overlayRuntime;
		runtime?.close?.();
		if (overlayRuntime === runtime) {
			overlayRuntime = null;
		}
		if (overlayRefreshTimer) {
			clearTimeout(overlayRefreshTimer);
			overlayRefreshTimer = null;
		}
	}

	function setOverlayDraft(value: string): void {
		overlayDraft = value;
		overlayRuntime?.setDraft?.(value);
	}

	async function disposeSideSession(): Promise<void> {
		const current = activeSideSession;
		activeSideSession = null;
		if (!current) {
			return;
		}

		try {
			current.unsubscribe();
			current.session.clearAllQueues();
			current.session.abort();
			await current.session.waitForIdle();
		} catch {
			// Ignore cleanup errors during side-session teardown.
		}
	}

	async function resetThread(persist = true): Promise<void> {
		threadGeneration += 1;
		thread = [];
		pendingQuestion = null;
		pendingAnswer = "";
		pendingError = null;
		pendingToolCalls = [];
		sideBusy = false;
		setOverlayDraft("");
		setOverlayStatus("Ready");
		await disposeSideSession();
		if (persist) {
			const details: BtwResetDetails = { timestamp: Date.now() };
			pi.appendEntry(BTW_RESET_TYPE, details);
		}
		syncOverlay();
	}

	async function restoreThread(ctx: ExtensionContext): Promise<void> {
		threadGeneration += 1;
		await disposeSideSession();
		thread = [];
		pendingQuestion = null;
		pendingAnswer = "";
		pendingError = null;
		pendingToolCalls = [];
		sideBusy = false;
		overlayStatus = "Ready";
		overlayDraft = "";
		const branch = ctx.sessionManager.getBranch();
		let lastResetIndex = -1;
		for (let index = 0; index < branch.length; index++) {
			const entry = branch[index];
			if (entry?.type === "custom" && entry.customType === BTW_RESET_TYPE) {
				lastResetIndex = index;
			}
		}

		for (const entry of branch.slice(lastResetIndex + 1)) {
			if (entry.type !== "custom" || entry.customType !== BTW_ENTRY_TYPE) {
				continue;
			}
			const details = entry.data as BtwDetails | undefined;
			if (!details?.question || !details.answer) {
				continue;
			}
			thread.push(details);
		}

		syncOverlay();
	}

	function createSideSession(ctx: ExtensionCommandContext): SideSessionRuntime | null {
		const model = ctx.model;
		if (!model) {
			return null;
		}

		const mainSystemPrompt = stripDynamicSystemPromptFooter(ctx.getSystemPrompt());
		const session = new Agent({
			initialState: {
				model,
				thinkingLevel: ctx.thinkingLevel ?? pi.getThinkingLevel(),
				systemPrompt: [mainSystemPrompt, BTW_SYSTEM_PROMPT].filter(Boolean).join("\n\n"),
				tools: createCodingTools(ctx.cwd).filter((tool) => BTW_TOOL_NAMES.has(tool.name)),
				messages: buildSeedMessages(ctx, thread),
			},
			convertToLlm,
			streamFn: (requestModel, context, options) =>
				ctx.modelRegistry.streamSimple(requestModel, context, options),
			sessionId: uuidv7(),
		});
		const generation = threadGeneration;

		const unsubscribe = session.subscribe((event: AgentEvent) => {
			if (generation !== threadGeneration || !sideBusy || !pendingQuestion) {
				return;
			}

			switch (event.type) {
				case "message_start":
				case "message_update":
				case "message_end": {
					const streamed = extractEventAssistantText(event.message);
					if (streamed) {
						pendingAnswer = streamed;
						pendingError = null;
					}
					setOverlayStatus(
						event.type === "message_end"
							? "Finalizing side response..."
							: "Streaming side response...",
						true,
					);
					return;
				}
				case "tool_execution_start": {
					pendingToolCalls.push({
						toolCallId: event.toolCallId,
						toolName: event.toolName,
						args: formatToolArgs(event.toolName, event.args),
						status: "running",
					});
					setOverlayStatus(`Running tool: ${event.toolName}...`, true);
					return;
				}
				case "tool_execution_end": {
					const toolCall = pendingToolCalls.find(
						(candidate) => candidate.toolCallId === event.toolCallId,
					);
					if (toolCall) {
						toolCall.status = event.isError ? "error" : "done";
					}
					setOverlayStatus("Streaming side response...", true);
					return;
				}
				case "turn_end":
					setOverlayStatus("Finalizing side response...", true);
					return;
				default:
					return;
			}
		});

		return {
			session,
			modelKey: getModelKey(ctx),
			unsubscribe,
		};
	}

	async function ensureSideSession(
		ctx: ExtensionCommandContext,
	): Promise<SideSessionRuntime | null> {
		if (!ctx.model) {
			return null;
		}

		const expectedModelKey = getModelKey(ctx);
		if (activeSideSession?.modelKey === expectedModelKey) {
			return activeSideSession;
		}

		await disposeSideSession();
		activeSideSession = createSideSession(ctx);
		return activeSideSession;
	}

	function ensureOverlay(ctx: ExtensionCommandContext): boolean {
		if (ctx.mode !== "tui") {
			notify(ctx, "BTW side chat requires interactive mode.", "error");
			return false;
		}

		if (overlayRuntime && !overlayRuntime.closed) {
			overlayRuntime.handle?.focus();
			overlayRuntime.refresh?.();
			return true;
		}

		const runtime: OverlayRuntime = {};
		const closeRuntime = () => {
			if (runtime.closed) {
				return;
			}
			runtime.closed = true;
			if (overlayRuntime === runtime) {
				overlayRuntime = null;
			}
			runtime.finish?.();
		};
		runtime.close = closeRuntime;
		overlayRuntime = runtime;

		void ctx.ui
			.custom<void>(
				(tui, theme, keybindings, done) => {
					runtime.finish = () => done();

					const overlay = new BtwOverlay(
						tui,
						theme,
						keybindings,
						(width, currentTheme) => getTranscriptLines(width, currentTheme),
						() => overlayStatus,
						(value) => {
							void submitFromOverlay(ctx, value);
						},
						() => dismissOverlay(),
						(value) => {
							overlayDraft = value;
						},
					);

					overlay.focused = true;
					overlay.setDraft(overlayDraft);
					runtime.setDraft = (value) => overlay.setDraft(value);
					runtime.refresh = () => {
						overlay.focused = runtime.handle?.isFocused() ?? false;
						tui.requestRender();
					};
					runtime.close = () => {
						overlayDraft = overlay.getDraft();
						closeRuntime();
					};

					if (runtime.closed) {
						done();
					}

					return overlay;
				},
				{
					overlay: true,
					overlayOptions: {
						anchor: "top-right",
						width: "50%",
						maxHeight: "100%",
						margin: { bottom: 1 },
					},
					onHandle: (handle) => {
						runtime.handle = handle;
						if (!runtime.closed) {
							handle.focus();
						}
					},
				},
			)
			.then(() => {
				if (overlayRuntime === runtime) {
					overlayRuntime = null;
				}
			})
			.catch((error: unknown) => {
				if (overlayRuntime === runtime) {
					overlayRuntime = null;
				}
				notify(ctx, error instanceof Error ? error.message : String(error), "error");
			});
		return true;
	}

	async function summarizeThread(ctx: ExtensionContext, items: BtwDetails[]): Promise<string> {
		const model = ctx.model;
		if (!model) {
			throw new Error("No active model selected.");
		}

		const auth = await ctx.modelRegistry.getApiKeyAndHeaders(model);
		if (auth.ok === false) {
			throw new Error(auth.error);
		}

		const stream = ctx.modelRegistry.streamSimple(
			model,
			{
				systemPrompt: BTW_SUMMARY_PROMPT,
				messages: [
					{
						role: "user",
						content: [{ type: "text", text: formatThread(items) }],
						timestamp: Date.now(),
					},
				],
			},
			{ sessionId: uuidv7() },
		);
		const response = await stream.result();
		if (response.stopReason === "aborted") {
			throw new Error("Summary request was aborted.");
		}
		if (response.stopReason === "error") {
			throw new Error(response.errorMessage || "Summary request failed.");
		}

		return extractText(response.content) || "(No summary generated)";
	}

	async function injectSummaryIntoMain(ctx: ExtensionCommandContext): Promise<void> {
		if (thread.length === 0) {
			notify(ctx, "No BTW thread to summarize.", "warning");
			return;
		}
		if (sideBusy) {
			notify(ctx, "Wait for the current BTW response before injecting a summary.", "warning");
			return;
		}

		setOverlayStatus("Summarizing BTW thread for injection...");
		try {
			const summary = await summarizeThread(ctx, thread);
			const message = `Summary of my BTW side conversation:\n\n${summary}`;
			if (ctx.isIdle()) {
				pi.sendUserMessage(message);
			} else {
				pi.sendUserMessage(message, { deliverAs: "followUp" });
			}

			await resetThread();
			notify(ctx, "Injected BTW summary into main chat.", "info");
		} catch (error) {
			notify(ctx, error instanceof Error ? error.message : String(error), "error");
		}
	}

	async function runBtwPrompt(ctx: ExtensionCommandContext, question: string): Promise<void> {
		const model = ctx.model;
		if (!model) {
			setOverlayStatus("No active model selected.");
			notify(ctx, "No active model selected.", "error");
			return;
		}

		const auth = await ctx.modelRegistry.getApiKeyAndHeaders(model);
		if (auth.ok === false) {
			const message = auth.error;
			setOverlayStatus(message);
			notify(ctx, message, "error");
			return;
		}

		if (sideBusy) {
			notify(ctx, "BTW is still processing the previous message.", "warning");
			return;
		}

		const side = await ensureSideSession(ctx);
		if (!side) {
			notify(ctx, "Unable to create BTW side session.", "error");
			return;
		}

		const generation = threadGeneration;
		sideBusy = true;
		pendingQuestion = question;
		pendingAnswer = "";
		pendingError = null;
		pendingToolCalls = [];
		setOverlayStatus("Streaming side response...");
		syncOverlay();

		try {
			await side.session.prompt(question);
			if (generation !== threadGeneration || activeSideSession !== side) {
				return;
			}

			const response = getLastAssistantMessage(side.session);
			if (!response) {
				throw new Error("BTW request finished without a response.");
			}
			if (response.stopReason === "aborted") {
				throw new Error("BTW request aborted.");
			}
			if (response.stopReason === "error") {
				throw new Error(response.errorMessage || "BTW request failed.");
			}

			const answer = extractText(response.content) || "(No text response)";
			pendingAnswer = answer;
			const details: BtwDetails = {
				question,
				answer,
				timestamp: Date.now(),
				provider: response.provider,
				model: response.model,
				thinkingLevel: side.session.state.thinkingLevel,
				usage: response.usage,
			};
			thread.push(details);
			pi.appendEntry(BTW_ENTRY_TYPE, details);

			pendingQuestion = null;
			pendingAnswer = "";
			pendingToolCalls = [];
			setOverlayStatus("Ready for the next side question.");
		} catch (error) {
			if (generation !== threadGeneration || activeSideSession !== side) {
				return;
			}
			const message = error instanceof Error ? error.message : String(error);
			pendingError = message;
			setOverlayStatus("BTW request failed.");
			notify(ctx, message, "error");
		} finally {
			if (generation === threadGeneration && activeSideSession === side) {
				sideBusy = false;
				syncOverlay();
			}
		}
	}

	async function submitFromOverlay(ctx: ExtensionCommandContext, rawValue: string): Promise<void> {
		const question = rawValue.trim();
		if (!question) {
			setOverlayStatus("Enter a question first.");
			return;
		}

		setOverlayDraft("");
		await runBtwPrompt(ctx, question);
	}

	pi.registerCommand("btw", {
		description:
			"Open the BTW side chat; /btw <question> asks, /btw inject summarizes into main chat, /btw reset clears it",
		handler: async (args, ctx) => {
			const value = args.trim();

			if (value === "inject") {
				await injectSummaryIntoMain(ctx);
				return;
			}
			if (value === "reset") {
				await resetThread();
				notify(ctx, "Cleared the BTW side thread.", "info");
				return;
			}
			if (!value) {
				ensureOverlay(ctx);
				return;
			}

			if (!ensureOverlay(ctx)) {
				return;
			}
			await runBtwPrompt(ctx, value);
		},
	});

	pi.on("session_start", async (_event, ctx) => {
		await restoreThread(ctx);
	});

	pi.on("session_tree", async (_event, ctx) => {
		await restoreThread(ctx);
	});

	pi.on("session_shutdown", async () => {
		threadGeneration += 1;
		await disposeSideSession();
		dismissOverlay();
	});
}
