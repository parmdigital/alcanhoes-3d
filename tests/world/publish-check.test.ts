import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import { filesToCheck, publishProblems, type RepoFile } from "../../tools/publish-check";

const file = (path: string, bytes = 1): RepoFile => ({ path, bytes });
const table = (...rows: string[]): string =>
  ["# Credits", "", "| What | Source |", "|---|---|", ...rows.map((row) => `| ${row} | OSM |`), ""].join("\n");

const ROADS = "public/data/roads.json";

test("files with a row, and rows with a file, are all right", () => {
  const files = [file(ROADS), file("public/icon.png"), file("data/missing.json")];
  const credits = table(`Streets (\`${ROADS}\`)`, "`data/missing.json`, `public/icon.png`");
  expect(publishProblems(files, credits)).toEqual([]);
  // Without backticks, as a link, and with the line endings of Windows.
  const plain = table(`Streets (${ROADS}).`, "[icon](./public/icon.png) and data/missing.json: both");
  expect(publishProblems(files, plain.replaceAll("\n", "\r\n"))).toEqual([]);
});

test("14 MB in public/ is the limit, and the message names the largest files", () => {
  const credits = table("`public/a.bin` `public/b.bin` `data/c.json`");
  const files = (bytes: number) => [file("public/a.bin", 1_000_000), file("public/b.bin", bytes), file("data/c.json", 9e9)];
  expect(publishProblems(files(13_000_000), credits)).toEqual([]);
  const [problem, ...others] = publishProblems(files(13_000_001), credits);
  expect(others).toEqual([]);
  expect(problem).toMatch(/14\.00 MB, which is 1 bytes too much.*public\/b\.bin \(13\.00 MB\), public\/a\.bin/);
  expect(problem).not.toContain("data/c.json");
});

test("a file without a row is named, with what to do", () => {
  const problems = publishProblems([file(ROADS), file("data/new.json")], table(`\`${ROADS}\``));
  expect(problems).toEqual([expect.stringMatching(/^data\/new\.json has no credit\. Add a row/)]);
});

test("a path in the text outside the table does not count", () => {
  const credits = `The file \`${ROADS}\` is free.\n${table("Nothing")}`;
  expect(publishProblems([file(ROADS)], credits)).toHaveLength(1);
});

test.each([
  "public/data/roads.json.old",
  "public/data/roads.jsonl",
  "old/public/data/roads.json",
  "https://example.com/public/data/roads.json",
  "data/roads.json",
  "roads.json",
  "public/data/",
])("%s is not the same path", (other) => {
  for (const row of [other, `\`${other}\``]) {
    const problems = publishProblems([file(ROADS)], table(row));
    expect(problems.filter((problem) => problem.startsWith(`${ROADS} has no credit`))).toHaveLength(1);
  }
});

test("a row without a file is named, with what to do", () => {
  const credits = table(`\`${ROADS}\`, \`public/gone.png\``, "`data/gone.json`");
  expect(publishProblems([file(ROADS)], credits)).toEqual([
    expect.stringMatching(/^public\/gone\.png is in the table.*no such file\. Correct or delete/),
    expect.stringMatching(/^data\/gone\.json is in the table/),
  ]);
});

test("rows may name other things: folders, other parts of the repo and what is not in Git", () => {
  const credits = table(`\`${ROADS}\` \`public/data/\` \`tests/world/a.json\` \`data/raw/b.tif\` data/private/c.jpg`);
  expect(publishProblems([file(ROADS)], credits)).toEqual([]);
});

test("Windows paths are the same paths", () => {
  const files = [file("public\\data\\roads.json", 14_000_001)];
  expect(publishProblems(files, table(`\`${ROADS}\``))).toEqual([expect.stringMatching(/1 bytes too much/)]);
  expect(publishProblems([file(ROADS)], table("`public\\data\\roads.json`"))).toEqual([]);
});

test("it finds the files of public/ at any depth, and only the ones directly in data/", () => {
  const root = mkdtempSync(join(tmpdir(), "repo-"));
  try {
    for (const path of ["public/a.txt", "public/x/y/b.txt", "data/c.json", "data/raw/d.tif", "data/private/e.jpg", "data/reference/f.jpg", "src/g.ts"]) {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), "12345");
    }
    const found = filesToCheck(root);
    expect(found.map(({ path }) => path).sort()).toEqual(["data/c.json", "public/a.txt", "public/x/y/b.txt"]);
    expect(found.every(({ bytes }) => bytes === 5)).toBe(true);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("the real repo is small enough, and every file has its credit", () => {
  const files = filesToCheck(".");
  expect(files.length).toBeGreaterThan(5);
  expect(publishProblems(files, readFileSync("CREDITS.md", "utf8"))).toEqual([]);
});
