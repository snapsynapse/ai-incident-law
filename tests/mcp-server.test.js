const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");

const ROOT = path.join(__dirname, "..");
const SERVER = path.join(ROOT, "scripts", "mcp-server.js");
const PACKAGE = require(path.join(ROOT, "package.json"));

function runMcp(messages) {
  const input = `${messages.map(message => JSON.stringify(message)).join("\n")}\n`;
  const result = spawnSync(process.execPath, [SERVER], {
    cwd: ROOT,
    input,
    encoding: "utf8",
    maxBuffer: 1024 * 1024
  });

  assert.equal(result.status, 0, result.stderr);
  return result;
}

function callMcp(messages) {
  const result = runMcp(messages);
  return result.stdout.trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
}

function toolCall(id, name, args) {
  return {
    jsonrpc: "2.0",
    id,
    method: "tools/call",
    params: { name, arguments: args }
  };
}

function payload(response) {
  return JSON.parse(response.result.content[0].text);
}

function wrongValueFor(schema) {
  if (schema.type === "string") return 42;
  if (schema.type === "number") return "not-a-number";
  if (schema.type === "array") return "not-an-array";
  if (schema.type === "object") return "not-an-object";
  return null;
}

const validArgs = {
  list_datasets: {},
  list_records: { dataset: "included", limit: 5 },
  get_record: { id: "AIEL-2024-001" },
  search_records: { query: "chatbot", limit: 5 },
  get_staleness_report: { dataset: "included", as_of: "2026-06-02", limit: 5 },
  list_authorities: {},
  get_authority: { id: "british-columbia-civil-resolution-tribunal" },
  get_obligation_first_record: { kind: "proceedings", id: "aiel-2024-001-proceeding" }
};

function listTools() {
  const [response] = callMcp([{ jsonrpc: "2.0", id: 1, method: "tools/list" }]);
  return response.result.tools;
}

test("MCP initializes and advertises tools", () => {
  const [response] = callMcp([{ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }]);
  assert.equal(response.result.serverInfo.name, "ai-incident-law");
  assert.equal(response.result.serverInfo.version, PACKAGE.version);
  assert.deepEqual(response.result.capabilities, { tools: {} });
});

test("MCP isolates inherited tool names and malformed requests from later messages", () => {
  const responses = callMcp([
    toolCall(1, "constructor", {}),
    toolCall(2, "__proto__", {}),
    toolCall(3, "toString", {}),
    null,
    { jsonrpc: "2.0", id: 5, method: "ping" }
  ]);
  assert.equal(responses.length, 5);
  for (let index = 0; index < 3; index++) {
    assert.equal(responses[index].result.isError, true);
    assert.equal(payload(responses[index]).error, "unknown_tool");
  }
  assert.equal(responses[3].error.code, -32600);
  assert.equal(responses[4].result.resultType, "complete");
});

test("MCP rejects an oversized request frame and answers the following ping", () => {
  const responses = callMcp([
    { jsonrpc: "2.0", id: 1, method: "x".repeat(1024 * 1024) },
    { jsonrpc: "2.0", id: 2, method: "ping" }
  ]);
  assert.equal(responses[0].error.code, -32600);
  assert.equal(responses[1].result.resultType, "complete");
});

test("MCP discards the remainder of an oversized frame across stdin chunks", async () => {
  const child = spawn(process.execPath, [SERVER], { cwd: ROOT });
  let output = "";
  let errors = "";
  child.stdout.setEncoding("utf8").on("data", chunk => { output += chunk; });
  child.stderr.setEncoding("utf8").on("data", chunk => { errors += chunk; });
  const rejected = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error("oversized frame was not rejected")), 2000);
    child.stdout.on("data", chunk => {
      if (chunk.includes("Request frame too large")) { clearTimeout(timeout); resolve(); }
    });
  });
  child.stdin.write("x".repeat(1024 * 1024 + 1));
  await rejected;
  child.stdin.end(`${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" })}\n${JSON.stringify({ jsonrpc: "2.0", id: 2, method: "ping" })}\n`);
  const exitCode = await new Promise(resolve => child.on("close", resolve));
  assert.equal(exitCode, 0, errors);
  const responses = output.trim().split("\n").map(line => JSON.parse(line));
  assert.equal(responses.length, 2);
  assert.equal(responses[0].error.code, -32600);
  assert.equal(responses[1].id, 2);
  assert.equal(responses[1].result.resultType, "complete");
});

