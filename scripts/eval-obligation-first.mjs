#!/usr/bin/env node

import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const sourceFile = path.join(root, "data", "data.json");
const apiDir = path.join(root, "api", "v1", "of");
const recordsDir = path.join(apiDir, "records");
const companionDirs = {
  authorities: "authority",
  parties: "party",
  proceedings: "proceeding",
  allegations: "allegation",
  determinations: "determination",
  tombstones: "tombstone"
};
const EVERYAILAW_ANCHOR_RE = /^https:\/\/everyailaw\.com\/(?:obligation|obligation-category)\/[a-z0-9-]+\.json$/;
const EVERYAILAW_LEGACY_CATEGORY_RE = /^https:\/\/everyailaw\.com\/obligation\/(?:ai-literacy|bias-prevention|conformity-assessment|data-governance|explainability|human-oversight|incident-reporting|record-keeping|risk-assessment|transparency)\.json$/;
const failures = [];

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

function stable(value) {
  return JSON.stringify(value, null, 2);
}

function fail(message) {
  failures.push(message);
}

const indexPath = path.join(apiDir, "index.json");
if (!existsSync(indexPath)) fail("missing api/v1/of/index.json");

const index = existsSync(indexPath) ? await readJson(indexPath) : { files: {}, counts: {} };
const recordsById = new Map();
const expectedFlatFiles = new Set();
const expectedCompanionFiles = new Map();
const byKind = {};

for (const dir of Object.values(companionDirs)) expectedCompanionFiles.set(dir, new Set());

function recordStem(record) {
  return String(record.error_id).toLowerCase();
}

function determinationDisposition(status) {
  const normalized = String(status || "").toLowerCase();
  if (normalized === "pending") return null;
  if (normalized.includes("settled")) return "settled";
  if (normalized.includes("dismissed")) return "dismissed";
  if (normalized.includes("sanctioned") || normalized.includes("ordered") || normalized.includes("resolved")) return "confirmed";
  return "partial";
}

function stringArray(value) {
  if (value === undefined || value === null || value === "") return [];
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  return String(value).split(";").map(item => item.trim()).filter(Boolean);
}

for (const [kind, fileName] of Object.entries(index.files || {})) {
  const aggregateFile = path.join(apiDir, fileName);
  if (!existsSync(aggregateFile)) {
    fail(`missing aggregate ${fileName}`);
    continue;
  }

  const aggregate = await readJson(aggregateFile);
  const records = aggregate[kind] || [];
  byKind[kind] = records;
  if (index.counts?.[kind] !== records.length) fail(`${kind} count mismatch`);

  for (const record of records) {
    if (!record.id) {
      fail(`${kind} record missing id: ${record["@id"] || "(missing @id)"}`);
      continue;
    }
    if (recordsById.has(record["@id"])) fail(`duplicate @id ${record["@id"]}`);
    recordsById.set(record["@id"], record);
    expectedFlatFiles.add(`${record.id}.json`);

    const flatFile = path.join(recordsDir, `${record.id}.json`);
    if (!existsSync(flatFile)) {
      fail(`missing flat record ${path.relative(root, flatFile)}`);
    } else if (stable(await readJson(flatFile)) !== stable(record)) {
      fail(`flat record differs from aggregate ${path.relative(root, flatFile)}`);
    }

    const companionUrl = new URL(record["@id"]);
    const [companionDir, companionName] = companionUrl.pathname.split("/").filter(Boolean);
    const companionFile = path.join(root, companionDir, companionName);
    if (!expectedCompanionFiles.has(companionDir)) expectedCompanionFiles.set(companionDir, new Set());
    expectedCompanionFiles.get(companionDir).add(companionName);
    if (!existsSync(companionFile)) {
      fail(`missing companion record ${path.relative(root, companionFile)}`);
    } else if (stable(await readJson(companionFile)) !== stable(record)) {
      fail(`companion record differs from aggregate ${path.relative(root, companionFile)}`);
    }
  }
}

if (existsSync(recordsDir)) {
  for (const fileName of await readdir(recordsDir)) {
    if (fileName.endsWith(".json") && !expectedFlatFiles.has(fileName)) {
      fail(`stale flat record ${path.relative(root, path.join(recordsDir, fileName))}`);
    }
  }
}

