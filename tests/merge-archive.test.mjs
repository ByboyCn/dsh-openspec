// tests/merge-archive.test.mjs — src/native/merge.js + src/native/archive.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { planSync, previewSyncPlan, applySyncPlan } from '../src/native/merge.js'
import { planArchive, previewArchive, executeArchive } from '../src/native/archive.js'

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dsh-merge-'))
}

// ── planSync ───────────────────────────────────────────────────────────────

test('planSync: ADDED 生成 create write', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [],
    deltas: [{
      path: 'openspec/changes/ch1/specs/api/spec.md',
      text: [
        '## ADDED Requirements',
        '',
        '### Requirement: Hello',
        '',
        '系统必须打招呼。',
      ].join('\n'),
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'create')
  assert.ok(write, '应有 create write')
  assert.equal(write.path, 'openspec/specs/api/spec.md')
  assert.ok(write.content.includes('### Requirement: Hello'))
  assert.ok(write.content.includes('系统必须打招呼。'))
})

test('planSync: MODIFIED 目标存在时 action=update', () => {
  const mainSpec = [
    '# API Specification',
    '',
    '## Purpose',
    '',
    'p',
    '',
    '## Requirements',
    '',
    '### Requirement: Hello',
    '',
    '旧内容',
    '',
  ].join('\n')
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [{ path: 'openspec/specs/api/spec.md', text: mainSpec }],
    deltas: [{
      path: 'openspec/changes/ch1/specs/api/spec.md',
      text: [
        '## MODIFIED Requirements',
        '',
        '### Requirement: Hello',
        '',
        'New stuff',
      ].join('\n'),
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'update')
  assert.ok(write)
  assert.ok(write.content.includes('New stuff'))
  assert.equal(write.path, 'openspec/specs/api/spec.md')
})

test('planSync: MODIFIED 目标不存在时记 ERROR 且不产生写入', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [],
    deltas: [{
      path: 'openspec/changes/ch1/specs/api/spec.md',
      text: [
        '## MODIFIED Requirements',
        '',
        '### Requirement: Missing',
        '',
        'content',
      ].join('\n'),
    }],
  })
  assert.equal(plan.ok, false)
  assert.equal(plan.writes.length, 0)
  const error = plan.issues.find(i => i.level === 'ERROR')
  assert.ok(error, '应有 ERROR')
  assert.match(error.message, /MODIFIED failed: requirement "Missing" does not exist/)
})

test('planSync: REMOVED 目标存在时生成 remove write', () => {
  const mainSpec = [
    '# API Specification',
    '',
    '## Requirements',
    '',
    '### Requirement: Old',
    '',
    '旧需求',
    '',
    '### Requirement: Keep',
    '',
    '保留',
    '',
  ].join('\n')
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [{ path: 'openspec/specs/api/spec.md', text: mainSpec }],
    deltas: [{
      path: 'openspec/changes/ch1/specs/api/spec.md',
      text: [
        '## REMOVED Requirements',
        '',
        '### Requirement: Old',
        '',
        '**Reason**: 不再需要',
      ].join('\n'),
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'update')
  assert.ok(write)
  assert.equal(write.path, 'openspec/specs/api/spec.md')
  assert.ok(!write.content.includes('### Requirement: Old'))
  assert.ok(write.content.includes('### Requirement: Keep'))
})

test('planSync: retireCapabilities=true 且需求全删时生成 remove write', () => {
  const mainSpec = [
    '# API Specification',
    '',
    '## Requirements',
    '',
    '### Requirement: Only',
    '',
    '唯一需求',
    '',
  ].join('\n')
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [{ path: 'openspec/specs/api/spec.md', text: mainSpec }],
    deltas: [{
      path: 'openspec/changes/ch1/specs/api/spec.md',
      text: [
        '## REMOVED Requirements',
        '',
        '### Requirement: Only',
        '',
        '**Reason**: 退役',
      ].join('\n'),
    }],
    retireCapabilities: true,
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'remove')
  assert.ok(write, '应有 remove write')
  assert.equal(write.path, 'openspec/specs/api/spec.md')
})

