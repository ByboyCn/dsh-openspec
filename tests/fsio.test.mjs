// tests/fsio.test.mjs — src/native/fsio.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import {
  readText,
  readTextOrNull,
  writeText,
  pathExists,
  isFile,
  isInside,
  listDir,
  listTree,
  removePath,
  movePath,
} from '../src/native/fsio.js'

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dsh-fsio-'))
}

test('writeText: 内容正确写入', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'a.txt', 'hello world')
    const direct = await fs.readFile(path.join(cwd, 'a.txt'), 'utf8')
    assert.equal(direct, 'hello world')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('writeText: 覆盖已有文件', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'a.txt', 'first')
    await writeText(cwd, 'a.txt', 'second')
    const text = await readText(cwd, 'a.txt')
    assert.equal(text, 'second')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('writeText: 自动创建父目录', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'deep/nested/file.txt', 'content')
    const text = await readText(cwd, 'deep/nested/file.txt')
    assert.equal(text, 'content')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('writeText: 原子写不留下 .tmp 文件', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'atomic.txt', 'v1')
    await writeText(cwd, 'atomic.txt', 'v2')
    const entries = await listDir(cwd, '.')
    assert.ok(!entries.some(e => e.name.includes('.tmp')), '不应有 .tmp 残留')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('readText: 读取内容', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'note.md', '# Hi')
    const text = await readText(cwd, 'note.md')
    assert.equal(text, '# Hi')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('readText: 文件不存在抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(() => readText(cwd, 'missing.txt'))
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('readTextOrNull: 文件不存在返回 null', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'here.md', 'ok')
    assert.equal(await readTextOrNull(cwd, 'here.md'), 'ok')
    assert.equal(await readTextOrNull(cwd, 'missing.md'), null)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('路径逃逸: ../escape 抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => writeText(cwd, '../escape.txt', 'x'),
      /escapes the workspace root/
    )
    // 未写出任何文件到上级
    const upDir = path.dirname(cwd)
    const entries = await fs.readdir(upDir)
    assert.ok(!entries.some(e => e === 'escape.txt'))
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('路径逃逸: readText ../escape 也抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => readText(cwd, '../escape.txt'),
      /escapes the workspace root/
    )
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('writeText: 拒绝写入工作区根目录', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => writeText(cwd, '', 'x'),
      /refusing to operate on the workspace root/
    )
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('pathExists: 存在与不存在', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'x.txt', 'x')
    assert.equal(await pathExists(cwd, 'x.txt'), true)
    assert.equal(await pathExists(cwd, 'nope.txt'), false)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('isFile: 普通文件与目录', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'x.txt', 'x')
    await fs.mkdir(path.join(cwd, 'sub'))
    assert.equal(await isFile(cwd, 'x.txt'), true)
    assert.equal(await isFile(cwd, 'sub'), false)
    assert.equal(await isFile(cwd, 'nonexistent'), false)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('listDir: 返回目录下条目名与类型', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'a.txt', '1')
    await writeText(cwd, 'b.txt', '2')
    await fs.mkdir(path.join(cwd, 'dir'))
    const entries = await listDir(cwd, '.')
    const names = entries.map(e => e.name)
    assert.ok(names.includes('a.txt'))
    assert.ok(names.includes('b.txt'))
    assert.ok(names.includes('dir'))
    // 条目按名称排序，并带 type 字段
    assert.deepEqual(entries.map(e => e.name), [...entries.map(e => e.name)].sort())
    assert.equal(entries.find(e => e.name === 'a.txt').type, 'file')
    assert.equal(entries.find(e => e.name === 'dir').type, 'directory')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('listDir: 不存在的目录返回空数组', async () => {
  const cwd = await makeTempDir()
  try {
    const entries = await listDir(cwd, 'missing-dir')
    assert.deepEqual(entries, [])
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('listTree: 递归展开为工作区相对路径', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'root.txt', 'r')
    await writeText(cwd, 'sub/inner.md', 'i')
    const entries = await listTree(cwd, '.')
    const rels = entries.map(e => e.rel)
    assert.deepEqual(rels, ['root.txt', 'sub', 'sub/inner.md'])
    assert.equal(entries.find(e => e.rel === 'sub').type, 'directory')
    assert.equal(entries.find(e => e.rel === 'sub/inner.md').type, 'file')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('listTree: 不存在的根返回空数组', async () => {
  const cwd = await makeTempDir()
  try {
    assert.deepEqual(await listTree(cwd, 'nope'), [])
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('removePath: 删除文件与目录树', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'gone.txt', 'x')
    await writeText(cwd, 'tree/a/b.md', 'y')
    await removePath(cwd, 'gone.txt')
    await removePath(cwd, 'tree')
    assert.equal(await pathExists(cwd, 'gone.txt'), false)
    assert.equal(await pathExists(cwd, 'tree'), false)
    // 幂等：重复删除不抛错
    await removePath(cwd, 'gone.txt')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('movePath: 移动文件并创建目标父目录', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'from.txt', 'payload')
    await movePath(cwd, 'from.txt', 'deep/to.txt')
    assert.equal(await pathExists(cwd, 'from.txt'), false)
    assert.equal(await readText(cwd, 'deep/to.txt'), 'payload')
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('isInside: 边界判断', () => {
  const root = path.join(os.tmpdir(), 'fake-root')
  assert.ok(isInside(root, root))
  assert.ok(isInside(root, path.join(root, 'sub')))
  assert.ok(isInside(root, path.join(root, 'sub', 'file.txt')))
  assert.ok(!isInside(root, path.join(os.tmpdir(), 'other')))
  // 同前缀的兄弟目录不算内部
  assert.ok(!isInside(root, `${root}-sibling`))
})

test('pathExists: 带尾斜杠的路径不抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await fs.mkdir(path.join(cwd, 'sub'))
    const exists = await pathExists(cwd, 'sub/')
    assert.equal(exists, true)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})
