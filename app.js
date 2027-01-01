(function () {
  "use strict";

  const data = window.AIEL_DATA || { datasets: {} };
  const elements = {
    statTotal: document.getElementById("statTotal"),
    statIncluded: document.getElementById("statIncluded"),
    statReview: document.getElementById("statReview"),
    statGlobal: document.getElementById("statGlobal"),
    searchInput: document.getElementById("searchInput"),
    datasetFilter: document.getElementById("datasetFilter"),
    domainFilter: document.getElementById("domainFilter"),
    typeFilter: document.getElementById("typeFilter"),
    countryFilter: document.getElementById("countryFilter"),
    reviewFilter: document.getElementById("reviewFilter"),
    sourceFilter: document.getElementById("sourceFilter"),
    resetFilters: document.getElementById("resetFilters"),
    resultCount: document.getElementById("resultCount"),
    activeFilters: document.getElementById("activeFilters"),
    cardsView: document.getElementById("cardsView"),
    tableView: document.getElementById("tableView"),
    emptyState: document.getElementById("emptyState"),
    cardViewButton: document.getElementById("cardViewButton"),
    tableViewButton: document.getElementById("tableViewButton"),
    themeToggle: document.getElementById("themeToggle"),
    generatedAtLabel: document.getElementById("generatedAtLabel"),
    datasetHealth: document.getElementById("datasetHealth"),
  };

  const state = {
    view: "cards",
    query: "",
    dataset: "all",
    domain: "all",
    type: "all",
    country: "all",
    review: "all",
    source: "all",
  };

  const datasetMeta = {
    included: { label: "Included", countLabel: "Included cases" },
    review: { label: "Review", countLabel: "Review candidates" },
    global: { label: "Global", countLabel: "Global candidates" },
  };

  const reviewFlagLabels = { no: "Not flagged", yes: "Flagged for review" };
  const sourceReviewLabels = {
    "legacy-unreviewed": "Legacy record, no admission receipt",
    "source-consistency-reviewed-changes": "Changed units reviewed",
    "not-applicable-candidate": "Candidate, not admitted",
  };
  const sourceReviewNotes = {
    "legacy-unreviewed": "No change receipt exists under the current admission contract. Earlier reviews may exist.",
    "source-consistency-reviewed-changes": "Only the changed units named in a review receipt were checked, not the whole record.",
    "not-applicable-candidate": "Review and global candidates are not admitted to the graph.",
  };

  const records = normalizeRecords(data.datasets);

  function normalizeRecords(datasets) {
    const out = [];
    Object.keys(datasets || {}).forEach((datasetKey) => {
      const bucket = datasets[datasetKey];
      (bucket.records || []).forEach((raw, index) => {
        const isIncluded = datasetKey === "included";
        const isGlobal = datasetKey === "global";
        const title =
          raw.error_title ||
          raw.candidate_title ||
          raw.translated_title ||
          raw.original_title ||
          "Untitled record";
        const id = raw.error_id || raw.candidate_id || `${datasetKey}-${index + 1}`;
        const sourceReview = isIncluded
          ? data.source_review_by_record?.[id] || {}
          : { admission_status: "not-applicable-candidate" };
        const matter = raw.public_matter_name || raw.candidate_matter || "";
        const country = raw.country || inferCountry(raw.jurisdiction || raw.candidate_matter || "");
        const domain = raw.domain || raw.region || raw.authority_type || "Unspecified";
        const type = raw.error_type || raw.event_grain || "Candidate";
        const status = raw.filing_status || raw.reason_for_review || "Candidate";
        const sourceQuality = raw.source_quality || raw.authority_type || "candidate";
        const needsReview = raw.needs_review || (isIncluded ? "no" : "yes");
        const primaryLink = raw.public_record_link || firstUrl(raw.best_available_sources || "");
        const secondaryLinks = raw.secondary_source_links || raw.best_available_sources || "";
        const description =
          raw.error_description ||
          raw.reason_for_review ||
          raw.next_verification_step ||
          "No description available.";
        const tags = splitList(raw.tags)
          .concat(splitList(raw.legal_basis))
          .concat(splitList(raw.event_grain))
          .filter(Boolean);
        const searchText = [
          id,
          title,
          raw.ai_system_name,
          raw.deployer,
          domain,
          type,
          description,
          raw.canonical_source_conflicted,
          raw.mitigation_gap,
          raw.reliance_or_harm,
          raw.public_matter_type,
          matter,
          status,
          raw.jurisdiction,
          raw.country,
          raw.region,
          raw.legal_basis,
          raw.authority_type,
          raw.remedy_type,
          raw.allegation_speaker,
          raw.allegation_summary,
          raw.determination_summary,
          raw.remedy_summary,
          raw.notes_on_resolution,
          raw.next_verification_step,
          raw.best_available_sources,
          tags.join(" "),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        out.push({
          raw,
          dataset: datasetKey,
          datasetLabel: datasetMeta[datasetKey]?.label || datasetKey,
          id,
          title,
          matter,
          country,
          domain,
          type,
          status,
          sourceQuality,
          needsReview,
          sourceReview,
          primaryLink,
          secondaryLinks,
          description,
          tags: unique(tags).slice(0, 10),
          searchText,
        });
      });
    });
    return out;
  }

  function inferCountry(text) {
    const value = String(text || "").toLowerCase();
    if (value.includes("canada") || value.includes("british columbia")) return "Canada";
    if (value.includes("australia")) return "Australia";
    if (value.includes("netherlands") || value.includes("dutch")) return "Netherlands";
    if (value.includes("france")) return "France";
    if (value.includes("italy") || value.includes("bologna")) return "Italy";
    if (value.includes("united kingdom") || value.includes("uk") || value.includes("metropolitan police")) return "United Kingdom";
    if (value.includes("federal") || value.includes("u.s.") || value.includes("united states") || value.includes("michigan")) return "United States";
    return "Unspecified";
  }

  function splitList(value) {
    return String(value || "")
      .split(/[;|]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }

  function unique(values) {
    return Array.from(new Set(values.filter(Boolean)));
  }

  function firstUrl(value) {
    return (String(value || "").match(/https?:\/\/[^\s;]+/i) || [""])[0];
  }

  function sourceUrls(value) {
    return unique(String(value || "").match(/https?:\/\/[^\s;]+/gi) || []);
  }

  function labelFromUrl(url) {
    try {
      const host = new URL(url).hostname.replace(/^www\./, "");
      return host.length > 26 ? `${host.slice(0, 24)}…` : host;
    } catch (_error) {
      return "Source";
    }
  }

  function escapeHtml(value) {
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function truncate(value, limit) {
    const text = String(value || "");
    return text.length > limit ? `${text.slice(0, limit - 1)}…` : text;
  }

  function populateSelect(select, values, allLabel) {
    const current = select.value || "all";
    select.innerHTML = "";
    select.appendChild(new Option(allLabel, "all"));
    values.forEach((value) => select.appendChild(new Option(value, value)));
    select.value = values.includes(current) ? current : "all";
  }

  function init() {
    setInitialTheme();
    updateStats();
    updateFreshnessLabel();
    populateFilters();
    bindEvents();
    render();
  }

  function setInitialTheme() {
    const dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
  }

  function updateStats() {
    elements.statTotal.textContent = records.length;
    elements.statIncluded.textContent = records.filter((r) => r.dataset === "included").length;
    elements.statReview.textContent = records.filter((r) => r.dataset === "review").length;
    elements.statGlobal.textContent = records.filter((r) => r.dataset === "global").length;
  }

  function updateFreshnessLabel() {
    elements.generatedAtLabel.textContent = formatDateLabel(data.generated_at);
    updateDatasetHealth();
  }

  function updateDatasetHealth() {
    if (!elements.datasetHealth) return;
    const ISO = /^\d{4}-\d{2}-\d{2}$/;
    const included = records.filter((r) => r.dataset === "included");
    const dates = included
      .map((r) => r.raw.last_verified_date || r.raw.last_checked_date || "")
      .filter((s) => ISO.test(s))
      .sort();
    if (!dates.length) return;
    const oldest = dates[0];
    const newest = dates[dates.length - 1];
    const today = new Date().toISOString().slice(0, 10);
    const ageDays = Math.round(
      (new Date(today + "T00:00:00Z") - new Date(oldest + "T00:00:00Z")) / 86400000,
    );
    const staleFlag = ageDays > 180 ? " ⚠️ oldest overdue" : "";
    elements.datasetHealth.textContent =
      `${included.length} included · newest ${newest} · oldest ${oldest}${staleFlag}`;
  }

  function formatDateLabel(value) {
    if (!value) {
      return "Unknown";
    }

    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }

    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    }).format(parsed);
  }

  function populateFilters() {
    populateSelect(
      elements.datasetFilter,
      ["included", "review", "global"].map((key) => datasetMeta[key].label),
      "All datasets",
    );
    populateSelect(elements.domainFilter, unique(records.map((r) => r.domain)).sort(), "All domains");
    populateSelect(elements.typeFilter, unique(records.map((r) => r.type)).sort(), "All types");
    populateSelect(elements.countryFilter, unique(records.map((r) => r.country)).sort(), "All countries");
    elements.reviewFilter.innerHTML = "";
    elements.reviewFilter.appendChild(new Option("All review flags", "all"));
    Object.entries(reviewFlagLabels).forEach(([value, label]) =>
      elements.reviewFilter.appendChild(new Option(label, value)),
    );
    populateSelect(elements.sourceFilter, unique(records.map((r) => r.sourceQuality)).sort(), "All source qualities");
  }

  function bindEvents() {
    elements.searchInput.addEventListener("input", (event) => {
      state.query = event.target.value.trim().toLowerCase();
      render();
    });

    elements.datasetFilter.addEventListener("change", (event) => {
      state.dataset = labelToDataset(event.target.value);
      render();
    });
    elements.domainFilter.addEventListener("change", (event) => {
      state.domain = event.target.value;
      render();
    });
    elements.typeFilter.addEventListener("change", (event) => {
      state.type = event.target.value;
      render();
    });
    elements.countryFilter.addEventListener("change", (event) => {
      state.country = event.target.value;
      render();
    });
    elements.reviewFilter.addEventListener("change", (event) => {
      state.review = event.target.value;
      render();
    });
    elements.sourceFilter.addEventListener("change", (event) => {
      state.source = event.target.value;
      render();
    });

    elements.resetFilters.addEventListener("click", () => {
      state.query = "";
      state.dataset = "all";
      state.domain = "all";
      state.type = "all";
      state.country = "all";
      state.review = "all";
      state.source = "all";
      elements.searchInput.value = "";
      elements.datasetFilter.value = "all";
      elements.domainFilter.value = "all";
      elements.typeFilter.value = "all";
      elements.countryFilter.value = "all";
      elements.reviewFilter.value = "all";
      elements.sourceFilter.value = "all";
      render();
    });

    elements.cardViewButton.addEventListener("click", () => setView("cards"));
    elements.tableViewButton.addEventListener("click", () => setView("table"));
    elements.themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
    });
  }

  function labelToDataset(label) {
    if (label === "Included") return "included";
    if (label === "Review") return "review";
    if (label === "Global") return "global";
    return "all";
  }

  function setView(view) {
    state.view = view;
    elements.cardViewButton.setAttribute("aria-pressed", String(view === "cards"));
    elements.tableViewButton.setAttribute("aria-pressed", String(view === "table"));
    elements.cardsView.classList.toggle("hidden", view !== "cards");
    elements.tableView.classList.toggle("hidden", view !== "table");
  }

  function getFilteredRecords() {
    const terms = state.query.split(/\s+/).filter(Boolean);
    return records.filter((record) => {
      if (state.dataset !== "all" && record.dataset !== state.dataset) return false;
      if (state.domain !== "all" && record.domain !== state.domain) return false;
      if (state.type !== "all" && record.type !== state.type) return false;
      if (state.country !== "all" && record.country !== state.country) return false;
      if (state.review !== "all" && record.needsReview !== state.review) return false;
      if (state.source !== "all" && record.sourceQuality !== state.source) return false;
      if (terms.length && !terms.every((term) => record.searchText.includes(term))) return false;
      return true;
    });
  }

  function render() {
    const filtered = getFilteredRecords();
    elements.resultCount.textContent = `Showing ${filtered.length} of ${records.length} records`;
    renderActiveFilters();
    renderCards(filtered);
    renderTable(filtered);
    elements.emptyState.classList.toggle("hidden", filtered.length !== 0);
    elements.cardsView.classList.toggle("hidden", state.view !== "cards" || filtered.length === 0);
    elements.tableView.classList.toggle("hidden", state.view !== "table" || filtered.length === 0);
  }

  function renderActiveFilters() {
    const active = [];
    if (state.query) active.push(["Search", state.query]);
    if (state.dataset !== "all") active.push(["Dataset", datasetMeta[state.dataset]?.label || state.dataset]);
    if (state.domain !== "all") active.push(["Domain", state.domain]);
    if (state.type !== "all") active.push(["Type", state.type]);
    if (state.country !== "all") active.push(["Country", state.country]);
    if (state.review !== "all") active.push(["Review flag", reviewFlagLabels[state.review] || "Not recorded"]);
    if (state.source !== "all") active.push(["Source", state.source]);

    elements.activeFilters.innerHTML = active
      .map(([key, value]) => `<span class="pill"><strong>${escapeHtml(key)}</strong>${escapeHtml(value)}</span>`)
      .join("");
  }

  function renderCards(items) {
    elements.cardsView.innerHTML = items.map(cardTemplate).join("");
  }

  function cardTemplate(record) {
    const raw = record.raw;
    const links = sourceUrls([record.primaryLink, record.secondaryLinks].filter(Boolean).join("; "));
    return `
      <article class="case-card" data-testid="card-case-${escapeHtml(record.id)}">
        <div class="card-top">
          <div>
            <div class="record-id">${escapeHtml(record.id)}</div>
            <h3>${escapeHtml(record.title)}</h3>
          </div>
          <span class="dataset-badge">${escapeHtml(record.datasetLabel)}</span>
        </div>
        <div class="case-meta">${escapeHtml(record.matter || record.status)}</div>
        <p class="case-description">${escapeHtml(record.description)}</p>
        <div class="meta-grid">
          ${metaItem("System", raw.ai_system_name || raw.authority_type || raw.event_grain || "Candidate")}
          ${metaItem(raw.counsel_role ? "Counsel" : "Deployer", raw.deployer || raw.country || "Unspecified")}
          ${metaItem("Domain", record.domain)}
          ${metaItem("Status", truncate(record.status, 80))}
          ${metaItem("Country", record.country)}
          ${metaItem("Review flag", reviewFlagLabels[record.needsReview] || "Not recorded")}
          ${metaItem("Source review", sourceReviewLabels[record.sourceReview.admission_status] || "Not recorded")}
        </div>
        <p class="case-detail"><strong>Review basis:</strong> ${escapeHtml(sourceReviewNotes[record.sourceReview.admission_status] || "Source-review metadata is unavailable; no verification is implied.")}</p>
        <p class="case-detail"><strong>Recorded dates:</strong> verification ${recordDate(raw.last_verified_date)}; check ${recordDate(raw.last_checked_date)}. These dates do not certify current legal status.</p>
        ${record.sourceReview.source_review_unresolved?.length ? `<p class="case-detail"><strong>Open review questions:</strong> ${record.sourceReview.source_review_unresolved.map(escapeHtml).join(" ")}</p>` : ""}
        ${raw.allegation_summary ? `<details class="case-detail">
          <summary>${raw.determination_summary ? "Claim, outcome and remedy" : "Claim"}</summary>
          <p><strong>Claim by ${escapeHtml(raw.allegation_speaker)}</strong> ${escapeHtml(raw.allegation_summary)}</p>
          ${raw.determination_summary ? `<p><strong>Outcome</strong> ${escapeHtml(raw.determination_summary)}</p>` : ""}
          ${raw.remedy_summary ? `<p><strong>Remedy</strong> ${escapeHtml(raw.remedy_summary)}</p>` : ""}
        </details>` : ""}
        ${raw.mitigation_gap ? `<p class="case-detail"><strong>Mitigation gap:</strong> ${escapeHtml(raw.mitigation_gap)}</p>` : ""}
        ${raw.next_verification_step ? `<p class="case-detail"><strong>Next verification:</strong> ${escapeHtml(raw.next_verification_step)}</p>` : ""}
        <div class="tags">${record.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
        <div class="links">
          ${links
            .slice(0, 5)
            .map(
              (url, index) =>
                `<a class="source-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" data-testid="link-source-${escapeHtml(record.id)}-${index}">${escapeHtml(index === 0 ? "Primary / best source" : labelFromUrl(url))}</a>`,
            )
            .join("")}
        </div>
        ${anchorLinks(raw.obligation_first_anchors)}
      </article>
    `;
  }

  function anchorLinks(anchors) {
    if (!anchors || !anchors.length) return "";
    const categoryPages = {
      "human-oversight": "Human Oversight",
      "bias-prevention": "Bias & Discrimination Prevention",
      explainability: "Explainability",
    };
    const items = anchors.map((id) => {
      let url;
      try { url = new URL(id); } catch { return ""; }
      if (url.protocol !== "https:") return "";
      const slug = url.hostname === "everyailaw.com"
        ? url.pathname.match(/^\/obligation-category\/([a-z0-9-]+)\.json$/)?.[1]
        : null;
      const knownCategory = slug && Object.hasOwn(categoryPages, slug);
      const label = knownCategory ? categoryPages[slug] : "Graph record (JSON)";
      // Human navigation differs from the category's stable machine identifier.
      // Unknown anchors keep their original destination rather than guessing a route.
      const humanUrl = knownCategory ? `https://everyailaw.com/obligation/${slug}/` : url.href;
      return `<a class="of-anchor-link" href="${escapeHtml(humanUrl)}" data-anchor-id="${escapeHtml(id)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`;
    });
    return `<div class="of-anchors"><span class="of-anchor-label">Related categories, not specific duties:</span>${items.join("")}</div>`;
  }

  function recordDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return "Not recorded";
    return `<time datetime="${value}">${value}</time>`;
  }

  function metaItem(label, value) {
    return `<div class="meta-item"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value || "Unspecified")}</strong></div>`;
  }

  function renderTable(items) {
    elements.tableView.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Dataset</th>
            <th>Domain</th>
            <th>Country</th>
            <th>Status</th>
            <th>Source review</th>
            <th>Recorded dates</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (record) => `
                <tr data-testid="row-case-${escapeHtml(record.id)}">
                  <td>${escapeHtml(record.id)}</td>
                  <td><strong>${escapeHtml(record.title)}</strong><br><span class="case-meta">${escapeHtml(record.matter)}</span></td>
                  <td>${escapeHtml(record.datasetLabel)}</td>
                  <td>${escapeHtml(record.domain)}</td>
                  <td>${escapeHtml(record.country)}</td>
                  <td>${escapeHtml(truncate(record.status, 110))}</td>
                  <td>${escapeHtml(sourceReviewLabels[record.sourceReview.admission_status] || "Not recorded")}</td>
                  <td>Verification: ${recordDate(record.raw.last_verified_date)}<br>Check: ${recordDate(record.raw.last_checked_date)}</td>
                  <td>${
                    record.primaryLink
                      ? `<a href="${escapeHtml(record.primaryLink)}" target="_blank" rel="noopener noreferrer">Open</a>`
                      : "—"
                  }</td>
                </tr>
              `,
            )
            .join("")}
        </tbody>
      </table>
    `;
  }

  init();
})();
