import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'
import { trainingStats } from './account.js'

let app
let base
let dir
const enviados = [] // emails "enviados" (mailer de teste)

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'newave-conta-'))
  app = createApp({
    dbPath: join(dir, 'test.db'),
    supportEmail: 'suporte@example.com',
    mailer: { send: async (m) => { enviados.push(m) } },
  })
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
  const response = await fetch(base + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null, setCookie: response.headers.getSetCookie()[0] }
}

let contador = 0
async function novoUsuario(password = 'senha-forte-123') {
  contador++
  const email = `conta${contador}@example.com`
  await api('/api/auth/register', { method: 'POST', body: { name: `Atleta ${contador}`, email, password, adult: true } })
  const login = await api('/api/auth/login', { method: 'POST', body: { email, password } })
  return { email, password, cookie: login.setCookie.split(';')[0] }
}

test('treinos realizados e sequência sem falhar (de verdade, pelos treinos)', () => {
  const t = (id, date, feito, falta = false) => ({ id, date, completed_at: feito ? date : null, missed_at: falta ? date : null })
  const hoje = '2026-11-23'
  // Sequência: do mais recente para trás, até a primeira falta ou o primeiro sem resposta
  assert.deepEqual(trainingStats([
    t(1, '2026-11-10', true), t(2, '2026-11-12', false, true), t(3, '2026-11-14', true),
    t(4, '2026-11-17', true), t(5, '2026-11-19', true), t(6, '2026-11-23', false), t(7, '2026-11-25', false),
  ], hoje), { realizados: 4, sequencia: 3 })
  // Passou da data sem resposta: quebra a sequência
  assert.deepEqual(trainingStats([t(1, '2026-11-17', true), t(2, '2026-11-19', false)], hoje), { realizados: 1, sequencia: 0 })
  // Sem treinos
  assert.deepEqual(trainingStats([], hoje), { realizados: 0, sequencia: 0 })
})

test('conta: precisa estar logado', async () => {
  for (const [method, path] of [['GET', '/api/account'], ['PATCH', '/api/account'], ['DELETE', '/api/account'],
    ['POST', '/api/account/password'], ['POST', '/api/support']]) {
    assert.equal((await api(path, { method, body: method === 'GET' ? undefined : {} })).status, 401, `${method} ${path}`)
  }
})

test('conta: os números do Perfil vêm dos treinos do atleta', async () => {
  const { cookie } = await novoUsuario()
  const ids = []
  for (const date of ['2026-11-16', '2026-11-18', '2026-11-20']) {
    ids.push((await api('/api/trainings', { method: 'POST', cookie, body: { date, warmUp: '200 crawl' } })).body.training.id)
  }
  for (const id of ids) await api(`/api/trainings/${id}/complete`, { method: 'POST', cookie, body: {} })
  const { body } = await api('/api/account?today=2026-11-23', { cookie })
  assert.deepEqual(body.stats, { realizados: 3, sequencia: 3 })
  assert.equal(body.support.emailConfigured, true)
})

test('conta: editar o nome (com validação); o telefone e a data de nascimento saíram (DEC-L37)', async () => {
  const { cookie } = await novoUsuario()
  const ok = await api('/api/account?today=2026-11-23', { method: 'PATCH', cookie, body: { name: ' Maria Silva ', birthDate: '1990-05-20', phone: '(11) 98765-4321' } })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.account.name, 'Maria Silva')
  assert.equal('phone' in ok.body.account, false)
  assert.equal('birthDate' in ok.body.account, false)
  // O nome novo vale no resto do app
  assert.equal((await api('/api/auth/me', { cookie })).body.user.name, 'Maria Silva')
  assert.equal((await api('/api/account?today=2026-11-23', { method: 'PATCH', cookie, body: { name: 'A' } })).status, 400)
})

