// Apply only to a fresh native projection, before replacing any generated file.
import assert from "node:assert/strict";
import { digest, hash } from "./source-admission.mjs";

const site = "https://aiincidentlaw.org/";
const kinds = {
  authorities: "Authority", parties: "Party", proceedings: "Proceeding",
  allegations: "Allegation", determinations: "Determination", tombstones: "Tombstone"
};
const bytes = value => JSON.stringify(value, null, 2) + "\n";
const existing = site + "determination/aiel-2026-019-determination.json";

export function retireSwanson(graph, plan) {
  assert.equal(digest(plan), "4fb7781ccfe810f4b1d4a27b049c693aac11077a7e39abca44eac554c7c39ab5",
    "Unreviewed Swanson retirement plan");
  const expected = new Map(plan.retire.map(entry => [site + entry.path, entry]));
  assert.equal(expected.size, 4);
  const result = {};
  const notices = [];
  const identifiers = new Set();
  const slugs = new Set();
  for (const [kind, type] of Object.entries(kinds)) {
    result[kind] = [];
    for (const row of graph[kind]) {
      const iri = row["@id"];
      assert.match(row.id, /^[a-z0-9-]+$/);
      assert.ok(!identifiers.has(iri) && !slugs.has(row.id), "Duplicate graph identity");
      identifiers.add(iri);
      slugs.add(row.id);
      assert.equal(row["@type"], "of:" + type);
      const route = kind === "tombstones" ? row.former_type.slice(3) : type;
      assert.ok(Object.values(kinds).includes(route));
      assert.equal(iri, site + route.toLowerCase() + "/" + row.id + ".json");
      const entry = expected.get(iri);
      if (!entry) {
        if (iri === existing) {
          assert.equal(hash(bytes(row)), plan.keep_tombstone_sha256, "Existing determination changed");
        } else {
          const encoded = JSON.stringify(row);
          assert.ok(!/aiel-2026-019|73387361|swanson-v-international-business-machines/i.test(encoded),
            "Unexpected Swanson dependency: " + iri);
          for (const target of expected.keys()) {
            assert.ok(!encoded.includes(target), "Incoming reference from " + iri + " to " + target);
          }
        }
        result[kind].push(row);
        continue;
      }
      assert.equal(row["@type"], entry.former_type);
      assert.equal(hash(bytes(row)), entry.prior_sha256, "Retirement input changed: " + iri);
      // Copy only the former record's provenance. Never carry forward live
      // relationships, roles, identity equivalences, or an implied successor.
      notices.push({
        "@context": row["@context"], "@type": "of:Tombstone", "@id": iri,
        id: row.id, deprecated: true, former_type: row["@type"],
        notes: plan.record + " is a historical lead only in the " + plan.edition_as_of +
          " edition. " + entry.reason + " The verification date belongs to the historical record.",
        source: row.source, source_locator: row.source_locator, evidence_type: row.evidence_type,
        verified: row.verified, asserted_by_adopter: row.asserted_by_adopter,
        projection_basis: "curated-retirement", admission_status: row.admission_status,
        ai_incident_law_record_id: plan.record
      });
    }
  }
  assert.ok(identifiers.has(existing), "Missing historical determination notice");
  assert.equal(notices.length, expected.size, "Missing retirement input");
  result.tombstones.push(...notices);
  return result;
}
