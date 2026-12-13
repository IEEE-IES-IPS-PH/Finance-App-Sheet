// Builds the app and starts the Worker on :8788 with a brand-new local D1 database for the test run.
import { execSync, spawn } from 'node:child_process'
import { rmSync } from 'node:fs'

const PERSIST = '.wrangler/e2e'
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' }

rmSync(PERSIST, { recursive: true, force: true })
execSync('npx vite build --logLevel error', { stdio: 'inherit', env })
execSync(`npx wrangler d1 migrations apply iesips-finance --local --persist-to ${PERSIST}`, { stdio: 'ignore', env })

const child = spawn('npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--persist-to', PERSIST], { stdio: 'inherit', env })
const stop = () => child.kill('SIGTERM')
process.on('SIGTERM', stop)
process.on('SIGINT', stop)
child.on('exit', (code) => process.exit(code ?? 0))
