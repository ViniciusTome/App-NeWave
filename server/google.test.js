import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'
import { createGoogleVerifier } from './google.js'

const CLIENT_ID = 'teste.apps.googleusercontent.com'
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const outra = generateKeyPairSync('rsa', { modulusLength: 2048 })
const agora = Date.parse('2026-11-23T12:00:00Z')

// Token como o do Google (JWT RS256)
function token(dados = {}, { kid = 'k1', chave = privateKey } = {}) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const cabecalho = b64({ alg: 'RS256', kid, typ: 'JWT' })
  const corpo = b64({
    iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: '1234567890', email: 'Nadadora@Gmail.com',
    email_verified: true, name: 'Nadadora Teste', iat: agora / 1000 - 10, exp: agora / 1000 + 3600, ...dados,
  })
  const assinatura = sign('RSA-SHA256', Buffer.from(`${cabecalho}.${corpo}`), chave).toString('base64url')
  return `${cabecalho}.${corpo}.${assinatura}`
}
const verificar = createGoogleVerifier({ clientId: CLIENT_ID, chave: async (kid) => (kid === 'k1' ? publicKey : null), agora: () => agora })

test('Google: confere assinatura, para quem é, quem emitiu, validade e email verificado', async () => {
  assert.deepEqual(await verificar(token()), { sub: '1234567890', email: 'nadadora@gmail.com', name: 'Nadadora Teste' })
  assert.equal(await verificar(token({ aud: 'outro-app' })), null)
  assert.equal(await verificar(token({ iss: 'https://falso.com' })), null)
  assert.equal(await verificar(token({ exp: agora / 1000 - 1 })), null)
  assert.equal(await verificar(token({ email_verified: false })), null)
  assert.equal(await verificar(token({}, { chave: outra.privateKey })), null) // assinatura de outra chave
  assert.equal(await verificar(token({}, { kid: 'desconhecida' })), null)
  assert.equal(await verificar('lixo'), null)
  // Token alterado depois de assinado
  const [c, , s] = token().split('.')
  const corpoFalso = Buffer.from(JSON.stringify({ iss: 'accounts.google.com', aud: CLIENT_ID, sub: 'x', email: 'a@b.com', email_verified: true, exp: agora / 1000 + 99 })).toString('base64url')
  assert.equal(await verificar(`${c}.${corpoFalso}.${s}`), null)
})

