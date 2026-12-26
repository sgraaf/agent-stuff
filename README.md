# sgraaf-agent-stuff

Pi package with custom extensions, prompt templates and skills for my (sgraaf) work.

## Install

```sh
pi install https://github.com/sgraaf/agent-stuff
```

While developing, install the checkout directly so edits are live and no git source is reset underneatch you:

```sh
pi install /path/to/agent-stuff
```

## Contents

| Path | Description |
| --- | --- |
| `extensions/answer.ts` | `/answer [provider/]model` and `ctrl+.` extract questions from the last assistant message into an interactive Q&A flow, using `mistral-5-nano` by default. |
| `extensions/btw.ts` | `/btw` opens a scrollable right-half side chat, `/btw <question>` asks immediately, `/btw inject` folds a summary into the main chat, and `/btw reset` clears the side thread. |
| `extensions/continue.ts` | `shift+alt+enter` sends a literal `continue` prompt only while the agent is fully idle; it never steers or queues a message mid-run. |
| `extensions/files.ts` | `/files` and `ctrl+shift+o` browse Git and session-referenced files with reveal, open, edit, and diff actions; `ctrl+shift+r` reveals the latest existing file reference in the file manager. |
| `extensions/prompt-editor.ts` | `/mode`, `ctrl+shift+m`, and `ctrl+space` manage persistent model/thinking modes with editor-border labels and cross-session prompt history. |
| `extensions/shell/index.ts` | Overrides `bash` to route Python, pip, and Poetry workflows through `uv` and delegate `pre-commit` to `prek`, using extension-local shared shims and spawn-time blocks. |
| `extensions/subagent.ts` | Runs one delegated task at a time in an observable tmux-backed Pi child, with live pane previews, attach/capture/cleanup commands, model overrides, and preserved child sessions. |
| `extensions/todos.ts` | `/todos` opens a searchable todo manager and the `todo` tool manages file-backed tasks with assignments, locking, and garbage collection in `<CONFIG_DIR_NAME>/todos` (`.pi/todos` by default) or `PI_TODO_PATH`. |
| `extensions/whimsical.ts` | Replaces the default working message with a random whimsical phrase at each turn and restores the default at turn end. |

## Credits

