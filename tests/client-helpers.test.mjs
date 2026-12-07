// tests/client-helpers.test.mjs — src/client-helpers.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  helperNumber,
  helperCap,
  helperCollapse,
  changeSummaryInfo,
  artifactProgress,
  taskProgressInfo,
  workspaceProgress,
  deriveNextAction,
  pendingAcceptanceTasks,
  taskChecklistView,
  proposalSummaryDigest,
  stepOf,
  artifactStatusTone,
  reportLocalDate,
  reportOutputRelPath,
  applyProposalDigest,
  summaryNeedsProposalFallback,
  changePickerAvailable,
  changePickerOptions,
  changePickerLine,
} from '../src/client-helpers.js'

// ── helperNumber ──────────────────────────────────────────────────────────

test('helperNumber: 正整数原样返回', () => {
  assert.equal(helperNumber(5), 5)
  assert.equal(helperNumber(0), 0)
})

test('helperNumber: 非正整数返回 0', () => {
  assert.equal(helperNumber(-1), 0)
  assert.equal(helperNumber(1.5), 0)
  assert.equal(helperNumber('abc'), 0)
  assert.equal(helperNumber(undefined), 0)
  assert.equal(helperNumber(null), 0)
  assert.equal(helperNumber(Infinity), 0)
})

// ── helperCap ─────────────────────────────────────────────────────────────

test('helperCap: 短于 max 时原样返回', () => {
  assert.equal(helperCap('hello', 10), 'hello')
})

test('helperCap: 超过 max 时截断加 …', () => {
  const result = helperCap('abcdef', 3)
  assert.equal(result, 'abc\u2026')
})

test('helperCap: 非字符串返回空字符串', () => {
  assert.equal(helperCap(null, 10), '')
  assert.equal(helperCap(42, 10), '')
})

// ── helperCollapse ────────────────────────────────────────────────────────

test('helperCollapse: 多个空白合并为单空格并 trim', () => {
  assert.equal(helperCollapse('  hello   world  '), 'hello world')
  assert.equal(helperCollapse('a\n\nb'), 'a b')
})

test('helperCollapse: 非字符串返回空字符串', () => {
  assert.equal(helperCollapse(null), '')
})

// ── artifactProgress ──────────────────────────────────────────────────────

test('artifactProgress: 全 done', () => {
  const a = [{ status: 'done' }, { status: 'done' }]
  const r = artifactProgress(a)
  assert.equal(r.done, 2)
  assert.equal(r.total, 2)
  assert.equal(r.percent, 100)
})

test('artifactProgress: skipped 也算 done', () => {
  const a = [{ status: 'done' }, { status: 'skipped' }, { status: 'ready' }]
  const r = artifactProgress(a)
  assert.equal(r.done, 2)
  assert.equal(r.total, 3)
})

test('artifactProgress: 空数组', () => {
  const r = artifactProgress([])
  assert.equal(r.done, 0)
  assert.equal(r.total, 0)
  assert.equal(r.percent, 0)
})

test('artifactProgress: 非数组参数', () => {
  const r = artifactProgress(null)
  assert.equal(r.total, 0)
})

// ── taskProgressInfo ──────────────────────────────────────────────────────

test('taskProgressInfo: 全完成', () => {
  const tasks = [{ done: true }, { done: true }]
  const r = taskProgressInfo(tasks)
  assert.equal(r.done, 2)
  assert.equal(r.total, 2)
  assert.equal(r.remaining, 0)
  assert.equal(r.percent, 100)
  assert.equal(r.complete, true)
})

test('taskProgressInfo: 部分完成', () => {
  const tasks = [{ done: true }, { done: false }]
  const r = taskProgressInfo(tasks)
  assert.equal(r.done, 1)
  assert.equal(r.remaining, 1)
  assert.equal(r.complete, false)
})

test('taskProgressInfo: 空数组', () => {
  const r = taskProgressInfo([])
  assert.equal(r.complete, false)
  assert.equal(r.total, 0)
})

// ── workspaceProgress ─────────────────────────────────────────────────────

