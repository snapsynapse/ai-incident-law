import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cp, mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

import { datasetSnapshot } from "../scripts/lib/source-admission.mjs";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);

function runScript(fixture, script, env = {}) {
  const result = spawnSync(process.execPath, [path.join(fixture, "scripts", script)], {
    cwd: fixture,
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
}

async function copyBuildInputs(fixture) {
  for (const relative of ["scripts", "data", "ops/q3-retirements.json"]) {
    await cp(path.join(ROOT, relative), path.join(fixture, relative), { recursive: true });
  }
}

async function treeHashes(root, dir = root, output = {}) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await treeHashes(root, full, output);
    else if (entry.isFile()) {
      output[path.relative(root, full)] = createHash("sha256").update(await readFile(full)).digest("hex");
    }
  }
  return Object.fromEntries(Object.entries(output).sort(([a], [b]) => a.localeCompare(b)));
}

async function freezeSyntheticAdmissionBaseline(fixture) {
  const data = JSON.parse(await readFile(path.join(fixture, "data", "data.json"), "utf8"));
  const records = {};
  for (const [key, snapshot] of Object.entries(datasetSnapshot(data))) {
    records[key] = {
      sha256: snapshot.sha256,
      units: Object.fromEntries(Object.entries(snapshot.units).map(([unit, value]) => [unit, value.sha256]))
    };
  }
  const legacy = JSON.stringify({
    version: 1,
    status: "legacy-unreviewed",
    base_commit: "8d8c7913d2015c05ea133f0846c3472807b68005",
    record_count: Object.keys(records).length,
    records
  }, null, 2) + "\n";
  await writeFile(path.join(fixture, "data", "admission", "legacy.json"), legacy);
  await writeFile(path.join(fixture, "data", "admission", "receipts.json"), "{\n  \"version\": 1,\n  \"records\": {}\n}\n");
  const modulePath = path.join(fixture, "scripts", "lib", "source-admission.mjs");
  const moduleText = await readFile(modulePath, "utf8");
  const baselineHash = createHash("sha256").update(legacy).digest("hex");
  await writeFile(modulePath, moduleText.replace(
    /export const LEGACY_SHA256 = "[a-f0-9]{64}";/,
    `export const LEGACY_SHA256 = "${baselineHash}";`
  ));
}

test("build:of removes stale companion artifacts", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-build-of-"));
  try {
    await copyBuildInputs(fixture);

    const staleDir = path.join(fixture, "determination");
    const staleFile = path.join(staleDir, "obsolete-test-determination.json");
    const staleFlatDir = path.join(fixture, "api", "v1", "of", "records");
    const staleFlatFile = path.join(staleFlatDir, "stale.json");
    await mkdir(staleDir, { recursive: true });
    await mkdir(staleFlatDir, { recursive: true });
    await writeFile(staleFile, "{}\n", "utf8");
    await writeFile(staleFlatFile, "{}\n", "utf8");

    runScript(fixture, "build-obligation-first.mjs");

    await assert.rejects(readFile(staleFile, "utf8"), { code: "ENOENT" });
    await assert.rejects(readFile(staleFlatFile, "utf8"), { code: "ENOENT" });

    // A changed plan must fail before any part of the previous graph is removed.
    const api = path.join(fixture, "api");
    const prior = await treeHashes(api);
    const planFile = path.join(fixture, "ops/q3-retirements.json");
    const plan = JSON.parse(await readFile(planFile, "utf8"));
    plan.retire[0].reason = "Unreviewed withdrawal";
    await writeFile(planFile, JSON.stringify(plan));
    const result = spawnSync(process.execPath, [path.join(fixture, "scripts/build-obligation-first.mjs")],
      { cwd: fixture, encoding: "utf8" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Unreviewed Swanson retirement plan/);
    assert.deepEqual(await treeHashes(api), prior);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("complete generated export is byte-deterministic across UTC and America/Denver", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-deterministic-build-"));
  try {
    await copyBuildInputs(fixture);
    runScript(fixture, "build-data.mjs", { TZ: "UTC" });
    runScript(fixture, "build-obligation-first.mjs", { TZ: "UTC" });
    const first = await treeHashes(fixture);

    runScript(fixture, "build-data.mjs", { TZ: "America/Denver" });
    runScript(fixture, "build-obligation-first.mjs", { TZ: "America/Denver" });
    const second = await treeHashes(fixture);
    assert.deepEqual(second, first);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test("filed matters remain unresolved and preserve retired Determination IRIs", async () => {
  const source = JSON.parse(await readFile(path.join(ROOT, "data", "data.json"), "utf8"));
  const determinations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "determinations.json"), "utf8")).determinations;
  const tombstones = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "tombstones.json"), "utf8")).tombstones;
  const filedIds = source.datasets.included.records.filter(record => record.filing_status === "filed").map(record => record.error_id);
  assert.deepEqual(filedIds.sort(), ["AIEL-2026-019", "AIEL-2026-020"]);
  for (const id of filedIds) {
    assert.equal(determinations.some(record => record.ai_incident_law_record_id === id), false);
    const iri = `https://aiincidentlaw.org/determination/${id.toLowerCase()}-determination.json`;
    assert.ok(tombstones.some(record => record["@id"] === iri && record.former_type === "of:Determination"));
  }
});

