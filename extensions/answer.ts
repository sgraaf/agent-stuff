/**
 * Q&A extraction hook - extracts questions from assistant responses.
 *
 * /answer and ctrl+. get the last assistant message, extract structured questions
 * with an LLM, present an interactive TUI, and submit the compiled answers.
 *
 * The extraction model defaults to Radius's mistral-5-nano. Configure it with
 * PI_ANSWER_MODEL, --answer-model <[provider/]model>, or a per-invocation
 * /answer [provider/]model argument (in increasing order of precedence).
 *
 * Credits: adapted from https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/answer.ts
 * (Apache-2.0). Behavioural and design deviations from that version:
 * - Extraction defaults to Radius's mistral-5-nano and is configurable as above;
 *   an unavailable model is an error instead of falling back through Codex, Haiku,
 *   or the active model. Extraction uses Pi 1.12's ctx.modelRegistry.complete()
 *   and does not require an active model.
 * - The extraction prompt and schema also collect finite answer options. Questions
 *   with options use a selector with an always-available "Other" text
 *   editor; open-ended questions retain the multi-line editor. Choosing an option
 *   advances, and Escape in the Other editor returns to the selector.
 * - Submit confirmation shows every question and answer (including unanswered
 *   markers), rather than only a one-line confirmation prompt.
 * - The UI uses Pi's active theme, SelectList, focus propagation, TUI-mode guards,
 *   and narrow-width handling instead of hard-coded ANSI colours and older custom
 *   UI assumptions.
 */

