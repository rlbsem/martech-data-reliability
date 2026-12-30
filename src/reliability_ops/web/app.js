const $ = (s) => document.querySelector(s);
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = String(text);
  if (cls) n.className = cls;
  return n;
};

let data;
let view = "overview";
let selected;
let loadVersion = 0;

const money = (c) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: data?.currency || "USD",
  }).format(c / 100);

function tag(text, tone = "neutral") {
  return el("span", text, "tag tag-" + tone);
}

function stateText(text, tone = "neutral") {
  return el("span", text, "state-inline state-" + tone);
}

function maybeMono(val) {
  return val === null || val === undefined || val === ""
    ? el("span", "—", "muted-val")
    : el("span", val, "mono");
}

function statusTone(state) {
  const s = String(state || "").toLowerCase();
  if (["published", "observed", "accepted", "ready", "insert"].includes(s)) return "ok";
  if (["blocked", "rejected", "failed", "unknown", "delete", "outage"].includes(s)) return "err";
  if (["built", "quarantined", "update", "superseded"].includes(s)) return "warn";
  return "neutral";
}

function raw(x) {
  const p = el("pre", JSON.stringify(x, null, 2));
  p.tabIndex = 0;
  p.setAttribute("role", "region");
  p.setAttribute("aria-label", "Structured engineering evidence");
  return p;
}

function details(parent, title, value) {
  const d = el("details");
  d.append(el("summary", title), raw(value));
  parent.append(d);
  return d;
}

function card(title, description) {
  const c = el("section", undefined, "card");
  const head = el("div", undefined, "card-head");
  head.append(el("h2", title), el("p", description, "lead"));
  c.append(head);
  return c;
}

function table(headers, rows, label, options = {}) {
  const wrap = el("div", undefined, "table");
  const t = el("table");
  const cap = el("caption", label, "accessible-caption");
  const numericCols = new Set(options.numericCols || []);
  if (options.compact) wrap.classList.add("compact");
  if (options.financial) wrap.classList.add("financial");
  if (headers.length >= 7 && !options.financial) wrap.classList.add("wide");
  wrap.tabIndex = 0;
  wrap.setAttribute("role", "region");
  wrap.setAttribute("aria-label", label);
  wrap.append(el("p", label, "table-caption"), t);
  t.append(cap);

  const head = el("thead");
  const hr = el("tr");
  headers.forEach((h, i) => {
    const th = el("th", h, numericCols.has(i) ? "num-col" : undefined);
    th.scope = "col";
    hr.append(th);
  });
  head.append(hr);
  t.append(head);

  const body = el("tbody");
  rows.forEach((row, rowIndex) => {
    const r = el("tr");
    const rowCls = options.rowClass ? options.rowClass(row, rowIndex) : "";
    if (rowCls) r.className = rowCls;
    row.forEach((v, colIndex) => {
      const td = el("td", undefined, numericCols.has(colIndex) ? "num-col" : undefined);
      td.append(v instanceof Node ? v : document.createTextNode(String(v ?? "—")));
      r.append(td);
    });
    body.append(r);
  });
  t.append(body);
  return wrap;
}

function chosen() {
  return data.candidates.find((c) => c.run.id === Number(selected)) || data.candidates.at(-1);
}

function metric(label, value, note, tone = "") {
  const m = el("div", undefined, tone ? "metric metric-" + tone : "metric");
  m.append(el("small", label), el("strong", value), el("small", note));
  return m;
}

function setStatus(text, state) {
  $("#status").textContent = text;
  const wrap = $("#status-wrap");
  if (wrap) wrap.dataset.state = state;
}