test("procedural graph uses distinct Authorities for formerly composite matters", async () => {
  const authorities = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "authorities.json"), "utf8")).authorities;
  const proceedings = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "proceedings.json"), "utf8")).proceedings;
  const determinations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "determinations.json"), "utf8")).determinations;
  const tombstones = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "tombstones.json"), "utf8")).tombstones;

  assert.equal(authorities.some(record => record.organization.name.includes(";")), false);
  assert.equal(tombstones.filter(record => record.former_type === "of:Authority").length, 7);

  const michiganStages = proceedings.filter(record => record.ai_incident_law_record_id === "AIEL-2022-011");
  assert.deepEqual(michiganStages.map(record => record.procedural_stage).sort(), ["appeal", "trial"]);
  assert.deepEqual(michiganStages.flatMap(record => record.heardBy).sort(), [
    "https://aiincidentlaw.org/authority/michigan-court-of-claims.json",
    "https://aiincidentlaw.org/authority/michigan-supreme-court.json",
  ]);

  const bauserman = determinations.find(r => r.id === "aiel-2022-011-determination");
  const trial = michiganStages.find(r => r.procedural_stage === "trial");
  const appeal = michiganStages.find(r => r.procedural_stage === "appeal");
  assert.equal(trial.filed_date, "2015-09-09");
  assert.deepEqual(trial.hasDetermination, []);
  assert.equal(appeal.filed_date, undefined);
  assert.deepEqual(appeal.hasDetermination, [bauserman["@id"]]);
  assert.deepEqual(bauserman.issuedBy, ["https://aiincidentlaw.org/authority/michigan-supreme-court.json"]);
  assert.equal(bauserman.issued_date, "2022-07-26");
  assert.equal(bauserman.disposition, "partial");
  assert.equal(new URL(bauserman.source).hostname, "courts.michigan.gov");
  assert.match(bauserman.remedy.notes, /remanded.*no award of damages/);
  assert.doesNotMatch(JSON.stringify([bauserman.summary, bauserman.remedy]), /settle|20 million/i);

  const neusom = determinations.find(record => record.id === "aiel-2024-008-determination");
  assert.deepEqual(neusom.issuedBy, ["https://aiincidentlaw.org/authority/u-s-district-court-middle-district-of-florida.json"]);
  assert.equal(neusom.issued_date, "2024-03-08");
});

test("Mata source projection separates federal removal from sanctions issuance", async () => {
  const source = JSON.parse(await readFile(path.join(ROOT, "data", "data.json"), "utf8"));
  const proceedings = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "proceedings.json"), "utf8")).proceedings;
  const allegations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "allegations.json"), "utf8")).allegations;
  const determinations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "determinations.json"), "utf8")).determinations;
  const matter = source.datasets.included.records.find(record => record.error_id === "AIEL-2023-002");
  const proceeding = proceedings.find(record => record.id === "aiel-2023-002-proceeding");
  const allegation = allegations.find(record => record.id === "aiel-2023-002-allegation");
  const determination = determinations.find(record => record.id === "aiel-2023-002-determination");

  assert.equal(matter.public_matter_type, "sanctions order");
  assert.equal(matter.filing_date, "2023-06-22");
  assert.match(matter.notes_on_resolution, /^The June 22, 2023 Opinion and Order on Sanctions/);
  assert.match(matter.notes_on_resolution, /indexed filing_date is the sanctions opinion and order filing date/);
  assert.equal(matter.public_record_link, "https://storage.courtlistener.com/recap/gov.uscourts.nysd.575368/gov.uscourts.nysd.575368.54.0_8.pdf");
  assert.equal(matter.public_matter_name, "Mata v. Avianca, Inc., No. 22-cv-1461");
  assert.equal(matter.last_verified_date, "2026-09-01");

  assert.equal(proceeding.filed_date, "2022-02-22");
  assert.equal(proceeding.filing_date_source, "2022-02-22");
  assert.equal(proceeding.procedural_stage, "federal-civil-action-after-removal");
  assert.equal(proceeding.projection_basis, "curated-legal-graph");
  assert.equal(proceeding.admission_status, "source-consistency-reviewed-changes");
  assert.equal(proceeding.matter_type, "federal civil action with ancillary sanctions proceeding");
  assert.equal(Object.hasOwn(proceeding, "parties"), false);
  assert.deepEqual(proceeding.hasDetermination, ["https://aiincidentlaw.org/determination/aiel-2023-002-determination.json"]);
  assert.equal(proceeding.source, matter.public_record_link);
  assert.equal(proceeding.source_locator, matter.public_matter_name);
  assert.equal(proceeding.verified, "2026-09-01");

  assert.equal(Object.hasOwn(allegation, "text"), false);
  assert.equal(allegation.summary, matter.allegation_summary);
  assert.equal(allegation.projection_basis, "native-record-projection");
  assert.equal(allegation.admission_status, "source-consistency-reviewed-changes");
  assert.equal(allegation.source, matter.public_record_link);
  assert.deepEqual(allegation.related_to_party, ["https://aiincidentlaw.org/party/aiel-2023-002-deployer.json"]);
  assert.deepEqual(determination.decides, ["https://aiincidentlaw.org/allegation/aiel-2023-002-allegation.json"]);
  assert.equal(determination.issued_date, "2023-06-22");
  assert.equal(determination.projection_basis, "curated-legal-graph");
  assert.equal(determination.admission_status, "source-consistency-reviewed-changes");
  assert.match(determination.remedy.notes, /Schwartz, LoDuca and Levidow, Levidow & Oberman P\.C\./);
  assert.equal(determination.source, matter.public_record_link);
  assert.equal(determination.source_locator, matter.public_matter_name);
  assert.equal(determination.verified, "2026-09-01");
});

