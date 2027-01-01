---
name: code-simplify-python
description: "Use when refactoring working Python for readability or reduced complexity, including inline code. Preserve behavior and improve clarity."
---

# Python Code Simplification

> Adapted from Addy Osmani's `code-simplification` skill as a Python-only, process-driven skill for AI coding agents.

## Overview

Simplify Python by reducing accidental complexity while preserving observable behavior. The goal is not the fewest lines; it is proper, clean, modern, Pythonic code that is easier to read, understand, modify, and debug.

Use **PEP 20 — The Zen of Python** as the canonical statement of Python's values and **PEP 8 — Style Guide for Python Code** as the canonical guide for code layout and naming. Project conventions, formatter configuration, and the oldest supported Python version refine how those standards apply.

Every simplification must pass a simple test: “Would a new team member understand this faster than the original?”

For detailed guidance, see [Python simplification patterns](references/patterns.md) and [Python standards and conventions](references/standards.md).

## When to Use

- After a feature works and its tests pass, but the implementation is heavier than necessary.
- During code review when readability or complexity issues are flagged.
- When Python code has deep nesting, long functions, unclear names, or duplicated logic.
- When refactoring code written under time pressure.
- When consolidating related logic scattered across Python modules.
- After merges introduce duplication or inconsistency.

**When not to use:**

- The code is already clean and readable; do not simplify for its own sake.
- You do not yet understand what the code does; comprehend it before simplifying.
- The code is performance-critical and the simpler version would be measurably slower.
- You are about to rewrite the module entirely; simplifying throwaway code wastes effort.
- The requested change also fixes behavior, adds a feature, or drops support for a Python version; keep those concerns separate.

## The Five Principles

### 1. Preserve Behavior Exactly

Do not change what the code does, only how it expresses it. Inputs, outputs, side effects, exception behavior, and edge cases must remain equivalent. In Python, also preserve evaluation order, iteration order and laziness, resource cleanup, and asynchronous scheduling unless a change is explicitly requested.

Before every change, ask:

- Does this produce equivalent results for every input?
- Does it preserve exception types, messages, propagation, and chaining?
- Does it preserve side effects and their ordering?
- Does it preserve iterator, generator, context-manager, and async behavior?
- Do all existing tests still pass without modification?

If you are unsure whether a simplification preserves behavior, do not make it. Report the possible improvement separately instead.

### 2. Follow Project Conventions and Python Standards

Simplification should make code more consistent with the codebase, not impose personal preferences. Before simplifying:

