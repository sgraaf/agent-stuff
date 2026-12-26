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

## Credits

- [`extensions/answer.ts`](extensions/answer.ts) is adapted from [Armin Ronacher's `answer.ts`](https://github.com/mitsuhiko/agent-stuff/blob/main/extensions/answer.ts), licensed under [Apache-2.0](https://github.com/mitsuhiko/agent-stuff/blob/main/LICENSE). Behavioural and design deviations:
  - Extraction defaults to Radius's `mistral-5-nano` and is configurable with `PI_ANSWER_MODEL`, `--answer-model <[provider/]model>`, or a per-invocation `/answer [provider/]model` argument (in increasing order of precedence). An unavailable model is an error instead of falling back through Codex, Haiku, or the active model. Extraction uses Pi 1.12's `ctx.modelRegistry.complete()` and does not require an active model.
  - The extraction prompt and schema also collect finite answer options. Questions with options use a selector with an always-available **Other** text editor; open-ended questions retain the multi-line editor. Choosing an option advances, and Escape in the Other editor returns to the selector.
  - Submit confirmation shows every question and answer (including unanswered markers), rather than only a one-line confirmation prompt.
  - The UI uses Pi's active theme, `SelectList`, focus propagation, TUI-mode guards, and narrow-width handling instead of hard-coded ANSI colours and older custom UI assumptions.
