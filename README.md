# MarTech Data Reliability

**Business impact:** Protect executive reporting and commercial decisions from stale updates, missing coverage and invalid source feeds. Contract-checked ingestion, quarantine, correction handling and governed publication keep unreliable inputs from silently replacing trusted metrics.

**Can Marketing trust its campaign report after feeds arrive late, repeat deliveries, change schemas, or correct last week's numbers?**

This executable warehouse pipeline keeps the original deliveries, explains rejected and quarantined data, and publishes a new report only after reconciliation. A failed load or rebuild leaves the previous publication available.

Start with the [executed result](docs/evidence/report.md). In the synthetic demonstration, corrected spend moves from **$360 to $410**, web conversions from **4 to 6**, and CRM revenue from **$1,500 to $1,150**. Each variance has a source-record explanation. A late lower revision cannot overwrite a newer correction. Missing campaign references and stale source coverage block publication.

Published totals exclude quarantined rows; the evidence reports those exclusions explicitly.

```mermaid
%%{init: {"theme":"base","themeVariables":{"background":"#10101D","primaryColor":"#2A2A3D","primaryTextColor":"#F0F0FF","primaryBorderColor":"#7C7CAF","lineColor":"#B8B8FF","textColor":"#F0F0FF","secondaryColor":"#181825","tertiaryColor":"#2E2E45","fontFamily":"IBM Plex Sans, Arial, sans-serif","fontSize":"15px","edgeLabelBackground":"#10101D"}}}%%
flowchart LR
  A[Late, repeated or corrected deliveries] --> B[Retained bytes + closed contracts]
  B --> Q[Reject incompatible schema / quarantine bad rows]
  B --> C[Revision ledger + affected dates]
  C --> S[Cross-grain SQL candidate]
  C --> O[Independent full aggregation]
  S --> G{Values, references and freshness agree?}
  O --> G
  G -->|Pass| P[Atomically publish report + lineage]
  G -->|Fail| K[Keep last validated publication]
  C -. persisted work / crash retry .-> C
  classDef hold fill:#2E2E45,stroke:#E3BC7F,color:#F0F0FF,stroke-width:2px;
  classDef publish fill:#2E2E45,stroke:#81C5B0,color:#F0F0FF,stroke-width:2px;
  classDef process fill:#2A2A3D,stroke:#B8B8FF,color:#F0F0FF,stroke-width:1.6px;
  classDef decision fill:#2E2E45,stroke:#7C7CAF,color:#F0F0FF,stroke-width:1.7px;
  class A,B,C,S,O process;
  class G decision;
  class Q,K hold;
  class P publish;
```

*Candidate computation and independent reconciliation are separate. Failure preserves the last publication; corrections never erase the original deliveries.*

## What runs

| Reliability problem | Executed behavior |
|---|---|
| File replay or repeated records | Stable delivery receipt; semantic row deduplication across deliveries |
| Bad rows or incompatible schema | Row quarantine versus whole-delivery rejection; original bytes retained |
| Late data, corrections and deletions | Highest source revision wins; old and new dates become rebuild candidates |
| Different source grains | SQL combines campaign/day measures without multiplying spend by event counts |
| Incomplete or stale inputs | Reference and declared-coverage gates block a new publication |
| Process termination | Eight real subprocess crash experiments reopen and retry persisted work |
| Historical rebuild | One-day and full rebuilds match an independent full Python aggregation |
| Equal counts, wrong values | Metric corruption fails reconciliation before publication |

Python handles admission and run transitions; **DuckDB executes the warehouse SQL and transactions**. The local landing directory preserves delivery bytes. No cloud account, database service, Docker engine or API key is required. [Architecture and tradeoffs](docs/architecture.md) explain the single-writer boundary and why this project uses explicit SQL rather than dbt or an orchestration service.

