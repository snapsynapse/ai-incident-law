// Rehearse the exact historical transition in a temporary export. Never run
// a baseline writer or substitute the candidate for the owner's Git history.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { historicalProjection } from "../scripts/build-obligation-first.mjs";
import { loadInputs } from "../scripts/review-edition.mjs";
import { prepare } from "../scripts/prepare-q3-graph.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const of = process.env.OBLIGATION_FIRST_DIR || [
  path.resolve(root, "../obligation-first"), path.join(root, "obligation-first")
].find(dir => existsSync(path.join(dir, "scripts/lib/ail-swanson-retirement.mjs")));
assert.ok(of && existsSync(path.join(of, "scripts/lib/ail-swanson-retirement.mjs")),
  "Set OBLIGATION_FIRST_DIR to the Obligation First checkout pinned in validate.yml");
const load = name => import(pathToFileURL(path.resolve(of, "scripts/lib", name + ".mjs")).href);
const { checkScopeBaseline, makeScopeBaseline, scopeDigest } = await load("scope-contract");
const { checkRelationshipMigrations, digest, relationshipChanges } = await load("relationship-migrations");
const { buildAdopterFingerprint } = await load("adopter-fingerprint");
const { loadRecordDir } = await load("adopter-kit");
const fixture = name => path.join(root, "tests/fixtures", name + ".json");
const read = file => JSON.parse(readFileSync(file, "utf8"));
const profilePath = path.join(root, ".well-known/obligation-first-naming-profile.jsonld");
const expectedPath = fixture("of-contract-fingerprint");

test("Q3 graph preserves dates and identifiers and withdraws only the reviewed claims", async t => {
  const temp = mkdtempSync(path.join(tmpdir(), "ail-q3-migration-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const target = path.join(temp, "preview");
  prepare(target);
  const recordsDir = path.join(target, "api/v1/of/records");
  const run = (script, args) => execFileSync(process.execPath,
    [path.resolve(of, "scripts", script), ...args], { cwd: root, stdio: "inherit" });
  run("validate-adopter-records.mjs", [recordsDir]);
  run("check-identifier-continuity.mjs", ["--records", recordsDir,
    "--baseline", fixture("of-identifier-continuity")]);

  const records = (await loadRecordDir(recordsDir, { root: recordsDir })).map(e => e.record);
  // Rebuild the predecessor independently so the transition stays testable
  // after the new graph itself becomes the owner comparison in Git.
  const historical = Object.values(historicalProjection(...loadInputs())).flat();
  const originalDir = path.join(temp, "historical");
  mkdirSync(originalDir);
  for (const row of historical) {
    writeFileSync(path.join(originalDir, row.id + ".json"), JSON.stringify(row), { flag: "wx" });
  }
  const before = await buildAdopterFingerprint({ recordsDir: originalDir, profilePath });
  assert.equal(digest(before), "e000247d7b17fe9ee9705030e2ee09b0b7ca33647a1413ce690685fc45fb050d");
  const emitted = (await loadRecordDir(originalDir, { root: originalDir })).map(e => e.record);
  const prior = makeScopeBaseline(emitted, read(profilePath), read(fixture("of-scope-inventory")));
  assert.equal(scopeDigest(prior), "ba6b54e1c658dd30c6f5503543b5e64e075ea201e72be45bd62d4a6efccfd849");
  const ids = new Set([
    "https://aiincidentlaw.org/authority/u-s-district-court-western-district-of-texas.json",
    "https://aiincidentlaw.org/proceeding/aiel-2026-019-proceeding.json"
  ]);
  const claims = prior.claims.filter(([id]) => !ids.has(id));
  assert.equal(prior.claims.length - claims.length, 8);
  assert.equal(claims.length, 661);
  const reviewed = { ...prior, claims };
  assert.equal(scopeDigest(reviewed), "ba788ab7763d11d87e47f3a533615851774b2febb0528eb3381148480a48d861");
  assert.deepEqual(reviewed, read(fixture("of-scope-baseline")));
  const compare = baseline => checkScopeBaseline(records, read(profilePath),
    read(fixture("of-scope-inventory")), baseline).errors;
  assert.deepEqual(compare(reviewed), []);
  assert.ok(compare(prior).length, "unchanged baseline must reject the retirement");
  const changed = structuredClone(reviewed);
  changed.claims[0][2] = ["different scope"];
  assert.ok(compare(changed).length, "same count cannot excuse a changed value");

  const actual = await buildAdopterFingerprint({ recordsDir, profilePath });
  assert.equal(actual.records.total, 357);
  assert.deepEqual(actual, read(expectedPath));
  assert.equal(digest(actual), "ce00ed088b845d3833fada0aa096ff91df8d5981e90af9c145cbc4a5ade3b6c4");
  assert.deepEqual(actual.provenance_dates, before.provenance_dates);
  const changes = relationshipChanges(before, actual);
  assert.equal(changes.length, 6);
  assert.ok(changes.every(c => c.new_targets.length === 0));
  assert.deepEqual(relationshipChanges(actual, before), [], "no new edges");
  const checked = await checkRelationshipMigrations({ expectedPath, recordsDir, actual });
  const base = process.env.SOURCE_ADMISSION_BASE || "HEAD";
  const committed = JSON.parse(execFileSync("git", ["show", base + ":tests/fixtures/of-contract-fingerprint.json"],
    { cwd: root, maxBuffer: 32 * 1024 * 1024 }));
  const transitioning = digest(committed) === digest(before);
  if (!transitioning) assert.deepEqual(committed, actual);
  assert.equal(checked.changes, transitioning ? 6 : 0);
  const wrong = { ...actual, exact_edges: actual.exact_edges.slice(1) };
  await assert.rejects(checkRelationshipMigrations({ expectedPath, recordsDir, actual: wrong }),
    /Only the six reviewed|Unreviewed AIL candidate fingerprint|migration receipt/i);

  // Filing claims change only after retirement. Do not pass the second
  // projection off as the graph authorized by the six-edge withdrawal.
  const dated = path.join(temp, "filing-dates");
  prepare(dated, { filingDates: true });
  const dir = path.join(dated, "api/v1/of/records");
  run("validate-adopter-records.mjs", [dir]);
  run("check-identifier-continuity.mjs", ["--records", dir,
    "--baseline", fixture("of-identifier-continuity")]);
  const datedRecords = (await loadRecordDir(dir, { root: dir })).map(e => e.record);
  assert.deepEqual(checkScopeBaseline(datedRecords, read(profilePath),
    read(fixture("of-scope-inventory")), reviewed).errors, []);
  const after = await buildAdopterFingerprint({ recordsDir: dir, profilePath });
  const permitted = structuredClone(actual);
  for (const field of ["filed_date", "filing_date_source"]) {
    permitted.field_coverage["of:Proceeding"][field] = { missing: 68, populated: 5, present: 5 };
  }
  assert.deepEqual(after, permitted);
  assert.deepEqual(relationshipChanges(actual, after), []);
  if (transitioning) {
    await assert.rejects(checkRelationshipMigrations({ expectedPath, recordsDir: dir, actual: after }),
      /Unreviewed AIL record content or path/);
  }
});
