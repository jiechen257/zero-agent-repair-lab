import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportDir = path.join(root, ".zero", "reports");
const mode = new Set(process.argv.slice(2));
const zeroBin = resolveZeroBin();
const expectedVersion = process.env.ZERO_EXPECTED_VERSION || "0.1.3";

function resolveZeroBin() {
  if (process.env.ZERO_BIN) return process.env.ZERO_BIN;
  const homeBin = path.join(homedir(), ".zero", "bin", process.platform === "win32" ? "zero.exe" : "zero");
  if (existsSync(homeBin)) return homeBin;
  return "zero";
}

function buildPath() {
  const zeroBinDir = path.join(homedir(), ".zero", "bin");
  return [zeroBinDir, process.env.PATH || ""].filter(Boolean).join(path.delimiter);
}

function run(name, command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PATH: buildPath() },
  });
  const expected = options.expectExit ?? 0;
  const ok = result.status === expected;
  if (!ok) {
    throw new Error(
      [
        `${name} failed`,
        `command: ${command} ${args.join(" ")}`,
        `expected exit: ${expected}`,
        `actual exit: ${result.status}`,
        `stdout:\n${result.stdout}`,
        `stderr:\n${result.stderr}`,
      ].join("\n"),
    );
  }
  return {
    name,
    command: `${command} ${args.join(" ")}`,
    status: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
}

