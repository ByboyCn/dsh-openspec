// tests/yaml.test.mjs — src/native/yaml.js
// 导出：parseYaml(text) → { value, warnings, error }
// - 只解析 YAML 子集，不做序列化（序列化由 src/native/metadata.js 的
//   serializeChangeMetadata 负责）
// - 解析失败不抛异常：通过 error（含 1-based line）报告，value 为 null
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseYaml } from '../src/native/yaml.js'

/** 解析并断言无错误，返回 value。 */
function parse(text) {
  const result = parseYaml(text)
  assert.equal(result.error, null, `unexpected parse error: ${JSON.stringify(result.error)}`)
  return result.value
}

/** 解析并断言有错误，返回 error。 */
function parseError(text) {
  const result = parseYaml(text)
  assert.equal(result.value, null)
  assert.ok(result.error !== null, 'expected a parse error')
  return result.error
}

// ── parseYaml ──────────────────────────────────────────────────────────────

test('parseYaml: 标量类型', () => {
  assert.equal(parse('key: hello').key, 'hello')
  assert.equal(parse('key: 42').key, 42)
  assert.equal(parse('key: 3.14').key, 3.14)
  assert.equal(parse('key: true').key, true)
  assert.equal(parse('key: false').key, false)
  assert.equal(parse('key: null').key, null)
  assert.equal(parse('key: ~').key, null)
})

test('parseYaml: 嵌套映射', () => {
  const text = [
    'outer:',
    '  inner: 1',
    '  other: 2',
  ].join('\n')
  const result = parse(text)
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
  const result = parse(text)
  assert.deepEqual(result.items, ['alpha', 'beta', 'gamma'])
})

test('parseYaml: 带引号字符串（双引号）', () => {
  const text = 'msg: "hello world"'
  const result = parse(text)
  assert.equal(result.msg, 'hello world')
})

test('parseYaml: 双引号中转义序列', () => {
  const text = 'msg: "line1\\nline2"'
  const result = parse(text)
  assert.equal(result.msg, 'line1\nline2')
})

test('parseYaml: 单引号字符串', () => {
  const text = "msg: 'it''s fine'"
  const result = parse(text)
  assert.equal(result.msg, "it's fine")
})

test('parseYaml: 多行 literal block |', () => {
  const text = [
    'body: |',
    '  line one',
    '  line two',
  ].join('\n')
  const result = parse(text)
  // clip 模式：保留内容并在末尾补一个换行
  assert.equal(result.body, 'line one\nline two\n')
})

test('parseYaml: folded block > 折叠为单行', () => {
  const text = [
    'body: >',
    '  line one',
    '  line two',
  ].join('\n')
  const result = parse(text)
  assert.equal(result.body, 'line one line two\n')
})

test('parseYaml: anchor 报告带行号错误（不抛异常）', () => {
  const error = parseError('&ref: value')
  assert.match(error.message, /anchor.*not supported/i)
  assert.equal(error.line, 1)
})

test('parseYaml: alias 报告带行号错误（不抛异常）', () => {
  const error = parseError('key: *ref')
  assert.match(error.message, /alias.*not supported/i)
  assert.equal(error.line, 1)
})

test('parseYaml: merge key << 报错', () => {
  const error = parseError([
    'derived:',
    '  <<: *b',
  ].join('\n'))
  assert.match(error.message, /merge key.*not supported|alias.*not supported/i)
  assert.equal(error.line, 2)
})

test('parseYaml: 空/注释行忽略', () => {
  const text = [
    '# comment',
    '',
    'key: value',
  ].join('\n')
  const result = parse(text)
  assert.equal(result.key, 'value')
})

test('parseYaml: {} 和 [] 字面量', () => {
  assert.deepEqual(parse('k: {}').k, {})
  assert.deepEqual(parse('k: []').k, [])
})

test('parseYaml: 内联 flow 集合', () => {
  assert.deepEqual(parse('tags: [a, b, c]').tags, ['a', 'b', 'c'])
  assert.deepEqual(parse('map: {x: 1, y: true}').map, { x: 1, y: true })
})

test('parseYaml: 行内注释被剥离', () => {
  assert.equal(parse('key: value # note').key, 'value')
})

test('parseYaml: 空文档返回 null', () => {
  assert.equal(parse(''), null)
})

test('parseYaml: 重复 key 产生 warning，最后一个值生效', () => {
  const result = parseYaml('key: 1\nkey: 2')
  assert.equal(result.error, null)
  assert.equal(result.value.key, 2)
  assert.equal(result.warnings.length, 1)
  assert.match(result.warnings[0], /duplicate key "key"/)
})
