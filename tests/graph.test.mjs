// tests/graph.test.mjs — src/native/graph.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { validateSchemaGraph, computeArtifactStates } from '../src/native/graph.js'
import { writeText } from '../src/native/fsio.js'

// Schema fixture matching builtin spec-driven schema
const schema = {
  name: 'spec-driven',
  artifacts: [
    { id: 'proposal', generates: 'proposal.md', requires: [] },
    { id: 'specs',    generates: 'specs/**/*.md', requires: ['proposal'] },
    { id: 'design',   generates: 'design.md',    requires: ['proposal'] },
    { id: 'tasks',    generates: 'tasks.md',      requires: ['proposal', 'design'] },
  ],
}
const changeDir = 'openspec/changes/my-change'

async function makeWorkspace() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dsh-graph-'))
}

/**
 * 在临时工作区里造出指定的变更内文件，然后按 schema 推导状态。
 * `relPaths` 是 change 目录内的相对路径（例如 `proposal.md`）。
 */
async function statesFor(relPaths, { schemaOverride = schema, skipSpecs = false } = {}) {
  const cwd = await makeWorkspace()
  try {
    for (const rel of relPaths) await writeText(cwd, `${changeDir}/${rel}`, 'x')
    return await computeArtifactStates(cwd, changeDir, schemaOverride, { skipSpecs })
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
}

/** 按 id 从 computeArtifactStates 结果里取一行。 */
function row(result, id) {
  return result.artifacts.find(a => a.id === id)
}

test('computeArtifactStates: 全部文件存在 → 全 done（specs 需有子目录）', async () => {
  // `specs/**/*.md` 的 `**` 翻译成 `(?:[^/]+/)*`，仍可匹配零层子目录，
  // 因此 specs/api.md 同样算作 specs 的产物。
  const result = await statesFor([
    'proposal.md',
    'specs/api.md',
    'design.md',
    'tasks.md',
  ])
  for (const art of result.artifacts) {
    assert.equal(art.status, 'done', `${art.id} should be done`)
    assert.equal(art.missingDeps, undefined)
  }
  assert.equal(result.isPlanningComplete, true)
})

test('computeArtifactStates: proposal 缺失 → design/tasks 阻塞', async () => {
  const result = await statesFor([])

  const proposal = row(result, 'proposal')
  const specs    = row(result, 'specs')
  const design   = row(result, 'design')
  const tasks    = row(result, 'tasks')

  // proposal 无依赖，直接 ready
  assert.equal(proposal.status, 'ready')

  // specs requires proposal → blocked
  assert.equal(specs.status, 'blocked')
  assert.ok(specs.missingDeps.includes('proposal'))

  // design requires proposal → blocked
  assert.equal(design.status, 'blocked')
  assert.ok(design.missingDeps.includes('proposal'))

  // tasks requires proposal + design → both missing → blocked
  assert.equal(tasks.status, 'blocked')
  assert.ok(tasks.missingDeps.includes('proposal'))
  assert.ok(tasks.missingDeps.includes('design'))
})

test('computeArtifactStates: proposal 存在但 design 缺 → tasks 仍阻塞', async () => {
  const result = await statesFor(['proposal.md'])

  const proposal = row(result, 'proposal')
  const design   = row(result, 'design')
  const tasks    = row(result, 'tasks')

  assert.equal(proposal.status, 'done')
  assert.equal(design.status, 'ready')      // proposal done, design has no other deps
  assert.equal(tasks.status, 'blocked')     // design not done yet
  assert.ok(tasks.missingDeps.includes('design'))
  assert.ok(!tasks.missingDeps.includes('proposal'))
})

test('computeArtifactStates: skipSpecs=true → specs 状态 skipped', async () => {
  const result = await statesFor(['proposal.md'], { skipSpecs: true })

  const specs = row(result, 'specs')
  assert.equal(specs.status, 'skipped')
})

test('computeArtifactStates: skipSpecs=false → specs 仍按正常依赖推导', async () => {
  const result = await statesFor(['proposal.md'], { skipSpecs: false })

  const specs = row(result, 'specs')
  // proposal done, specs requires proposal → ready
  assert.equal(specs.status, 'ready')
})

test('computeArtifactStates: skipSpecs=true 时被跳过的 specs 满足依赖方', async () => {
  const skippedSchema = {
    name: 'spec-driven',
    artifacts: [
      { id: 'proposal', generates: 'proposal.md', requires: [] },
      { id: 'specs',    generates: 'specs/**/*.md', requires: ['proposal'] },
      { id: 'tasks',    generates: 'tasks.md',      requires: ['proposal', 'specs'] },
    ],
  }
  const result = await statesFor(['proposal.md'], {
    schemaOverride: skippedSchema,
    skipSpecs: true,
  })

  assert.equal(row(result, 'specs').status, 'skipped')
  assert.equal(row(result, 'tasks').status, 'ready')
})

test('computeArtifactStates: 返回 missingDeps 仅含真正缺失的依赖', async () => {
  // proposal done, design done, tasks missing → tasks.missingDeps 不存在
  const result = await statesFor(['proposal.md', 'design.md'])
  const tasks = row(result, 'tasks')
  assert.equal(tasks.status, 'ready')
  assert.equal(tasks.missingDeps, undefined)
})

test('computeArtifactStates: schema.artifacts 为空返回空数组', async () => {
  const result = await statesFor([], { schemaOverride: { artifacts: [] } })
  assert.deepEqual(result.artifacts, [])
  assert.equal(result.isPlanningComplete, false)
})

test('computeArtifactStates: glob 匹配 specs/**/*.md 含子目录', async () => {
  const result = await statesFor(['proposal.md', 'specs/subdir/api.md'])
  const specs = row(result, 'specs')
  assert.equal(specs.status, 'done')
})

test('computeArtifactStates: glob specs/**/*.md 也匹配直接子文件', async () => {
  // `**/` 允许零层，因此 specs/api.md 同样命中
  const result = await statesFor(['proposal.md', 'specs/api.md'])
  const specs = row(result, 'specs')
  assert.equal(specs.status, 'done')
})

test('computeArtifactStates: nextSteps 在规划未完成时列出 ready 产物', async () => {
  const result = await statesFor(['proposal.md'])
  assert.ok(result.nextSteps.includes('create design (design.md)'))
  assert.ok(!result.nextSteps.some(step => step.startsWith('create proposal')))
})

test('computeArtifactStates: 规划完成且无 tracks 时 nextSteps 为 archive', async () => {
  const result = await statesFor(['proposal.md', 'specs/api.md', 'design.md', 'tasks.md'])
  assert.equal(result.isPlanningComplete, true)
  assert.deepEqual(result.nextSteps, ['archive'])
  assert.equal(result.tracks, null)
})

test('validateSchemaGraph: 合法 schema 无 issue', () => {
  const { issues, artifacts } = validateSchemaGraph(schema)
  assert.deepEqual(issues, [])
  assert.equal(artifacts.size, 4)
})

test('validateSchemaGraph: 重复 artifact id 报错', () => {
  const { issues, artifacts } = validateSchemaGraph({
    artifacts: [
      { id: 'proposal', generates: 'proposal.md', requires: [] },
      { id: 'proposal', generates: 'proposal-2.md', requires: [] },
    ],
  })
  assert.equal(artifacts.size, 1)
  assert.ok(issues.some(issue => /duplicate artifact id "proposal"/.test(issue.message)))
})

test('validateSchemaGraph: generates 缺失报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [{ id: 'proposal', requires: [] }],
  })
  assert.ok(issues.some(issue => /has no "generates" path/.test(issue.message)))
})

