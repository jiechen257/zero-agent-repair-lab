# 演示文档：Zero Agent Repair Lab

这份文档演示 Zero 在 agent 编程场景里的优势。
重点是结构化诊断、修复计划、能力图谱和 size metadata。

## 1. 环境检查

```bash
zero --version --json
zero doctor --json
```

当前仓库锁定的验证版本是 Zero `0.1.3`。

## 2. 跑基础包验证

```bash
zero check .
zero test .
zero run .
```

预期输出：

```text
ok
2 test(s) ok
zero-agent-repair-lab ready
```

这一步证明仓库有一个真正能执行的 Zero smoke target。

## 3. 查看真实工具源文件

`src/fingerprint.0` 是一个文件指纹工具源文件。
它使用：

- `std.args.get`
- `std.fs.readAll`
- `std.mem.fixedBufAlloc`
- `std.mem.bufBytes`
- `std.codec.crc32Bytes`
- `std.codec.hexEncode`
- `world.out.write`

先检查它：

```bash
zero check --json src/fingerprint.0
```

再生成能力图谱：

```bash
zero graph --json src/fingerprint.0 > .zero/reports/fingerprint-graph.json
```

关键字段：

```json
{
  "requiresCapabilities": ["args", "fs", "memory", "alloc", "codec", "world"]
}
```

这说明 Zero 能让 agent 看到程序依赖哪些外部能力。

## 4. 生成 size metadata

```bash
zero size --json src/fingerprint.0 > .zero/reports/fingerprint-size.json
```

报告会包含：

- `sizeBreakdown.summary`
- `stdlibHelpers`
- `runtimeShims`
- `retentionReasons`
- `optimizationHints`

这说明 Zero 能解释“为什么这些 helper 和 runtime shim 被保留”。

## 5. 演示 repair case：immutable buffer

破坏文件：

```bash
zero check --json repair-cases/immutable-buffer/broken.0
```

核心诊断：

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

查看修复计划：

```bash
zero fix --plan --json repair-cases/immutable-buffer/broken.0
```

人工应用修复后的文件：

```bash
zero check --json repair-cases/immutable-buffer/fixed.0
```

## 6. 演示 repair case：missing check

破坏文件：

```bash
zero check --json repair-cases/missing-check/broken.0
```

核心诊断：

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

这个 case 展示 Zero 如何把错误流显式暴露给 agent。
修复后的代码用 `check std.fs.createOrRaise(...)` 表示 fallible call 的传播路径。

## 7. 一键生成演示报告

```bash
npm test
```

输出目录：

```text
.zero/reports/
```

核心报告：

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

## 8. 当前版本边界

Zero 0.1.3 可以稳定完成 `check/test/graph/size/fix --plan --json`。
`src/fingerprint.0` 也能通过静态检查并生成能力图谱和 size report。

当前本机 direct executable backend 对 hosted fs/args 程序运行会返回 `CGEN004`。
这个边界被 e2e 捕获在：

```text
.zero/reports/fingerprint-runtime-boundary.txt
```

如果未来版本或其他平台能直接运行 `src/fingerprint.0`，e2e 会改为校验 JSON 输出，并写入：

```text
.zero/reports/fingerprint-runtime-output.json
```

这个仓库保留该边界，因为它是 agent 工具链实验的重要事实：
agent 需要读懂成功结果，也需要读懂当前版本真实失败的结构化边界。