let app
let base
let dir
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'newave-google-'))
  app = createApp({ dbPath: join(dir, 'test.db'), mailer: { send: async () => {} }, googleClientId: CLIENT_ID, verifyGoogle: verificar })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${app.server.address().port}`
})
after(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})
async function api(path, { method = 'GET', body, cookie } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const r = await fetch(base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  const text = await r.text()
  return { status: r.status, body: text ? JSON.parse(text) : null, cookie: r.headers.getSetCookie()[0]?.split(';')[0] }
}

test('Google: o front recebe o client ID para mostrar o botão', async () => {
  assert.deepEqual((await api('/api/auth/config')).body, { googleClientId: CLIENT_ID })
})

test('Google: conta nova na hora, sem senha (pode criar uma); entrar de novo usa a mesma conta', async () => {
  // Conta nova sem a declaração de 18 anos ou mais (DEC-L37): não cria
  const semDeclarar = await api('/api/auth/google', { method: 'POST', body: { credential: token() } })
  assert.equal(semDeclarar.status, 409)
  assert.equal(semDeclarar.body.code, 'MAIORIDADE')
  const primeira = await api('/api/auth/google', { method: 'POST', body: { credential: token(), adult: true } })
  assert.equal(primeira.status, 200)
  assert.equal(primeira.body.user.email, 'nadadora@gmail.com')
  assert.equal(primeira.body.user.name, 'Nadadora Teste')
  const conta = (await api('/api/account', { cookie: primeira.cookie })).body.account
  assert.equal(conta.hasPassword, false)
  assert.equal(conta.google, true)
  // De novo: a mesma conta
  const segunda = await api('/api/auth/google', { method: 'POST', body: { credential: token() } })
  assert.equal(segunda.body.user.id, primeira.body.user.id)
  // Cria a senha sem pedir a atual; depois entra com email e senha também
  assert.equal((await api('/api/account/password', { method: 'POST', cookie: segunda.cookie, body: { newPassword: 'senha-nova-123' } })).status, 200)
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: 'nadadora@gmail.com', password: 'senha-nova-123' } })).status, 200)
})

test('Google e conta com o mesmo email (DEC-L33): confirmada liga sozinha; não confirmada, a dona escolhe assumir ou começar do zero', async () => {
  const { DatabaseSync } = await import('node:sqlite')
  const conta = (email) => api('/api/auth/register', { method: 'POST', body: { name: 'Ana Prado', email, password: 'senha-forte-123', adult: true } })
  const google = (sub, email, extra = {}) => api('/api/auth/google', { method: 'POST', body: { credential: token({ sub, email, name: 'Ana P.' }), ...extra } })
  // Não confirmada: não liga sozinho; o app avisa
  await conta('ana@gmail.com')
  const aviso = await google('999', 'ana@gmail.com')
  assert.equal(aviso.status, 409)
  assert.equal(aviso.body.code, 'CONTA_NAO_CONFIRMADA')
  // Assumir: a conta fica do Google e a senha antiga deixa de valer
  const sessaoAntiga = (await api('/api/auth/login', { method: 'POST', body: { email: 'ana@gmail.com', password: 'senha-forte-123' } })).cookie
  const assumir = await google('999', 'ana@gmail.com', { escolha: 'assumir' })
  assert.equal(assumir.status, 200)
  assert.equal(assumir.body.user.name, 'Ana Prado')
  assert.equal((await api('/api/auth/me', { cookie: sessaoAntiga })).status, 401, 'as sessões antigas caem')
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: 'ana@gmail.com', password: 'senha-forte-123' } })).status, 401)
  // Começar do zero: a conta não confirmada é apagada e nasce outra
  await conta('bia@gmail.com')
  const zerar = await google('888', 'bia@gmail.com', { escolha: 'zerar', adult: true })
  assert.equal(zerar.status, 200)
  assert.equal(zerar.body.user.name, 'Ana P.')
  // Confirmada: liga sozinho
  await conta('cris@gmail.com')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare("UPDATE users SET email_confirmed_at = '2026-01-01' WHERE email = 'cris@gmail.com'").run()
  db.close()
  const liga = await google('777', 'cris@gmail.com')
  assert.equal(liga.status, 200)
  const dados = (await api('/api/account', { cookie: liga.cookie })).body.account
  assert.equal(dados.hasPassword, true)
  assert.equal(dados.google, true)
})

test('Google: token inválido não entra; conta só do Google exclui escrevendo EXCLUIR', async () => {
  assert.equal((await api('/api/auth/google', { method: 'POST', body: { credential: token({ aud: 'outro' }) } })).status, 401)
  const r = await api('/api/auth/google', { method: 'POST', body: { credential: token({ sub: '555', email: 'sosenha@gmail.com' }), adult: true } })
  assert.equal((await api('/api/account', { method: 'DELETE', cookie: r.cookie, body: { confirm: 'nao' } })).status, 400)
  assert.equal((await api('/api/account', { method: 'DELETE', cookie: r.cookie, body: { confirm: 'EXCLUIR' } })).status, 204)
  assert.equal((await api('/api/auth/me', { cookie: r.cookie })).status, 401)
})

test('Google: sem client ID configurado, o botão não aparece e a rota não existe', async () => {
  const d = mkdtempSync(join(tmpdir(), 'newave-sem-google-'))
  const semGoogle = createApp({ dbPath: join(d, 'test.db'), mailer: { send: async () => {} } })
  await new Promise((resolve) => semGoogle.server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${semGoogle.server.address().port}`
  assert.deepEqual(await (await fetch(url + '/api/auth/config')).json(), { googleClientId: null })
  assert.equal((await fetch(url + '/api/auth/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 404)
  await semGoogle.close()
  rmSync(d, { recursive: true, force: true })
})

test('"Conectar Google" no Perfil (DEC-L33 item 4): logado, liga a conta Google; conta Google de outra pessoa, não', async () => {
  await api('/api/auth/register', { method: 'POST', body: { name: 'Dani Lima', email: 'dani@exemplo.com', password: 'senha-forte-123', adult: true } })
  const login = await api('/api/auth/login', { method: 'POST', body: { email: 'dani@exemplo.com', password: 'senha-forte-123' } })
  assert.equal((await api('/api/account/google', { method: 'POST', body: { credential: token({ sub: '444', email: 'dani.outro@gmail.com' }) } })).status, 401, 'só logado')
  const r = await api('/api/account/google', { method: 'POST', cookie: login.cookie, body: { credential: token({ sub: '444', email: 'dani.outro@gmail.com' }) } })
  assert.equal(r.status, 200)
  assert.equal((await api('/api/account', { cookie: login.cookie })).body.account.google, true)
  // Agora entra pelo Google na mesma conta
  assert.equal((await api('/api/auth/google', { method: 'POST', body: { credential: token({ sub: '444', email: 'dani.outro@gmail.com' }) } })).body.user.name, 'Dani Lima')
  // A conta Google da Ana (de outra pessoa) não liga
  assert.equal((await api('/api/account/google', { method: 'POST', cookie: login.cookie, body: { credential: token({ sub: '999', email: 'ana@gmail.com' }) } })).status, 409)
})

test('confirmação de email (DEC-L33 item 1, ligada por chave) e o Resend (DEC-L34)', async () => {
  const { createResendMailer } = await import('./mailer.js')
  const enviados = []
  const d = mkdtempSync(join(tmpdir(), 'newave-confirma-'))
  const comConfirmacao = createApp({ dbPath: join(d, 'test.db'), mailer: { send: async (m) => enviados.push(m) }, requireEmailConfirmation: true })
  await new Promise((resolve) => comConfirmacao.server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${comConfirmacao.server.address().port}`
  const post = async (path, body) => {
    const r = await fetch(url + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    return { status: r.status, body: await r.json() }
  }
  const cadastro = await post('/api/auth/register', { name: 'Eva Reis', email: 'eva@exemplo.com', password: 'senha-forte-123', adult: true })
  assert.equal(cadastro.body.confirmarEmail, true)
  await new Promise((r) => setTimeout(r, 20))
  const link = /token=([\w-]+)/.exec(enviados.at(-1).text)[1]
  const antes = await post('/api/auth/login', { email: 'eva@exemplo.com', password: 'senha-forte-123' })
  assert.equal(antes.status, 403)
  assert.equal(antes.body.code, 'EMAIL_NAO_CONFIRMADO')
  await new Promise((r) => setTimeout(r, 20))
  const novoLink = /token=([\w-]+)/.exec(enviados.at(-1).text)[1]
  assert.equal((await post('/api/auth/confirm-email', { token: link })).status, 400, 'o link antigo deixa de valer quando sai outro')
  assert.equal((await post('/api/auth/confirm-email', { token: novoLink })).status, 200)
  assert.equal((await post('/api/auth/login', { email: 'eva@exemplo.com', password: 'senha-forte-123' })).status, 200)
  await comConfirmacao.close()
  rmSync(d, { recursive: true, force: true })
  // Resend: manda para a API com a chave
  const chamadas = []
  const resend = createResendMailer({ apiKey: 'chave-teste', from: 'NeWave <ola@exemplo.com>', fetchImpl: async (u, o) => { chamadas.push([u, o]); return { ok: true } } })
  await resend.send({ to: 'eva@exemplo.com', subject: 'Oi', text: 'Teste' })
  assert.equal(chamadas[0][0], 'https://api.resend.com/emails')
  assert.equal(chamadas[0][1].headers.Authorization, 'Bearer chave-teste')
  assert.deepEqual(JSON.parse(chamadas[0][1].body), { from: 'NeWave <ola@exemplo.com>', to: 'eva@exemplo.com', subject: 'Oi', text: 'Teste' })
})
