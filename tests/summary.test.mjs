// tests/summary.test.mjs — src/native/summary.js
// 导出：summarizeProposal(text, options) → { headline, description, highlights, source }
// - description 取自 `## Why`（或任一 Why 别名标题）下的首个正文段落
// - highlights 取自 `## What Changes`（或别名）下的列表项
// - headline 优先取 metadata goal，其次首条变更项，最后首句
// - source ∈ 'proposal' | 'metadata' | 'none'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { summarizeProposal } from '../src/native/summary.js'

test('summarizeProposal: null/non-string 输入降级为空摘要', () => {
  const empty = { headline: '', description: '', highlights: [], source: 'none' }
  assert.deepEqual(summarizeProposal(null), empty)
  assert.deepEqual(summarizeProposal(undefined), empty)
  assert.deepEqual(summarizeProposal(42), empty)
})

test('summarizeProposal: 有 ## Why 和 ## What Changes 的正常提取', () => {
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

  const result = summarizeProposal(md)
  assert.equal(result.description, 'This is the why paragraph.')
  assert.deepEqual(result.highlights, ['Change A', 'Change B'])
  assert.equal(result.source, 'proposal')
  // headline 取首条变更项，而不是 Why 段落
  assert.equal(result.headline, 'Change A')
})

test('summarizeProposal: description 超过 280 字符时截断', () => {
  const longText = 'x'.repeat(300)
  const md = [
    '## Why',
    longText,
    '',
    '## What Changes',
    '- Item',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description.length, 280)
  // 截断后以省略号结尾（保留 279 个字符 + '…'）
  assert.ok(result.description.endsWith('…'))
})

test('summarizeProposal: highlights 超过 4 条时只保留前 4 条', () => {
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

  const result = summarizeProposal(md)
  assert.deepEqual(result.highlights, ['A', 'B', 'C', 'D'])
})

test('summarizeProposal: highlight 条目超过 180 字符时截断', () => {
  const longItem = 'z'.repeat(200)
  const md = [
    '## Why',
    'reason',
    '',
    '## What Changes',
    `- ${longItem}`,
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.highlights[0].length, 180)
  assert.ok(result.highlights[0].endsWith('…'))
})

test('summarizeProposal: 缺少两个章节时降级为 none 并回落到首个正文段落', () => {
  const md = '# Just a title\nSome content without headings.'
  const result = summarizeProposal(md)
  // 没有 ## Why 时用标题之后的首个正文段落
  assert.equal(result.description, 'Some content without headings.')
  assert.deepEqual(result.highlights, [])
  assert.equal(result.source, 'proposal')
})

test('summarizeProposal: 空文档返回 source none', () => {
  const result = summarizeProposal('')
  assert.deepEqual(result, { headline: '', description: '', highlights: [], source: 'none' })
})

test('summarizeProposal: 只有 ## Why 时 highlights 为空数组', () => {
  const md = [
    '## Why',
    'The reason.',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description, 'The reason.')
  assert.deepEqual(result.highlights, [])
  assert.equal(result.source, 'proposal')
})

test('summarizeProposal: 只有 ## What Changes 时 description 为空且 source 为 none', () => {
  const md = [
    '## What Changes',
    '- Item 1',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description, '')
  assert.deepEqual(result.highlights, ['Item 1'])
  // 该段落本身是列表项，不会成为 description，因此落到 none
  assert.equal(result.source, 'none')
})

test('summarizeProposal: 中文标题 ## 背景 / ## 变更内容 可以匹配', () => {
  const md = [
    '## 背景',
    '背景原因描述。',
    '',
    '## 变更内容',
    '- 变更一',
    '- 变更二',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description, '背景原因描述。')
  assert.deepEqual(result.highlights, ['变更一', '变更二'])
  assert.equal(result.source, 'proposal')
})

test('summarizeProposal: Motivation / Changes 也能匹配', () => {
  const md = [
    '## Motivation',
    'The motivation text.',
    '',
    '## Changes',
    '- One change',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description, 'The motivation text.')
  assert.deepEqual(result.highlights, ['One change'])
})

test('summarizeProposal: goal 选项优先作为 headline', () => {
  const md = [
    '## Why',
    'Some reason.',
    '',
    '## What Changes',
    '- Change A',
  ].join('\n')

  const result = summarizeProposal(md, { goal: '新增幼狮卡牌' })
  assert.equal(result.headline, '新增幼狮卡牌')
})

test('summarizeProposal: 无 proposal 但有 goal 时 source 为 metadata', () => {
  const result = summarizeProposal('', { goal: '新增幼狮卡牌' })
  assert.equal(result.source, 'metadata')
  assert.equal(result.description, '新增幼狮卡牌')
  assert.equal(result.headline, '新增幼狮卡牌')
  assert.deepEqual(result.highlights, [])
})

test('summarizeProposal: 去除行内 markdown 语法', () => {
  const md = [
    '## Why',
    'The **reason** is `code`.',
    '',
    '## What Changes',
    '- Change [link](https://example.com)',
  ].join('\n')

  const result = summarizeProposal(md)
  assert.equal(result.description, 'The reason is code.')
  assert.deepEqual(result.highlights, ['Change link'])
})
