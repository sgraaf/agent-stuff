---
name: pr-description
description: "Draft a single-paragraph body for a Pull Request or Merge Request from all changes on the current branch. Use when asked to write a PR/MR description or body, or when running /pr-description."
---

# Pull Request / Merge Request description

Draft the body of a to-be-created Pull Request (PR) or Merge Request (MR) for the current branch. Return only the body; do not create the PR/MR, modify files, commit, or push.

## Procedure

1. Identify the current branch and its base branch. Use the target of `origin/HEAD` when available; otherwise use the first existing ref from `origin/main` and `origin/master`.

   ```sh
   git branch --show-current
   git symbolic-ref --quiet --short refs/remotes/origin/HEAD
   git rev-parse --verify refs/remotes/origin/main
   git rev-parse --verify refs/remotes/origin/master
   ```

   If the branch is detached or no base can be determined, ask the user for the base branch rather than guessing. Do not fetch, switch branches, or update local branches.

2. Review the complete diff from the merge base with the selected base branch to `HEAD`:

   ```sh
   git merge-base <base> HEAD
   git diff --name-status <base>...HEAD
   git diff --find-renames <base>...HEAD
   ```

   The triple-dot diff covers every commit unique to the current branch without including unrelated changes made only on the base branch. Read the full diff for every changed file; if the output is truncated, inspect the remaining files with path-limited diffs. Do not rely only on commit messages, a diffstat, or the latest commit. Uncommitted working-tree changes are outside this committed-branch diff; if any exist, tell the user that they are excluded.

3. Describe the purpose and the changes across the entire diff in **one single paragraph** of clear, concise prose. Cover the substantive behavioral and implementation changes rather than listing files or commits. Return no title, heading, bullets, preamble, or closing remarks.

Do NOT mention that `pre-commit` hooks or tests pass, and do not include hook, test, or CI/CD status. The repository's CI/CD will report those results.
