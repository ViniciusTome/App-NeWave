import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scryptAsync = promisify(scrypt)
const KEY_LENGTH = 64

// Senha: scrypt com salt aleatório. Formato salvo: scrypt$<salt>$<hash>
export async function hashPassword(password) {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, KEY_LENGTH)
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = stored.split('$')
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false

  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

// Quando o email não existe, ainda gastamos o mesmo tempo de uma verificação
// real. Assim ninguém descobre quais emails têm conta medindo a resposta.
let dummyHash = null
export async function spendVerificationTime(password) {
  if (!dummyHash) dummyHash = await hashPassword('senha-falsa-para-igualar-o-tempo')
  await verifyPassword(password, dummyHash)
}

// Token da sessão: 32 bytes aleatórios. O que vai pro banco é o hash dele.
export const generateToken = () => randomBytes(32).toString('base64url')
export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

// Limite de tentativas. Com `db` (DEC-L35 item 3), guardado no banco (tabela rate_limits): sobrevive a
// reinício e vale com mais de um servidor. Sem `db` (testes de unidade), em memória.
export function createRateLimiter({ max, windowMs, db = null, name = 'limite' }) {
  if (db) {
    const find = db.prepare('SELECT count, reset_at FROM rate_limits WHERE name = ? AND key = ?')
    const upsert = db.prepare(`
      INSERT INTO rate_limits (name, key, count, reset_at) VALUES (?, ?, 1, ?)
      ON CONFLICT(name, key) DO UPDATE SET
        count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
        reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END
    `)
    const remove = db.prepare('DELETE FROM rate_limits WHERE name = ? AND key = ?')
    const purge = db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?')
    purge.run(Date.now())
    return {
      retryAfterMs(key) {
        const row = find.get(name, key)
        const now = Date.now()
        if (!row || row.reset_at <= now || row.count < max) return 0
        return row.reset_at - now
      },
      fail(key) {
        const now = Date.now()
        upsert.run(name, key, now + windowMs, now, now)
      },
      reset(key) {
        remove.run(name, key)
      },
      close() {},
    }
  }
  const entries = new Map()

  const cleanup = setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of entries) {
      if (entry.resetAt <= now) entries.delete(key)
    }
  }, windowMs)
  cleanup.unref()

  return {
    // Quantos ms faltam para liberar a chave (0 = pode tentar).
    retryAfterMs(key) {
      const entry = entries.get(key)
      const now = Date.now()
      if (!entry || entry.resetAt <= now || entry.count < max) return 0
      return entry.resetAt - now
    },
    fail(key) {
      const now = Date.now()
      const entry = entries.get(key)
      if (!entry || entry.resetAt <= now) {
        entries.set(key, { count: 1, resetAt: now + windowMs })
      } else {
        entry.count += 1
      }
    },
    reset(key) {
      entries.delete(key)
    },
    close() {
      clearInterval(cleanup)
    },
  }
}
