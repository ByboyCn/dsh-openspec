// tools/sync-ref.mjs
// 从 dsh-Spec 仓库同步 src/ 全部文件，只改必要的标识（路由/模块 id）
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const BASE = 'https://raw.githubusercontent.com/space-spacee-clamation/dsh-Spec/main/'

const FILES = [
  'src/client.js',
  'src/client-helpers.js',
  'src/commands.js',
  'src/host.js',
  'src/native/archive.js','src/native/config.js','src/native/fsio.js','src/native/graph.js',
  'src/native/init.js','src/native/instruction.js','src/native/merge.js','src/native/metadata.js',
  'src/native/schema.js','src/native/skill-adaptation.js','src/native/skills.js','src/native/spec.js',
  'src/native/state.js','src/native/summary.js','src/native/tasks.js','src/native/validate.js','src/native/yaml.js',
  'src/native-snapshot/ATTRIBUTION.md',
  'src/native-snapshot/skills/openspec-apply-change/SKILL.md',
  'src/native-snapshot/skills/openspec-archive-change/SKILL.md',
  'src/native-snapshot/skills/openspec-bulk-archive-change/SKILL.md',
  'src/native-snapshot/skills/openspec-continue-change/SKILL.md',
  'src/native-snapshot/skills/openspec-explore/SKILL.md',
  'src/native-snapshot/skills/openspec-ff-change/SKILL.md',
  'src/native-snapshot/skills/openspec-new-change/SKILL.md',
  'src/native-snapshot/skills/openspec-onboard/SKILL.md',
  'src/native-snapshot/skills/openspec-propose/SKILL.md',
  'src/native-snapshot/skills/openspec-sync-specs/SKILL.md',
  'src/native-snapshot/skills/openspec-update-change/SKILL.md',
  'src/native-snapshot/skills/openspec-verify-change/SKILL.md',
  'src/native-snapshot/spec-driven/schema.yaml',
  'src/native-snapshot/spec-driven/templates/design.md',
  'src/native-snapshot/spec-driven/templates/proposal.md',
  'src/native-snapshot/spec-driven/templates/spec.md',
  'src/native-snapshot/spec-driven/templates/tasks.md',
  'src/prompts.js',
  'src/report/report-methodology.md',
  'src/report/report-template.html',
  'src/session-titles.js',
]

const ROOT = 'D:/source/dsh-openspec'
let ok = 0, fail = 0

for (const rel of FILES) {
  const url = BASE + rel
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(res.status + ' ' + res.statusText)
    let text = await res.text()
    // Adapt identifiers
    text = text.replaceAll("'/dsh-spec'", "'/dsh-openspec'")
    text = text.replaceAll('"/dsh-spec"', '"/dsh-openspec"')
    text = text.replaceAll('/dsh-spec/', '/dsh-openspec/')
    text = text.replaceAll("id: 'dsh-spec'", "id: '@local/dsh-openspec'")
    text = text.replaceAll("const name = 'openSpec'", "const name = 'dsh-openspec'")
    const target = join(ROOT, rel)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, text, 'utf8')
    ok++
  } catch (e) {
    console.log('FAIL', rel, e.message)
    fail++
  }
}
console.log(`\nSynced: ${ok}  Failed: ${fail}`)
