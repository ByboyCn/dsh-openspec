# opsx-archive（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-archive` 命令，或明确要求归档已完成的变更。

## 语义（来自 OpenSpec 1.14.3）
确认变更完成（tasks.md 全部勾选、sync 已执行），将 `openspec/changes/<name>/` 目录移动到 `openspec/changes/archive/<YYYY-MM-DD>-<name>/`。归档后主规范（openspec/specs/）成为事实源，变更目录仅作历史记录。

输入：已完成的变更目录路径。
输出：归档后的目录 `openspec/changes/archive/<YYYY-MM-DD>-<name>/`。

## 执行步骤
1. 读取 `openspec/changes/<name>/tasks.md`，确认所有任务已勾选（全为 `[x]`）。
2. 检查 `openspec/changes/<name>/.openspec.yaml`，确认 sync 状态（若有 synced 字段）。
3. 若未完成或未 sync，停止并提示用户。
4. 确定归档目标路径：`openspec/changes/archive/<YYYY-MM-DD>-<name>/`（日期为当天）。
5. 将变更目录整体移动到归档路径（保留所有元数据文件）。
6. 验证归档路径存在且内容完整。
7. 报告归档结果，说明主规范路径为后续参考。

## 停止条件（STOP gate）
- tasks.md 存在未勾选任务：停止，提示先完成 `/opsx-apply`。
- sync 未执行（主规范未更新）：停止，提示先执行 `/opsx-sync`。
- 目标归档路径已存在同名目录：停止，请用户确认是否覆盖或重命名。
