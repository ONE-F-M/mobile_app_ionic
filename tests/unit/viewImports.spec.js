import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const root = resolve(".");
const viewFiles = readdirSync(resolve(root, "src/views"), { recursive: true })
  .filter((file) => file.endsWith(".vue"))
  .map((file) => `src/views/${file}`);

describe("view imports", () => {
  test.each(viewFiles)("every @/ .vue import in %s exists", (file) => {
    const source = readFileSync(resolve(root, file), "utf8");
    const missing = [...source.matchAll(/from\s+"@\/([^"]+\.vue)"/g)]
      .map((match) => match[1])
      .filter((path) => !existsSync(resolve(root, "src", path)));
    expect(missing).toEqual([]);
  });
});