test("MCP serves the 2026-07-28 stateless era alongside the legacy handshake", () => {
  const modernMeta = {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
    "io.modelcontextprotocol/clientCapabilities": {}
  };
  const responses = callMcp([
    { jsonrpc: "2.0", id: 1, method: "server/discover", params: { _meta: modernMeta } },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: { _meta: modernMeta } },
    { jsonrpc: "2.0", id: 3, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "1900-01-01" } } }
  ]);

  const discover = responses[0].result;
  assert.equal(discover.resultType, "complete");
  assert.ok(discover.supportedVersions.includes("2026-07-28"));
  assert.deepEqual(discover.capabilities, { tools: {} });

  const toolList = responses[1].result;
  assert.equal(toolList.resultType, "complete");
  assert.equal(typeof toolList.ttlMs, "number");
  assert.equal(toolList.cacheScope, "public");

  const rejected = responses[2];
  assert.equal(rejected.error.code, -32022);
  assert.ok(Array.isArray(rejected.error.data.supported));
  assert.equal(rejected.error.data.requested, "1900-01-01");
});

test("both discovery paths explain the same source and graph contract", () => {
  const [initialized, discovered] = callMcp([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    { jsonrpc: "2.0", id: 2, method: "server/discover", params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28" } } }
  ]);
  const guidance = initialized.result.instructions;
  assert.equal(guidance, discovered.result.instructions);
  for (const expected of [
    "https://aiincidentlaw.org/", "https://obligationfirst.org/",
    "https://obligationfirst.org/v1/context.jsonld", "bundled", "last_verified_date",
    "last_checked_date", "AIEL-2024-001", "aiel-2024-001-proceeding",
    "does not establish a determination", "do not establish statutory applicability",
    "isError", "not_found", "invalid_input"
  ]) assert.ok(guidance.includes(expected), `missing discovery guidance: ${expected}`);
  for (const name of ["list_authorities", "get_authority", "get_obligation_first_record"]) {
    const tool = listTools().find(item => item.name === name);
    assert.ok(tool.description.includes("https://obligationfirst.org/"));
    assert.ok(tool.description.includes("https://obligationfirst.org/v1/context.jsonld"));
  }
});

test("documented source and graph IDs resolve while unknown IDs and kinds fail explicitly", () => {
  const responses = callMcp([
    toolCall(1, "get_record", { id: "AIEL-2024-001" }),
    toolCall(2, "get_obligation_first_record", { kind: "proceedings", id: "aiel-2024-001-proceeding" }),
    toolCall(3, "get_record", { id: "not-a-real-source-id" }),
    toolCall(4, "get_obligation_first_record", { kind: "proceedings", id: "not-a-real-graph-id" }),
    toolCall(5, "get_obligation_first_record", { kind: "not-a-kind", id: "aiel-2024-001-proceeding" })
  ]);
  assert.equal(payload(responses[0]).data.error_id, "AIEL-2024-001");
  assert.equal(payload(responses[1]).data["@type"], "of:Proceeding");
  for (let index = 2; index < responses.length; index++) {
    assert.equal(responses[index].result.isError, true);
    const error = payload(responses[index]);
    assert.equal(error.error, index === 4 ? "invalid_input" : "not_found");
    for (const key of ["detail", "why", "guidance"]) assert.ok(error[key]);
  }
});

test("MCP accepts one valid fixture for every advertised tool", () => {
  const tools = listTools();
  const messages = tools.map((tool, index) => {
    assert.ok(validArgs[tool.name], `missing valid fixture for ${tool.name}`);
    return toolCall(index + 1, tool.name, validArgs[tool.name]);
  });

  const responses = callMcp(messages);
  for (const response of responses) {
    assert.equal(response.result.isError, undefined, payload(response).detail);
  }
});

test("MCP exposes obligation anchors through search, source records, and OF determinations", () => {
  const responses = callMcp([
    toolCall(1, "search_records", { query: "human-oversight", dataset: "included", limit: 5 }),
    toolCall(2, "get_record", { id: "AIEL-2023-002" }),
    toolCall(3, "get_obligation_first_record", { kind: "determinations", id: "aiel-2023-002-determination" })
  ]);

  const search = payload(responses[0]);
  assert.ok(search.total_matches > 0);
  assert.ok(search.data.some(record => record.id === "AIEL-2023-002" || record.id === "AIEL-2024-003"));

  const sourceRecord = payload(responses[1]).data;
  assert.deepEqual(sourceRecord.obligation_first_anchors, [
    "https://everyailaw.com/obligation-category/human-oversight.json"
  ]);

  const determination = payload(responses[2]).data;
  assert.deepEqual(determination.anchors, sourceRecord.obligation_first_anchors);
});

test("MCP retrieves retired graph identifiers as Tombstones", () => {
  const tombstoneId = "aiel-2026-019-determination";
  const [response] = callMcp([
    toolCall(1, "get_obligation_first_record", { kind: "tombstones", id: tombstoneId })
  ]);

  const tombstone = payload(response).data;
  assert.equal(tombstone.id, tombstoneId);
  assert.equal(tombstone["@type"], "of:Tombstone");
  assert.equal(tombstone.former_type, "of:Determination");
  assert.equal(tombstone.deprecated, true);
});

test("MCP flushes complete JSON-RPC frames at the 64 KiB pipe boundary", () => {
  for (const targetBytes of [65535, 65536, 65537]) {
    const fixedResponse = method => `${JSON.stringify({
      jsonrpc: "2.0",
      id: targetBytes,
      error: { code: -32601, message: `Method not found: ${method}` }
    })}\n`;
    const overhead = Buffer.byteLength(fixedResponse(""), "utf8");
    const method = "x".repeat(targetBytes - overhead);
    assert.equal(Buffer.byteLength(fixedResponse(method), "utf8"), targetBytes);

    const result = runMcp([{ jsonrpc: "2.0", id: targetBytes, method, params: {} }]);
    assert.equal(Buffer.byteLength(result.stdout, "utf8"), targetBytes, `stdout truncated at ${targetBytes} bytes`);
    assert.ok(result.stdout.endsWith("\n"), `stdout frame at ${targetBytes} bytes lacks its newline terminator`);
    const response = JSON.parse(result.stdout);
    assert.equal(response.id, targetBytes);
    assert.equal(response.error.message, `Method not found: ${method}`);
  }
});

test("MCP rejects missing required arguments for every schema that requires them", () => {
  const tools = listTools().filter(tool => (tool.inputSchema.required || []).length > 0);
  const messages = tools.map((tool, index) => {
    const args = { ...validArgs[tool.name] };
    delete args[tool.inputSchema.required[0]];
    return toolCall(index + 1, tool.name, args);
  });

  const responses = callMcp(messages);
  for (const response of responses) {
    const body = payload(response);
    assert.equal(response.result.isError, true);
    assert.equal(body.error, "invalid_input");
    assert.match(body.detail, /Missing required argument/);
  }
});

test("MCP rejects wrong primitive argument types for every typed property", () => {
  const messages = [];
  for (const tool of listTools()) {
    const [name, schema] = Object.entries(tool.inputSchema.properties || {})[0] || [];
    if (!name) continue;
    messages.push(toolCall(messages.length + 1, tool.name, {
      ...validArgs[tool.name],
      [name]: wrongValueFor(schema)
    }));
  }

  const responses = callMcp(messages);
  for (const response of responses) {
    const body = payload(response);
    assert.equal(response.result.isError, true);
    assert.equal(body.error, "invalid_input");
  }
});

test("MCP rejects extra arguments for every strict tool schema", () => {
  const tools = listTools().filter(tool => tool.inputSchema.additionalProperties === false);
  const messages = tools.map((tool, index) => toolCall(index + 1, tool.name, {
    ...validArgs[tool.name],
    unexpected: true
  }));

  const responses = callMcp(messages);
  for (const response of responses) {
    const body = payload(response);
    assert.equal(response.result.isError, true);
    assert.equal(body.error, "invalid_input");
    assert.match(body.detail, /Unexpected argument/);
  }
});

// The dataset tools and the graph tools describe the same records. Before this parity
// existed, get_record served confidence_score and source_quality for a frozen
// pre-contract record while withholding that its fields had never been reviewed against
// retained source bytes, which get_obligation_first_record disclosed one call away. A
// caller that trusted the first tool was not told what the second one knew.
test("dataset tools disclose the same admission status as the graph tools", () => {
    const fs = require("node:fs");
    const allegations = JSON.parse(
        fs.readFileSync(path.join(ROOT, "api", "v1", "of", "allegations.json"), "utf8")
    ).allegations;
    const sample = allegations.slice(0, 12);
    assert.ok(sample.length > 0, "projection carries no allegations to compare against");

    const responses = callMcp([
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "parity", version: "1" } } },
        ...sample.map((allegation, index) =>
            toolCall(index + 2, "get_record", { id: allegation.ai_incident_law_record_id }))
    ]);

    for (const [index, allegation] of sample.entries()) {
        const record = payload(responses.find(r => r.id === index + 2)).data;
        assert.equal(
            record.admission_status,
            allegation.admission_status,
            `${allegation.ai_incident_law_record_id}: dataset path reports ` +
            `${record.admission_status} while the graph path reports ${allegation.admission_status}`
        );
        if (allegation.source_review_unresolved?.length) {
            assert.deepEqual(
                record.source_review_unresolved,
                allegation.source_review_unresolved,
                `${allegation.ai_incident_law_record_id}: unresolved source questions did not travel`
            );
        }
    }
});

