# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-31

Keep allegations distinct from findings. For 65 allegations, read the editorial account in summary. The former text copy is removed from all three representations. Six held mappings and twelve dependent links remain outside source acceptance. Moffatt stays a searchable boundary example, Matos a methodology example and Swanson a historical lead. Five proceedings omit unsupported initiation dates and their source strings. Allow either field to be absent. Read inferred dispositions separately from the relief summaries in Wise and CVTEK. No independent finding follows from a status label. See [migration and edition limits](RELEASE_NOTES-v1.0.0.md).

## [Unreleased]

### Fixed
- Corrected the outcome in Torres Campos v. Munoz (AIEL-2026-032). The court
  affirmed the family court order and separately sanctioned counsel $5,000.
  The March 13 modification left the judgment unchanged. The record now
  distinguishes counsel’s use of AI tools from uncertain attribution of the
  fictitious citations. Confidence is medium. The [retained opinion and
  modification](data/admission/raw/aiel-2026-032/campos-modifying-order.txt)
  support the correction. The original verification date is unchanged.

### Added
- Documentation of what evidence must exist before a proceeding, allegation or
  determination connects to an obligation represented by a RUML rulemap
  ([docs/ruml-adjudicative-evidence.md](docs/ruml-adjudicative-evidence.md)). It uses a wholly
  synthetic example, including a negative case where a true RUML result produces no
  Determination. No records, sources or dates changed.
- Publication evidence for 0.4.5: npm, MCP Registry, GitHub tag and GitHub Release
  observations under `design/provider-evidence/`, the published MCP snapshot, and
  `design/publication-state.json` updated to the verified 0.4.5 state.

### Changed
- `SECURITY.md` routes reports to GitHub private vulnerability reporting, now enabled.
- `agents.json` and README state that the root `mcp.json` works only from a repository
  checkout; published installs use the pinned command in `.well-known/mcp.json`.

### Removed
- `archive/`, an unlinked pre-rename prototype of the site that was still publicly served.
- `PROJECT_CONTEXT.md`, a local agent-skill context file, from version control (now ignored).

## [0.4.5] - 2026-11-24

### Added
- Reviewed npm publish workflow (`.github/workflows/publish-npm-reviewed.yml`) using npm
  OIDC trusted publishing, bound to the protected `npm-publish` environment. A rerun against
  an already-published version verifies the registry artifact and does not publish again.
  0.4.4 was published to npm through this workflow. Operating notes in
  `ops/npm-trusted-publishing.md`.
- Publication evidence for 0.4.4: npm, MCP Registry, GitHub tag and GitHub Release
  observations under `design/provider-evidence/`, the published MCP snapshot, and
  `design/publication-state.json` updated to the verified 0.4.4 state.

### Changed
- Post-freeze record corrections from PRs #24 to #28, each grounded in retained source bytes
  under `data/admission/raw/` with an accepted receipt. Included records with receipts rise
  from 13 to 24, and `legacy-unreviewed` included records fall from 59 to 48. These
  corrections change record content without changing `generated_at` or record dates.
  - #24: AIEL-2025-016 (Woodruff), docket corrected and the pending appeal documented.
  - #25: AIEL-2025-018 (Mobley v. Workday), November 2026 discovery ruling documented.
  - #26: AIEL-2024-010 (SafeRent) and AIEL-2024-014 (Williams), settlement outcomes grounded
    in the filed orders.
  - #27: AIEL-2026-022, AIEL-2026-035, AIEL-2026-047 and AIEL-2026-058, order-level sanctions
    and appellate history corrected.
  - #28: AIEL-2025-004, AIEL-2026-020, AIEL-2026-032, AIEL-2026-034, AIEL-2026-042 and
    AIEL-2026-049, corrected from filed court records and conference results.
- Documentation pass for the frozen state: corrected admission counts, version references,
  freeze wording across README, llms.txt, agents.json, MCP descriptions and site pages.
- Assistant guide 0.1.4 states the freeze and that record age is not source verification;
  both packaged copies and manifests are rebound. Its human review date is unchanged.