// ── previewSyncPlan ────────────────────────────────────────────────────────

test('previewSyncPlan: ok=true 时含写入数量行', () => {
  const plan = { changeName: 'ch1', ok: true, writes: [{ action: 'create', path: 'a.md' }], issues: [] }
  const preview = previewSyncPlan(plan)
  assert.ok(preview.text.includes('主 specs 变更（1 个文件）：'))
  assert.ok(preview.text.includes('创建 a.md'))
  assert.deepEqual(preview.files, ['a.md'])
})

test('previewSyncPlan: ok=false 时报拒绝同步', () => {
  const plan = { ok: false, writes: [], issues: [{ level: 'ERROR', message: 'oops' }] }
  const preview = previewSyncPlan(plan)
  assert.ok(preview.text.includes('存在错误，已拒绝同步。'))
  assert.ok(preview.text.includes('错误（1）'))
})

// ── applySyncPlan ──────────────────────────────────────────────────────────

test('applySyncPlan: 写入文件到磁盘', async () => {
  const cwd = await makeTempDir()
  try {
    const plan = {
      ok: true,
      writes: [{
        action: 'create',
        path: 'openspec/specs/sub/spec.md',
        content: '# Content',
      }],
      issues: [],
    }
    const result = await applySyncPlan({ cwd, plan })
    assert.deepEqual(result.written, ['openspec/specs/sub/spec.md'])
    const text = await fs.readFile(path.join(cwd, 'openspec', 'specs', 'sub', 'spec.md'), 'utf8')
    assert.equal(text, '# Content')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('applySyncPlan: remove 时实际删除文件并返回路径', async () => {
  const cwd = await makeTempDir()
  try {
    const target = path.join(cwd, 'openspec', 'specs', 'some', 'spec.md')
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, '# old', 'utf8')

    const plan = {
      ok: true,
      writes: [{ action: 'remove', path: 'openspec/specs/some/spec.md', content: '' }],
      issues: [],
    }
    const result = await applySyncPlan({ cwd, plan })
    assert.deepEqual(result.written, ['openspec/specs/some/spec.md'])
    const exists = await fs.access(target).then(() => true).catch(() => false)
    assert.equal(exists, false, '文件应已被删除')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('applySyncPlan: ok=false 的 plan 拒绝执行', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => applySyncPlan({ cwd, plan: { ok: false, writes: [], issues: [] } }),
      /refusing to apply a sync plan that is not marked ok/,
    )
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

// ── planArchive ────────────────────────────────────────────────────────────

test('planArchive: 正常情况返回 ok=true 含路径', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: { found: true },
    validation: { issues: [] },
    syncPlan: { ok: true, writes: [], issues: [] },
    targetExists: false,
  })
  assert.equal(plan.ok, true)
  assert.equal(plan.move.from, 'openspec/changes/my-change')
  assert.equal(plan.archiveRel, 'openspec/changes/archive/2026-01-15-my-change')
  assert.equal(plan.move.to, 'openspec/changes/archive/2026-01-15-my-change')
})

test('planArchive: targetExists=true 返回 ok=false', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: { found: true },
    validation: { issues: [] },
    syncPlan: { ok: true, writes: [], issues: [] },
    targetExists: true,
  })
  assert.equal(plan.ok, false)
  assert.ok(plan.issues.some(i => i.level === 'ERROR'))
})

test('planArchive: 有验证错误返回 ok=false', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: { found: true },
    validation: { summary: { errors: 2, warnings: 0 } },
    syncPlan: { ok: true, writes: [], issues: [] },
    targetExists: false,
  })
  assert.equal(plan.ok, false)
  assert.ok(plan.issues.some(i => i.message.includes('2 error(s)')))
})

test('planArchive: syncPlan 无写入时记 INFO', () => {
  const syncPlan = { ok: true, writes: [], issues: [] }
  const plan = planArchive({
    changeName: 'ch',
    localDate: '2026-01-01',
    metadata: { found: true },
    validation: { issues: [] },
    syncPlan,
    targetExists: false,
  })
  assert.equal(plan.ok, true)
  assert.ok(
    plan.issues.some(i => i.level === 'INFO' && i.message === 'the sync plan contains no main-spec changes'),
  )
})