function render() {
  if (!data) return;
  $("#panel").replaceChildren();
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === view)));

  const c = chosen();
  const root = $("#panel");
  const active = data.candidates.find((x) => x.run.id === data.warehouse.active_run);
  const totals = {
    cost_cents: data.warehouse.published.reduce((n, r) => n + r[3], 0),
    conversions: data.warehouse.published.reduce((n, r) => n + r[6], 0),
    revenue_cents: data.warehouse.published.reduce((n, r) => n + r[7], 0),
  };
  const diffCount = active.raw_oracle.differences.length;

  $("#metrics").replaceChildren(
    metric("Published spend", money(totals.cost_cents), "Campaign/day · integer USD cents"),
    metric("Observed conversions", totals.conversions, "Event grain; no causal claim"),
    metric("Reported closed-won value", money(totals.revenue_cents), "CRM opportunity grain; not cash"),
    metric(
      "Raw-source differences",
      diffCount,
      "Independent Python versus SQL",
      diffCount === 0 ? "ok" : "err"
    )
  );

  if (view === "overview") {
    const split = el("div", undefined, "workspace-split");
    const box = card(
      "Publish a reporting version only when its evidence holds.",
      "The last verified publication remains available while new candidates fail. Choose a candidate to inspect the exact source records, failed controls and value differences behind it."
    );
    const observedCount = Object.values(data.sources).filter((s) => s.status === "observed").length;
    const totalSources = Object.keys(data.sources).length;
    const quarantined = data.warehouse.row_dispositions.quarantined || 0;
    box.append(
      table(
        ["Boundary", "Actual state", "Meaning"],
        [
          [
            "Independent source services",
            stateText(
              observedCount + " / " + totalSources + " observed",
              observedCount === totalSources ? "ok" : "warn"
            ),
            "Availability is separate from completeness",
          ],
          [
            "Active publication",
            el("span", "Run #" + data.warehouse.active_run, "mono"),
            "Immutable candidate inputs; atomic DuckDB pointer",
          ],
          [
            "Selected candidate",
            c.name,
            c.run.status === "published"
              ? stateText(c.run.status, "ok")
              : tag(c.run.status, statusTone(c.run.status)),
          ],
          [
            "Current raw reconciliation",
            diffCount === 0
              ? stateText("0 differences", "ok")
              : tag(diffCount + " differences", "err"),
            active.raw_oracle.raw_lineage_verified + " latest source records traced to exact bytes",
          ],
          [
            "Historical quarantine",
            quarantined > 0 ? tag(String(quarantined), "warn") : stateText("0", "ok"),
            "Excluded records remain visible after upstream repair",
          ],
        ],
        "Reporting assurance boundaries"
      ),
      table(
        ["Day", "Campaign", "Spend", "Impressions", "Clicks", "Conversions", "Reported CRM value"],
        data.warehouse.published.map((r) => [
          el("span", r[0], "mono"),
          r[2],
          money(r[3]),
          r[4],
          r[5],
          r[6],
          money(r[7]),
        ]),
        "Active published campaign/day ledger (Run #" + data.warehouse.active_run + ")",
        { numericCols: [2, 3, 4, 5, 6], financial: true }
      )
    );
    const drawers = el("div", undefined, "drawers");
    details(drawers, "Current source-row conservation", active.raw_oracle);
    box.append(drawers);

    const aside = el("aside", undefined, "aside-panel");
    aside.setAttribute("aria-label", "Publication governance summary");
    aside.append(el("h3", "Publication pointer & conservation"));
    const kv = el("ul", undefined, "kv-list");
    const activeOpps = data.opportunity_day.filter((r) => r[0] === data.warehouse.active_run).length;
    const disp = active.raw_oracle.row_dispositions || {};
    const summaryRows = [
      ["Active run ID", "#" + data.warehouse.active_run],
      ["Reporting as-of", active.run.as_of],
      ["Published campaign/day rows", data.warehouse.published.length],
      ["Current CRM opportunity rows", activeOpps],
      ["Accepted source rows", active.raw_oracle.accepted_rows],
      ["Admitted / superseded", (disp.admitted || 0) + " / " + active.raw_oracle.superseded],
      ["Semantic duplicates", disp.duplicate || 0],
      ["Quarantined rows", disp.quarantined || 0],
    ];
    for (const [k, v] of summaryRows) {
      const li = el("li");
      li.append(el("span", k, "kv-key"), el("span", v, "kv-val"));
      kv.append(li);
    }
    aside.append(
      kv,
      el(
        "p",
        "Quarantine does not silently disappear. Rejected deliveries, superseded revisions, tombstones and blocked candidates remain inspectable.",
        "notice"
      )
    );
    split.append(box, aside);
    root.append(split);
  } else if (view === "sources") {
    const box = card(
      "A successful request is not a completeness assertion.",
      "Synthetic source services: advertising owns campaign references and spend. Website owns observed events. CRM owns opportunity outcomes. Each source has a separate database, token scope, delivery sequence and independently readable acknowledgment."
    );
    const sourceRows = [];
    for (const [name, s] of Object.entries(data.sources)) {
      if (s.status !== "observed") {
        sourceRows.push([
          el("span", name, "mono"),
          tag("Unknown", "err"),
          "No trusted inventory",
          "Not inferred",
        ]);
        continue;
      }
      sourceRows.push([
        el("span", name, "mono"),
        stateText(s.status, "ok"),
        s.catalog.deliveries.length + " immutable deliveries",
        s.catalog.claims.length + " versioned coverage assertions",
      ]);
    }
    box.append(
      table(
        ["Source owner", "Availability", "Inventory", "Coverage evidence"],
        sourceRows,
        "Actual source HTTP observations"
      )
    );

    const deliveryRows = data.journal.deliveries.map((d) => {
      const b = el("button", "Read source receipt · " + d.service + " / " + d.seq);
      b.type = "button";
      b.addEventListener("click", async () => {
        b.disabled = true;
        const target = $("#readback");
        try {
          const r = await fetch("/api/ack?service=" + d.service + "&seq=" + d.seq);
          const j = await r.json();
          if (target?.isConnected) target.replaceChildren(raw(j));
        } catch {
          if (target?.isConnected)
            target.replaceChildren(
              el("p", "Independent readback unavailable; no absence is inferred.", "notice notice-err")
            );
        } finally {
          b.disabled = false;
        }
      });
      const rawButton = el("button", "Inspect delivery · " + d.service + " / " + d.seq);
      rawButton.type = "button";
      rawButton.addEventListener("click", async () => {
        const target = $("#source-raw");
        const response = await fetch("/api/raw?sha=" + d.sha);
        const body = await response.json();
        if (target?.isConnected) {
          target.replaceChildren(raw(body));
          target.focus();
        }
      });
      return [
        el("span", d.service, "mono"),
        d.seq,
        el("span", JSON.parse(d.metadata).feed, "mono"),
        d.state === "accepted" ? stateText(d.state, "ok") : tag(d.state, statusTone(d.state)),
        d.reason || "Contract accepted",
        d.attempts,
        b,
        rawButton,
      ];
    });
    box.append(
      table(
        [
          "Service",
          "Sequence",
          "Owned feed",
          "Disposition",
          "Reason",
          "POST reservations",
          "Independent read",
          "Retained input",
        ],
        deliveryRows,
        "Checkpointed HTTP deliveries and retained rejections",
        {
          numericCols: [1, 5],
          rowClass: (_, i) => (data.journal.deliveries[i].state === "rejected" ? "row-alert" : ""),
        }
      )
    );

    const inspectGrid = el("div", undefined, "inspect-grid");
    const ackPane = el("div", undefined, "inspect-pane");
    ackPane.append(el("p", "Independent source receipt readback", "inspect-label"));
    const out = el("div");
    out.id = "readback";
    out.setAttribute("aria-live", "polite");
    out.append(el("p", "Select a delivery receipt above to read back directly from its source service.", "placeholder"));
    ackPane.append(out);

    const rawPane = el("div", undefined, "inspect-pane");
    rawPane.append(el("p", "Retained raw delivery payload", "inspect-label"));
    const sourceRaw = el("div");
    sourceRaw.id = "source-raw";
    sourceRaw.tabIndex = -1;
    sourceRaw.append(el("p", "Select a delivery above to inspect SHA-256 verified raw bytes.", "placeholder"));
    rawPane.append(sourceRaw);

    inspectGrid.append(ackPane, rawPane);
    box.append(inspectGrid);

    const drawers = el("div", undefined, "drawers");
    for (const [name, s] of Object.entries(data.sources)) {
      if (s.status === "observed") {
        details(drawers, name + " · declared coverage and exact delivery inventory", s.catalog);
      }
    }
    details(drawers, "Quarantined raw rows and reasons", data.warehouse.quarantine);
    box.append(drawers);
    root.append(box);
  } else if (view === "candidates") {
    const box = card(
      "Equal row counts can still hide wrong financial values.",
      "The selected candidate is compared at campaign/day grain against a separate arithmetic path reconstructed from retained delivery bytes. Failed candidates never replace the last verified publication."
    );
    const diffKeys = new Set(
      (c.raw_oracle.differences || []).map((d) => d.day + "|" + d.campaign)
    );
    const split = el("div", undefined, "split-candidates");
    const coreBlockers = c.run.evidence?.blockers || [];
    const opGates = c.operating_gates.map((g) => g.reason);
    const diffLen = c.raw_oracle.differences.length;
    const unresLen = c.raw_oracle.unresolved.length;

    split.append(
      table(
        ["Control", "Observed result"],
        [
          ["Candidate", c.name],
          [
            "Warehouse run state",
            c.run.status === "published"
              ? stateText(c.run.status, "ok")
              : tag(c.run.status, statusTone(c.run.status)),
          ],
          [
            "Core quality blockers",
            coreBlockers.length ? tag(coreBlockers.join(" · "), "err") : el("span", "None", "muted-val"),
          ],
          [
            "Operating coverage/source blockers",
            opGates.length ? tag(opGates.join(" · "), "warn") : el("span", "None at plan", "muted-val"),
          ],
          [
            "Raw-source value differences",
            diffLen === 0 ? stateText("0", "ok") : tag(String(diffLen), "err"),
          ],
          [
            "Unresolved references",
            unresLen === 0 ? stateText("0", "ok") : tag(String(unresLen), "err"),
          ],
        ],
        "Selected candidate acceptance controls",
        { compact: true }
      ),
      table(
        ["Day", "Campaign", "Spend", "Impressions", "Clicks", "Conversions", "Reported CRM value"],
        c.table.map((r) => [
          el("span", r[0], "mono"),
          r[2],
          money(r[3]),
          r[4],
          r[5],
          r[6],
          money(r[7]),
        ]),
        "Actual SQL candidate rows, not generated display totals",
        {
          numericCols: [2, 3, 4, 5, 6],
          financial: true,
          rowClass: (_, i) =>
            diffKeys.has(c.table[i][0] + "|" + c.table[i][1]) ? "row-alert" : "",
        }
      )
    );
    box.append(split);

    const drawers = el("div", undefined, "drawers");
    details(drawers, "Exact independent value differences", c.raw_oracle.differences);
    details(drawers, "Source-record explanations versus prior publication", c.source_variances);
    details(drawers, "Core validation and pinned run coordinates", c.run);
    details(drawers, "Independent source-row conservation", c.raw_oracle);
    box.append(drawers);
    root.append(box);
  } else if (view === "lineage") {
    const box = card(
      "Trace a published number back to the contributing source bytes.",
      "Source, record ID and revision select the winning fact. The delivery hash and one-based row resolve its exact original payload. Superseded and rejected inputs stay in the ledger."
    );
    const rows = c.lineage.map((r) => {
      const b = el("button", "Inspect raw · " + r[0] + " / " + r[1]);
      b.type = "button";
      b.addEventListener("click", async () => {
        const target = $("#raw-record");
        const response = await fetch("/api/raw?sha=" + r[6]);
        const body = await response.json();
        if (target?.isConnected) {
          target.replaceChildren(raw(body));
          target.focus();
        }
      });
      return [
        el("span", r[0], "mono"),
        el("span", r[1], "mono"),
        r[2],
        r[3] === "delete" ? tag(r[3], "err") : el("span", r[3], "muted-val"),
        maybeMono(r[4]),
        maybeMono(r[5]),
        r[7],
        b,
      ];
    });
    box.append(
      table(
        [
          "Owned feed",
          "Source ID",
          "Revision",
          "Operation",
          "Business day",
          "Campaign",
          "Raw line",
          "Exact delivery",
        ],
        rows,
        "Selected candidate input lineage, including tombstones",
        {
          numericCols: [2, 6],
          rowClass: (_, i) => (c.lineage[i][3] === "delete" ? "row-alert" : ""),
        }
      )
    );
    const pane = el("div", undefined, "inspect-pane");
    pane.append(el("p", "Verified raw delivery bytes", "inspect-label"));
    const out = el("div");
    out.id = "raw-record";
    out.tabIndex = -1;
    out.setAttribute("aria-live", "polite");
    out.append(el("p", "Select any lineage record above to inspect its exact raw delivery payload.", "placeholder"));
    pane.append(out);
    box.append(pane);

    const drawers = el("div", undefined, "drawers");
    details(
      drawers,
      "Opportunity-grain SQL model",
      data.opportunity_day.filter((r) => r[0] === c.run.id)
    );
    box.append(drawers);
    root.append(box);
  } else if (view === "operations") {
    const box = card(
      "A running process is not a ready publication.",
      "Readiness rechecks independent source receipts, unchanged publication source inventories and raw-source arithmetic. This is synthetic local acceptance; the reporting date is not a live freshness SLA."
    );
    const status = el("p", "Checking dependencies and publication…", "readiness-banner");
    status.id = "readiness-status";
    status.setAttribute("role", "status");
    box.append(status);
    root.append(box);

    fetch("/api/operations")
      .then(async (r) => ({ code: r.status, body: await r.json() }))
      .then(({ code, body }) => {
        if (!box.isConnected) return;
        const ready = code === 200;
        status.className = "readiness-banner " + (ready ? "readiness-ok" : "readiness-fail");
        status.textContent = ready
          ? "Ready · independent publication checks passed"
          : "Not ready · dependency or evidence checks failed";
        if (ready) {
          box.append(
            table(
              ["Operating check", "Observed result", "Boundary"],
              [
                [
                  "Independent source receipts",
                  stateText(String(body.independent_receipts), "ok"),
                  "Exact readback; no acknowledgment writes",
                ],
                [
                  "Active publication",
                  el("span", "Run #" + body.active_run, "mono"),
                  "Raw-source values and SQL agree",
                ],
                [
                  "Source inventory",
                  stateText("Matches publication pins", "ok"),
                  "Changed coverage also blocks readiness",
                ],
                [
                  "Business reporting date",
                  el("span", body.reporting_as_of, "mono"),
                  "Recorded scenario date; not a live SLA",
                ],
              ],
              "Current operational acceptance"
            )
          );
        }
        const drawers = el("div", undefined, "drawers");
        details(drawers, "Exact readiness observation and source checkpoints", body);
        box.append(
          drawers,
          el(
            "p",
            "Liveness: /livez · Readiness: /readyz. An unhealthy service is not automatically restarted or authorized to publish. Backup and restore require private administrative access; this browser has no mutation endpoint.",
            "notice"
          )
        );
      })
      .catch(() => {
        if (box.isConnected) {
          status.className = "readiness-banner readiness-fail";
          status.textContent = "Readiness unavailable · no successful state is inferred";
        }
      });
  } else {
    const box = card(
      "Recover persisted work, not assumed success.",
      "The demonstration terminates real child processes after ingestion commit and during a DuckDB rebuild. Restart checks retained state, source receipts and independently reconciled warehouse values before advancing."
    );
    box.append(
      table(
        ["Run", "Candidate", "State", "As-of date", "Held by core"],
        data.candidates.map((x) => {
          const blockers = (x.run.evidence?.blockers || []).length;
          return [
            x.run.id,
            x.name,
            x.run.status === "published"
              ? stateText(x.run.status, "ok")
              : tag(x.run.status, statusTone(x.run.status)),
            el("span", x.run.as_of, "mono"),
            blockers
              ? tag(blockers + " core blockers", "err")
              : el("span", "0 core blockers", "muted-val"),
          ];
        }),
        "Actual candidate and publication history",
        {
          numericCols: [0],
          rowClass: (_, i) => {
            const x = data.candidates[i];
            if (x.run.id === data.warehouse.active_run) return "row-active";
            if (x.run.status === "blocked") return "row-alert";
            return "";
          },
        }
      )
    );
    const drawers = el("div", undefined, "drawers");
    for (const x of data.candidates) {
      details(drawers, "Run " + x.run.id + " · complete findings and coordinates", {
        run: x.run,
        operating_gates: x.operating_gates,
      });
    }
    for (const e of [...data.journal.audit].reverse()) {
      details(drawers, e.operation + " · " + e.observed, JSON.parse(e.body));
    }
    box.append(drawers);
    root.append(box);
  }
}

