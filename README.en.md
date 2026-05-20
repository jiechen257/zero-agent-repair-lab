# Zero Agent Repair Lab

[![e2e](https://github.com/jiechen257/zero-agent-repair-lab/actions/workflows/e2e.yml/badge.svg)](https://github.com/jiechen257/zero-agent-repair-lab/actions/workflows/e2e.yml)
[![Zero](https://img.shields.io/badge/Zero-0.1.3-blue)](https://zerolang.ai)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> A Zero Lang lab for agent-readable diagnostics, repair plans, capability graphs, and size metadata.

中文: [README.md](./README.md)

## Overview

`zero-agent-repair-lab` exercises Zero 0.1.3's agent toolchain: AI coding agents read structured compiler output, locate failures, inspect repair plans, and verify fixes.

The repository ships three artifacts:

- a runnable smoke target — `src/main.0`
- a real tool source — `src/fingerprint.0` (`std.args` / `std.fs` / `std.mem` / `std.codec`)
- two repair cases — `immutable-buffer`, `missing-check`

The main path is `check / test / graph / size / fix --plan --json`. Running `src/fingerprint.0` on the darwin-arm64 direct executable backend triggers `CGEN004`; the e2e treats that boundary as a valid result.

## Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Core language | Zero Lang | Smoke target, fingerprint source, repair fixtures |
| Toolchain | Zero CLI | Diagnostics, repair plan, graph, size, doctor reports |
| Automation | Node.js | E2E orchestration, JSON assertions, report generation |
| Docs | Markdown | Chinese / English README, demo docs |
| CI | GitHub Actions | ubuntu + macos matrix that installs Zero and runs e2e |

## Quick Start

Install Zero:

```bash
curl -fsSL https://zerolang.ai/install.sh | sh
export PATH="$HOME/.zero/bin:$PATH"
```

Run e2e:

```bash
npm test
```

Expected output:

```text
E2E passed. Reports written to .zero/reports
```

## CLI Reference

```bash
zero --version --json
zero doctor --json
zero check .
zero test .
zero run .
zero check --json src/fingerprint.0
zero graph --json src/fingerprint.0
zero size --json src/fingerprint.0
zero fix --plan --json repair-cases/immutable-buffer/broken.0
npm test
```

Override the expected Zero version through env when upgrading; no script edits required:

```bash
ZERO_EXPECTED_VERSION=0.1.4 npm test
```

## Project Layout

```text
.
├── src/
│   ├── main.0              # runnable smoke target
│   ├── lab.0               # stable testable functions
│   └── fingerprint.0       # real tool source (check/graph/size)
├── repair-cases/
│   ├── immutable-buffer/   # TYP009: immutable array binding
│   └── missing-check/      # ERR003: fallible call must be checked
├── fixtures/               # fingerprint runtime input
├── scripts/run-e2e.mjs     # e2e orchestrator
├── docs/                   # Chinese / English demo docs
└── .zero/reports/          # e2e artifacts (git ignored)
```

## E2E Coverage

`npm test` verifies:

- Zero CLI version matches `ZERO_EXPECTED_VERSION` (default `0.1.3`)
- `zero doctor --json` emits an environment report
- `zero check .` and `zero test .` pass
- `zero run .` prints `zero-agent-repair-lab ready`
- `src/fingerprint.0` passes `zero check --json`
- `zero graph --json src/fingerprint.0` exposes `args / fs / memory / alloc / codec / world`
- `zero size --json src/fingerprint.0` produces stdlib helper and size metadata
- both broken cases emit the expected diagnostic code and repair id
- both fixed cases pass `check --json`
- the `src/fingerprint.0` runtime path: validates JSON when execution succeeds, validates `CGEN004` when not

Reports are written to `.zero/reports/` (git-ignored, uploaded as CI artifacts).

### Repair Cases

| Case | Diagnostic | Repair ID | Fix Safety |
| --- | --- | --- | --- |
| `immutable-buffer` | `TYP009` cannot create MutSpan from immutable array binding | `make-binding-mutable` | behavior-preserving |
| `missing-check` | `ERR003` fallible function call must be checked | `check-or-rescue-fallible-call` | api-changing |

### summary.json Schema

Agents primarily consume `.zero/reports/summary.json`:

```jsonc
{
  "schemaVersion": 1,
  "zeroVersion": "0.1.3",
  "expectedZeroVersion": "0.1.3",
  "status": "ok",                        // "ok" | "fail"
  "generatedAt": "2026-05-19T12:00:00Z",
  "steps": [{ "name": "package check", "status": 0 }],
  "repairCases": [{
    "caseName": "immutable-buffer",
    "expectedCode": "TYP009",
    "expectedRepairId": "make-binding-mutable",
    "diagnosticMessage": "cannot create MutSpan from immutable array binding",
    "safety": "behavior-preserving"
  }],
  "knownBoundary": {
    "file": "src/fingerprint.0",
    "status": "checkable and reportable",
    "runtime": "captured CGEN004 direct executable backend boundary"
  }
}
```

On failure the same file is written with `status: "fail"`, plus `failure.message` and `failure.stack`, so agents always parse the terminal state from one place.

## Design Rationale

Zero's strongest current advantage is its agent-readable toolchain:

- diagnostics are structured JSON
- repair plans include `repair.id`, `fixSafety`, and summaries
- capability graphs reveal external effects
- size reports explain retained stdlib helpers and runtime shims
- explicit `check` / `raises` makes error flow visible to both humans and tools

The lab wires these features into one loop:

```text
broken source
  -> zero check --json
  -> diagnostic code + repair metadata
  -> zero fix --plan --json
  -> fixed source
  -> zero check --json
  -> graph / size reports
```

## Current Version Boundary

Zero 0.1.3 is still a pre-1 experiment.

- `src/fingerprint.0` is checkable and reportable; it demonstrates real use of `std.args`, `std.fs`, `std.mem`, and `std.codec`.
- The local darwin-arm64 direct executable backend returns `CGEN004` for hosted fs/args programs.
- The e2e accepts both outcomes: it validates JSON when execution succeeds, and validates `CGEN004` when execution is unsupported.

Recording the boundary keeps the repository honest about Zero's real engineering state instead of faking a CLI runtime that the current version cannot reproduce.

## Demo Docs

- Chinese demo: [docs/demo.md](./docs/demo.md)
- English demo: [docs/demo.en.md](./docs/demo.en.md)
