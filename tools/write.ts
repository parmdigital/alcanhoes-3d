import { writeFileSync } from "node:fs";

/** Writes a file with one item per line, so that changes are easy to see in Git. */
export function writeItems(path: string, file: object, items: readonly unknown[]): void {
  const rows = items.map((item) => JSON.stringify(item)).join(",\n");
  const json = JSON.stringify(file, (_key, value) => (value === items ? "ITEMS" : value), 2);
  writeFileSync(path, json.replace('"ITEMS"', () => `[\n${rows}\n]`) + "\n");
}
