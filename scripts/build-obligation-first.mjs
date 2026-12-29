import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { existsSync, realpathSync } from "node:fs";

import { retireSwanson } from "./lib/swanson-retirement.mjs";
import { readRegular, LEGACY_SHA256, hash, validateAdmission, admissionStatus, sourceReviewUnresolved } from "./lib/source-admission.mjs";

const SOURCE_PATH = new URL("../data/data.json", import.meta.url);
const ADMISSIONS_PATH = new URL("../data/admission/receipts.json", import.meta.url);
const LEGACY_ADMISSION_PATH = new URL("../data/admission/legacy.json", import.meta.url);
const ROOT_DIR = new URL("../", import.meta.url);
const API_DIR = new URL("../api/v1/of/", import.meta.url);
const RECORDS_DIR = new URL("./records/", API_DIR);
const OF_CONTEXT = "https://obligationfirst.org/v1/context.jsonld";
const SITE_BASE = "https://aiincidentlaw.org";
const RECORD_TERMS = {
  ail: `${SITE_BASE}/vocab/`,
  id: "ail:id",
  ai_incident_law_record_id: "ail:recordId",
  matter_type: "ail:matterType",
  filing_status: "ail:filingStatus",
  ai_system_name: "ail:aiSystemName",
  deployer: "ail:deployer",
  domain: "ail:domain",
  error_type: "ail:errorType",
  canonical_source_conflicted: "ail:canonicalSourceConflicted",
  mitigation_gap: "ail:mitigationGap",
  reliance_or_harm: "ail:relianceOrHarm",
  projection_basis: "ail:projectionBasis",
  admission_status: "ail:admissionStatus",
  source_review_unresolved: "ail:sourceReviewUnresolved"
};
const RECORD_CONTEXT = [OF_CONTEXT, RECORD_TERMS];

function recordContext(extraTerms = {}) {
  return Object.keys(extraTerms).length > 0
    ? [OF_CONTEXT, { ...RECORD_TERMS, ...extraTerms }]
    : RECORD_CONTEXT;
}
const COMPANION_DIRS = {
  authorities: "authority",
  parties: "party",
  proceedings: "proceeding",
  allegations: "allegation",
  determinations: "determination",
  tombstones: "tombstone"
};

// Wikidata QIDs for single-entity authorities.
// Combined-authority slugs (multi-court) are intentionally omitted — no single QID applies.
const AUTHORITY_WIKIDATA = {
  "appellate-court-of-illinois-third-district": "Q2841219",
  "armed-services-board-of-contract-appeals": "Q4785474",
  "british-columbia-civil-resolution-tribunal": "Q22631709",
  "california-court-of-appeal-fourth-appellate-district-division-one": "Q5027136",
  "california-court-of-appeal-second-appellate-district": "Q5027142",
  "court-of-appeals-of-ohio-eleventh-appellate-district": "Q5138098",
  "new-york-supreme-court-appellate-division-third-department": "Q2276925",
  "ohio-court-of-appeals-sixth-appellate-district": "Q7011853",
  "supreme-court-of-alabama": "Q7624963",
  "supreme-court-of-oklahoma": "Q7009264",
  "u-s-court-of-appeals-for-the-fifth-circuit": "Q492151",
  "u-s-court-of-appeals-for-the-second-circuit": "Q492257",
  "u-s-court-of-appeals-for-the-sixth-circuit": "Q492107",
  "u-s-court-of-appeals-for-the-seventh-circuit": "Q492149",
  "u-s-court-of-appeals-for-the-tenth-circuit": "Q492090",
  "u-s-district-court-central-district-of-california": "Q5016311",
  "u-s-district-court-district-of-colorado": "Q5306883",
  "u-s-district-court-district-of-kansas": "Q853682",
  "u-s-district-court-district-of-new-jersey": "Q775899",
  "u-s-district-court-district-of-oregon": "Q5306891",
  "u-s-district-court-district-of-wyoming": "Q5311060",
  "u-s-district-court-eastern-district-of-louisiana": "Q1138663",
  "u-s-district-court-eastern-district-of-michigan": "Q5687969",
  "u-s-district-court-eastern-district-of-pennsylvania": "Q2350825",
  "u-s-district-court-middle-district-of-florida": "Q1384933",
  "u-s-district-court-northern-district-of-alabama": "Q7888718",
  "u-s-district-court-northern-district-of-california": "Q7025635",
  "u-s-district-court-northern-district-of-illinois": "Q7062661",
  "u-s-district-court-northern-district-of-indiana": "Q7062665",
  "u-s-district-court-southern-district-of-alabama": "Q8568339",
  "u-s-district-court-southern-district-of-indiana": "Q7062675",
  "u-s-district-court-southern-district-of-new-york": "Q673281",
  "u-s-district-court-western-district-of-louisiana": "Q7891831",
  "u-s-district-court-western-district-of-texas": "Q7891837",
  "u-s-federal-trade-commission": "Q133132",
};

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function recordStem(record) {
  return String(record.error_id).toLowerCase();
}

