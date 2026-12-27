---
name: commit
description: "Create Git commits or write commit messages with concise, imperative subjects. Use when the user asks to commit staged changes, asks for a commit message, or runs /commit."
---

Create a git commit for the current changes, or write a commit message without committing, using only a concise, imperative subject. If the caller names files or globs, limit the commit to those files.

## Format

- `subject` REQUIRED. Short, imperative, \<= 72 chars, no trailing period.
- Do NOT use Conventional Commits-style prefixes such as `feat:`, `fix:`, or `feat(api):`; do not add a type or scope.

## Notes

- Body is OPTIONAL. If needed, add a blank line after the subject and write short paragraphs.
- Do NOT include breaking-change markers or footers.
- Do NOT add sign-offs (no `Signed-off-by`).
- Only commit when asked; do NOT push. For message-only requests, return the message without staging or committing anything.
- When asked to commit staged changes, commit only the existing index; do NOT stage unstaged or untracked changes.
- If it is unclear whether a file should be included, ask the user which files to commit.
- Treat any caller-provided arguments as additional commit guidance. Common patterns:
  - Freeform instructions should influence the subject and body.
  - File paths or globs should limit which files to review and commit. If files are specified, only stage/commit those unless the user explicitly asks otherwise.
  - If arguments combine files and instructions, honor both. If a staged-only request is also limited to files, commit only the staged changes to those files.

## Steps

1. Infer whether the user wants a message only or a commit, whether the commit must be staged-only, and whether they provided specific file paths/globs and/or additional instructions.
2. Review `git status`, `git diff`, and `git diff --cached` to understand the current changes (limit to argument-specified files if provided).
3. (Optional) Run `git log -n 50 --pretty=format:%s` to see the repository's subject style.
4. If there are ambiguous extra files, ask the user for clarification before committing.
5. For message-only requests, return the subject (and optional body) and stop without changing the index or creating a commit.
6. For staged-only commits, do not stage anything else. Otherwise, stage only the intended files (all changes if no files were specified and the user asked to commit the current changes).
7. Run `git commit -m "<subject>"` (and `-m "<body>"` if needed), preserving any staged-only or file-specific restriction.
