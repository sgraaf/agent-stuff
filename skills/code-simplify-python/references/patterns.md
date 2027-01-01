# Python Simplification Patterns

These examples illustrate direction, not mandatory rewrites. Preserve behavior and choose the clearer form for the surrounding code.

## Dictionary Building

```python
# Before
result = {}
for item in items:
    result[item.id] = item.name

# After: a simple comprehension states the transformation directly
result = {item.id: item.name for item in items}
```

Do not replace a loop when duplicate-key handling, conditional side effects, or multi-step logic would become obscure.

## Guard Clauses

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

## Simple Conditional Assignment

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

## Filtering and Boolean Returns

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

## Deterministic Resource Cleanup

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

## Direct, Enumerated Iteration

```python
# Before: index-based access adds noise
for index in range(len(items)):
    print(index, items[index])

# After: enumerate() communicates both values directly
for index, item in enumerate(items):
    print(index, item)
```

Prefer direct iteration when the index is unused. Use `zip()` for parallel iteration, but do not add `strict=True` in a behavior-preserving refactor because it introduces a new error for unequal inputs.