- MCP server instructions, the `get_staleness_report` description, `server.json` and
  `.well-known/mcp.json` state the frozen snapshot. `parties.json` is listed as a static
  endpoint.

### Fixed
- README and `docs/data-schema.md` links now use repository-relative paths. They pointed at
  an absolute local checkout path, so they were broken on GitHub.
- Command instructions in `ops/CROSS-REPO-MITIGATION-2026-09-14.md` and
  `ops/MATTER-MONITOR-PILOT.md` name the checkout root instead of an absolute local path.

## [0.4.4] - 2026-11-19

### Changed
- Bump the package patch version and assistant guide to 0.1.3. The guide now explains
  `admission_status` and `source_review_unresolved` while retaining its prior human
  review date.
- Corpus frozen by owner decision on 2026-11-18. The README, site pages, `llms.txt`,
  CONTRIBUTING and the record-correction issue template disclose the frozen state publicly;
  correction and source-challenge routes stay open while routine new-record curation is
  dormant. The weekly scheduled run of the source-link workflow was removed, leaving manual
  dispatch only, and a workflow-invariant test pins its absence.

### Added
- The MCP dataset tools now report `admission_status`, and `source_review_unresolved` where
  a receipt left questions open, matching what the graph tools already disclosed. Previously
  `get_record` served `confidence_score` and `source_quality` for a frozen pre-contract
  record while withholding that its fields had never been reviewed against retained source
  bytes, which `get_obligation_first_record` disclosed one call away. At this release 59 of
  the 72 included records were `legacy-unreviewed` and 55 of those read `confidence_score`
  high, so the omission sat exactly where it mattered. Review and global candidates report
  `not-applicable-candidate` rather than a null, because only included records are exported.
  Three `test:mcp` cases pin the parity, the coverage and the presence of the field in
  compact listings.
