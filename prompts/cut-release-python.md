---
description: "Prepare a release of a Python project: bump the version, finalize CHANGELOG.md, and stage the changes."
argument-hint: "[major|minor|patch|<version>]"
---

# Cut a Python release

Prepare a release, create a new commit and tag, but never push anything. The optional argument is `major`, `minor`, `patch`, or an explicit `<version>`.

Version or bump level: ${@:-derive it from the declared scheme and Unreleased entries}.

1. Before changing anything, check the index and worktree:

   ```sh
   git status --short
   ```

   If this reports any staged, unstaged, or untracked changes, tell the user and stop. The release must start with a clean index and worktree.

2. Read `CHANGELOG.md`. Determine the versioning scheme it declares (for example, Semantic Versioning or Calendar Versioning) and the tag format used in its compare URLs (for example, `1.2.3` versus `v1.2.3`). Identify the current version from `pyproject.toml`. If the changelog has no `Unreleased` section or that section is empty, tell the user and stop without changing anything.

3. Determine the new version:

   - If the user passed a version or bump level in the arguments, use it.
   - Otherwise derive it from the declared scheme and the `Unreleased` entries. For SemVer, breaking changes or removals require a major bump (a minor bump while the current version is below `1.0.0`), new features require a minor bump, and only fixes require a patch bump. For CalVer, use today's date in the declared format.
   - State the current version, the new version, and why that version was selected.

4. Check that the version is set statically in `pyproject.toml`. If it is dynamic, tell the user and stop. Otherwise bump it with:

   ```sh
   uv version <new-version>
   ```

   This must update both `pyproject.toml` and `uv.lock`.

5. Update `CHANGELOG.md`:

   - Rename the `Unreleased` header to the new version with today's date, matching the existing style (for example, `## [1.3.0] - 2026-10-18`).
   - Update the release compare URL to `<previous-tag>...<new-tag>`, preserving the tag format used by the existing compare URLs.
   - Directly under the new version header, add a short highlights paragraph in plain prose. Start it with `This release` and summarize the most important changes in plain prose.

6. Stage the changes and show the staged diff:

   ```sh
   git add pyproject.toml uv.lock CHANGELOG.md
   git diff --staged
   ```

   Ensure the staged diff contains only the intended release changes in `pyproject.toml`, `uv.lock`, and `CHANGELOG.md`. If any other file or unrelated hunk is staged, stop without committing or tagging.

7. Create a new commit with the message `Prepare <version>`:

   ```sh
   git commit -m "Prepare <version>"
   ```

8. Create a new tag using the tag format declared by the changelog:

   ```sh
   git tag <new-tag>
   ```

Never push the commit or tag.
