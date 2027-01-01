/** Sign-in pauses after too many wrong passwords. Run with `npm test`. KV is a stand-in in memory. */
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ cacheDir: 'node_modules/.vite-check', server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' })
const { POST } = await vite.ssrLoadModule('/src/routes/api/auth/login/+server.ts')
const { PATCH } = await vite.ssrLoadModule('/src/routes/api/users/[email]/+server.ts')
const { hashPassword } = await vite.ssrLoadModule('/src/lib/server/crypto.ts')
const { MAX_ATTEMPTS } = await vite.ssrLoadModule('/src/lib/server/kv.ts')

const kv = () => {
  const data = new Map()
  return {
    data,
    get: async (key, as) => (data.has(key) ? (as === 'json' ? JSON.parse(data.get(key)) : data.get(key)) : null),
    put: async (key, value) => void data.set(key, value),
    delete: async (key) => void data.delete(key)
  }
}
const env = { USERS_KV: kv(), SESSIONS_KV: kv(), NOTIFY_KV: kv(), LOG_KV: kv() }
const roles = { isSuperAdmin: false, isWorshipLeader: false, isMedia: false, isMember: true }
for (const email of ['a@example.com', 'b@example.com']) {
  await env.USERS_KV.put(`user:${email}`, JSON.stringify({ email, name: email, aliases: [], instruments: [], active: true, roles, passwordHash: await hashPassword('right-one') }))
}

const request = (body) => new Request('http://x/', { method: 'POST', body: JSON.stringify(body) })
const signIn = (email, password) =>
  POST({ platform: { env }, request: request({ email, password }), cookies: { set() {} } }).then((res) => res.status, (err) => err)
const wrong = async (email, times) => {
  for (let i = 0; i < times; i++) assert.equal((await signIn(email, 'nope')).status, 401)
}

// One short of the limit still gets in, and that starts the count again.
await wrong('a@example.com', MAX_ATTEMPTS - 1)
assert.equal(await signIn('A@example.com', 'right-one'), 200)
await wrong('a@example.com', MAX_ATTEMPTS)
const paused = await signIn('a@example.com', 'right-one')
assert.equal(paused.status, 401)
// Nobody else is paused, and a stranger's address answers the same and stores nothing.
assert.equal(await signIn('b@example.com', 'right-one'), 200)
assert.equal((await signIn('nobody@example.com', 'x')).body.message, paused.body.message)
assert.deepEqual([...env.NOTIFY_KV.data.keys()], ['attempts:a@example.com'])

// A reset by a superadmin ends the pause.
const boss = { email: 'boss@example.com', name: 'Boss', roles: { ...roles, isSuperAdmin: true }, active: true }
await PATCH({ platform: { env }, locals: { user: boss }, params: { email: 'a@example.com' }, request: request({ password: 'brand-new-one' }) })
assert.equal(await signIn('a@example.com', 'brand-new-one'), 200)

await vite.close()
console.log('sign-in: all checks passed')
