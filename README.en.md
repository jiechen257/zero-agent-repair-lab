# Zero Agent Repair Lab

> A Zero Lang lab for agent-readable diagnostics, repair plans, capability graphs, and size metadata.

中文版本: [README.md](./README.md)

## What This Repository Does

`zero-agent-repair-lab` is a Zero Lang programming experiment.
It focuses on Zero's strongest current fit:
helping AI coding agents read structured compiler output, locate failures, inspect repair plans, and verify fixes.

The repository contains:

- a runnable smoke target: `src/main.0`
- a real tool source file: `src/fingerprint.0`
- two repair cases: `immutable-buffer` and `missing-check`

Current Zero version: `0.1.3`.
This repository is designed around what Zero 0.1.3 can actually do today:
`check/test/graph/size/fix --plan --json` are the main path.
Hosted CLI programs using `std.fs` / `std.args` expose a current direct backend runtime boundary, captured as `CGEN004` by the e2e test.

## Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Core language | Zero Lang | Smoke target, fingerprint source, repair fixtures |
| Toolchain | Zero CLI | Diagnostics, repair plans, graph, size, doctor reports |
| Automation | Node.js | E2E orchestration, JSON assertions, report generation |
| Docs | Markdown | Chinese README, English README, demo docs |
| CI | GitHub Actions | Install Zero and run e2e on push / PR |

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

## Useful Commands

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

## E2E Coverage

`npm test` verifies:

- Zero CLI version is `0.1.3`
- `zero doctor --json` emits an environment report
- `zero check .` passes
- `zero test .` passes
- `zero run .` prints `zero-agent-repair-lab ready`
- `src/fingerprint.0` passes `zero check --json`
- `zero graph --json src/fingerprint.0` includes `args`, `fs`, `memory`, `alloc`, `codec`, `world`
- `zero size --json src/fingerprint.0` emits stdlib helper and size metadata
- `immutable-buffer/broken.0` emits `TYP009` and `make-binding-mutable`
- `missing-check/broken.0` emits `ERR003` and `check-or-rescue-fallible-call`
- fixed repair cases pass `check --json`
- the runtime path for `src/fingerprint.0` is verified; successful runs validate JSON output, unsupported runs capture the `CGEN004` backend boundary

Reports are written to `.zero/reports/`.
The directory is intentionally ignored by git.

## Why This Fits Zero

Zero's strongest current advantage is its agent-readable toolchain:

- diagnostics are structured JSON
- repair plans include `repair.id`, `fixSafety`, and summaries
- capability graphs reveal external effects
- size reports explain retained stdlib helpers and runtime shims
- explicit `check` / `raises` makes error flow visible to both humans and tools

The lab turns those features into a loop:

```text
broken source
  -> zero check --json
  -> diagnostic code + repair metadata
  -> zero fix --plan --json
  -> fixed source
  -> zero check --json
  -> graph / size reports
```

## Known Boundary

Zero 0.1.3 is still a pre-1 experiment.
`src/fingerprint.0` is checkable and reportable, and it demonstrates real use of `std.args`, `std.fs`, `std.mem`, and `std.codec`.
On the current local `darwin-arm64` direct executable backend, running hosted fs/args programs returns `CGEN004`.
The e2e test also supports future versions or platforms where this CLI runs successfully: it validates JSON output when execution succeeds and validates the `CGEN004` boundary when execution is unsupported.

The e2e test records this boundary so the repository shows Zero's real engineering state.

## Demo Docs

Chinese demo: [docs/demo.md](./docs/demo.md)

English demo: [docs/demo.en.md](./docs/demo.en.md)
