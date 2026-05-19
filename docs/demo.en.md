# Demo Guide: Zero Agent Repair Lab

This guide demonstrates Zero's fit for agent programming workflows.
The focus is structured diagnostics, repair plans, capability graphs, and size metadata.

## 1. Check The Environment

```bash
zero --version --json
zero doctor --json
```

This repository is verified against Zero `0.1.3`.

## 2. Run Package Checks

```bash
zero check .
zero test .
zero run .
```

Expected output:

```text
ok
2 test(s) ok
zero-agent-repair-lab ready
```

This proves the repository contains a real runnable Zero smoke target.

## 3. Inspect The Tool Source

`src/fingerprint.0` is a file fingerprint tool source.
It uses:

- `std.args.get`
- `std.fs.readAll`
- `std.mem.fixedBufAlloc`
- `std.mem.bufBytes`
- `std.codec.crc32Bytes`
- `std.codec.hexEncode`
- `world.out.write`

Check it:

```bash
zero check --json src/fingerprint.0
```

Generate the capability graph:

```bash
zero graph --json src/fingerprint.0 > .zero/reports/fingerprint-graph.json
```

Important field:

```json
{
  "requiresCapabilities": ["args", "fs", "memory", "alloc", "codec", "world"]
}
```

This shows how Zero exposes external capabilities to agents.

## 4. Generate Size Metadata

```bash
zero size --json src/fingerprint.0 > .zero/reports/fingerprint-size.json
```

The report includes:

- `sizeBreakdown.summary`
- `stdlibHelpers`
- `runtimeShims`
- `retentionReasons`
- `optimizationHints`

This lets agents explain why helpers and runtime shims are retained.

## 5. Repair Case: Immutable Buffer

Broken file:

```bash
zero check --json repair-cases/immutable-buffer/broken.0
```

Key diagnostic:

```json
{
  "code": "TYP009",
  "message": "cannot create MutSpan from immutable array binding",
  "repair": {
    "id": "make-binding-mutable"
  },
  "fixSafety": "behavior-preserving"
}
```

Inspect the repair plan:

```bash
zero fix --plan --json repair-cases/immutable-buffer/broken.0
```

Verify the fixed file:

```bash
zero check --json repair-cases/immutable-buffer/fixed.0
```

## 6. Repair Case: Missing Check

Broken file:

```bash
zero check --json repair-cases/missing-check/broken.0
```

Key diagnostic:

```json
{
  "code": "ERR003",
  "message": "fallible function call must be checked",
  "repair": {
    "id": "check-or-rescue-fallible-call"
  },
  "fixSafety": "api-changing"
}
```

This case shows how Zero exposes error flow to agents.
The fixed source uses `check std.fs.createOrRaise(...)` to make fallible propagation explicit.

## 7. Generate Demo Reports

```bash
npm test
```

Output directory:

```text
.zero/reports/
```

Core reports:

- `summary.json`
- `fingerprint-check.json`
- `fingerprint-graph.json`
- `fingerprint-size.json`
- `immutable-buffer.broken-check.json`
- `immutable-buffer.fix-plan.json`
- `immutable-buffer.fixed-check.json`
- `missing-check.broken-check.json`
- `missing-check.fix-plan.json`
- `missing-check.fixed-check.json`
- `fingerprint-runtime-boundary.txt`

## 8. Current Version Boundary

Zero 0.1.3 reliably supports `check/test/graph/size/fix --plan --json`.
`src/fingerprint.0` passes static checks and produces graph and size reports.

The current local direct executable backend returns `CGEN004` for hosted fs/args programs.
The e2e test captures that boundary in:

```text
.zero/reports/fingerprint-runtime-boundary.txt
```

If a future Zero version or another platform can run `src/fingerprint.0` directly, e2e validates the JSON output and writes:

```text
.zero/reports/fingerprint-runtime-output.json
```

This repository keeps that boundary visible because agent tooling must understand success paths and current version limits.