function ofUri(kind, id) {
  return `${SITE_BASE}/${kind}/${id}.json`;
}

function authorityId(record) {
  return slugify(record.jurisdiction || "unknown-authority");
}

function jurisdictionRef(record) {
  const jurisdiction = String(record.jurisdiction || "").toLowerCase();
  // State-specific checks first (cover both state courts and federal district courts in that state).
  if (jurisdiction.includes("british columbia")) return "ca-bc";
  if (jurisdiction.includes("alabama")) return "us-al";
  if (jurisdiction.includes("arkansas")) return "us-ar";
  if (jurisdiction.includes("california")) return "us-ca";
  if (jurisdiction.includes("colorado")) return "us-co";
  if (jurisdiction.includes("florida")) return "us-fl";
  if (jurisdiction.includes("illinois")) return "us-il";
  if (jurisdiction.includes("indiana")) return "us-in";
  if (jurisdiction.includes("kansas")) return "us-ks";
  if (jurisdiction.includes("louisiana")) return "us-la";
  if (jurisdiction.includes("massachusetts")) return "us-ma";
  if (jurisdiction.includes("michigan")) return "us-mi";
  if (jurisdiction.includes("new jersey")) return "us-nj";
  if (jurisdiction.includes("new york")) return "us-ny";
  if (jurisdiction.includes("ohio")) return "us-oh";
  if (jurisdiction.includes("oklahoma")) return "us-ok";
  if (jurisdiction.includes("oregon")) return "us-or";
  if (jurisdiction.includes("pennsylvania")) return "us-pa";
  if (jurisdiction.includes("texas")) return "us-tx";
  if (jurisdiction.includes("wyoming")) return "us-wy";
  // The District of Columbia is not a state and does not match the federal-body test below.
  if (jurisdiction.includes("district of columbia")) return "us-dc";
  // Federal/national bodies: circuits, agencies, boards with no single-state scope.
  if (
    jurisdiction.includes("u.s.") ||
    jurisdiction.includes("eeoc") ||
    jurisdiction.includes("federal") ||
    jurisdiction.includes("armed services")
  ) return "us";
  return "";
}

function authorityType(record) {
  return "gist:GovernmentOrganization";
}

function jurisdictionShape(record) {
  const territorial = jurisdictionRef(record);
  return {
    "@type": "of:Jurisdiction",
    ...(territorial ? { territorial_scope: [territorial] } : {}),
    institutional_scope: [record.jurisdiction]
  };
}

function graphAuthorityUri(id) {
  return ofUri("authority", id);
}

function graphRecordUri(kind, id) {
  return ofUri(kind, id);
}

function projectedJurisdiction(record, authorityIds, explicit) {
  if (explicit) return explicit;
  const definitions = record.legal_graph?.authorities;
  if (!Array.isArray(definitions)) return jurisdictionShape(record);
  const selected = definitions.filter(definition => authorityIds.includes(definition.id));
  const territorial = [...new Set(selected.flatMap(definition => stringArray(definition.territorial_scope)))];
  const institutional = [...new Set(selected.flatMap(definition => stringArray(definition.institutional_scope || definition.name)))];
  return {
    "@type": "of:Jurisdiction",
    ...(territorial.length ? { territorial_scope: territorial } : {}),
    ...(institutional.length ? { institutional_scope: institutional } : {})
  };
}

