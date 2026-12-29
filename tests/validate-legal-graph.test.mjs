import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";

const ROOT = path.resolve(new URL("..", import.meta.url).pathname);

async function expectValidationFailure(mutate, expected) {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-legal-graph-"));
  try {
    await cp(path.join(ROOT, "scripts"), path.join(fixture, "scripts"), { recursive: true });
    await cp(path.join(ROOT, "data"), path.join(fixture, "data"), { recursive: true });
    const dataPath = path.join(fixture, "data", "data.json");
    const data = JSON.parse(await readFile(dataPath, "utf8"));
    mutate(data);
    await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");

    const result = spawnSync(process.execPath, [path.join(fixture, "scripts", "validate-data.mjs")], {
      cwd: fixture,
      encoding: "utf8",
    });
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.match(result.stderr, expected);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}

async function expectValidationSuccess(mutate) {
  const fixture = await mkdtemp(path.join(tmpdir(), "aiel-legal-graph-"));
  try {
    await cp(path.join(ROOT, "scripts"), path.join(fixture, "scripts"), { recursive: true });
    await cp(path.join(ROOT, "data"), path.join(fixture, "data"), { recursive: true });
    const dataPath = path.join(fixture, "data", "data.json");
    const data = JSON.parse(await readFile(dataPath, "utf8"));
    mutate(data);
    await writeFile(dataPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    const result = spawnSync(process.execPath, [path.join(fixture, "scripts", "validate-data.mjs")], {
      cwd: fixture,
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
}

function projectedRecord(data) {
  const record = data.datasets.included.records.find(item => item.legal_graph?.authorities?.length);
  assert.ok(record, "fixture must contain a curated legal_graph projection");
  return record;
}

test("legal_graph rejects composite Authority names", async () => {
  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.authorities[0].name += "; Another Authority";
  }, /legal_graph authority must name one organization/);
});

test("legal_graph rejects undeclared Authority references", async () => {
  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.proceedings[0].heard_by = ["undeclared-authority"];
  }, /references undeclared authority undeclared-authority/);
});

test("partial legal_graph can retain the native jurisdiction-derived Authority", async () => {
  await expectValidationSuccess(data => {
    const record = data.datasets.included.records.find(item => item.error_id === "AIEL-2024-001");
    assert.equal(record.legal_graph.authorities, undefined);
    assert.deepEqual(record.legal_graph.proceedings[0].heard_by, ["british-columbia-civil-resolution-tribunal"]);
    assert.deepEqual(record.legal_graph.determinations[0].issued_by, ["british-columbia-civil-resolution-tribunal"]);
  });
});

test("curated Authority definitions cannot also reference an un-emitted native default", async () => {
  await expectValidationFailure(data => {
    const record = projectedRecord(data);
    const nativeDefault = record.legal_graph.authorities[0].id;
    record.legal_graph.authorities[0].id = "alternate-explicit-authority";
    record.legal_graph.proceedings[0].heard_by = [nativeDefault];
    record.legal_graph.determinations[0].issued_by = [nativeDefault];
  }, /references undeclared authority/);
});

test("legal_graph rejects undeclared Determination references", async () => {
  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.proceedings[0].determination_ids = ["undeclared-determination"];
  }, /references undeclared determination undeclared-determination/);
});

test("legal_graph rejects invalid proceeding party overrides", async () => {
  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.proceedings[0].parties = "aiel-2023-002-deployer";
  }, /parties must be an array/);

  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.proceedings[0].parties = ["undeclared-party"];
  }, /references undeclared party undeclared-party/);
});

test("legal_graph rejects an empty proceeding matter type override", async () => {
  await expectValidationFailure(data => {
    projectedRecord(data).legal_graph.proceedings[0].matter_type = "";
  }, /matter_type must be a non-empty string/);
});

test("legal_graph rejects malformed identifier retirements", async () => {
  await expectValidationFailure(data => {
    const record = data.datasets.included.records.find(item => item.legal_graph?.retired_identifiers?.length);
    assert.ok(record, "fixture must contain a retired graph identifier");
    delete record.legal_graph.retired_identifiers[0].reason;
  }, /must explain the retirement/);
});

test("legal_graph rejects duplicate projection IDs", async () => {
  await expectValidationFailure(data => {
    const record = projectedRecord(data);
    record.legal_graph.authorities.push({ ...record.legal_graph.authorities[0] });
  }, /legal_graph duplicates authority/);
});

test("legal_graph is limited to admitted included records", async () => {
  await expectValidationFailure(data => {
    const record = data.datasets.review.records[0];
    record.legal_graph = { authorities: [] };
  }, /legal_graph must be an object on an included record/);
});

test("an attributed summary cannot omit its speaker or passage", async () => {
  await expectValidationFailure(data => {
    const record = data.datasets.included.records[0];
    record.allegation_summary = "The court identified a mismatch.";
    delete record.allegation_speaker;
  }, /requires a nonempty allegation_speaker/);
});

test("a curated ruling cannot fall back to whole-matter notes for its remedy", async () => {
  await expectValidationFailure(data => {
    const record = data.datasets.included.records.find(row => row.determination_summary);
    delete record.remedy_summary;
  }, /requires a nonempty remedy_summary/);
});
