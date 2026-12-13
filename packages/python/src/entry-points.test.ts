import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { parseEntryPointTargets, readEntryPointTargets } from "./entry-points.ts";

test("reads scripts, gui-scripts, entry-point groups and poetry scripts", () => {
  const text = `
[project]
name = "demo"

[project.scripts]
demo = "pkg.cli:main"
"quoted-key" = 'pkg.cli:Runner.run'

[project.gui-scripts]
gui = "pkg.gui:launch"

[project.entry-points."pkg.hooks"]
start = "pkg.hooks:on_start [extra]"

[tool.poetry.scripts]
poetry-cli = "pkg.poetry:entry"

[tool.ruff]
line-length = "pkg.not:a_target"
`;
  expect(parseEntryPointTargets(text)).toEqual([
    { module: "pkg.cli", attribute: "main" },
    { module: "pkg.cli", attribute: "Runner.run" },
    { module: "pkg.gui", attribute: "launch" },
    { module: "pkg.hooks", attribute: "on_start" },
    { module: "pkg.poetry", attribute: "entry" },
  ]);
});

test("reads inline scripts tables under [project]", () => {
  const text = `
[project]
name = "demo"
scripts = { demo = "pkg.cli:main", other = "pkg.cli:other" }
dependencies = ["requests"]
`;
  expect(parseEntryPointTargets(text)).toEqual([
    { module: "pkg.cli", attribute: "main" },
    { module: "pkg.cli", attribute: "other" },
  ]);
});

test("skips values that are not object references", () => {
  const text = `
[project.scripts]
broken = "not an object reference"
module-only = "pkg.cli"
`;
  expect(parseEntryPointTargets(text)).toEqual([]);
});

test("missing pyproject yields no targets", () => {
  expect(readEntryPointTargets(mkdtempSync(join(tmpdir(), "qualety-entry-")))).toEqual([]);
});