test("Moffatt keeps the decision date off the proceeding and exposes reviewed-change limits", async () => {
  const authorities = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "authorities.json"), "utf8")).authorities;
  const proceedings = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "proceedings.json"), "utf8")).proceedings;
  const determinations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "determinations.json"), "utf8")).determinations;
  const authority = authorities.find(record => record.id === "british-columbia-civil-resolution-tribunal");
  const proceeding = proceedings.find(record => record.id === "aiel-2024-001-proceeding");
  const determination = determinations.find(record => record.id === "aiel-2024-001-determination");

  assert.equal(authority.projection_basis, "legacy-jurisdiction-inference");
  assert.equal(Object.hasOwn(authority, "sameAs"), false);
  assert.equal(proceeding.filed_date, undefined);
  assert.equal(proceeding.filing_date_source, undefined);
  assert.deepEqual(proceeding.describesSameEntityAs, ["https://canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html"]);
  assert.equal(proceeding.projection_basis, "curated-legal-graph");
  assert.equal(proceeding.admission_status, "source-consistency-reviewed-changes");
  assert.equal(determination.issued_date, "2024-02-14");
  assert.equal(determination.anchors, undefined);
  assert.deepEqual(determination.describesSameEntityAs, ["https://canlii.org/en/bc/bccrt/doc/2024/2024bccrt149/2024bccrt149.html"]);
  assert.equal(determination.projection_basis, "curated-legal-graph");
  assert.equal(determination.admission_status, "source-consistency-reviewed-changes");
  assert.ok(determination.source_review_unresolved.some(value => /AI-attribution rule/.test(value)));
  assert.ok(determination.source_review_unresolved.some(value => /filing date/.test(value)));
  assert.equal(determination.source, "https://decisions.civilresolutionbc.ca/crt/crtd/en/525448/1/document.do");
});

test("source follow-up preserves source roles and projects the promoted Mitchell record", async () => {
  const source = JSON.parse(await readFile(path.join(ROOT, "data", "data.json"), "utf8"));
  const authorities = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "authorities.json"), "utf8")).authorities;
  const proceedings = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "proceedings.json"), "utf8")).proceedings;
  const determinations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "determinations.json"), "utf8")).determinations;
  const allegations = JSON.parse(await readFile(path.join(ROOT, "api", "v1", "of", "allegations.json"), "utf8")).allegations;
  const included = source.datasets.included.records;
  const parks = included.find(record => record.error_id === "AIEL-2024-015");
  const murphy = included.find(record => record.error_id === "AIEL-2024-017");
  const cnn = included.find(record => record.error_id === "AIEL-2026-020");
  const mitchell = included.find(record => record.error_id === "AIEL-2026-069");
  const cnnAllegation = allegations.find(record => record.id === "aiel-2026-020-allegation");

  assert.equal(parks.source_quality, "primary record");
  assert.equal(parks.public_record_link, "https://storage.courtlistener.com/recap/gov.uscourts.njd.462874/gov.uscourts.njd.462874.125.0.pdf");
  assert.equal(parks.filing_status, "settled");
  assert.equal(murphy.source_quality, "primary record");
  assert.equal(murphy.public_record_link, "https://govinfo.gov/content/pkg/USCOURTS-txsd-4_24-cv-00801/pdf/USCOURTS-txsd-4_24-cv-00801-1.pdf");
  assert.equal(murphy.filing_status, "pending");
  assert.equal(cnn.public_record_link, "https://storage.courtlistener.com/recap/gov.uscourts.nysd.664916/gov.uscourts.nysd.664916.1.0_1.pdf");
  assert.equal(cnnAllegation.source, cnn.public_record_link);
  // Promoted from AIEL-CAND-031 on the steward decision of 2026-09-22. The candidate's own
  // record is gone; its accepted receipt survives because this record's receipt supersedes it.
  assert.equal(source.datasets.review.records.some(record => record.candidate_id === "AIEL-CAND-031"), false);
  assert.equal(mitchell.last_checked_date, "2026-09-09");
  assert.equal(mitchell.last_verified_date, undefined, "an agent receipt cannot renew Verified");
  assert.equal(mitchell.public_record_link, "https://foiadocuments.uspto.gov/oed/Mitchell-Order-D2026-16-Redacted.pdf");
  assert.equal(mitchell.source_quality, "primary record");
  assert.equal(mitchell.filing_status, "reprimanded");
  assert.equal(authorities.some(record => record.id === "u-s-patent-and-trademark-office"), true);
  const mitchellProceeding = proceedings.find(record => record.id === "aiel-2026-069-proceeding");
  const mitchellDetermination = determinations.find(record => record.id === "aiel-2026-069-determination");
  assert.equal(mitchellProceeding.projection_basis, "curated-legal-graph");
  assert.equal(mitchellProceeding.filed_date, undefined, "the order establishes no proceeding filing date");
  assert.equal(mitchellDetermination.issued_date, "2026-07-27");
});

test("partial filing dates remain source strings without fabricated day precision", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-date-precision-"));
  try {
    await copyBuildInputs(fixture);
    const file = path.join(fixture, "data/data.json");
    const source = JSON.parse(await readFile(file, "utf8"));
    const target = source.datasets.included.records.find(record => !record.legal_graph);
    for (const date of [undefined, "2025", "2025-04", "2025-04-17"]) {
      target.filing_date = date;
      await writeFile(file, JSON.stringify(source));
      await freezeSyntheticAdmissionBaseline(fixture);
      runScript(fixture, "build-obligation-first.mjs");
      const projected = JSON.parse(await readFile(path.join(fixture, "api/v1/of/proceedings.json"), "utf8")).proceedings.find(record => record.ai_incident_law_record_id === target.error_id);
      assert.equal(projected.filing_date_source, date);
      assert.equal(projected.filed_date, date?.length === 10 ? date : undefined);
      assert.equal(projected["@context"][1].filing_date_source, "ail:filingDateSource");
    }
  } finally { await rm(fixture, { recursive: true, force: true }); }
});