import { type Api, type Model, parseJsonWithRepair, type UserMessage } from "@earendil-works/pi-ai";
import {
	BorderedLoader,
	type ExtensionAPI,
	type ExtensionContext,
	type ModelRegistry,
	type Theme,
} from "@earendil-works/pi-coding-agent";
import {
	type Component,
	Editor,
	type EditorTheme,
	type Focusable,
	Key,
	matchesKey,
	type SelectItem,
	SelectList,
	type TUI,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

type ExtractedQuestion = {
	question: string;
	context?: string;
	options?: string[];
};

type ExtractionResult = {
	questions: ExtractedQuestion[];
};

type ExtractionOutcome =
	| { status: "ok"; result: ExtractionResult }
	| { status: "cancelled" }
	| { status: "error"; message: string };

type AnswerSource = "text" | "option" | "other";

type AnswerState = {
	text: string;
	source: AnswerSource;
};

type UiMode = "answer" | "other" | "confirmation";

const DEFAULT_EXTRACTION_MODEL = "radius/mistral-5-nano";
const OTHER_OPTION_VALUE = "__other__";
const JSON_CODE_BLOCK_PATTERN = /```(?:json)?\s*([\s\S]*?)```/;

const SYSTEM_PROMPT = `You are a question extractor. Given text from a conversation, extract any questions that need answering.

Output a JSON object with this structure:
{
  "questions": [
    {
      "question": "The question text",
      "context": "Optional context that helps answer the question",
      "options": ["Optional finite answer choices"]
    }
  ]
}

Rules:
- Extract all questions that require user input
- Keep questions in the order they appeared
- Be concise with question text
- Include context only when it provides essential information for answering
- Include options only when the question states or clearly implies a limited set of answers, including yes/no questions
- Keep options concise and distinct; do not invent options for open-ended questions
- Do not include "Other" in options; the UI always adds it automatically
- Omit options entirely for open-ended questions
- If no questions are found, return {"questions": []}

Example output:
{
  "questions": [
    {
      "question": "What is your preferred database?",
      "context": "We can only configure MySQL and PostgreSQL because of what is implemented.",
      "options": ["MySQL", "PostgreSQL"]
    },
    {
      "question": "Should we use TypeScript or JavaScript?",
      "options": ["TypeScript", "JavaScript"]
    },
    {
      "question": "What else should the implementation cover?"
    }
  ]
}`;

function findExtractionModel(
	modelRegistry: ModelRegistry,
	currentModel: Model<Api> | undefined,
	reference: string,
): Model<Api> | undefined {
	const separatorIndex = reference.indexOf("/");
	if (separatorIndex > 0) {
		const provider = reference.slice(0, separatorIndex);
		const modelId = reference.slice(separatorIndex + 1);
		return modelRegistry.find(provider, modelId);
	}

	if (currentModel?.id === reference) {
		return currentModel;
	}
	return modelRegistry.getAvailable().find((model) => model.id === reference);
}

function toExtractedQuestion(value: unknown): ExtractedQuestion | null {
	if (typeof value !== "object" || value === null) {
		return null;
	}
	const record = value as Record<string, unknown>;
	const question = record.question;
	const context = record.context;
	if (typeof question !== "string" || question.trim().length === 0) {
		return null;
	}
	if (context !== undefined && context !== null && typeof context !== "string") {
		return null;
	}

	const result: ExtractedQuestion = { question };
	if (typeof context === "string" && context.length > 0) {
		result.context = context;
	}

	if (record.options !== undefined) {
		if (!Array.isArray(record.options) || record.options.length === 0) {
			return null;
		}
		const options: string[] = [];
		for (const option of record.options) {
			if (typeof option !== "string" || option.trim().length === 0) {
				return null;
			}
			const normalized = option.trim();
			if (normalized.toLowerCase() === "other") {
				continue;
			}
			if (!options.some((existing) => existing.toLowerCase() === normalized.toLowerCase())) {
				options.push(normalized);
			}
		}
		if (options.length > 0) {
			result.options = options;
		}
	}

	return result;
}

function toExtractionResult(value: unknown): ExtractionResult | null {
	if (typeof value !== "object" || value === null) {
		return null;
	}
	const record = value as Record<string, unknown>;
	if (!Array.isArray(record.questions)) {
		return null;
	}
	const questions: ExtractedQuestion[] = [];
	for (const question of record.questions) {
		const extractedQuestion = toExtractedQuestion(question);
		if (!extractedQuestion) {
			return null;
		}
		questions.push(extractedQuestion);
	}
	return { questions };
}

/** Parse the JSON response from the LLM. */
function parseExtractionResult(text: string): ExtractionResult | null {
	const candidates: string[] = [];
	const jsonMatch = text.match(JSON_CODE_BLOCK_PATTERN);
	const codeBlock = jsonMatch?.[1];
	if (codeBlock) {
		candidates.push(codeBlock.trim());
	}

	const trimmed = text.trim();
	candidates.push(trimmed);

	const firstBrace = trimmed.indexOf("{");
	const lastBrace = trimmed.lastIndexOf("}");
	if (firstBrace !== -1 && lastBrace > firstBrace) {
		candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
	}

	for (const candidate of candidates) {
		try {
			const result = toExtractionResult(parseJsonWithRepair<unknown>(candidate));
			if (result) {
				return result;
			}
		} catch {
			// Try the next candidate.
		}
	}

	return null;
}

function isPlainEnter(data: string): boolean {
	return matchesKey(data, Key.enter) && !matchesKey(data, Key.shift("enter"));
}

/** Interactive Q&A component for answering extracted questions. */
class QnAComponent implements Component, Focusable {
	private readonly questions: ExtractedQuestion[];
	private readonly answers: Array<AnswerState | undefined>;
	private readonly editor: Editor;
	private readonly tui: TUI;
	private readonly theme: Theme;
	private readonly onDone: (result: string | null) => void;
	private currentIndex = 0;
	private mode: UiMode = "answer";
	private selector: SelectList | undefined;
	private focusedState = false;
	private cachedWidth: number | undefined;
	private cachedLines: string[] | undefined;

	constructor(
		questions: ExtractedQuestion[],
		tui: TUI,
		theme: Theme,
		onDone: (result: string | null) => void,
	) {
		this.questions = questions;
		this.answers = questions.map(() => undefined);
		this.tui = tui;
		this.theme = theme;
		this.onDone = onDone;

		const editorTheme: EditorTheme = {
			borderColor: (text) => theme.fg("accent", text),
			selectList: {
				selectedPrefix: (text) => theme.fg("accent", text),
				selectedText: (text) => theme.fg("accent", text),
				description: (text) => theme.fg("muted", text),
				scrollInfo: (text) => theme.fg("dim", text),
				noMatch: (text) => theme.fg("warning", text),
			},
		};

		this.editor = new Editor(tui, editorTheme);
		this.editor.disableSubmit = true;
		this.editor.onChange = () => this.refresh();
		this.setupCurrentQuestion();
	}

	get focused(): boolean {
		return this.focusedState;
	}

	set focused(value: boolean) {
		this.focusedState = value;
		this.updateEditorFocus();
	}

	get capturesViewportInput(): boolean {
		if (this.mode === "confirmation") {
			return false;
		}
		return this.mode === "answer" && this.selector
			? this.selector.capturesViewportInput
			: this.editor.capturesViewportInput;
	}

	private updateEditorFocus(): void {
		this.editor.focused =
			this.focusedState && (this.mode === "other" || (this.mode === "answer" && !this.selector));
	}

	private refresh(): void {
		this.invalidate();
		this.tui.requestRender();
	}

	private answerText(index: number): string {
		return this.answers[index]?.text.trim() || "(no answer)";
	}

	private saveCurrentAnswer(): void {
		const question = this.questions[this.currentIndex];
		if (!question) {
			return;
		}
		if (this.mode === "answer" && this.selector) {
			return;
		}

		const text = this.editor.getText();
		this.answers[this.currentIndex] = text.trim()
			? { text, source: this.mode === "other" ? "other" : "text" }
			: undefined;
	}

	private setupCurrentQuestion(): void {
		const question = this.questions[this.currentIndex];
		if (!question) {
			return;
		}

		this.mode = "answer";
		this.selector = undefined;
		const answer = this.answers[this.currentIndex];
		this.editor.setText(!question.options && answer?.source === "text" ? answer.text : "");

		if (question.options && question.options.length > 0) {
			const items: SelectItem[] = question.options.map((option, index) => ({
				value: String(index),
				label: option,
			}));
			items.push({
				value: OTHER_OPTION_VALUE,
				label: "Other",
				description: "Enter a custom answer",
			});

			this.selector = new SelectList(items, Math.min(items.length, 8), {
				selectedPrefix: (text) => this.theme.fg("accent", text),
				selectedText: (text) => this.theme.fg("accent", text),
				description: (text) => this.theme.fg("muted", text),
				scrollInfo: (text) => this.theme.fg("dim", text),
				noMatch: (text) => this.theme.fg("warning", text),
			});
			this.selector.onSelect = (item) => {
				if (item.value === OTHER_OPTION_VALUE) {
					this.openOtherEditor();
					return;
				}
				this.answers[this.currentIndex] = { text: item.label, source: "option" };
				this.advance();
			};

			if (answer?.source === "other") {
				this.selector.setSelectedIndex(items.length - 1);
			} else if (answer?.source === "option") {
				const optionIndex = question.options.indexOf(answer.text);
				if (optionIndex >= 0) {
					this.selector.setSelectedIndex(optionIndex);
				}
			}
		}

		this.updateEditorFocus();
	}

	private openOtherEditor(): void {
		const answer = this.answers[this.currentIndex];
		this.editor.setText(answer?.source === "other" ? answer.text : "");
		this.mode = "other";
		this.updateEditorFocus();
		this.refresh();
	}

	private navigateTo(index: number): void {
		if (index < 0 || index >= this.questions.length) {
			return;
		}
		this.saveCurrentAnswer();
		this.currentIndex = index;
		this.setupCurrentQuestion();
		this.refresh();
	}

	private advance(): void {
		if (this.currentIndex < this.questions.length - 1) {
			this.navigateTo(this.currentIndex + 1);
			return;
		}
		this.mode = "confirmation";
		this.updateEditorFocus();
		this.refresh();
	}

	private buildResponse(): string {
		const parts: string[] = [];
		for (let index = 0; index < this.questions.length; index++) {
			const question = this.questions[index];
			if (!question) {
				continue;
			}
			parts.push(`Q: ${question.question}`);
			if (question.context) {
				parts.push(`> ${question.context}`);
			}
			parts.push(`A: ${this.answerText(index)}`);
			parts.push("");
		}
		return parts.join("\n").trim();
	}

	private submit(): void {
		this.onDone(this.buildResponse());
	}

	private cancel(): void {
		this.onDone(null);
	}

	private handleTextInput(data: string): void {
		if (isPlainEnter(data)) {
			this.saveCurrentAnswer();
			this.advance();
			return;
		}

		// Arrow keys navigate between open-ended questions only while their editor is empty.
		if (this.mode === "answer" && this.editor.getText() === "") {
			if (matchesKey(data, Key.up) && this.currentIndex > 0) {
				this.navigateTo(this.currentIndex - 1);
				return;
			}
			if (matchesKey(data, Key.down) && this.currentIndex < this.questions.length - 1) {
				this.navigateTo(this.currentIndex + 1);
				return;
			}
		}

		this.editor.handleInput(data);
		this.refresh();
	}

	handleInput(data: string): void {
		if (this.mode === "confirmation") {
			if (isPlainEnter(data) || data.toLowerCase() === "y") {
				this.submit();
				return;
			}
			if (
				matchesKey(data, Key.escape) ||
				matchesKey(data, Key.ctrl("c")) ||
				data.toLowerCase() === "n"
			) {
				this.setupCurrentQuestion();
				this.refresh();
			}
			return;
		}

		if (matchesKey(data, Key.ctrl("c"))) {
			this.cancel();
			return;
		}

		if (matchesKey(data, Key.tab)) {
			this.navigateTo(this.currentIndex + 1);
			return;
		}
		if (matchesKey(data, Key.shift("tab"))) {
			this.navigateTo(this.currentIndex - 1);
			return;
		}

		if (this.mode === "other") {
			if (matchesKey(data, Key.escape)) {
				this.mode = "answer";
				this.updateEditorFocus();
				this.refresh();
				return;
			}
			this.handleTextInput(data);
			return;
		}

		if (matchesKey(data, Key.escape)) {
			this.cancel();
			return;
		}

		if (this.selector) {
			this.selector.handleInput(data);
			this.refresh();
			return;
		}

		this.handleTextInput(data);
	}

	invalidate(): void {
		this.cachedWidth = undefined;
		this.cachedLines = undefined;
		this.editor.invalidate();
		this.selector?.invalidate();
	}

	render(width: number): string[] {
		if (this.cachedLines && this.cachedWidth === width) {
			return this.cachedLines;
		}

		const question = this.questions[this.currentIndex];
		if (!question) {
			return [];
		}

		const lines: string[] = [];
		const boxWidth = Math.max(2, Math.min(Math.max(2, width - 4), 120));
		const contentWidth = Math.max(1, boxWidth - 4);
		const horizontalLine = (count: number) => "─".repeat(Math.max(0, count));
		const boxLine = (content: string, leftPad = 2): string => {
			const paddedContent = " ".repeat(leftPad) + content;
			const contentLength = visibleWidth(paddedContent);
			const rightPad = Math.max(0, boxWidth - contentLength - 2);
			return (
				this.theme.fg("dim", "│") + paddedContent + " ".repeat(rightPad) + this.theme.fg("dim", "│")
			);
		};
		const padToWidth = (line: string) =>
			truncateToWidth(line + " ".repeat(Math.max(0, width - visibleWidth(line))), width);
		const addLine = (line = "") => lines.push(padToWidth(boxLine(line)));
		const addWrapped = (text: string, wrapWidth = contentWidth) => {
			for (const line of wrapTextWithAnsi(text, Math.max(1, wrapWidth))) {
				addLine(line);
			}
		};

		lines.push(padToWidth(this.theme.fg("dim", `╭${horizontalLine(boxWidth - 2)}╮`)));
		const title =
			this.mode === "confirmation"
				? this.theme.fg("accent", this.theme.bold("Confirm answers"))
				: `${this.theme.fg("accent", this.theme.bold("Questions"))} ${this.theme.fg("dim", `(${this.currentIndex + 1}/${this.questions.length})`)}`;
		addLine(title);
		lines.push(padToWidth(this.theme.fg("dim", `├${horizontalLine(boxWidth - 2)}┤`)));

		if (this.mode === "confirmation") {
			for (let index = 0; index < this.questions.length; index++) {
				const item = this.questions[index];
				if (!item) {
					continue;
				}
				addWrapped(`${this.theme.bold(`Q${index + 1}:`)} ${item.question}`);
				if (item.context) {
					addWrapped(this.theme.fg("muted", `> ${item.context}`));
				}
				addWrapped(
					`${this.theme.fg("success", this.theme.bold(`A${index + 1}:`))} ${this.answerText(index)}`,
				);
				if (index < this.questions.length - 1) {
					addLine();
				}
			}
		} else {
			const progressParts: string[] = [];
			for (let index = 0; index < this.questions.length; index++) {
				const answered = (this.answers[index]?.text.trim() || "").length > 0;
				if (index === this.currentIndex) {
					progressParts.push(this.theme.fg("accent", "●"));
				} else if (answered) {
					progressParts.push(this.theme.fg("success", "●"));
				} else {
					progressParts.push(this.theme.fg("dim", "○"));
				}
			}
			addLine(progressParts.join(" "));
			addLine();
			addWrapped(`${this.theme.bold("Q:")} ${question.question}`);

			if (question.context) {
				addLine();
				addWrapped(this.theme.fg("muted", `> ${question.context}`));
			}
			addLine();

			if (this.mode === "answer" && this.selector) {
				addWrapped(this.theme.bold("A: Choose an answer (or Other):"));
				for (const line of this.selector.render(contentWidth)) {
					addLine(line);
				}
			} else {
				const answerPrefix =
					this.mode === "other" ? this.theme.bold("A: Other: ") : this.theme.bold("A: ");
				const prefixWidth = visibleWidth(answerPrefix);
				const editorWidth = Math.max(1, contentWidth - prefixWidth - 2);
				const editorLines = this.editor.render(editorWidth);
				for (let index = 1; index < editorLines.length - 1; index++) {
					addLine(
						index === 1
							? answerPrefix + editorLines[index]
							: " ".repeat(prefixWidth) + editorLines[index],
					);
				}
			}
		}

		addLine();
		lines.push(padToWidth(this.theme.fg("dim", `├${horizontalLine(boxWidth - 2)}┤`)));
		const controls =
			this.mode === "confirmation"
				? "Enter/y submit · Esc/n back"
				: this.mode === "other"
					? "Enter save · Shift+Enter newline · Esc back · Ctrl+C cancel"
					: this.selector
						? "↑↓ select · Enter choose · Tab next · Shift+Tab prev · Esc cancel"
						: "Tab/Enter next · Shift+Tab prev · Shift+Enter newline · Esc cancel";
		addWrapped(this.theme.fg("dim", controls));
		lines.push(padToWidth(this.theme.fg("dim", `╰${horizontalLine(boxWidth - 2)}╯`)));

		this.cachedWidth = width;
		this.cachedLines = lines;
		return lines;
	}
}

export default function (pi: ExtensionAPI) {
	const environmentModel = process.env.PI_ANSWER_MODEL?.trim();
	pi.registerFlag("answer-model", {
		description: `Question extraction model for /answer (default: ${DEFAULT_EXTRACTION_MODEL})`,
		type: "string",
		default: environmentModel || DEFAULT_EXTRACTION_MODEL,
	});

	const answerHandler = async (ctx: ExtensionContext, args = "") => {
		if (ctx.mode !== "tui") {
			ctx.ui.notify("answer requires interactive mode", "error");
			return;
		}

		// Find the last assistant message on the current branch.
		const branch = ctx.sessionManager.getBranch();
		let lastAssistantText: string | undefined;

		for (let index = branch.length - 1; index >= 0; index--) {
			const entry = branch[index];
			if (!entry) {
				continue;
			}
			if (entry.type === "message") {
				const message = entry.message;
				if ("role" in message && message.role === "assistant") {
					if (message.stopReason !== "stop") {
						ctx.ui.notify(`Last assistant message incomplete (${message.stopReason})`, "error");
						return;
					}
					const textParts = message.content
						.filter((content): content is { type: "text"; text: string } => content.type === "text")
						.map((content) => content.text);
					if (textParts.length > 0) {
						lastAssistantText = textParts.join("\n");
						break;
					}
				}
			}
		}

		if (!lastAssistantText) {
			ctx.ui.notify("No assistant messages found", "error");
			return;
		}
		const assistantText = lastAssistantText;

		const flagValue = pi.getFlag("answer-model");
		const configuredModel = typeof flagValue === "string" ? flagValue.trim() : "";
		const modelReference = args.trim() || configuredModel || DEFAULT_EXTRACTION_MODEL;
		const extractionModel = findExtractionModel(ctx.modelRegistry, ctx.model, modelReference);
		if (!extractionModel) {
			ctx.ui.notify(
				`Extraction model "${modelReference}" was not found or has no available provider authentication. Use [provider/]model.`,
				"error",
			);
			return;
		}

		const extractionOutcome = await ctx.ui.custom<ExtractionOutcome>((tui, theme, _kb, done) => {
			const modelName = `${extractionModel.provider}/${extractionModel.id}`;
			const loader = new BorderedLoader(tui, theme, `Extracting questions using ${modelName}...`);
			loader.onAbort = () => done({ status: "cancelled" });

			const doExtract = async (): Promise<ExtractionOutcome> => {
				const userMessage: UserMessage = {
					role: "user",
					content: [{ type: "text", text: assistantText }],
					timestamp: Date.now(),
				};

				const response = await ctx.modelRegistry.complete(
					extractionModel,
					{ systemPrompt: SYSTEM_PROMPT, messages: [userMessage] },
					{ signal: loader.signal },
				);

				if (response.stopReason === "aborted") {
					return { status: "cancelled" };
				}
				if (response.stopReason === "error") {
					return {
						status: "error",
						message: response.errorMessage ?? "question extraction failed",
					};
				}

				const responseText = response.content
					.filter((content): content is { type: "text"; text: string } => content.type === "text")
					.map((content) => content.text)
					.join("\n");
				const result = parseExtractionResult(responseText);
				if (!result) {
					return { status: "error", message: "question extraction returned invalid JSON" };
				}
				return { status: "ok", result };
			};

			doExtract()
				.then(done)
				.catch((error: unknown) => {
					const message = error instanceof Error ? error.message : String(error);
					done({ status: "error", message });
				});

			return loader;
		});

		if (extractionOutcome.status === "cancelled") {
			ctx.ui.notify("Cancelled", "info");
			return;
		}
		if (extractionOutcome.status === "error") {
			ctx.ui.notify(`Question extraction failed: ${extractionOutcome.message}`, "error");
			return;
		}

		const extractionResult = extractionOutcome.result;
		if (extractionResult.questions.length === 0) {
			ctx.ui.notify("No questions found in the last message", "info");
			return;
		}

		const answersResult = await ctx.ui.custom<string | null>(
			(tui, theme, _kb, done) => new QnAComponent(extractionResult.questions, tui, theme, done),
			{ blocked: { kind: "question", message: "Answer extracted questions" } },
		);

		if (answersResult === null) {
			ctx.ui.notify("Cancelled", "info");
			return;
		}

		pi.sendMessage(
			{
				customType: "answers",
				content: `I answered your questions in the following way:\n\n${answersResult}`,
				display: true,
			},
			{ triggerTurn: true },
		);
	};

	pi.registerCommand("answer", {
		description:
			"Extract and answer questions; optionally pass [provider/]model to override extraction",
		handler: (args, ctx) => answerHandler(ctx, args),
	});

	pi.registerShortcut("ctrl+.", {
		description: "Extract and answer questions",
		handler: (ctx) => answerHandler(ctx),
	});
}
