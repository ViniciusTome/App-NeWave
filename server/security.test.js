import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRateLimiter } from './security.js'


test('limite de tentativas no banco (DEC-L35): sobrevive a "reiniciar" (outro limitador, o mesmo banco)', async () => {
  const { openDatabase } = await import('./db.js')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const pasta = mkdtempSync(join(tmpdir(), 'newave-limite-'))
  const db = openDatabase(join(pasta, 'x.db'))
  const a = createRateLimiter({ db, name: 'login', max: 2, windowMs: 60_000 })
  a.fail('ip')
  a.fail('ip')
  assert.ok(a.retryAfterMs('ip') > 0)
  const b = createRateLimiter({ db, name: 'login', max: 2, windowMs: 60_000 })
  assert.ok(b.retryAfterMs('ip') > 0, 'o outro (depois de reiniciar) também vê')
  assert.equal(createRateLimiter({ db, name: 'outro', max: 2, windowMs: 60_000 }).retryAfterMs('ip'), 0)
  b.reset('ip')
  assert.equal(a.retryAfterMs('ip'), 0)
  db.close()
  rmSync(pasta, { recursive: true, force: true })
})

test('IP real atrás do proxy (DEC-L35): o anotado pelo nosso proxy, não o inventado por quem pediu', async () => {
  const { clientIp, configureProxy } = await import('./http.js')
  const req = { headers: { 'x-forwarded-for': '6.6.6.6, 200.1.2.3' }, socket: { remoteAddress: '10.0.0.1' } }
  configureProxy(0)
  assert.equal(clientIp(req), '10.0.0.1')
  configureProxy(1)
  assert.equal(clientIp(req), '200.1.2.3')
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: '10.0.0.1' } }), '10.0.0.1')
  configureProxy(0)
})
