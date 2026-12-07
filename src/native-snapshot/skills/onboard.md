# opsx-onboard（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-onboard` 命令，或明确要求引导新用户了解 OpenSpec 工作流。

## 语义（来自 OpenSpec 1.14.3）
引导新用户走完一个完整的 OpenSpec 工作循环：初始化工作区 → propose → apply → sync → archive。适合首次使用 OpenSpec 或需要了解完整流程的用户。

输入：无（全程交互式引导）。
输出：一个示例变更的完整工件集合，以及用户对 OpenSpec 工作流的理解。

## 执行步骤
1. **介绍阶段**：说明 OpenSpec 工作流的核心理念（规范先行、需求可追溯）和主要命令。
2. **初始化检查**：检查工作区是否有 `openspec/` 目录：
   - 若没有，建议初始化目录结构（创建 `openspec/specs/`、`openspec/changes/`）。
3. **示例变更引导**：
   a. 引导用户描述一个小需求（建议用真实项目的简单功能）。
   b. 执行 `/opsx-propose` 语义，生成示例变更工件。
   c. 解释每个工件的作用（.openspec.yaml / proposal.md / specs / tasks.md）。
4. **实现引导**：
   a. 引导用户执行 `/opsx-apply` 实现示例任务。
   b. 展示任务勾选的机制。
5. **同步与归档引导**：
   a. 引导用户执行 `/opsx-sync` 合并主规范。
   b. 引导用户执行 `/opsx-archive` 归档变更。
6. **总结**：列出完整的命令参考卡，说明在哪些场景使用哪些命令。

## 停止条件（STOP gate）
- 每个阶段完成后停止，等待用户确认继续（确保用户理解每步的意义）。
- 用户可以在任何步骤跳出 onboard 模式，直接使用具体命令。
- onboard 完成后停止，不自动开始任何实际项目的变更。
