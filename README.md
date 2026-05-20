# Zero Agent Repair Lab

[![e2e](https://github.com/jiechen257/zero-agent-repair-lab/actions/workflows/e2e.yml/badge.svg)](https://github.com/jiechen257/zero-agent-repair-lab/actions/workflows/e2e.yml)
[![Zero](https://img.shields.io/badge/Zero-0.1.3-blue)](https://zerolang.ai)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> 用 Zero Lang 展示 agent-readable diagnostics、repair plan、capability graph 与 size metadata 的实验仓库。

English: [README.en.md](./README.en.md)

## 项目概述

`zero-agent-repair-lab` 验证 Zero 0.1.3 的 agent 工具链能力:让 AI coding agent 读取结构化编译器输出、定位错误、生成修复计划、复验代码。

仓库三类 artifact:

- 可运行 smoke target — `src/main.0`
- 真实工具源文件 — `src/fingerprint.0`(`std.args` / `std.fs` / `std.mem` / `std.codec`)
- 两组 repair cases — `immutable-buffer`、`missing-check`

主路径是 `check / test / graph / size / fix --plan --json`。`src/fingerprint.0` 在 darwin-arm64 direct executable backend 上运行会触发 `CGEN004`,e2e 把这个边界也作为合法结果记录。

## 技术栈

| 层 | 技术 | 作用 |
| --- | --- | --- |
| 核心语言 | Zero Lang | smoke target、fingerprint tool、repair fixtures |
| 工具链 | Zero CLI | diagnostics、repair plan、graph、size、doctor 报告 |
| 自动化 | Node.js | e2e 编排、JSON 断言、报告落盘 |
| 文档 | Markdown | 中英 README、独立演示文档 |
| CI | GitHub Actions | ubuntu + macos 矩阵安装 Zero 并运行 e2e |

## 快速开始

安装 Zero:

```bash
curl -fsSL https://zerolang.ai/install.sh | sh
export PATH="$HOME/.zero/bin:$PATH"
```

运行 e2e:

```bash
npm test
```

预期输出:

```text
E2E passed. Reports written to .zero/reports
```

## CLI 速查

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

未来 Zero 升级版本时,通过环境变量覆盖期望版本即可,无需改脚本:

```bash
ZERO_EXPECTED_VERSION=0.1.4 npm test
```

## 项目结构

```text
.
├── src/
│   ├── main.0              # 可运行 smoke target
│   ├── lab.0               # 可测试的稳定函数
│   └── fingerprint.0       # 真实工具源文件,支持 check/graph/size
├── repair-cases/
│   ├── immutable-buffer/   # TYP009: immutable array binding
│   └── missing-check/      # ERR003: fallible call must be checked
├── fixtures/               # fingerprint runtime 输入
├── scripts/run-e2e.mjs     # e2e 编排器
├── docs/                   # 中英演示文档
└── .zero/reports/          # e2e 输出 artifact (git ignored)
```

## E2E 覆盖范围

`npm test` 会验证:

- Zero CLI 版本匹配 `ZERO_EXPECTED_VERSION`(默认 `0.1.3`)
- `zero doctor --json` 生成环境报告
- `zero check .` / `zero test .` 通过
- `zero run .` 输出 `zero-agent-repair-lab ready`
- `src/fingerprint.0` 通过 `zero check --json`
- `zero graph --json src/fingerprint.0` 包含 `args / fs / memory / alloc / codec / world` 能力
- `zero size --json src/fingerprint.0` 给出 stdlib helper 与 size metadata
- 两个 broken case 抛出预期 diagnostic code 与 repair id
- 两个 fixed case 通过 `check --json`
- `src/fingerprint.0` runtime 路径:能跑则校验 JSON,不能跑则校验 `CGEN004`

报告写入 `.zero/reports/`(已 git-ignored,CI 上传为 artifact)。

### Repair Cases

| Case | Diagnostic | Repair ID | Fix Safety |
| --- | --- | --- | --- |
| `immutable-buffer` | `TYP009` cannot create MutSpan from immutable array binding | `make-binding-mutable` | behavior-preserving |
| `missing-check` | `ERR003` fallible function call must be checked | `check-or-rescue-fallible-call` | api-changing |

### summary.json Schema

agent 主要消费 `.zero/reports/summary.json`:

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

e2e 失败时同样写 `summary.json`,字段 `status: "fail"`,附带 `failure.message` 与 `failure.stack`,确保 agent 永远能从同一个文件解析最终态。

## 设计动机

Zero 当前的优势集中在 agent-readable toolchain:

- diagnostics 是结构化 JSON
- repair plan 带 `repair.id` / `fixSafety` / summary
- capability graph 暴露程序依赖的外部能力
- size report 解释 stdlib helper 与 runtime shim 的 retained reasons
- 显式 `check` / `raises` 把错误流变成类型与工具都能读取的事实

仓库把这些能力串成一个闭环:

```text
broken source
  -> zero check --json
  -> diagnostic code + repair metadata
  -> zero fix --plan --json
  -> fixed source
  -> zero check --json
  -> graph / size reports
```

## 当前版本边界

Zero 0.1.3 是 pre-1 实验版本。

- `src/fingerprint.0` 通过 `check / graph / size`,展示真实的 `std.args` / `std.fs` / `std.mem` / `std.codec` 用法。
- 本机 darwin-arm64 direct executable backend 运行 hosted fs/args 程序返回 `CGEN004`。
- e2e 同时支持"成功执行"与"触发 `CGEN004`"两种结果:前者校验 JSON 输出,后者校验诊断码。

把边界写进 e2e 是为了让仓库展示 Zero 的真实工程状态,而不是伪造一个当前版本不能稳定复现的 CLI runtime。

## 演示文档

- 中文演示: [docs/demo.md](./docs/demo.md)
- English demo: [docs/demo.en.md](./docs/demo.en.md)