test('workspaceProgress: 多个 change 聚合', () => {
  const changes = [
    { artifacts: [{ status: 'done' }], tasks: [{ done: true }] },
    { artifacts: [{ status: 'ready' }], tasks: [{ done: false }] },
  ]
  const r = workspaceProgress(changes)
  assert.equal(r.changes, 2)
  assert.equal(r.artifacts.done, 1)
  assert.equal(r.artifacts.total, 2)
  assert.equal(r.tasks.done, 1)
  assert.equal(r.tasks.total, 2)
  assert.equal(r.hasContent, true)
})

test('workspaceProgress: 空数组', () => {
  const r = workspaceProgress([])
  assert.equal(r.changes, 0)
  assert.equal(r.hasContent, false)
  assert.equal(r.artifacts.empty, true)
  assert.equal(r.tasks.empty, true)
})

// ── deriveNextAction ──────────────────────────────────────────────────────

test('deriveNextAction: step < 3 → propose', () => {
  const r = deriveNextAction({ step: 2, name: 'ch', tasks: [] })
  assert.equal(r.kind, 'propose')
  assert.ok(r.line.includes('ch'))
})

test('deriveNextAction: step >= 3 且任务未完 → apply', () => {
  const r = deriveNextAction({ step: 3, name: 'ch', tasks: [{ done: false }] })
  assert.equal(r.kind, 'apply')
})

test('deriveNextAction: step >= 3 且全完成 → archive', () => {
  const r = deriveNextAction({ step: 5, name: 'ch', tasks: [{ done: true }] })
  assert.equal(r.kind, 'archive')
})

test('deriveNextAction: 无任务时任务 complete=false → apply', () => {
  // taskProgressInfo([]).complete === false → apply
  const r = deriveNextAction({ step: 3, name: 'ch', tasks: [] })
  assert.equal(r.kind, 'apply')
})

// ── pendingAcceptanceTasks ────────────────────────────────────────────────

test('pendingAcceptanceTasks: 按 acceptance 字段分组', () => {
  const changes = [
    {
      name: 'ch1',
      tasks: [
        { done: false, acceptance: 'manual', text: 'A' },
        { done: false, acceptance: 'automatic', text: 'B' },
        { done: true, acceptance: 'manual', text: 'C' },
      ],
    },
  ]
  const r = pendingAcceptanceTasks(changes)
  assert.equal(r.total, 2)
  assert.equal(r.manual.length, 1)
  assert.equal(r.automatic.length, 1)
  assert.equal(r.manual[0].changeName, 'ch1')
})

test('pendingAcceptanceTasks: 非数组返回默认', () => {
  const r = pendingAcceptanceTasks(null)
  assert.equal(r.total, 0)
})

// ── taskChecklistView ─────────────────────────────────────────────────────

test('taskChecklistView: 超过 8 条截断', () => {
  const tasks = Array.from({ length: 10 }, (_, i) => ({ done: false, title: `t${i}` }))
  const r = taskChecklistView(tasks)
  assert.equal(r.total, 10)
  assert.equal(r.shown, 8)
  assert.equal(r.hidden, 2)
  assert.equal(r.limited, true)
  assert.equal(r.items.length, 8)
})

test('taskChecklistView: 空数组', () => {
  const r = taskChecklistView([])
  assert.equal(r.total, 0)
  assert.equal(r.limited, false)
})

test('taskChecklistView: missing=true 当有 task 无 title', () => {
  const tasks = [{ done: false, title: null }]
  const r = taskChecklistView(tasks)
  assert.equal(r.missing, true)
})

// ── proposalSummaryDigest (client 版) ─────────────────────────────────────

test('proposalSummaryDigest (client): 提取 ## Why 和 ## Changes', () => {
  const md = [
    '## Why',
    'Some reason.',
    '',
    '## Changes',
    '- change A',
    '- change B',
  ].join('\n')
  const r = proposalSummaryDigest(md)
  assert.ok(r !== null)
  assert.ok(r.why.includes('reason'))
  assert.ok(r.changes.includes('change A'))
})