test("curated dates retain precedence and partial provenance and issuance dates stay absent", async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-curated-date-precision-"));
  try {
    await copyBuildInputs(fixture);
    const file = path.join(fixture, "data/data.json");
    const source = JSON.parse(await readFile(file, "utf8"));
    const target = source.datasets.included.records.find(record =>
      record.legal_graph?.proceedings?.length && record.legal_graph?.determinations?.length);
    assert.ok(target, "fixture needs a curated proceeding and determination");
    const proceedingSource = target.legal_graph.proceedings[0];
    const determinationSource = target.legal_graph.determinations[0];
    target.filing_date = "2024-02-19";
    for (const date of [undefined, null, "2025", "2025-04", "2025-04-17"]) {
      proceedingSource.filed_date = date;
      determinationSource.issued_date = date;
      target.last_verified_date = date;
      await writeFile(file, JSON.stringify(source));
      await freezeSyntheticAdmissionBaseline(fixture);
      runScript(fixture, "build-obligation-first.mjs");
      const proceedings = JSON.parse(await readFile(path.join(fixture, "api/v1/of/proceedings.json"), "utf8")).proceedings;
      const determinations = JSON.parse(await readFile(path.join(fixture, "api/v1/of/determinations.json"), "utf8")).determinations;
      const proceeding = proceedings.find(record => record.id === proceedingSource.id);
      const determination = determinations.find(record => record.id === determinationSource.id);
      const exactDate = date?.length === 10 ? date : undefined;
      assert.equal(proceeding.filing_date_source, date === undefined ? target.filing_date : date ?? undefined);
      assert.equal(proceeding.filed_date, date === undefined ? target.filing_date : exactDate);
      assert.equal(determination.issued_date, exactDate);
      assert.equal(proceeding.verified, exactDate);
      assert.equal(determination.verified, exactDate);
      for (const [kind, projected] of [["proceeding", proceeding], ["determination", determination]]) {
        for (const relative of [`${kind}/${projected.id}.json`, `api/v1/of/records/${projected.id}.json`]) {
          assert.deepEqual(JSON.parse(await readFile(path.join(fixture, relative), "utf8")), projected);
        }
      }
    }
  } finally { await rm(fixture, { recursive: true, force: true }); }
});

test("reviewed citation claims preserve the speaker, ruling scope and existing links", async () => {
  const data = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8"));
  const expected = {
    "AIEL-2024-003": ["2023-09-09", "2024-01-30", /Second Circuit/, /Bourguignon/],
    "AIEL-2026-042": ["2025-07-31", "2026-05-20", /Magistrate judge/i, /Berg/],
    "AIEL-2026-072": ["2026-02-03", "2026-09-09", /District of Utah/, /BYU/],
    "AIEL-2026-073": ["2026-01-27", "2026-09-02", /Central District of Illinois/, /Reyes/]
  };
  const terms = {
    "AIEL-2024-003": [/investigation/, /21 days/, /Korean/, /certify delivery/],
    "AIEL-2026-042": [/both citations/, /\$2,000/, /30 days of service/],
    "AIEL-2026-072": [/Pehrson to pay \$2,000 and Clark \$1,000/, /proof of payment within 30 days/, /Pehrson alone.*six months/],
    "AIEL-2026-073": [/\$1,000/, /status report within 60 days/, /without specifying a separate deadline/]
  };
  for (const [key, [event, issued, speaker, subject]] of Object.entries(expected)) {
    const native = data.datasets.included.records.find(r => r.error_id === key);
    const read = async (kind, suffix = kind) => JSON.parse(await readFile(
      path.join(ROOT, kind, `${key.toLowerCase()}-${suffix}.json`), "utf8"));
    const [claim, ruling, proceeding, party] = await Promise.all([
      read("allegation"), read("determination"), read("proceeding"), read("party", "deployer")
    ]);
    assert.equal(native.error_date, event);
    assert.match(claim.asserted_by, speaker);
    assert.match(claim.summary, subject);
    assert.equal(claim.summary, native.allegation_summary);
    assert.equal(Object.hasOwn(claim, "text"), false);
    assert.notEqual(claim.summary, native.error_description);
    assert.equal(claim.mitigation_gap, undefined);
    assert.equal(claim.reliance_or_harm, undefined);
    assert.equal(ruling.notes, undefined);
    for (const term of terms[key]) assert.match(ruling.remedy.notes, term);
    assert.doesNotMatch(ruling.remedy.notes, /summary judgment|motion to vacate|injunctive relief/i);
    assert.equal(ruling.remedy.notes, native.remedy_summary);
    assert.notEqual(ruling.remedy.notes, native.notes_on_resolution);
    assert.equal(claim.allegation_source, native.allegation_source);
    assert.equal(claim.allegation_locator, native.allegation_locator);
    assert.notEqual(claim.allegation_source, claim.source);
    assert.equal(claim.verified, native.last_verified_date);
    assert.equal(claim.asserted_by_party, undefined);
    assert.deepEqual(claim.related_to_party, [party["@id"]]);
    assert.deepEqual(party.roles, ["counsel"]);
    assert.equal(party.party_kind, native.counsel_role === "joint counsel" ? "unknown" : "person");
    assert.deepEqual(proceeding.parties, [party["@id"]]);
    assert.deepEqual(proceeding.hasAllegation, [claim["@id"]]);
    assert.deepEqual(proceeding.hasDetermination, [ruling["@id"]]);
    assert.deepEqual(proceeding.heardBy, ruling.issuedBy);
    assert.equal(proceeding.filed_date, undefined);
    assert.equal(proceeding.filing_date_source, undefined);
    assert.deepEqual(ruling.decides, [claim["@id"]]);
    assert.equal(ruling.issued_date, issued);
    assert.equal(ruling.projection_basis, "curated-legal-graph");
    assert.equal(ruling.summary, native.determination_summary);
    assert.equal(ruling.disposition, "confirmed");
  }
});

