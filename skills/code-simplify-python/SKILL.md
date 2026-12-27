---
name: code-simplify-python
description: "Simplify Python code into clear, modern, Pythonic code while preserving behavior. Use when refactoring working Python for readability, maintainability, or reduced complexity, including code pasted inline."
---

# Python Code Simplification

> Adapted from Addy Osmani's `code-simplification` skill as a Python-only, process-driven skill for AI coding agents.

## Overview

Simplify Python by reducing accidental complexity while preserving observable behavior. The goal is not the fewest lines; it is proper, clean, modern, Pythonic code that is easier to read, understand, modify, and debug.

Use **PEP 20 — The Zen of Python** as the canonical statement of Python's values and **PEP 8 — Style Guide for Python Code** as the canonical guide for code layout and naming. Project conventions, formatter configuration, and the oldest supported Python version refine how those standards apply.

Every simplification must pass a simple test: “Would a new team member understand this faster than the original?”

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

## Python Simplification Patterns

These examples illustrate direction, not mandatory rewrites. Preserve behavior and choose the clearer form for the surrounding code.

### Dictionary Building

```python
# Before
result = {}
for item in items:
    result[item.id] = item.name

# After: a simple comprehension states the transformation directly
result = {item.id: item.name for item in items}
```

Do not replace a loop when duplicate-key handling, conditional side effects, or multi-step logic would become obscure.

### Guard Clauses

```python
# Before
def process(data: Data) -> Result:
    if data is not None:
        if data.is_valid():
            if data.has_permission():
                return do_work(data)
            raise PermissionError("No permission")
        raise ValueError("Invalid data")
    raise TypeError("Data is None")

# After: flat control flow highlights the successful path
def process(data: Data | None) -> Result:
    if data is None:
        raise TypeError("Data is None")
    if not data.is_valid():
        raise ValueError("Invalid data")
    if not data.has_permission():
        raise PermissionError("No permission")
    return do_work(data)
```

### Simple Conditional Assignment

```python
# Before
display_name: str
if user.nickname:
    display_name = user.nickname
else:
    display_name = user.full_name

# After: appropriate when truthiness is intentionally part of the contract
display_name = user.nickname or user.full_name
```

Use an explicit `is None` or `is not None` check when empty strings, zero, and other falsey values must remain distinct from missing values.

### Filtering and Boolean Returns

```python
# Before
active_users: list[User] = []
for user in users:
    if user.is_active:
        active_users.append(user)

# After
active_users = [user for user in users if user.is_active]
```

```python
# Before
def is_valid(input_text: str) -> bool:
    if 0 < len(input_text) < 100:
        return True
    return False

# After
def is_valid(input_text: str) -> bool:
    return 0 < len(input_text) < 100
```

### Deterministic Resource Cleanup

```python
# Before
def read_data() -> str:
    file = open("data.txt", encoding="utf-8")
    try:
        return file.read()
    finally:
        file.close()


# After: the context manager expresses ownership and cleanup directly
def read_data() -> str:
    with open("data.txt", encoding="utf-8") as file:
        return file.read()
```

### Direct, Enumerated Iteration

```python
# Before: index-based access adds noise
for index in range(len(items)):
    print(index, items[index])

# After: enumerate() communicates both values directly
for index, item in enumerate(items):
    print(index, item)
```

Prefer direct iteration when the index is unused. Use `zip()` for parallel iteration, but do not add `strict=True` in a behavior-preserving refactor because it introduces a new error for unequal inputs.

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

## Python Standards and Conventions

### PEP Map

Use this map to choose the relevant standard before rewriting code. A PEP informs good style; it does not justify a behavior-changing refactor.