test('proposalSummaryDigest (client): 空/非字符串返回 null', () => {
  assert.equal(proposalSummaryDigest(''), null)
  assert.equal(proposalSummaryDigest(null), null)
})

test('proposalSummaryDigest (client): why 超 300 字符时截断', () => {
  const longReason = 'x'.repeat(350)
  const md = [`## Why`, longReason, ``, `## Changes`, `- item`].join('\n')
  const r = proposalSummaryDigest(md)
  assert.ok(r !== null)
  assert.equal(r.whyTruncated, true)
})

test('proposalSummaryDigest (client): changes 超 6 条时 changesHidden', () => {
  const items = Array.from({ length: 8 }, (_, i) => `- item${i}`)
  const md = ['## Why', 'reason', '', '## Changes', ...items].join('\n')
  const r = proposalSummaryDigest(md)
  assert.ok(r !== null)
  assert.equal(r.changes.length, 6)
  assert.equal(r.changesHidden, 2)
})

// ── stepOf ────────────────────────────────────────────────────────────────

test('stepOf: 数字 step 直接返回', () => {
  assert.equal(stepOf({ step: 5 }), 5)
  assert.equal(stepOf({ step: 0 }), 0)
})

test('stepOf: status 映射', () => {
  assert.equal(stepOf({ status: 'proposal' }), 1)
  assert.equal(stepOf({ status: 'design' }), 2)
  assert.equal(stepOf({ status: 'delta' }), 3)
  assert.equal(stepOf({ status: 'archived' }), 8)
  assert.equal(stepOf({ status: 'synced' }), 7)
})

test('stepOf: null/unknown 返回 0', () => {
  assert.equal(stepOf(null), 0)
  assert.equal(stepOf({ status: 'unknown_status' }), 0)
})

// ── artifactStatusTone ────────────────────────────────────────────────────

test('artifactStatusTone: 四态映射', () => {
  assert.equal(artifactStatusTone('done'), 'success')
  assert.equal(artifactStatusTone('skipped'), 'muted')
  assert.equal(artifactStatusTone('ready'), 'business')
  assert.equal(artifactStatusTone('blocked'), 'warn')
  assert.equal(artifactStatusTone('other'), 'default')
})

// ── reportLocalDate ───────────────────────────────────────────────────────

test('reportLocalDate: Date 对象格式化为 YYYY-MM-DD', () => {
  const d = new Date(2026, 0, 5) // Jan 5 2026
  const r = reportLocalDate(d)
  assert.equal(r, '2026-01-05')
})

test('reportLocalDate: 时间戳数字', () => {
  const d = new Date(2026, 11, 25) // Dec 25 2026
  const r = reportLocalDate(d.getTime())
  assert.equal(r, '2026-12-25')
})

test('reportLocalDate: 无效输入返回空字符串', () => {
  assert.equal(reportLocalDate('not-a-date'), '')
})

// ── reportOutputRelPath ───────────────────────────────────────────────────

test('reportOutputRelPath: 默认 name=report ext=md', () => {
  const r = reportOutputRelPath({ name: 'my-report', date: '2026-01-01' })
  assert.equal(r, 'docs/reports/my-report-2026-01-01.md')
})

test('reportOutputRelPath: name 中特殊字符替换为 _', () => {
  const r = reportOutputRelPath({ name: 'my report!', date: '2026-01-01' })
  assert.match(r, /my_report_/)
})

test('reportOutputRelPath: 自定义 ext', () => {
  const r = reportOutputRelPath({ name: 'out', date: '2026-01-01', ext: 'txt' })
  assert.ok(r.endsWith('.txt'))
})

// ── changeSummaryInfo ─────────────────────────────────────────────────────

test('changeSummaryInfo: 优先使用 goal', () => {
  const r = changeSummaryInfo({ goal: 'short goal', proposalDigest: { why: 'why text' } })
  assert.equal(r.source, 'goal')
  assert.ok(r.text.includes('short goal'))
})