test("BYU keeps individual acts distinct and Cole separates citation locations from errors", async () => {
  const cases = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8")).datasets.included.records;
  const byu = cases.find(row => row.error_id === "AIEL-2026-072");
  assert.equal(byu.counsel_role, "joint counsel");
  assert.match(byu.error_description, /Pehrson’s signature/);
  assert.match(byu.mitigation_gap, /Clark reported no review before filing/);
  assert.doesNotMatch(byu.deployer, /signing attorney/);
  assert.match(byu.reliance_or_harm, /Pehrson to pay \$2,000 and Clark \$1,000/);
  const cole = cases.find(row => row.error_id === "AIEL-2026-073");
  assert.match(cole.error_description, /five paragraph locations.*four citation errors/);
  assert.match(cole.determination_summary, /Reyes violated Rule 11/);
  assert.doesNotMatch(cole.determination_summary, /injunctive|declaratory/);
  for (const record of [byu, cole]) {
    const authority = record.legal_graph.proceedings[0].heard_by[0];
    for (const id of [authority, ...["allegation", "determination", "proceeding", "deployer"]
      .map(kind => record.error_id.toLowerCase() + "-" + kind)]) {
      const copy = JSON.parse(await readFile(path.join(ROOT, "api/v1/of/records", id + ".json"), "utf8"));
      assert.doesNotMatch(copy.source_review_unresolved.join(" "), /no incident date/i);
    }
  }
});

test("approved claims keep attributed allegations separate from decisions and remedies", async () => {
  const expected = [
    ["2025-004", "Walmart Inc. and Jetson Electric Bikes, LLC, through counsel",
      /suggested that AI might/, "2025-02-24", /Ayala.*3,000.*Morgan.*1,000.*Goody.*1,000.*14 days.*only Ayala/],
    ["2024-008", "Nabil Joseph, opposing counsel for MVP Realty Associates LLC",
      /nonexistent cases or misrepresented/, "2024-03-08", /immediately until reinstatement.*30 days.*petitioning/],
    ["2026-032", "Joan Pablo Torres Campos", /second motion.*Twigg and Teegarden/,
      "2026-03-05", /5,000.*30 days after the remittitur issues.*clerk.*Bonar must also report/],
    ["2026-035", "State of Ohio", /May 19, 2025.*prosecutor/, "2026-03-20",
      /full credit.*presiding or administrative judge.*150 days.*four written apologies.*seven days of sending/],
    ["2026-047", "Overstock.com, Inc.", /Doc\. 194/, "2026-02-02",
      /Doell from further sanctions.*5,000.*3,000 each.*1,000.*14 days.*February 28, 2026/],
    ["2024-001", "Jake Moffatt", /90 days of ticket issuance/, "2024-02-14", /812\.02/],
    ["2025-006", "U.S. Army Corps of Engineers", /appeared to rely on AI/, "2025-10-23", /denied Huffman leave/],
    ["2026-027", "Bruce Stewart", /opening brief/, "2026-04-24", /double.*costs.*Rule 25A.*State Bar/],
    ["2026-030", "Juli Gumina and STG Divorce Law", /initial appellate brief/, "2026-04-09", /375\(b\).*366.*3,178/],
    ["2026-052", "Pete Bansen and Mary Ann Bansen", /PLCM Group/, "2026-07-10", /30 days after.*filed.*15 days of issuance/],
    ["2026-070", "Counsel for Thomas Murphy and counsel for Charlotte Mountain",
      /January 9, 2026.*December 26, 2025/, "2026-09-14",
      /\$500.*30 days.*14 days.*December 31, 2026.*two New York CLE credits.*research or drafting/]
  ];
  for (const [id, speaker, subject, issued, remedy] of expected) {
    const read = async kind => JSON.parse(await readFile(
      path.join(ROOT, kind, "aiel-" + id + "-" + kind + ".json"), "utf8"));
    const [claim, ruling, proceeding] = await Promise.all(
      ["allegation", "determination", "proceeding"].map(read));
    assert.equal(claim.asserted_by, speaker);
    assert.match(claim.summary, subject);
    assert.equal(Object.hasOwn(claim, "text"), false);
    assert.ok(claim.allegation_source && claim.allegation_locator);
    assert.equal(claim.reliance_or_harm, undefined);
    assert.equal(claim.mitigation_gap, undefined);
    assert.deepEqual(proceeding.hasAllegation, [claim["@id"]]);
    assert.deepEqual(proceeding.hasDetermination, [ruling["@id"]]);
    assert.equal(proceeding.filed_date, undefined);
    assert.deepEqual(ruling.decides, [claim["@id"]]);
    assert.equal(ruling.issued_date, issued);
    assert.equal(ruling.projection_basis, "curated-legal-graph");
    assert.ok(ruling.summary && ruling.summary !== claim.summary);
    assert.match(ruling.remedy.notes, remedy);
  }
});

test("bounded wording corrections preserve the distinction between corrected descriptions and curated claims", async () => {
  const data = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8"));
  for (const id of ["034", "040", "049", "071"]) {
    const row = data.datasets.included.records.find(r => r.error_id === "AIEL-2026-" + id);
    const claim = JSON.parse(await readFile(path.join(ROOT, "allegation", "aiel-2026-" + id + "-allegation.json"), "utf8"));
    assert.equal(Object.hasOwn(claim, "text"), false);
    assert.notEqual(claim.summary, row.error_description);
    assert.equal(claim.summary, row.allegation_summary);
    assert.equal(claim.allegation_source, row.public_record_link);
    assert.equal(row.legal_graph.proceedings[0].filed_date, null);
    assert.equal(row.legal_graph.determinations[0].issued_date, row.filing_date);
    assert.equal(row.legal_graph.determinations[0].disposition, "confirmed");
    assert.match(claim.summary, { "034": /nine citations/, "040": /Capital Solutions/, "049": /apparently fabricated/, "071": /nonexistent cases/ }[id]);
    assert.doesNotMatch(claim.summary, /\$|discharged|ordered .* to pay|referred the matter/);
    if (id === "034") {
      assert.match(row.error_description, /^According to the court, Jalen R\. Harris said/);
      assert.doesNotMatch(row.error_description, /resorting to ChatGPT/);
    } else if (id === "040") {
      assert.equal(row.confidence_score, "medium");
      assert.match(row.tags, /attribution-not-determined/);
      assert.doesNotMatch(row.tags, /bar-referral|admitted-ai/);
      assert.match(row.notes_on_resolution, /Virginia Bar and declined to do so/);
      assert.match(row.notes_on_resolution, /\$5,000 sanction jointly and severally/);
      assert.match(row.notes_on_resolution, /regardless of whether it was initially AI-generated or not/);
    } else if (id === "049") {
      assert.equal(row.error_type, "fabricated quotations and misrepresented holdings");
      for (const field of [row.error_description, row.reliance_or_harm, row.notes_on_resolution]) {
        assert.doesNotMatch(field, /exonerat/i);
        assert.match(field, /Keiter signed the reply brief/);
        assert.match(field, /\$900 sanction on David Azar alone/);
      }
    } else {
      assert.match(row.error_description, /Judge Glickman said it was unknown whether Hall also used the tool to draft the brief\.$/);
    }
  }
});

