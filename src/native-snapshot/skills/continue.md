# opsx-continue（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-continue` 命令，或明确要求继续当前进行中的变更。

## 语义（来自 OpenSpec 1.14.3）
为进行中的变更生成下一个缺失工件，按 schema 依赖图顺序推进：proposal → specs → design → tasks。自动检测当前变更状态，找出缺失的下一个工件并生成它。

输入：已有的变更目录（`openspec/changes/<name>/`）。
输出：下一个应生成的工件文件。

## 执行步骤
1. 识别当前活跃的变更目录（若存在多个，列出并请用户选择）。
2. 读取 `spec-driven` schema 的依赖图：
   - `proposal`（无依赖）→ `specs`（依赖 proposal）→ `design`（依赖 proposal）→ `tasks`（依赖 proposal + design）
3. 检查每个工件是否已存在：
   - `proposal.md` 是否存在？
   - `specs/` 目录是否有内容？
   - `design.md` 是否存在？
   - `tasks.md` 是否存在？
4. 按依赖顺序找到第一个缺失的工件，生成它。
5. 报告生成结果，说明下一步可执行的操作。

## 停止条件（STOP gate）
- 生成一个工件后停止，等待用户确认再继续下一个（除非用户明确要求连续生成，此时使用 `/opsx-ff`）。
- 所有工件均已存在且 tasks.md 有未勾选任务：提示用户执行 `/opsx-apply`。
- 所有任务已完成：提示用户执行 `/opsx-sync` 和 `/opsx-archive`。
