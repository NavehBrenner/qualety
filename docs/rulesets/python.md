# Python plugin catalog

Honest catalog for **`@qualety/python`** (`Plugin.name: "python"`).  
This is the implementation list for this plugin. Plugins stay **authored in TypeScript** while checking Python.

The plugin **provides** artifact `"python"` (CPython `ast` via one `python3` spawn) on the same provider map as the default registry and other plugins. Core never imports Python AST types and does **not** default-provide `"python"`. Loading the plugin via `plugins[]` applies `configs.recommended` (`python/no-unnecessary-def`, `python/no-unnecessary-class`, `python/public-exports-tested`, `python/no-mutable-default`, `python/require-typed-public`, `python/no-bare-except`, `python/no-silent-except`, `python/no-open-without-with`, `python/no-sys-path-hack`, and `python/no-public-any` at `"error"`). Overlay user `config.rules` to `"off"` or retune.

Installing `@qualety/python` pins `@astral-sh/ruff-wasm-nodejs`. With a `qualety.config.*` present, `qualety check` runs Ruff (generated `.qualety/ruff.toml` from Ruff’s own default select + plugin `ruff.rules` in `plugins[]` order + user overlay) then product rules. This plugin’s Ruff delta is `UP` (pyupgrade) and `B` (bugbear) at error. Overlay user `config.ruff.rules` (`"off"` or retune) or set `ruff: false` to skip the phase. Native Ruff codes appear in the report (`F401`, `UP007`, `B006`) — not `ruff/…` product ids. When a cwd `ruff.toml` / `.ruff.toml` / `pyproject.toml` `[tool.ruff]` exists, the phase also applies that project’s `line-length` / `target-version` / `lint.select` / `extend-select` / `ignore` / `extend-ignore` and the `lint.isort` table. Wider codes (I001, RUF*, …) are Ruff defaults and/or inherited project select — not extra qualety deltas. Product `python/*` twins **keep**; they overlap some Ruff codes but are not equivalent:

| Product | Ruff |
|---------|------|
| `python/no-mutable-default` | `B006` (on via `B`; often already default) |
| `python/no-bare-except` | `E722` / `BLE001` (default; not this delta) |
| `python/no-silent-except` | `S110` / `S112` (default subset; not full `S`) |
| `python/no-open-without-with` | `SIM115` (default; not full `SIM`) |
| `python/require-typed-public` | `ANN*` (not a delta) |
| `python/no-public-any` | `ANN401` (not a delta) |
| `python/no-unnecessary-def` / `no-unnecessary-class` / `public-exports-tested` / `no-sys-path-hack` / `single-source-threshold` | no Ruff twin |

## Implemented

