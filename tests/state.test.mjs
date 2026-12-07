// tests/state.test.mjs — src/native/state.js
// Tests computeWorkspaceState / computeChangeState
// Sets up a minimal openspec workspace in a temp directory.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { computeWorkspaceState, computeChangeState } from '../src/native/state.js'

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dsh-state-'))
}

/**
 * Build a minimal workspace in cwd:
 *   openspec/config.yaml
 *   openspec/changes/<changeName>/.openspec.yaml
 *   openspec/changes/<changeName>/proposal.md   (optional)
 *   openspec/changes/<changeName>/tasks.md      (optional)
 */
async function setupWorkspace(cwd, changeName, opts = {}) {
  const {
    configYaml = 'schema: spec-driven\n',
    metaYaml = 'schema: spec-driven\ncreated: "2026-01-01"\ngoal: "Test change"\n',
    proposalMd = null,
    tasksMd = null,
  } = opts

  const changeDir = path.join(cwd, 'openspec', 'changes', changeName)
  await fs.mkdir(path.join(cwd, 'openspec'), { recursive: true })
  await fs.writeFile(path.join(cwd, 'openspec', 'config.yaml'), configYaml, 'utf8')
  await fs.mkdir(changeDir, { recursive: true })
  await fs.writeFile(path.join(changeDir, '.openspec.yaml'), metaYaml, 'utf8')

  if (proposalMd !== null) {
    await fs.writeFile(path.join(changeDir, 'proposal.md'), proposalMd, 'utf8')
  }
  if (tasksMd !== null) {
    await fs.writeFile(path.join(changeDir, 'tasks.md'), tasksMd, 'utf8')
  }
}

// ── computeWorkspaceState ─────────────────────────────────────────────────

test('computeWorkspaceState: changes 目录存在时 status=ready', async () => {
  const cwd = await makeTempDir()
  try {
    await setupWorkspace(cwd, 'ch1')
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const ws = await computeWorkspaceState(cwd, config)
    assert.equal(ws.status, 'ready')
    assert.equal(ws.changes.length, 1)
    assert.equal(ws.changes[0].name, 'ch1')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeWorkspaceState: changes 目录不存在时 status=missing', async () => {
  const cwd = await makeTempDir()
  try {
    await fs.mkdir(path.join(cwd, 'openspec'), { recursive: true })
    // 不创建 changes 子目录
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const ws = await computeWorkspaceState(cwd, config)
    assert.equal(ws.status, 'missing')
    assert.equal(ws.changes.length, 0)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeWorkspaceState: archived 子目录计入 archivedCount', async () => {
  const cwd = await makeTempDir()
  try {
    await setupWorkspace(cwd, 'ch1')
    const archiveDir = path.join(cwd, 'openspec', 'changes', 'archive')
    await fs.mkdir(archiveDir, { recursive: true })
    await fs.mkdir(path.join(archiveDir, '2026-01-01-ch1'))

    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const ws = await computeWorkspaceState(cwd, config)
    assert.equal(ws.archivedCount, 1)
    assert.equal(ws.archived.length, 1)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

// ── computeChangeState ────────────────────────────────────────────────────

test('computeChangeState: tasks 计数来自 tasks.md', async () => {
  const cwd = await makeTempDir()
  try {
    const tasksMd = '- [x] done\n- [ ] todo\n'
    await setupWorkspace(cwd, 'ch1', { tasksMd })
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.tasks.total, 2)
    assert.equal(state.tasks.done, 1)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: listStatus=complete 当所有任务完成', async () => {
  const cwd = await makeTempDir()
  try {
    const tasksMd = '- [x] done1\n- [x] done2\n'
    await setupWorkspace(cwd, 'ch1', { tasksMd })
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.listStatus, 'complete')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: listStatus=in-progress 当任务部分完成', async () => {
  const cwd = await makeTempDir()
  try {
    const tasksMd = '- [x] done\n- [ ] not done\n'
    await setupWorkspace(cwd, 'ch1', { tasksMd })
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.listStatus, 'in-progress')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: listStatus=no-tasks 当无任务文件', async () => {
  const cwd = await makeTempDir()
  try {
    await setupWorkspace(cwd, 'ch1')  // no tasks.md
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.listStatus, 'no-tasks')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: isPlanningComplete 当 proposal/design/tasks 都存在', async () => {
  const cwd = await makeTempDir()
  try {
    const proposalMd = [
      '## Why',
      'Some reason.',
      '',
      '## What Changes',
      '- Change A',
    ].join('\n')
    await setupWorkspace(cwd, 'ch1', { proposalMd })

    const changeDir = path.join(cwd, 'openspec', 'changes', 'ch1')
    await fs.writeFile(path.join(changeDir, 'design.md'), '# Design\n', 'utf8')
    await fs.writeFile(path.join(changeDir, 'tasks.md'), '- [ ] t1\n', 'utf8')
    // spec-driven also requires a delta spec under specs/<capability>/.
    await fs.mkdir(path.join(changeDir, 'specs', 'capability-one'), { recursive: true })
    await fs.writeFile(path.join(changeDir, 'specs', 'capability-one', 'spec.md'), '# Spec Delta\n', 'utf8')

    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.isPlanningComplete, true)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: isPlanningComplete=false 缺少 design 时', async () => {
  const cwd = await makeTempDir()
  try {
    const proposalMd = [
      '## Why',
      'Reason.',
      '',
      '## What Changes',
      '- A',
    ].join('\n')
    await setupWorkspace(cwd, 'ch1', { proposalMd })
    // No design.md, no tasks.md

    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.isPlanningComplete, false)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: artifacts 包含期望 id', async () => {
  const cwd = await makeTempDir()
  try {
    await setupWorkspace(cwd, 'ch1')
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    const ids = state.artifacts.map(a => a.id)
    assert.ok(ids.includes('proposal'))
    assert.ok(ids.includes('design'))
    assert.ok(ids.includes('tasks'))
    assert.ok(ids.includes('specs'))
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('computeChangeState: proposal 存在时 summary 包含 goal', async () => {
  const cwd = await makeTempDir()
  try {
    const proposalMd = [
      '## Why',
      'The rationale.',
      '',
      '## What Changes',
      '- Change X',
    ].join('\n')
    await setupWorkspace(cwd, 'ch1', { proposalMd })
    const config = { schema: 'spec-driven', context: null, rules: {}, operations: {}, warnings: [] }
    const state = await computeChangeState(cwd, 'ch1', { projectConfig: config })
    assert.equal(state.summary.goal, 'Test change')
    assert.ok(state.summary.why !== undefined, 'summary.why 应存在')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})