for (const [dir, expectedFiles] of expectedCompanionFiles) {
  const companionDir = path.join(root, dir);
  if (!existsSync(companionDir)) continue;
  for (const fileName of await readdir(companionDir)) {
    if (fileName.endsWith(".json") && !expectedFiles.has(fileName)) {
      fail(`stale companion record ${path.relative(root, path.join(companionDir, fileName))}`);
    }
  }
}

const source = await readJson(sourceFile);
const historical = source.datasets?.included?.records || [];
const retirement = await readJson(path.join(root, "ops/q3-retirements.json"));
const included = historical.filter(row => row.error_id !== retirement.record);
if (retirement.record !== "AIEL-2026-019" || historical.length - included.length !== 1 || retirement.retire.length !== 4) {
  fail("Expected one historical Swanson matter and four withdrawn projections");
}
for (const item of retirement.retire) {
  const iri = "https://aiincidentlaw.org/" + item.path;
  const notice = recordsById.get(iri);
  if (!byKind.tombstones?.includes(notice) || notice?.["@type"] !== "of:Tombstone" ||
      notice.deprecated !== true || notice.former_type !== item.former_type ||
      notice.ai_incident_law_record_id !== retirement.record || notice.admission_status !== "legacy-unreviewed") {
    fail("Missing or invalid Swanson retirement: " + iri);
  }
}
for (const [kind, rows] of Object.entries(byKind)) {
  if (kind === "tombstones") continue;
  for (const row of rows) {
    if (row.ai_incident_law_record_id === retirement.record ||
        retirement.retire.some(item => JSON.stringify(row).includes("https://aiincidentlaw.org/" + item.path))) {
      fail("Active Swanson record or reference: " + row.id);
    }
  }
}
const review = source.datasets?.review?.records || [];
const global = source.datasets?.global?.records || [];
const includedIds = new Set(included.map(record => record.error_id));
const expectedDeterminations = included.reduce((count, record) => {
  if (Object.hasOwn(record.legal_graph || {}, "determinations")) return count + record.legal_graph.determinations.length;
  return count + (determinationDisposition(record.filing_status) ? 1 : 0);
}, 0);
const expectedProceedings = included.reduce((count, record) => {
  if (Object.hasOwn(record.legal_graph || {}, "proceedings")) return count + record.legal_graph.proceedings.length;
  return count + 1;
}, 0);
const expectedAuthorityIds = new Set();
for (const record of included) {
  const graphAuthorities = record.legal_graph?.authorities;
  if (Array.isArray(graphAuthorities)) for (const authority of graphAuthorities) expectedAuthorityIds.add(authority.id);
  else expectedAuthorityIds.add(String(record.jurisdiction || "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
}
const expectedAuthorities = expectedAuthorityIds.size;
for (const type of ["Proceeding", "Allegation", "Determination"]) {
  const kind = type.toLowerCase();
  const uri = n => `https://aiincidentlaw.org/${kind}/aiel-2026-${n}-${kind}.json`;
  const notice = recordsById.get(uri("039"));
  const successor = recordsById.get(uri("026"));
  if (!byKind.tombstones.includes(notice) || notice?.["@type"] !== "of:Tombstone" ||
      notice.deprecated !== true || notice.former_type !== "of:" + type ||
      JSON.stringify(notice.replaced_by) !== JSON.stringify([uri("026")]) ||
      successor?.["@type"] !== notice.former_type || successor.ai_incident_law_record_id !== "AIEL-2026-026") {
    fail("Invalid duplicate replacement for " + uri("039"));
  }
}
const expectedTombstones = 3 + retirement.retire.length + historical.reduce((count, record) => count + (record.legal_graph?.retired_identifiers || []).length, 0);

if ((byKind.proceedings || []).length !== expectedProceedings) {
  fail(`proceeding count does not match legal graph projections: ${(byKind.proceedings || []).length} != ${expectedProceedings}`);
}
if ((byKind.allegations || []).length !== included.length) {
  fail(`allegation count does not match included records: ${(byKind.allegations || []).length} != ${included.length}`);
}
if ((byKind.determinations || []).length !== expectedDeterminations) {
  fail(`determination count does not match non-pending included records: ${(byKind.determinations || []).length} != ${expectedDeterminations}`);
}
if ((byKind.authorities || []).length !== expectedAuthorities) {
  fail(`authority count does not match distinct included jurisdictions: ${(byKind.authorities || []).length} != ${expectedAuthorities}`);
}
if ((byKind.tombstones || []).length !== expectedTombstones) {
  fail(`tombstone count does not match retired identifiers: ${(byKind.tombstones || []).length} != ${expectedTombstones}`);
}
const expectedParties = included.filter(record => record.deployer).length;
if ((byKind.parties || []).length !== expectedParties) {
  fail(`party count does not match source deployers: ${(byKind.parties || []).length} != ${expectedParties}`);
}

const exportedSourceIds = new Set([
  ...(byKind.proceedings || []).map(record => record.ai_incident_law_record_id),
  ...(byKind.allegations || []).map(record => record.ai_incident_law_record_id),
  ...(byKind.determinations || []).map(record => record.ai_incident_law_record_id)
].filter(Boolean));

for (const id of includedIds) {
  if (!exportedSourceIds.has(id)) fail(`included record not exported to OF: ${id}`);
}
for (const record of [...review, ...global]) {
  const id = record.candidate_id || record.error_id;
  if (id && exportedSourceIds.has(id)) fail(`editorial queue record exported to OF: ${id}`);
}

const proceedingsBySourceId = new Map();
for (const proceeding of byKind.proceedings || []) {
  if (!proceedingsBySourceId.has(proceeding.ai_incident_law_record_id)) proceedingsBySourceId.set(proceeding.ai_incident_law_record_id, []);
  proceedingsBySourceId.get(proceeding.ai_incident_law_record_id).push(proceeding);
}
const allegationsBySourceId = new Map((byKind.allegations || []).map(record => [record.ai_incident_law_record_id, record]));
const determinationsBySourceId = new Map();
for (const determination of byKind.determinations || []) {
  if (!determinationsBySourceId.has(determination.ai_incident_law_record_id)) determinationsBySourceId.set(determination.ai_incident_law_record_id, []);
  determinationsBySourceId.get(determination.ai_incident_law_record_id).push(determination);
}

for (const record of included) {
  const stem = recordStem(record);
  const sourceProceedings = proceedingsBySourceId.get(record.error_id) || [];
  const proceeding = sourceProceedings.find(item => item.id === `${stem}-proceeding`) || sourceProceedings[0];
  const allegation = allegationsBySourceId.get(record.error_id);
  const sourceDeterminations = determinationsBySourceId.get(record.error_id) || [];
  const determination = sourceDeterminations.find(item => item.id === `${stem}-determination`) || sourceDeterminations[0];
  const projectedDeterminations = Object.hasOwn(record.legal_graph || {}, "determinations")
    ? record.legal_graph.determinations
    : determinationDisposition(record.filing_status)
      ? [{ id: `${stem}-determination`, disposition: determinationDisposition(record.filing_status) }]
      : [];

  if (!proceeding) fail(`${record.error_id} missing proceeding`);
  if (!allegation) fail(`${record.error_id} missing allegation`);
  if (proceeding && proceeding.id !== `${stem}-proceeding`) fail(`${record.error_id} proceeding id drifted`);
  if (allegation && allegation.id !== `${stem}-allegation`) fail(`${record.error_id} allegation id drifted`);
  const expectedParty = record.deployer ? `https://aiincidentlaw.org/party/${stem}-deployer.json` : null;
  const sourceProceeding = record.legal_graph?.proceedings?.find(item => item.id === proceeding?.id);
  const expectedProceedingParties = sourceProceeding && Object.hasOwn(sourceProceeding, "parties")
    ? stringArray(sourceProceeding.parties).map(id => `https://aiincidentlaw.org/party/${id}.json`)
    : expectedParty
      ? [expectedParty]
      : [];
  if (proceeding && JSON.stringify(proceeding.parties || []) !== JSON.stringify(expectedProceedingParties)) {
    fail(`${record.error_id} proceeding Party projection differs from curated source scope`);
  }
  if (expectedParty && allegation && !(allegation.related_to_party || []).includes(expectedParty)) {
    fail(`${record.error_id} allegation missing deployer Party relation`);
  }

  if (projectedDeterminations.length === 0 && determination) {
    fail(`${record.error_id} has determination despite unresolved status ${record.filing_status}`);
  }
  const expectedAnchors = stringArray(record.obligation_first_anchors);
  if (projectedDeterminations.length === 0 && expectedAnchors.length > 0) {
    fail(`${record.error_id} has obligation_first_anchors but no generated Determination`);
  }
  for (const anchor of expectedAnchors) {
    if (!EVERYAILAW_ANCHOR_RE.test(anchor)) {
      fail(`${record.error_id} obligation_first_anchors must use EveryAILaw obligation or obligation-category IRIs: ${anchor}`);
    }
    if (EVERYAILAW_LEGACY_CATEGORY_RE.test(anchor)) {
      fail(`${record.error_id} broad concepts must use EveryAILaw obligation-category IRIs: ${anchor}`);
    }
  }
  if (new Set(expectedAnchors).size !== expectedAnchors.length) {
    fail(`${record.error_id} has duplicate obligation_first_anchors`);
  }
  if (projectedDeterminations.length > 0 && !determination) {
    fail(`${record.error_id} missing determination for status ${record.filing_status}`);
  }
  const projectedPrimary = projectedDeterminations.find(item => item.id === `${stem}-determination`) || projectedDeterminations[0];
  if (determination && determination.disposition !== projectedPrimary.disposition) {
    fail(`${record.error_id} disposition ${determination.disposition} does not match legal graph projection ${projectedPrimary.disposition}`);
  }
  if (determination && determination.id !== `${stem}-determination`) {
    fail(`${record.error_id} determination id drifted`);
  }
  if (determination) {
    const actualAnchors = determination.anchors || [];
    if (stable(actualAnchors) !== stable(expectedAnchors)) {
      fail(`${record.error_id} determination anchors do not match source obligation_first_anchors`);
    }
  }
}

for (const record of included.filter(record => ["filed", "pending"].includes(String(record.filing_status).toLowerCase()))) {
  if ((determinationsBySourceId.get(record.error_id) || []).length > 0) {
    fail(`${record.error_id} is ${record.filing_status} but has an adjudicative Determination`);
  }
}

for (const authority of byKind.authorities || []) {
  if (String(authority.organization?.name || "").includes(";")) fail(`${authority.id} is a composite Authority`);
}
for (const record of [...(byKind.proceedings || []), ...(byKind.determinations || [])]) {
  const scopes = [...(record.institutional_scope || []), ...(record.jurisdiction?.institutional_scope || [])];
  if (scopes.some(scope => String(scope).includes(";"))) fail(`${record.id} carries a composite institutional scope`);
}

for (const retired of historical.flatMap(record => record.legal_graph?.retired_identifiers || [])) {
  const iri = `https://aiincidentlaw.org/${retired.kind}/${retired.id}.json`;
  const tombstone = recordsById.get(iri);
  if (!tombstone || tombstone["@type"] !== "of:Tombstone") fail(`${iri} is not preserved as a Tombstone`);
  if (tombstone && tombstone.former_type !== retired.former_type) fail(`${iri} Tombstone former_type drifted`);
}

for (const proceeding of byKind.proceedings || []) {
  for (const allegationId of proceeding.hasAllegation || []) {
    const allegation = recordsById.get(allegationId);
    if (!allegation) fail(`${proceeding.id} has missing allegation ${allegationId}`);
    if (allegation && allegation.ai_incident_law_record_id !== proceeding.ai_incident_law_record_id) {
      fail(`${proceeding.id} allegation record id mismatch`);
    }
  }
  for (const determinationId of proceeding.hasDetermination || []) {
    const determination = recordsById.get(determinationId);
    if (!determination) fail(`${proceeding.id} has missing determination ${determinationId}`);
    if (determination && determination.ai_incident_law_record_id !== proceeding.ai_incident_law_record_id) {
      fail(`${proceeding.id} determination record id mismatch`);
    }
    if (determination && stable(determination.decides || []) !== stable(proceeding.hasAllegation || [])) {
      fail(`${proceeding.id} determination does not decide the proceeding allegation set`);
    }
  }
}

const pendingProceedings = (byKind.proceedings || []).filter(record => ["filed", "pending"].includes(String(record.filing_status).toLowerCase()));
for (const proceeding of pendingProceedings) {
  if ((proceeding.hasDetermination || []).length) fail(`${proceeding.id} is unresolved but has determinations`);
}

if (failures.length) {
  console.error(`eval-obligation-first: FAILED (${failures.length})`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log("eval-obligation-first: OK");
