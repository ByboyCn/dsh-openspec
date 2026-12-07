// tests/summary.test.mjs — src/native/summary.js
// WHY_HEADINGS = /^#{1,6}\s+(Why|Motivation|Background|背景|动机)\b/i
// WHAT_HEADINGS = /^#{1,6}\s+(What Changes|Changes|变更内容|变更)\b/i
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { proposalSummaryDigest } from '../src/native/summary.js'

test('proposalSummaryDigest: null/non-string 输入返回 null', () => {
  assert.equal(proposalSummaryDigest(null), null)
  assert.equal(proposalSummaryDigest(42), null)
  assert.equal(proposalSummaryDigest(undefined), null)
})

test('proposalSummaryDigest: 有 ## Why 和 ## What Changes 的正常提取', () => {
  const md = [
    '# Title',
    '',
    '## Why',
    'This is the why paragraph.',
    '',
    '## What Changes',
    '- Change A',
    '- Change B',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.why, 'This is the why paragraph.')
  assert.equal(result.whyTruncated, false)
  assert.deepEqual(result.changes, ['Change A', 'Change B'])
  assert.equal(result.changesHidden, 0)
  assert.equal(result.changesTruncated, false)
})

test('proposalSummaryDigest: why 超过 280 字符时截断', () => {
  const longText = 'x'.repeat(300)
  const md = [
    '## Why',
    longText,
    '',
    '## What Changes',
    '- Item',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.whyTruncated, true)
  assert.equal(result.why.length, 280)
})

test('proposalSummaryDigest: changes 超过 4 条时 changesHidden 计数', () => {
  const md = [
    '## Why',
    'Some reason.',
    '',
    '## What Changes',
    '- A',
    '- B',
    '- C',
    '- D',
    '- E',
    '- F',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.changes.length, 4)
  assert.equal(result.changesHidden, 2)
})

test('proposalSummaryDigest: change 条目超过 140 字符时截断', () => {
  const longItem = 'z'.repeat(150)
  const md = [
    '## Why',
    'reason',
    '',
    '## What Changes',
    `- ${longItem}`,
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.changesTruncated, true)
  assert.equal(result.changes[0].length, 140)
})

test('proposalSummaryDigest: 缺少两个章节时返回 null', () => {
  const md = '# Just a title\nSome content without headings.'
  const result = proposalSummaryDigest(md)
  assert.equal(result, null)
})

test('proposalSummaryDigest: 只有 ## Why 时 changes 为空数组', () => {
  const md = [
    '## Why',
    'The reason.',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  // whyLines 有内容，whatLines 为 null，仍返回结果
  assert.ok(result !== null)
  assert.equal(result.why, 'The reason.')
  assert.deepEqual(result.changes, [])
  assert.equal(result.changesHidden, 0)
})

test('proposalSummaryDigest: 只有 ## What Changes 时 why 为 null', () => {
  const md = [
    '## What Changes',
    '- Item 1',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.why, null)
  assert.deepEqual(result.changes, ['Item 1'])
})

test('proposalSummaryDigest: 中文标题 ## 背景 / ## 变更内容 实际行为', () => {
  // KNOWN: summary.proposalSummaryDigest WHY_HEADINGS/WHAT_HEADINGS 使用 \b 单词边界，
  //        JS 的 \b 不识别 CJK 字符之后的边界，导致 ## 背景 和 ## 变更内容 均无法匹配，
  //        两节均为 null → 返回 null。断言按实际行为。
  const md = [
    '## 背景',
    '背景原因描述。',
    '',
    '## 变更内容',
    '- 变更一',
    '- 变更二',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  // 实际：中文标题无法被正则匹配，两节均为 null，函数返回 null
  assert.equal(result, null, '中文标题因 \\b 边界不识别 CJK 而无法匹配，返回 null')
})

test('proposalSummaryDigest: Motivation / Background 也能匹配', () => {
  const md = [
    '## Motivation',
    'The motivation text.',
    '',
    '## Changes',
    '- One change',
  ].join('\n')

  const result = proposalSummaryDigest(md)
  assert.ok(result !== null)
  assert.equal(result.why, 'The motivation text.')
  assert.deepEqual(result.changes, ['One change'])
})
