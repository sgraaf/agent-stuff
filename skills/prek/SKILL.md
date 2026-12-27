---
name: prek
description: "Use `prek`, the Rust reimplementation of `pre-commit`, for all Git hook work. Use whenever hooks must be run, installed, updated, or debugged before a commit, and whenever the command would otherwise be `pre-commit`."
---

Use `prek` instead of `pre-commit` for all Git hook work, including running, installing, updating, and debugging hooks before a commit.

## Quick Reference

```bash
prek run --all-files                           # Run every hook on all tracked files
prek run --files README.md skills/prek/SKILL.md  # Run hooks on specific files
prek run --directory skills                    # Run hooks on tracked files under a directory
prek install                                   # Install the Git hook shims
prek update                                    # Bump configured hook revisions
prek cache dir                                 # Show the cache location
prek cache size                                # Show the cache size
prek cache gc                                  # Remove unused cached data
prek cache clean                               # Remove all cached data
```

## Run Hooks

Run the complete hook suite before committing:

```bash
prek run --all-files
```

Limit the run to explicit files or to tracked files under a directory:

```bash
prek run --files path/to/file.py path/to/other-file.py
prek run --directory path/to/directory
```

Use hook selection, dry runs, and failure output to narrow down or diagnose problems:

```bash
prek run --all-files --fail-fast --show-diff-on-failure
prek run --all-files --dry-run
prek --verbose run --all-files
```

Use `prek list` to inspect configured hooks and `prek validate-config` to validate the configuration.

## Install Shims and Update Revisions

Install the Git hook shims:

```bash
prek install
```

Use `prek install --force` only when existing hook files should be overwritten.

Bump the configured repository revisions:

```bash
prek update
```

Review the resulting configuration changes and rerun `prek run --all-files`. Use `prek update --dry-run` to preview updates without modifying the configuration.

## Inspect and Clean the Cache

```bash
prek cache dir    # Locate the cache
prek cache size   # Measure cached data
prek cache gc     # Remove unused repositories, environments, and other data
prek cache clean  # Remove all prek cached data
```

Prefer `prek cache gc` for routine cleanup. Reserve `prek cache clean` for a clean-slate reset or suspected cache corruption; subsequent hook runs will recreate the required environments.

## This Package's Convention

The `shell` extension provides a `pre-commit` shim that delegates to `prek` with all arguments unchanged. Invoke `prek` directly for clarity, and do not use an explicit path to `pre-commit` to bypass the shim. Whenever a command would otherwise be `pre-commit`, substitute `prek` and preserve its arguments—for example, replace `pre-commit run --all-files` with `prek run --all-files`.
