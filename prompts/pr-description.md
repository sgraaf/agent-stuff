---
description: Draft a single-paragraph Pull Request or Merge Request body for the current branch
---

Load and follow the `pr-description` skill (read its `SKILL.md` from the skill directory advertised in your system prompt).

Scope: all committed changes on the current branch relative to its `origin` base branch. Draft only the body of a to-be-created Pull Request or Merge Request; do not create it, commit, or push.

The skill defines the base-branch selection, diff-review process, and output format; follow it exactly.
