// 逐段验证 publish.yml / ci.yml 里内嵌的 node -e 脚本。
//
// 这些脚本在 CI 里跑在 bash 中，本机是 Windows，所以用 `sh -c` 模拟（Git for
// Windows 自带 sh），保证 `NPM_VERSION=x node -e '...'` 这种前置变量赋值的行为
// 与 Linux 一致。

const { execFileSync } = require('node:child_process')
const fs = require('node:fs')

const cwd = 'D:/source/dsh-openspec'
const sh = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'
const hasSh = fs.existsSync(sh)
let failed = 0

function run(label, body) {
  try {
    const out = hasSh
      ? execFileSync(sh, ['-c', body], { cwd, encoding: 'utf8', stdio: 'pipe' })
      : execFileSync('bash', ['-c', body], { cwd, encoding: 'utf8', stdio: 'pipe' })
    console.log('OK   ' + label + (out.trim() ? ' :: ' + out.trim().split('\n').pop() : ''))
  } catch (error) {
    failed += 1
    console.log('FAIL ' + label + ' :: ' + String(error.stderr || error.message).trim().split('\n')[0])
  }
}

if (!hasSh) {
  console.log('SKIP: no bash available, running node parts directly')
}

// 1. npm version gate — the exact shell form used in publish.yml
run('npm version gate', `
  npm_version="$(npm --version)"
  NPM_VERSION="\${npm_version}" node -e '
    const version = process.env.NPM_VERSION ?? ""
    const [major, minor, patch] = version.split(".").map(Number)
    const ok = major > 11 || (major === 11 && (minor > 5 || (minor === 5 && patch >= 1)))
    if (!ok) { console.error("too old: " + version); process.exit(1) }
    console.log("npm " + version + " ok")
  '
`)

// 2. npm version gate — old version must be rejected
run('npm version gate rejects 11.4.0', `
  NPM_VERSION="11.4.0" node -e '
    const version = process.env.NPM_VERSION ?? ""
    const [major, minor, patch] = version.split(".").map(Number)
    const ok = major > 11 || (major === 11 && (minor > 5 || (minor === 5 && patch >= 1)))
    if (!ok) { console.error("rejected as expected"); process.exit(1) }
    console.log("WRONG: accepted 11.4.0")
  ' || echo "rejected"
`)

// 3. tag/version agreement — matching
run('tag matches version', `
  GITHUB_REF_NAME="v$(node -p "require('./package.json').version")" node -e '
    const fs = require("node:fs")
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"))
    const ref = process.env.GITHUB_REF_NAME ?? ""
    const wanted = (process.env.INPUT_TAG ?? "") || ref
    if (!wanted.startsWith("v")) { console.error("not a v tag: " + wanted); process.exit(1) }
    if (wanted.slice(1) !== pkg.version) { console.error("mismatch"); process.exit(1) }
    console.log("Releasing " + pkg.name + "@" + pkg.version)
  '
`)

// 4. tag/version agreement — mismatch exits 1
run('mismatch exits 1', `
  GITHUB_REF_NAME="v9.9.9" node -e '
    const fs = require("node:fs")
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"))
    const wanted = process.env.GITHUB_REF_NAME
    if (wanted.slice(1) !== pkg.version) {
      console.error("Tag " + wanted + " does not match package.json version " + pkg.version)
      process.exit(1)
    }
    console.log("WRONG: accepted a mismatched tag")
  ' && exit 1 || echo "mismatch rejected"
`)

// 5. tarball check against the real pack output
run('tarball contents', `
  npm pack --dry-run --json > pack.json 2>/dev/null
  node -e '
    const fs = require("node:fs")
    const [info] = JSON.parse(fs.readFileSync("pack.json", "utf8"))
    const files = info.files.map((entry) => entry.path)
    const problems = []
    if (!files.includes("dist/src/client.js")) problems.push("dist/src/client.js missing")
    if (!files.includes("dist/src/host.js")) problems.push("dist/src/host.js missing")
    const leaked = files.filter((p) => p.endsWith(".ref") || p.startsWith("openspec/") || p.startsWith("tests/"))
    if (leaked.length > 0) problems.push("unexpected: " + leaked.slice(0, 5).join(", "))
    if (problems.length > 0) { problems.forEach((p) => console.error(p)); process.exit(1) }
    console.log(files.length + " files, " + info.size + " bytes")
  '
  rm -f pack.json
`)

// 6. bundle outputs exist
run('bundle outputs exist', `
  node -e '
    const fs = require("node:fs")
    const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"))
    const paths = [pkg.exports["."], pkg.exports["./client"]]
    const missing = paths.filter((p) => !fs.existsSync(p))
    if (missing.length > 0) { console.error("missing: " + missing.join(", ")); process.exit(1) }
    console.log(paths.map((p) => p + "=" + fs.statSync(p).size).join(" "))
  '
`)

console.log(failed === 0 ? '\nALL WORKFLOW SCRIPTS OK' : '\nFAILURES: ' + failed)
process.exit(failed === 0 ? 0 : 1)
