import { join } from "node:path";
import { expect, test } from "vitest";
import { collectEntryPoints, parseEntryPointReferences } from "./entry-points.ts";

test("reads scripts, gui-scripts, entry-point groups and poetry scripts", () => {
  const text = `
[project]
name = "demo"

[project.scripts]
demo = "pkg.cli:main"
# old = "pkg.cli:commented_out"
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
  expect(parseEntryPointReferences(text)).toEqual([
    "pkg.cli:main",
    "pkg.cli:Runner.run",
    "pkg.gui:launch",
    "pkg.hooks:on_start [extra]",
    "pkg.poetry:entry",
  ]);
});

test("reads inline scripts tables under [project]", () => {
  const text = `
[project]
name = "demo"
scripts = { demo = "pkg.cli:main", other = "pkg.cli:other" }
dependencies = ["requests"]
`;
  expect(parseEntryPointReferences(text)).toEqual(["pkg.cli:main", "pkg.cli:other"]);
});

test("resolves references to group sources and skips the rest", () => {
  const packageDir = join("/repo", "app");
  const cli = join(packageDir, "src", "pkg", "cli.py");
  const sources = new Map([[cli, { file: cli, text: "", tree: { _type: "Module" }, packageDir }]]);
  const text = `
[project.scripts]
demo = "pkg.cli:main"
method = "pkg.cli:Runner.run [extra]"
missing = "pkg.nowhere:main"
broken = "not an object reference"
module-only = "pkg.cli"
`;
  const entryPoints = collectEntryPoints(sources, new Map([[packageDir, text]]));
  expect(entryPoints.get(packageDir)).toEqual([
    { file: cli, path: ["main"] },
    { file: cli, path: ["Runner", "run"] },
  ]);
});
