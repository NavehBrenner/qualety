import { readFileSync } from "node:fs";
import { join } from "node:path";

export type EntryPointTarget = { module: string; attribute: string };

const ENTRY_POINT_TABLES = new Set([
  "project.scripts",
  "project.gui-scripts",
  "tool.poetry.scripts",
]);
const INLINE_ENTRY_POINT_KEYS = new Set(["scripts", "gui-scripts"]);

/**
 * Callables that `pyproject.toml` names as console/GUI scripts or entry points.
 * The installed launcher calls them, so no in-repo call site exists. A missing
 * or unreadable `pyproject.toml` yields no targets.
 */
export function readEntryPointTargets(packageDir: string): EntryPointTarget[] {
  let text: string;
  try {
    text = readFileSync(join(packageDir, "pyproject.toml"), "utf8");
  } catch {
    return [];
  }
  return parseEntryPointTargets(text);
}

export function parseEntryPointTargets(text: string): EntryPointTarget[] {
  const targets: EntryPointTarget[] = [];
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
    if (table === undefined) {
      continue;
    }
    if (isEntryPointTable(table)) {
      pushTargets(valueOfAssignment(line), targets);
      continue;
    }
    if (table === "project") {
      const inline = /^["']?([\w-]+)["']?\s*=\s*\{(.*)\}/.exec(line);
      if (inline?.[1] !== undefined && INLINE_ENTRY_POINT_KEYS.has(inline[1])) {
        pushTargets(inline[2], targets);
      }
    }
  }
  return targets;
}

function isEntryPointTable(table: string): boolean {
  return ENTRY_POINT_TABLES.has(table) || table.startsWith("project.entry-points.");
}

function valueOfAssignment(line: string): string | undefined {
  const equals = line.indexOf("=");
  return equals === -1 ? undefined : line.slice(equals + 1);
}

function pushTargets(fragment: string | undefined, targets: EntryPointTarget[]) {
  if (fragment === undefined) {
    return;
  }
  for (const match of fragment.matchAll(/"([^"]*)"|'([^']*)'/g)) {
    const target = parseObjectReference(match[1] ?? match[2] ?? "");
    if (target !== undefined) {
      targets.push(target);
    }
  }
}

function parseObjectReference(reference: string): EntryPointTarget | undefined {
  const withoutExtras = reference.replace(/\[[^\]]*\]\s*$/, "").trim();
  const match = /^([\w.]+)\s*:\s*([\w.]+)$/.exec(withoutExtras);
  if (match?.[1] === undefined || match[2] === undefined) {
    return undefined;
  }
  return { module: match[1], attribute: match[2] };
}
