import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)))
const instance = createHash('sha256').update(root).digest('hex').slice(0, 20)
export const project = `balcao-${instance}`
export const network = `${project}-net`
const stateDir = join(homedir(), '.cache', 'balcao', project)
export const uploads = join(stateDir, 'uploads')
const settings = join(stateDir, 'settings.json')
const lock = join(stateDir, 'operation.lock')

export function run(command, args, { cwd = root, env = process.env, capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd, env, encoding: 'utf8', stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`${command} encerrou com ${result.status ?? result.signal}`)
  return result.stdout?.trim() || ''
}

function useLocalDocker() {
  const selected = process.env.DOCKER_CONTEXT
  const args = ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}']
  if (selected) args.push(selected)
  const endpoint = (!selected && process.env.DOCKER_HOST) || run('docker', args, { capture: true })
  if (!endpoint.startsWith('unix://')) throw new Error('O ambiente requer um Docker local por socket Unix.')
}

function ownedNetworkId() {
  const result = spawnSync('docker', [
    'network', 'inspect', '--format', '{{.Id}} {{index .Labels "dev.balcao.instance"}}', network,
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  if (result.error) throw result.error
  if (result.status === 0) {
    const [id, owner] = result.stdout.trim().split(/\s+/)
    if (owner !== project || !/^[a-f0-9]{64}$/.test(id)) throw new Error(`A rede ${network} pertence a outro ambiente.`)
    return id
  }
  if (/no such network|not found/i.test(result.stderr)) return null
  throw new Error(`Não foi possível consultar a rede ${network}: ${result.stderr.trim()}`)
}

function createNetwork(subnet) {
  const args = [
    'network', 'create', '--driver', 'bridge',
    '--label', `dev.balcao.instance=${project}`,
    '--label', `com.docker.compose.project=${project}`,
  ]
  if (subnet) args.push('--subnet', subnet)
  const result = spawnSync('docker', [...args, network], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  })
  if (result.error) throw result.error
  return { created: result.status === 0, error: result.stderr.trim() }
}

function ensureNetwork() {
  if (ownedNetworkId()) return false
  const automatic = createNetwork()
  if (automatic.created) return true
  if (!/fully subnetted|available, non-overlapping|address pool/i.test(automatic.error)) {
    throw new Error(`Não foi possível criar a rede ${network}: ${automatic.error}`)
  }

  // A rede padrão do daemon pode ter esgotado os blocos grandes. O próprio
  // Docker reserva atomicamente um bloco /28 distinto para esta cópia.
  const offset = Number.parseInt(instance.slice(0, 8), 16) % 768
  for (let attempt = 0; attempt < 768; attempt++) {
    const slot = (offset + attempt) % 768
    const subnet = `10.${210 + Math.floor(slot / 256)}.${240 + Math.floor((slot % 256) / 16)}.${(slot % 16) * 16}/28`
    const result = createNetwork(subnet)
    if (result.created) {
      console.log(`Rede dedicada criada em ${subnet} após esgotamento do pool automático.`)
      return true
    }
    if (!/overlap|overlaps|address pool|subnet.*use/i.test(result.error)) {
      throw new Error(`Não foi possível criar a rede ${network}: ${result.error}`)
    }
  }
  throw new Error('Nenhuma sub-rede dedicada disponível para esta cópia do Balcão.')
}

function removeNetwork() {
  const id = ownedNetworkId()
  if (id) run('docker', ['network', 'rm', id])
}

function settingsFor(action) {
  if (!existsSync(settings)) {
    if (action === 'down') return null
    const next = `${settings}.new`
    writeFileSync(next, JSON.stringify({
      database: randomBytes(20).toString('hex'),
      jwt: randomBytes(32).toString('hex'),
    }), { mode: 0o600 })
    renameSync(next, settings)
  }
  const values = JSON.parse(readFileSync(settings, 'utf8'))
  if (!/^[a-f0-9]{40}$/.test(values.database) || !/^[a-f0-9]{64}$/.test(values.jwt)) {
    throw new Error('Configuração local inválida.')
  }
  return values
}

function acquireLock() {
  try {
    return openSync(lock, 'wx', 0o600)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const owner = Number(readFileSync(lock, 'utf8'))
    if (!Number.isInteger(owner) || owner < 1) throw new Error('Outra operação do Balcão está começando nesta cópia.')
    try {
      process.kill(owner, 0)
    } catch (checkError) {
      if (checkError.code !== 'ESRCH') throw checkError
      unlinkSync(lock)
      return openSync(lock, 'wx', 0o600)
    }
    throw new Error('Já existe uma operação do Balcão nesta cópia. Aguarde sua conclusão.')
  }
}

export async function withEnvironment(action, work) {
  if (action === 'down' && !existsSync(settings)) {
    console.log('Esta cópia ainda não tem um ambiente local.')
    return
  }
  useLocalDocker()
  mkdirSync(stateDir, { recursive: true, mode: 0o700 })
  const fd = acquireLock()
  try {
    writeFileSync(fd, String(process.pid))
    const config = settingsFor(action)
    if (!config) return
    if (action === 'up') mkdirSync(uploads, { recursive: true, mode: 0o700 })
    const env = {
      ...process.env,
      COMPOSE_PROJECT_NAME: project,
      BALCAO_DB_PASSWORD: config.database,
      BALCAO_JWT_SECRET: config.jwt,
      BALCAO_DB_PORT: '0',
      BALCAO_NETWORK: network,
      BALCAO_UPLOADS: uploads,
      BALCAO_UID: String(process.getuid()),
      BALCAO_GID: String(process.getgid()),
    }
    const compose = (args, capture = false) => run(
      'docker',
      ['compose', '--project-name', project, '--project-directory', root, '--file', join(root, 'infra', 'compose.yaml'), '--env-file', '/dev/null', ...args],
      { env, capture },
    )
    const createdNetwork = action === 'up' && ensureNetwork()
    try {
      await work(compose)
      if (action === 'down') removeNetwork()
    } catch (error) {
      if (createdNetwork) {
        try {
          removeNetwork()
        } catch {
          console.error(`Não foi possível remover a rede ${network}. Use ./project down nesta cópia.`)
        }
      }
      throw error
    }
  } finally {
    closeSync(fd)
    unlinkSync(lock)
  }
}

export function installDependencies(subdir) {
  const cwd = join(root, subdir)
  const dependencies = join(cwd, 'node_modules')
  const marker = join(dependencies, '.balcao-harness')
  const fingerprint = createHash('sha256')
    .update(`${process.version}/${process.platform}/${process.arch}`)
    .update(readFileSync(join(cwd, 'package.json')))
    .update(readFileSync(join(cwd, 'package-lock.json')))
  if (subdir === 'api') fingerprint.update(readFileSync(join(cwd, 'prisma', 'schema.prisma')))
  const hash = fingerprint.digest('hex')
  if (existsSync(marker) && readFileSync(marker, 'utf8') === hash) return
  run('npm', ['ci', '--no-audit', '--no-fund'], { cwd })
  if (subdir === 'api') run(process.execPath, ['node_modules/prisma/build/index.js', 'generate'], { cwd })
  writeFileSync(marker, hash)
}
