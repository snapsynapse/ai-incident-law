import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest } from "../scripts/lib/source-admission.mjs";

const read = file => JSON.parse(readFileSync(new URL("../" + file, import.meta.url)));
const data = read("data/data.json");
const filings = read("ops/q3-filing-dates.json");
const receipts = read("data/admission/receipts.json").records;
const kinds = ["parties", "authorities", "proceedings", "allegations", "determinations", "tombstones"];
const graph = Object.fromEntries(kinds.map(kind => [kind, read("api/v1/of/" + kind + ".json")[kind]]));
const held = ["023", "031", "045", "054", "057", "069"];
const deferred = ["034", "040", "049", "071"];
const blocked = new Set([...held, ...deferred].map(n => "AIEL-2026-" + n));
const uri = (kind, id) => "https://aiincidentlaw.org/" + kind + "/" + id + ".json";
const day = date => /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined;

// Fixed independently of the generated contract fingerprint. Review differences
// against the Q3 decisions before accepting a successor to 0d868a6.
const baseline = {
  "identities": "ff43fd1678c0f41cf2994e8a0b8a1ef074a66533495625eb79c03075aff6dec4",
  "links": "42d37e2d0c3a2cc45755d49da28ba68a558cd348f885eee76e7a79a44f29c98e",
  "retirements": "6244dc8b32152eb39e2f1eddbc34ffc509afbebb692141954488953bfd9cc7db",
  "dates": "cabafbdd60ffc71d038adc431f15354c4639c1298c668ff6cc96b71f9d9141e2",
  "anchors": "273546d3f03c62c0a10602e9b737666de5898d96e665b04e790f5b7e121377ac",
  "stages": "4aa3461741ece59b4a2cc668c8bb582ea9afd0242d59ef32abe01849540276fc",
  "claims": "9864daf9aaa72ed5bd80866f5f1a300433bfea553e8b6632d612eaefbaff9df4"
};

function snapshots(data, graph) {
  const rows = Object.values(graph).flat();
  const ids = new Set(rows.map(r => r["@id"]));
  assert.equal(rows.length, 360);
  assert.equal(ids.size, rows.length);
  const links = [];
  for (const r of rows) {
    for (const [field, value] of Object.entries(r)) {
      if (field === "@id") continue;
      for (const target of [value].flat()) {
        if (ids.has(target)) links.push([r["@id"], field, target]);
      }
    }
  }
  assert.equal(links.length, 496);
  assert.equal(graph.tombstones.length, 15);
  const nativeDates = Object.entries(data.datasets).flatMap(([name, dataset]) =>
    dataset.records.map(r => [name, r.error_id ?? r.candidate_id, r.last_verified_date, r.last_checked_date]));
  return {
    identities: digest(rows.map(r => [r["@id"], r["@type"], r.id]).sort()),
    links: digest(links.sort()),
    retirements: digest(graph.tombstones.map(r => [r.id, r.former_type, r.deprecated, r.notes]).sort()),
    dates: digest([data.generated_at, nativeDates.sort(), rows.map(r => [r.id, r.verified]).sort()]),
    anchors: digest(graph.determinations.map(r => [r.id, r.anchors]).sort()),
    stages: digest([
      graph.proceedings.map(p => [p.id, p.procedural_stage, p.filing_date_source, p.filed_date]).sort(),
      graph.determinations.map(d => [d.id, d.issued_date, d.disposition, d.source, d.source_locator]).sort()
    ]),
    claims: digest(graph.allegations.map(a =>
      [a.id, a.text, a.asserted_by, a.allegation_source, a.allegation_locator]).sort())
  };
}

function checkBaseline(data, graph) {
  const current = snapshots(data, graph);
  for (const [name, value] of Object.entries(current)) {
    assert.equal(value, baseline[name], "Review Q3 " + name + " drift");
  }
}

