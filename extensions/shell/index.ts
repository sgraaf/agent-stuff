/**
 * Shell Extension - redirects Python tooling to uv and pre-commit to prek
 *
 * This extension overrides the bash tool to prepend intercepted-commands to PATH.
 * The shims intercept common developer commands and redirect agents to the
 * preferred tools:
 * - pip/pip3: Blocked with suggestions to use `uv add` or `uv run --with`.
 * - poetry: Blocked with uv equivalents (uv init, uv add, uv sync, uv run).
 * - python/python3: Redirected through `uv run` to a real interpreter path,
 *   with special handling to block `python -m pip`, `python -m venv`, and
 *   `python -m py_compile`.
 * - pre-commit: Delegates to `prek` with all arguments unchanged.
 *
 * The shim commands are small regular-file launchers that share one dispatcher
 * in the intercepted-commands directory, so npm packages retain every command.
 *
 * Credits: adapted from https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/uv.ts
 * and its intercepted-commands scripts (Apache-2.0). Behavioural and design
 * deviations from that version:
 * - The extension is renamed from uv to shell, and its shims live inside the
 *   extension directory instead of at the package root.
 * - Pi 1.12's createBashToolDefinition() supplies the complete tool definition
 *   accepted by pi.registerTool(). The spawn hook updates env.PATH directly
 *   instead of using commandPrefix, preserving the current working directory,
 *   Pi's session environment, and the built-in tool metadata and renderers.
 * - All command shims use small launchers around one dispatcher instead of
 *   maintaining separate copies. The python3 shim uses the same corrected
 *   interpreter fallback as python; the source python3 script accidentally
 *   searched for python3 again in its final fallback.
 * - pre-commit now executes prek, passing through arguments such as
 *   `run --all-files`, rather than invoking the Python pre-commit package.
 *
 * Note: PATH shims are bypassable via explicit command paths. To close that gap
 * for the Python workflows, this extension also blocks recognized disallowed
 * invocations at bash spawn time, including explicit interpreter paths.
 * Explicit paths to pre-commit are not rewritten and therefore bypass prek.
 */

import { delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import { createBashToolDefinition, type ExtensionAPI } from "@earendil-works/pi-coding-agent";

const interceptedCommandsPath = fileURLToPath(new URL("./intercepted-commands/", import.meta.url));

// Match commands at the start of a shell segment (start/newline/; /&& /|| /|).
const PIP_COMMAND_PATTERN = /(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?pip\s*(?:$|\s)/m;
const PIP3_COMMAND_PATTERN = /(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?pip3\s*(?:$|\s)/m;
const POETRY_COMMAND_PATTERN = /(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?poetry\s*(?:$|\s)/m;

// Match python invocations including explicit paths like .venv/bin/python
// and .venv/bin/python3.12.
const PYTHON_PIP_PATTERN =
	/(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?python(?:3(?:\.\d+)?)?\b[^\n;|&]*(?:\s-m\s*pip\b|\s-mpip\b)/m;
const PYTHON_VENV_PATTERN =
	/(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?python(?:3(?:\.\d+)?)?\b[^\n;|&]*(?:\s-m\s*venv\b|\s-mvenv\b)/m;
const PYTHON_PY_COMPILE_PATTERN =
	/(?:^|\n|[;|&]{1,2})\s*(?:\S+\/)?python(?:3(?:\.\d+)?)?\b[^\n;|&]*(?:\s-m\s*py_compile\b|\s-mpy_compile\b)/m;

function getPipBlockedMessage(command: string): string {
	return [
		`Error: ${command} is disabled. Use uv instead:`,
		"",
		"  To install a package for a script: uv run --with PACKAGE python script.py",
		"  To add a dependency to the project: uv add PACKAGE",
		"",
	].join("\n");
}

function getBlockedCommandMessage(command: string): string | null {
	if (PIP_COMMAND_PATTERN.test(command)) {
		return getPipBlockedMessage("pip");
	}

	if (PIP3_COMMAND_PATTERN.test(command)) {
		return getPipBlockedMessage("pip3");
	}

	if (POETRY_COMMAND_PATTERN.test(command)) {
		return [
			"Error: poetry is disabled. Use uv instead:",
			"",
			"  To initialize a project: uv init",
			"  To add a dependency: uv add PACKAGE",
			"  To sync dependencies: uv sync",
			"  To run commands: uv run COMMAND",
			"",
		].join("\n");
	}

	if (PYTHON_PIP_PATTERN.test(command)) {
		return [
			"Error: 'python -m pip' is disabled. Use uv instead:",
			"",
			"  To install a package for a script: uv run --with PACKAGE python script.py",
			"  To add a dependency to the project: uv add PACKAGE",
			"",
		].join("\n");
	}

	if (PYTHON_VENV_PATTERN.test(command)) {
		return [
			"Error: 'python -m venv' is disabled. Use uv instead:",
			"",
			"  To create a virtual environment: uv venv",
			"",
		].join("\n");
	}

	if (PYTHON_PY_COMPILE_PATTERN.test(command)) {
		return [
			"Error: 'python -m py_compile' is disabled because it writes .pyc files to __pycache__.",
			"",
			"  To verify syntax without bytecode output: uv run python -m ast path/to/file.py >/dev/null",
			"",
		].join("\n");
	}

	return null;
}

export default function (pi: ExtensionAPI): void {
	const bashTool = createBashToolDefinition(process.cwd(), {
		spawnHook: (ctx) => {
			const blockedMessage = getBlockedCommandMessage(ctx.command);
			if (blockedMessage) {
				throw new Error(blockedMessage);
			}

			const currentPath = ctx.env.PATH;
			return {
				...ctx,
				env: {
					...ctx.env,
					PATH: currentPath
						? `${interceptedCommandsPath}${delimiter}${currentPath}`
						: interceptedCommandsPath,
				},
			};
		},
	});

	pi.registerTool(bashTool);
}
