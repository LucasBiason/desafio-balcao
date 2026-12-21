import { project, withEnvironment } from './local-env.mjs'

try {
  await withEnvironment('down', (compose) => {
    compose(['down'])
    console.log(`Ambiente ${project} encerrado. Banco e anexos preservados.`)
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