function parseJson(step) {
  try {
    return JSON.parse(step.stdout);
  } catch (error) {
    throw new Error(`${step.name} did not return valid JSON: ${error.message}\n${step.stdout}`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function writeReport(name, data) {
  const file = path.join(reportDir, name);
  const content = typeof data === "string" ? data : `${JSON.stringify(data, null, 2)}\n`;
  writeFileSync(file, content);
  return path.relative(root, file);
}

function collectCase(caseName, expectedCode, expectedRepairId) {
  const broken = `repair-cases/${caseName}/broken.0`;
  const fixed = `repair-cases/${caseName}/fixed.0`;

  const brokenCheck = run(`${caseName}: broken check`, zeroBin, ["check", "--json", broken], { expectExit: 1 });
  const brokenJson = parseJson(brokenCheck);
  assert(brokenJson.ok === false, `${caseName} broken check must fail`);
  assert(brokenJson.diagnostics?.[0]?.code === expectedCode, `${caseName} diagnostic code mismatch`);

  const plan = run(`${caseName}: fix plan`, zeroBin, ["fix", "--plan", "--json", broken], { expectExit: 0 });
  const planJson = parseJson(plan);
  assert(planJson.fixes?.[0]?.id === expectedRepairId, `${caseName} repair id mismatch`);

  const fixedCheck = run(`${caseName}: fixed check`, zeroBin, ["check", "--json", fixed], { expectExit: 0 });
  const fixedJson = parseJson(fixedCheck);
  assert(fixedJson.ok === true, `${caseName} fixed check must pass`);

  writeReport(`${caseName}.broken-check.json`, brokenJson);
  writeReport(`${caseName}.fix-plan.json`, planJson);
  writeReport(`${caseName}.fixed-check.json`, fixedJson);

  return {
    caseName,
    expectedCode,
    expectedRepairId,
    diagnosticMessage: brokenJson.diagnostics[0].message,
    safety: planJson.fixes[0].safety,
  };
}

function writeFailureSummary(error) {
  try {
    if (!existsSync(reportDir)) mkdirSync(reportDir, { recursive: true });
    const summary = {
      schemaVersion: 1,
      zeroVersion: null,
      status: "fail",
      generatedAt: new Date().toISOString(),
      failure: {
        message: error?.message ?? String(error),
        stack: error?.stack ?? null,
      },
      reportsDir: path.relative(root, reportDir),
    };
    writeReport("summary.json", summary);
  } catch {
    // best-effort: do not mask original error
  }
}

function main() {
  rmSync(reportDir, { recursive: true, force: true });
  mkdirSync(reportDir, { recursive: true });

  const steps = [];
  const version = parseJson(run("zero version", zeroBin, ["--version", "--json"]));
  assert(
    version.version === expectedVersion,
    `expected Zero ${expectedVersion}, got ${version.version} (override with ZERO_EXPECTED_VERSION)`,
  );
  writeReport("zero-version.json", version);

  const doctor = parseJson(run("zero doctor", zeroBin, ["doctor", "--json"]));
  writeReport("zero-doctor.json", doctor);

  steps.push(run("package check", zeroBin, ["check", "."]));
  steps.push(run("package test", zeroBin, ["test", "."]));
  const smoke = run("runtime smoke", zeroBin, ["run", "."]);
  assert(smoke.stdout.trim() === "zero-agent-repair-lab ready", "runtime smoke output mismatch");
  writeReport("runtime-smoke.txt", smoke.stdout);

  const fingerprintCheck = parseJson(run("fingerprint check", zeroBin, ["check", "--json", "src/fingerprint.0"]));
  assert(fingerprintCheck.ok === true, "fingerprint check must pass");
  writeReport("fingerprint-check.json", fingerprintCheck);

  const graph = parseJson(run("fingerprint graph", zeroBin, ["graph", "--json", "src/fingerprint.0"]));
  const required = new Set(graph.requiresCapabilities || []);
  for (const capability of ["args", "fs", "memory", "alloc", "codec", "world"]) {
    assert(required.has(capability), `fingerprint graph missing capability: ${capability}`);
  }
  writeReport("fingerprint-graph.json", graph);

  const size = parseJson(run("fingerprint size", zeroBin, ["size", "--json", "src/fingerprint.0"]));
  assert(size.sizeBreakdown?.summary?.stdlibHelperCount >= 5, "fingerprint size summary is incomplete");
  writeReport("fingerprint-size.json", size);

  const fingerprintRuntime = spawnSync(zeroBin, ["run", "src/fingerprint.0", "--", "fixtures/zero-hash-payload.txt"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PATH: buildPath() },
  });
  let runtimeStatus;
  if (fingerprintRuntime.status === 0) {
    const output = JSON.parse(fingerprintRuntime.stdout);
    assert(output.schemaVersion === 1, "fingerprint runtime schema mismatch");
    assert(output.tool === "zero-fingerprint", "fingerprint runtime tool mismatch");
    assert(output.status === "ok", "fingerprint runtime status mismatch");
    writeReport("fingerprint-runtime-output.json", output);
    runtimeStatus = "ran successfully";
  } else {
    assert(fingerprintRuntime.stderr.includes("CGEN004"), "fingerprint runtime failure should expose CGEN004");
    writeReport("fingerprint-runtime-boundary.txt", fingerprintRuntime.stderr);
    runtimeStatus = "captured CGEN004 direct executable backend boundary";
  }

  const cases = [
    collectCase("immutable-buffer", "TYP009", "make-binding-mutable"),
    collectCase("missing-check", "ERR003", "check-or-rescue-fallible-call"),
  ];

  const fixture = readFileSync(path.join(root, "fixtures", "zero-hash-payload.txt"), "utf8");
  assert(fixture === "zero hash payload\n", "zero hash fixture changed");

  const status = cases.length === 2 && runtimeStatus !== undefined ? "ok" : "fail";
  const summary = {
    schemaVersion: 1,
    zeroVersion: version.version,
    expectedZeroVersion: expectedVersion,
    status,
    generatedAt: new Date().toISOString(),
    steps: steps.map((step) => ({ name: step.name, status: step.status })),
    repairCases: cases,
    reportsDir: path.relative(root, reportDir),
    knownBoundary: {
      file: "src/fingerprint.0",
      status: "checkable and reportable",
      runtime: runtimeStatus,
    },
  };
  writeReport("summary.json", summary);
  writeReport(
    "DEMO_RESULT.md",
    [
      "# Zero Agent Repair Lab E2E Result",
      "",
      `- Zero: ${summary.zeroVersion}`,
      `- Status: ${status}`,
      "- Package: check, test, runtime smoke passed",
      "- Fingerprint source: check, graph, size passed",
      `- Fingerprint runtime: ${runtimeStatus}`,
      "- Repair cases: immutable-buffer, missing-check",
      "",
    ].join("\n"),
  );

  if (!mode.has("--check-only")) {
    console.log(`E2E passed. Reports written to ${path.relative(root, reportDir)}`);
  }
}

try {
  main();
} catch (error) {
  writeFailureSummary(error);
  console.error(error?.stack || error?.message || String(error));
  process.exit(1);
}