test("every included record reports an admission status, and candidates say why they have none", () => {
    const fs = require("node:fs");
    const data = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "data.json"), "utf8"));
    const included = data.datasets.included.records.slice(0, 8).map(r => r.error_id);
    const candidates = data.datasets.review.records.slice(0, 2).map(r => r.candidate_id)
        .concat(data.datasets.global.records.slice(0, 2).map(r => r.candidate_id));

    const ids = [...included, ...candidates];
    const responses = callMcp([
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "coverage", version: "1" } } },
        ...ids.map((id, index) => toolCall(index + 2, "get_record", { id }))
    ]);

    for (const [index, id] of ids.entries()) {
        const record = payload(responses.find(r => r.id === index + 2)).data;
        const expected = included.includes(id)
            ? ["legacy-unreviewed", "source-consistency-reviewed-changes"]
            : ["not-applicable-candidate"];
        assert.ok(
            expected.includes(record.admission_status),
            `${id}: admission_status ${JSON.stringify(record.admission_status)} is not one of ${expected.join(", ")}`
        );
    }
});

test("compact listings carry admission status too, not only single-record reads", () => {
    const [, listed] = callMcp([
        { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "listing", version: "1" } } },
        toolCall(2, "list_records", { dataset: "included", limit: 5 })
    ]);
    for (const record of payload(listed).data) {
        assert.ok(
            record.admission_status,
            `${record.id}: listing omits admission_status, so a caller filtering a list cannot ` +
            'see review status without a second call per record'
        );
    }
});

