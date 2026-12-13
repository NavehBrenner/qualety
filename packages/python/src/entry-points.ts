import type { PythonSource } from "./python.ts";
import { resolvePackageModule } from "./walk.ts";

/** A `pyproject.toml` script / entry-point target resolved to a group source file. */
export type EntryPoint = {
  file: string;
  // dotted attribute split: ["main"], ["Cli", "run"]
  path: string[];
};

const ENTRY_POINT_TABLE =
  /^(?:project\.scripts|project\.gui-scripts|project\.entry-points\..+|tool\.poetry\.scripts)$/;

/**
 * Entry points per package dir. The installed launcher calls each target, so
 * no in-repo call site exists. `pyprojectTexts` maps a package dir to its
 * `pyproject.toml` text; a dir without one contributes nothing.
 */
export function collectEntryPoints(
  sources: ReadonlyMap<string, PythonSource>,
  pyprojectTexts: ReadonlyMap<string, string>,
): Map<string, EntryPoint[]> {
  const byPackage = new Map<string, EntryPoint[]>();
  for (const [packageDir, text] of pyprojectTexts) {
    const groupSources = new Map([...sources].filter(([, unit]) => unit.packageDir === packageDir));
    const entryPoints: EntryPoint[] = [];
    for (const reference of parseEntryPointReferences(text)) {
      const match = /^([\w.]+)\s*:\s*([\w.]+)$/.exec(
        reference.replace(/\[[^\]]*\]\s*$/, "").trim(),
      );
      const file =
        match?.[1] === undefined
          ? undefined
          : resolvePackageModule(match[1], packageDir, groupSources);
      if (file !== undefined && match?.[2] !== undefined) {
        entryPoints.push({ file, path: match[2].split(".") });
      }
    }
    byPackage.set(packageDir, entryPoints);
  }
  return byPackage;
}

/**
 * Quoted values of `[project.scripts]`, `[project.gui-scripts]`,
 * `[project.entry-points.*]`, `[tool.poetry.scripts]`, and the inline
 * `scripts = { ... }` form under `[project]`. Line-based: no TOML dependency.
 */
export function parseEntryPointReferences(text: string): string[] {
  const references: string[] = [];
  // "" outside any table and inside an array-of-tables header ([[...]])
  let table = "";
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("[") || (line.includes("=") && !line.startsWith("#")));
  for (const line of lines) {
    if (line.startsWith("[")) {
      table = /^\[\s*([^[\]]+?)\s*\]$/.exec(line)?.[1]?.replace(/["']/g, "") ?? "";
      continue;
    }
    const equals = line.indexOf("=");
    const key = line.slice(0, equals).trim().replace(/["']/g, "");
    // `[project] scripts = { ... }` is the inline form of `[project.scripts]`
    if (!ENTRY_POINT_TABLE.test(table) && !ENTRY_POINT_TABLE.test(`${table}.${key}`)) {
      continue;
    }
    for (const quoted of line.slice(equals + 1).matchAll(/"([^"]*)"|'([^']*)'/g)) {
      references.push(quoted[1] ?? quoted[2] ?? "");
    }
  }
  return references;
}
