import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { installDependencies, network, project, root, run, uploads, withEnvironment } from './local-env.mjs'

function address(compose, service, port) {
  const published = compose(['port', service, port], true)
  if (!/^127\.0\.0\.1:\d+$/.test(published)) {
    throw new Error(`A porta de ${service} não ficou restrita ao loopback.`)
  }
  return published
}

try {
  await withEnvironment('up', async (compose) => {
    const alreadyRunning = compose(['ps', '--status', 'running', '--quiet'], true)
    installDependencies('api')
    installDependencies('web')
    const git = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8' })
    if (git.status === 0 && realpathSync(git.stdout.trim()) === root) {
      run(process.execPath, [join(root, 'harness/install-hook.mjs')])
    }
    try {
      compose(['build', 'api', 'web'])
      compose(['up', '-d', '--wait', '--wait-timeout', '90', 'db'])
      compose(['run', '--rm', '--no-deps', 'api', 'node', 'node_modules/prisma/build/index.js', 'migrate', 'deploy'])
      compose(['run', '--rm', '--no-deps', 'api', 'node', '--import', 'tsx', 'prisma/seed.ts'])
      compose(['up', '-d', '--wait', '--wait-timeout', '90', '--no-build', 'api', 'worker', 'web'])

      const api = address(compose, 'api', '4000')
      const web = address(compose, 'web', '5173')
      const db = address(compose, 'db', '5432')
      const health = await fetch(`http://${web}/api/health`, { signal: AbortSignal.timeout(5000) })
      if (!health.ok) throw new Error('A API não respondeu pelo endereço do front.')
      if (!compose(['ps', '--status', 'running', '--quiet', 'worker'], true)) {
        throw new Error('O worker de triagem não ficou em execução.')
      }
      console.log([
        `Ambiente: ${project}`,
        `Rede: ${network}`,
        `API: http://${api}`,
        `Front: http://${web}`,
        `Banco: postgres://${db}/balcao`,
        `Anexos: ${uploads}`,
      ].join('\n'))
    } catch (error) {
      if (!alreadyRunning) {
        try {
          compose(['down'])
        } catch {
          console.error('A limpeza automática falhou. Use ./project down nesta cópia.')
        }
      }
      throw error
    }
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
