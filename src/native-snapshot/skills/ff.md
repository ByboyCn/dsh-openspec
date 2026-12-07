# opsx-ff（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-ff` 命令，或明确要求快进生成所有规划工件。

## 语义（来自 OpenSpec 1.14.3）
Fast-forward：跳过分步交互，直接连续生成变更的全部规划工件（proposal → specs → design → tasks）。适用于用户已经明确需求、希望一次性完成规划阶段的场景。

输入：变更名称（kebab-case）、目标描述、需求要点。
输出：与 `/opsx-propose` 相同的完整规划工件集合，一次性全部生成。

## 执行步骤
1. 确认变更名称和目标（若未提供则先询问，确认后不再停顿）。
2. 连续执行以下工件生成，不在每步停止等待确认：
   a. 创建 `openspec/changes/<kebab-name>/` 目录。
   b. 生成 `.openspec.yaml`（schema / created / goal）。
   c. 生成 `proposal.md`（Why / What Changes / Impact）。
   d. 生成 `specs/<capability>/spec.md`（SHALL 需求条目）。
   e. 生成 `design.md`（若变更涉及架构决策）。
   f. 生成 `tasks.md`（checkbox 任务清单）。
3. 全部生成完成后，一次性展示所有工件列表和内容摘要。
4. 停止，等待用户评审。

## 停止条件（STOP gate）
- 全部规划工件生成完毕后停止，不得自动进入 apply 阶段。
- 生成过程中发现关键信息缺失（如功能范围不明确）：停止，澄清后继续。
- 同名变更目录已存在：停止，提示用户选择覆盖或使用 `/opsx-continue` 续做。
