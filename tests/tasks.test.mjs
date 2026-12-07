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
  // [Google](https://google.com) 是 LINK_BULLET 匹配的链接 bullet，被排除
  assert.equal(result.total, 1)
  assert.equal(result.items[0].text, '真任务')
})

test('parseTasks: [人工验收] 标记 manual 且保留在文本中', () => {
  const text = '- [ ] 手动验证 [人工验收]'
  const result = parseTasks(text)
  assert.equal(result.items[0].manual, true)
  // 当前实现只打 manual 标记，不会从 text 中移除标记
  assert.equal(result.items[0].text, '手动验证 [人工验收]')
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

test('parseTasks: 无 limit 参数时统计全部任务', () => {
  const lines = []
  for (let i = 0; i < 5; i++) lines.push(`- [x] task ${i + 1}`)
  const text = lines.join('\n')

  // 当前实现不再支持 limit 截断
  const result = parseTasks(text)
  assert.equal(result.total, 5)
  assert.equal(result.done, 5)
  assert.equal(result.items.length, 5)
})

test('parseTasks: 未超限时统计全部', () => {
  const text = '- [x] a\n- [ ] b'
  // 第二个参数不是 limit，传了也不应影响统计
  const result = parseTasks(text, 200)
  assert.equal(result.items.length, 2)
})

test('parseTasks: line 字段是 1-based 行号', () => {
  const text = 'intro\n\n- [ ] task'
  const result = parseTasks(text)
  assert.equal(result.items[0].line, 3)
})

test('parseTasks: id 字段取任务正文里前导的 N.M 序号', () => {
  const text = '- [ ] 1. 第一项\n- [ ] 2. 第二项\n- [ ] 无序号'
  const result = parseTasks(text)
  assert.equal(result.items[0].id, '1')
  assert.equal(result.items[1].id, '2')
  // 没有前导序号时为 null
  assert.equal(result.items[2].id, null)
})

test('toggleTaskLine: 未勾选 → 勾选', () => {
  const text = '- [ ] 任务一\n- [x] 任务二'
  const out = toggleTaskLine(text, 1, true)
  const lines = out.text.split('\n')
  assert.match(lines[0], /\[x\]/)
  assert.match(lines[1], /\[x\]/)
  assert.equal(out.done, true)
  assert.equal(out.line, 1)
})

test('toggleTaskLine: 已勾选 → 取消勾选', () => {
  const text = '- [ ] a\n- [x] b'
  const out = toggleTaskLine(text, 2, false)
  const lines = out.text.split('\n')
  assert.match(lines[1], /\[ \]/)
  assert.equal(out.done, false)
})

test('toggleTaskLine: 行号越界抛错', () => {
  const text = '- [ ] a'
  assert.throws(() => toggleTaskLine(text, 5, true), /超出 tasks\.md 范围/)
  assert.throws(() => toggleTaskLine(text, 0, true), /任务行号无效/)
})

test('toggleTaskLine: 非任务行抛错', () => {
  const text = '这是普通文本'
  assert.throws(() => toggleTaskLine(text, 1, true), /不是任务复选框/)
})

test('toggleTaskLine: 链接 bullet 抛错', () => {
  const text = '- [Google](https://google.com)'
  assert.throws(() => toggleTaskLine(text, 1, true), /链接，不是任务复选框/)
})

test('toggleTaskLine: CRLF 与 BOM 原样保留', () => {
  const text = '\uFEFF- [ ] a\r\n- [ ] b\r\n'
  const out = toggleTaskLine(text, 2, true)
  assert.equal(out.text, '\uFEFF- [ ] a\r\n- [x] b\r\n')
  assert.equal(out.task.text, 'b')
})
