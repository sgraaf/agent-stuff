---
description: Create a Git commit for the staged changes with a concise, descriptive subject
argument-hint: "[extra guidance]"
---

Load and follow the `commit` skill (read its `SKILL.md` from the skill directory advertised in your system prompt).

Scope: the currently staged changes, plus any files the guidance names, with optional guidance: ${@:-none}.

The skill defines the message format, the steps and the constraints; follow it exactly. Only commit -- do not push.