function checkMatter(r, graph) {
  const id = r.error_id;
  const owned = row => row.ai_incident_law_record_id === id;
  const claims = graph.allegations.filter(owned);
  const stages = graph.proceedings.filter(owned);
  const rulings = graph.determinations.filter(owned);
  if (id === "AIEL-2026-019") {
    assert.equal(claims.length + stages.length + rulings.length, 0, "Retired matter revived");
    return;
  }
  assert.equal(claims.length, 1, id);
  const [a] = claims;
  if (blocked.has(id)) {
    for (const field of ["allegation_summary", "allegation_speaker", "allegation_source", "allegation_locator"]) {
      assert.ok(!Object.hasOwn(r, field), id + " blocked " + field);
    }
    assert.equal(a.asserted_by, "asserting party not identified in the indexed source fields", id);
    assert.equal(a.text, r.error_description, id);
    for (const field of ["summary", "allegation_source", "allegation_locator"]) {
      assert.ok(!Object.hasOwn(a, field), id + " blocked " + field);
    }
    return;
  }
  for (const [field, key] of [["summary", "summary"], ["text", "summary"], ["asserted_by", "speaker"],
    ["allegation_source", "source"], ["allegation_locator", "locator"]]) {
    assert.ok(a[field]?.trim(), id + " missing " + field);
    assert.equal(a[field], r["allegation_" + key], id + " " + field);
  }
  assert.equal(a.admission_status, "source-consistency-reviewed-changes", id);
  for (const field of ["mitigation_gap", "reliance_or_harm", "remedy", "disposition", "notes", "issued_date"]) {
    assert.ok(!Object.hasOwn(a, field), id + " leaked " + field);
  }
  const curated = r.legal_graph?.proceedings;
  assert.equal(stages.length, curated?.length ?? 1, id);
  for (const p of stages) {
    assert.deepEqual(p.hasAllegation, [a["@id"]], id);
    if (!curated) continue;
    const stage = curated.find(s => s.id === p.id);
    assert.ok(stage, p.id);
    assert.equal(p.procedural_stage, stage.procedural_stage, p.id);
    assert.deepEqual(p.heardBy, stage.heard_by.map(k => uri("authority", k)), p.id);
    assert.deepEqual(p.hasDetermination, stage.determination_ids.map(k => uri("determination", k)), p.id);
    const filed = Object.hasOwn(stage, "filed_date") ? stage.filed_date : r.filing_date;
    assert.equal(p.filing_date_source, filed ?? undefined, p.id);
    assert.equal(p.filed_date, day(filed), p.id);
    if (stages.length > 1 && filed) {
      // The existing Q3 validator pins and inspects the retained filing evidence.
      const evidence = filings.find(item => item.id === p.id);
      assert.equal(evidence?.date, filed, p.id);
      assert.equal(evidence.event, {
        trial: "trial complaint", "state-trial": "state petition", "federal-removal": "federal removal"
      }[p.procedural_stage], p.id);
    }
  }
  assert.equal(rulings.length, r.legal_graph?.determinations?.length ?? 0, id);
  for (const d of rulings) {
    const native = r.legal_graph.determinations.find(x => x.id === d.id);
    const issuing = stages.filter(p => p.hasDetermination.includes(d["@id"]));
    assert.equal(issuing.length, 1, d.id);
    assert.deepEqual(d.issuedBy, issuing[0].heardBy, d.id);
    assert.deepEqual(d.issuedBy, native.issued_by.map(k => uri("authority", k)), d.id);
    assert.deepEqual(d.decides, [a["@id"]], d.id);
    assert.equal(d.projection_basis, "curated-legal-graph", d.id);
    assert.equal(d.issued_date, day(native.issued_date), d.id);
    assert.equal(d.disposition, native.disposition, d.id);
    assert.equal(d.summary, r.determination_summary, d.id);
    if (stages.length > 1) {
      const receipt = receipts["included/" + id];
      for (const field of ["legal_graph", "determination_summary"]) {
        assert.ok(receipt.units["field:" + field].evidence.some(key =>
          receipt.evidence[key].official_url === d.source), d.id + " missing appellate evidence");
      }
    }
    assert.equal(d.source, r.determination_source ?? r.public_record_link, d.id);
    assert.equal(d.source_locator, r.determination_locator ?? r.public_matter_name, d.id);
    assert.equal(d.remedy.status, r.filing_status, d.id);
    assert.equal(d.remedy.notes, r.remedy_summary ?? r.notes_on_resolution, d.id);
    assert.equal(d.remedy.source, r.remedy_source, d.id);
    assert.equal(d.remedy.source_locator, r.remedy_locator, d.id);
  }
}

test("Q3 identity, link, retirement, chronology, anchor and claim baselines hold", () => {
  checkBaseline(data, graph);
});

test("61 reviewed claims preserve speakers, stages and relief with six holds and four deferrals", () => {
  const records = data.datasets.included.records;
  assert.equal(records.filter(r => r.allegation_summary).length, 61);
  assert.equal(records.filter(r => blocked.has(r.error_id)).length, 10);
  for (const r of records) checkMatter(r, graph);
});

test("a new claim on any held or deferred matter needs an explicit decision", () => {
  for (const id of blocked) {
    const r = data.datasets.included.records.find(x => x.error_id === id);
    assert.throws(() => checkMatter({ ...r, allegation_summary: "Promoted" }, graph), /blocked allegation_summary/);
  }
});

test("claim leakage, swapped stages, revived dates and retargeted links fail independently", () => {
  const r = data.datasets.included.records.find(x => x.error_id === "AIEL-2022-011");
  for (const mutate of [
    (a, trial, appeal, d) => { a.text = d.remedy.notes; },
    a => { a.reliance_or_harm = "Later award"; },
    (a, trial, appeal) => { trial.hasDetermination = appeal.hasDetermination; },
    (a, trial, appeal) => { appeal.filed_date = trial.filed_date; },
    (a, trial, appeal, d) => { d.issuedBy = trial.heardBy; }
  ]) {
    const copy = structuredClone(graph);
    const owned = row => row.ai_incident_law_record_id === r.error_id;
    const stages = copy.proceedings.filter(owned);
    mutate(copy.allegations.find(owned), stages.find(p => p.procedural_stage === "trial"),
      stages.find(p => p.procedural_stage === "appeal"), copy.determinations.find(owned));
    assert.throws(() => checkMatter(r, copy), /aiel-2022-011/i);
  }
  const copy = structuredClone(graph);
  copy.proceedings[0].hasAllegation = [copy.allegations.find(a =>
    !copy.proceedings[0].hasAllegation.includes(a["@id"]))["@id"]];
  assert.throws(() => checkBaseline(data, copy), /links drift/);
});
