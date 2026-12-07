# OpenSpec Workbench

Spec-driven development (SDD) panel for DeepSeek Harness.

## Features

- **9 slash commands**: `/openspec-init`, `/opsx-explore`, `/opsx-propose`, `/opsx-apply`, `/opsx-update`, `/opsx-sync`, `/opsx-archive`, `/opsx-validate`, `/opsx-status`
- **Dual-ring overview**: Independent artifact and task progress meters
- **Change cards**: Collapsible cards with one-line summary, artifact chips, and native next-action split button
- **Pending acceptance**: Aggregated view of unchecked tasks across all changes
- **Session strip**: Compact 9-step status strip above the conversation feed
- **Human reports**: One-click report prompt for archived changes

## Requirements

- DSH 0.2.x or later
- No openspec CLI required — the plugin has a built-in semantic engine

## Commands

| Command | Description |
|---|---|
| `/openspec-init` | Initialize openspec/ skeleton |
| `/opsx-explore [topic]` | Read-only investigation |
| `/opsx-propose <name>` | Create a change and planning artifacts |
| `/opsx-apply [name]` | Implement tasks from tasks.md |
| `/opsx-update [name]` | Revise planning artifacts only |
| `/opsx-sync [name]` | Merge delta specs into main specs |
| `/opsx-archive [name]` | Archive a completed change |
| `/opsx-validate [name]` | Validate a change |
| `/opsx-status` | Show workspace status |

## License

MIT. Built-in OPSX skills snapshot from [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT, 1.14.3).
