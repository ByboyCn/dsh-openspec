// tests/host-workspace-path.test.mjs — src/host.js workspace path resolution across DSH 0.3 and 0.4
import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { resolveWorkspacePath } from '../src/host.js'

async function makeTempDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'dsh-openspec-path-'))
}

test('workspace path: DSH 0.4 reads the main directory from the default environment', async () => {
  const root = await makeTempDir()
  try {
    const registry = {
      async resolveByPath(requested) {
        return requested === root ? { defaultEnvironmentId: 'env-1' } : undefined
      },
      environments: {
        mainDirectory(id) {
          assert.equal(id, 'env-1')
          return root
        },
      },
      list() {
        return []
      },
    }
    assert.equal(await resolveWorkspacePath({ workspaceRegistry: registry }, root), root)
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})

test('workspace path: DSH 0.3 keeps the Workspace.path fallback', async () => {
  const root = await makeTempDir()
  try {
    const registry = {
      async resolveByPath(requested) {
        return requested === root ? { path: root } : undefined
      },
      list() {
        return []
      },
    }
    assert.equal(await resolveWorkspacePath({ workspaceRegistry: registry }, root), root)
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})

test('workspace path: DSH 0.4 accepts an additional directory from any environment', async () => {
  const root = await makeTempDir()
  const extra = path.join(root, 'extra')
  await fs.mkdir(extra)
  try {
    const registry = {
      async resolveByPath() {
        return undefined
      },
      environments: {
        mainDirectory() {
          return root
        },
        get(id) {
          return id === 'env-1' ? { resources: [{ kind: 'dir', path: extra }] } : undefined
        },
      },
      list() {
        return [{ defaultEnvironmentId: 'env-1' }]
      },
    }
    const resolved = await resolveWorkspacePath({ workspaceRegistry: registry }, extra)
    assert.equal(resolved.toLowerCase(), (await fs.realpath(extra)).toLowerCase())
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})

test('workspace path: an unregistered directory is rejected', async () => {
  const root = await makeTempDir()
  try {
    const registry = {
      async resolveByPath() {
        return undefined
      },
      environments: { get() { return undefined } },
      list() {
        return []
      },
    }
    await assert.rejects(
      resolveWorkspacePath({ workspaceRegistry: registry }, root),
      /不是已注册的工作区/,
    )
  } finally {
    await fs.rm(root, { recursive: true, force: true })
  }
})
