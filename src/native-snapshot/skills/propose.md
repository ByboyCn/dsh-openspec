# opsx-propose（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-propose` 命令，或明确要求创建变更提案。

## 语义（来自 OpenSpec 1.14.3）
创建正式变更提案阶段。在 `openspec/changes/<kebab-name>/` 目录下生成规划工件。**不写产品代码**。写完全部规划工件后停止，等待用户评审。

输入：变更名称（kebab-case）、目标描述。
输出：`.openspec.yaml`、`proposal.md`、按需 `design.md`、`specs/<capability>/spec.md`、`tasks.md`。

续做语义：同名变更目录已存在时，只补充缺失工件；已有工件只读不改。

## 执行步骤
1. 确认变更名称（kebab-case），若未提供则引导用户输入。
2. 在 `openspec/changes/<kebab-name>/` 下创建：
   - `.openspec.yaml`：包含 `schema`（固定为 `spec-driven`）、`created`（ISO 日期）、`goal`（一句话目标）。
   - `proposal.md`：包含 `## Why`（背景与动机）、`## What Changes`（具体变更范围）、`## Impact`（影响面与风险）三节。
3. 若变更涉及技术架构决策，补充 `design.md`（技术方案详述）。
4. 在 `specs/<capability>/spec.md` 中用 `SHALL` 语句写出新增（ADDED）或修改（MODIFIED）的需求条目。
5. 生成 `tasks.md`：checkbox 清单，每项对应一个可独立实现的任务；涉及人工操作的任务添加 `[人工验收]` 标记。
6. **停止**，向用户展示已生成的工件列表，请求评审。

## 停止条件（STOP gate）
- 生成所有规划工件后必须停止，不得自动开始实现产品代码。
- 续做时：已存在的工件只读，不覆盖；只创建缺失工件。
- 任务清单（tasks.md）生成后等待用户确认再继续。
