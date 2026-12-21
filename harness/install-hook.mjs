import { realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)))

const topLevel = spawnSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: root,
  encoding: 'utf8',
})

if (topLevel.status !== 0 || realpathSync(topLevel.stdout.trim()) !== root) {
  console.error('O hook deve ser instalado na raiz de um clone ou worktree do Balcão.')
  process.exit(1)
}

const result = spawnSync('git', ['config', '--local', 'core.hooksPath', '.githooks'], {
  cwd: root,
  stdio: 'inherit',
})
if (result.status !== 0) process.exit(result.status ?? 1)

console.log('Hook local ativo em .githooks/pre-commit.')