- Four records from a sweep of the 2 - 22 September 2026 gap, each verified against a
  court-published or RECAP original rather than the discovery tracker: **AIEL-2026-070**
  Tiekert v. Village of Mamaroneck (S.D.N.Y., ChatGPT admitted, $500 to the court, ethics
  CLE, and a standing certification duty on any future filing in which counsel uses GenAI -
  the corpus's first forward-looking disclosure remedy); **AIEL-2026-071** Douglas v.
  Deutsche Bank (D.C. Ct. App., counsel admitted using "Google's generative artificial
  intelligence search tool", four nonexistent cases, brief stricken, Disciplinary Counsel
  referral, and a referral of the court's own sanctions authority to its Rules Committee);
  **AIEL-2026-072** Beus Gilbert PLLC v. BYU (D. Utah, four AI tools named in one matter -
  ClearBrief, Claude, ChatGPT and Gemini - with penalties of $2,000 and $1,000 severally
  against two attorneys); **AIEL-2026-073** Cole v. Hobby Town Unlimited (C.D. Ill.,
  hallucinated citations embedded in a reusable AI-built motion template, $1,000 fine and
  ARDC self-report).
- Four candidates from the same sweep, each verified against its order but held on sourcing
  alone and carrying no source URL: **AIEL-GLOB-023** Gadiya v. Union of India (2026 INSC
  947, the Supreme Court finding in its own voice that a customs officer's Order-in-Original
  relied on AI-hallucinated precedent, penalty of Rs 425.28 crore set aside);
  **AIEL-GLOB-024** Dey v Minister for Immigration and Citizenship (No 2) ([2026]
  FedCFamC2G 1799, eleven admitted hallucinated authorities, $9,600 personal costs, and a
  refusal to refer the practitioner to the regulator that departs from AIEL-GLOB-020);
  **AIEL-CAND-033** Asiedu v. Eastlund (Minn. Ct. App., $2,341.25 fee-shift);
  **AIEL-CAND-034** State ex rel. Schnell v. Richardson (Mo. Ct. App., $1,750 in fees to the
  opposing parties, with the panel disclaiming any sanction for AI use as such).
- Mirror provenance in the source-admission contract. A receipt records where retained bytes
  came from and is not a citable source, so it may bind evidence obtained from a discovery
  mirror when no issuing-body copy is reachable. Three conditions are enforced by
  `test:admission-policy`: the evidence carries a `provenance_note`, the record carries no
  source URL in any of the three dataset fields, and the receipt's `unresolved` list records
  the gap. The tracker remains barred from every dataset source field in every bucket.
- Scope inventory 1.2.0 registers three court institutions and the `us-dc` territorial
  identity. The reviewed baseline diff is additive: 36 claims added, none removed or changed.
- `jurisdictionRef` now maps the District of Columbia to `us-dc`. It previously fell through
  every state test and the federal-body test alike, so a D.C. matter would have projected an
  empty territorial scope.
- AIEL-2026-069, In re Brian E. Mitchell (USPTO OED Proceeding No. D2026-16), promoted from
  review candidate AIEL-CAND-031 on the steward decision of 2026-09-22. The final order
  establishes that the respondent used one generative AI tool to draft proposed claim
  constructions and a second to review them, that the AI-generated citations to the patent's
  intrinsic record did not exist or were inaccurately attributed, and that the USPTO publicly
  reprimanded him under 37 C.F.R. sections 11.101, 11.103, 11.804(c) and 11.804(d). Admitted
  notwithstanding the district court's decision not to sanction, under the outcome-valence
  rule. The order names neither AI tool and establishes no proceeding or incident date, so
  none is recorded; the promotion carries `last_checked_date`, not Verified freshness.
- Receipt supersession in the source-admission contract. Promoting a candidate removes its
  native record while its accepted receipt must stay in the inventory, which the contract
  previously had no way to express: keeping the receipt failed as a reference to a missing
  record, and dropping it failed as a receipt dropped to restore legacy status. A receipt may
  now declare `supersedes`, naming the candidate receipt it replaces. The checker requires the
  superseding record to exist, refuses self-supersession, an absent target, a target whose
  record is still present, and two receipts claiming the same target; the superseded receipt
  stays as frozen history and `supersedes` is inside the review-packet digest. Four regression
  tests cover the accepted path and each refusal. Contract in ops/SOURCE-ADMISSION.md.
- Scope inventory 1.1.0 registers `U.S. Patent and Trademark Office` as an institutional
  identity, evidenced by the retained final order. The reviewed baseline diff is additive:
  ten claims added, none removed or changed. Recorded in docs/SCOPE-CONTRACT.md.

### Fixed
- The search-audit XML entity decoder in `check:search` and `check:production-search` now
  uses the upstream v7 single-pass decoder: all five XML entities plus numeric references,
  decoded text is never decoded again, invalid code points stay encoded, and surrounding
  whitespace is trimmed. A workflow-invariant test pins the behaviour.
- Fail-closed boundaries. The Obligation-First checker wrappers exit nonzero when the checker
  fails to complete instead of reporting success; the MCP server rejects malformed requests
  and oversized frames and resolves only its own tool handlers; the matter-monitor fetch
  reserves request budget on every redirect hop; and `check:production-search` restricts
  requests to the approved origin under request, redirect, body, sitemap and page limits.
  Covered by new checker-wrapper, MCP, matter-monitor and production-search-boundary tests.
- Discard the remainder of an oversized MCP request frame across stdin chunks, so a
  trailing suffix cannot be dispatched as a separate request.
- Restore discovery leads from a completed matter-monitor source checkpoint on resume.
- Phone-width layout. The page scrolled horizontally below 980px because the filter controls
  carried `min-width: auto` sized to their longest option text and the results track shared
  the same min-content behaviour. Measured on the deployed page after the fix: scrollWidth
  equals clientWidth at 375px.
- OpenGraph and Twitter card metadata, absent although `imgs/og.png` was already served, so a
  shared link produced no preview card.
- sitemap.xml declared only the root at a lastmod of 2026-08-18. The three HTML documentation
  pages are now declared and each carries the canonical link the search contract requires.

## [0.4.3] - 2026-09-12

- Correct package-facing publication guidance so immutable npm artifacts do not claim a different published version or infer delivery from source state.
- Exclude mutable hosted publication observations from npm packages and verify the packed README defers delivery claims to canonical provider evidence.

## [0.4.2] - 2026-09-08

### Added
- Source-admission contract. `data/admission/legacy.json` freezes the 115 native records at merged commit 8d8c791 as legacy-unreviewed. Any new record or changed field now requires a receipt in `data/admission/receipts.json` that binds before/after digests, retained primary-source bytes under `data/admission/raw/`, exact identity and support excerpts, reviewer actor and decision, and an explicit unresolved list. `npm run check:admission` gates `check`, `build:of` and `prepack`; 22 positive and negative tests cover wrong-document, self-generated, complaint-as-order, stale-bytes, missing-source, dropped-translation, source-silent AI attribution and agent-renewed Verified cases. Contract in ops/SOURCE-ADMISSION.md.
- Publication-state check (`npm run check:publication-state`). README and discovery install commands exact-pin the verified published 0.4.1 artifact and the guide manifest no longer anchors an unpublished release; retained provider observations live under `design/`.
- Generated graph records carry `projection_basis` (curated versus legacy-inference paths) and `admission_status`, plus `source_review_unresolved` when a receipt lists open questions.
- Review candidate AIEL-CAND-031, In re Brian E. Mitchell (USPTO OED Proceeding No. D2026-16), prepared from the retained official final order and held pending steward admission.
- Review candidate AIEL-CAND-032, In re Anthony Matos (USPTO OED Proceeding No. D2025-13), prepared from the retained official final order. Held with a recommendation not to promote: the order records the respondent's denial of AI drafting and adopts an internet-search mechanism for the fabricated citations, so criterion 1 fails under the competing-mechanism bound unless a steward decides otherwise.
- Deterministic temporal checks over the generated projection (`npm run check:of-temporal`): a Determination may not precede its Proceeding's filing date, a vacating Determination may not precede the one it vacates, and no projected date may be later than the build date. Pairs with missing or partial dates are reported as unknown, never substituted.
- Legal-graph traversal fixtures (`npm run test:of-traversal`) from selected Determinations and Allegations through category anchors to expected obligations, with curated, inferred, missing and conflicted evidence states asserted explicitly.

### Changed
- CI checks out the Obligation-First validator at the reviewed correction commit af66a28 and passes a committed base SHA to source admission.
- INTENT.md and ROADMAP.md review metadata reconciled: the 2026-08-19 criterion decisions are recorded as the last review, the pending Moffatt attribution question is named as the next criterion challenge, and delivered methodology, correction-template and changelog items are marked done.
- MCP initialization and discovery now explain the bundled-snapshot boundary, Checked versus Verified dates, source IDs versus generated graph IDs, candidate buckets, procedural-status limits, obligation-category anchors, and explicit error handling consistently.
- The npm package now includes and verifies the Obligation-First naming-profile manifest alongside the canonical profile.
- Curated proceeding projections may override the display record's matter type and inferred deployer Party. An explicit empty `parties` array makes no proceeding-party assertion and does not claim a complete participant list.

### Fixed
- AIEL-2024-001 (Moffatt v. Air Canada): primary source moved from the CanLII aggregator to the tribunal's retained final decision, the award corrected to the decision's C$812.02 total, an unsupported obligation anchor and filing date removed, and the chatbot's technical nature qualified as not established in the decision. The aggregator-primary baseline is now zero.
- AIEL-2026-020 (CNN v. Perplexity): primary link identified as the RECAP complaint with corrected source roles.
- AIEL-2024-015 (Parks v. McCormac): docket number corrected to No. 2:21-cv-04021 (D.N.J.); status corrected from pending to settled on the court's 2024-07-09 termination order and the filed $300,000 settlement agreement; the unsupported Clearview AI attribution replaced with the search route the warrant affidavit describes and the software maker named in the pleadings; primary source moved from the ACLU case page to the court order; curated legal-graph projection added. `needs_review` set: no entered dismissal order was located and the filing date remains unsourced.
- AIEL-2024-017 (Murphy v. EssilorLuxottica): primary source moved from a media-hosted petition copy to the court-hosted S.D. Tex. remand order, with the memorandum and recommendation that recounts the AI allegation retained as evidence; removal and remand chronology recorded. Status stays pending; post-remand state docket unobserved.
- Retained raw source evidence is exempt from Git whitespace normalization so publisher bytes hash stably.
- Correct the naming-profile manifest's profile identity, supported Obligation-First range, byte count, and SHA-256 while retaining the prior verified release timestamp for the unchanged profile bytes.
- Distinguish AIEL-2023-002's source events: the native June 22, 2023 date is identified as the sanctions opinion and order filing date; the generated federal proceeding uses the exact February 22, 2022 removal date; and the determination now carries the June 22, 2023 issuance date.
- Preserve AIEL-2023-002's stable identifiers and source-supported sanctions respondents without projecting the AI deployer Party as an unqualified party to the underlying federal action. The record's September 1, 2026 Verified date is unchanged.

## [0.4.1] - 2026-09-07

### Changed
- Package the current reviewed corpus and generated Obligation-First projection, including source corrections and records added after v0.4.0.
- Add adopter-owned scope inventories and exact continuity baselines before fingerprint verification or rewrite. Recognition remains independent from coverage; unknown does not mean zero.
- Pin repository federation validation to the released Obligation-First v0.6.5 evaluator. That external checker verifies the package; it is not bundled into the MCP package.
- Add bounded source monitoring and record-age diagnostics. They preserve review findings and surface failures without changing admission, legal outcomes, or verification dates automatically.


## [0.4.0] - 2026-08-20

### Changed
- Record admission criteria now settle jurisdiction and language. The `global` bucket is review for non-US matters, a staging queue rather than a publication destination; the four criteria are the only test and jurisdiction is not among them; and source language does not block admission, bounded by quoting the operative language in the original with an English rendering and recording the language as a tag.
- Record admission criteria now settle AI attribution: criterion 1 is satisfied when the primary source itself discusses AI in connection with the defect, whether as a finding, an observation of hallmarks, a hedged surmise, or a recounted party explanation. Bounded by requiring the discussion to appear in the source rather than being supplied by third-party inference, and by excluding matters where the source establishes a competing non-AI mechanism. Admitted records carry an explicit attribution qualifier, the `attribution-not-determined` tag, and a confidence cap. Documented in INTENT.md and on the public methodology page.
- Record admission criteria now settle outcome valence: a matter is admitted on the established AI-attributable defect, not on the severity of the consequence the tribunal attached to it. Rulings that decline to sanction or decline to exclude are admissible and record the outcome in `filing_status` and `reliance_or_harm`. Matters where AI use is established but no defect was found are not admissible. Documented in INTENT.md and on the public methodology page. This widens the criteria, so no existing record loses admission and no dataset version bump is required.

### Fixed
- Light-theme muted and metadata text now meet WCAG 2.1 AA contrast on
  the site backgrounds used by the homepage and all three documentation pages.
- Repository lifecycle conformance now covers the complete ignore baseline, a
  processed historical handoff, explicit crawler policy, and a reviewed GitHub
  desired-state contract.
- The GuideCheck trust surface now applies to the 0.4.x package line and ships
  byte-identical root and well-known guides plus hash-bound manifest fallbacks.
- Release verification now includes a repository-owned packed-consumer eval
  with isolated npm cache ownership, installed-artifact trust checks, and MCP
  initialization. GuideCheck release URLs and package applicability derive
  from `package.json`, with a negative cross-version regression test.
- Filed complaints no longer generate false `of:Determination` records. The two previously published Determination IRIs resolve as continuity-preserving Tombstones.
- Six composite Authority identifiers that conflated separate courts, agencies, or procedural stages now resolve as Tombstones. Their source matters project distinct Authorities with explicit `heardBy` and `issuedBy` relations.

### Added
- An accessibility regression workflow and release checklist gate for the four
  public HTML routes.
- A URL-preserving staged plan for migrating GitHub Pages from the repository
  root to `/docs` without changing the live Pages source in this tranche.
- Source-rigor regression tests: no new record may cite an aggregator as its primary source (the four pre-rule records are held as a shrinking named baseline), and the discovery tracker may not appear as a source in any field of any bucket.
- ROADMAP.md now tracks outstanding source gaps, access blockers, known coverage gaps, and curation cadence, so the backlog survives independently of maintainer tooling.
- AIEL-2026-065 (Raad van Discipline 's-Hertogenbosch, ECLI:NL:TADRSHE:2026:93), promoted from the global bucket as the first record admitted on a non-English primary source.
- AIEL-2026-064 (Fuselier v. Riscassi, S.D. Miss.), the corpus's first record admitted on undetermined AI attribution and its first involving passive exposure to an AI-generated search summary rather than use of an AI legal-research tool.
- Curated `legal_graph` source projections for multi-body and unresolved matters, with validation for distinct Authority identity, proceeding and Determination references, and reviewed identifier retirement.
- Regression coverage for unresolved filed matters, retired identifiers, distinct procedural-stage Authorities, and source-verified issuer/date relations.
- Tombstone discovery and retrieval across the static API manifests, language-model index, and MCP `get_obligation_first_record` tool.
- Negative-path source-contract tests for composite Authorities, undeclared graph references, malformed retirements, duplicate projection IDs, and projections outside the admitted dataset.

## [0.3.0] - 2026-08-04

Obligation-First v0.6 adopter, source-rigor, and drift-prevention release. This is a minor release because the pre-1.0 public projection contract changes materially.

### Fixed
- Migrated all 278 published Obligation-First records to the released v0.6.0 schemas and naming profile, including typed jurisdictions, valid Authority organization classes, and explicit native identifiers.
- Added explicit `of:Party` records for deployers and kept litigants and other proceeding participants distinct from adjudicating Authorities.
- Broad AI Incident Law anchors now resolve to EveryAILaw `of:ObligationCategory` records instead of legacy category-shaped `of:Obligation` paths. Concrete `of:Obligation` anchors remain available when a matter has a defensible nexus to the specific Term that creates the duty.
- Generated Obligation-First records and the naming profile now use the canonical JSON-LD context document at `https://obligationfirst.org/v1/context.jsonld`.

### Removed
- `AIEL-2026-039` retired. It duplicated `AIEL-2026-026` — the same Rule 11 sanctions opinion, same docket (`1:24-cv-08705-JLR-GWG`), same date, same $2,500 sanction, same attorney, same source document. The two records were merged into `AIEL-2026-026`, which carries the merged tag set and a note recording the merge. The identifier is retired and will not be reused; its generated Obligation-First artifacts were removed.

### Changed
- The canonical CI entrypoint now fails closed over build output, the complete validation suite, Obligation-First compatibility and fingerprints, workflow invariants, and patch cleanliness.
- Generated Obligation-First artifacts are byte-deterministic across UTC and America/Denver, and MCP transport tests cover the 65,535, 65,536, and 65,537 byte framing boundary.
- `AIEL-CAND-004` now identifies the verified Oready GAO decision sequence
  (`B-423524.2`, `B-423649`, `B-423650`, `B-423670`, and `B-423670.2`) and cites
  the two primary GAO decisions instead of secondary commentary.
- `AIEL-2025-007` now cites the verified RECAP copy of the Buchanan v. Vuori
  sanctions order after its Berkeley mirror returned HTTP 404.
- CI sets `CHECK_OF_REQUIRED=1` so the Obligation-First compatibility step fails
  instead of silently skipping when its deliberately checked-out shared checker is absent.
- Every remaining record now cites an original source: the 30 records that still pointed at a third-party tracker (`AIEL-2026-021` through `AIEL-2026-050`) were repointed to court, tribunal, and agency publications, each verified by fetching the document and matching its caption, docket number, and filed date. **No tracker URL remains anywhere in the dataset.** Sources resolved through CourtListener RECAP (18), govinfo (3), and the issuing court's own site (8: Ohio's Reporter of Decisions, the Oklahoma State Courts Network, the Sixth and Tenth Circuits, California's opinion archive and unpublished-opinion path, the Illinois Courts resource store, the New York Official Reports, and the Alabama Appellate Courts public portal).
- Record metadata corrected from the retrieved originals: docket numbers added for `AIEL-2026-034` (2:25-cv-01260-CJB-EJD) and `AIEL-2026-042` (1:24-cv-01918-JRO-MJD); official citations added for `AIEL-2026-027` (No. SC-2025-0106) and `AIEL-2026-044` (2026 NY Slip Op 00040, Docket No. CV-23-0713); docket and unpublished status added for `AIEL-2026-049` (No. B329314).
- `WWW_REQUIRED_HOSTS` gained `oscn.net` and `opn.ca6.uscourts.gov`. The Oklahoma entry matters most: its bare host answers HTTP 200 with a generic ~6 KB landing page rather than the requested document, so a status-code-only link check passes while the content is silently gone.
- Source policy: records cite original court, tribunal, and agency publications only. Third-party trackers and their storage mirrors are no longer citable, including as secondary sources. Tracker URLs have been stripped from every `secondary_source_links` and `best_available_sources` field, and the three records added earlier in this cycle were repointed to verified original sources (CourtListener RECAP for the bankruptcy opinion, courts.ca.gov for the California opinion, media.ca11.uscourts.gov for the Eleventh Circuit opinion).
- `scripts/url-policy.mjs` gained `WWW_REQUIRED_HOSTS`, a narrow carve-out to bare-domain normalization for hosts whose bare domain provably does not serve. Two entries, both verified 2026-07-24: `damiencharlotin.com` (bare returns HTTP 400 from a Django host check) and `gasupreme.us` (bare fails TLS with a certificate hostname mismatch). Links already written bare against such a host are repaired to the `www` form rather than left dead.
- Advertised the methodology page in public docs and agent-facing metadata.
- Advertised the assistant guide in public docs and agent-facing metadata.
- Added homepage and MCP discovery links for the assistant guide and trust-boundary note.
- Added `.nojekyll` so GitHub Pages serves `.well-known/` discovery files.
- Tightened the pull request checklist to include the full `npm run check` pipeline.
- Corrected the submission page issue-template link to use the existing record-correction template.

### Added
- A reviewed Obligation-First structural fingerprint, build-determinism tests, workflow-invariant tests, and a committed npm lockfile required by the `npm ci` CI contract.
- Data validation now rejects duplicate primary-source URLs and reuse of retired
  record identifier `AIEL-2026-039`, with a warning for exact matter-name/date matches.
- `build:of` now prunes stale companion artifacts before regenerating them, with
  regression coverage for retired-record orphans.
- A scheduled, content-aware primary-source link checker distinguishes PDF and OSCN
  opinion payloads from HTTP-200 error pages while documenting verified bot-filtered hosts.
- Four further included records from the 2026 gap sweep, each verified against an original source: `AIEL-2026-054` (Payne v. State, Ga. — prosecutor's AI-drafted proposed order put fabricated citations into a judge's signed ruling; six-month suspension from the court), `AIEL-2026-055` (Withers v. City of Aberdeen, N.D. Miss. — both sides' counsel used separate AI tools; two pro hac vice revocations, two-year district bars, $8,000 in fines, three bar referrals), `AIEL-2026-056` (Cartagena v. Dixon, S.D.N.Y. — counsel blamed LexisNexis Protégé and the vendor denied he had access), `AIEL-2026-057` (CVTEK, LLC, GAO — Westlaw CoCounsel citations in a bid protest; extends the corpus into federal procurement adjudication).
- `AIEL-GLOB-015` (Mazaheri v Law Society of Ontario) and three review candidates: `AIEL-CAND-019` (SNV Aviation, Delhi HC — judge's own judgment stayed, AI use expressly not determined), `AIEL-CAND-020` (Henry County Schools, Ga. Ct. App.), `AIEL-CAND-021` (ARIH Québec, 2026 QCCS 1360 — arbitral award annulled because the arbitrator's reasoning rested entirely on hallucinated authorities; held in review pending a citable original source).
- Three included records from the July 2026 sweep, each verified against its primary order: `AIEL-2026-051` (In re Rosslyn2016, Bankr. S.D. Tex. — Westlaw Precision named and admitted, generative-AI CLE, $29,877 fee award, civil contempt), `AIEL-2026-052` (Del Biaggio v. Bansen, Cal. Ct. App. 1st Dist. — published, $1,500 appellate sanction, State Bar referral), `AIEL-2026-053` (Akerlund v. Atlas Air, 11th Cir. — published, disciplinary referral, sixteen hallucinated citations across two filings).
- `AIEL-GLOB-014` (Pooja Ramesh Singh v. Jammu and Kashmir Bank, Supreme Court of India, 2026 INSC 668): the corpus's first adjudicator-side matter, where the fabricated citations originated in the tribunal's own judgment rather than in counsel's filings.
- Two review candidates: `AIEL-CAND-017` (Mullins v. Duquesne — Claude disclosed and use held not sanctionable; a limiting precedent the current schema has no clean slot for) and `AIEL-CAND-018` (M J Molawa, South African Labour Court — non-existent citations confirmed, AI attribution expressly left undetermined).
- Public methodology page documenting corpus scope, admission criteria, source policy, freshness handling, and exclusions.
- GuideCheck assistant guide for bounded maintainer and query workflows, with local byte-profile and section validation.

## [0.2.1] - 2026-07-25

### Added
- `npm run check:of` now delegates to obligation-first's shared `check-adopter-of-version.mjs` instead of carrying its own copy of the version-comparison rule. This repo had the portfolio's only version pin; EveryAILaw and PubLedge now run the same check against the same implementation.

### Changed
- The naming profile declares `obligation-first >=0.4.0 <0.6.0` (profile 1.1.0) rather than pinning `0.4.x`. obligation-first 0.5.0 added ranged `appliesTo` precisely so an adopter that uses nothing new in a release stops having to move in lockstep with it. This repo publishes no `ObligationCategory` records, so it rides 0.5.0 unchanged.

### Removed
- The dangling `obligation_first_anchors` entry on `AIEL-2026-020` (CNN v. Perplexity), which pointed at `https://everyailaw.com/obligation/content-rights.json` — a record that has never existed in EveryAILaw's source or export. It resolved to nothing and was the single unresolved edge in the cross-repo anchor graph. Nothing recoverable is lost: the record's tags already carry copyright, content-reproduction, and hallucinated-attribution. If content rights should become a real EveryAILaw obligation category, add it there and restore the anchor.

## [0.2.0] - 2026-06-02

### Added
- `get_staleness_report` MCP tool and `npm run report:staleness` CLI: rank records by verification age to surface matters overdue for re-verification. Advertised in `agents.json` and `.well-known/mcp.json`.
- `llms.txt` at the site root for LLM and agent discovery, linking the dataset, Obligation-First API, agent discovery files, and PAICE legal-graph siblings.
- Freshness gate in `validate-data.mjs`: validation now fails if `generated_at` lags behind the newest record `last_verified_date` / `last_checked_date`.

### Changed
- `generated_at` is now derived automatically at build time from the newest record verification date, so the public freshness stamp tracks the data and can no longer go stale by hand. The fix propagates through the generated Obligation-First binding.

### Fixed
- Corrected the public freshness stamp, which had lagged 41 days behind the corpus.
- Corrected the canonical domain in `INTENT.md` from `aiincidentlaw.com` to `aiincidentlaw.org`.

## [0.1.0] - 2026-05-30

### Added
- Hardened URL-field parsing for source data so validation rejects malformed URL text instead of extracting only URL-looking substrings.
- Shared maintainer URL policy for build and validation, including single-URL enforcement for `public_record_link` and semicolon-list enforcement for secondary source fields.
- URL-policy regression coverage for normalization, bypass attempts, malformed schemes, credentials, encoded and raw control characters, and representative existing corpus URLs.
- No-dependency URL-policy pipeline eval that runs malformed-source fixtures through the real build and validation scripts in temporary directories.

[Unreleased]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.5...HEAD
[0.4.5]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.4...v0.4.5
[0.4.4]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.3...v0.4.4
[0.4.3]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.2...v0.4.3
[0.4.2]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.1...v0.4.2
[0.4.1]: https://github.com/snapsynapse/ai-incident-law/compare/v0.4.0...v0.4.1
[0.4.0]: https://github.com/snapsynapse/ai-incident-law/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/snapsynapse/ai-incident-law/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/snapsynapse/ai-incident-law/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/snapsynapse/ai-incident-law/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/snapsynapse/ai-incident-law/releases/tag/v0.1.0