test('planArchive: syncPlan 有写入时纳入 plan.write', () => {
  const syncPlan = { ok: true, writes: [{ action: 'create', path: 'x.md' }], issues: [] }
  const plan = planArchive({
    changeName: 'ch',
    localDate: '2026-01-01',
    metadata: { found: true },
    validation: { issues: [] },
    syncPlan,
    targetExists: false,
  })
  assert.equal(plan.ok, true)
  assert.equal(plan.write, syncPlan)
})

test('planArchive: 缺 syncPlan 且未声明 skip_specs 返回 ok=false', () => {
  const plan = planArchive({
    changeName: 'ch',
    localDate: '2026-01-01',
    metadata: { found: true },
    validation: { issues: [] },
    targetExists: false,
  })
  assert.equal(plan.ok, false)
  assert.ok(plan.issues.some(i => i.message.includes('no valid sync plan was supplied')))
  assert.equal(plan.write, null)
})

// ── previewArchive ─────────────────────────────────────────────────────────

test('previewArchive: ok=true 时显示目标目录与移动', () => {
  const plan = {
    ok: true,
    changeName: 'ch1',
    archiveRel: 'openspec/changes/archive/2026-01-01-ch1',
    move: {
      from: 'openspec/changes/ch1',
      to: 'openspec/changes/archive/2026-01-01-ch1',
    },
    issues: [],
  }
  const preview = previewArchive(plan)
  assert.ok(preview.text.includes('目标目录：openspec/changes/archive/2026-01-01-ch1'))
  assert.ok(preview.text.includes('移动：openspec/changes/ch1 -> openspec/changes/archive/2026-01-01-ch1'))
  assert.equal(preview.target, 'openspec/changes/archive/2026-01-01-ch1')
})

test('previewArchive: ok=false 时报拒绝归档', () => {
  const plan = { ok: false, issues: [{ level: 'ERROR', message: 'blocked' }] }
  const preview = previewArchive(plan)
  assert.ok(preview.text.includes('存在错误，已拒绝归档。'))
  assert.ok(preview.text.includes('blocked'))
})

// ── executeArchive ─────────────────────────────────────────────────────────

test('executeArchive: 移动变更目录到归档目录', async () => {
  const cwd = await makeTempDir()
  try {
    // 创建 source 目录
    const sourceDir = path.join(cwd, 'openspec', 'changes', 'my-change')
    await fs.mkdir(sourceDir, { recursive: true })
    await fs.writeFile(path.join(sourceDir, 'proposal.md'), '# P', 'utf8')

    const plan = planArchive({
      changeName: 'my-change',
      localDate: '2026-01-01',
      metadata: { found: true },
      validation: { issues: [] },
      syncPlan: { ok: true, writes: [], issues: [] },
      targetExists: false,
    })
    assert.equal(plan.ok, true)

    const result = await executeArchive({ cwd, plan })
    assert.equal(result.target, 'openspec/changes/archive/2026-01-01-my-change')
    assert.equal(result.moved, true)

    // Source no longer exists
    const sourceExists = await fs.access(sourceDir).then(() => true).catch(() => false)
    assert.equal(sourceExists, false, '源目录应已移走')

    // Target exists
    const targetDir = path.join(cwd, 'openspec', 'changes', 'archive', '2026-01-01-my-change')
    const targetExists = await fs.access(targetDir).then(() => true).catch(() => false)
    assert.equal(targetExists, true, '归档目录应存在')

    // File inside target
    const propExists = await fs.access(path.join(targetDir, 'proposal.md')).then(() => true).catch(() => false)
    assert.equal(propExists, true, '归档内文件应保留')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('executeArchive: plan.ok=false 时抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => executeArchive({ cwd, plan: { ok: false, issues: [] } }),
      /refusing to execute an unsafe archive plan/,
    )
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})
