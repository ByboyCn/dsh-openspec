# opsx-new（OpenSpec 工作流技能 · 内置回退）

## 触发
用户执行 `/opsx-new` 命令，或明确要求从头开始一个新变更。

## 语义（来自 OpenSpec 1.14.3）
交互式入口，引导用户描述变更意图并创建新变更提案。等价于 propose 的交互式版本：通过对话收集变更名称和目标描述，然后执行 propose 语义创建工件。

输入：用户的自然语言描述（变更意图）。
输出：与 `/opsx-propose` 相同的规划工件集合。

## 执行步骤
1. 向用户问候并说明将引导创建新变更。
2. 询问变更的核心意图：「你想解决什么问题，或实现什么功能？」
3. 根据用户回答，建议一个 kebab-case 变更名称（如 `add-user-auth`），并请用户确认或修改。
4. 询问变更的目标（一句话 goal），用于填充 `.openspec.yaml`。
5. 收集到足够信息后，执行 propose 语义：
   - 创建 `openspec/changes/<kebab-name>/` 目录。
   - 生成 `.openspec.yaml`、`proposal.md`、`specs/<capability>/spec.md`、`tasks.md`。
6. 生成完成后，停止并展示生成的工件列表，请用户评审。

## 停止条件（STOP gate）
- 信息收集完成并生成规划工件后必须停止。
- 若用户在交互中取消，不创建任何文件。
- 同名变更目录已存在：提示用户，建议使用 `/opsx-continue` 继续现有变更或选择新名称。
