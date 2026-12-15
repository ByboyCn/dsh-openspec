# dsh-openspec

OpenSpec workbench plugin for DeepSeek Harness (DSH) — a spec-driven development (SDD) workflow: write the spec first, then implement, then verify, while maintaining the `openspec/` directory.

## Features

- **OpenSpec tab** — a third conversation view beside 对话 / 轨迹. It pins the
  bound change's nine-stage pipeline above the feed and adds a document preview
  (proposal / design / tasks / specs) rendered as Markdown, so a plan can be
  reviewed without leaving the conversation.
- **Stage pipeline with human gates** — four lanes (提案准备 0-2 → 审核完善 3-4 →
  执行完成 5-6 → 归档 7-8) with a gate between lanes at 起草 / 审阅 / 执行完成.
  A gate offers *send feedback to the AI* (`/opsx-update`), *confirm*, and the
  command that actually produces the missing work (`/opsx-propose`,
  `/opsx-apply`, `/opsx-archive`).
- **Workbench panel** — a sidebar panel to browse workspaces, changes,
  artifacts, task checklists, validation results and delta summaries.
- **`/opsx-*` command family** — slash commands that drive each phase.
- **Deterministic + AI paths** — `--yes` runs deterministic merges/archives
  locally; the default path drafts an AI prompt.
- **Agent tools** — `openspec_status`, `openspec_validate`, `openspec_init`.

## Requirements

- DeepSeek Harness (DSH) 0.2.x or newer (verified on 0.3.0-rc.2).

## Installation

```sh
dsh plugin add <path>      # e.g. dsh plugin add D:\source\dsh-openspec
```

or add it through the plugin manager (Plugin Manager → Install from local directory).

## Build

The plugin ships a host half and a browser half; the browser bundle inlines the
shared formatting helpers, so build before installing:

```sh
node tools/build.mjs       # writes dist/
```

## Commands

| Command | Description |
| --- | --- |
| `/openspec-init` | Initialize the `openspec/` skeleton (idempotent) |
| `/opsx-explore <topic>` | Read-only exploration and discussion |
| `/opsx-propose <name> [desc]` | Create a change with planning artifacts; re-run to generate the next missing artifact |
| `/opsx-apply [name]` | Implement following `tasks.md` |
| `/opsx-update [name] [req]` | Revise planning artifacts only |
| `/opsx-sync [name]` | Merge deltas into main specs; `--yes` deterministic, `--dry-run` preview |
| `/opsx-archive [name]` | Archive a change; `--yes` deterministic, `--dry-run` preview, `--skip-specs` move only |
| `/opsx-validate [name]` | Print validation results directly |
| `/opsx-status` | Print workspace state directly |

## Stage model

| Lane | Stages | Gate after |
| --- | --- | --- |
| 提案准备 | 0 创建中, 1 优化中, 2 起草 | 起草 — review the plan itself |
| 审核完善 | 3 生成中, 4 审阅 | 审阅 — review the generated specs and design |
| 执行完成 | 5 执行中, 6 执行完成 | 执行完成 — accept the implementation |
| 归档 | 7 归档中, 8 已归档 | — |

A stage is derived from the change's artifacts. Right-clicking any stage disc
offers *switch to this stage* or *back to automatic*; that intent, plus the gate
sign-offs, is stored in `openspec/changes/<name>/.openspec-panel.yaml` so the
native `.openspec.yaml` schema stays untouched.

## License

MIT. The bundled OpenSpec skills snapshot originates from
[Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT, v1.14.3).
