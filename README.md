# agent-stuff

Pi package with custom extensions, prompt templates and skills for my (sgraaf) work.

This repository is directly inspired by `https://github.com/mitsuhiko/agent-stuff` and copies/adapts some of its resources. See [Credits](#credits) for attribution and adaptation details.

## Install

```sh
pi install https://github.com/sgraaf/agent-stuff
```

While developing, install the repository directly so edits are live and no git source is reset underneatch you:

```sh
pi install /path/to/agent-stuff
```

## Contents

### Extensions

- [`answer.ts`](extensions/answer.ts): `/answer [provider/]model` and `ctrl+.` extract questions from the last assistant message into an interactive Q&A flow, using `mistral-5-nano` by default.
- [`btw.ts`](extensions/btw.ts): `/btw` opens a scrollable right-half side chat, `/btw <question>` asks immediately, `/btw inject` folds a summary into the main chat, and `/btw reset` clears the side thread.
- [`continue.ts`](extensions/continue.ts): `shift+alt+enter` sends a literal `continue` prompt only while the agent is fully idle; it never steers or queues a message mid-run.
- [`files.ts`](extensions/files.ts): `/files` and `ctrl+shift+o` browse Git and session-referenced files with reveal, open, edit, and diff actions; `ctrl+shift+r` reveals the latest existing file reference in the file manager.
- [`git-sync.ts`](extensions/git-sync.ts): `/git-sync [rebase\|merge] [branch]` selects an `origin` target and integration strategy, then dispatches the `git-sync` skill; the target defaults to `pi.gitSync.target`, `origin/HEAD`, or the `main`/`master` fallback.
- [`prompt-editor.ts`](extensions/prompt-editor.ts): `/mode`, `ctrl+shift+m`, and `ctrl+space` manage persistent model/thinking modes with editor-border labels and cross-session prompt history.
- [`shell/index.ts`](extensions/shell/index.ts): Overrides `bash` to route Python, pip, and Poetry workflows through `uv` and delegate `pre-commit` to `prek`, using extension-local shared shims and spawn-time blocks.
- [`subagent.ts`](extensions/subagent.ts): Runs one delegated task at a time in an observable tmux-backed Pi child, with live pane previews, attach/capture/cleanup commands, model overrides, and preserved child sessions.
- [`todos.ts`](extensions/todos.ts): `/todos` opens a searchable todo manager and the `todo` tool manages file-backed tasks with assignments, locking, and garbage collection in `<CONFIG_DIR_NAME>/todos` (`.pi/todos` by default) or `PI_TODO_PATH`.
- [`trust-github-repos.ts`](extensions/trust-github-repos.ts): Automatically trusts and remembers GitHub checkouts owned by `sgraaf` when every `origin` URL matches, before project-local resources load.
- [`unified-edit.ts`](extensions/unified-edit.ts): Replaces `edit` with one text payload for multi-file marked row scripts or Codex/apply_patch-style patches, with preflight validation, diff previews, and per-file mutation queues.
- [`whimsical.ts`](extensions/whimsical.ts): Replaces the default working message with a random whimsical phrase at each turn and restores the default at turn end.

### Prompt templates

- [`code-simplify-python.md`](prompts/code-simplify-python.md): Defines `/code-simplify-python [scope]` to load the `code-simplify-python` skill and simplify the specified Python code, defaulting to recently changed code, without changing behaviour.
- [`commit.md`](prompts/commit.md): Defines `/commit [extra guidance]` to load the `commit` skill and commit staged changes plus any files named in the guidance, without pushing.
- [`cut-release-python.md`](prompts/cut-release-python.md): Defines `/cut-release-python [major\|minor\|patch\|<version>]` to prepare a Python release, finalize `CHANGELOG.md`, and create a local commit and tag without pushing.
- [`init.md`](prompts/init.md): Defines `/init` to analyze the codebase and create or update `AGENTS.md` with commonly used commands and high-level architecture guidance.
- [`pr-description.md`](prompts/pr-description.md): Defines `/pr-description` to load the `pr-description` skill and draft a single-paragraph Pull Request or Merge Request body from the current branch's complete diff, without creating the PR/MR.
- [`start-dev-cycle.md`](prompts/start-dev-cycle.md): Defines `/start-dev-cycle` to add an `Unreleased` section with a compare URL to `CHANGELOG.md`, then stage and commit the change locally without pushing.

### Skills

- [`commit`](skills/commit/SKILL.md): Creates Git commits or writes commit messages with concise, imperative subjects; supports staged-only and caller-specified-file commits, and is intended for `/commit`.
- [`code-simplify-python`](skills/code-simplify-python/SKILL.md): Simplifies working Python into clear, modern, Pythonic code while preserving behavior, guided by PEP 20, PEP 8, relevant Python standards, and Python-specific idioms.
- [`frontend-design`](skills/frontend-design/SKILL.md): Designs and reviews restrained web interfaces with motivated visual choices, grounded palettes, literal copy, and no decorative noise or generic AI styling.
- [`git-sync`](skills/git-sync/SKILL.md): Stashes local work, fetches and rebases or merges the current branch from an `origin` branch, restores the stash, and resolves conflicts; used by `/git-sync`.
- [`librarian`](skills/librarian/SKILL.md): Caches and refreshes remote Git repositories from any host under `~/.cache/git-repos`, preserving SSH origins and reusing clean checkouts with throttled fetches and safe fast-forwards.
- [`prek`](skills/prek/SKILL.md): Runs, installs, updates, and debugs Git hooks with `prek`, including file-scoped runs and hook-cache inspection and cleanup; replaces `pre-commit`.
- [`pr-description`](skills/pr-description/SKILL.md): Drafts a single-paragraph Pull Request or Merge Request body by reviewing every committed change from the current branch's merge base with its `origin` base branch to `HEAD`; intended for `/pr-description`.
- [`uv`](skills/uv/SKILL.md): Runs Python and manages dependencies with `uv`, using PEP 723 inline metadata, `uv_build`, and this package's blocked-command and Python 3.12 conventions.

## Credits

Adapted resources retain their original licenses. Full third-party license notices are reproduced in [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

- [`skills/code-simplify-python/SKILL.md`](skills/code-simplify-python/SKILL.md), adapted from Addy Osmani's [`code-simplification/SKILL.md`](https://github.com/addyosmani/agent-skills/blob/main/skills/code-simplification/SKILL.md), licensed under [MIT](https://github.com/addyosmani/agent-skills/blob/main/LICENSE):
  - **Behavioural deviations:** the skill is restricted to Python, requires checking supported Python versions and project tool configuration, and explicitly verifies exception, iterator, resource-management, and asynchronous semantics.
  - **Design deviations:** the skill is renamed `code-simplify-python`; all examples are Python; non-Python guidance is removed; and canonical PEP 20/PEP 8 direction, a relevant PEP map, Python idioms, and Python-specific guidance are added.
- The following resources are adapted from [Armin Ronacher's `agent-stuff`](https://github.com/mitsuhiko/agent-stuff), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE):
  - [`extensions/answer.ts`](extensions/answer.ts), adapted from [`answer.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/answer.ts) with the following meaningful differences:
    - Extraction defaults to Radius's `mistral-5-nano` and is configurable with `PI_ANSWER_MODEL`, `--answer-model <[provider/]model>`, or a per-invocation `/answer [provider/]model` argument (in increasing order of precedence). An unavailable model is an error instead of falling back through Codex, Haiku, or the active model, and extraction does not require an active model.
    - The extraction prompt and schema also collect finite answer options. Questions with options use a selector with an always-available **Other** text editor; open-ended questions retain the multi-line editor. Choosing an option advances, and Escape in the Other editor returns to the selector.
    - Submit confirmation shows every question and answer (including unanswered markers), rather than only a one-line confirmation prompt.
    - The UI uses Pi's active theme and handles narrow widths instead of relying on hard-coded ANSI colours.
  - [`extensions/btw.ts`](extensions/btw.ts), adapted from [`btw.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/btw.ts) with the following meaningful differences:
    - The capturing overlay occupies the right half of the screen at full height minus the footer row, rather than forming an 80% centered box, so the main chat remains visible.
    - `/btw` reopens the existing thread without a continuation/reset prompt. Injection and reset are explicit command arguments, and closing the pane no longer opens another prompt.
    - The complete transcript is scrollable with PageUp/PageDown and mousewheel support instead of showing only the last six exchanges. Streaming follows the end only while the reader is there.
  - [`extensions/continue.ts`](extensions/continue.ts), adapted from [`continue.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/continue.ts) without meaningful differences.
  - [`extensions/files.ts`](extensions/files.ts), adapted from [`files.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/files.ts) with the following meaningful differences:
    - The macOS-only Quick Look action is removed. `ctrl+shift+r` now reveals the latest existing file reference in the platform's file manager instead of opening Quick Look, and the browser's reveal action is labelled **Reveal in file manager** rather than **Reveal in Finder**.
  - [`extensions/prompt-editor.ts`](extensions/prompt-editor.ts), adapted from [`prompt-editor.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/prompt-editor.ts) with the following meaningful differences:
    - Manual thinking changes enter the non-persisted **custom** overlay, matching manual model changes.
    - Project modes are read only for trusted projects.
  - [`extensions/shell/index.ts`](extensions/shell/index.ts) and its [`intercepted-commands`](extensions/shell/intercepted-commands/) shims, adapted from [`uv.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/uv.ts) and the original [shim scripts](https://github.com/mitsuhiko/agent-stuff/tree/main/intercepted-commands) with the following meaningful differences:
    - The extension is renamed from `uv` to `shell`, and its shims live inside the extension directory instead of at the package root.
    - All command shims use small launchers around one shared dispatcher instead of maintaining separate copies, so npm packages retain every command.
    - `pre-commit` now executes `prek`, passing through arguments such as `run --all-files`, rather than invoking the Python pre-commit package. Explicit paths to `pre-commit` are not rewritten and therefore bypass `prek`.
  - [`extensions/subagent.ts`](extensions/subagent.ts), adapted from [`subagent.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/subagent.ts) without meaningful differences.
  - [`extensions/todos.ts`](extensions/todos.ts), adapted from [`todos.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/todos.ts) without meaningful differences.
  - [`extensions/trust-github-repos.ts`](extensions/trust-github-repos.ts), adapted from [`trust-github-repos.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/trust-github-repos.ts) with the following meaningful differences:
    - **Behavioural deviations:** only GitHub owner `sgraaf` is trusted instead of `earendil-works` and `mitsuhiko`.
    - **Design deviations:** regular expressions are module-level constants to satisfy Biome's `useTopLevelRegex` rule; remote parsing and matching behavior are unchanged.
  - [`extensions/unified-edit.ts`](extensions/unified-edit.ts), adapted from [`unified-edit.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/unified-edit.ts) with the following meaningful differences:
    - **Behavioural deviations:** unlike Pi's built-in `edit`, it accepts multi-file row scripts and Codex-style patches, including file additions and deletions. It preflights the complete plan, then commits changes file-by-file rather than atomically. Unlike the upstream extension, self-rendering honors Pi 1.12.0's configurable `outputPad` instead of using fixed one-column padding.
    - **Design deviations:** unlike Pi's built-in `edit`, it uses one text payload and an inlined fuzzy matcher extended with whole-line matching. The adaptation uses TypeBox, Pi 1.12.0 public tool/theme types with a derived render context, unknown error narrowing, and module-level regular expressions; upstream parsing and matching behavior is otherwise unchanged.
  - [`extensions/whimsical.ts`](extensions/whimsical.ts), adapted from [`whimsical.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/whimsical.ts) without meaningful differences.
  - [`skills/commit/SKILL.md`](skills/commit/SKILL.md), adapted from [`SKILL.md`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/commit/SKILL.md) with the following meaningful differences:
    - Commit subjects are concise and imperative without Conventional Commits type or scope prefixes.
    - The skill also writes messages without committing, supports staged-only commits, and is intended to be invoked by `/commit`.
  - [`skills/librarian/SKILL.md`](skills/librarian/SKILL.md) and [`skills/librarian/scripts/checkout.sh`](skills/librarian/scripts/checkout.sh), adapted from the original [`SKILL.md`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/librarian/SKILL.md) and [`checkout.sh`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/librarian/checkout.sh) with the following meaningful differences:
    - The script lives under `skills/librarian/scripts/`, and the skill's commands use that location.
    - SSH and scp-like references retain their SSH `origin` instead of being rewritten to HTTPS, so GitLab, Gitea, Forgejo, and other Git hosts work. Scp-like parsing also accepts arbitrary SSH users and hosts rather than only `git@`.
    - HTTP(S) and shorthand references still use canonical HTTPS origins; `owner/repo` defaults to GitHub but can be changed with `LIBRARIAN_DEFAULT_HOST`.
  - [`skills/uv/SKILL.md`](skills/uv/SKILL.md), [`skills/uv/references/build.md`](skills/uv/references/build.md), and [`skills/uv/references/scripts.md`](skills/uv/references/scripts.md), adapted from the original [`SKILL.md`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/uv/SKILL.md), [`build.md`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/uv/build.md), and [`scripts.md`](https://github.com/mitsuhiko/agent-stuff/blob/main/skills/uv/scripts.md) with the following meaningful differences:
    - The reference documents live under `skills/uv/references/`, and the skill links to them there.
    - The skill documents the local `shell` extension's blocked commands and `uv`/`prek` routing, the executable PEP 723 plus `uv` shebang convention for Python skill CLIs, and the Python 3.12 (`py312`) target.
