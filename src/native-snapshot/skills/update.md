# opsx-update（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-update` 命令，或明确要求修订规划工件。

## 语义（来自 OpenSpec 1.14.3）
只修订已有规划工件（proposal.md / design.md / specs/ / tasks.md），保持各工件之间互相一致。**不改产品代码**。若用户点名的工件不存在，指出该工件应由 `/opsx-propose` 生成。

输入：用户描述的修订意图、待修订的工件（可指定具体文件）。
输出：修订后的规划工件（仅限 openspec/changes/<name>/ 目录内）。

## 执行步骤
1. 确认当前变更目录（`openspec/changes/<name>/`），读取相关工件。
2. 理解用户的修订意图（新增需求、调整范围、补充设计细节等）。
3. 修订指定的工件：
   - `proposal.md`：更新 Why / What Changes / Impact 相关内容。
   - `specs/<capability>/spec.md`：调整 SHALL 语句，标记变更类型（ADDED / MODIFIED / REMOVED）。
   - `design.md`：更新技术方案细节。
   - `tasks.md`：同步任务清单（增删任务项，保持与 specs 一致）。
4. 检查所有工件之间的一致性（proposal 目标 ↔ specs 需求 ↔ tasks 任务）。
5. 报告已修改的文件列表和修改摘要。

## 停止条件（STOP gate）
- 若用户点名的工件不存在，停止并提示应先执行 `/opsx-propose` 生成该工件。
- 不修改产品代码；若有产品代码修改需求，提示使用 `/opsx-apply`。
- 已勾选的 tasks.md 任务项不得反勾（已完成的实现不可撤销）。