test("Batch 3 proceedings use the reviewed court, counsel and ruling rather than filing status", async () => {
  for (const [id, kind] of [
    ["2025-004", "unknown"], ["2024-008", "person"], ["2026-032", "person"],
    ["2026-035", "person"], ["2026-047", "unknown"]
  ]) {
    const read = async (type, suffix = type) => JSON.parse(await readFile(
      path.join(ROOT, type, "aiel-" + id + "-" + suffix + ".json"), "utf8"));
    const party = await read("party", "deployer");
    const proceeding = await read("proceeding");
    const ruling = await read("determination");
    assert.deepEqual(party.roles, ["counsel"]);
    assert.equal(party.party_kind, kind);
    assert.deepEqual(proceeding.parties, [party["@id"]]);
    assert.equal(proceeding.projection_basis, "curated-legal-graph");
    assert.deepEqual(proceeding.heardBy, ruling.issuedBy);
    assert.equal(ruling.disposition, "confirmed");
    if (id === "2026-047") {
      assert.match(party.name, /Christopher M\. Joe/);
      assert.match(party.name, /Michael W\. Doell/);
      assert.doesNotMatch(party.name, /Eric W\. Joe/);
    }
  }
});

test("civil claims preserve their speakers, source roles and scope of relief", async () => {
  const data = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8"));
  for (const [id, speaker, filed, issued, disposition] of [
    ["2024-010", /Mary Louis and Monica Douglas/, "2022-05-25", "2024-11-20", "settled"],
    ["2024-014", /Robert Williams, through counsel/, "2021-04-13", "2024-06-28", "settled"],
    ["2024-015", /amici supporting Parks/, undefined, "2024-07-09", "settled"],
    ["2025-016", /Porcha Woodruff/, undefined, "2025-08-05", "rejected"],
    ["2026-020", /Cable News Network/, "2026-05-28"]
  ]) {
    const native = data.datasets.included.records.find(r => r.error_id === "AIEL-" + id);
    const read = async kind => JSON.parse(await readFile(
      path.join(ROOT, kind, "aiel-" + id + "-" + kind + ".json"), "utf8"));
    const [claim, proceeding, outcome] = await Promise.all(
      ["allegation", "proceeding", "determination"].map(read));
    assert.match(claim.asserted_by, speaker);
    assert.equal(claim.summary, native.allegation_summary);
    assert.equal(Object.hasOwn(claim, "text"), false);
    assert.equal(claim.allegation_source, native.allegation_source);
    assert.equal(claim.reliance_or_harm, undefined);
    assert.equal(proceeding.filed_date, filed);
    assert.equal(proceeding.filing_date_source, filed);
    assert.deepEqual(proceeding.hasAllegation, [claim["@id"]]);
    if (id === "2026-020") {
      assert.match(claim.summary, /information and belief.*17,000 CNN works/);
      assert.doesNotMatch(claim.summary, /registrations|oral argument/);
      assert.deepEqual(proceeding.hasDetermination, []);
      assert.equal(outcome["@type"], "of:Tombstone");
      assert.equal(outcome.deprecated, true);
      continue;
    }
    assert.equal(outcome.issued_date, issued);
    assert.equal(outcome.disposition, disposition);
    assert.equal(outcome.projection_basis, "curated-legal-graph");
    assert.deepEqual(outcome.issuedBy, proceeding.heardBy);
    assert.deepEqual(proceeding.hasDetermination, [outcome["@id"]]);
    assert.deepEqual(outcome.decides, [claim["@id"]]);
    assert.equal(outcome.remedy.notes, native.remedy_summary);
    if (native.determination_source) {
      assert.notEqual(outcome.source, claim.source);
      assert.equal(outcome.source, native.determination_source);
      assert.equal(outcome.source_locator, native.determination_locator);
      assert.equal(outcome.evidence_type, "primary record");
    }
    if (id === "2024-010") {
      assert.match(outcome.source_locator, /ECF 135/);
      assert.match(outcome.summary, /settlement only.*against SafeRent with prejudice/);
      assert.doesNotMatch(claim.summary, /testing/i);
    } else if (id === "2024-014") {
      assert.match(outcome.source_locator, /ECF 73/);
      assert.match(outcome.remedy.notes, /four years/);
      assert.doesNotMatch(outcome.remedy.notes, /300,000/);
    } else if (id === "2024-015") {
      assert.equal(native.error_date, "2019");
      assert.match(outcome.source, /\.125\.0\.pdf$/);
      assert.match(outcome.summary, /administratively terminated.*excluded a Rule 41 dismissal/);
      assert.match(outcome.remedy.source, /\.126\.0\.pdf$/);
      assert.match(outcome.remedy.source_locator, /ECF 126/);
      assert.match(outcome.remedy.notes, /Township of Woodbridge.*300,000.*30 days/);
    } else {
      assert.match(outcome.summary, /no indication that Oliver knew/);
      assert.match(outcome.remedy.notes, /Oliver.*summary judgment/);
      assert.doesNotMatch(outcome.remedy.notes, /Detroit|appeal/);
    }
  }
});

