import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const sha256 = text => createHash("sha256").update(text).digest("hex");
const cases = JSON.parse(read("tests/fixtures/semantic-eval.json"));
// Freeze both the inputs and the independently reviewed answer key.
assert.equal(sha256(JSON.stringify(cases)), "428152e3ee45cbaf0329090dd393c32292840eae35ae8baeb252ac08a377f339",
  "Review changes to the Q3 questions, passages, decisions and answer key before repinning");
const receipts = JSON.parse(read("data/admission/receipts.json")).records;
const payne = "AIEL-2026-054";
const sourceCache = new Map();

function support(id, ref, passage) {
  const held = id === payne;
  if (held) assert.equal(ref, "opinion");
  const evidence = held ? {
    path: "tests/fixtures/payne-inquiry.txt",
    sha256: "4d657a34dc94d6859980d4cee7a9ca6a10cc4dde1645dba8876360cf251f8bc2"
  } : receipts["included/" + id].evidence[ref];
  assert.ok(evidence, id + " missing evidence " + ref);
  if (!held) assert.match(evidence.path, /^data\/admission\/raw\/[a-zA-Z0-9._/-]+$/);
  const { path } = evidence;
  assert.ok(!path.split("/").includes(".."));
  if (!sourceCache.has(path)) sourceCache.set(path, read(path));
  const source = sourceCache.get(path);
  assert.equal(sha256(source), evidence.sha256, path);
  assert.ok(typeof passage === "string" && passage.trim().length >= 20);
  assert.ok(source.replace(/\s+/g, " ").includes(passage), id + " missing passage in " + path);
  return { path, passage };
}

// These are reviewed alternatives. Selection scoring cannot adjudicate free prose.
function packet() {
  assert.deepEqual(cases.map(c => c.id), [
    payne, "AIEL-2023-002", "AIEL-2026-036", "AIEL-2026-064", "AIEL-2025-018",
    "AIEL-2017-012", "AIEL-2022-011", "AIEL-2023-013", "AIEL-2023-009"
  ]);
  return cases.map(({ id, name, passages, questions, key, rubric }) => {
    assert.ok(name.trim() && rubric.trim() && passages.length >= 2, id);
    assert.ok(Object.hasOwn(questions, "summary") && Object.keys(questions).length === 3);
    assert.deepEqual(Object.keys(key).sort(), Object.keys(questions).sort());
    for (const [field, pair] of Object.entries(questions)) {
      assert.ok(Array.isArray(pair) && pair.length === 2 && pair.every(s => s.trim()));
      assert.notEqual(pair[0].trim(), pair[1].trim());
      assert.ok([0, 1].includes(key[field]), id + " invalid key");
    }
    return { id, name, passages: passages.map(([ref, text]) => support(id, ref, text)), questions };
  });
}

function score(answers) {
  assert.ok(answers && typeof answers === "object" && !Array.isArray(answers), "Expected a response object");
  const failures = [];
  assert.deepEqual(Object.keys(answers).sort(), cases.map(c => c.id).sort(), "Expected all nine cases");
  for (const { id, key, rubric, decisions } of cases) {
    const response = answers[id];
    assert.ok(response && typeof response === "object" && !Array.isArray(response), id);
    assert.deepEqual(Object.keys(response).sort(), Object.keys(key).sort(), id);
    for (const [field, expected] of Object.entries(key)) {
      assert.ok([0, 1].includes(response[field]), id + " invalid choice for " + field);
      if (response[field] !== expected) failures.push({ id, field, rubric, decisions });
    }
  }
  return failures;
}

const questions = packet();
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "--questions") {
  console.log(JSON.stringify(questions, null, 2));
} else if (args.length === 2 && args[0] === "--score") {
  let failures;
  try {
    failures = score(JSON.parse(readFileSync(args[1], "utf8")));
  } catch (error) {
    console.error(JSON.stringify({ status: "incomplete", error: error.message }));
    process.exit(2);
  }
  console.log(JSON.stringify({ total: 27, correct: 27 - failures.length, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} else if (args.length === 0) {
  const reference = Object.fromEntries(cases.map(c => [c.id, { ...c.key }]));
  assert.deepEqual(score(reference), []);
  for (const { id, key, rubric, decisions } of cases) {
    for (const field of Object.keys(key)) {
      const wrong = { ...reference, [id]: { ...key, [field]: 1 - key[field] } };
      assert.deepEqual(score(wrong), [{ id, field, rubric, decisions }]);
    }
  }
  assert.throws(() => score({}), /Expected all nine/);
  assert.throws(() => score({ ...reference, [payne]: { ...reference[payne], mapping: "1" } }), /invalid choice/);
  assert.throws(() => score({ ...reference, [payne]: { mapping: 1 } }));
  assert.throws(() => score({ ...reference, unexpected: {} }), /Expected all nine/);
  console.log("Semantic evaluation fixture passed: 9 evidence packets and 27 single-answer reversals.");
} else {
  throw new Error("Usage: node tests/semantic-eval.mjs [--questions | --score answers.json]");
}
