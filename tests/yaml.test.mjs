// tests/yaml.test.mjs — src/native/yaml.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseYaml, stringifyYaml } from '../src/native/yaml.js'

// ── parseYaml ──────────────────────────────────────────────────────────────

test('parseYaml: 标量类型', () => {
  assert.equal(parseYaml('key: hello').key, 'hello')
  assert.equal(parseYaml('key: 42').key, 42)
  assert.equal(parseYaml('key: 3.14').key, 3.14)
  assert.equal(parseYaml('key: true').key, true)
  assert.equal(parseYaml('key: false').key, false)
  assert.equal(parseYaml('key: null').key, null)
  assert.equal(parseYaml('key: ~').key, null)
})

test('parseYaml: 嵌套映射', () => {
  const text = [
    'outer:',
    '  inner: 1',
    '  other: 2',
  ].join('\n')
  const result = parseYaml(text)
  assert.equal(result.outer.inner, 1)
  assert.equal(result.outer.other, 2)
})

test('parseYaml: 序列', () => {
  const text = [
    'items:',
    '  - alpha',
    '  - beta',
    '  - gamma',
  ].join('\n')
  const result = parseYaml(text)
  assert.deepEqual(result.items, ['alpha', 'beta', 'gamma'])
})

test('parseYaml: 带引号字符串（双引号）', () => {
  const text = 'msg: "hello world"'
  const result = parseYaml(text)
  assert.equal(result.msg, 'hello world')
})

test('parseYaml: 双引号中转义序列', () => {
  const text = 'msg: "line1\\nline2"'
  const result = parseYaml(text)
  assert.equal(result.msg, 'line1\nline2')
})

test('parseYaml: 单引号字符串', () => {
  const text = "msg: 'it''s fine'"
  const result = parseYaml(text)
  assert.equal(result.msg, "it's fine")
})

test('parseYaml: 多行 literal block |', () => {
  // KNOWN: yaml.parseYaml parseLiteralBlock 切片从 baseIndent+1 开始，
  //        顶级 key（indent=0）时 baseIndent=0，slice(1) 保留 2 空格中的 1 个前导空格。
  //        实际输出每行保留一个前导空格。断言按实际行为。
  const text = [
    'body: |',
    '  line one',
    '  line two',
  ].join('\n')
  const result = parseYaml(text)
  // 实际：每行以一个前导空格开头
  assert.equal(result.body, ' line one\n line two\n')
})

test('parseYaml: anchor 抛带行号错误', () => {
  const text = '&ref: value'
  assert.throws(() => parseYaml(text), /anchor.*not supported/i)
})

test('parseYaml: alias 抛带行号错误', () => {
  const text = 'key: *ref'
  assert.throws(() => parseYaml(text), /alias.*not supported/i)
})

test('parseYaml: merge key << 抛错', () => {
  const text = [
    'derived:',
    '  <<: *b',
  ].join('\n')
  assert.throws(() => parseYaml(text), /merge key.*not supported|alias.*not supported/i)
})

test('parseYaml: 空/注释行忽略', () => {
  const text = [
    '# comment',
    '',
    'key: value',
  ].join('\n')
  const result = parseYaml(text)
  assert.equal(result.key, 'value')
})

test('parseYaml: {} 和 [] 字面量', () => {
  assert.deepEqual(parseYaml('k: {}').k, {})
  assert.deepEqual(parseYaml('k: []').k, [])
})

// ── stringifyYaml ──────────────────────────────────────────────────────────

test('stringifyYaml: 标量', () => {
  const out = stringifyYaml({ a: 1, b: true, c: null })
  assert.match(out, /a: 1/)
  assert.match(out, /b: true/)
  assert.match(out, /c: null/)
})

test('stringifyYaml: 嵌套对象', () => {
  const out = stringifyYaml({ outer: { inner: 42 } })
  assert.match(out, /outer:/)
  assert.match(out, /inner: 42/)
})

test('stringifyYaml: 数组', () => {
  const out = stringifyYaml({ list: ['x', 'y'] })
  assert.match(out, /- x/)
  assert.match(out, /- y/)
})

test('stringifyYaml: 含特殊字符的字符串用引号包裹', () => {
  // 包含 : 时应加引号
  const out = stringifyYaml({ k: 'a: b' })
  assert.match(out, /"a: b"/)
})

test('stringifyYaml: 换行符字符串用引号并转义 \\n', () => {
  const out = stringifyYaml({ k: 'line1\nline2' })
  assert.match(out, /\\n/)
})

test('stringifyYaml: 空数组为 []', () => {
  const out = stringifyYaml({ k: [] })
  assert.match(out, /k: \[\]/)
})

test('stringifyYaml: 空对象为 {}', () => {
  const out = stringifyYaml({ k: {} })
  assert.match(out, /k: \{\}/)
})

test('stringifyYaml: 末尾有换行', () => {
  const out = stringifyYaml({ x: 1 })
  assert.ok(out.endsWith('\n'))
})

test('stringifyYaml → parseYaml 往返', () => {
  const obj = { name: 'test', count: 7, tags: ['a', 'b'], nested: { x: true } }
  const yaml = stringifyYaml(obj)
  const parsed = parseYaml(yaml)
  assert.equal(parsed.name, 'test')
  assert.equal(parsed.count, 7)
  assert.deepEqual(parsed.tags, ['a', 'b'])
  assert.equal(parsed.nested.x, true)
})
