import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { cleanPhoto, PhotoError } from "./photo.ts";

// `node tools/clean-photos.ts`: copies the photos of data/private/ to data/reference/ without GPS,
// date, camera and everything else that is hidden in them. It sends nothing anywhere, and it never
// changes an original. Only the human runs it.

if (import.meta.main) cleanPhotos("data/private", "data/reference", console.log);

/** Also looks in the folders inside `from`. A file that it cannot clean gets a message and no copy. */
export function cleanPhotos(from: string, to: string, say: (line: string) => void): void {
  const originals = existsSync(from) ? filesIn(from) : [];
  if (originals.length === 0) say(`There are no photos in ${from}.`);
  else mkdirSync(to, { recursive: true });

  let copies = 0;
  for (const original of originals) {
    const name = relative(from, original);
    try {
      const copy = writeNew(to, cleanPhoto(readFileSync(original)));
      say(`${copy} comes from ${name}`);
      copies++;
    } catch (error) {
      say(`NO COPY of ${name}. ${messageOf(error)}`);
    }
  }

  say(`${copies} of ${originals.length} files copied to ${to}.`);
  say("IMPORTANT: faces and number plates are still in the copies. Blur them before Claude looks at them.");
}

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

/** The next free number, because the name of the original can hold a date or a place. */
function writeNew(folder: string, bytes: Uint8Array): string {
  for (let number = 1; ; number++) {
    const name = `photo-${String(number).padStart(3, "0")}.jpg`;
    try {
      writeFileSync(join(folder, name), bytes, { flag: "wx" }); // fails if the file exists
      return name;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
}

function messageOf(error: unknown): string {
  if (error instanceof PhotoError) return error.message;
  return `It could not be read or written: ${error instanceof Error ? error.message : String(error)}`;
}