test('validateSchemaGraph: requires 指向未知 artifact 报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [{ id: 'tasks', generates: 'tasks.md', requires: ['ghost'] }],
  })
  assert.ok(issues.some(issue => /requires unknown artifact "ghost"/.test(issue.message)))
})

test('validateSchemaGraph: requires 不是序列时报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [{ id: 'proposal', generates: 'proposal.md', requires: 'design' }],
  })
  assert.ok(issues.some(issue => /"requires" must be a sequence of artifact ids/.test(issue.message)))
})

test('validateSchemaGraph: 依赖环报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [
      { id: 'a', generates: 'a.md', requires: ['b'] },
      { id: 'b', generates: 'b.md', requires: ['a'] },
    ],
  })
  assert.ok(issues.some(issue => /dependency cycle:/.test(issue.message)))
})

test('validateSchemaGraph: apply.requires 指向未知 artifact 报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [{ id: 'proposal', generates: 'proposal.md', requires: [] }],
    apply: { requires: ['ghost'], tracks: null },
  })
  assert.ok(issues.some(issue => /apply\.requires references unknown artifact "ghost"/.test(issue.message)))
})

test('validateSchemaGraph: apply.tracks 未被任何 artifact 生成时报错', () => {
  const { issues } = validateSchemaGraph({
    artifacts: [{ id: 'proposal', generates: 'proposal.md', requires: [] }],
    apply: { requires: [], tracks: 'tasks.md' },
  })
  assert.ok(issues.some(issue => /apply\.tracks "tasks\.md" is not generated by any artifact/.test(issue.message)))
})

test('validateSchemaGraph: apply.tracks 由 artifact 生成时通过', () => {
  const { issues } = validateSchemaGraph({
    ...schema,
    apply: { requires: ['tasks'], tracks: 'tasks.md' },
  })
  assert.deepEqual(issues, [])
})
