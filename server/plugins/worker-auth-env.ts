import { applyWorkerAuthEnv, workerBindingEnv } from '../utils/worker-auth-env'

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('request', (event) => {
    const bindings = workerBindingEnv(event)
    applyWorkerAuthEnv(bindings ?? {}, process.env)
  })
})