function partyId(record) {
  return `${recordStem(record)}-deployer`;
}

function partyUri(record) {
  return ofUri("party", partyId(record));
}

function partyKind(name) {
  return /\b(airlines?|airways|bank|university|department|agency|inc\.?|llc|corp\.?|company|organization|organisation)\b/i.test(name || "")
    ? "organization"
    : "unknown";
}

function provenance(record, projectionBasis, admissionStatus, sourceReviewUnresolved) {
  return {
    source: record.public_record_link,
    source_locator: record.public_matter_name,
    source_citation: record.neutral_citation || undefined,
    evidence_type: record.source_quality || "public-record",
    verified: normalizeDate(record.last_verified_date),
    asserted_by_adopter: `${SITE_BASE}/`,
    projection_basis: projectionBasis,
    admission_status: admissionStatus,
    source_review_unresolved: sourceReviewUnresolved
  };
}

function normalizeDate(value) {
  const text = String(value || "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  return undefined;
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

function buildAuthorityRecords(records, admissions) {
  const byId = new Map();
  for (const record of records) {
    const graphAuthorities = record.legal_graph?.authorities;
    if (Array.isArray(graphAuthorities) && graphAuthorities.length > 0) {
      for (const definition of graphAuthorities) {
        if (byId.has(definition.id)) continue;
        const territorial = stringArray(definition.territorial_scope);
        const institutional = stringArray(definition.institutional_scope || definition.name);
        byId.set(definition.id, {
          "@context": RECORD_CONTEXT,
          "@type": "of:Authority",
          "@id": graphAuthorityUri(definition.id),
          id: definition.id,
          organization: {
            "@type": definition.organization_type || "gist:GovernmentOrganization",
            name: definition.name
          },
          jurisdiction: {
            "@type": "of:Jurisdiction",
            ...(territorial.length ? { territorial_scope: territorial } : {}),
            ...(institutional.length ? { institutional_scope: institutional } : {})
          },
          ...(territorial.length ? { territorial_scope: territorial } : {}),
          ...(institutional.length ? { institutional_scope: institutional } : {}),
          ...(stringArray(definition.same_as).length ? { sameAs: stringArray(definition.same_as) } : {}),
          ...provenance(record, "curated-legal-graph", admissionStatus(record, admissions), sourceReviewUnresolved(record, admissions))
        });
      }
      continue;
    }
    const id = authorityId(record);
    if (byId.has(id)) continue;
    const authority = {
      "@context": RECORD_CONTEXT,
      "@type": "of:Authority",
      "@id": ofUri("authority", id),
      id,
      organization: {
        "@type": authorityType(record),
        name: record.jurisdiction
      },
      jurisdiction: jurisdictionShape(record),
      territorial_scope: jurisdictionRef(record) ? [jurisdictionRef(record)] : undefined,
      institutional_scope: [record.jurisdiction],
      ...provenance(record, "legacy-jurisdiction-inference", admissionStatus(record, admissions), sourceReviewUnresolved(record, admissions))
    };
    const qid = AUTHORITY_WIKIDATA[id];
    if (qid) authority.sameAs = [`https://wikidata.org/entity/${qid}`];
    byId.set(id, authority);
  }
  return [...byId.values()];
}

function buildPartyRecords(records, admissions) {
  const firstByName = new Map();
  const parties = [];
  for (const record of records) {
    if (!record.deployer) continue;
    const normalized = String(record.deployer).trim().toLowerCase();
    const id = partyId(record);
    const uri = partyUri(record);
    const prior = firstByName.get(normalized);
    const party = {
      "@context": RECORD_CONTEXT,
      "@type": "of:Party",
      "@id": uri,
      id,
      name: record.deployer,
      party_kind: ["joint counsel", "opposing counsel"].includes(record.counsel_role) ? "unknown"
        : record.counsel_role ? "person" : partyKind(record.deployer),
      roles: record.counsel_role ? ["counsel"] : ["deployer"],
      describesSameEntityAs: prior ? [prior] : undefined,
      ...provenance(record, "native-record-projection", admissionStatus(record, admissions), sourceReviewUnresolved(record, admissions))
    };
    parties.push(party);
    if (!prior) firstByName.set(normalized, uri);
  }
  return parties;
}

function buildMatterRecords(records, admissions) {
  const proceedings = [];
  const allegations = [];
  const determinations = [];

  for (const record of records) {
    const stem = recordStem(record);
    const proceedingId = `${stem}-proceeding`;
    const allegationId = `${stem}-allegation`;
    const determinationId = `${stem}-determination`;
    const legacyDisposition = determinationDisposition(record.filing_status);
    const defaultAuthorityId = authorityId(record);
    const allegationUri = ofUri("allegation", allegationId);
    const status = admissionStatus(record, admissions);
    const hasCuratedProceedings = Object.hasOwn(record.legal_graph || {}, "proceedings");
    const hasCuratedDeterminations = Object.hasOwn(record.legal_graph || {}, "determinations");
    const neutralCitation = record.neutral_citation || undefined;
    const caseSameAs = stringArray(record.case_sameAs);

    const graphDeterminations = Object.hasOwn(record.legal_graph || {}, "determinations")
      ? record.legal_graph.determinations
      : legacyDisposition
        ? [{ id: determinationId, disposition: legacyDisposition, issued_by: [defaultAuthorityId] }]
        : [];
    const determinationIds = graphDeterminations.map(item => item.id);
    const graphProceedings = Object.hasOwn(record.legal_graph || {}, "proceedings")
      ? record.legal_graph.proceedings
      : [{ id: proceedingId, heard_by: [defaultAuthorityId], determination_ids: determinationIds }];

    for (const projection of graphProceedings) {
      const heardByIds = stringArray(projection.heard_by);
      const heardBy = heardByIds.map(graphAuthorityUri);
      const jurisdiction = projectedJurisdiction(record, heardByIds, projection.jurisdiction);
      const projectedDeterminations = stringArray(projection.determination_ids).map(id => graphRecordUri("determination", id));
      const projectedPartyIds = Object.hasOwn(projection, "parties")
        ? stringArray(projection.parties)
        : record.deployer
          ? [partyId(record)]
          : [];
      // An explicit null withholds the date. The native matter date may describe a ruling.
      const filed = projection.filed_date === undefined ? record.filing_date : projection.filed_date;
      const proceeding = {
        "@context": recordContext({
          filing_date_source: "ail:filingDateSource",
          ...(projection.procedural_stage ? { procedural_stage: "ail:proceduralStage" } : {})
        }),
        "@type": "of:Proceeding",
        "@id": graphRecordUri("proceeding", projection.id),
        id: projection.id,
        title: projection.title || record.public_matter_name,
        filed_date: normalizeDate(filed),
        filing_date_source: filed || undefined,
        heardBy,
        jurisdiction,
        territorial_scope: projection.territorial_scope || jurisdiction.territorial_scope,
        institutional_scope: projection.institutional_scope || jurisdiction.institutional_scope,
        parties: projectedPartyIds.length ? projectedPartyIds.map(id => ofUri("party", id)) : undefined,
        hasAllegation: [allegationUri],
        hasDetermination: projectedDeterminations,
        ...provenance(record, hasCuratedProceedings ? "curated-legal-graph" : "legacy-record-inference", status, sourceReviewUnresolved(record, admissions)),
        ai_incident_law_record_id: record.error_id,
        matter_type: projection.matter_type || record.public_matter_type,
        filing_status: record.filing_status,
        procedural_stage: projection.procedural_stage
      };
      if (neutralCitation) proceeding.neutral_citation = neutralCitation;
      if (caseSameAs.length > 0) proceeding.describesSameEntityAs = caseSameAs;
      proceedings.push(proceeding);
    }

    allegations.push({
      "@context": recordContext(record.allegation_summary ? {
        allegation_source: { "@id": "ail:allegationSource", "@type": "@id" },
        allegation_locator: "ail:allegationLocator"
      } : {}),
      "@type": "of:Allegation",
      "@id": allegationUri,
      id: allegationId,
      // OF 0.6 requires text even for a paraphrase. Keep its compatibility copy claim-only.
      text: record.allegation_summary ?? record.error_description,
      summary: record.allegation_summary,
      asserted_by: record.allegation_speaker ?? "asserting party not identified in the indexed source fields",
      related_to: `${SITE_BASE}/incident/${stem}#ai-system`,
      related_to_party: record.deployer ? [partyUri(record)] : undefined,
      ai_system_name: record.ai_system_name,
      deployer: record.deployer,
      domain: record.domain,
      error_type: record.error_type,
      canonical_source_conflicted: record.canonical_source_conflicted,
      // The full incident narrative may describe later admissions, findings and relief.
      mitigation_gap: record.allegation_summary ? undefined : record.mitigation_gap,
      reliance_or_harm: record.allegation_summary ? undefined : record.reliance_or_harm,
      ai_incident_law_record_id: record.error_id,
      // Keep the ruling's provenance distinct from evidence of the prior assertion.
      allegation_source: record.allegation_source,
      allegation_locator: record.allegation_locator,
      ...provenance(record, "native-record-projection", status, sourceReviewUnresolved(record, admissions))
    });

    for (const projection of graphDeterminations) {
      const issuedByIds = stringArray(projection.issued_by);
      const determination = {
        "@context": RECORD_CONTEXT,
        "@type": "of:Determination",
        "@id": graphRecordUri("determination", projection.id),
        id: projection.id,
        issuedBy: issuedByIds.map(graphAuthorityUri),
        jurisdiction: projectedJurisdiction(record, issuedByIds, projection.jurisdiction),
        decides: stringArray(projection.decides || [allegationId]).map(id => graphRecordUri("allegation", id)),
        disposition: projection.disposition,
        summary: record.determination_summary,
        issued_date: normalizeDate(projection.issued_date),
        remedy: {
          status: record.filing_status,
          notes: record.remedy_summary ?? record.notes_on_resolution,
          source: record.remedy_source,
          source_locator: record.remedy_locator
        },
        notes: record.determination_summary ? undefined : record.notes_on_resolution,
        ...provenance(record, hasCuratedDeterminations ? "curated-legal-graph" : "legacy-filing-status-inference", status, sourceReviewUnresolved(record, admissions)),
        ai_incident_law_record_id: record.error_id
      };

      if (record.determination_source) {
        determination.source = record.determination_source;
        determination.source_locator = record.determination_locator;
        determination.evidence_type = "primary record";
      }

      const anchors = stringArray(record.obligation_first_anchors);
      if (anchors.length > 0) determination.anchors = anchors;
      if (neutralCitation) determination.neutral_citation = neutralCitation;
      if (caseSameAs.length > 0) determination.describesSameEntityAs = caseSameAs;

      determinations.push(determination);
    }
  }

  return { proceedings, allegations, determinations };
}

function buildTombstoneRecords(records, admissions) {
  return records.flatMap(record => (record.legal_graph?.retired_identifiers || []).map(retired => ({
    "@context": RECORD_CONTEXT,
    "@type": "of:Tombstone",
    "@id": graphRecordUri(retired.kind, retired.id),
    id: retired.id,
    deprecated: true,
    former_type: retired.former_type,
    notes: retired.reason,
    ...provenance(record, "curated-retirement", admissionStatus(record, admissions), sourceReviewUnresolved(record, admissions)),
    ai_incident_law_record_id: record.error_id
  })));
}

// Owner merge fb77023, reviewed 2026-12-21. Keep the frozen corpus and Q3 replay unchanged.
export function duplicateNotices(graph) {
  return ["Proceeding", "Allegation", "Determination"].map(type => {
    const kind = type.toLowerCase();
    const id = `aiel-2026-039-${kind}`;
    const target = graphRecordUri(kind, `aiel-2026-026-${kind}`);
    const rows = Object.values(graph).flat();
    const matches = rows.filter(row => row["@id"] === target);
    if (matches.length !== 1 || matches[0]["@type"] !== "of:" + type ||
        matches[0].ai_incident_law_record_id !== "AIEL-2026-026" ||
        rows.some(row => row.id === id || row["@id"] === graphRecordUri(kind, id))) {
      throw new Error("Invalid duplicate retirement or successor for " + id);
    }
    return {
      "@context": RECORD_CONTEXT,
      "@type": "of:Tombstone",
      "@id": graphRecordUri(kind, id),
      id, deprecated: true, former_type: "of:" + type,
      replaced_by: [target],
      projection_basis: "curated-retirement",
      asserted_by_adopter: `${SITE_BASE}/`,
      source: "https://github.com/snapsynapse/ai-incident-law/commit/fb770231c81ebeb91004a4bbdfd0f8156af25cdb",
      notes: "Duplicate AIEL-2026-039 merged into AIEL-2026-026. See CHANGELOG.md and owner commit fb77023."
    };
  });
}

async function writeJson(url, value) {
  await mkdir(new URL(".", url), { recursive: true });
  await writeFile(url, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export function historicalProjection(source, admissions) {
  const included = source.datasets.included.records;
  return {
    authorities: buildAuthorityRecords(included, admissions),
    parties: buildPartyRecords(included, admissions),
    ...buildMatterRecords(included, admissions),
    tombstones: buildTombstoneRecords(included, admissions)
  };
}

export function loadRetirementPlan() {
  return JSON.parse(readRegular(fileURLToPath(ROOT_DIR), "ops/q3-retirements.json"));
}

export function graphIndex(recordsByKind, generated) {
  const files = {};
  const counts = {};
  for (const [kind, records] of Object.entries(recordsByKind)) {
    files[kind] = kind + ".json";
    counts[kind] = records.length;
  }
  return { "@context": OF_CONTEXT, generated, files, counts };
}

async function writeRecords(recordsByKind, generated) {
  await rm(API_DIR, { recursive: true, force: true });
  await mkdir(RECORDS_DIR, { recursive: true });
  for (const dir of Object.values(COMPANION_DIRS)) {
    const companionDir = new URL(`${dir}/`, ROOT_DIR);
    await rm(companionDir, { recursive: true, force: true });
    await mkdir(companionDir, { recursive: true });
  }

  const index = graphIndex(recordsByKind, generated);
  for (const [kind, records] of Object.entries(recordsByKind)) {
    await writeJson(new URL(index.files[kind], API_DIR), {
      "@context": OF_CONTEXT,
      generated,
      [kind]: records
    });
    for (const record of records) {
      await writeJson(new URL(`${record.id}.json`, RECORDS_DIR), record);
      const companionPath = new URL(record["@id"]).pathname.replace(/^\//, "");
      await writeJson(new URL(companionPath, ROOT_DIR), record);
    }
  }

  await writeJson(new URL("index.json", API_DIR), index);
}

async function main() {
  const [source, admissions, legacyBytes] = await Promise.all([
    readFile(SOURCE_PATH, "utf8").then(JSON.parse),
    readFile(ADMISSIONS_PATH, "utf8").then(JSON.parse),
    readFile(LEGACY_ADMISSION_PATH)
  ]);
  if (hash(legacyBytes) !== LEGACY_SHA256) throw new Error("Pinned source-admission baseline bytes changed");
  const admission = validateAdmission({
    data: source,
    legacy: JSON.parse(legacyBytes),
    admissions,
    root: fileURLToPath(ROOT_DIR)
  });
  if (admission.status !== "passed") {
    throw new Error(`Source admission failed before projection:\n${admission.errors.join("\n")}`);
  }
  const graph = retireSwanson(historicalProjection(source, admissions), loadRetirementPlan());
  graph.tombstones.push(...duplicateNotices(graph));
  await writeRecords(graph, source.generated_at);
  console.log(`Built Obligation-First binding with ${graph.proceedings.length} proceedings and ${graph.tombstones.length} retirement notices.`);
}

// A macOS temporary checkout may be addressed through /var or /private/var.
if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
