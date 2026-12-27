/**
 * Automatically trust checked-out repositories owned by trusted GitHub owners.
 *
 * This handles Pi's `project_trust` event before project-local resources are
 * loaded. If the current directory is inside a Git checkout whose `origin`
 * remote URLs all point at `github.com/sgraaf/*`, trust is granted and
 * remembered so future sessions do not prompt.
 *
 * Credits: adapted from https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/trust-github-repos.ts
 * (Apache-2.0).
 *
 * Behavioural deviations:
 * - Only `sgraaf` is trusted instead of `earendil-works` and `mitsuhiko`.
 *
 * Design deviations:
 * - Regular expressions are module-level constants to satisfy Biome's
 *   `useTopLevelRegex` rule; matching behavior is unchanged.
 */

import type { ExtensionAPI, ProjectTrustEventResult } from "@earendil-works/pi-coding-agent";

const TRUSTED_GITHUB_OWNERS = new Set(["sgraaf"]);
const GIT_TIMEOUT_MS = 5_000;
const GIT_SUFFIX_PATTERN = /\.git$/i;
const SCP_GITHUB_REMOTE_PATTERN =
	/^(?:[^@/:\s]+@)?github\.com:([^/:\s]+)\/([^/\s]+?)(?:\.git)?\/?$/i;
const PATH_EDGE_SLASHES_PATTERN = /^\/+|\/+$/g;
const LINE_BREAK_PATTERN = /\r?\n/;

type GitHubRepo = {
	owner: string;
	repo: string;
};

function trimGitSuffix(repo: string): string {
	return repo.replace(GIT_SUFFIX_PATTERN, "");
}

function parseGitHubRemoteUrl(remoteUrl: string): GitHubRepo | null {
	const value = remoteUrl.trim();
	if (!value) {
		return null;
	}

	// SCP-like SSH syntax: git@github.com:owner/repo.git
	const scpMatch = value.match(SCP_GITHUB_REMOTE_PATTERN);
	if (scpMatch) {
		return {
			owner: scpMatch[1],
			repo: trimGitSuffix(scpMatch[2]),
		};
	}

	try {
		const parsed = new URL(value);
		if (parsed.hostname.toLowerCase() !== "github.com") {
			return null;
		}

		const parts = parsed.pathname.replace(PATH_EDGE_SLASHES_PATTERN, "").split("/").filter(Boolean);

		if (parts.length !== 2) {
			return null;
		}

		return {
			owner: decodeURIComponent(parts[0]),
			repo: trimGitSuffix(decodeURIComponent(parts[1])),
		};
	} catch {
		return null;
	}
}

function isTrustedGitHubRemote(remoteUrl: string): boolean {
	const repo = parseGitHubRemoteUrl(remoteUrl);
	return !!repo && TRUSTED_GITHUB_OWNERS.has(repo.owner.toLowerCase());
}

async function getOriginRemoteUrls(pi: ExtensionAPI, cwd: string): Promise<string[]> {
	const result = await pi.exec("git", ["remote", "get-url", "--all", "origin"], {
		cwd,
		timeout: GIT_TIMEOUT_MS,
	});

	if (result.code !== 0) {
		const errorOutput = `${result.stderr}\n${result.stdout}`.toLowerCase();
		// This hook also runs outside Git checkouts. Only those expected absence
		// cases are undecided; other failures are reported by Pi's trust runner.
		if (errorOutput.includes("no such remote") || errorOutput.includes("not a git repository")) {
			return [];
		}
		const detail =
			result.stderr.trim() || result.stdout.trim() || `git exited with code ${result.code}`;
		throw new Error(`Failed to read origin remote URLs in ${cwd}: ${detail}`);
	}

	return result.stdout
		.split(LINE_BREAK_PATTERN)
		.map((line) => line.trim())
		.filter(Boolean);
}

export default function trustGitHubReposExtension(pi: ExtensionAPI): void {
	pi.on("project_trust", async (event): Promise<ProjectTrustEventResult> => {
		const originUrls = await getOriginRemoteUrls(pi, event.cwd);
		if (originUrls.length > 0 && originUrls.every(isTrustedGitHubRemote)) {
			return { trusted: "yes", remember: true };
		}

		return { trusted: "undecided" };
	});
}
