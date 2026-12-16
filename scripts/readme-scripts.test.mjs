import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DESCRIPTIONS,
  END,
  START,
  markedBlock,
  normalizeTable,
  renderTable,
  updateReadme,
} from "./readme-scripts.mjs";

test("every package.json script has a description and none are stale", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const { missing, stale } = renderTable(pkg.scripts);
  assert.deepEqual(missing, []);
  assert.deepEqual(stale, []);
});

test("README.md table matches package.json", () => {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
  assert.equal(normalizeTable(markedBlock(readme)), normalizeTable(renderTable(pkg.scripts).table));
});

test("missing and stale descriptions are reported", () => {
  const r = renderTable({ a: "x", b: "y" }, { a: "A", c: "C" });
  assert.deepEqual(r.missing, ["b"]);
  assert.deepEqual(r.stale, ["c"]);
});

test("pipes in descriptions are escaped", () => {
  assert.match(renderTable({ a: "x" }, { a: "one | two" }).table, /one \\\| two/);
});

test("updateReadme replaces only the marked block and refuses without markers", () => {
  const doc = "top\n" + START + "\nold\n" + END + "\nbottom\n";
  assert.equal(updateReadme(doc, "NEW"), "top\n" + START + "\nNEW\n" + END + "\nbottom\n");
  assert.throws(() => updateReadme("no markers", "NEW"));
  assert.ok(Object.keys(DESCRIPTIONS).length > 0);
});

test("column padding does not count as drift, a changed cell does", () => {
  const plain = "| A | B |\n|---|---|\n| x | y |";
  const padded = "\n| A   | B   |\n| --- | --- |\n| x   | y   |\n";
  assert.equal(normalizeTable(plain), normalizeTable(padded));
  assert.notEqual(normalizeTable(plain), normalizeTable(padded.replace("y  ", "z  ")));
});
