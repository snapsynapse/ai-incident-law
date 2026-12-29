import test from "node:test";
import assert from "node:assert/strict";
import { loadInputs, reviewEdition, timing } from "../scripts/review-edition.mjs";

test("Q3 decisions preserve historical membership without assuming the remainder is admitted", () => {
  const inputs = loadInputs();
  const before = JSON.stringify(inputs);
  const report = reviewEdition(...inputs);
  assert.equal(JSON.stringify(inputs), before);
  assert.equal(report.edition_as_of, "2026-09-30");
  assert.equal(report.historical_snapshot, "2026-09-22");
  assert.equal(report.status, "review-only");
  assert.equal(report.records.length, 125);
  assert.deepEqual(report.counts, {
    "searchable-boundary": 1, "methodology-example": 1, "historical-only": 1,
    excluded: 3, "needs-claim-review": 70, candidate: 49
  });
  for (const [id, bucket, disposition] of [
    ["AIEL-2024-001", "included", "searchable-boundary"],
    ["AIEL-CAND-032", "review", "methodology-example"],
    ["AIEL-2026-019", "included", "historical-only"]
  ]) {
    const row = report.records.find(row => row.id === id);
    assert.equal(row.historical_bucket, bucket);
    assert.equal(row.disposition, disposition);
    assert.match(row.native_sha256, /^[a-f0-9]{64}$/);
  }
  const historical = report.records.find(row => row.id === "AIEL-2026-019");
  assert.equal(historical.receipt_questions, null);
  assert.doesNotMatch(JSON.stringify(historical), /Swanson|rehire|IBM/);
});

test("Q3 separates later developments, retrospective review and unknown scheduling", () => {
  const { records } = reviewEdition(...loadInputs());
  const all = records.flatMap(row => row.events);
  assert.equal(all.length, 13);
  assert.deepEqual(all.filter(e => e.timing === "later").map(e => e.eventDate).sort(),
    ["2026-10-23", "2026-11-03", "2026-11-10", "2026-11-20"]);
  assert.deepEqual(all.filter(e => e.timing === "unknown").map(e => e.evidence), ["calendar"]);
  const davis = all.find(e => e.evidence === "davis-summary-judgment-order");
  assert.ok(davis.reviewed_at > "2026-10-01");
  assert.equal(davis.timing, "in-period");
  const hodges = all.find(e => e.deadline);
  assert.equal(hodges.deadline, "2027-01-29");
  assert.equal(hodges.timing, "in-period");
  assert.equal(timing({ eventDate: "2026-09-30" }), "in-period");
  assert.equal(timing({ eventDate: "2026-10-01" }), "later");
  assert.throws(() => timing({ eventDate: "2026-09-31" }), /Invalid/);
});

test("review stops on identity loss, duplicate IDs, bucket changes and missing source bindings", () => {
  const [data, receipts, events] = loadInputs();
  const { included, review } = data.datasets;
  const at = included.records.findIndex(r => r.error_id === "AIEL-2026-019");
  const [swanson] = included.records.splice(at, 1);
  assert.throws(() => reviewEdition(data, receipts, events), /Missing disposition identity/);
  review.records.push(swanson);
  assert.throws(() => reviewEdition(data, receipts, events), /Historical bucket changed/);
  review.records.pop();
  included.records.push(swanson, swanson);
  assert.throws(() => reviewEdition(data, receipts, events), /duplicate identity/);
  included.records.pop();
  assert.throws(() => reviewEdition(data, receipts, [...events, events[0]]), /Duplicate evidence/);
  events[0].evidence = "unknown";
  assert.throws(() => reviewEdition(data, receipts, events), /Missing source binding/);
});

test("policy decisions resolve only the two identified questions, leaving evidence limits intact", () => {
  const [data, receipts, events] = loadInputs();
  const report = reviewEdition(data, receipts, events);
  const questions = report.records.flatMap(r => r.receipt_questions ?? []);
  assert.equal(questions.filter(q => q.status === "policy-decided").length, 2);
  assert.equal(questions.filter(q => q.status === "preserve-qualification").length, 114);
  for (const [id, gap] of [["AIEL-2026-023", /February 23/], ["AIEL-2026-054", /distinct charge/]]) {
    const [question] = report.records.find(row => row.id === id).receipt_questions;
    assert.equal(question.status, "preserve-qualification");
    assert.match(question.text, gap);
  }
  const campos = report.records.find(row => row.id === "AIEL-2026-032");
  assert.equal(campos.receipt_questions.length, 3);
  assert.ok(campos.receipt_questions.every(q => q.status === "preserve-qualification"));
  assert.match(campos.receipt_questions[1].text, /role of AI.*undetermined/);
  assert.match(campos.receipt_questions[2].text, /payment.*not verified/);
  for (const [id, gap] of [["AIEL-2024-001", /appeal/], ["AIEL-CAND-032", /92077944/]]) {
    const row = report.records.find(r => r.id === id);
    assert.equal(row.receipt_questions[0].status, "policy-decided");
    assert.equal(row.receipt_questions[1].status, "preserve-qualification");
    assert.match(row.receipt_questions[1].text, gap);
    assert.equal(row.native_sha256, receipts.records[row.historical_bucket + "/" + id].record_sha256);
  }
  receipts.records["included/AIEL-2024-001"].unresolved.reverse();
  assert.throws(() => reviewEdition(data, receipts, events), /Reconcile changed decision packet/);
});

test("changing the October letter to September cannot make it Q3 evidence", () => {
  const [data, receipts, events] = loadInputs();
  const letter = events.find(e => e.evidence === "perplexity-argument-letter");
  letter.eventDate = "2026-09-23";
  assert.throws(() => reviewEdition(data, receipts, events), /dated source version/);
  delete letter.eventDate;
  assert.throws(() => reviewEdition(data, receipts, events), /Invalid event date/);
});

test("the complaint retrieval date cannot replace its filing date", () => {
  const [data, receipts, events] = loadInputs();
  events.find(e => e.evidence === "cnn-filed-complaint").eventDate = "2026-09-09";
  assert.throws(() => reviewEdition(data, receipts, events), /dated source version/);
});

test("Torres Campos binds the affirmance and attribution limits to the retained opinion", () => {
  const [data, admissions] = loadInputs();
  const row = data.datasets.included.records.find(r => r.error_id === "AIEL-2026-032");
  const receipt = admissions.records["included/AIEL-2026-032"];
  const disposition = receipt.evidence["campos-disposition"];
  const research = receipt.evidence["campos-attribution"];
  assert.equal(disposition.sha256, receipt.evidence["campos-modifying-order"].sha256);
  assert.equal(research.sha256, disposition.sha256);
  assert.match(disposition.excerpt, /The order is affirmed[\s\S]*\$5,000/);
  assert.match(research.ai_attribution_excerpt, /may have obtained fictitious information/);
  assert.match(research.excerpt, /Teegarden case apparently generated by AI/);
  assert.ok(receipt.units["field:reliance_or_harm"].evidence.includes("campos-disposition"));
  assert.ok(receipt.units["field:ai_system_name"].evidence.includes("campos-attribution"));
  assert.equal(receipt.review.actor_type, "agent");
  assert.equal(row.last_verified_date, "2026-07-24");
  assert.equal(row.filing_status, "sanctioned");
  assert.match(row.tags, /attribution-not-determined/);
  assert.equal(row.confidence_score, "medium");
});
