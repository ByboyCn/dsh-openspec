// tests/fsio.test.mjs — src/native/fsio.js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import {
  readText,
  writeText,
  pathExists,
  isDirectory,
  listDir,
  inside,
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
    assert.ok(!entries.some(e => e.includes('.tmp')), '不应有 .tmp 残留')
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

test('路径逃逸: ../escape 抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await assert.rejects(
      () => writeText(cwd, '../escape.txt', 'x'),
      /escapes workspace root/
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
      /escapes workspace root/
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

test('isDirectory: 目录与文件', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'x.txt', 'x')
    await fs.mkdir(path.join(cwd, 'sub'))
    assert.equal(await isDirectory(cwd, 'sub'), true)
    assert.equal(await isDirectory(cwd, 'x.txt'), false)
    assert.equal(await isDirectory(cwd, 'nonexistent'), false)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})

test('listDir: 返回目录下条目名', async () => {
  const cwd = await makeTempDir()
  try {
    await writeText(cwd, 'a.txt', '1')
    await writeText(cwd, 'b.txt', '2')
    await fs.mkdir(path.join(cwd, 'dir'))
    const entries = await listDir(cwd, '.')
    assert.ok(entries.includes('a.txt'))
    assert.ok(entries.includes('b.txt'))
    assert.ok(entries.includes('dir'))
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

test('inside: 边界判断', () => {
  const root = 'C:\\fake\\root'
  assert.ok(inside(root, 'C:\\fake\\root'))
  assert.ok(inside(root, 'C:\\fake\\root\\sub'))
  assert.ok(!inside(root, 'C:\\fake\\other'))
})

test('listDir: pathExists 带尾斜杠的路径不抛错', async () => {
  const cwd = await makeTempDir()
  try {
    await fs.mkdir(path.join(cwd, 'sub'))
    // graph.js 会调用 pathExists(cwd, entryRel + '/')
    const exists = await pathExists(cwd, 'sub/')
    assert.equal(exists, true)
  } finally {
    await fs.rm(cwd, { recursive: true, force: true })
  }
})