test('changeSummaryInfo: 无 goal 时用 proposalDigest.why', () => {
  const r = changeSummaryInfo({ proposalDigest: { why: 'why text' } })
  assert.equal(r.source, 'why')
  assert.ok(r.text.includes('why text'))
})

test('changeSummaryInfo: 两者均无时 source=none', () => {
  const r = changeSummaryInfo({})
  assert.equal(r.source, 'none')
  assert.equal(r.text, '')
})

test('changeSummaryInfo: goal 超 120 字符时 truncated=true', () => {
  const r = changeSummaryInfo({ goal: 'x'.repeat(130) })
  assert.equal(r.truncated, true)
  assert.equal(r.text.length, 121) // 120 chars + '…'
})

// ── applyProposalDigest ───────────────────────────────────────────────────

test('applyProposalDigest: 合并 proposalDigest 字段', () => {
  const summary = { goal: 'g' }
  const digest = { why: 'w', changes: [] }
  const r = applyProposalDigest(summary, digest)
  assert.equal(r.goal, 'g')
  assert.deepEqual(r.proposalDigest, digest)
})

test('applyProposalDigest: digest 为 null 时原样返回 summary', () => {
  const summary = { goal: 'g' }
  const r = applyProposalDigest(summary, null)
  assert.deepEqual(r, summary)
})

// ── summaryNeedsProposalFallback ──────────────────────────────────────────

test('summaryNeedsProposalFallback: 有 proposalPath 且无 digest 时返回 true', () => {
  assert.equal(summaryNeedsProposalFallback({ proposalPath: 'p.md' }), true)
})

test('summaryNeedsProposalFallback: 已有 proposalDigest 返回 false', () => {
  assert.equal(summaryNeedsProposalFallback({ proposalPath: 'p.md', proposalDigest: {} }), false)
})

test('summaryNeedsProposalFallback: null 返回 false', () => {
  assert.equal(summaryNeedsProposalFallback(null), false)
})

// ── changePickerAvailable ─────────────────────────────────────────────────

test('changePickerAvailable: ≥2 个非 archived 变更返回 true', () => {
  const state = {
    changes: [
      { status: 'active' },
      { status: 'active' },
    ],
  }
  assert.equal(changePickerAvailable(state), true)
})

test('changePickerAvailable: 1 个时返回 false', () => {
  const state = { changes: [{ status: 'active' }] }
  assert.equal(changePickerAvailable(state), false)
})

test('changePickerAvailable: archived 不计入', () => {
  const state = {
    changes: [
      { status: 'archived' },
      { status: 'active' },
    ],
  }
  assert.equal(changePickerAvailable(state), false)
})

// ── changePickerOptions ───────────────────────────────────────────────────

test('changePickerOptions: 返回 value/label/hint 结构', () => {
  const state = {
    changes: [
      { name: 'ch1', status: 'active', goal: 'some goal' },
      { name: 'ch2', status: 'active', goal: '' },
    ],
  }
  const t = key => key
  const opts = changePickerOptions(state, t)
  assert.equal(opts.length, 2)
  assert.equal(opts[0].value, 'ch1')
  assert.equal(opts[0].label, 'ch1')
  assert.ok('hint' in opts[0])
})

test('changePickerOptions: archived 变更过滤', () => {
  const state = {
    changes: [
      { name: 'ch1', status: 'archived' },
      { name: 'ch2', status: 'active' },
    ],
  }
  const t = key => key
  const opts = changePickerOptions(state, t)
  assert.equal(opts.length, 1)
  assert.equal(opts[0].value, 'ch2')
})

// ── changePickerLine ──────────────────────────────────────────────────────

test('changePickerLine: 拼接命令和变更名', () => {
  assert.equal(changePickerLine('/opsx-propose', 'my-change'), '/opsx-propose my-change')
})

test('changePickerLine: command 为空返回空字符串', () => {
  assert.equal(changePickerLine('', 'ch'), '')
})

test('changePickerLine: changeName 为空返回原 command', () => {
  assert.equal(changePickerLine('/cmd', ''), '/cmd')
})
