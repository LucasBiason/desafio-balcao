import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inspectProject } from './gate-source.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const api = join(root, 'api')
const fromApi = createRequire(join(api, 'package.json'))
const workspaces = ['api', 'web']
const diagnostics = new Map()
const deadCodeLabels = {
  files: 'arquivo sem uso',
  exports: 'export sem uso',
  nsExports: 'export em namespace sem uso',
  types: 'tipo exportado sem uso',
  nsTypes: 'tipo exportado em namespace sem uso',
  dependencies: 'dependência sem uso',
  devDependencies: 'dependência de desenvolvimento sem uso',
  optionalPeerDependencies: 'dependência opcional sem uso',
  enumMembers: 'membro de enum sem uso',
  namespaceMembers: 'membro de namespace sem uso',
  duplicates: 'export duplicado',
  unlisted: 'dependência não declarada',
  unresolved: 'import não resolvido',
  binaries: 'binário não declarado',
  catalog: 'dependência de catálogo sem uso',
  catalogReferences: 'referência de catálogo não resolvida',
  subpaths: 'subcaminho de pacote sem uso',
}

function report(gate, file, message, line) {
  const path = relative(root, resolve(root, file))
  const detail = message.replace(/\s+/g, ' ').trim()
  const entry = { gate, path, detail, line }
  diagnostics.set(JSON.stringify(entry), entry)
}

function run(cwd, entry, args) {
  return new Promise((finish, fail) => {
    const child = spawn(process.execPath, [entry, ...args], {
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
    })
    const timer = setTimeout(() => {
      child.kill()
      fail(new Error('tempo limite excedido'))
    }, 120_000)
    let stdout = ''
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
    child.once('error', error => {
      clearTimeout(timer)
      fail(error)
    })
    child.once('close', code => {
      clearTimeout(timer)
      finish({ code, stdout })
    })
  })
}

async function checkUnitTests() {
  const config = join(api, 'vitest.config.mts')
  const temporary = mkdtempSync(join(tmpdir(), 'balcao-gates-'))
  const resultFile = join(temporary, 'vitest.json')
  try {
    const entry = join(dirname(fromApi.resolve('vitest/package.json')), 'vitest.mjs')
    const { code } = await run(api, entry, ['run', '--allowOnly=false', '--reporter=json', '--outputFile=' + resultFile])
    const result = JSON.parse(readFileSync(resultFile, 'utf8'))
    if (!result.testResults.length || result.numTotalTests < 1) {
      report('G3', config, 'nenhum teste unitário foi executado')
    }
    const source = join(api, 'src')
    const suites = new Set(result.testResults.map(suite => resolve(api, suite.name)))
    for (const file of readdirSync(source, { recursive: true })) {
      if (file.endsWith('.test.ts') && !suites.has(join(source, file))) {
        report('G3', join(source, file), 'arquivo de teste ausente do relatório')
      }
    }
    for (const suite of result.testResults) {
      const failures = suite.assertionResults.filter(test => test.status !== 'passed')
      for (const test of failures) {
        const label = test.status === 'failed' ? 'teste falhou' : 'teste não executado'
        report('G3', suite.name, label + ': ' + (test.fullName || test.title))
      }
      if (suite.status === 'failed' && !failures.length) report('G3', suite.name, 'não foi possível executar a suíte')
    }
    if (code !== 0 && !result.testResults.some(suite => suite.status === 'failed')) {
      report('G3', config, 'Vitest encerrou com falha')
    }
  } catch {
    report('G3', config, 'Vitest não produziu relatório válido; confirme a instalação das dependências')
  } finally {
    rmSync(temporary, { recursive: true, force: true })
  }
}

async function checkDeadCode(workspace) {
  const cwd = join(root, workspace)
  const config = join(cwd, 'knip.json')
  try {
    const entry = join(api, 'node_modules', 'knip', 'bin', 'knip.js')
    const { code, stdout } = await run(cwd, entry, [
      '--no-gitignore', '--no-suppressions', '--include-entry-exports', '--no-progress', '--reporter', 'json',
    ])
    const result = JSON.parse(stdout)
    let reported = false
    for (const issue of result.issues) {
      for (const [category, label] of Object.entries(deadCodeLabels)) {
        for (const item of issue[category] ?? []) {
          const items = Array.isArray(item) ? item : [item]
          const names = items.map(entry => entry.name).filter(Boolean).join(', ')
          reported = true
          report('G10', resolve(cwd, issue.file), names ? label + ': ' + names : label, items[0]?.line)
        }
      }
    }
    if (![0, 1].includes(code) || (code !== 0 && !reported)) {
      report('G10', config, 'Knip encerrou com falha')
    }
  } catch {
    report('G10', config, 'Knip não produziu relatório válido; confirme a instalação das dependências')
  }
}

const checks = [checkUnitTests(), ...workspaces.map(checkDeadCode)]
for (const workspace of workspaces) {
  const config = join(root, workspace, 'tsconfig.json')
  try {
    inspectProject(fromApi('typescript'), root, workspace, report)
  } catch {
    report('G1', config, 'TypeScript não produziu diagnóstico; confirme a instalação das dependências')
  }
}
await Promise.all(checks)

const entries = [...diagnostics.values()].sort((left, right) =>
  Number(left.gate.slice(1)) - Number(right.gate.slice(1)) || left.path.localeCompare(right.path)
  || (left.line ?? 0) - (right.line ?? 0) || left.detail.localeCompare(right.detail))
for (const { gate, path, detail, line } of entries) {
  const position = line ? path + ':' + line : path
  console.error(gate + ' ' + position + ' ' + detail)
}
if (!entries.length) console.log('G1–G12 passaram.')
process.exitCode = entries.length ? 1 : 0
