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

// token: src/client-helpers.js:22
test('helperNumber: 非正数 / 非数值返回 0', () => {
  assert.equal(helperNumber(-1), 0)
  assert.equal(helperNumber('abc'), 0)
  assert.equal(helperNumber(undefined), 0)
  assert.equal(helperNumber(null), 0)
  assert.equal(helperNumber(NaN), 0)
  assert.equal(helperNumber(Infinity), 0)
})

// token: src/client-helpers.js:23
test('helperNumber: 正小数向下取整（不返回 0）', () => {
  assert.equal(helperNumber(1.5), 1)
  assert.equal(helperNumber(0.9), 0)
  assert.equal(helperNumber(7.99), 7)
})

// ── helperCap ─────────────────────────────────────────────────────────────

test('helperCap: 短于 max 时原样返回', () => {
  assert.equal(helperCap('hello', 10), 'hello')
})

// token: src/client-helpers.js:365
test('helperCap: 超过 max 时截断到 max-1 个字符并加 …', () => {
  assert.equal(helperCap('abcdef', 3), 'ab\u2026')
  assert.equal(helperCap('abcdef', 4), 'abc\u2026')
})

// token: src/client-helpers.js:360
test('helperCap: 非字符串先经 helperCollapse 折叠（null → 空串，数字 → 十进制文本）', () => {
  assert.equal(helperCap(null, 10), '')
  assert.equal(helperCap(42, 10), '42')
  assert.equal(helperCap('  a   b  ', 10), 'a b')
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

// token: src/client-helpers.js:900
test('taskProgressInfo: 全完成（入参为 {total, done} 计数对象）', () => {
  const r = taskProgressInfo({ total: 2, done: 2 })
  assert.equal(r.done, 2)
  assert.equal(r.total, 2)
  assert.equal(r.remaining, 0)
  assert.equal(r.percent, 100)
  assert.equal(r.complete, true)
})

test('taskProgressInfo: 部分完成', () => {
  const r = taskProgressInfo({ total: 2, done: 1 })
  assert.equal(r.done, 1)
  assert.equal(r.remaining, 1)
  assert.equal(r.percent, 50)
  assert.equal(r.complete, false)
})

test('taskProgressInfo: 空对象 / 空数组', () => {
  assert.equal(taskProgressInfo({}).complete, false)
  assert.equal(taskProgressInfo({}).total, 0)
  const r = taskProgressInfo([])
  assert.equal(r.complete, false)
  assert.equal(r.total, 0)
})

test('taskProgressInfo: done 超过 total 时被夹到 total', () => {
  const r = taskProgressInfo({ total: 3, done: 5 })
  assert.equal(r.done, 3)
  assert.equal(r.remaining, 0)
  assert.equal(r.percent, 100)
  assert.equal(r.complete, true)
})

// ── workspaceProgress ─────────────────────────────────────────────────────

// token: src/client-helpers.js:972
test('workspaceProgress: 多个 change 聚合（tasks 为计数对象）', () => {
  const changes = [
    { artifacts: [{ status: 'done' }], tasks: { total: 1, done: 1 } },
    { artifacts: [{ status: 'ready' }], tasks: { total: 1, done: 0 } },
  ]
  const r = workspaceProgress(changes)
  assert.equal(r.changes, 2)
  assert.equal(r.artifacts.done, 1)
  assert.equal(r.artifacts.total, 2)
  assert.equal(r.artifacts.percent, 50)
  assert.equal(r.tasks.done, 1)
  assert.equal(r.tasks.total, 2)
  assert.equal(r.tasks.percent, 50)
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

// token: src/client-helpers.js:1113
test('deriveNextAction: 规划未完成 → propose（line 带变更名）', () => {
  const r = deriveNextAction({ name: 'ch', isPlanningComplete: false })
  assert.equal(r.kind, 'propose')
  assert.equal(r.line, '/opsx-propose ch')
})

test('deriveNextAction: 规划未完成 → 标签为“继续”文案', () => {
  const r = deriveNextAction({ name: 'ch' })
  assert.equal(r.labelKey, 'nextActionResume')
})

// token: src/client-helpers.js:1128
test('deriveNextAction: 规划完成且未归档 → apply', () => {
  const r = deriveNextAction({ name: 'ch', isPlanningComplete: true, listStatus: 'apply' })
  assert.equal(r.kind, 'apply')
  assert.equal(r.line, '/opsx-apply ch')
})

// token: src/client-helpers.js:1120
test('deriveNextAction: 规划完成且 listStatus=complete → archive', () => {
  const r = deriveNextAction({ name: 'ch', isPlanningComplete: true, listStatus: 'complete' })
  assert.equal(r.kind, 'archive')
  assert.equal(r.line, '/opsx-archive ch')
})

test('deriveNextAction: 无变更时 → propose', () => {
  const r = deriveNextAction(null)
  assert.equal(r.kind, 'propose')
  assert.equal(r.labelKey, 'nextActionPropose')
})

// ── pendingAcceptanceTasks ────────────────────────────────────────────────

// token: src/client-helpers.js:1097
test('pendingAcceptanceTasks: 按 manual 标记 / [人工验收] 标记分组未完成任务', () => {
  const changes = [
    {
      name: 'ch1',
      tasks: {
        total: 4,
        done: 0,
        items: [
          { text: 'A', manual: true },
          { text: 'B' },
          { text: 'C', done: true, manual: true },
          { text: '[人工验收] D' },
        ],
      },
    },
  ]
  const r = pendingAcceptanceTasks(changes)
  assert.equal(r.total, 3)
  assert.equal(r.manual.length, 2)
  assert.equal(r.automatic.length, 1)
  assert.equal(r.manual[0].change, 'ch1')
  assert.equal(r.manual[0].text, 'A')
  assert.equal(r.automatic[0].text, 'B')
})

test('pendingAcceptanceTasks: [人工验收] 标记从文本中剥离', () => {
  const r = pendingAcceptanceTasks([{ name: 'ch1', tasks: { items: [{ text: '【人工验收】 检查首页' }] } }])
  assert.equal(r.manual.length, 1)
  assert.equal(r.manual[0].text, '检查首页')
})

test('pendingAcceptanceTasks: 非数组返回默认', () => {
  const r = pendingAcceptanceTasks(null)
  assert.equal(r.total, 0)
  assert.deepEqual(r.manual, [])
  assert.deepEqual(r.automatic, [])
})

// ── taskChecklistView ─────────────────────────────────────────────────────

// token: src/client-helpers.js:1000
test('taskChecklistView: 有 item 时隐藏数 = total - items.length 且 limited=true', () => {
  const tasks = {
    total: 10,
    done: 0,
    items: Array.from({ length: 8 }, (_, i) => ({ text: `t${i}` })),
  }
  const r = taskChecklistView(tasks)
  assert.equal(r.total, 10)
  assert.equal(r.shown, 8)
  assert.equal(r.hidden, 2)
  assert.equal(r.limited, true)
  assert.equal(r.items.length, 8)
})

test('taskChecklistView: 空 tasks 对象', () => {
  const r = taskChecklistView({})
  assert.equal(r.total, 0)
  assert.equal(r.limited, false)
  assert.equal(r.missing, false)
})

// token: src/client-helpers.js:1010
test('taskChecklistView: total>0 但无 items → missing=true', () => {
  const tasks = { total: 1, done: 0, items: [] }
  const r = taskChecklistView(tasks)
  assert.equal(r.missing, true)
  assert.equal(r.limited, false)
})

test('taskChecklistView: item 字段归一化', () => {
  const r = taskChecklistView({
    total: 2,
    done: 1,
    items: [
      { id: 'a', text: 'A', done: true, depth: 1, line: 12, manual: true },
      { id: '', text: 42, depth: 9 },
    ],
  })
  assert.deepEqual(r.items[0], { id: 'a', text: 'A', done: true, depth: 1, line: 12, manual: true })
  assert.deepEqual(r.items[1], { id: null, text: '42', done: false, depth: 3, line: null, manual: false })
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

test('proposalSummaryDigest (client): why 超 280 字符时 whyTruncated', () => {
  const longReason = 'x'.repeat(350)
  const md = [`## Why`, longReason, ``, `## Changes`, `- item`].join('\n')
  const r = proposalSummaryDigest(md)
  assert.ok(r !== null)
  assert.equal(r.whyTruncated, true)
})

// token: src/client-helpers.js:326
test('proposalSummaryDigest (client): changes 最多保留 4 条，其余计入 changesHidden', () => {
  const items = Array.from({ length: 8 }, (_, i) => `- item${i}`)
  const md = ['## Why', 'reason', '', '## Changes', ...items].join('\n')
  const r = proposalSummaryDigest(md)
  assert.ok(r !== null)
  assert.equal(r.changes.length, 4)
  assert.equal(r.changesHidden, 4)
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

// token: src/client-helpers.js:117
test('artifactStatusTone: 四态映射，未知态回落 warn', () => {
  assert.equal(artifactStatusTone('done'), 'success')
  assert.equal(artifactStatusTone('skipped'), 'muted')
  assert.equal(artifactStatusTone('ready'), 'business')
  assert.equal(artifactStatusTone('blocked'), 'warn')
  assert.equal(artifactStatusTone('other'), 'warn')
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

// token: src/client-helpers.js:1299
test('reportLocalDate: 无效输入回落为当天日期', () => {
  const r = reportLocalDate('not-a-date')
  assert.match(r, /^\d{4}-\d{2}-\d{2}$/)
  assert.notEqual(r, '')
})

// ── reportOutputRelPath ───────────────────────────────────────────────────

// token: src/client-helpers.js:1406
test('reportOutputRelPath: 单变更报告为 <root>/<change>/index.html', () => {
  const r = reportOutputRelPath({ scope: 'change', changeName: 'my-report' })
  assert.equal(r, '人类文档/my-report/index.html')
})

// token: src/client-helpers.js:1403
test('reportOutputRelPath: 区间报告为 <root>/<from>_<to>/index.html', () => {
  const r = reportOutputRelPath({ scope: 'range', from: '2026-01-01', to: '2026-01-07' })
  assert.equal(r, '人类文档/2026-01-01_2026-01-07/index.html')
})

// token: src/client-helpers.js:1374
test('reportOutputRelPath: 缺省 changeName 与自定义 root', () => {
  assert.equal(reportOutputRelPath({}), '人类文档/index.html')
  assert.equal(reportOutputRelPath({ scope: 'change', root: 'docs\\reports\\', changeName: 'x' }), 'docs/reports/x/index.html')
})

// ── changeSummaryInfo ─────────────────────────────────────────────────────

test('changeSummaryInfo: 优先使用 goal', () => {
  const r = changeSummaryInfo({ goal: 'short goal' })
  assert.equal(r.source, 'goal')
  assert.ok(r.text.includes('short goal'))
})

// token: src/client-helpers.js:256
test('changeSummaryInfo: 无 goal 时用 why', () => {
  const r = changeSummaryInfo({ why: 'why text' })
  assert.equal(r.source, 'why')
  assert.ok(r.text.includes('why text'))
})

test('changeSummaryInfo: 两者均无时 source=none', () => {
  const r = changeSummaryInfo({})
  assert.equal(r.source, 'none')
  assert.equal(r.text, '')
})

// token: src/client-helpers.js:255
test('changeSummaryInfo: goal 不截断（截断交给 Host payload）', () => {
  const r = changeSummaryInfo({ goal: 'x'.repeat(130) })
  assert.equal(r.source, 'goal')
  assert.equal(r.truncated, false)
  assert.equal(r.text.length, 130)
})

test('changeSummaryInfo: why 的截断标记来自 whyTruncated / changesHidden', () => {
  assert.equal(changeSummaryInfo({ why: 'w', whyTruncated: true }).truncated, true)
  assert.equal(changeSummaryInfo({ why: 'w', changesHidden: 1 }).truncated, true)
  assert.equal(changeSummaryInfo({ why: 'w' }).truncated, false)
})

// ── applyProposalDigest ───────────────────────────────────────────────────

// token: src/client-helpers.js:582
test('applyProposalDigest: 用 digest 的 why / changes 填补空缺', () => {
  const summary = { goal: 'g' }
  const digest = { why: 'w', whyTruncated: false, changes: ['c1'], changesHidden: 0, changesTruncated: false }
  const r = applyProposalDigest(summary, digest)
  assert.equal(r.goal, 'g')
  assert.equal(r.why, 'w')
  assert.deepEqual(r.changes, ['c1'])
  assert.equal(r.source, 'proposal')
})

test('applyProposalDigest: 不覆盖 Host 已提供的 why', () => {
  const r = applyProposalDigest({ why: 'host' }, { why: 'local', changes: [] })
  assert.equal(r.why, 'host')
})

test('applyProposalDigest: digest 为 null 时原样返回 summary', () => {
  const summary = { goal: 'g' }
  const r = applyProposalDigest(summary, null)
  assert.deepEqual(r, summary)
})

// ── summaryNeedsProposalFallback ──────────────────────────────────────────

test('summaryNeedsProposalFallback: 无 why 时返回 true', () => {
  assert.equal(summaryNeedsProposalFallback({ goal: 'g' }), true)
  assert.equal(summaryNeedsProposalFallback({ why: '   ' }), true)
})

test('summaryNeedsProposalFallback: 已有 why 返回 false', () => {
  assert.equal(summaryNeedsProposalFallback({ why: 'w' }), false)
})

test('summaryNeedsProposalFallback: null 返回 true', () => {
  assert.equal(summaryNeedsProposalFallback(null), true)
  assert.equal(summaryNeedsProposalFallback({}), true)
})

// ── changePickerAvailable ─────────────────────────────────────────────────

// token: src/client-helpers.js:1163
test('changePickerAvailable: ready 且 ≥2 个变更返回 true', () => {
  const state = {
    status: 'ready',
    changes: [{ name: 'a' }, { name: 'b' }],
  }
  assert.equal(changePickerAvailable(state), true)
})

test('changePickerAvailable: 1 个时返回 false', () => {
  const state = { status: 'ready', changes: [{ name: 'a' }] }
  assert.equal(changePickerAvailable(state), false)
})

test('changePickerAvailable: state 非 ready 时返回 false', () => {
  const changes = [{ name: 'a' }, { name: 'b' }]
  assert.equal(changePickerAvailable({ status: 'loading', changes }), false)
  assert.equal(changePickerAvailable({ changes }), false)
})

// ── changePickerOptions ───────────────────────────────────────────────────

// token: src/client-helpers.js:1228
test('changePickerOptions: 返回 name/label/detail 结构', () => {
  const state = { status: 'ready', changes: [{ name: 'ch1' }, { name: 'ch2' }] }
  const t = key => key
  const opts = changePickerOptions(state, t)
  assert.equal(opts.length, 2)
  assert.equal(opts[0].name, 'ch1')
  assert.equal(opts[0].label, 'ch1')
  assert.equal(typeof opts[0].detail, 'string')
  assert.equal(opts[0].detail, 'pickerPlanning')
})

test('changePickerOptions: detail 汇总任务与验证状态', () => {
  const state = {
    status: 'ready',
    changes: [{ name: 'ch1', isPlanningComplete: true, tasks: { total: 2, done: 1 } }],
  }
  const t = key => key
  const opts = changePickerOptions(state, t)
  assert.equal(opts[0].detail, 'pickerApply · pickerTasks')
})

// token: src/client-helpers.js:1227
test('changePickerOptions: state 非 ready 时返回空数组', () => {
  const state = { status: 'loading', changes: [{ name: 'ch1' }] }
  const t = key => key
  assert.deepEqual(changePickerOptions(state, t), [])
})

// ── changePickerLine ──────────────────────────────────────────────────────

// token: src/client-helpers.js:1180
test('changePickerLine: 拼接命令和变更名并带尾部空格', () => {
  assert.equal(changePickerLine('/opsx-propose', 'my-change'), '/opsx-propose my-change ')
  assert.equal(changePickerLine('opsx-propose', 'my-change'), '/opsx-propose my-change ')
})

test('changePickerLine: command 为空时保留前导斜杠', () => {
  assert.equal(changePickerLine('', 'ch'), '/ ch ')
})

test('changePickerLine: changeName 为空时仍带尾部空格', () => {
  assert.equal(changePickerLine('/cmd', ''), '/cmd  ')
})
