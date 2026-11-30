import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'

let app
let base
let dir
let ana // cookie de sessão da Ana
let bia // cookie de sessão da Bia

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'newave-swim-'))
  app = createApp({ dbPath: join(dir, 'test.db'), mailer: { send: async () => {} } })
  await new Promise((resolve) => app.server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${app.server.address().port}`
  ana = await signUpAndLogin('Ana Souza', 'ana@example.com')
  bia = await signUpAndLogin('Bia Rocha', 'bia@example.com')
})

after(async () => {
  await app.close()
  rmSync(dir, { recursive: true, force: true })
})

async function api(path, { method = 'GET', body, cookie } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (cookie) headers.Cookie = cookie
  const response = await fetch(base + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  return {
    status: response.status,
    body: text ? JSON.parse(text) : null,
    setCookie: response.headers.getSetCookie()[0],
  }
}

async function signUpAndLogin(name, email) {
  const password = 'senha-forte-123'
  await api('/api/auth/register', { method: 'POST', body: { name, email, password, adult: true } })
  const login = await api('/api/auth/login', { method: 'POST', body: { email, password } })
  return login.setCookie.split(';')[0]
}

const today = () => new Date().toISOString().slice(0, 10)
const addTest = (cookie, body) => api('/api/tests', { method: 'POST', body, cookie })
const addTraining = (cookie, body) => api('/api/trainings', { method: 'POST', body, cookie })

// ---------- Acesso ----------

test('sem login, nenhuma rota de dados funciona', async () => {
  const calls = [
    ['GET', '/api/tests'],
    ['POST', '/api/tests', { distance: 400, timeHundredths: 33245, date: '2025-10-01' }],
    ['DELETE', '/api/tests/1'],
    ['GET', '/api/trainings'],
    ['POST', '/api/trainings', { date: '2025-10-01', warmUp: '200 crawl' }],
    ['GET', '/api/trainings/upcoming'],
    ['GET', '/api/trainings/periodization'],
    ['POST', '/api/trainings/1/complete'],
  ]
  for (const [method, path, body] of calls) {
    const res = await api(path, { method, body })
    assert.equal(res.status, 401, `${method} ${path}`)
  }
})

// ---------- Testes de tempo ----------

test('registra um teste e devolve os dados', async () => {
  const res = await addTest(ana, { distance: 400, timeHundredths: 33245, date: '2025-10-01' })
  assert.equal(res.status, 201)
  assert.deepEqual(
    { ...res.body.test, id: undefined },
    { id: undefined, distance: 400, timeHundredths: 33245, date: '2025-10-01', origin: 'teste', stroke: 'crawl', poolLength: null },
  )
  assert.ok(res.body.test.id > 0)
})

test('teste com estilo e piscina (DEC-L04); estilo ou piscina inválidos não', async () => {
  const res = await addTest(ana, { distance: 100, timeHundredths: 8120, date: '2025-10-02', stroke: 'costas', poolLength: 50 })
  assert.equal(res.status, 201)
  assert.equal(res.body.test.stroke, 'costas')
  assert.equal(res.body.test.poolLength, 50)
  assert.equal((await addTest(ana, { distance: 100, timeHundredths: 8120, date: '2025-10-02', stroke: 'nado' })).status, 400)
  assert.equal((await addTest(ana, { distance: 100, timeHundredths: 8120, date: '2025-10-02', poolLength: 33 })).status, 400)
  await api(`/api/tests/${res.body.test.id}`, { method: 'DELETE', cookie: ana })
})

test('lista os testes em ordem de data, do mais antigo ao mais novo', async () => {
  await addTest(ana, { distance: 400, timeHundredths: 32810, date: '2025-11-15' })
  await addTest(ana, { distance: 400, timeHundredths: 33900, date: '2025-09-01' })
  await addTest(ana, { distance: 100, timeHundredths: 7512, date: '2025-10-10' })

  const res = await api('/api/tests', { cookie: ana })
  assert.equal(res.status, 200)
  const dates = res.body.tests.map((t) => t.date)
  assert.deepEqual(dates, [...dates].sort())
  assert.equal(res.body.tests.length, 4)
})

test('aceita a data de hoje', async () => {
  const res = await addTest(ana, { distance: 50, timeHundredths: 3105, date: today() })
  assert.equal(res.status, 201)
})

test('valida distância, tempo e data do teste', async () => {
  const ok = { distance: 400, timeHundredths: 33245, date: '2025-10-01' }
  const invalid = [
    { ...ok, distance: 75 },
    { ...ok, distance: '400' },
    { ...ok, timeHundredths: 0 },
    { ...ok, timeHundredths: -100 },
    { ...ok, timeHundredths: 332.45 },
    { ...ok, timeHundredths: '33245' },
    { ...ok, timeHundredths: 2 * 60 * 60 * 100 + 1 },
    { ...ok, date: '2025-02-30' },
    { ...ok, date: '01/10/2025' },
    { ...ok, date: '2999-01-01' },
    { ...ok, date: '1800-01-01' },
    { distance: 400 },
  ]
  for (const body of invalid) {
    const res = await addTest(ana, body)
    assert.equal(res.status, 400, JSON.stringify(body))
    assert.ok(res.body.error)
  }
})

test('cada usuário só vê os próprios testes', async () => {
  await addTest(bia, { distance: 200, timeHundredths: 15020, date: '2025-10-05' })

  const biaTests = (await api('/api/tests', { cookie: bia })).body.tests
  assert.equal(biaTests.length, 1)
  assert.equal(biaTests[0].distance, 200)

  const anaTests = (await api('/api/tests', { cookie: ana })).body.tests
  assert.ok(anaTests.every((t) => t.distance !== 200))
})

test('só aceita testes de 50, 100, 200 e 400 m (DEC-L32)', async () => {
  for (const distance of [25, 800, 1500]) {
    const r = await addTest(ana, { distance, timeHundredths: 70000, date: '2025-10-02' })
    assert.equal(r.status, 400, String(distance))
  }
})

test('apaga o próprio teste', async () => {
  const created = await addTest(ana, { distance: 100, timeHundredths: 7000, date: '2025-10-02' })
  const id = created.body.test.id

  const del = await api(`/api/tests/${id}`, { method: 'DELETE', cookie: ana })
  assert.equal(del.status, 204)

  const tests = (await api('/api/tests', { cookie: ana })).body.tests
  assert.ok(!tests.some((t) => t.id === id))

  const again = await api(`/api/tests/${id}`, { method: 'DELETE', cookie: ana })
  assert.equal(again.status, 404)
})

test('não deixa apagar o teste de outra pessoa', async () => {
  const anaTest = (await api('/api/tests', { cookie: ana })).body.tests[0]

  const del = await api(`/api/tests/${anaTest.id}`, { method: 'DELETE', cookie: bia })
  assert.equal(del.status, 404)

  const still = (await api('/api/tests', { cookie: ana })).body.tests
  assert.ok(still.some((t) => t.id === anaTest.id))
})

test('id inválido na rota de apagar dá 404', async () => {
  for (const id of ['abc', '0', '-1', '1.5']) {
    const res = await api(`/api/tests/${id}`, { method: 'DELETE', cookie: ana })
    assert.equal(res.status, 404, id)
  }
})

// ---------- Treinos realizados ----------

const sampleTraining = {
  date: '2025-10-20',
  title: 'Treino 1',
  warmUp: '200 crawl',
  speed: '(2x) 4 x 25\n1ª série com pp',
  mainSeries: '5 x 400 crawl A3 com pp + palmar',
  release: '200 costas',
  notes: 'Senti cansaço na última série',
}

test('registra um treino realizado', async () => {
  const res = await addTraining(ana, sampleTraining)
  assert.equal(res.status, 201)
  assert.equal(res.body.training.mainSeries, sampleTraining.mainSeries)
  assert.equal(res.body.training.speed, sampleTraining.speed) // mantém as quebras de linha
})

test('valida o treino', async () => {
  const invalid = [
    { title: 'Sem data', warmUp: '200 crawl' },
    { date: '2025-10-20', title: 'Sem nenhuma parte' },
    { date: '2025-10-20', warmUp: '   ' },
    { date: '2025-10-20', warmUp: 'x'.repeat(2001) },
    { date: '2025-10-20', warmUp: '200 crawl', title: 't'.repeat(101) },
    { date: '2999-01-01', warmUp: '200 crawl' },
  ]
  for (const body of invalid) {
    const res = await addTraining(ana, body)
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80))
  }
})

test('lista os últimos treinos, do mais recente para o mais antigo', async () => {
  await addTraining(ana, { ...sampleTraining, date: '2025-10-25', title: 'Treino 2' })
  await addTraining(ana, { ...sampleTraining, date: '2025-10-01', title: 'Treino 0' })

  const res = await api('/api/trainings', { cookie: ana })
  assert.equal(res.status, 200)
  assert.deepEqual(
    res.body.trainings.map((t) => t.title),
    ['Treino 2', 'Treino 1', 'Treino 0'],
  )
  // Vem o treino completo, pronto para abrir na janela
  const first = res.body.trainings[0]
  for (const key of ['warmUp', 'speed', 'mainSeries', 'release', 'notes']) {
    assert.equal(typeof first[key], 'string', key)
  }
})

test('o limite de treinos funciona e tem teto', async () => {
  const two = await api('/api/trainings?limit=2', { cookie: ana })
  assert.equal(two.body.trainings.length, 2)

  for (const limit of ['abc', '-5', '0', '999']) {
    const res = await api(`/api/trainings?limit=${limit}`, { cookie: ana })
    assert.equal(res.status, 200, limit)
    assert.ok(res.body.trainings.length >= 1 && res.body.trainings.length <= 50, limit)
  }
})

test('cada usuário só vê os próprios treinos', async () => {
  const res = await api('/api/trainings', { cookie: bia })
  assert.deepEqual(res.body.trainings, [])
})

// ---------- Agenda de treinos (carrossel da Home) ----------

// Data a N dias de hoje (negativo = passado), no formato AAAA-MM-DD
const daysFromToday = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
// Treino agendado: só o gerador cria (DEC-L31 item 4); aqui, direto no banco
async function plan(cookie, date, title) {
  const { DatabaseSync } = await import('node:sqlite')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const db = new DatabaseSync(join(dir, 'test.db'))
  const id = db.prepare(`
    INSERT INTO trainings (user_id, date, title, warm_up, speed, main_series, release, notes, created_at, completed_at)
    VALUES (?, ?, ?, '', '', '5 x 400 crawl', '', '', ?, NULL)
  `).run(user.id, date, title, new Date().toISOString()).lastInsertRowid
  db.close()
  return { body: { training: { id: Number(id) } } }
}

test('não agenda mais treino à mão: "planned" não existe, só registra treino já feito', async () => {
  // (agendado é só pelo gerador)
  const futuro = await addTraining(bia, { date: daysFromToday(3), mainSeries: '5 x 400 crawl', planned: true })
  assert.equal(futuro.status, 400)
  const feito = await addTraining(bia, { date: today(), warmUp: '200 crawl', planned: true })
  assert.equal(feito.status, 201)
  assert.equal(feito.body.training.completed, true)
})

test('próximos treinos: só os não concluídos, de hoje em diante, do mais próximo', async () => {
  const carla = await signUpAndLogin('Carla Lima', 'carla@example.com')
  await plan(carla, daysFromToday(5), 'Daqui a 5 dias')
  await plan(carla, daysFromToday(-2), 'Passou sem fazer')
  await plan(carla, today(), 'Hoje')
  await plan(carla, daysFromToday(1), 'Amanhã')
  await addTraining(carla, { date: today(), title: 'Já feito hoje', warmUp: '200 crawl' })

  const res = await api(`/api/trainings/upcoming?today=${today()}`, { cookie: carla })
  assert.equal(res.status, 200)
  assert.deepEqual(
    res.body.trainings.map((t) => t.title),
    ['Hoje', 'Amanhã', 'Daqui a 5 dias'],
  )

  // O histórico fica com o que foi feito e o que passou da data
  const history = await api(`/api/trainings?today=${today()}`, { cookie: carla })
  assert.deepEqual(
    history.body.trainings.map((t) => [t.title, t.completed]),
    [['Já feito hoje', true], ['Passou sem fazer', false]],
  )
})

test('concluir um treino tira ele dos próximos e coloca no histórico', async () => {
  const dani = await signUpAndLogin('Dani Alves', 'dani@example.com')
  const { body } = await plan(dani, today(), 'Treino de hoje')
  const id = body.training.id

  const done = await api(`/api/trainings/${id}/complete`, { method: 'POST', cookie: dani })
  assert.equal(done.status, 200)
  assert.equal(done.body.training.completed, true)

  const upcoming = await api(`/api/trainings/upcoming?today=${today()}`, { cookie: dani })
  assert.deepEqual(upcoming.body.trainings, [])
  const history = await api(`/api/trainings?today=${today()}`, { cookie: dani })
  assert.deepEqual(history.body.trainings.map((t) => t.id), [id])

  // Concluir de novo não muda nada
  const again = await api(`/api/trainings/${id}/complete`, { method: 'POST', cookie: dani })
  assert.equal(again.status, 409)
})

test('ao concluir, o atleta diz a dificuldade (1 a 10) e, a partir de 8, o motivo', async () => {
  const caio = await signUpAndLogin('Caio Lima', 'caio@example.com')
  const concluir = async (body) => {
    const { body: criado } = await plan(caio, today(), 'Treino')
    return api(`/api/trainings/${criado.training.id}/complete`, { method: 'POST', cookie: caio, body })
  }
  const leve = await concluir({ difficulty: 5 })
  assert.equal(leve.status, 200)
  assert.deepEqual([leve.body.training.difficulty, leve.body.training.difficultyReason], [5, null])
  // Até 7 o motivo não fica guardado
  const sete = await concluir({ difficulty: 7, reason: 'forca' })
  assert.equal(sete.body.training.difficultyReason, null)
  // A partir de 8: respiração ou força
  const oito = await concluir({ difficulty: 8, reason: 'forca' })
  assert.equal(oito.body.training.difficultyReason, 'forca')
  assert.equal((await concluir({ difficulty: 8 })).status, 400)
  const ar = await concluir({ difficulty: 9, reason: 'respiracao' })
  assert.deepEqual([ar.body.training.difficulty, ar.body.training.difficultyReason], [9, 'respiracao'])
  assert.equal((await concluir({ difficulty: 10 })).status, 400)
  assert.equal((await concluir({ difficulty: 10, reason: 'cansaco' })).status, 400)
  // Fora de 1 a 10
  for (const difficulty of [0, 11, 5.5, '7']) assert.equal((await concluir({ difficulty })).status, 400)
  // Sem responder também conclui
  const semResposta = await concluir({})
  assert.equal(semResposta.status, 200)
  assert.equal(semResposta.body.training.difficulty, null)
})

test('o limite do motivo é o mesmo das regras do gerador', async () => {
  const { FEEDBACK } = await import('./swimming.js')
  const { loadRules } = await import('./series/regras.js')
  const regras = loadRules().feedback
  assert.equal(FEEDBACK.motivoAPartirDe, regras.perguntarMotivoAPartirDe.padrao)
  assert.deepEqual(FEEDBACK.motivos, regras.motivos)
})

test('não deixa concluir o treino de outra pessoa', async () => {
  const { body } = await plan(bia, daysFromToday(2), 'Da Bia')
  const res = await api(`/api/trainings/${body.training.id}/complete`, { method: 'POST', cookie: ana })
  assert.equal(res.status, 404)
  const missing = await api('/api/trainings/abc/complete', { method: 'POST', cookie: ana })
  assert.equal(missing.status, 404)
})
