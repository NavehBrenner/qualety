import type { PythonSource } from "./python.ts";
import { resolvePackageModule } from "./walk.ts";

/** A `pyproject.toml` script / entry-point target resolved to a group source file. */
export type EntryPoint = {
  file: string;
  // dotted attribute split: ["main"], ["Cli", "run"]
  path: string[];
};

const ENTRY_POINT_TABLES = new Set([
  "project.scripts",
  "project.gui-scripts",
  "tool.poetry.scripts",
]);
const INLINE_ENTRY_POINT_KEYS = new Set(["scripts", "gui-scripts"]);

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
  let table: string | undefined;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    const header = /^\[\s*([^[\]]+?)\s*\]$/.exec(line);
    if (header?.[1] !== undefined) {
      table = header[1].replace(/["']/g, "");
      continue;
    }
    if (line.startsWith("[")) {
      table = undefined;
      continue;
    }
    let fragment: string | undefined;
    if (
      table !== undefined &&
      (ENTRY_POINT_TABLES.has(table) || table.startsWith("project.entry-points."))
    ) {
      const equals = line.indexOf("=");
      fragment = equals === -1 ? undefined : line.slice(equals + 1);
    } else if (table === "project") {
      const inline = /^["']?([\w-]+)["']?\s*=\s*\{(.*)\}/.exec(line);
      fragment =
        inline?.[1] !== undefined && INLINE_ENTRY_POINT_KEYS.has(inline[1]) ? inline[2] : undefined;
    }
    for (const quoted of fragment?.matchAll(/"([^"]*)"|'([^']*)'/g) ?? []) {
      references.push(quoted[1] ?? quoted[2] ?? "");
    }
  }
  return references;
}
