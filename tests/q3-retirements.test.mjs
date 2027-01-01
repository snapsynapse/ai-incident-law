import test from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { tmpdir } from "node:os";
import { distinguishRulings } from "../scripts/lib/filing-and-relief.mjs";
import { prepare } from "../scripts/prepare-q3-graph.mjs";
import { duplicateNotices, historicalProjection, loadRetirementPlan } from "../scripts/build-obligation-first.mjs";
import { retireSwanson } from "../scripts/lib/swanson-retirement.mjs";
import { loadInputs } from "../scripts/review-edition.mjs";

const plan = loadRetirementPlan();
const original = () => historicalProjection(...loadInputs());
const root = new URL("../", import.meta.url);
const affected = new Map([
  ["aiel-2026-019-proceeding", "of:Proceeding"],
  ["aiel-2026-019-allegation", "of:Allegation"],
  ["aiel-2026-019-deployer", "of:Party"],
  ["u-s-district-court-western-district-of-texas", "of:Authority"]
]);

test("only four exact Swanson representations retire, all five old routes still resolve", t => {
  const dir = mkdtempSync(path.join(tmpdir(), "ail-graph-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const output = path.join(dir, "preview");
  const { counts } = prepare(output);
  assert.deepEqual(counts, { authorities: 62, parties: 71, proceedings: 73, allegations: 71, determinations: 68, tombstones: 12 });
  assert.throws(() => prepare(output), { code: "EEXIST" });
  const graph = original();
  const before = new Map(Object.values(graph).flat().map(r => [r["@id"], r]));
  const seen = new Set();
  for (const kind of Object.keys(counts)) {
    const aggregate = JSON.parse(readFileSync(path.join(output, "api/v1/of", kind + ".json")));
    assert.equal(aggregate[kind].length, counts[kind]);
    const published = JSON.parse(readFileSync(new URL("api/v1/of/" + kind + ".json", root)));
    if (kind === "tombstones") {
      // Only the current export includes the three post-Q3 compatibility notices.
      const extra = published.tombstones.splice(counts.tombstones);
      assert.deepEqual(extra, duplicateNotices(retireSwanson(original(), plan)));
      for (const notice of extra) {
        const route = new URL(notice["@id"]).pathname.slice(1);
        const flat = readFileSync(new URL("api/v1/of/records/" + notice.id + ".json", root));
        assert.deepEqual(flat, readFileSync(new URL(route, root)));
        assert.deepEqual(JSON.parse(flat), notice);
        assert.deepEqual(notice.replaced_by, [notice["@id"].replace("-039-", "-026-")]);
      }
    }
    // The historical preview remains unchanged. Only the later filing
    // and relief review intervenes between these active records and export.
    const current = structuredClone(aggregate);
    if (kind === "proceedings" || kind === "determinations") {
      distinguishRulings({ proceedings: [], determinations: [], ...current });
      const changed = current[kind].filter((r, j) =>
        JSON.stringify(r) !== JSON.stringify(aggregate[kind][j]));
      assert.deepEqual(changed.map(r => r.ai_incident_law_record_id).sort(),
        ["023", "031", "045", "054", "057"].map(n => "AIEL-2026-" + n));
      for (const r of changed) {
        const prior = aggregate[kind].find(x => x.id === r.id);
        const fields = [...new Set([...Object.keys(prior), ...Object.keys(r)])]
          .filter(k => JSON.stringify(prior[k]) !== JSON.stringify(r[k])).sort();
        assert.deepEqual(fields, kind === "proceedings" ? ["filed_date", "filing_date_source"]
          : /-(031|057)-/.test(r.id) ? ["notes", "remedy"] : ["notes"]);
      }
    }
    assert.deepEqual(current, published);
    for (const record of aggregate[kind]) {
      const iri = record["@id"];
      const route = new URL(iri).pathname.slice(1);
      const prior = before.get(iri);
      assert.ok(prior && !seen.has(iri), iri);
      seen.add(iri);
      const raw = readFileSync(path.join(output, route));
      assert.deepEqual(raw, readFileSync(path.join(output, "api/v1/of/records", record.id + ".json")));
      assert.deepEqual(JSON.parse(raw), record);
      const expected = current[kind].find(r => r["@id"] === iri);
      const exported = Buffer.from(JSON.stringify(expected, null, 2) + "\n");
      assert.deepEqual(exported, readFileSync(new URL(route, root)));
      assert.deepEqual(exported, readFileSync(new URL("api/v1/of/records/" + record.id + ".json", root)));
      if (!affected.has(record.id)) {
        assert.equal(raw.toString(), JSON.stringify(prior, null, 2) + "\n");
        continue;
      }
      assert.equal(kind, "tombstones");
      assert.equal(record["@type"], "of:Tombstone");
      assert.equal(record.former_type, affected.get(record.id));
      assert.equal(record.former_type, prior["@type"]);
      assert.equal(record.deprecated, true);
      assert.equal(record.verified, prior.verified);
      assert.equal(record.source, prior.source);
      assert.equal(record.admission_status, "legacy-unreviewed");
      assert.match(record.notes, /historical lead only/);
      if (record.former_type === "of:Authority") assert.match(record.notes, /court's status is unaffected/);
      for (const key of ["roles", "sameAs", "heardBy", "hasAllegation", "related_to", "related_to_party", "parties", "replaced_by", "text"]) {
        assert.ok(!Object.hasOwn(record, key), key);
      }
    }
  }
  assert.equal(seen.size, 357);

  // Run the actual graph handlers against only the candidate aggregates.
  mkdirSync(path.join(output, "scripts"));
  const server = path.join(output, "scripts/mcp-server.js");
  copyFileSync(new URL("scripts/mcp-server.js", root), server);
  const calls = [];
  function call(kind, id) {
    calls.push({ jsonrpc: "2.0", id: calls.length + 1, method: "tools/call",
      params: { name: "get_obligation_first_record", arguments: { kind, id } } });
  }
  const activeKinds = { "of:Authority": "authorities", "of:Proceeding": "proceedings", "of:Allegation": "allegations" };
  for (const [id, type] of affected) {
    call("tombstones", id);
    if (activeKinds[type]) call(activeKinds[type], id);
  }
  call("tombstones", "aiel-2026-019-determination");
  const result = spawnSync(process.execPath, [server], {
    cwd: dir, input: calls.map(c => JSON.stringify(c)).join("\n") + "\n", encoding: "utf8"
  });
  assert.equal(result.status, 0, result.stderr);
  const replies = result.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(replies.length, calls.length);
  for (const { id, result } of replies) {
    const { kind, id: wanted } = calls[id - 1].params.arguments;
    const payload = JSON.parse(result.content[0].text);
    if (kind === "tombstones") {
      assert.equal(payload.data.id, wanted);
      assert.equal(payload.data["@type"], "of:Tombstone");
    } else assert.equal(payload.error, "not_found");
  }
});

test("retirement fails closed if another proceeding uses the court or any source changes", () => {
  const graph = original();
  const court = graph.authorities.find(row => affected.has(row.id));
  const shared = structuredClone(graph);
  shared.proceedings.find(row => !affected.has(row.id)).heardBy = [court["@id"]];
  assert.throws(() => retireSwanson(shared, plan), /Incoming reference/);
  const changed = structuredClone(graph);
  changed.parties.find(row => affected.has(row.id)).roles = ["other"];
  assert.throws(() => retireSwanson(changed, plan), /Retirement input changed/);
  const altered = structuredClone(graph);
  altered.tombstones.find(row => row.id === "aiel-2026-019-determination").verified = "2026-09-30";
  assert.throws(() => retireSwanson(altered, plan), /Existing determination changed/);
  graph.allegations = graph.allegations.filter(row => !affected.has(row.id));
  assert.throws(() => retireSwanson(graph, plan), /Missing retirement input/);
});

test("duplicate retirement requires the surviving record of the same type", () => {
  for (const mutation of ["missing", "crossed", "reused"]) {
    const graph = original();
    const index = graph.allegations.findIndex(row => row.id === "aiel-2026-026-allegation");
    assert(index >= 0);
    if (mutation === "missing") graph.allegations.splice(index, 1);
    if (mutation === "crossed") graph.allegations[index]["@type"] = "of:Proceeding";
    if (mutation === "reused") graph.allegations.push({ id: "aiel-2026-039-allegation" });
    assert.throws(() => duplicateNotices(graph), /Invalid duplicate retirement/);
  }
});
