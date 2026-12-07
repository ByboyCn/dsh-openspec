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
      path: 'specs/api.md',
      parsed: [{ type: 'ADDED', target: 'openspec/specs/api.md', content: '# API\n' }],
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'create')
  assert.ok(write, '应有 create write')
  assert.equal(write.path, 'openspec/specs/api.md')
  assert.equal(write.content, '# API\n')
})

test('planSync: MODIFIED 目标存在时 action=modify', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [{ path: 'openspec/specs/api.md', text: '# Old\n' }],
    deltas: [{
      path: 'specs/api.md',
      parsed: [{ type: 'MODIFIED', target: 'openspec/specs/api.md', content: 'New stuff' }],
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'modify')
  assert.ok(write)
  assert.ok(write.content.includes('New stuff'))
})

test('planSync: MODIFIED 目标不存在时 action=create + WARNING', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [],
    deltas: [{
      path: 'delta.md',
      parsed: [{ type: 'MODIFIED', target: 'missing.md', content: 'content' }],
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.path === 'missing.md')
  assert.ok(write)
  assert.equal(write.action, 'create')
  const warn = plan.issues.find(i => i.level === 'WARNING')
  assert.ok(warn, '应有 WARNING')
})

test('planSync: REMOVED 生成 remove write', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [],
    deltas: [{
      path: 'delta.md',
      parsed: [{ type: 'REMOVED', target: 'openspec/specs/old.md', content: '' }],
    }],
  })
  assert.equal(plan.ok, true)
  const write = plan.writes.find(w => w.action === 'remove')
  assert.ok(write)
  assert.equal(write.path, 'openspec/specs/old.md')
})

test('planSync: retireCapabilities 加入 INFO issues', () => {
  const plan = planSync({
    changeName: 'ch1',
    mainSpecs: [],
    deltas: [],
    retireCapabilities: ['cap-A', 'cap-B'],
  })
  assert.equal(plan.ok, true)
  const infos = plan.issues.filter(i => i.level === 'INFO')
  assert.equal(infos.length, 2)
})

// ── previewSyncPlan ────────────────────────────────────────────────────────

test('previewSyncPlan: ok=true 时含写入数量行', () => {
  const plan = { ok: true, writes: [{ action: 'create', path: 'a.md' }], issues: [] }
  const preview = previewSyncPlan(plan)
  assert.ok(preview.text.includes('1 write'))
  assert.ok(preview.text.includes('CREATE'))
})

test('previewSyncPlan: ok=false 时报 FAILED', () => {
  const plan = { ok: false, issues: [{ level: 'ERROR', message: 'oops' }] }
  const preview = previewSyncPlan(plan)
  assert.ok(preview.text.includes('FAILED'))
})

// ── applySyncPlan ──────────────────────────────────────────────────────────

test('applySyncPlan: 写入文件到磁盘', async () => {
  const cwd = await makeTempDir()
  try {
    const plan = {
      ok: true,
      writes: [{ action: 'create', path: 'sub/file.md', content: '# Content' }],
      issues: [],
    }
    const result = await applySyncPlan({ cwd, plan })
    assert.ok(result.written.includes('sub/file.md'))
    const text = await fs.readFile(path.join(cwd, 'sub', 'file.md'), 'utf8')
    assert.equal(text, '# Content')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('applySyncPlan: remove 时不实际删文件但记录 REMOVED', async () => {
  const cwd = await makeTempDir()
  try {
    const plan = {
      ok: true,
      writes: [{ action: 'remove', path: 'some/file.md', content: null }],
      issues: [],
    }
    const result = await applySyncPlan({ cwd, plan })
    assert.ok(result.written.some(w => w.includes('REMOVED')))
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

// ── planArchive ────────────────────────────────────────────────────────────

test('planArchive: 正常情况返回 ok=true 含路径', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: {},
    validation: { errors: 0 },
    syncPlan: null,
    targetExists: false,
  })
  assert.equal(plan.ok, true)
  assert.equal(plan.sourceRel, 'openspec/changes/my-change')
  assert.equal(plan.archiveRel, 'openspec/changes/archive/2026-01-15-my-change')
})

test('planArchive: targetExists=true 返回 ok=false', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: {},
    validation: { errors: 0 },
    syncPlan: null,
    targetExists: true,
  })
  assert.equal(plan.ok, false)
  assert.ok(plan.issues.some(i => i.level === 'ERROR'))
})

test('planArchive: 有验证错误返回 ok=false', () => {
  const plan = planArchive({
    changeName: 'my-change',
    localDate: '2026-01-15',
    metadata: {},
    validation: { errors: 2 },
    syncPlan: null,
    targetExists: false,
  })
  assert.equal(plan.ok, false)
  assert.ok(plan.issues.some(i => i.message.includes('2 validation error')))
})

test('planArchive: syncPlan 有写入时加 INFO', () => {
  const syncPlan = { ok: true, writes: [{ action: 'create', path: 'x.md' }], issues: [] }
  const plan = planArchive({
    changeName: 'ch',
    localDate: '2026-01-01',
    metadata: {},
    validation: { errors: 0 },
    syncPlan,
    targetExists: false,
  })
  assert.equal(plan.ok, true)
  assert.ok(plan.issues.some(i => i.level === 'INFO'))
})

// ── previewArchive ─────────────────────────────────────────────────────────

test('previewArchive: ok=true 时显示 Source/Target', () => {
  const plan = {
    ok: true,
    sourceRel: 'openspec/changes/ch1',
    archiveRel: 'openspec/changes/archive/2026-01-01-ch1',
    issues: [],
  }
  const preview = previewArchive(plan)
  assert.ok(preview.text.includes('Source'))
  assert.ok(preview.text.includes('Target'))
})

test('previewArchive: ok=false 显示 FAILED', () => {
  const plan = { ok: false, issues: [{ level: 'ERROR', message: 'blocked' }] }
  const preview = previewArchive(plan)
  assert.ok(preview.text.includes('FAILED'))
})

// ── executeArchive ─────────────────────────────────────────────────────────

test('executeArchive: 移动变更目录到归档目录', async () => {
  const cwd = await makeTempDir()
  try {
    // 创建 source 目录
    const sourceDir = path.join(cwd, 'openspec', 'changes', 'my-change')
    await fs.mkdir(sourceDir, { recursive: true })
    await fs.writeFile(path.join(sourceDir, 'proposal.md'), '# P', 'utf8')

    const archivePlan = {
      ok: true,
      sourceRel: 'openspec/changes/my-change',
      archiveRel: 'openspec/changes/archive/2026-01-01-my-change',
      issues: [],
      syncPlan: null,
    }

    const result = await executeArchive({ cwd, plan: archivePlan })
    assert.equal(result.target, 'openspec/changes/archive/2026-01-01-my-change')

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
      /Cannot execute a failed archive plan/
    )
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})
