// tests/tasks.test.mjs — src/native/tasks.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseTasks, toggleTaskLine } from '../src/native/tasks.js'

test('parseTasks: 勾选与未勾选任务', () => {
  const text = [
    '# Tasks',
    '',
    '- [x] 第一项',
    '- [ ] 第二项',
    '- [X] 第三项（大写 X）',
  ].join('\n')

  const result = parseTasks(text)
  assert.equal(result.total, 3)
  assert.equal(result.done, 2)
  assert.equal(result.items.length, 3)
  assert.equal(result.limited, false)
  assert.equal(result.items[0].done, true)
  assert.equal(result.items[1].done, false)
  assert.equal(result.items[2].done, true)
  assert.equal(result.items[0].text, '第一项')
})

test('parseTasks: 链接 bullet 不算任务', () => {
  const text = [
    '- [Google](https://google.com)',
    '- [ ] 真任务',
  ].join('\n')

  const result = parseTasks(text)
  // [Google](https://google.com) 是 LINK_RE 匹配的链接 bullet，被排除
  assert.equal(result.total, 1)
  assert.equal(result.items[0].text, '真任务')
})

test('parseTasks: [人工验收] 标记 manual 且从文本中移除', () => {
  const text = '- [ ] 手动验证 [人工验收]'
  const result = parseTasks(text)
  assert.equal(result.items[0].manual, true)
  assert.equal(result.items[0].text, '手动验证')
})

test('parseTasks: [人工验收] 不带标记则 manual=false', () => {
  const text = '- [x] 普通任务'
  const result = parseTasks(text)
  assert.equal(result.items[0].manual, false)
  assert.equal(result.items[0].text, '普通任务')
})

test('parseTasks: depth 按缩进 2 空格计算', () => {
  const text = [
    '- [ ] 顶层',
    '  - [ ] 二层',
    '    - [ ] 三层',
  ].join('\n')
  const result = parseTasks(text)
  assert.equal(result.items[0].depth, 0)
  assert.equal(result.items[1].depth, 1)
  assert.equal(result.items[2].depth, 2)
})

test('parseTasks: limit 截断时 limited=true 且 total 仍统计全部', () => {
  const lines = []
  for (let i = 0; i < 5; i++) lines.push(`- [x] task ${i + 1}`)
  const text = lines.join('\n')

  const result = parseTasks(text, 3)
  assert.equal(result.total, 5)
  assert.equal(result.done, 5)
  assert.equal(result.items.length, 3)
  assert.equal(result.limited, true)
})

test('parseTasks: 未超限时 limited=false', () => {
  const text = '- [x] a\n- [ ] b'
  const result = parseTasks(text, 200)
  assert.equal(result.limited, false)
  assert.equal(result.items.length, 2)
})

test('parseTasks: line 字段是 1-based 行号', () => {
  const text = 'intro\n\n- [ ] task'
  const result = parseTasks(text)
  assert.equal(result.items[0].line, 3)
})

test('parseTasks: id 字段是任务序号（计数从 1 开始）', () => {
  const text = '- [ ] a\n- [ ] b\n- [ ] c'
  const result = parseTasks(text, 2)
  assert.equal(result.items[0].id, 1)
  assert.equal(result.items[1].id, 2)
  // 第三个任务未进 items 但 total=3
  assert.equal(result.total, 3)
})

test('toggleTaskLine: 未勾选 → 勾选', () => {
  const text = '- [ ] 任务一\n- [x] 任务二'
  const out = toggleTaskLine(text, 1)
  const lines = out.split('\n')
  assert.match(lines[0], /\[x\]/)
  assert.match(lines[1], /\[x\]/)
})

test('toggleTaskLine: 已勾选 → 取消勾选', () => {
  const text = '- [ ] a\n- [x] b'
  const out = toggleTaskLine(text, 2)
  const lines = out.split('\n')
  assert.match(lines[1], /\[ \]/)
})

test('toggleTaskLine: 行号越界抛错', () => {
  const text = '- [ ] a'
  assert.throws(() => toggleTaskLine(text, 5), /out of range/)
  assert.throws(() => toggleTaskLine(text, 0), /out of range/)
})

test('toggleTaskLine: 非任务行抛错', () => {
  const text = '这是普通文本'
  assert.throws(() => toggleTaskLine(text, 1), /not a task line/)
})

test('toggleTaskLine: 链接 bullet 抛错', () => {
  const text = '- [Google](https://google.com)'
  assert.throws(() => toggleTaskLine(text, 1), /link bullet/)
})
