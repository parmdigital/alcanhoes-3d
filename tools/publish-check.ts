import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** The plan allows 15 MB for the first download. The last one is for the program. */
const MOST_BYTES = 14_000_000;

export interface RepoFile {
  /** From the root of the repo, such as public/data/roads.json. */
  readonly path: string;
  readonly bytes: number;
}

/** The files that need a credit: all in public/, and the ones directly in data/, not in its folders. */
export function filesToCheck(root: string): RepoFile[] {
  const list = (folder: string, recursive: boolean): RepoFile[] =>
    readdirSync(join(root, folder), { withFileTypes: true, recursive })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((full) => ({ path: withSlashes(relative(root, full)), bytes: statSync(full).size }));
  return [...list("public", true), ...list("data", false)];
}

/** What must be solved before this can be published, one message for each thing. Empty if all is well. */
export function publishProblems(files: readonly RepoFile[], credits: string): string[] {
  const paths = new Set(files.map(({ path }) => withSlashes(path)));
  const credited = new Set(credits.split("\n").filter(isRow).flatMap(pathsIn));
  return [
    ...sizeProblem(files),
    ...[...paths]
      .filter((path) => !credited.has(path))
      .map((path) => `${path} has no credit. Add a row with its full path to the table in CREDITS.md, or delete the file.`),
    ...[...credited]
      .filter((path) => needsCredit(path) && !paths.has(path))
      .map((path) => `${path} is in the table in CREDITS.md, but there is no such file. Correct or delete the path there.`),
  ];
}

function sizeProblem(files: readonly RepoFile[]): string[] {
  const inGame = files.filter(({ path }) => withSlashes(path).startsWith("public/"));
  const total = inGame.reduce((sum, { bytes }) => sum + bytes, 0);
  if (total <= MOST_BYTES) return [];
  const largest = [...inGame].sort((a, b) => b.bytes - a.bytes).slice(0, 3);
  const names = largest.map(({ path, bytes }) => `${withSlashes(path)} (${megabytes(bytes)})`).join(", ");
  return [
    `The files in public/ are ${megabytes(total)}, which is ${total - MOST_BYTES} bytes too much. ` +
      `Make files smaller or leave some out. The largest: ${names}.`,
  ];
}

function isRow(line: string): boolean {
  return line.trimStart().startsWith("|");
}

/** Everything in a row that could be a path: what is between backticks, and every other word. */
function pathsIn(row: string): string[] {
  const inBackticks = [...row.matchAll(/`([^`]+)`/g)].map(([, inside]) => inside!);
  const words = row.replace(/`[^`]*`/g, " ").split(/[\s|()[\]<>,;]+/);
  const withoutEnd = words.map((word) => word.replace(/[.:]+$/, ""));
  return [...inBackticks, ...withoutEnd].map((path) => withSlashes(path).replace(/^\.\//, ""));
}

/** True for a file in public/ or directly in data/. A path that ends with / is a folder. */
function needsCredit(path: string): boolean {
  return /^public\/.*[^/]$/.test(path) || /^data\/[^/]+$/.test(path);
}

function withSlashes(path: string): string {
  return path.replaceAll("\\", "/");
}

function megabytes(bytes: number): string {
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}
