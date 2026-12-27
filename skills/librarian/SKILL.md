---
name: librarian
description: "Cache and refresh remote git repositories under ~/.cache/git-repos/<host>/<org>/<repo> so future references can reuse a local copy. Use this skill when the user points you to a remote git repository as reference or you encountered a remote git repo through other means."
---

Use this skill when the user points you to a remote Git repository (HTTP(S) or SSH URLs, scp-like references such as `git@host:org/repo`, or `owner/repo` shorthand). Any Git host is supported.

The goal is to keep a reusable local checkout that is:

- **stable** (predictable path)
- **up to date** (periodic fetch + fast-forward when safe)
- **efficient** (partial clone with `--filter=blob:none`, no repeated full clones)

## Cache location

Repositories are stored at:

`~/.cache/git-repos/<host>/<org>/<repo>`

Example:

`github.com/mitsuhiko/minijinja` → `~/.cache/git-repos/github.com/mitsuhiko/minijinja`

## Command

From this skill's directory, run:

```bash
bash scripts/checkout.sh <repo> --path-only
```

Examples:

```bash
bash scripts/checkout.sh mitsuhiko/minijinja --path-only
bash scripts/checkout.sh github.com/mitsuhiko/minijinja --path-only
bash scripts/checkout.sh https://github.com/mitsuhiko/minijinja --path-only
bash scripts/checkout.sh git@gitlab.com:mitsuhiko/minijinja.git --path-only
bash scripts/checkout.sh ssh://git@git.example.com/mitsuhiko/minijinja.git --path-only
```

The script will:

1. Parse the repo reference into host/org/repo, preserving the SSH origin for SSH and scp-like references.
2. Clone if missing.
3. Reuse existing checkout if present.
4. Fetch from `origin` when stale (default interval: 300s).
5. Attempt a fast-forward merge if the checkout is clean and has an upstream.

## Update strategy

- Default behavior is **throttled refresh** (every 5 minutes) to avoid unnecessary network calls.
- Force immediate refresh with:

```bash
bash scripts/checkout.sh <repo> --force-update --path-only
```

## Recommended workflow

1. Resolve repository path via `scripts/checkout.sh --path-only`.
2. Use that path for searching, reading, and analysis.
3. On later references to the same repo, call `scripts/checkout.sh` again; it will find and update the cached checkout.

## If edits are needed

Prefer not to edit directly in the shared cache. Create a separate worktree or copy from the cached checkout for task-specific modifications.

## Notes

- `owner/repo` defaults to `github.com`; set `LIBRARIAN_DEFAULT_HOST` to default to another host.
- HTTP(S) and shorthand references use a canonical HTTPS origin. SSH and scp-like references retain their SSH origin instead of being rewritten to HTTPS.