test('conta: trocar a senha pede a atual; as outras sessões caem', async () => {
  const conta = await novoUsuario()
  const outra = (await api('/api/auth/login', { method: 'POST', body: { email: conta.email, password: conta.password } })).setCookie.split(';')[0]
  const errada = await api('/api/account/password', { method: 'POST', cookie: conta.cookie, body: { currentPassword: 'errada-123', newPassword: 'nova-senha-123' } })
  assert.equal(errada.status, 400)
  const curta = await api('/api/account/password', { method: 'POST', cookie: conta.cookie, body: { currentPassword: conta.password, newPassword: '123' } })
  assert.equal(curta.status, 400)
  const ok = await api('/api/account/password', { method: 'POST', cookie: conta.cookie, body: { currentPassword: conta.password, newPassword: 'nova-senha-123' } })
  assert.equal(ok.status, 200)
  assert.equal((await api('/api/auth/me', { cookie: conta.cookie })).status, 200) // esta continua
  assert.equal((await api('/api/auth/me', { cookie: outra })).status, 401) // a outra caiu
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: conta.email, password: 'nova-senha-123' } })).status, 200)
})

test('suporte: a mensagem fica guardada e vai para o email do suporte', async () => {
  const { cookie, email } = await novoUsuario()
  assert.equal((await api('/api/support', { method: 'POST', cookie, body: { message: 'oi' } })).status, 400)
  const ok = await api('/api/support', { method: 'POST', cookie, body: { message: 'Não consigo gerar os treinos.' } })
  assert.equal(ok.status, 201)
  await new Promise((r) => setTimeout(r, 20))
  const mail = enviados.find((m) => m.to === 'suporte@example.com' && m.text.includes(email))
  assert.ok(mail && mail.text.includes('Não consigo gerar os treinos.'))
})

test('excluir a conta: pede a senha e apaga tudo', async () => {
  const conta = await novoUsuario()
  const treino = (await api('/api/trainings', { method: 'POST', cookie: conta.cookie, body: { date: '2026-11-20', warmUp: '200 crawl' } })).body.training
  assert.ok(treino)
  assert.equal((await api('/api/support', { method: 'POST', cookie: conta.cookie, body: { message: 'Mensagem que deve sumir com a conta.' } })).status, 201)
  assert.equal((await api('/api/account', { method: 'DELETE', cookie: conta.cookie, body: { password: 'errada-123' } })).status, 400)
  const ok = await api('/api/account', { method: 'DELETE', cookie: conta.cookie, body: { password: conta.password } })
  assert.equal(ok.status, 204)
  assert.match(ok.setCookie, /Max-Age=0/)
  assert.equal((await api('/api/auth/me', { cookie: conta.cookie })).status, 401)
  assert.equal((await api('/api/auth/login', { method: 'POST', body: { email: conta.email, password: conta.password } })).status, 401)
  // As mensagens de suporte saem junto (DEC-L36); o banco não tem mais o telefone
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM support_messages WHERE message = 'Mensagem que deve sumir com a conta.'").get().n, 0)
  assert.ok(!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'phone'))
  db.close()
  // O email fica livre para um cadastro novo
  assert.equal((await api('/api/auth/register', { method: 'POST', body: { name: 'De Novo', email: conta.email, password: 'senha-forte-123', adult: true } })).status, 201)
})

test('tutorial: abre na 1ª vez; depois de visto (ou pulado), a conta lembra', async () => {
  const { cookie } = await novoUsuario()
  assert.equal((await api('/api/auth/me', { cookie })).body.user.tutorialSeen, false)
  assert.equal((await api('/api/account/tutorial', { method: 'POST' })).status, 401)
  assert.equal((await api('/api/account/tutorial', { method: 'POST', cookie })).status, 200)
  assert.equal((await api('/api/auth/me', { cookie })).body.user.tutorialSeen, true)
})

