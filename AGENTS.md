# AGENTS.md

This file provides guidance to Pi / OpenCode / Claude Code / OpenAI Codex / Gemini CLI or similar when working with code in this repository.

## Project model

- This is a directly loaded Pi package, not a compiled application. The `pi` field in `package.json` exposes `extensions/`, `prompts/`, and `skills/`; Pi supplies the peer dependencies at runtime. There is no bundle or generated output to update.
- Each TypeScript extension is an ES module whose default export receives `ExtensionAPI` and registers commands, shortcuts, tools, flags, or event handlers. Most extensions are self-contained, including their TUI components and state; there is no central application router or shared extension framework.
- Prompt templates and skills are Markdown resources with frontmatter. Prompt templates generally delegate to a skill rather than implementing behavior themselves. `/git-sync` is a split workflow: `extensions/git-sync.ts` selects the target and strategy, then dispatches `/skill:git-sync`; `skills/git-sync/SKILL.md` owns the actual stash/fetch/integrate/restore procedure.
- `README.md` is the user-facing resource catalog and also records adaptation and licensing credits. Update it when user-visible commands or behavior change, and preserve the existing attribution when modifying adapted resources.

## Development and validation

Install the working copy directly so edits remain live (replace the example path with this checkout's path):

```sh
pi install /path/to/agent-stuff
```

There is no build script, automated test suite, test runner, or single-test command configured. Use the checks below and exercise behavior interactively where appropriate, especially TUI overlays, keyboard shortcuts, session restoration, and tmux integration.

```sh
# Smoke-load the installed package and its extension registrations.
pi --help

# Smoke-load one working-tree extension without automatic extension discovery.
pi --no-extensions --extension ./extensions/answer.ts --help

# Read-only Biome lint/format checks for all extensions or one file.
npx --yes @biomejs/biome@2.6.12 check extensions
npx --yes @biomejs/biome@2.6.12 check extensions/answer.ts

# Apply the repository's configured Biome fixes to one file.
npx --yes @biomejs/biome@2.6.12 check --write --unsafe --error-on-warnings extensions/answer.ts

# Run every configured hook, or only hooks applicable to named files.
prek run --all-files
prek run --files AGENTS.md extensions/answer.ts
```

The hook suite is mutating: Ruff, Biome, mdformat, and Prettier can rewrite files. It also runs shellcheck and the repository's file-consistency checks. Biome covers `extensions/**` and enforces tabs, double quotes, a 100-column width, and the additional rules in `biome.json`; `pyproject.toml` targets Python 3.12 and enables all Ruff rules except its explicit ignore list.

## Runtime boundaries and persisted state

- **Session-aware UI:** `answer.ts`, `btw.ts`, `files.ts`, and `prompt-editor.ts` read Pi session state through `ctx.sessionManager`; interactive flows use `ctx.ui` and Pi TUI components. BTW runs a separate `Agent` with its own model and a restricted tool set, persists completed exchanges as custom session entries, restores them on session events, and only adds a summary to the main chat on explicit injection.
- **Mode state:** `prompt-editor.ts` stores modes in Pi's global agent directory or a trusted project's `.pi/modes.json`. Its `custom` mode is an in-memory overlay and must not be persisted. File locks, atomic replacement, and model/thinking event guards prevent concurrent writes and feedback loops.
- **Todo state:** `todos.ts` uses project-local `.pi/todos` by default or `PI_TODO_PATH`. Each todo is a Markdown file beginning with a JSON object (not YAML), with separate lock and settings files; startup can garbage-collect old closed todos. These are runtime data, not package source files.
- **Subagents:** `subagent.ts` has distinct parent and child modes in one entry point. The parent serializes calls and launches a child Pi in tmux; environment variables and an atomically written result file form the child-to-parent handshake. Runs live under the agent directory's `tmux-subagents/` tree and use a dedicated tmux socket. Preserve the attach flag, trust propagation, abort cleanup, and session reporting when changing this flow.
- **Shell interception:** `extensions/shell/index.ts` combines a bash spawn hook with executable PATH shims. The small launchers in `intercepted-commands/` all delegate to the shared `shim` dispatcher. Python blocking exists in both layers; explicit paths to `pre-commit` intentionally bypass the shim.

## Repository-specific workflows

- Use `uv` for Python and dependency workflows, and `prek` directly for Git hooks. The shell extension blocks `pip`, `pip3`, `poetry`, `python -m pip`, `python -m venv`, and `python -m py_compile`. For syntax checking without bytecode output, use `uv run python -m ast path/to/file.py >/dev/null`. Python CLIs added under `skills/` should be executable PEP 723 scripts using the `uv` shebang and Python 3.12 metadata, as documented in `skills/uv/SKILL.md`.
- Follow the domain procedure in the relevant `skills/*/SKILL.md` rather than reimplementing it in a prompt or extension. In particular, commit subjects are concise and imperative (at most 72 characters), without Conventional Commits prefixes; `/commit` and the commit skill do not push. The librarian skill's implementation is `skills/librarian/scripts/checkout.sh`, which maintains shared caches outside this repository.