test("list, search and age results preserve the source of each record date", () => {
  const { datasets } = require("../data/data.json");
  for (const [dataset, bucket] of Object.entries(datasets)) {
    const originals = new Map(bucket.records.map(r => [r.error_id || r.candidate_id, r]));
    const [listed, ages, ...searches] = callMcp([
      toolCall(1, "list_records", { dataset, limit: 100 }),
      toolCall(2, "get_staleness_report", { dataset, limit: 200, as_of: "2026-09-30" }),
      ...[...originals.keys()].map((id, i) => toolCall(i + 3, "search_records", { query: id, dataset }))
    ]).map(payload);
    assert.equal(listed.data.length, originals.size);
    assert.equal(ages.data.length, originals.size);
    assert.equal(searches.length, originals.size);
    const hits = [...originals.keys()].map((id, i) => searches[i].data.find(row => row.id === id));
    for (const row of [...listed.data, ...ages.data, ...hits]) {
      const original = originals.get(row.id);
      assert.equal(row.last_verified_date, original.last_verified_date ?? null, row.id);
      assert.equal(row.last_checked_date, original.last_checked_date ?? null, row.id);
    }
    for (const row of ages.data) {
      const original = originals.get(row.id);
      const field = original.last_verified_date ? "last_verified_date" : "last_checked_date";
      assert.equal(row.date_field, field);
      assert.equal(row.age_reference_date, original[field]);
      assert.equal(row.verification_date, original.last_verified_date ?? null);
      assert.equal(row.days_stale, (Date.parse("2026-09-30") - Date.parse(original[field])) / 86400000);
    }
    const verified = bucket.records.map(r => r.last_verified_date).filter(Boolean).sort();
    assert.equal(ages.summary.oldest_verification, verified[0] ?? null);
    assert.equal(ages.summary.newest_verification, verified.at(-1) ?? null);
    assert.equal(ages.summary.undated, 0);
  }
});

