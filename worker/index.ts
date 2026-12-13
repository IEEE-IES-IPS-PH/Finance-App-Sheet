// Cloudflare Worker: JSON API under /api, everything else is the built React app (static assets).

import { Hono } from 'hono'
import { requireAuth, requirePasswordChanged } from './auth'
import { HttpError, type AppEnv } from './env'
import { accountRoutes, adminRoutes, meRoutes, publicRoutes } from './routes/account'
import { events } from './routes/events'
import { forms } from './routes/forms'
import { submissions } from './routes/submissions'
import { summary } from './routes/summary'

const app = new Hono<AppEnv>()

// Basic hardening headers for API responses.
app.use('/api/*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('Referrer-Policy', 'same-origin')
})

// CSRF guard: state-changing requests must come from our own fetch() calls.
app.use('/api/*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    if (c.req.header('X-Requested-With') !== 'fetch') throw new HttpError(403, 'Request blocked.')
    const origin = c.req.header('Origin')
    if (origin && new URL(origin).host !== new URL(c.req.url).host) throw new HttpError(403, 'Cross-site request blocked.')
  }
  await next()
})

app.route('/api', publicRoutes)
app.route('/api', meRoutes)

const authed = new Hono<AppEnv>()
authed.use('*', requireAuth, requirePasswordChanged)
authed.route('/', accountRoutes)
authed.route('/admin', adminRoutes)
authed.route('/events', events)
authed.route('/forms', forms)
authed.route('/submissions', submissions)
authed.route('/summary', summary)
app.route('/api', authed)

app.all('/api/*', (c) => c.json({ error: 'Not found' }, 404))

app.onError((err, c) => {
  if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400)
  if (err instanceof SyntaxError) return c.json({ error: 'The request body isn’t valid JSON.' }, 400)
  console.error(err)
  return c.json({ error: 'Something went wrong on the server. Try again.' }, 500)
})

// Anything that isn't /api is served from ./dist by the assets binding (SPA fallback configured in wrangler.jsonc).
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

export default app