For the related problem of defining and reconciling commercial measures, see [Revenue Metrics Platform](https://github.com/rlbsem/revenue-metrics-platform#revenue-definitions-in-operating-systems).

## Inspect the demonstration

- [Business result and explained variance](docs/evidence/report.md)
- [Delivery ledger, quarantine and published rows](docs/evidence/reconciliation.json)
- [Blocked runs, corrected publication and backfills](docs/evidence/pipeline-runs.json)
- [Actual process-death recovery](docs/evidence/recovery.json)
- [Record-level source lineage](docs/evidence/lineage.json)
- [Tests, environment and source hashes](docs/evidence/verification.json)

The [engineering demonstration walkthrough](docs/interview-walkthrough.md) traces those artifacts from admission to publication. [Architecture scope and related systems](docs/portfolio-positioning.md) distinguish this ingestion and analytics boundary from the other implementations.

## Multi-source Data Reliability Operations

An additive operating layer connects three separately persisted synthetic HTTP services to the existing warehouse. Advertising owns campaign references and spend; website events and CRM opportunity outcomes retain their own grains. Durable checkpoints, independent source acknowledgments and explicit coverage assertions distinguish successful delivery from reportable data.

The read-only **Data Reliability Operations Console** inspects source status, quarantine, candidate-versus-published values, exact raw lineage and recovery. Failed candidates preserve the last verified report. [Architecture, contracts and reproduction](docs/reliability-operations.md).

![Modernized Data Reliability Operations Console — Precision Ledger](docs/evidence/console-redesign/after-overview-1440.png)

*Fresh presentation capture of the modernized operations console ([before/after gallery & provenance](docs/evidence/console-redesign/README.md)). Historical acceptance capture preserved byte-for-byte: [run02 operations screenshot](docs/evidence/operations/run02/browser/operations-desktop.png).*

[Current multi-source console presentation & reconciled summary](docs/evidence/operations-presentation.md) · [Preserved historical operating evidence (`run02`, protected record)](docs/evidence/operations/README.md). The preserved operating capture records **68 original + 33 operating/contract tests**, 30 HTTP scenario assertions, 73 browser assertions and ten automated accessibility states. Scenario assertions also run inside a regression test; these counts are different checks, not independent test totals.

```bash
docker compose up --build
```

Open [the local console](http://127.0.0.1:8602/). No native marketing-platform connector, cloud account or paid service is involved. The original Python-only workflow below remains available.

## Operational delivery and recovery

The isolated application now distinguishes a responding process from an independently verified reporting publication. A source outage leaves the last publication inspectable while readiness returns 503. Private backup and restore commands verify exact bytes, implementation identity and independent source state before accepting an isolated recovery copy.

- Digest-pinned container base, hash-locked Linux runtime wheels, non-root services, read-only console storage, private source networking and bounded resources/logs.
- Separate liveness/readiness endpoints, structured request identifiers without request contents, and an inspectable **Operational readiness** view.
- Quiescent publication backup, verified isolated restore, corruption holds and rejection when independent sources have advanced. No browser mutation or automatic worker resumption.

![Modernized operational readiness view from the running application](docs/evidence/console-redesign/after-readiness-ready-1440.png)

*Fresh presentation capture of the modernized readiness view ([before/after gallery & provenance](docs/evidence/console-redesign/README.md)). Historical acceptance capture preserved byte-for-byte: [run01 readiness screenshot](docs/evidence/delivery/run01/operations-ready-1440.png).*

[Architecture and security boundaries](docs/operational-delivery.md) · [Deployment and recovery runbook](docs/deployment-runbook.md) · [Executed acceptance, failures and limitations](docs/evidence/delivery/README.md).

Current local verification executes **68 original + 48 operating/contract tests**, eight original process-death experiments, the existing 30-assertion HTTP scenario and 73 browser assertions, plus a separate operational failure experiment with six genuine readiness screenshots. Linux container acceptance is a separate GitHub Actions lane. These are synthetic application checks; no publicly hosted dynamic service or production acceptance is claimed.

**Executed Linux container acceptance:** [recorded deployment, backup/restore, source outage, restart and zero-residual teardown](docs/evidence/delivery/container-run01/verification.json). Six inspected containers used the same verified image, non-root identities, read-only root filesystems and bounded CPU/memory/process/log settings. Only the console published a loopback port.

## Reproduce

Use **Python 3.12**, from the extracted repository directory:

```text
python -m venv .venv
```

Activate with `.venv\Scripts\Activate.ps1` in Windows PowerShell or `source .venv/bin/activate` on macOS/Linux. If activation is unavailable, use the environment's Python executable directly.

```text
python -m pip install -r requirements.lock
python -m pip install --no-deps --no-build-isolation .
python scripts/verify.py
```

Verification runs the original test suite, actual process crashes, two byte-compared demonstrations, dependency and style checks, wheel-content checks and internal Markdown links. Fresh evidence and the current package manifest go to `work/original-verification/`; historical evidence remains unchanged. Every run uses a new ignored working directory and does not reset previous databases. For the story alone, run `python scripts/demo.py`. [Operations and individual commands](docs/operations.md).

## Important boundaries

This is a small, serialized local batch pipeline. Incremental processing selects affected dates, but each run copies its input snapshot and report, and validation performs a full independent scan. It is not a distributed throughput benchmark. Landing immutability is enforced by the application, not by access control against a filesystem administrator.

Freshness is measured at an explicit run date against **supplied coverage assertions**. It does not prove upstream completeness or automatically expire an already published report. Quarantined rows do not block publication; unresolved references in admitted data do. No causal attribution, identity resolution, activation, consent processing or live vendor connector is implemented.

Native Windows execution and an installed-wheel verification are recorded. **Hosted GitHub Actions verification passed on both Windows and Ubuntu for the published build.** The [AWS/Redshift translation](docs/cloud-translation.md) is design guidance only, with no cloud deployment claimed. Read the [review and limitations](docs/validation.md) before interpreting the evidence.
