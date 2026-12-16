import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const views = join(root, "src/views");

const vueFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return vueFiles(path);
    return name.endsWith(".vue") ? [path] : [];
  });

// A toast call whose first argument is a string or template literal is
// hard-coded text that never reaches the locale files.
const HARD_CODED = /show(?:Success|Error)Toast\(\s*["'`]/;

describe("toast messages are translated", () => {
  it("finds the views to check", () => {
    expect(vueFiles(views).length).toBeGreaterThan(0);
  });

  it("has no hard-coded text in showSuccessToast or showErrorToast under src/views", () => {
    const offenders = [];

    for (const file of vueFiles(views)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          if (HARD_CODED.test(line)) {
            offenders.push(`${relative(root, file)}:${index + 1}: ${line.trim()}`);
          }
        });
    }

    expect(offenders).toEqual([]);
  });
});