test("a checked-only record has age without a verification even in a limited report", () => {
  const [report, invalid] = callMcp([
    toolCall(1, "get_staleness_report", { dataset: "review", limit: 1 }),
    toolCall(2, "get_staleness_report", { as_of: "2026-02-30" })
  ]);
  const { data, summary } = payload(report);
  assert.ok(summary.total > data.length);
  assert.equal(data[0].days_stale, null);
  assert.equal(data[0].verification_date, null);
  assert.equal(data[0].age_reference_date, data[0].last_checked_date);
  assert.equal(summary.oldest_verification, null);
  assert.equal(summary.newest_verification, null);
  assert.equal(payload(invalid).error, "invalid_input");
});

test("Torres Campos distinguishes affirmance, sanctions and undetermined attribution in MCP", () => {
  const [source, allegation, determination] = callMcp([
    toolCall(1, "get_record", { id: "AIEL-2026-032" }),
    toolCall(2, "get_obligation_first_record", { kind: "allegations", id: "aiel-2026-032-allegation" }),
    toolCall(3, "get_obligation_first_record", { kind: "determinations", id: "aiel-2026-032-determination" })
  ]).map(response => payload(response).data);
  assert.match(source.reliance_or_harm, /affirmed the order.*sanctioned Bonar \$5,000/);
  assert.doesNotMatch(JSON.stringify([source, allegation, determination]), /reversed|AI-hallucinated|admitted-ai|referral confirmed/i);
  assert.equal(source.last_verified_date, "2026-07-24");
  assert.equal(source.confidence_score, "medium");
  assert.match(source.ai_system_name, /attribution not determined/);
  assert.equal(allegation.ai_system_name, source.ai_system_name);
  assert.equal(source.error_date, undefined);
  assert.equal(allegation.reliance_or_harm, undefined);
  assert.equal(allegation.asserted_by, "Joan Pablo Torres Campos");
  assert.match(allegation.summary, /second motion.*Twigg and Teegarden/);
  assert.deepEqual(determination.decides, [allegation["@id"]]);
  assert.match(determination.summary, /Bonar.*opposing reinstatement/);
  assert.doesNotMatch(determination.summary, /affirmed|forfeited/);
  assert.equal(determination.remedy.status, "sanctioned");
  assert.equal(determination.remedy.notes, source.remedy_summary);
  assert.match(determination.remedy.notes, /30 days after the remittitur issues/);
  assert.equal(determination.notes, undefined);
  assert.match(source.notes_on_resolution, /“apparently generated by AI”.*“may have”/);
  assert.match(source.notes_on_resolution, /left the judgment unchanged/);
  for (const record of [allegation, determination]) {
    assert.equal(record.verified, source.last_verified_date);
    assert.deepEqual(record.source_review_unresolved, source.source_review_unresolved);
  }
});
