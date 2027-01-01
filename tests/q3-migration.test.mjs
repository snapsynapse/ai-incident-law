// Rehearse the exact historical transition in a temporary export. Never run
// a baseline writer or substitute the candidate for the owner's Git history.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { retireSwanson } from "../scripts/lib/swanson-retirement.mjs";
import { historicalProjection, loadRetirementPlan } from "../scripts/build-obligation-first.mjs";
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

// Only the frozen replays reconstruct the withdrawn inference table.
function replayProjection(data, receipts) {
  const graph = historicalProjection(data, receipts);
  const map = read(fixture("pre-withdrawal-authority-map"));
  for (const court of graph.authorities) {
    if (court.projection_basis === "legacy-jurisdiction-inference" && map[court.id]) {
      court.sameAs = ["https://wikidata.org/entity/" + map[court.id]];
    }
  }
  return graph;
}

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
  // Replay both immutable sides of the retirement from its actual parent.
  // Later source corrections must never become the historical evidence.
  const predecessor = "fa6d8bf4a23564e69188c4da37a59e0d86c3e650";
  const frozen = file => JSON.parse(execFileSync("git", ["show",
    predecessor + ":" + file], { cwd: root, maxBuffer: 32 * 1024 * 1024 }));
  const historical = replayProjection(frozen("data/data.json"), frozen("data/admission/receipts.json"));
  const retired = retireSwanson(historical, loadRetirementPlan());
  // Freeze the profile version with the graph. Current exports still use profilePath.
  const historicalProfile = path.join(temp, "historical-profile.jsonld");
  writeFileSync(historicalProfile, JSON.stringify(frozen(".well-known/obligation-first-naming-profile.jsonld")));
  async function snapshot(graph, name, profile = historicalProfile) {
    const dir = path.join(temp, name);
    mkdirSync(dir);
    for (const row of Object.values(graph).flat()) {
      writeFileSync(path.join(dir, row.id + ".json"), JSON.stringify(row), { flag: "wx" });
    }
    return buildAdopterFingerprint({ recordsDir: dir, profilePath: profile });
  }
  const before = await snapshot(historical, "historical");
  const withdrawal = await snapshot(retired, "withdrawal");
  assert.equal(digest(before), "e000247d7b17fe9ee9705030e2ee09b0b7ca33647a1413ce690685fc45fb050d");
  assert.equal(digest(withdrawal), "ce00ed088b845d3833fada0aa096ff91df8d5981e90af9c145cbc4a5ade3b6c4");
  const originalDir = path.join(temp, "historical");
  const emitted = (await loadRecordDir(originalDir, { root: originalDir })).map(e => e.record);
  const prior = makeScopeBaseline(emitted, read(historicalProfile), read(fixture("of-scope-inventory")));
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
  const publishedDir = path.join(root, "api/v1/of/records");
  const published = await buildAdopterFingerprint({ recordsDir: publishedDir, profilePath });
  assert.equal(published.records.total, 360);
  assert.deepEqual(published, read(expectedPath));
  assert.deepEqual(relationshipChanges(actual, published), []);
  assert.equal(relationshipChanges(published, actual).length, 3);
  assert.deepEqual(actual.provenance_dates, before.provenance_dates);
  const changes = relationshipChanges(before, withdrawal);
  assert.equal(changes.length, 6);
  assert.ok(changes.every(c => c.new_targets.length === 0));
  assert.deepEqual(relationshipChanges(withdrawal, before), [], "no new edges");

  // The first Campos correction predates the later claim and remedy review.
  // Derive that historical result from the exact pre-pilot packet.
  const pilotBase = "e864dde413275110680644ffe2e77631e40f8b89";
  const original = file => JSON.parse(execFileSync("git", ["show", pilotBase + ":" + file],
    { cwd: root, maxBuffer: 32 * 1024 * 1024 }));
  const oldRecords = original("data/data.json").datasets.included.records;
  const oldReceipts = original("data/admission/receipts.json").records;
  const [data, receipts] = loadInputs();
  const campos = oldRecords.find(row => row.error_id === "AIEL-2026-032");
  const limits = oldReceipts["included/AIEL-2026-032"].unresolved;
  const corrected = structuredClone(withdrawal);
  const decision = "https://aiincidentlaw.org/determination/aiel-2026-032-determination.json";
  corrected.nested_semantics[decision].remedy.notes = campos.notes_on_resolution;
  const affected = Object.values(corrected.provenance_claims).filter(c => c.source === campos.public_record_link);
  assert.equal(affected.length, 5);
  for (const claim of affected) claim.source_review_unresolved = limits;
  const beforeProfileCorrection = digest(corrected);
  assert.equal(corrected.naming_profile_version, "2.0.0");
  corrected.naming_profile_version = "2.0.1";
  // Replay the Campos-only result independently of the later citation corrections.
  // Restore only named owner corrections from pre-pilot main. Other drift must still fail.
  const replay = structuredClone(data);
  const replayReceipts = structuredClone(receipts);
  const corrections = [
    "AIEL-2024-003", "AIEL-2026-042", "AIEL-2026-072", "AIEL-2026-073",
    "AIEL-2024-001", "AIEL-2025-006", "AIEL-2026-027", "AIEL-2026-030", "AIEL-2026-052",
    "AIEL-2026-034", "AIEL-2026-040", "AIEL-2026-049", "AIEL-2026-070", "AIEL-2026-071",
    "AIEL-2025-004", "AIEL-2024-008", "AIEL-2026-032", "AIEL-2026-035", "AIEL-2026-047",
    "AIEL-2024-010", "AIEL-2024-014", "AIEL-2024-015", "AIEL-2025-016", "AIEL-2026-020",
    "AIEL-2026-022", "AIEL-2026-058", "AIEL-2026-060", "AIEL-2026-063", "AIEL-2026-067",
    "AIEL-2026-024", "AIEL-2026-025", "AIEL-2026-033", "AIEL-2026-041", "AIEL-2026-046",
    "AIEL-2023-002", "AIEL-2026-005", "AIEL-2025-007", "AIEL-2026-028", "AIEL-2026-037",
    "AIEL-2026-026", "AIEL-2026-038", "AIEL-2026-051", "AIEL-2026-055", "AIEL-2026-059",
    "AIEL-2026-050", "AIEL-2026-053", "AIEL-2026-056", "AIEL-2026-061", "AIEL-2026-062",
    "AIEL-2026-029", "AIEL-2026-043", "AIEL-2026-044", "AIEL-2026-066", "AIEL-2026-068",
    "AIEL-2023-009", "AIEL-2023-013", "AIEL-2024-017", "AIEL-2025-018", "AIEL-2026-021",
    "AIEL-2026-036", "AIEL-2026-048", "AIEL-2026-064", "AIEL-2026-065", "AIEL-2017-012",
    "AIEL-2022-011", "AIEL-2026-023", "AIEL-2026-054"
  ];
  for (const id of corrections) {
    const key = "included/" + id;
    const index = replay.datasets.included.records.findIndex(row => row.error_id === id);
    assert.ok(index >= 0 && receipts.records[key]);
    const previous = oldRecords.find(row => row.error_id === id);
    for (const field of ["last_verified_date", "last_checked_date"]) {
      assert.equal(replay.datasets.included.records[index][field], previous[field]);
    }
    replay.datasets.included.records[index] = previous;
    if (oldReceipts[key]) replayReceipts.records[key] = oldReceipts[key];
    else delete replayReceipts.records[key];
  }
  const prePilot = retireSwanson(replayProjection(replay, replayReceipts), loadRetirementPlan());
  const pilotProfile = path.join(temp, "pilot-profile.jsonld");
  const originalProfile = original(".well-known/obligation-first-naming-profile.jsonld");
  assert.equal(originalProfile.profileVersion, "2.0.1");
  writeFileSync(pilotProfile, JSON.stringify(originalProfile));
  assert.deepEqual(await snapshot(prePilot, "pre-pilot", pilotProfile), corrected);
  assert.equal(actual.naming_profile_version, "2.0.2");
  const withdrawn = read(fixture("authority-identities-2026-12-31")).items;
  assert.equal(withdrawn.length, 34);
  const targets = new Map(withdrawn.map(item => [item.subject, item.object]));
  assert.equal(relationshipChanges(corrected, actual).length, 34);
  assert.deepEqual(actual.exact_edges, corrected.exact_edges.filter(([subject, predicate, object]) =>
    predicate !== "sameAs" || targets.get(subject) !== object));
  assert.deepEqual(actual.nested_edges, corrected.nested_edges);
  const correctedSources = new Set(oldRecords.filter(row => corrections.includes(row.error_id)).map(row => row.public_record_link));
  // The California archive replaces an earlier court URL.
  // Bind each move to the same owner and court.
  const relocated = new Map([
    ["california-court-of-appeal-first-appellate-district", ["AIEL-2026-052", "https://courts.ca.gov/opinions/archive/A174647.PDF"]]
  ]);
  // Both the live federal court and the retired composite notice inherit
  // the source locator. Keep the notice retired and its historical reason intact.
  const neusom = new Set([
    "u-s-district-court-middle-district-of-florida",
    "u-s-district-court-middle-district-of-florida-florida-supreme-court"
  ]);
  const ledgerwood = new Set([
    "arkansas-supreme-court",
    "arkansas-supreme-court-u-s-district-court-eastern-district-of-arkansas-eighth-circuit"
  ]);
  const priorRows = new Map(Object.values(prePilot).flat().map(row => [row["@id"], row]));
  for (const row of records) {
    const priorRow = priorRows.get(row["@id"]);
    assert.ok(priorRow, row["@id"]);
    if (targets.has(row["@id"])) {
      assert.deepEqual(priorRow.sameAs, [targets.get(row["@id"])]);
      assert.equal(Object.hasOwn(row, "sameAs"), false);
      delete priorRow.sameAs;
      targets.delete(row["@id"]);
    }
    if (ledgerwood.delete(row.id)) {
      assert.equal(priorRow.source_locator, "Ledgerwood v. Arkansas Department of Human Services / related federal litigation");
      assert.deepEqual(row, {
        ...JSON.parse(JSON.stringify(priorRow)),
        source_locator: "Arkansas Department of Human Services v. Ledgerwood, CV-17-183, 2017 Ark. 308",
        admission_status: "source-consistency-reviewed-changes",
        source_review_unresolved: receipts.records["included/AIEL-2017-012"].unresolved
      });
    } else if (neusom.delete(row.id)) {
      assert.equal(priorRow.source_locator, "In re Thomas Grant Neusom / The Florida Bar v. Neusom");
      assert.deepEqual(row, {
        ...JSON.parse(JSON.stringify(priorRow)),
        source_locator: "In re Thomas Grant Neusom, No. 2:24-mc-2-JES (M.D. Fla.)",
        source_review_unresolved: receipts.records["included/AIEL-2024-008"].unresolved
      });
    } else if (["eeoc-u-s-district-court-eastern-district-of-new-york",
                "harris-county-texas-state-court-remanded-from-s-d-tex",
                "michigan-court-of-claims-michigan-supreme-court"].includes(row.id)) {
      assert.equal(priorRow["@type"], "of:Tombstone");
      assert.deepEqual(row, {
        ...JSON.parse(JSON.stringify(priorRow)),
        admission_status: "source-consistency-reviewed-changes",
        source_review_unresolved: receipts.records["included/" + priorRow.ai_incident_law_record_id].unresolved
      });
    } else if (row.id === "u-s-district-court-district-of-massachusetts-doj-hud") {
      // Louis retains the retired composite authority. Only the receipt limits change.
      assert.deepEqual(row, {
        ...JSON.parse(JSON.stringify(priorRow)),
        source_review_unresolved: receipts.records["included/AIEL-2024-010"].unresolved
      });
    } else if (row["@type"] === "of:Authority" && correctedSources.has(priorRow.source)) {
      // A shared court can inherit receipt metadata but no change of identity or scope.
      const { admission_status, source_review_unresolved, ...identity } = row;
      const { admission_status: oldStatus, source_review_unresolved: oldQuestions, ...oldIdentity } = priorRow;
      if (relocated.has(row.id)) {
        const [id, target] = relocated.get(row.id);
        assert.equal(priorRow.source, oldRecords.find(item => item.error_id === id).public_record_link);
        assert.equal(data.datasets.included.records.find(item => item.error_id === id).public_record_link, target);
        oldIdentity.source = target;
        relocated.delete(row.id);
      }
      assert.deepEqual(identity, JSON.parse(JSON.stringify(oldIdentity)));
    } else if (!corrections.some(id => priorRow.id.startsWith(id.toLowerCase() + "-"))) {
      assert.deepEqual(row, JSON.parse(JSON.stringify(priorRow)));
    }
  }
  assert.equal(targets.size, 0);
  assert.equal(ledgerwood.size, 0);
  assert.equal(neusom.size, 0);
  assert.equal(relocated.size, 0);
  const checked = await checkRelationshipMigrations({ expectedPath, recordsDir: publishedDir, actual: published });
  const base = process.env.SOURCE_ADMISSION_BASE || "HEAD";
  const committed = JSON.parse(execFileSync("git", ["show", base + ":tests/fixtures/of-contract-fingerprint.json"],
    { cwd: root, maxBuffer: 32 * 1024 * 1024 }));
  // An incremental comparison can start at the reviewed Park/Davis commit 928b924.
  const firstPair = "a72886b967d54b05466f8a2011238594bb2c3cd0cb584224a8e2602a8d478193";
  // The signed four-record pilot at 03a538e precedes the remedy corrections.
  const initialPilot = "ce917e366a46c0ecff78a76c4fe2ce721fb15d3bd20fed62d6d689623f4a7924";
  const beforeIdentityReview = "de133f2844fe0fbeeb5598342628fa8c75c86166af96749eba33e00b7b8bb9d9";
  const acceptedBases = [beforeIdentityReview,
    "6e64a5cd9fe6c8672bf95c9510854ac07f8a078d0299da4e5bc406e073a3bb7c",
    // Final four-record pilot merged in f1a7cfe.
    "290258a68438b48b05131deefc1c0c8bd3121d1d4b5641478be4c91bdd67f594",
    // Five approved claim corrections at 0d463c2.
    "85728df02360623c9e8d19be338786edf91bd8799cb1aeacaa5a7f421531b70a",
    // Four bounded wording changes and the Tiekert claim at 4acc850.
    "3197727cf3f0508aef272db0c09eab64a764e4d35c135e196ddd5a33987f1222",
    // The five court corrections at 42f50bc.
    "65140c4486cd8c1116e869244563d2df0383b08aef3924ad03483f25e15c76cd",
    // Five civil claims at 75c6ae5.
    "2615f2fe0102efcc6042bead0c512ffe44baa6dc5e46b3c44aacf1367a9c513b",
    // Batch 5 at 418fbdc.
    "6541ba57cb27c0b9c672b8895676addb8f58a9ed919d653f7f8c998f2c5a2b70",
    // Batch 6 at 7ff7e90.
    "802ad831b262e65825096550d5842c9b1c861909d2128315f9aa4e09b23d4771",
    // Batch 7 at 3afb283.
    "fde236e1ab14d8002d03ec9a0abe531168dd29e5ff72ccd6025b395c9751dc0f",
    // Batch 8 at 8003e90.
    "506ce3215d748f3ae11d740876c01fa3fda20ce7c93746e7a480e46b4fa76bdb",
    // Batch 9 at 75ab470.
    "4847d49389cb00f8b3efb36bbba8882bc6f191f0e760a8079b9e7e6191fac6c0",
    // Batch 10 at 09329ab.
    "4d9155d18192a0b48d24be6fad21e8c1ab3118bc0c66fc7b76bee0d94921d11c",
    // Batch 11 at af43ffb.
    "79e5e56f9628c81599a3e160db49617e132085860f991c7576f109dd00ca6c06",
    // Batch 12 at 2e22784.
    "ebd2ba9c64592c80d708c53ec1f86d9276bd1c71163366152999d8982a886bf2",
    // Completed 13-batch inventory at 8311068.
    "d1d974ada8e3cfc63413abd5be5a2a808e411e8b4a11dff053cb3892158f43bb",
    // Four separated claims before the Cartagena stage correction at c8d633d.
    "c839ac5318cb2e47314f3a0b0fc53acd6bfee7e515d3b38611723e6f0c767832",
    initialPilot,
    digest(withdrawal), beforeProfileCorrection, digest(actual),
    digest(original("tests/fixtures/of-contract-fingerprint.json")), firstPair, digest(published)
  ];
  assert.ok(acceptedBases.includes(digest(committed)), "Land the retirement separately");
  assert.equal(checked.changes, digest(committed) === beforeIdentityReview ? 34 : 0);
  const wrong = { ...published, exact_edges: published.exact_edges.slice(1) };
  await assert.rejects(checkRelationshipMigrations({ expectedPath, recordsDir: publishedDir, actual: wrong }),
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
  // Neither the native correction nor the later date preview can travel
  // under the previous six-edge exception, even with a refreshed fingerprint.
  // Exercise both rejection paths. Restore the old inferred identities
  // in a separate preview to reach the original native-input check.
  const previousDir = path.join(temp, "prior-identities");
  mkdirSync(previousDir);
  const priorTargets = new Map(withdrawn.map(item => [item.subject, item.object]));
  for (const row of records) {
    const uri = priorTargets.get(row["@id"]);
    writeFileSync(path.join(previousDir, row.id + ".json"),
      JSON.stringify(uri ? { ...row, sameAs: [uri] } : row), { flag: "wx" });
  }
  for (const candidate of [recordsDir, dir, previousDir]) {
    const combined = spawnSync(process.execPath, [
      path.resolve(of, "scripts/check-adopter-fingerprint.mjs"), "--records", candidate,
      "--profile", profilePath, "--expected", expectedPath
    ], { cwd: root, encoding: "utf8", env: { ...process.env, CI: "true", SOURCE_ADMISSION_BASE: predecessor } });
    assert.equal(combined.status, 1);
    assert.match(combined.stderr, candidate === previousDir
      ? /Swanson withdrawal cannot change data\/data\.json/
      : /Only the six reviewed Swanson withdrawals are allowed/);
  }
});
