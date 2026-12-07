// tools/build.mjs
// 构建：1. Host 目录拷贝（不打包）
//        2. client-helpers.js 内联进 client.js 的 @@CLIENT_HELPERS@@ 标记处
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, readdirSync, statSync, rmSync } from 'node:fs'
import { join, dirname, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const SRC = join(ROOT, 'src')
const DIST = join(ROOT, 'dist')

/** Copy a whole directory tree (regular files + subdirs), skipping nothing. */
function copyDir(src, dest) {
  mkdirSync(dest, { recursive: true })
  for (const entry of readdirSync(src)) {
    const from = join(src, entry)
    const to = join(dest, entry)
    if (statSync(from).isDirectory()) {
      copyDir(from, to)
    } else {
      copyFileSync(from, to)
    }
  }
}

/** Collect all files under dir as relative paths. */
function listFiles(dir, prefix = '') {
  const out = []
  for (const entry of readdirSync(dir)) {
    const rel = prefix ? `${prefix}/${entry}` : entry
    const abs = join(dir, entry)
    if (statSync(abs).isDirectory()) out.push(...listFiles(abs, rel))
    else out.push(rel)
  }
  return out
}

function buildClient() {
  // 1. Strip `export` keywords from helpers so they inline as plain functions.
  let helpers = readFileSync(join(SRC, 'client-helpers.js'), 'utf8')
  helpers = helpers.replace(/^export\s+/gm, '')

  // 2. Inline into the client factory at the marker.
  let client = readFileSync(join(SRC, 'client.js'), 'utf8')
  if (!client.includes('/* @@CLIENT_HELPERS@@ */')) {
    throw new Error('client.js is missing the /* @@CLIENT_HELPERS@@ */ marker')
  }
  client = client.replace('/* @@CLIENT_HELPERS@@ */', helpers)

  mkdirSync(join(DIST, 'src'), { recursive: true })
  writeFileSync(join(DIST, 'src', 'client.js'), client)
  console.log(`  src/client.js + client-helpers.js -> dist/src/client.js (${client.length} bytes)`)
}

async function build() {
  console.log('Building dsh-openspec...')

  rmSync(DIST, { recursive: true, force: true })

  // --- 1. client.js with inlined helpers
  buildClient()

  // --- 2. Copy the rest of src/ (host.js, native/, session-titles.js, ...)
  for (const rel of listFiles(SRC)) {
    if (rel === 'client.js' || rel === 'client-helpers.js') continue
    const target = join(DIST, 'src', rel)
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(join(SRC, rel), target)
  }

  // --- 3. Copy top-level payload files when present
  const payload = ['locale', 'docs', 'icon.svg', 'cordis.patch.yml', 'README.md', 'package.json']
  for (const name of payload) {
    const from = join(ROOT, name)
    try {
      if (statSync(from).isDirectory()) {
        copyDir(from, join(DIST, name))
        console.log(`  ${name}/ copied`)
      } else {
        copyFileSync(from, join(DIST, name))
        console.log(`  ${name} copied`)
      }
    } catch {
      console.log(`  ${name} skipped (not present)`)
    }
  }

  console.log('Build complete -> dist/')
}

build().catch((err) => {
  console.error(err)
  process.exit(1)
})