| Standard | Apply it to simplification as follows |
| --- | --- |
| [PEP 20 — The Zen of Python](https://peps.python.org/pep-0020/) | Canonical Python values: favor beautiful, explicit, simple, readable, and practical code; prefer flat over nested and never silence errors silently. When simplicity and explicitness conflict, choose the clearest expression for the problem. |
| [PEP 8 — Style Guide for Python Code](https://peps.python.org/pep-0008/) | Canonical layout and naming guide: indentation, whitespace, imports, line layout, comments, `snake_case`, `CapWords`, and constants. Follow the project's formatter where it makes consistent choices. |
| [PEP 257 — Docstring Conventions](https://peps.python.org/pep-0257/) | Document public modules, classes, functions, and non-obvious contracts with concise, consistent docstrings; do not use docstrings to repeat the signature. |
| [PEP 484 — Type Hints](https://peps.python.org/pep-0484/) | Use annotations to clarify contracts and enable checking. Types do not replace runtime validation or runtime tests. |
| [PEP 526 — Syntax for Variable Annotations](https://peps.python.org/pep-0526/) | Annotate module, class, and local variables when it clarifies an otherwise ambiguous type; avoid noisy annotations on every obvious literal. |
| [PEP 585 — Type Hinting Generics in Standard Collections](https://peps.python.org/pep-0585/) | On Python 3.9+, prefer `list[str]`, `dict[str, int]`, and similar built-in generics over deprecated `typing` aliases. |
| [PEP 604 — Unions in Type Annotations](https://peps.python.org/pep-0604/) | On Python 3.10+, prefer `str \| None` over `Optional[str]` when modernizing annotations and runtime evaluation supports it. |
| [PEP 498 — Literal String Interpolation](https://peps.python.org/pep-0498/) | Prefer readable f-strings for simple interpolation; avoid dense format expressions and remember that formatting can invoke user-defined methods. |
| [PEP 343 — The `with` Statement](https://peps.python.org/pep-0343/) | Use context managers for deterministic setup and cleanup of files, locks, transactions, and similar resources. |
| [PEP 255 — Simple Generators](https://peps.python.org/pep-0255/) | Use generators for clear lazy pipelines, while preserving consumption, memory, and side-effect behavior. |
| [PEP 3132 — Extended Iterable Unpacking](https://peps.python.org/pep-3132/) | Use forms such as `first, *rest = values` when they communicate structure more clearly than indexing and slicing. |
| [PEP 448 — Additional Unpacking Generalizations](https://peps.python.org/pep-0448/) | Use iterable and mapping unpacking when it simplifies construction; avoid expressions whose evaluation order or duplicate-key behavior becomes unclear. |
| [PEP 572 — Assignment Expressions](https://peps.python.org/pep-0572/) | Use `:=` sparingly when it removes meaningful duplication without harming scope or readability; ordinary assignment is often clearer. |
| [PEP 634 — Structural Pattern Matching](https://peps.python.org/pep-0634/) | On Python 3.10+, consider `match`/`case` for structurally distinct alternatives; do not replace clear, simple conditionals merely to use new syntax. |

### Python Idioms

- **Comprehensions:** use them for straightforward mapping and filtering. Keep multiple conditions, side effects, and nested loops in ordinary statements when that is clearer.
- **Unpacking and iteration:** prefer direct iteration, tuple unpacking, `enumerate()`, and `zip()` over manual indexing. Preserve length-checking and consumption semantics.
- **Standard collections:** consider `collections.Counter`, `defaultdict`, and `deque` when their semantics fit. Do not change a public return type just to use one.
- **Context managers:** express scoped resources with `with` and `contextlib` where appropriate. Ensure cleanup still occurs on every exit path.
- **Generators and iterators:** use lazy pipelines for large or unbounded data, but do not accidentally consume an iterator twice or change when side effects occur.
- **EAFP and LBYL:** prefer “easier to ask for forgiveness than permission” for expected operational failures, with narrow `try` blocks and specific exceptions. Use explicit checks when they express the contract more clearly.
- **Truth testing:** use Python truthiness when all falsey values intentionally share a path. Use `is None`, `is not None`, or explicit comparisons when they do not.
- **Data classes:** consider `@dataclass` for data-centric classes with generated initialization and representation. Do not erase custom invariants, behavior, or public signatures.
- **Paths and strings:** consider `pathlib.Path`, f-strings, and string methods when they clarify intent and preserve accepted input types, encoding, and error behavior.
- **Small interfaces:** prefer focused functions and modules with clear responsibilities. Add classes, decorators, and abstraction layers only when they provide real value.

### Python-Specific Guidance

- **Target the supported versions.** Check `requires-python`, classifiers, CI, and project configuration before using newer typing or syntax. Do not assume the newest Python is allowed.
- **Preserve evaluation and side effects.** Moving expressions between assignments, comprehensions, function arguments, and boolean operators can change their order or frequency.
- **Preserve laziness.** `map()`, `filter()`, generator expressions, and iterators are not interchangeable with lists without considering memory, infinite inputs, and timing.
- **Distinguish equality from identity.** Use `==` for value equality and `is` for identity, especially the idiomatic `value is None`; never substitute one for the other casually.
- **Understand boolean operators.** `and` and `or` return operands rather than guaranteed booleans, and their short-circuiting can skip side effects.
- **Handle exceptions narrowly.** Keep `try` blocks focused, catch specific expected exceptions, preserve messages and chaining, and never replace errors with silent passage.
- **Treat async code carefully.** Do not remove `await`, replace it with task creation, or reorder concurrent operations without analyzing the resulting types and scheduling.
- **Protect public contracts.** Parameter names, positional behavior, return types, iterator behavior, and imported names can all be public API.
- **Be cautious with defaults.** Replacing a mutable default argument with `None` may be a good bug fix, but it is a behavior change and belongs in a separately requested fix.
- **Let tools support judgment.** Run the configured formatter, linter, and type checker, but do not contort clear runtime code solely to silence a tool. Use targeted suppressions or `cast()` only with a documented reason.
- **Document intent.** Keep comments that explain “why,” use PEP 257 docstrings for public contracts, and remove comments that merely repeat obvious code.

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
