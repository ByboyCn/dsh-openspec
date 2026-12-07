# opsx-sync（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-sync` 命令，或明确要求同步变更到主 specs。

## 语义（来自 OpenSpec 1.14.3）
将变更目录 `openspec/changes/<name>/specs/` 下的 delta（ADDED / MODIFIED / REMOVED / RENAMED requirement）合并进主规范 `openspec/specs/<capability>/spec.md`。合并前检查完成度（tasks.md 全部勾选），冲突以 delta 为准但保留主 spec 中未覆盖的内容，合并后做一致性校验。

输入：`openspec/changes/<name>/specs/**/*.md`（delta）、`openspec/specs/**/*.md`（主规范）。
输出：更新后的 `openspec/specs/<capability>/spec.md`。

## 执行步骤
1. 读取 `tasks.md`，检查所有任务是否已勾选；若有未完成任务，列出并停止。
2. 枚举 `openspec/changes/<name>/specs/` 下的所有 delta spec 文件。
3. 对每个 delta spec，找到对应的主规范文件（`openspec/specs/<capability>/spec.md`）：
   - 若主规范不存在，以 delta 内容创建新文件。
   - 若主规范已存在，按 ADDED / MODIFIED / REMOVED / RENAMED 语义合并：
     - ADDED：追加新需求条目。
     - MODIFIED：替换对应条目（以 delta 为准）。
     - REMOVED：删除对应条目。
     - RENAMED：更新条目标识符。
4. 保留主规范中所有未被 delta 覆盖的原有内容。
5. 合并完成后，逐条核验主规范中的需求覆盖率。
6. 报告合并结果（新增/修改/删除的条目数量）。

## 停止条件（STOP gate）
- tasks.md 存在未勾选任务：停止，提示先完成 `/opsx-apply`。
- 遇到无法自动解决的语义冲突：停止，展示冲突内容，请用户决策。
- 合并后校验发现需求缺失：停止，列出缺失条目，请用户确认。