| ID | Intent | Default in recommended |
|----|--------|------------------------|
| `python/no-unnecessary-def` | Do not keep a local def that does not pay for its indirection: package-local ≤1-use pass-through / small-flat functions and methods. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-unnecessary-class` | Do not keep a local class that does not pay for its indirection: package-local ≤1-use thin / pass-through classes. `defineRule` / `requires: ["python"]` | `error` |
| `python/public-exports-tested` | Every public name on a package `__init__` / `__all__` surface is referenced from a test path (static; not coverage). `defineRule` / `requires: ["python"]` | `error` |
| `python/no-mutable-default` | Do not use a mutable object as a function default argument. `defineRule` / `requires: ["python"]` | `error` |
| `python/require-typed-public` | Public callables must have parameter and return annotations. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-bare-except` | Do not use a bare `except:` or `except BaseException`. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-silent-except` | Do not swallow exceptions with a no-op except body. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-open-without-with` | Do not call `open(...)` outside a `with` / `async with` in the same function. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-sys-path-hack` | Do not mutate `sys.path` / `sys.path_hooks` to fix imports. `defineRule` / `requires: ["python"]` | `error` |
| `python/no-public-any` | Public callables must not annotate parameters or return type as bare `Any`. `defineRule` / `requires: ["python"]` | `error` |
| `python/single-source-threshold` | Catch outcome-deciding module-level numeric constants redeclared in another module of the same package. Arms A exact name, B normalized/token, C name-embed via dry `code-embeddings`. `defineRule` / `requires: ["python", "code-embeddings"]` (C omitted when `arms.embedNames: false`) | off |

Shared skip (unless a rule tightens): `.pyi`, `test_*.py` / `*_test.py`, path segment `tests` / `__tests__` / `fixtures`, `conftest.py`, `__pycache__`. Underapproximate — silence when uncertain. Concrete suggestion (not `NO_SUGGESTION`). Messaging does not say “in this file”. No framework decorator allowlists. No types/Protocol arm beyond annotation presence on `python/require-typed-public` and banning bare `Any` on `python/no-public-any`. Other python rules have no embeddings; `python/single-source-threshold` Arm C reuses dry `code-embeddings` (identifier text only).

**Artifact:** empty `.py` set after filter → empty sources, do not spawn, success. Syntax error per file → omit that file. Missing / unrunnable `python3` or bad dump JSON when `.py` exist → exit 2, name the requiring rule. No `QUALETY_PYTHON` env.

### `python/no-unnecessary-def`

Do not keep a local def that does not pay for its indirection. **Underapproximate** — silence when uncertain. Multiplicity is **package-local** (nearest `pyproject.toml` walking up, stop at cwd; none → cwd is the one package), not monorepo-wide. Report when the package-local **call-site** count is **≤ 1** (0 or 1) **and** there is no resolved value-position Load. Functions / methods only — no types arm.

**Quiet:** all defs in `__init__.py` (barrel analog). Dunder methods `/^__\w+__$/`. Methods on a class whose non-empty `bases` all fail to resolve to an in-package `ClassDef` (stdlib / third-party / `object` / unknown; Name or `mod.Cls` only) — accepted underapprox; empty bases and any in-package base skip this arm. No `package.exports` / React port. No framework decorator allowlist (known over-flag).

**Uses:** package-local call sites (same-module `Name`; `from … import` / `import mod` + `mod.fn` resolved to a source in that package; `self.` / `cls.` methods on the enclosing class; `Name.attr(...)` whose owner is not `self`/`cls`/a known module bind — unique same-group method/property `def.name` counts that def, several same-named methods → value-load silence all of them; `Name().attr(...)` when the Call’s func Name uniquely names a group class; `self._x.attr(...)` / `cls._x.attr(...)` when `_x` is bound in that class body or `__init__` to a Name / `Name(...)` that uniquely names a group class — unproven attribute bind → value-load silence same-named methods) **and** Load-context `Name` / `mod.fn` / `self.` / `cls.` / `Name.attr` references that resolve to the def (registries, callbacks, `key=f`, `partial(f)`, assignment RHS, return, decorator, property reads; same unique / multi-match fallback). Nested `a.b.c` out. Module-level functions are not this fallback (avoids counting unresolved `mod.fn`). Import-only / re-export-only / `__all__` strings / Store / the def body do not count. `Call.func` is a call, not a value-load. ≥1 resolved value-load → silence (multiplicity through a container is unknown). Call-only ≤ 1 still reports when shape gates hold. Static `importlib.util.spec_from_file_location` / `importlib.machinery.SourceFileLoader` / `runpy.run_path` path loads in the same package group (including tests as loaders) count as `mod.fn` uses when the path folds and the alias binds; if the path is static to a group file but the alias cannot be proven, silence all defs in that target file. Unresolved / non-static dynamic is still not a counted use. Absolute imports resolve sibling of the importer, then `packageDir/…`, then `packageDir/src/…` (static `src/` only; no setuptools/hatch map); unresolved after that is not a counted use. Relative imports are unchanged. `from x import *` is a known miss. Targets of the package `pyproject.toml` `[project.scripts]`, `[project.gui-scripts]`, `[project.entry-points.*]` and `[tool.poetry.scripts]` (`module:fn` or `module:Class.method`, resolved via `packageDir/…` then `packageDir/src/…`) count as a value-load: the installed launcher is the caller, so they are never reported. A missing or unparsable `pyproject.toml` adds nothing.

**Shape:** pass-through (body is one call / `return` of one call; unwrap await / parens) **or** small + flat: ≤ 10 non-blank body lines and no nested `if` / `for` / `while` / `try` / `match`. `async def` included. Lambdas out. Zero callers are unnecessary (full YAGNI).

**Violation:** `ruleId` `python/no-unnecessary-def`; location on the def name; 0-vs-1 messages; concrete suggestion (not `NO_SUGGESTION`). Messaging does not say “in this file”.

### `python/no-unnecessary-class`

Mirror YAGNI for **classes**. Package-local. Report when **use count ≤ 1** (0 or 1) **and** at least one shape gate holds **and** there is no resolved value-position Load.

**Uses:** instantiation `Call` whose callee resolves to the class; `ClassDef.bases` that resolve to the class; **and** Load-context `Name` / `mod.Cls` references that resolve to the class (registries, callbacks, passing the class as a value). Import-only / re-export-only do not count. The class’s own body does not count as external use. `Call.func` and `ClassDef.bases` are already instantiate/subclass uses, not value-loads. ≥1 resolved value-load → silence. Static `importlib.util.spec_from_file_location` / `importlib.machinery.SourceFileLoader` / `runpy.run_path` path loads in the same package group (including tests as loaders) count as `mod.Cls` uses when the path folds and the alias binds; if the path is static to a group file but the alias cannot be proven, silence all classes in that target file. Unresolved / non-static dynamic is still not a counted use. Absolute imports use the same sibling → `packageDir/…` → `packageDir/src/…` order as `python/no-unnecessary-def`. A `pyproject.toml` script or entry point naming the class (`module:Cls` or `module:Cls.method`, same tables as `python/no-unnecessary-def`) counts as a value-load, so the class is never reported.

**Shape — thin / namespace bag:** class body is only function defs, simple `Assign`/`AnnAssign`, `Pass`, docstring. `__init__` absent or pass/ellipsis/docstring-only.

**Shape — pass-through class:** exactly one non-dunder instance method (not `@classmethod` / `@staticmethod`) that is pass-through or small-flat; no other non-dunder behavior.

**Quiet:** any base other than absent/`object`; metaclass present; dunder-heavy (≥2 dunders besides `__init__`). Do **not** auto-quiet `__init__.py`.

**Violation:** class name; 0-vs-1 messages; concrete inline/remove/wait-for-second-use suggestion.

### `python/public-exports-tested`

Cousin of `ts/public-exports-tested`. Public surface is **package `__init__.py` only**.

**Public names:** if `__all__` is a single `Assign`/`AnnAssign` to a list/tuple of string constants → those names, minus `_` prefix. Dynamic / augmented / unparsable `__all__` → silence the package. Else: non-`_` top-level `ImportFrom` binds or simple `Name = Name` aliases in package `__init__.py`. No `__all__` and no clear re-exports → no report. Star-import is a known miss.

**Tested:** a `test_*.py` / `*_test.py` / `tests` / `__tests__` / `conftest.py` file (same package or any test in the artifact that imports that package) references the name via resolvable import from the defining module **or** the package root (or `mod.name` on either). Unresolved / `import *` does not satisfy. Fixture dirs are not tests. Keep tests in the Python artifact.

**Violation:** names the export on the `__all__` string or the `__init__` bind; suggestion: add a test import or stop exporting.

### `python/no-mutable-default`

Flag function/method **default argument values** that are mutable literals / constructors visible statically: `list` / `dict` / `set` literals, `list()` / `dict()` / `set()`, and same-module empty-collection factories / aliases. Include `async def`. Scope is the def (not package-local). All non-skipped defs in non-test sources.

**Quiet:** unknown calls; tuple / frozenset / immutable helpers we cannot prove mutable; pydantic/`Field` we cannot parse.

**Violation:** on the default expression; suggestion: `None` + assign inside body, or an immutable default.

### `python/require-typed-public`

Annotation presence only (not Protocol/TypedDict). **Public callable:** module-level function or class method whose name does not start with `_`, defined outside `__init__.py` in a non-skipped module, **or** listed in `__all__` / clearly re-exported from package `__init__.py`. Skip methods on `_`-prefixed classes. Nested defs, dunders, `typing.overload`, test/fixture paths: quiet. `__init__.py` def not in `__all__`: quiet.

**Require:** every parameter except `self` / `cls` has an annotation; return annotation present (including `-> None`). `*args` / `**kwargs` still require annotations on public callables. If `args` is not a clean `arguments` node → silence.

**Violation:** on the def name; suggestion: add parameter/return annotations.

### `python/no-bare-except`

Flag `except:` (type missing) and `except BaseException` / `except BaseException as …`, including a tuple/list that contains a `Name` `BaseException`. Do **not** flag plain `except Exception`. Do not chase aliases (`E = BaseException`) or attributes (`builtins.BaseException`).

**Quiet:** `except Exception`; specific types; tuples without `BaseException`; skipped paths.

**Violation:** on the handler; message names bare vs `BaseException`; suggestion: catch a specific type (or `Exception` if that is intended) and re-raise `BaseException` subclasses that must not be swallowed.

### `python/no-silent-except`

Flag `except` handlers whose **every** body statement is a no-op: `pass`, `continue`, ellipsis (`Constant.value === "Ellipsis"`), or a string constant. Does **not** inspect the exception type (stacks with bare-except). Any other statement (`return`, `raise`, a call, mixed `pass` + real stmt, …) → silence.

Two cheap fallthrough gates (underapprox: if the sibling check fails, keep the finding). Immediate next sibling only in the same enclosing body — no comment skip, no multi-no-op skip, no CFG.

**Quiet:**
- Pure `pass` and/or ellipsis when the immediate next sibling after the whole `try`/`except*` chain is `return`, `raise`, or simple `Assign` / `AnnAssign` **with a value**.
- Pure `continue` when the nearest enclosing `for` / `async for` / `while` is immediately followed by `raise` or `return`.
- Non-noop handler bodies (log+raise, in-handler `return`/`raise`, mixed `pass` + real stmt).

**Still a finding:**
- No-op handler with nothing after the chain, or a next sibling that is not one of the gated stmt types (`If`, `AugAssign`, annotation-only `AnnAssign`, …).
- String-only body (always, even if a fallback sibling follows).
- Pure `continue` when the loop just ends or the next sibling is not `raise`/`return`.
- Mixed no-op-only bodies (`pass`+`continue`, etc.).

**Violation:** on the handler; suggestion: log and re-raise, narrow the type, or handle with a real branch / `return` / `raise`.

### `python/no-open-without-with`

Per scope (each `FunctionDef` / `AsyncFunctionDef` body, plus module body). Treat `open(...)` only when `func` is `Name` `open`. Flag an expression-statement `open(...)` or `Assign` / `AnnAssign` of `open(...)` to a `Name`.

**Quiet:** `with open(...) as f` / `async with`; immediate `return open(...)` (unwrap one `Await`); `open(...)` as an argument of another call; any other nesting; `pathlib.Path.open` / `io.open`. No cross-function escape analysis.

**Violation:** on the `Call`; suggestion: `with open(...) as …:` (or `pathlib.Path.open` in `with`).

### `python/no-sys-path-hack`

Flag import-fix mutations of `sys.path` / `sys.path_hooks`: `insert` / `append` / `extend` calls, `+=`, and assigns to the path object or a subscript (`sys.path[i] = …`). Binds: `import sys` / `import sys as s`, `from sys import path` / `path_hooks` (and aliases).

**Quiet:** reads; `sys.meta_path`; `site.addsitedir`; `PYTHONPATH`; `getattr`; unresolved / dynamic; skipped paths.

**Violation:** on the mutation node; suggestion: install editable / proper package layout; do not mutate `sys.path` at runtime.

### `python/no-public-any`

Same public callables as `python/require-typed-public` (presence vs quality). Flag explicit annotations that resolve to bare `Any` by name: `Any`, `typing.Any`, trivial same-file `X = Any` / `X = typing.Any` / `from typing import Any as X`.

**Quiet:** missing annotations; `list[Any]`, `Any | None`, `Optional[Any]`; `*args: Any` / `**kwargs: Any`; non-trivial aliases; private / nested / dunder / overload / skipped paths / init-not-in-`__all__`.

**Violation:** on the def name; suggestion: replace `Any` with a real type, `object`, or a Protocol/TypedDict.

### `python/single-source-threshold`

Catch outcome-deciding **module-level numeric constants** that are redeclared in another module of the **same package** instead of defined once and imported. Not in `configs.recommended`. Enabling the rule runs arms A+B+C under option defaults. Needs `@qualety/dry` in `plugins[]` whenever Arm C is on (dry provides `code-embeddings`).

**Universe:** module-level `Assign` / `AnnAssign` whose target is a single `Name` and whose value is an `int`/`float` literal or unary `+`/`-` of that (`Final` / `typing.Final[...]` optional). Same skip family as other python rules. Package group = existing `groupByPackage` (`packageDir`). One candidate per `(file, name)`; extra rebinds in the same file skip that name. Unclear bind/value/package → silence.

**Arm A — exact name.** Same identifier in ≥2 modules of the package. Report each non-canonical def. No lexicon gate. Canonical = first by `(path, name)`. Extra site silenced if that file imports the name from any defining module.

**Arm B — normalized / token (no ML).** Upper-snake; strip prefixes `DEFAULT_`, `LEGACY_`, `CFG_`, `CONFIG_`; strip suffixes longest-first `_SECONDS`, `_STEPS`, `_COUNT`, `_SEC`, `_MS`, `_S`, `_N`; token set = split on `_`. Match if normalized strings are equal and non-empty **or** token-set Jaccard ≥ `tokenJaccard` (default `0.85`) with both token sets non-empty. **Gate required:** user `names` glob hits either raw identifier, **or** lexicon hits raw or normalized (case-insensitive substring / token): `cap`, `budget`, `threshold`, `timeout`, `tolerance`, `deadline`, `limit`, `max_steps`, `min_steps`; `force` **token only**. Different numeric literals still report.

**Arm C — name embedding.** Identifier only (`DEFAULT_FORCE_CAP` → `default force cap`). Do not embed values. Same package, same gate as B, cosine default **0.92** (`nameCosine`, exclusiveMin 0 max 1). Reuses dry MiniLM / cache / `QUALETY_EMBEDDINGS_MODULE`. Fail closed if the model fails with ≥1 embeddable name card. `arms.embedNames: false` skips C and does not require `code-embeddings`.

**Dedup:** one violation per extra site vs the same canonical (prefer A, then B, then C). Suggestion names the canonical module.name and says to import or re-export. Optional “values disagree — confirm split-brain” when literals differ. Do not claim values must be equal.

**Options** (`additionalProperties: false`):

```json
{
  "names": ["FORCE_CAP*", "*_BUDGET", "*_TOLERANCE", "MAX_STEPS*"],
  "tokenJaccard": 0.85,
  "nameCosine": 0.92,
  "arms": { "exact": true, "normalized": true, "embedNames": true }
}
```

`names` globs the **raw** identifier (`*` supported). Empty / omitted → no pattern hits; lexicon still gates B/C.

## Not planned in this plugin

- DRY / near-duplicate for Python
- Types / Protocol / TypedDict arm (bare `Any` on public callables is `python/no-public-any`; not a type checker)
- Python-authored plugins
- Cross-package / monorepo-wide multiplicity
- tree-sitter / libCST
- Ruff clone (import-lint / cycle / path-ban)
- Framework decorator allowlists, `setup.py` as package root, `.pyi` in default include