test("citation objections retain their own scope, dates and stage-specific relief", async () => {
  const data = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8"));
  const cases = [
    ["022", "2025-06-26", "2026-05-26", /Meade Motorcars/, /June 26, 2025.*Davis v\. Davis/,
      /denial of relief.*trial court.*\$100.*appeal costs/],
    ["058", "2025-05-05", "2025-10-06", /Counsel for Thomas Dexter Jakes/, /Youngblood.*motion to dismiss/,
      /5,000.*at least \$500.*November 15, 2025.*revoked.*withdrawal.*attach/],
    ["060", undefined, "2026-07-28", /^Respondents$/, /Illinois Human Rights Act.*Illinois Administrative Code/,
      /15,000.*30 days.*1,500.*ten defects.*Disciplinary Commission/],
    ["063", "2025", "2026-07-31", /amici curiae represented by/, /briefs appeared to contain/,
      /six additional hours.*three on generative AI.*each donate.*six months.*both dockets/],
    ["067", undefined, "2026-08-21", /U.S. Bank National Association, as trustee/, /Gonzalez.*Maciejewski/,
      /14 days.*500 for the late response.*1,000 for AI misuse.*amended initial brief only/]
  ];
  for (const [id, event, issued, speaker, subject, relief] of cases) {
    const native = data.datasets.included.records.find(r => r.error_id === "AIEL-2026-" + id);
    const read = async kind => JSON.parse(await readFile(
      path.join(ROOT, kind, "aiel-2026-" + id + "-" + kind + ".json"), "utf8"));
    const [claim, proceeding, ruling] = await Promise.all(
      ["allegation", "proceeding", "determination"].map(read));
    assert.equal(native.error_date, event);
    assert.match(claim.asserted_by, speaker);
    assert.match(claim.summary, subject);
    assert.equal(claim.summary, native.allegation_summary);
    assert.equal(Object.hasOwn(claim, "text"), false);
    assert.doesNotMatch(claim.summary, /ChatGPT|DeepSeek|\$|Rule 375|Rule 9\.410/);
    assert.equal(claim.reliance_or_harm, undefined);
    assert.equal(proceeding.filed_date, id === "060" ? "2025-07-29" : undefined);
    assert.deepEqual(proceeding.hasAllegation, [claim["@id"]]);
    assert.deepEqual(proceeding.hasDetermination, [ruling["@id"]]);
    assert.deepEqual(ruling.issuedBy, proceeding.heardBy);
    assert.deepEqual(ruling.decides, [claim["@id"]]);
    assert.equal(ruling.projection_basis, "curated-legal-graph");
    assert.equal(ruling.issued_date, issued);
    assert.equal(ruling.summary, native.determination_summary);
    assert.equal(ruling.remedy.notes, native.remedy_summary);
    assert.match(ruling.remedy.notes, relief);
    if (id === "022") {
      assert.match(ruling.summary, /Davis.*July 10.*denying relief/);
      assert.doesNotMatch(ruling.remedy.notes, /November|reconsideration/);
    } else if (id === "063") {
      assert.match(ruling.summary, /Rule 1\.1.*negligence/);
      assert.doesNotMatch(claim.deployer, /GLG Law/);
      assert.match(ruling.remedy.notes, /not a further disciplinary referral/);
    }
  }
});

