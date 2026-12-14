// Offline review of the September 30 edition. Never publish the v0.4.5
// membership, source narratives or generated dispositions as default v1 answers.
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isValidIsoDate } from "./staleness-report.mjs";
import { hash, LEGACY_SHA256, packetDigest, recordSnapshot, validateAdmission } from "./lib/source-admission.mjs";

const cutoff = "2026-09-30";
const read = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));

// These are edition placements under INTENT, independent of historical receipts.
// Unlisted included records still need claim review. No implicit positive class.
const placements = new Map([
  ["AIEL-2024-001", ["included", "searchable-boundary"]],
  ["AIEL-CAND-032", ["review", "methodology-example"]],
  ["AIEL-2026-019", ["included", "historical-only"]],
  ["AIEL-CAND-013", ["review", "excluded"]],
  ["AIEL-CAND-015", ["review", "excluded"]],
  ["AIEL-CAND-017", ["review", "excluded"]]
]);

// The first question in each named, immutable packet is an editorial choice.
// A new packet must be reconciled before that choice can close any question.
const resolvedPolicy = new Map([
  ["AIEL-2024-001", "e62bc851d8aad7c9a07cf563df08a996f586113ff22d12e824a2cc171ff3d513"],
  ["AIEL-CAND-032", "d76e4fac87d0d9ae7a0089d8403e684599cd6ae3e9a47837b792ffe37acef6af"]
]);

function questions(id, packet) {
  if (resolvedPolicy.has(id) && (!packet || packetDigest(packet) !== resolvedPolicy.get(id))) {
    throw new Error("Reconcile changed decision packet: " + id);
  }
  if (!packet) return null;
  return packet.unresolved.map((text, index) => ({
    ordinal: index + 1, text,
    status: index === 0 && resolvedPolicy.has(id) ? "policy-decided" : "preserve-qualification"
  }));
}

// Compare the date of the asserted act, not the date the evidence was read.
// A deadline is an object of the order. It is not a completed event.
export function timing({ eventDate, deadline }) {
  if (eventDate === null && deadline === undefined) return "unknown";
  if (!isValidIsoDate(eventDate) || (deadline != null && !isValidIsoDate(deadline))) {
    throw new Error("Invalid event date or deadline");
  }
  return eventDate <= cutoff ? "in-period" : "later";
}

export function reviewEdition(data, receipts, events) {
  const index = new Map();
  for (const [bucket, { records }] of Object.entries(data.datasets)) {
    for (const record of records) {
      const id = record.error_id || record.candidate_id;
      if (!id || index.has(id)) throw new Error("Missing or duplicate identity: " + id);
      const placement = placements.get(id);
      if (placement && placement[0] !== bucket) throw new Error("Historical bucket changed: " + id);
      index.set(id, {
        id, historical_bucket: bucket, native_sha256: recordSnapshot(bucket, record).sha256,
        receipt_questions: questions(id, receipts.records[bucket + "/" + id]),
        disposition: placement?.[1] ?? (bucket === "included" ? "needs-claim-review" : "candidate"),
        events: []
      });
    }
  }
  for (const id of placements.keys()) {
    if (!index.has(id)) throw new Error("Missing disposition identity: " + id);
  }
  for (const { id, evidence, eventDate, deadline } of events) {
    const row = index.get(id);
    if (!row) throw new Error("Unknown event identity: " + id);
    const packet = receipts.records[row.historical_bucket + "/" + id];
    const source = packet?.evidence[evidence];
    if (!source?.sha256 || !source.locator) throw new Error("Missing source binding: " + id + "/" + evidence);
    if (row.events.some(event => event.evidence === evidence)) throw new Error("Duplicate evidence: " + id + "/" + evidence);
    const period = timing({ eventDate, deadline });
    if (eventDate) {
      const label = new Date(eventDate + "T00:00:00Z").toLocaleDateString("en-US", {
        month: "long", day: "numeric", year: "numeric", timeZone: "UTC"
      });
      // A second date in the receipt can be a retrieval date.
      const datedVersion = source.version.replace(/^Filed /, "").split(/[;.]/, 1)[0];
      if (datedVersion !== label && datedVersion !== eventDate) {
        throw new Error("Event does not match the dated source version: " + evidence);
      }
    }
    row.events.push({
      evidence, eventDate, ...(deadline && { deadline }), timing: period,
      source_sha256: source.sha256, locator: source.locator, reviewed_at: packet.review.reviewed_at
    });
  }
  const records = [...index.values()];
  const counts = {};
  for (const { disposition } of records) counts[disposition] = (counts[disposition] || 0) + 1;
  return {
    edition_as_of: cutoff, historical_snapshot: data.generated_at, status: "review-only",
    limits: "Selected event dates only. No admission, legal currentness or completeness finding.",
    counts, records
  };
}

export function loadInputs() {
  // This report can run in a source archive. The separate check:admission
  // gate also compares receipt history against the Git comparison base.
  const root = fileURLToPath(new URL("../", import.meta.url));
  const bytes = readFileSync(new URL("../data/admission/legacy.json", import.meta.url));
  if (hash(bytes) !== LEGACY_SHA256) throw new Error("Legacy baseline digest mismatch");
  const data = read("data/data.json");
  const admissions = read("data/admission/receipts.json");
  const check = validateAdmission({ root, data, admissions, legacy: JSON.parse(bytes) });
  if (check.status !== "passed") throw new Error(check.errors.join("\n"));
  return [data, admissions, read("ops/q3-event-dates.json")];
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = reviewEdition(...loadInputs());
  console.log(JSON.stringify(report, null, 2));
}