async function load() {
  const version = ++loadVersion;
  setStatus("Reading actual source inventories and warehouse state…", "loading");
  try {
    const r = await fetch("/api/state");
    if (!r.ok) throw Error();
    const next = await r.json();
    if (version !== loadVersion) return;
    data = next;
    const select = $("#candidate");
    select.replaceChildren();
    for (const c of data.candidates) {
      const o = el("option", c.run.id + " · " + c.name);
      o.value = c.run.id;
      select.append(o);
    }
    if (!data.candidates.some((c) => c.run.id === Number(selected))) {
      selected = data.warehouse.active_run;
    }
    select.value = selected;
    const unknown = Object.values(data.sources).filter((s) => s.status !== "observed").length;
    setStatus(
      unknown
        ? "Source availability unknown. Last verified publication remains inspectable; completeness is not inferred."
        : "Actual local evidence loaded · 3 independent sources observed · read-only inspection",
      unknown ? "degraded" : "ok"
    );
    render();
  } catch {
    if (version !== loadVersion) return;
    data = null;
    $("#metrics").replaceChildren();
    $("#panel").replaceChildren(
      el(
        "p",
        "Evidence unavailable or warehouse busy. No empty, complete or successful state is inferred.",
        "notice notice-err"
      )
    );
    setStatus("Read-only evidence unavailable.", "error");
  }
}

document.querySelectorAll("[data-view]").forEach((b) =>
  b.addEventListener("click", () => {
    view = b.dataset.view;
    render();
  })
);
$("#candidate").addEventListener("change", (e) => {
  selected = Number(e.target.value);
  render();
});
$("#refresh").addEventListener("click", load);
load();