test('conta do administrador pronta: criada ao iniciar com ADMIN_PASSWORD, tutorial já visto; não recria', async () => {
  const d = mkdtempSync(join(tmpdir(), 'newave-adminpronto-'))
  const abrir = async (adminPassword) => {
    const app = createApp({ dbPath: join(d, 'test.db'), mailer: { send: async () => {} }, adminEmails: [' Chefe@Exemplo.com', 'outro@exemplo.com'], adminPassword, adminName: 'Treinador' })
    const criou = await app.adminPronto
    await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
    const url = `http://127.0.0.1:${app.server.address().port}`
    const entrar = (password) => fetch(url + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'chefe@exemplo.com', password }) })
    return { app, url, criou, entrar }
  }
  const curta = await abrir('curta')
  assert.equal(curta.criou, false)
  await curta.app.close()
  const a = await abrir('senha-do-admin-123')
  assert.equal(a.criou, true)
  const login = await a.entrar('senha-do-admin-123')
  assert.equal(login.status, 200)
  const cookie = login.headers.get('set-cookie').split(';')[0]
  const eu = (await (await fetch(a.url + '/api/auth/me', { headers: { Cookie: cookie } })).json()).user
  assert.equal(eu.isAdmin, true)
  assert.equal(eu.tutorialSeen, true)
  assert.equal(eu.name, 'Treinador')
  await a.app.close()
  // Já existe: não recria nem troca a senha
  const b = await abrir('outra-senha-456')
  assert.equal(b.criou, false)
  assert.equal((await b.entrar('senha-do-admin-123')).status, 200)
  await b.app.close()
  rmSync(d, { recursive: true, force: true })
})

