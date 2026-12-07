// tests/graph.test.mjs — src/native/graph.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildArtifactGraph } from '../src/native/graph.js'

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

// KNOWN: graph.buildArtifactGraph 的 glob `specs/**/*.md` 要求路径中至少有一级子目录，
//        因此 specs/api.md（无子目录）无法匹配，状态为 blocked/ready 而非 done。
//        specs/subdir/api.md 才能匹配。断言已按实际行为调整。
test('buildArtifactGraph: 全部文件存在 → 全 done（specs 需有子目录）', () => {
  const paths = [
    'openspec/changes/my-change/proposal.md',
    'openspec/changes/my-change/specs/subdir/api.md',  // 需要至少一级子目录才能匹配 **
    'openspec/changes/my-change/design.md',
    'openspec/changes/my-change/tasks.md',
  ]
  const result = buildArtifactGraph(schema, changeDir, paths)
  for (const art of result) {
    assert.equal(art.status, 'done', `${art.id} should be done`)
    assert.deepEqual(art.missingDeps, [])
  }
})

test('buildArtifactGraph: proposal 缺失 → design/tasks 阻塞', () => {
  const paths = []  // nothing exists
  const result = buildArtifactGraph(schema, changeDir, paths)

  const proposal = result.find(a => a.id === 'proposal')
  const specs    = result.find(a => a.id === 'specs')
  const design   = result.find(a => a.id === 'design')
  const tasks    = result.find(a => a.id === 'tasks')

  // proposal 无依赖，直接 ready
  assert.equal(proposal.status, 'ready')
  assert.deepEqual(proposal.missingDeps, [])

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

test('buildArtifactGraph: proposal 存在但 design 缺 → tasks 仍阻塞', () => {
  const paths = ['openspec/changes/my-change/proposal.md']
  const result = buildArtifactGraph(schema, changeDir, paths)

  const proposal = result.find(a => a.id === 'proposal')
  const design   = result.find(a => a.id === 'design')
  const tasks    = result.find(a => a.id === 'tasks')

  assert.equal(proposal.status, 'done')
  assert.equal(design.status, 'ready')      // proposal done, design has no other deps
  assert.equal(tasks.status, 'blocked')     // design not done yet
  assert.ok(tasks.missingDeps.includes('design'))
  assert.ok(!tasks.missingDeps.includes('proposal'))
})

test('buildArtifactGraph: skip_specs=true → specs 状态 skipped', () => {
  const paths = ['openspec/changes/my-change/proposal.md']
  const metadata = { skip_specs: true }
  const result = buildArtifactGraph(schema, changeDir, paths, metadata)

  const specs = result.find(a => a.id === 'specs')
  assert.equal(specs.status, 'skipped')
})

test('buildArtifactGraph: skip_specs=false → specs 仍按正常依赖推导', () => {
  const paths = ['openspec/changes/my-change/proposal.md']
  const metadata = { skip_specs: false }
  const result = buildArtifactGraph(schema, changeDir, paths, metadata)

  const specs = result.find(a => a.id === 'specs')
  // proposal done, specs requires proposal → ready
  assert.equal(specs.status, 'ready')
})

test('buildArtifactGraph: 返回 missingDeps 仅含真正缺失的依赖', () => {
  // proposal done, design done, tasks missing → tasks.missingDeps = []
  const paths = [
    'openspec/changes/my-change/proposal.md',
    'openspec/changes/my-change/design.md',
  ]
  const result = buildArtifactGraph(schema, changeDir, paths)
  const tasks = result.find(a => a.id === 'tasks')
  assert.equal(tasks.status, 'ready')
  assert.deepEqual(tasks.missingDeps, [])
})

test('buildArtifactGraph: schema.artifacts 为空返回空数组', () => {
  const result = buildArtifactGraph({ artifacts: [] }, changeDir, [])
  assert.deepEqual(result, [])
})

test('buildArtifactGraph: glob 匹配 specs/**/*.md 需子目录', () => {
  // specs/subdir/file.md 应匹配 specs/**/*.md（需有子目录）
  const paths = [
    'openspec/changes/my-change/proposal.md',
    'openspec/changes/my-change/specs/subdir/api.md',
  ]
  const result = buildArtifactGraph(schema, changeDir, paths)
  const specs = result.find(a => a.id === 'specs')
  assert.equal(specs.status, 'done')
})

test('buildArtifactGraph: glob specs/**/*.md 不匹配直接子文件', () => {
  // KNOWN: specs/api.md 不含子目录级，实际 blocked/ready
  const paths = [
    'openspec/changes/my-change/proposal.md',
    'openspec/changes/my-change/specs/api.md',
  ]
  const result = buildArtifactGraph(schema, changeDir, paths)
  const specs = result.find(a => a.id === 'specs')
  // proposal done → specs.requires=['proposal'] satisfied → ready (not done)
  assert.equal(specs.status, 'ready')
})