1. Read `AGENTS.md`, `pyproject.toml`, and other project guidance that exists.
2. Study neighboring modules for established patterns.
3. Check the supported Python versions and configured formatter, linter, and type checker.
4. Match the project's import ordering, naming, error handling, documentation, and type-annotation conventions.
5. Apply [PEP 20](https://peps.python.org/pep-0020/) to design choices and [PEP 8](https://peps.python.org/pep-0008/) to layout and naming, using [PEP 257](https://peps.python.org/pep-0257/) for docstrings where applicable.

A simplification that breaks project consistency is churn, not simplification.

### 3. Prefer Clarity Over Cleverness

Explicit Python is better than compact Python when the compact version requires a mental pause to parse. Comprehensions, conditional expressions, unpacking, and assignment expressions are useful only when they make the intent clearer.

```python
# Unclear: a dense nested conditional expression
label = (
    "New"
    if item.is_new
    else "Updated"
    if item.is_updated
    else "Archived"
    if item.is_archived
    else "Active"
)

# Clear: named concept and readable branches
def get_status_label(item: Item) -> str:
    if item.is_new:
        return "New"
    if item.is_updated:
        return "Updated"
    if item.is_archived:
        return "Archived"
    return "Active"
```

### 4. Maintain Balance

Simplification has a failure mode: over-simplification. Watch for these traps:

- **Inlining too aggressively** — removing a helper that gives a concept a name can make its call site harder to read.
- **Combining unrelated logic** — merging two focused functions into one complex function is not simpler.
- **Removing useful abstraction** — some abstractions exist for extensibility, invariants, or testability.
- **Replacing every loop with a comprehension** — a multi-step loop is often clearer than a dense comprehension.
- **Using newer syntax everywhere** — `match`, assignment expressions, and advanced unpacking are tools, not requirements.
- **Optimizing for line count** — fewer lines are not the goal; easier comprehension is.

### 5. Scope to What Changed

Default to simplifying recently modified code. Avoid drive-by refactors of unrelated code unless explicitly asked to broaden scope. Unscoped simplification creates noise and risks unintended regressions.

## The Simplification Process

### Step 1: Understand Before Touching (Chesterton's Fence)

Before changing or removing anything, understand why it exists. If you see a fence across a road and do not understand why it is there, do not tear it down. First understand the reason, then decide whether it still applies.

Before simplifying, answer:

- What is this code's responsibility?
- What calls it, and what does it call?
- What are the edge cases and error paths?
- Which tests define the expected behavior?
- Does it rely on iteration order, lazy evaluation, descriptors, or other Python protocols?
- Why might it have been written this way: performance, compatibility, platform constraints, or history?
- What context does `git blame` or the surrounding history provide?

If you cannot answer these questions, read more context first.

### Step 2: Identify Simplification Opportunities

Treat these patterns as concrete signals, not automatic rewrite rules.

**Structural complexity:**

| Pattern | Signal | Possible simplification |
| --- | --- | --- |
| Deep nesting | Hard-to-follow control flow | Use guard clauses or extract a focused helper |
| Long functions | Multiple responsibilities | Split into cohesive functions with descriptive names |
| Nested conditional expressions | Requires a mental stack to parse | Use `if`/`elif`/`else` or a simple mapping |
| Positional boolean flags | Obscure calls such as `do_thing(True, False)` | Prefer keyword-only arguments or separate operations when the API may change |
| Repeated conditionals | The same check appears in several places | Extract a well-named predicate |
| Manual index-based iteration | `range(len(items))` obscures intent | Use `enumerate()`, direct iteration, or `zip()` as appropriate |

**Naming and readability:**

| Pattern | Signal | Possible simplification |
| --- | --- | --- |
| Generic names | `data`, `result`, `temp`, `val`, or `item` hides meaning | Use names such as `user_profile` or `validation_errors` when they add information |
| Non-PEP 8 names | Mixed or unclear naming | Use `snake_case` for functions and variables, `CapWords` for classes, and `UPPER_CASE` for constants |
| Misleading names | A function named `get_user` also mutates state | Rename it only if public API compatibility permits; otherwise document the behavior |
| Comments explaining “what” | `# increment counter` above `count += 1` | Delete the redundant comment |
| Comments explaining “why” | A retry explains an unreliable dependency | Keep the comment and consider a docstring for non-obvious contracts |

**Redundancy:**

| Pattern | Signal | Possible simplification |
| --- | --- | --- |
| Duplicated logic | The same nontrivial logic appears in several places | Extract shared code after confirming the uses are truly equivalent |
| Dead code | Unreachable branches, unused variables, or commented-out implementations | Remove after confirming they are truly unused |
| Unnecessary wrappers | A wrapper adds no naming, validation, or lifecycle value | Call the underlying operation directly |
| Over-engineered patterns | Layers of abstraction with only one implementation | Prefer the simplest design that satisfies real requirements |
| Redundant type operations | A `cast()` or assertion adds no information | Remove it only when the type checker and runtime contract still agree |

### Step 3: Apply Changes Incrementally

Make one simplification at a time and run the relevant tests after each change. Keep refactoring separate from feature and bug-fix changes, and commit only when requested.

For each simplification:

1. Make the change.
2. Run the relevant tests, formatter, linter, and type checker.
3. If verification passes, continue to the next independent simplification.
4. If verification fails, revert or reconsider the change before proceeding.

Avoid batching multiple simplifications into one untested change. If a refactor would touch more than 500 lines, invest in reliable automation rather than error-prone manual edits.

### Step 4: Verify the Result

After all simplifications, evaluate the whole diff:

- Is the simplified version genuinely easier to understand?
- Does it follow project conventions, PEP 8, and the values in PEP 20?
- Does it use syntax supported by every targeted Python version?
- Is the diff clean and reviewable?
- Would a teammate approve it as a net improvement?

If the “simplified” version is harder to understand or review, revert it. Not every simplification attempt succeeds.

## Common Rationalizations

| Rationalization | Reality |
| --- | --- |
| “It works, so there is no need to touch it.” | Working code that is hard to read will be hard to fix. Simplify when the improvement justifies the regression risk. |
| “Fewer lines are always simpler.” | A nested conditional expression or dense comprehension can be harder to understand than several clear statements. |
| “Comprehensions are always more Pythonic.” | Pythonic code favors clarity; a straightforward loop is often the best expression of complex logic. |
| “I will quickly simplify unrelated code too.” | Unscoped simplification creates noisy diffs and risks regressions. Stay focused. |
| “Type annotations make the code self-documenting.” | Types describe structure, not intent. Good names, docstrings, and focused functions still matter. |
| “Newer syntax is automatically better.” | Use modern syntax when the supported versions allow it and it improves clarity, not as a checkbox exercise. |
| “EAFP means exceptions should be swallowed.” | EAFP favors trying an operation and handling specific expected failures, not hiding every error. |
| “The original author must have had a reason.” | Check history and apply Chesterton's Fence, but also recognize complexity left by iteration under pressure. |
| “I will refactor while adding this feature.” | Separate refactoring from feature work so each change is easier to review, revert, and understand. |

## Red Flags

- Simplification that requires modifying tests to pass; this likely indicates changed behavior.
- Code that becomes longer, denser, or harder to follow.
- Renaming public APIs or changing signatures merely to match personal preferences.
- Removing or weakening error handling, resource cleanup, or invariant checks.
- Replacing explicit `None` checks with truthiness when falsey values are valid.
- Changing `==` to `is`, or vice versa, without understanding equality versus identity.
- Turning a generator or iterator into a list, or vice versa, without considering laziness and memory use.
- Removing `await`, changing task creation, or reordering asynchronous operations casually.
- Adding `zip(strict=True)`, changing exception chaining, or altering default arguments as a drive-by “cleanup.”
- Simplifying code you do not fully understand or refactoring outside the requested scope.

## Verification

After completing a simplification pass:

- [ ] All existing tests pass without modification.
- [ ] The project's formatter, linter, and type checker pass without new warnings.
- [ ] The code supports every targeted Python version.
- [ ] Layout, naming, imports, and docstrings follow project conventions, PEP 8, and PEP 257.
- [ ] Design choices reflect PEP 20 and favor clarity over cleverness.
- [ ] Exception, iterator, resource-management, and async behavior remain equivalent.
- [ ] Each simplification is a reviewable, incremental change.
- [ ] The diff contains no unrelated changes.
- [ ] No error handling was removed or weakened, and no dead code was left behind.
- [ ] A teammate or review agent would approve the change as a net improvement.