test('administrador (DEC-L45): só pelo email na configuração; vê contagens e suporte, sem dados de saúde; exclui a pedido', async () => {
  const d = mkdtempSync(join(tmpdir(), 'newave-admin-'))
  const comAdmin = createApp({ dbPath: join(d, 'test.db'), mailer: { send: async () => {} }, adminEmails: ['chefe@exemplo.com'] })
  await new Promise((resolve) => comAdmin.server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${comAdmin.server.address().port}`
  const chamar = async (path, { method = 'GET', body, cookie } = {}) => {
    const r = await fetch(url + path, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) }, body: body ? JSON.stringify(body) : undefined })
    const text = await r.text()
    return { status: r.status, body: text ? JSON.parse(text) : null, cookie: r.headers.getSetCookie()[0]?.split(';')[0] }
  }
  const entrar = async (name, email) => {
    await chamar('/api/auth/register', { method: 'POST', body: { name, email, password: 'senha-forte-123', adult: true } })
    return chamar('/api/auth/login', { method: 'POST', body: { email, password: 'senha-forte-123' } })
  }
  const chefe = await entrar('Chefe', 'chefe@exemplo.com')
  const atleta = await entrar('Atleta Um', 'um@exemplo.com')
  assert.equal(chefe.body.user.isAdmin, true)
  assert.equal(atleta.body.user.isAdmin, false)
  await chamar('/api/support', { method: 'POST', cookie: atleta.cookie, body: { message: 'Quero excluir a minha conta.' } })
  // O atleta não entra no painel
  assert.equal((await chamar('/api/admin/resumo', { cookie: atleta.cookie })).status, 403)
  const resumo = (await chamar('/api/admin/resumo', { cookie: chefe.cookie })).body
  assert.equal(resumo.atletas, 2)
  assert.equal(resumo.mensagens, 1)
  const { atletas } = (await chamar('/api/admin/atletas?busca=um', { cookie: chefe.cookie })).body
  assert.deepEqual(Object.keys(atletas[0]).sort(), ['createdAt', 'email', 'feitos', 'id', 'name', 'treinos'])
  assert.equal((await chamar('/api/admin/suporte', { cookie: chefe.cookie })).body.mensagens[0].message, 'Quero excluir a minha conta.')
  // Excluir a pedido: precisa escrever o email da conta
  assert.equal((await chamar(`/api/admin/atletas/${atletas[0].id}`, { method: 'DELETE', cookie: chefe.cookie, body: { confirmEmail: 'outro@exemplo.com' } })).status, 400)
  assert.equal((await chamar(`/api/admin/atletas/${atletas[0].id}`, { method: 'DELETE', cookie: chefe.cookie, body: { confirmEmail: 'um@exemplo.com' } })).status, 200)
  assert.equal((await chamar('/api/auth/me', { cookie: atleta.cookie })).status, 401)
  assert.equal((await chamar('/api/admin/resumo', { cookie: chefe.cookie })).body.mensagens, 0)
  await comAdmin.close()
  rmSync(d, { recursive: true, force: true })
})

test('biblioteca nova de séries (usuário, 2026-12-01): o administrador cadastra, edita, ativa; aviso de série igual', async () => {
  const d = mkdtempSync(join(tmpdir(), 'newave-series-'))
  const arquivo = join(d, 'biblioteca-nova.json')
  const app2 = createApp({ dbPath: join(d, 'test.db'), mailer: { send: async () => {} }, adminEmails: ['chefe@exemplo.com'], bibliotecaNovaPath: arquivo })
  await new Promise((resolve) => app2.server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${app2.server.address().port}`
  const chamar = async (path, { method = 'GET', body, cookie } = {}) => {
    const r = await fetch(url + path, { method, headers: { ...(body && { 'Content-Type': 'application/json' }), ...(cookie && { Cookie: cookie }) }, body: body ? JSON.stringify(body) : undefined })
    const text = await r.text()
    return { status: r.status, body: text ? JSON.parse(text) : null, cookie: r.headers.getSetCookie()[0]?.split(';')[0] }
  }
  const entrar = async (name, email) => {
    await chamar('/api/auth/register', { method: 'POST', body: { name, email, password: 'senha-forte-123', adult: true } })
    return chamar('/api/auth/login', { method: 'POST', body: { email, password: 'senha-forte-123' } })
  }
  const chefe = (await entrar('Chefe', 'chefe@exemplo.com')).cookie
  const atleta = (await entrar('Atleta', 'a@exemplo.com')).cookie
  assert.equal((await chamar('/api/admin/series', { cookie: atleta })).status, 403)
  const piramide = {
    partes: ['principal'], tipo: 'aerobica', vezes: 1, piramide: true, intervaloBlocos: 60,
    blocos: [
      { repeticoes: 8, distancia: 50, modo: 'A1', nado: 'crawl' }, { repeticoes: 4, distancia: 100, modo: 'A2', nado: 'crawl' },
      { repeticoes: 2, distancia: 200, modo: 'A2', nado: 'crawl', descanso: 30 }, { repeticoes: 4, distancia: 100, modo: 'A2', nado: 'crawl' },
      { repeticoes: 8, distancia: 50, modo: 'A1', nado: 'crawl' },
    ],
    variacoes: [{ equipamentos: [['pe_de_pato'], [], [], [], ['pe_de_pato']] }, { equipamentos: [['palmar', 'pe_de_pato'], [], [], [], []] }],
  }
  // Pirâmide com degraus de metragens diferentes: não entra
  const quebrada = { ...piramide, blocos: piramide.blocos.map((b, i) => (i === 0 ? { ...b, repeticoes: 6 } : b)) }
  assert.match((await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: quebrada })).body.error, /mesma metragem/)
  const criada = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: piramide })
  assert.equal(criada.status, 201)
  assert.equal(criada.body.serie.metros, 2000)
  assert.deepEqual(criada.body.serie.fases, [])
  assert.match(criada.body.serie.texto, /8 x 50 m · A1 · crawl · c\/PÉ/)
  assert.match(criada.body.serie.texto, /D30"/)
  assert.match(criada.body.serie.texto, /8 x 50 m · A1 · crawl · c\/PÉ\n {2}c\/1' de intervalo\n4 x 100 m/)
  // Enquanto escreve: avisa que é igual (mesmo com as variações em outra ordem)
  const igual = { ...piramide, partes: ['solto', 'soltura'], variacoes: [...piramide.variacoes].reverse() }
  const conf = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: igual })).body
  assert.equal(conf.iguais[0].id, criada.body.serie.id)
  assert.equal((await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: igual })).body.code, 'SERIE_IGUAL')
  // Diferente (outra metragem): entra; com dois rótulos
  const outra = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: { ...igual, blocos: [{ repeticoes: 4, distancia: 50, modo: '', nado: 'livre' }], piramide: false, variacoes: [] } })
  assert.equal(outra.status, 201)
  assert.deepEqual(outra.body.serie.partes, ['solto', 'soltura'])
  // Editar não conflita consigo mesma; desativar e apagar
  assert.equal((await chamar(`/api/admin/series/${criada.body.serie.id}`, { method: 'PUT', cookie: chefe, body: { ...piramide, observacao: 'nota' } })).status, 200)
  assert.equal((await chamar(`/api/admin/series/${outra.body.serie.id}`, { method: 'PATCH', cookie: chefe, body: { ativa: false } })).body.serie.ativa, false)
  assert.equal((await chamar(`/api/admin/series/${outra.body.serie.id}`, { method: 'DELETE', cookie: chefe })).status, 200)
  assert.equal((await chamar('/api/admin/series', { cookie: chefe })).body.series.length, 1)
  // Equipamento diferente em cada série (usuário, 2026-12-01): (3x) 1×200 · 2×100 · 4×50, o material girando
  const girando = {
    partes: ['principal'], fases: ['acumulacao', 'transicao', 'inventada'], tipo: 'muscular', vezes: 3,
    blocos: [{ repeticoes: 1, distancia: 200, modo: 'A1', nado: 'crawl' }, { repeticoes: 2, distancia: 100, modo: 'A1', nado: 'crawl' }, { repeticoes: 4, distancia: 50, modo: 'A1', nado: 'crawl' }],
    variacoes: [{ porSerie: [[['pe_de_pato'], ['palmar'], []], [[], ['pe_de_pato'], ['palmar']], [['palmar'], [], ['pe_de_pato']]] }],
  }
  const g = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: girando })
  assert.equal(g.status, 201, JSON.stringify(g.body))
  assert.deepEqual(g.body.serie.fases, ['acumulacao', 'transicao'])
  assert.match(g.body.serie.texto, /1ª série: 200 c\/PÉ · 100 c\/PALM · 50 nadando\n2ª série: 200 nadando · 100 c\/PÉ · 50 c\/PALM\n3ª série: 200 c\/PALM · 100 nadando · 50 c\/PÉ/)
  // Igual = mesma série (repetições, metragem, modo e nado), com qualquer material (usuário, 2026-12-01)
  const outraOrdem = { ...girando, variacoes: [{ porSerie: [girando.variacoes[0].porSerie[1], girando.variacoes[0].porSerie[0], girando.variacoes[0].porSerie[2]] }] }
  assert.deepEqual((await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: outraOrdem })).body.iguais.map((x) => x.nivel), [2])
  // Outro modo não é igual (10 x 200 sem modo ≠ 10 x 200 A2)
  const outroModo = { ...girando, blocos: girando.blocos.map((b) => ({ ...b, modo: 'A2' })) }
  assert.deepEqual((await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: outroModo })).body.iguais.map((x) => x.nivel), [1])
  // Só a idêntica (tudo igual) impede salvar; as outras só avisam
  // Igual, só muda o equipamento: junta a variação na série que já existe
  const juntada = await chamar(`/api/admin/series/${g.body.serie.id}/variacoes`, { method: 'POST', cookie: chefe, body: outraOrdem })
  assert.equal(juntada.status, 200, JSON.stringify(juntada.body))
  assert.equal(juntada.body.serie.variacoes.length, 2)
  assert.equal((await chamar(`/api/admin/series/${g.body.serie.id}/variacoes`, { method: 'POST', cookie: chefe, body: outraOrdem })).body.serie.variacoes.length, 2)
  assert.equal((await chamar(`/api/admin/series/${g.body.serie.id}/variacoes`, { method: 'POST', cookie: chefe, body: outroModo })).body.code, 'SERIE_DIFERENTE')
  await chamar(`/api/admin/series/${g.body.serie.id}`, { method: 'PUT', cookie: chefe, body: girando })
  const parecida = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: outraOrdem })
  assert.equal(parecida.status, 201)
  await chamar(`/api/admin/series/${parecida.body.serie.id}`, { method: 'DELETE', cookie: chefe })
  assert.equal((await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: girando })).body.iguais.length, 1)
  // 2 x 800: o 1º c/PÉ e o 2º c/PÉ + PALM, sem pirâmide; intervalo diferente em cada troca de bloco
  const oitocentos = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1,
    blocos: [{ repeticoes: 2, distancia: 800, modo: 'A1', nado: 'crawl' }],
    variacoes: [{ equipamentos: [['pe_de_pato']] }, { equipamentos: [[]], porRepeticao: { 0: [['pe_de_pato'], ['palmar', 'pe_de_pato']] } }],
  } })
  assert.equal(oitocentos.status, 201, JSON.stringify(oitocentos.body))
  const conf800 = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: { ...oitocentos.body.serie, variacoes: [oitocentos.body.serie.variacoes[1]] } })).body
  assert.match(conf800.texto, /2 x 800 m · A1 · crawl · 1º c\/PÉ, 2º c\/PALM \+ PÉ|2 x 800 m · A1 · crawl · 1º c\/PÉ, 2º c\/PÉ \+ PALM/)
  const intervalos = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1, piramide: true,
    blocos: [{ repeticoes: 1, distancia: 400, modo: 'A1', nado: 'crawl', intervaloDepois: null }, { repeticoes: 2, distancia: 200, modo: 'A1', nado: 'crawl', intervaloDepois: 60 }, { repeticoes: 4, distancia: 100, modo: 'A1', nado: 'crawl' }],
  } })).body
  assert.equal(intervalos.erros.length, 0)
  assert.match(intervalos.texto, /1 x 400 m · A1 · crawl\n2 x 200 m · A1 · crawl\n {2}c\/1' de intervalo\n4 x 100 m/)
  // Para provas de: guarda só as válidas; nenhuma = qualquer
  const deVelocidade = (await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'velocidade', vezes: 1, provas: ['50', '100', 'x'], niveis: ['elite', 'avancado1', 'nada'], blocos: [{ repeticoes: 8, distancia: 35, modo: 'forte', nado: 'crawl' }],
  } })).body
  assert.deepEqual(deVelocidade.serie?.provas, ['50', '100'])
  assert.deepEqual(deVelocidade.serie.niveis, ['avancado1', 'elite'])
  assert.equal(deVelocidade.serie.travada, false)
  const trintaECinco = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1, blocos: [{ repeticoes: 8, distancia: 35, modo: 'A1', nado: 'crawl' }],
  } })).body
  assert.match(trintaECinco.erros.join(' '), /múltiplos de 25/)
  // 12,5 m (meia piscina) na metragem livre; 12,3 não
  const meia = (d) => chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['velocidade'], tipo: 'velocidade', vezes: 1, blocos: [{ repeticoes: 8, distancia: d, modo: 'forte', nado: 'crawl' }],
  } }).then((r) => r.body)
  const dozeEMeio = await meia(12.5)
  assert.equal(dozeEMeio.erros.length, 0, JSON.stringify(dozeEMeio.erros))
  assert.match(dozeEMeio.texto, /8 x 12,5 m/)
  assert.equal((await meia(37.5)).erros.length, 0)
  assert.match((await meia(12.3)).erros.join(' '), /12,5/)
  await chamar(`/api/admin/series/${deVelocidade.serie.id}`, { method: 'DELETE', cookie: chefe })
  // Estímulo por tempo: 3 x 5' (minutos no lugar dos metros)
  const porTempo = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1, blocos: [{ repeticoes: 3, tempo: 300, modo: 'A1', nado: 'crawl', descanso: 30 }, { repeticoes: 4, distancia: 50, modo: '', nado: 'crawl' }],
  } })).body
  assert.equal(porTempo.erros.length, 0, JSON.stringify(porTempo.erros))
  assert.match(porTempo.texto, /3 x 5' · A1 · crawl · D30"\n4 x 50 m/)
  assert.equal(porTempo.metros, 200)
  assert.equal(porTempo.minutos, 15)
  // Alternando a cada repetição: 1 de 5 AC e 1 de NEG; 1 de borboleta e 1 de crawl 5 AC
  const alterna = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 3, blocos: [
      { repeticoes: 6, distancia: 50, nado: 'crawl', alterna: [{ modo: '5 AC', nado: 'crawl' }, { modo: 'NEG', nado: 'crawl' }] },
      { repeticoes: 6, distancia: 50, nado: 'crawl', alterna: [{ modo: '', nado: 'borboleta' }, { modo: '5 AC', nado: 'crawl' }] },
      { repeticoes: 4, distancia: 50, nado: 'crawl', alterna: [{ modo: 'A1', nado: 'crawl', troca: { aCada: 25, nados: ['borboleta', 'crawl'] } }, { modo: 'NEG', nado: 'crawl' }] },
    ],
  } })).body
  assert.equal(alterna.erros.length, 0, JSON.stringify(alterna.erros))
  assert.match(alterna.texto, /\(3x\)\n6 x 50 m · alternando 5 AC \/ NEG · crawl\n6 x 50 m · alternando borboleta \/ 5 AC crawl\n4 x 50 m · alternando A1 ida borboleta, volta crawl \/ NEG crawl/)
  // Nado diferente em cada série, equipamento por série, troca com medley, tipo aquecimento e intervalo do a/c
  const estilos = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['aquecimento'], tipo: 'aquecimento', vezes: 2, intervaloSeriesACada: true,
    blocos: [{ repeticoes: 1, distancia: 200, nado: 'crawl', troca: { aCada: 25, nados: ['crawl', 'medley'] } }, { repeticoes: 2, distancia: 100, nado: 'crawl' }, { repeticoes: 1, distancia: 200, nado: 'crawl' }, { repeticoes: 4, distancia: 50, nado: 'crawl' }],
    nadosPorSerie: [['crawl', 'medley', 'crawl', 'medley'], ['crawl', 'borboleta', 'crawl', 'costas']],
    variacoes: [{ porSerie: [[[], [], [], []], [['pe_de_pato'], ['pe_de_pato'], ['pe_de_pato'], ['pe_de_pato']]] }],
  } })).body
  assert.equal(estilos.erros.length, 0, JSON.stringify(estilos.erros))
  assert.match(estilos.texto, /^\(2x\) c\/ intervalo do a\/c\n1 x 200 m · ida crawl, volta medley\n2 x 100 m\n/)
  assert.match(estilos.texto, /1ª série: 200 crawl nadando · 100 medley nadando · 200 crawl nadando · 50 medley nadando\n2ª série: 200 crawl c\/PÉ · 100 borboleta c\/PÉ · 200 crawl c\/PÉ · 50 costas c\/PÉ/)
  // Troca de nado: ida borboleta e volta crawl; medley a cada 50 m; 2º estilo e pior estilo
  const troca = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1,
    blocos: [
      { repeticoes: 4, distancia: 50, modo: 'A1', nado: 'crawl', troca: { aCada: 25, nados: ['borboleta', 'crawl'] } },
      { repeticoes: 2, distancia: 200, modo: '', nado: 'crawl', troca: { aCada: 50, nados: ['borboleta', 'costas', 'peito', 'crawl'] } },
      { repeticoes: 2, distancia: 100, modo: '', nado: 'segundo_estilo' }, { repeticoes: 2, distancia: 100, modo: '', nado: 'pior_estilo' },
    ],
  } })).body
  assert.equal(troca.erros.length, 0, JSON.stringify(troca.erros))
  assert.match(troca.texto, /4 x 50 m · A1 · ida borboleta, volta crawl\n2 x 200 m · borboleta\/costas\/peito\/crawl trocando a cada 50 m\n2 x 100 m · 2º estilo\n2 x 100 m · pior estilo/)
  const trocaRuim = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: {
    partes: ['principal'], tipo: 'aerobica', vezes: 1, blocos: [{ repeticoes: 4, distancia: 50, modo: '', nado: 'crawl', troca: { aCada: 50, nados: ['borboleta', 'crawl'] } }],
  } })).body
  assert.match(trocaRuim.erros.join(' '), /maior e múltipla de 50/)
  // Saúde e emagrecimento é outra biblioteca: a mesma estrutura para saúde não é "igual"
  const daSaude = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: { ...girando, objetivo: 'saude' } })
  assert.equal(daSaude.status, 201)
  assert.deepEqual(daSaude.body.serie.objetivos, ['saude'])
  assert.deepEqual(criada.body.serie.objetivos, ['treino'])
  // Para os dois: a mesma estrutura já existe para saúde, então é "igual"
  const dosDois = (await chamar('/api/admin/series/conferir', { method: 'POST', cookie: chefe, body: { ...girando, objetivos: ['saude', 'treino'] } })).body
  assert.equal(dosDois.erros.length, 0)
  assert.equal(dosDois.iguais.length, 2)
  await chamar(`/api/admin/series/${daSaude.body.serie.id}`, { method: 'DELETE', cookie: chefe })
  const ambos = await chamar('/api/admin/series', { method: 'POST', cookie: chefe, body: { ...girando, vezes: 2, variacoes: [{ equipamentos: [[], [], []] }], objetivos: ['saude', 'treino'] } })
  assert.equal(ambos.status, 201, JSON.stringify(ambos.body))
  assert.deepEqual(ambos.body.serie.objetivos, ['treino', 'saude'])
  await chamar(`/api/admin/series/${ambos.body.serie.id}`, { method: 'DELETE', cookie: chefe })
  await app2.close()
  // O arquivo do projeto acompanha o banco; outro computador (banco vazio) carrega as séries dele
  const { readFileSync } = await import('node:fs')
  const noArquivo = JSON.parse(readFileSync(arquivo, 'utf8'))
  assert.deepEqual(noArquivo.map((x) => x.id), [criada.body.serie.id, g.body.serie.id, oitocentos.body.serie.id])
  const app3 = createApp({ dbPath: join(d, 'outro.db'), mailer: { send: async () => {} }, adminEmails: ['chefe@exemplo.com'], bibliotecaNovaPath: arquivo })
  await new Promise((resolve) => app3.server.listen(0, '127.0.0.1', resolve))
  const url3 = `http://127.0.0.1:${app3.server.address().port}`
  await fetch(url3 + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Chefe', email: 'chefe@exemplo.com', password: 'senha-forte-123', adult: true }) })
  const login3 = await fetch(url3 + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'chefe@exemplo.com', password: 'senha-forte-123' }) })
  const lista3 = await (await fetch(url3 + '/api/admin/series', { headers: { Cookie: login3.headers.getSetCookie()[0].split(';')[0] } })).json()
  assert.equal(lista3.series.length, 3)
  assert.match(lista3.series.find((x) => x.id === g.body.serie.id).texto, /1ª série: 200 c\/PÉ/)
  await app3.close()
  // Série acrescentada no arquivo do projeto entra no banco que já tinha séries (as que ele já tem ficam)
  const { writeFileSync } = await import('node:fs')
  const doArquivo = JSON.parse(readFileSync(arquivo, 'utf8'))
  writeFileSync(arquivo, JSON.stringify([...doArquivo, { ...doArquivo[0], id: 900, piramide: false, vezes: 1, nadosPorSerie: null, blocos: [{ repeticoes: 1, distancia: 200, modo: '', nado: 'crawl', troca: { aCada: 25, nados: ['crawl', 'medley'] } }], variacoes: [{ equipamentos: [[]] }] }]))
  const app4 = createApp({ dbPath: join(d, 'outro.db'), mailer: { send: async () => {} }, adminEmails: ['chefe@exemplo.com'], bibliotecaNovaPath: arquivo })
  await new Promise((resolve) => app4.server.listen(0, '127.0.0.1', resolve))
  const url4 = `http://127.0.0.1:${app4.server.address().port}`
  const login4 = await fetch(url4 + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'chefe@exemplo.com', password: 'senha-forte-123' }) })
  const lista4 = await (await fetch(url4 + '/api/admin/series', { headers: { Cookie: login4.headers.getSetCookie()[0].split(';')[0] } })).json()
  assert.equal(lista4.series.length, 4)
  assert.match(lista4.series.find((x) => x.id === 900).texto, /ida crawl, volta medley/)
  await app4.close()
  rmSync(d, { recursive: true, force: true })
})