test("reviewed proceedings preserve the scope of each objection and its relief", async () => {
  const data = JSON.parse(await readFile(path.join(ROOT, "data/data.json"), "utf8"));
  // Match the source-supported conduct and the distinct terms of the order.
  const cases = [
    ["2026-024", /Cervantes/, /Webb.*supervis/, /1,001.*May 22.*supervision.*10 business days/],
    ["2026-025", /Shubert/, /bad faith/, /2,500.*May 28.*May 12.*emailed/],
    ["2026-033", /restraining order/, /Rule 11/, /personally.*1,000.*April 3.*5 p.m./],
    ["2026-041", /July 8/, /bad faith/, /1,710.*1,000.*30 days/],
    ["2026-046", /one false citation/, /Anderson and Goldin/, /4,000.*Neighborhood Entrepreneur.*Goldin received no fine/],
    ["2023-002", /Avianca.*March 15/, /Schwartz.*LoDuca/, /14 days.*5,000.*jointly and severally.*each judge/],
    ["2026-005", /Hersh.*16 fabricated/, /Hersh.*lack of candor/, /Hersh.*2,500.*30 days/],
    ["2025-007", /Dal Bon.*corrected motion/, /Rule 11/, /struck both motions.*250/],
    ["2026-028", /Rajan.*invented/, /again violated Rule 11/, /226.*30 days of docketing.*5,000.*six months/],
    ["2026-037", /July 15, 2025/, /declined to strike/, /55,597.*twelve months.*two business days/],
    ["2026-026", /June 27.*Lindsay/, /bad faith/, /May 14.*2,500.*Rule 72.*seven days/],
    ["2026-038", /Fite.*Watkins/, /improper generative AI/, /alone.*11,453.*35,603.*jointly and severally/],
    ["2026-051", /Byman.*three/, /9011/, /six hours.*August 31/],
    ["2026-055", /both Withers and the City/, /oversight/, /2,500.*3,500.*1,000.*60 days/],
    ["2026-059", /Watson.*Norris/, /supervisory/, /two years.*30 days.*audit/],
    ["2026-050", /Roots.*inaccuracies/, /Rule 11/, /1,500.*clerk.*Rhode Island/],
    ["2026-053", /Defendants.*opening brief/, /nonexistent cases/, /would refer.*separate order/],
    ["2026-056", /Cartagena challenged/, /Blackburn.*nonexistent/, /admonished.*declined.*fees/],
    ["2026-061", /April 21.*May 20/, /Miller.*Rule 11/, /3,500.*August 14.*Westlaw or Lexis/],
    ["2026-062", /December 2.*Daubert/, /Stewart.*Rule 11/, /personally.*21 days.*July 28.*subsequent briefing/],
    ["2026-029", /chart.*13 fabricated/, /fictitious authorities/, /5,000.*within two weeks/],
    ["2026-043", /Salah and Chalisa/, /admonished Chalisa/, /Both lawyers.*seven days.*one year/],
    ["2026-044", /Deutsche Bank.*six/, /in part/, /60 days.*7,500.*2,500.*Proof/],
    ["2026-066", /Kroger.*Johnson/, /lied about AI/, /8,000.*30 days.*seven days.*declined defense fees/],
    ["2026-068", /Tate.*two false quotations/, /fee response/, /public reprimand.*disclose/],
    ["2023-009", /EEOC.*55.*60/, /consent decree.*denial/, /365,000.*resuming.*interview/],
    ["2023-013", /FTC alleged.*alerts/, /Commission reopened.*modified/, /C-4308.*separate federal injunction/],
    ["2026-021", /Bar Association.*five.*two filings/, /reciprocal discipline/, /publicly reprimanded/],
    ["2026-036", /Defendants objected.*quotations/, /fees.*earlier sanctions/, /94,704.*80,498.*14,205.*30 days.*pro hac vice/],
    ["2026-048", /Frontier.*misattributions/, /Tenth Circuit.*sanctions/, /1,000.*30 days.*sworn.*Maryland/],
    ["2026-064", /Rice.*Rodriguez.*Mansky/, /did not determine whether AI/, /admonished.*no sanction/],
    ["2026-065", /dean.*M and A/, /rejected.*confidentiality/, /one €1,250.*four weeks.*final/],
  ];
  for (const [id, objection, finding, relief] of cases) {
    const native = data.datasets.included.records.find(r => r.error_id === "AIEL-" + id);
    const read = async kind => JSON.parse(await readFile(
      path.join(ROOT, kind, "aiel-" + id + "-" + kind + ".json"), "utf8"));
    const [claim, proceeding, ruling] = await Promise.all(
      ["allegation", "proceeding", "determination"].map(read));
    assert.match(claim.summary, objection, id);
    assert.equal(claim.summary, native.allegation_summary);
    assert.equal(claim.asserted_by, native.allegation_speaker);
    assert.equal(claim.reliance_or_harm, undefined);
    assert.equal(claim.allegation_source, native.allegation_source);
    assert.deepEqual(proceeding.hasAllegation, [claim["@id"]]);
    assert.deepEqual(proceeding.hasDetermination, [ruling["@id"]]);
    assert.deepEqual(proceeding.heardBy, ruling.issuedBy);
    assert.deepEqual(ruling.decides, [claim["@id"]]);
    assert.equal(ruling.projection_basis, "curated-legal-graph");
    assert.match(ruling.summary, finding, id);
    assert.match(ruling.remedy.notes, relief, id);
    assert.equal(ruling.remedy.notes, native.remedy_summary);
  }
});

test("Murphy remand and Mobley preliminary certification leave the claims unresolved", async () => {
  const load = async file => JSON.parse(await readFile(path.join(ROOT, file), "utf8"));
  const { proceedings } = await load("api/v1/of/proceedings.json");
  const { determinations } = await load("api/v1/of/determinations.json");
  const { records } = (await load("data/data.json")).datasets.included;
  for (const [id, count] of [["AIEL-2024-017", 2], ["AIEL-2025-018", 1]]) {
    const native = records.find(r => r.error_id === id);
    assert.equal(native.error_date, undefined);
    const stages = proceedings.filter(r => r.ai_incident_law_record_id === id);
    assert.equal(stages.length, count);
    for (const stage of stages) {
      assert.deepEqual(stage.hasDetermination, []);
      assert.deepEqual(stage.hasAllegation, ["https://aiincidentlaw.org/allegation/" + id.toLowerCase() + "-allegation.json"]);
    }
    assert.ok(!determinations.some(r => r.ai_incident_law_record_id === id));
  }
});

test("Ledgerwood preserves the Arkansas temporary order and leaves appellate filing undated", async () => {
  const read = async kind => JSON.parse(await readFile(
    path.join(ROOT, kind, "aiel-2017-012-" + kind + ".json"), "utf8"));
  const claim = await read("allegation");
  const appeal = await read("proceeding");
  const ruling = await read("determination");
  assert.match(claim.summary, /Seven beneficiaries.*rulemaking/);
  assert.equal(appeal.filed_date, undefined);
  assert.deepEqual(appeal.hasDetermination, [ruling["@id"]]);
  assert.deepEqual(ruling.decides, [claim["@id"]]);
  assert.deepEqual(ruling.issuedBy, ["https://aiincidentlaw.org/authority/arkansas-supreme-court.json"]);
  assert.equal(ruling.issued_date, "2017-11-09");
  assert.equal(ruling.disposition, "partial");
  assert.match(ruling.notes, /temporary restraining order.*without resolving the merits/);
});

test("Cartagena keeps the complaint and decision dates separate from the sanctions stage", async () => {
  const load = async file => JSON.parse(await readFile(path.join(ROOT, file), "utf8"));
  const native = (await load("data/data.json")).datasets.included.records.find(row => row.error_id === "AIEL-2026-056");
  assert.equal(native.filing_date, "2025-04-29");
  assert.equal(native.legal_graph.proceedings[0].filed_date, null);
  const stage = await load("proceeding/aiel-2026-056-proceeding.json");
  assert.equal(stage.procedural_stage, "sanctions");
  assert.equal(stage.filed_date, undefined);
  assert.equal(stage.filing_date_source, undefined);
  const ruling = await load("determination/aiel-2026-056-determination.json");
  assert.deepEqual(stage.hasDetermination, [ruling["@id"]]);
  assert.equal(ruling.issued_date, "2026-03-10");
});