- [`extensions/answer.ts`](extensions/answer.ts) is adapted from [Armin Ronacher's `answer.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/answer.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - Extraction defaults to Radius's `mistral-5-nano` and is configurable with `PI_ANSWER_MODEL`, `--answer-model <[provider/]model>`, or a per-invocation `/answer [provider/]model` argument (in increasing order of precedence). An unavailable model is an error instead of falling back through Codex, Haiku, or the active model. Extraction uses Pi 1.12's `ctx.modelRegistry.complete()` and does not require an active model.
  - The extraction prompt and schema also collect finite answer options. Questions with options use a selector with an always-available **Other** text editor; open-ended questions retain the multi-line editor. Choosing an option advances, and Escape in the Other editor returns to the selector.
  - Submit confirmation shows every question and answer (including unanswered markers), rather than only a one-line confirmation prompt.
  - The UI uses Pi's active theme, `SelectList`, focus propagation, TUI-mode guards, and narrow-width handling instead of hard-coded ANSI colours and older custom UI assumptions.
- [`extensions/btw.ts`](extensions/btw.ts) is adapted from [Armin Ronacher's `btw.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/btw.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - Side and summary requests use Pi 1.12's low-level `Agent` and `ctx.modelRegistry.streamSimple()`, sharing the active provider and authentication runtime instead of relying on older `createAgentSession` assumptions. The side session starts with the main conversation as context, can use the read, bash, edit, and write tools, and persists completed exchanges as custom session entries.
  - The capturing overlay occupies the right half of the screen at full height minus the footer row, rather than forming an 80% centered box, so the main chat remains visible.
  - `/btw` reopens the existing thread without a continuation/reset prompt. Injection and reset are explicit command arguments, and closing the pane no longer opens another prompt.
  - The complete transcript uses `ScrollView` with PageUp/PageDown and fullscreen mousewheel support instead of showing only the last six exchanges. Streaming follows the end only while the reader is there, and the typed draft survives closing and reopening the pane.
- [`extensions/continue.ts`](extensions/continue.ts) is adapted from [Armin Ronacher's `continue.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/continue.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - No intentional behavioural deviations: `shift+alt+enter` still sends the literal `continue` prompt only while the agent is fully idle, and never steers or queues a message mid-run.
  - No API compatibility changes were needed; the source already uses Pi 1.12's public `registerShortcut()`, `ctx.isIdle()`, and `pi.sendUserMessage()` APIs. The expanded credit/deviation docstring is a documentation-only change.
- [`extensions/files.ts`](extensions/files.ts) is adapted from [Armin Ronacher's `files.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/files.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - The macOS-only Quick Look action is removed. `ctrl+shift+r` now reveals the latest existing file reference in the platform's file manager instead of opening Quick Look, and the browser's reveal action is labelled **Reveal in file manager** rather than **Reveal in Finder**.
  - Custom pickers require Pi 1.12's `tui` mode rather than every UI-capable mode (RPC has UI but no `ctx.ui.custom()`). They also propagate focus to the search input, capture list viewport input, and report blocked/question status using Pi 1.12's custom-component APIs.
- [`extensions/prompt-editor.ts`](extensions/prompt-editor.ts) is adapted from [Armin Ronacher's `prompt-editor.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/prompt-editor.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - Pi 1.12 public APIs replace hard-coded paths and older internal assumptions: `getAgentDir()`, `CONFIG_DIR_NAME`, typed session entries, the complete `ThinkingLevel` union (including `max`), and `thinking_level_select` are used. Manual thinking changes now enter the non-persisted **custom** overlay like manual model changes.
  - Model picking uses `ctx.scopedModels`, `ctx.modelRegistry`, and `ctx.ui.select()`. Pi 1.12's `ModelSelectorComponent` requires the private `ModelRuntime`, which is not exposed to extensions; the public picker also works in RPC mode.
  - The custom editor is installed only in TUI mode. It copies cached render lines and recomputes border colours through a provider on every render instead of monkey-patching and locking `CustomEditor.borderColor`.
  - Project modes are read only for trusted projects. Prompt history uses `ctx.sessionManager.getSessionDir()` (including custom session directories), the session parser, and both string and text-block user message content.
- [`extensions/shell/index.ts`](extensions/shell/index.ts) and its [`intercepted-commands`](extensions/shell/intercepted-commands/) shims are adapted from [Armin Ronacher's `uv.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/uv.ts) and [shim scripts](https://github.com/mitsuhiko/agent-stuff/tree/main/intercepted-commands), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - The extension is renamed from `uv` to `shell`, and its shims live inside the extension directory instead of at the package root.
  - Pi 1.12's `createBashToolDefinition()` supplies the complete tool definition accepted by `pi.registerTool()`. The spawn hook updates `env.PATH` directly instead of using `commandPrefix`, preserving the current working directory, Pi's session environment, and the built-in tool metadata and renderers.
  - All command shims are small regular-file launchers around one shared dispatcher instead of separate copies, so npm packages retain every command. The `python3` shim uses the same corrected interpreter fallback as `python`; the source `python3` script accidentally searched for `python3` again in its final fallback.
  - `pre-commit` now executes `prek`, passing through arguments such as `run --all-files`, rather than invoking the Python pre-commit package.
  - PATH shims remain bypassable via explicit command paths. Spawn-time blocks cover recognized Python workflows, including explicit interpreter paths, but explicit paths to `pre-commit` are not rewritten and therefore bypass `prek`.
- [`extensions/subagent.ts`](extensions/subagent.ts) is adapted from [Armin Ronacher's `subagent.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/subagent.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - There are no intentional behavioural deviations.
  - Pi 1.12's declared `agent_settled` overload replaces the source's `pi.on` compatibility cast. Repository lint conformance also applies formatting/import ordering, type aliases, module-scope regular expressions, and an explicit `Stats` annotation; these are design-only changes.
- [`extensions/todos.ts`](extensions/todos.ts) is adapted from [Armin Ronacher's `todos.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/todos.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - The default todo directory follows Pi 1.12's `CONFIG_DIR_NAME` instead of hard-coding `.pi`; `PI_TODO_PATH` still overrides it.
  - Pi 1.12's injected `KeybindingsManager`, readonly `Component` render types, and renderer-context `keyHint()` are used. Clipboard copies await the now-async `copyToClipboard()`, and locked todo mutations also share Pi's `withFileMutationQueue()` in addition to their cross-process locks.
  - The custom manager is guarded by `ctx.mode === "tui"`, not `ctx.hasUI`, because RPC has UI but no custom components. Non-TUI modes get a plain-text list.
  - Repository lint and type-check conformance apply formatting/import ordering, type aliases, module-scope regular expressions, and type narrowing, and remove an unused synchronous list helper. These are design-only changes.
- [`extensions/whimsical.ts`](extensions/whimsical.ts) is adapted from [Armin Ronacher's `whimsical.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/whimsical.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - No intentional behavioural deviations: a random phrase is still selected at `turn_start`, and the default working message is restored at `turn_end`.
  - No API compatibility changes were needed; the source already uses Pi 1.12's public `ExtensionAPI`, `turn_start`/`turn_end`, and `ctx.ui.setWorkingMessage()` APIs. Pi retains its documented no-op behaviour for working-message updates outside TUI mode.
  - Repository lint conformance applies Biome's tab indentation. The expanded credit/deviation docstring is a documentation-only change.
