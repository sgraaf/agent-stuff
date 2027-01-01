# Python Standards and Conventions

## PEP Map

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

## Python Idioms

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

## Python-Specific Guidance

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
