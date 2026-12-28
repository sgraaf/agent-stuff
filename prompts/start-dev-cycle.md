---
description: "Start a new development cycle by adding an \"Unreleased\" section to `CHANGELOG.md`."
---

# Start a development cycle

Prepare `CHANGELOG.md` for a new development cycle and commit the change, but never push anything.

1. Read `CHANGELOG.md`. If it already has an `Unreleased` section, tell the user and stop without changing files or creating a commit.

2. Find the previous release tag from the most recent version section in `CHANGELOG.md`. If that section has a compare URL, use the tag after the final `...` in the URL. Otherwise, derive the tag from the section's version using the tag format shown in the other compare URLs. If there are no compare URLs, use `git tag --list` to find the existing tag for that exact version. Do not use `git describe`, because it can select a nearer non-release tag. Verify that the selected tag exists:

   ```sh
   git rev-parse --verify "<latest-release-tag>^{commit}"
   ```

   If the tag cannot be determined unambiguously or does not exist, tell the user and stop without changing files or creating a commit.

   Determine the repository URL from the existing compare URLs in `CHANGELOG.md` by removing `/compare/...` and everything after it. If there are no compare URLs, fall back to:

   ```sh
   git remote get-url origin
   ```

   Convert the remote to a browsable repository URL and remove any trailing `.git`.

3. Above the most recent version section, add an `Unreleased` header with a compare URL pointing at `<latest-release-tag>...HEAD`, followed by a blank line. Replace the example repository and tag with the values discovered above:

   ```markdown
   ## [Unreleased](https://github.com/sgraaf/sgraaf/compare/2026.3.0...HEAD)

   ```

4. Stage the change and show the staged diff:

   ```sh
   git add CHANGELOG.md
   git diff --staged
   ```

   Ensure the staged diff contains only the intended `CHANGELOG.md` change before committing.

5. Create a new commit with the message `Start new development cycle`:

   ```sh
   git commit -m "Start new development cycle"
   ```
