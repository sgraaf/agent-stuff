/**
 * Choose an origin branch and integration strategy, then delegate to the git-sync skill.
 *
 * Usage:
 * - /git-sync - pick the target branch, then the rebase/merge strategy.
 * - /git-sync rebase - pick the target branch and rebase onto it.
 * - /git-sync develop - sync from origin/develop with a picked strategy.
 * - /git-sync merge develop - merge origin/develop without showing selectors.
 *
 * The target selector prefers the repository's pi.gitSync.target Git config value,
 * then origin/HEAD, with main/master fallbacks. The skill receives the canonical
 * command /skill:git-sync <rebase|merge> <origin/branch> and owns the actual
 * fetch and integration procedure.
 */

import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

const ORIGIN_PREFIX = "origin/";
const REMOTE_REF_PREFIX = "refs/remotes/";
const STRATEGIES = ["rebase", "merge"] as const;
const USAGE = "Usage: /git-sync [rebase|merge] [branch]";
const WHITESPACE_PATTERN = /\s+/u;

type Strategy = (typeof STRATEGIES)[number];

type ParsedArguments = {
	strategy?: Strategy;
	target?: string;
};

function isStrategy(value: unknown): value is Strategy {
	return value === "rebase" || value === "merge";
}

function normalizeTarget(value: string): string {
	const branch = value.trim();
	const shortRef = branch.startsWith(REMOTE_REF_PREFIX)
		? branch.slice(REMOTE_REF_PREFIX.length)
		: branch;
	return shortRef.startsWith(ORIGIN_PREFIX) ? shortRef : `${ORIGIN_PREFIX}${shortRef}`;
}

function parseArguments(args: string): ParsedArguments | null {
	const trimmed = args.trim();
	if (!trimmed) return {};

	const parts = trimmed.split(WHITESPACE_PATTERN);
	if (parts.length > 2) return null;

	const first = parts[0];
	const second = parts[1];
	if (!first) return null;

	if (isStrategy(first)) {
		return {
			strategy: first,
			target: second ? normalizeTarget(second) : undefined,
		};
	}

	// The documented two-argument form is strategy first, then branch.
	if (second) return null;
	return { target: normalizeTarget(first) };
}

async function listOriginBranches(pi: ExtensionAPI, cwd: string): Promise<string[]> {
	const { stdout, stderr, code } = await pi.exec(
		"git",
		["for-each-ref", "--format=%(refname:short)", "refs/remotes/origin"],
		{ cwd },
	);
	if (code !== 0) {
		throw new Error(stderr.trim() || stdout.trim() || "Failed to list branches on origin");
	}

	const branches = [
		...new Set(
			stdout
				.split("\n")
				.map((line) => line.trim())
				.filter((line) => line && line !== "origin/HEAD"),
		),
	];
	if (branches.length === 0) {
		throw new Error("No branches found on origin; fetch the remote and try again");
	}
	return branches;
}

async function readConfiguredTarget(pi: ExtensionAPI, cwd: string): Promise<string | undefined> {
	const { stdout, code } = await pi.exec("git", ["config", "--get", "pi.gitSync.target"], {
		cwd,
	});
	if (code !== 0 || !stdout.trim()) return undefined;
	return normalizeTarget(stdout);
}

async function detectDefaultTarget(
	pi: ExtensionAPI,
	cwd: string,
	branches: string[],
): Promise<string> {
	const { stdout, code } = await pi.exec(
		"git",
		["symbolic-ref", "--quiet", "--short", "refs/remotes/origin/HEAD"],
		{ cwd },
	);
	if (code === 0 && stdout.trim()) return normalizeTarget(stdout);

	if (branches.includes("origin/main")) return "origin/main";
	if (branches.includes("origin/master")) return "origin/master";
	return "origin/main";
}

function prioritizeTarget(branches: string[], preferred: string): string[] {
	return [preferred, ...branches.filter((branch) => branch !== preferred)];
}

function notifyCancelled(ctx: ExtensionCommandContext): void {
	ctx.ui.notify("Git sync cancelled", "info");
}

function dispatchToSkill(
	pi: ExtensionAPI,
	ctx: ExtensionCommandContext,
	strategy: Strategy,
	target: string,
): void {
	const command = `/skill:git-sync ${strategy} ${target}`;
	if (ctx.isIdle()) {
		pi.sendUserMessage(command, { expandPromptTemplates: true });
		return;
	}
	pi.sendUserMessage(command, { expandPromptTemplates: true, deliverAs: "followUp" });
}

export default function (pi: ExtensionAPI) {
	pi.registerCommand("git-sync", {
		description: "Sync the current branch from origin via the git-sync skill",
		handler: async (args, ctx) => {
			const parsed = parseArguments(args);
			if (!parsed) {
				ctx.ui.notify(USAGE, "warning");
				return;
			}
			if ((!parsed.target || !parsed.strategy) && !ctx.hasUI) {
				ctx.ui.notify("Git sync selectors require TUI or RPC mode", "error");
				return;
			}

			try {
				let target = parsed.target;
				if (!target) {
					const branches = await listOriginBranches(pi, ctx.cwd);
					const configured = await readConfiguredTarget(pi, ctx.cwd);
					const preferred = configured ?? (await detectDefaultTarget(pi, ctx.cwd, branches));
					const selected = await ctx.ui.select(
						`Target branch (default: ${preferred})`,
						prioritizeTarget(branches, preferred),
					);
					if (!selected) {
						notifyCancelled(ctx);
						return;
					}
					target = normalizeTarget(selected);
				}

				let strategy = parsed.strategy;
				if (!strategy) {
					const selected = await ctx.ui.select(`Integration strategy for ${target}`, [
						...STRATEGIES,
					]);
					if (!isStrategy(selected)) {
						notifyCancelled(ctx);
						return;
					}
					strategy = selected;
				}

				dispatchToSkill(pi, ctx, strategy, target);
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				ctx.ui.notify(`Git sync failed: ${message}`, "error");
			}
		},
	});
}
