# Zero Agent Repair Lab

> 用 Zero Lang 展示 agent-readable diagnostics、repair plan、capability graph 和 size metadata 的实验仓库。

English version: [README.en.md](./README.en.md)

## 这个仓库做什么

`zero-agent-repair-lab` 是一个 Zero Lang 编程实验项目。
它验证 Zero 当前最有优势的场景：
让 AI coding agent 读取结构化编译器输出，定位错误，生成修复计划，再复验代码。

仓库包含三部分：

- 一个可运行 smoke target：`src/main.0`
- 一个真实工具源文件：`src/fingerprint.0`
- 两组 repair cases：`immutable-buffer` 和 `missing-check`

当前 Zero 版本：`0.1.3`。
这个仓库按 Zero 0.1.3 的真实能力设计：
`check/test/graph/size/fix --plan --json` 是主路径；
带 `std.fs` / `std.args` 的 hosted CLI 在当前 direct executable backend 上会暴露 `CGEN004`，e2e 会把这个边界记录下来。

## 技术栈

| 层 | 技术 | 作用 |
| --- | --- | --- |
| 核心语言 | Zero Lang | 实现 smoke target、fingerprint tool 和 repair fixtures |
| 工具链 | Zero CLI | 生成 diagnostics、repair plan、graph、size、doctor reports |
| 自动化 | Node.js | 串起 e2e、断言 JSON 输出、保存报告 |
| 文档 | Markdown | 中文 README、英文 README、独立演示文档 |
| CI | GitHub Actions | 在 push / PR 上安装 Zero 并运行 e2e |

## 快速开始

安装 Zero：

```bash
curl -fsSL https://zerolang.ai/install.sh | sh
export PATH="$HOME/.zero/bin:$PATH"
```

运行完整 e2e：

```bash
npm test
```

成功后会看到：

```text
E2E passed. Reports written to .zero/reports
```

## 常用命令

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

## 项目结构

```text
.
├── src/
│   ├── main.0              # 可运行 smoke target
│   ├── lab.0               # 可测试的稳定函数
│   └── fingerprint.0       # 真实工具源文件，当前可 check/graph/size
├── repair-cases/
│   ├── immutable-buffer/   # TYP009: immutable array binding
│   └── missing-check/      # ERR003: fallible call must be checked
├── fixtures/               # demo 输入
├── scripts/run-e2e.mjs     # e2e 编排器
├── docs/demo.md            # 中文演示文档
└── docs/demo.en.md         # 英文演示文档
```

## E2E 覆盖范围

`npm test` 会验证：

- Zero CLI 版本是 `0.1.3`
- `zero doctor --json` 可以生成环境报告
- `zero check .` 通过
- `zero test .` 通过
- `zero run .` 输出 `zero-agent-repair-lab ready`
- `src/fingerprint.0` 可以通过 `zero check --json`
- `zero graph --json src/fingerprint.0` 包含 `args`、`fs`、`memory`、`alloc`、`codec`、`world`
- `zero size --json src/fingerprint.0` 生成 stdlib helper 和 size metadata
- `immutable-buffer/broken.0` 生成 `TYP009` 和 `make-binding-mutable`
- `missing-check/broken.0` 生成 `ERR003` 和 `check-or-rescue-fallible-call`
- fixed cases 重新 `check --json` 后通过
- `src/fingerprint.0` 的 runtime 路径被验证；能运行则校验 JSON 输出，不能运行则捕获 `CGEN004` 后端边界

报告会写入 `.zero/reports/`。
这个目录默认不提交，用于本地或 CI artifact。

## 为什么这个场景适合 Zero

Zero 当前的优势集中在 agent-readable toolchain：

- diagnostics 是结构化 JSON
- repair plan 有 `repair.id`、`fixSafety` 和 summary
- capability graph 能说明代码依赖哪些外部能力
- size report 能解释 stdlib helper 和 runtime shim 的 retained reasons
- 显式 `check` / `raises` 让错误流成为类型和工具都能读懂的事实

这个仓库把这些能力串成闭环：

```text
broken source
  -> zero check --json
  -> diagnostic code + repair metadata
  -> zero fix --plan --json
  -> fixed source
  -> zero check --json
  -> graph / size reports
```

## 已知边界

Zero 0.1.3 仍是 pre-1 experiment。
`src/fingerprint.0` 能通过 `check/graph/size`，并展示真实的 `std.args`、`std.fs`、`std.mem`、`std.codec` 使用。
当前本机 `darwin-arm64` direct executable backend 对 hosted fs/args 程序运行会返回 `CGEN004`。
e2e 同时支持未来版本或其他平台跑通该 CLI 的情况：能运行则校验 JSON 输出，不能运行则校验 `CGEN004` 边界。

这个边界已经写进 e2e：
它让仓库展示 Zero 的真实工程状态，而不是伪造一个当前版本不能稳定复现的 CLI runtime。

## 演示文档

中文演示：[docs/demo.md](./docs/demo.md)

English demo: [docs/demo.en.md](./docs/demo.en.md)
