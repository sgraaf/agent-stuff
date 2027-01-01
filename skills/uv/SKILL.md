---
name: uv
description: "Use when running Python scripts or managing dependencies with uv instead of pip or venv. Covers PEP 723 scripts, uv_build, and repository conventions."
---

# uv

## Quick Reference

```sh
uv run script.py                   # Run a script
uv run --with requests script.py   # Run with ad-hoc dependency
uv run python -m ast foo.py >/dev/null  # Verify syntax without writing __pycache__
uv add requests                    # Add dependency to project
uv init --script foo.py            # Create script with inline metadata
```

## Inline Script Dependencies

```python
# /// script
# requires-python = ">=3.12"
# dependencies = ["requests"]
# ///
```

See [references/scripts.md](references/scripts.md) for full details on running scripts, locking, and reproducibility.

## Build Backend

Use `uv_build` for pure Python packages:

```toml
[build-system]
requires = ["uv_build>=0.9.28,<0.10.0"]
build-backend = "uv_build"
```

See [references/build.md](references/build.md) for project structure, namespaces, and file inclusion.

## This Package's Conventions

The `shell` extension overrides the `bash` tool and enforces the following rules:

- `pip`, `pip3`, and `poetry` are blocked. Use `uv add`, `uv run --with`, `uv init`, `uv sync`, and `uv run` instead.
- `python -m pip` and `python -m venv` are blocked, including recognized invocations through explicit interpreter paths. Use `uv add` or `uv run --with` for dependencies and `uv venv` for virtual environments.
- `python -m py_compile` is blocked because it writes bytecode to `__pycache__`. Verify syntax with `uv run python -m ast path/to/file.py >/dev/null` instead.
- The `python` and `python3` shims dispatch through `uv run`. The `pre-commit` shim delegates to `prek`; run `prek run --all-files` directly to execute every hook.

Python CLIs shipped in `skills/` are executable PEP 723 scripts. Put the `uv` shebang on the first line, followed immediately by inline script metadata, and mark the file executable:

```python
#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.12"
# dependencies = []
# ///
```

Run these CLIs directly (for example, `./script.py`) or with `uv run script.py`; do not install their dependencies with `pip`. Python code targets Python 3.12 (`target-version = "py312"` in `pyproject.toml`), so use `requires-python = ">=3.12"` in inline metadata and `uv run --python 3.12` when selecting an interpreter explicitly.
