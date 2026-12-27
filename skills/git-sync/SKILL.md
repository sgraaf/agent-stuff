---
name: git-sync
description: "Stash staged and unstaged changes, update the current branch from origin's default or a named remote branch using rebase or merge, restore the stash, and resolve conflicts. Use when asked to sync, update, merge, or rebase a branch onto main, master, develop, or another remote branch, or when running /git-sync."
---

# Git sync

Update the current branch from a branch on `origin`, preserving local work throughout the operation. The `/git-sync` extension selects the inputs and dispatches `/skill:git-sync <rebase|merge> <origin/branch>`; this skill performs the actual Git procedure.

## Determine the operation

- The extension supplies the strategy and full remote-tracking target. For direct requests, infer `rebase` or `merge` and the target from the request. Ask the user to choose a strategy if it is not specified; do not guess.
- A target named as `develop`, `main`, or `master` means `origin/develop`, `origin/main`, or `origin/master`. Also accept a full `origin/...` or `refs/remotes/origin/...` name.
- If the target is omitted, use the remote default reported by `origin/HEAD`. If that is unavailable, use `origin/main`, then `origin/master`. Stop if no requested or default target exists on `origin`.
- Never push, switch to the target branch, or update a local target branch. Integrate the remote-tracking target into the current branch only.

## Procedure

1. **Inspect the repository before changing anything.**

   ```bash
   git status --short --branch
   git branch --show-current
   git rev-parse HEAD
   ```

   Record the current branch and original HEAD. Stop if HEAD is detached or if a rebase, merge, cherry-pick, or other operation is already in progress. Do not stack a new sync onto an unfinished operation.

2. **Stash all local work that could obstruct the sync.**

   Inspect `git status --porcelain=v1 --untracked-files=all`. If it is empty, record that no stash was created and continue; never apply or pop an older stash in this case.

   Otherwise, note the current stash head if one exists, then run:

   ```bash
   git stash push --include-untracked -m "pi git-sync: <current-branch> <- <target>"
   git rev-parse --verify refs/stash
   ```

   This includes staged, unstaged, and untracked files, but not ignored files. Confirm that the stash head advanced and record the new commit ID as `STASH_COMMIT`. Confirm the worktree is clean before continuing. If stashing fails or the new stash cannot be identified, stop without integrating.

3. **Fetch and resolve the exact target.**

   ```bash
   git fetch origin
   ```

   For a named target, verify the corresponding `refs/remotes/origin/...` commit after fetching. For an omitted target, run:

   ```bash
   git symbolic-ref --quiet --short refs/remotes/origin/HEAD
   git rev-parse --verify refs/remotes/origin/main
   git rev-parse --verify refs/remotes/origin/master
   ```

   Use the first available target in that order. If fetching fails or the target is invalid, restore the stash from step 2 before reporting the failure.

4. **Integrate the target into the current branch.**

   For `rebase`, replay the current branch's local commits onto the target:

   ```bash
   git rebase <origin/branch>
   ```

   For `merge`, merge the target into the current branch:

   ```bash
   git merge --no-edit <origin/branch>
   ```

   An already-up-to-date result is successful. Continue to stash restoration even when no commits needed to be replayed or merged.

5. **Resolve integration conflicts without discarding work.**

   - Inspect `git status`, `git diff --name-only --diff-filter=U`, the conflicted files, and their stage versions with `git ls-files -u`.
   - Resolve each conflict using both the incoming target changes and the current branch's intent. Stage resolved files with `git add <path>`.
   - During a rebase, run `GIT_EDITOR=true git rebase --continue`. Repeat the inspection and resolution for each subsequent conflicted commit.
   - During a merge, run `git commit --no-edit` after all conflicts are resolved and reviewed.
   - Never use `git rebase --skip`, `git reset --hard`, `git checkout -- .`, or `git clean` to make conflicts disappear. If a confident resolution is not possible, stop and ask the user whether to abort. Only after an approved `git rebase --abort` or `git merge --abort`, restore the stash and report that the sync was not completed.

6. **Restore the exact stash created above.**

   Skip this step when no stash was created. Otherwise apply the recorded commit, not an assumed `stash@{0}`:

   ```bash
   git stash apply --index <STASH_COMMIT>
   ```

   `--index` preserves the original staged/unstaged split when Git can restore it. Review `git status`, `git diff`, and `git diff --cached` to confirm that the local work returned.

   If applying the stash conflicts, keep the stash entry and resolve those conflicts against the newly integrated HEAD. Stage resolved paths and inspect both staged and unstaged diffs. Git may be unable to recreate the original index during a conflicted apply; report any staging that needs manual adjustment. If an untracked file would be overwritten, do not delete or overwrite it; ask the user or preserve it under a backup name before retrying.

   Only after all stashed changes are restored, find the stash entry whose hash still equals `STASH_COMMIT`:

   ```bash
   git stash list --format='%gd %H'
   git stash drop "stash@{n}"
   ```

   Replace `n` with the matching entry and verify its hash immediately before dropping it. Never drop an unverified or unrelated stash.

7. **Verify and report.**

   Confirm that the target is an ancestor of the new HEAD with `git merge-base --is-ancestor <origin/branch> HEAD`. Review `git status --short --branch` and the recent log. Run focused project checks affected by any conflict resolution. Report the target, strategy, resulting HEAD, restored-stash status, conflict resolutions, and check results. Expect local changes to remain when a stash was restored.

## Failure safety

- Before integration starts, restore the newly created stash after any fetch, target-validation, or startup failure.
- While a rebase or merge is in progress, finish it or obtain approval to abort it before restoring the stash.
- Keep the exact stash entry until its changes are safely restored, including after conflict resolution.
- Do not push the resulting branch unless the user separately and explicitly asks for a push.
