// Offline pre-merge replay. Standalone CI does not have the sibling repositories.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const of = new URL("../../obligation-first/", import.meta.url);
function git(repo, args, input) {
  return execFileSync("git", args, { cwd: fileURLToPath(repo), input, maxBuffer: 64 * 1024 * 1024 });
}
const head = repo => git(repo, ["rev-parse", "HEAD"]).toString().trim();

// Read the committed blobs directly, including when another branch is checked
// out locally. No fetch, checkout, generated output or working-tree overlays.
function records(repo, sha, dir, count) {
  assert.match(sha, /^[0-9a-f]{40}$/);
  const entries = git(repo, ["ls-tree", "-r", sha, dir]).toString().trim().split("\n");
  assert.equal(entries.length, count);
  const ids = entries.map(line => {
    const match = /^100644 blob ([0-9a-f]{40})\t.+\.json$/.exec(line);
    assert.ok(match, line);
    return match[1];
  });
  const bytes = git(repo, ["cat-file", "--batch"], ids.join("\n") + "\n");
  let offset = 0;
  const rows = ids.map(id => {
    const end = bytes.indexOf(10, offset);
    assert.ok(end > offset);
    const [oid, type, size] = bytes.toString("ascii", offset, end).split(" ");
    assert.equal(oid, id);
    assert.equal(type, "blob");
    offset = end + 1 + Number(size);
    assert.equal(bytes[offset], 10);
    const row = JSON.parse(bytes.toString("utf8", end + 1, offset));
    offset += 1;
    return row;
  });
  assert.equal(offset, bytes.length);
  return rows;
}

const ofCommit = head(of);
assert.equal(ofCommit, "704c9be557f98534b4006ce8242c85fdbc99d1da", "Use the reviewed OF checkout");
assert.equal(git(of, ["status", "--porcelain"]).length, 0, "OF must be clean");
const fixture = JSON.parse(readFileSync(new URL("reference/fixtures/consumer-traversals-2026-09-24.json", of)));
const { traverseConsumerCase } = await import(new URL("scripts/lib/consumer-traversal.mjs", of));
assert.equal(git(root, ["status", "--porcelain", "--", "data", "api/v1/of"]).length, 0,
  "Commit owner data and graph changes before replaying HEAD");
const candidate = head(root);
const tuple = { ...fixture.answer_tuple, "ai-incident-law": candidate };
console.log({ ofCommit, tuple });
const all = [
  ...records(root, candidate, "api/v1/of/records", 360),
  ...records(new URL("../every-ai-law/", root), tuple["every-ai-law"], "docs/api/v1/of/records", 753),
  ...records(new URL("../publedge/", root), tuple.publedge, "docs/api/v1/of/records", 130)
];
const ids = new Set(all.map(row => row["@id"]));
assert.equal(ids.size, 1243);
assert.ok(!ids.has(undefined));
const anchors = all.flatMap(row => row.anchors ?? []);
assert.equal(anchors.length, 66);
for (const anchor of anchors) assert.ok(ids.has(anchor), anchor);
assert.equal(fixture.cases.length, 3);
for (const journey of fixture.cases) {
  const result = traverseConsumerCase(all, journey);
  assert.equal(result.status, "passed", journey.id + " " + JSON.stringify(result.errors));
  console.log(journey.id, result.status);
}
assert.equal(head(root), candidate);
assert.equal(head(of), ofCommit);
