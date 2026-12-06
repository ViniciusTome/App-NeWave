import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createApp } from './app.js'
import { computeLevel, testLevelPoints } from './athlete.js'

let app
let base
let dir

before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'newave-athlete-'))
  app = createApp({ dbPath: join(dir, 'test.db'), mailer: { send: async () => {} } })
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

// O servidor limita 10 cadastros por hora por IP, então os testes que não
// atrapalham uns aos outros usam o mesmo usuário (criado na primeira vez).
const users = {}
const userFor = async (key) => (users[key] ??= await newUser())

let counter = 0
async function newUser() {
  counter += 1
  const email = `atleta${counter}@example.com`
  const password = 'senha-forte-123'
  await api('/api/auth/register', { method: 'POST', body: { name: `Atleta ${counter}`, email, password, adult: true } })
  const login = await api('/api/auth/login', { method: 'POST', body: { email, password } })
  return login.setCookie.split(';')[0]
}

const daysFromToday = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)

const sampleProfile = {
  swimmingSince: '2a_5a',
  recentBreak: 'nao',
  continuousDistance: '1000_2000',
  strokes: ['peito', 'crawl'],
  trainingDays: [5, 1, 3],
  sessionMinutes: 60,
  poolLength: 25,
  equipment: ['palmar', 'pe_de_pato', 'pe_de_pato_peito', 'paraquedas'],
  injuries: '  Dor no ombro direito  ',
  reported400Hundredths: null,
  bestStroke: 'peito',
}

// (salva a anamnese e responde o PAR-Q, todo "não", para poder gerar treinos para competição;
// o teste do PAR-Q usa a rota direto)
const NAO_PARQ = [false, false, false, false, false, false, false]
const saveProfile = async (cookie, body = sampleProfile) => {
  const res = await api('/api/athlete-profile', { method: 'PUT', body, cookie })
  if (res.status !== 200) return res
  const parq = await api('/api/athlete-profile/parq', { method: 'POST', body: { respostas: NAO_PARQ }, cookie })
  return { ...res, body: parq.body }
}

const sampleCompetition = {
  name: 'Troféu Estadual',
  date: daysFromToday(60),
  modality: 'piscina_50',
  distance: 200,
  stroke: 'crawl',
}

// ---------- Acesso ----------

test('sem login, nenhuma rota da anamnese funciona', async () => {
  const calls = [
    ['GET', '/api/athlete-profile'],
    ['PUT', '/api/athlete-profile', sampleProfile],
    ['GET', '/api/competitions'],
    ['POST', '/api/competitions', sampleCompetition],
    ['GET', '/api/preparations/current'],
    ['POST', '/api/preparations', { goal: 'saude' }],
  ]
  for (const [method, path, body] of calls) {
    const res = await api(path, { method, body })
    assert.equal(res.status, 401, `${method} ${path}`)
  }
})

// ---------- Anamnese ----------

test('antes de responder, a anamnese vem vazia', async () => {
  const cookie = await userFor('semAnamnese')
  const res = await api('/api/athlete-profile', { cookie })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body, { profile: null, time400: null, trainingTime400: null, level: null, tempos: null, degrau: null, alivio: null, informedTimes: [], parq: null })
})

test('anamnese com os tempos de 50, 100 e 200 m (com o estilo): entram na evolução dos tempos', async () => {
  // (o mesmo atleta do teste seguinte: o cadastro tem limite por hora)
  const cookie = await userFor('anamnese')
  const tempos = [{ distance: 50, stroke: 'costas', hundredths: 4210 }, { distance: 200, stroke: 'crawl', hundredths: 19050 },
    { distance: 200, stroke: 'borboleta', hundredths: 21500 }]
  const res = await saveProfile(cookie, { ...sampleProfile, otherTimes: tempos })
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.informedTimes, tempos)
  const { tests } = (await api('/api/tests', { cookie })).body
  assert.deepEqual(tests.filter((t) => t.distance !== 400).map((t) => [t.distance, t.stroke, t.timeHundredths, t.origin, t.poolLength]),
    [[50, 'costas', 4210, 'anamnese', 25], [200, 'crawl', 19050, 'anamnese', 25], [200, 'borboleta', 21500, 'anamnese', 25]])
  // Salvar de novo com os mesmos tempos não repete; tempo novo entra
  await saveProfile(cookie, { ...sampleProfile, otherTimes: [...tempos, { distance: 100, stroke: 'peito', hundredths: 9800 }] })
  assert.equal((await api('/api/tests', { cookie })).body.tests.length, 4)
  // Inválidos
  for (const otherTimes of [[{ distance: 400, stroke: 'crawl', hundredths: 30000 }], [{ distance: 50, stroke: 'medley', hundredths: 4000 }],
    [{ distance: 400, stroke: 'costas', hundredths: 40000 }], [{ distance: 800, stroke: 'crawl', hundredths: 80000 }],
    [{ distance: 100, stroke: 'peito', hundredths: 9000 }, { distance: 100, stroke: 'peito', hundredths: 9100 }],
    [{ distance: 50, stroke: 'crawl', hundredths: 100 }], [{ distance: 50, stroke: 'nado', hundredths: 4000 }]]) {
    assert.equal((await saveProfile(cookie, { ...sampleProfile, otherTimes })).status, 400, JSON.stringify(otherTimes))
  }
  for (const t of (await api('/api/tests', { cookie })).body.tests) await api(`/api/tests/${t.id}`, { method: 'DELETE', cookie })
})

test('salva a anamnese, organiza as listas e calcula o nível', async () => {
  const cookie = await userFor('anamnese')
  const res = await saveProfile(cookie)
  assert.equal(res.status, 200)
  const { profile, level } = res.body
  assert.deepEqual(profile.strokes, ['crawl', 'peito']) // na ordem das opções
  assert.deepEqual(profile.trainingDays, [1, 3, 5])
  assert.equal(profile.injuries, 'Dor no ombro direito')
  assert.equal(profile.bestStroke, 'peito')
  // (o pé de pato de peito saiu do app: some da lista)
  assert.deepEqual(profile.equipment, ['pe_de_pato', 'palmar', 'paraquedas'])
  // (sem nenhum tempo: teto no Intermediário 3, DEC-L04)
  assert.equal(level.level, 'intermediario')
  assert.equal(level.subnivel, 'intermediario3')
  assert.equal(level.returning, false)

  // Fica guardada: na próxima vez não precisa responder de novo
  const again = await api('/api/athlete-profile', { cookie })
  assert.deepEqual(again.body.profile, profile)
})

test('quem só nada crawl não tem melhor estilo', async () => {
  const cookie = await userFor('anamnese')
  const res = await saveProfile(cookie, { ...sampleProfile, strokes: ['crawl'], bestStroke: null })
  assert.equal(res.status, 200)
  assert.equal(res.body.profile.bestStroke, null)
})

test('segundo e pior estilo: medley escolhe o segundo; com dois estilos, é o que não é o melhor', async () => {
  const cookie = await userFor('anamnese')
  const medley = { ...sampleProfile, strokes: ['crawl', 'borboleta', 'costas', 'peito'], bestStroke: 'costas' }
  const semSegundo = await saveProfile(cookie, medley)
  assert.equal(semSegundo.status, 400)
  assert.match(semSegundo.body.error, /segundo estilo/)
  assert.equal((await saveProfile(cookie, { ...medley, secondStroke: 'costas' })).status, 400)
  const ok = await saveProfile(cookie, { ...medley, secondStroke: 'peito' })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.profile.secondStroke, 'peito')
  assert.equal(ok.body.profile.worstStroke, 'borboleta')
  // Três estilos (crawl, costas e peito): o segundo é o que não é o melhor; não tem pior
  const tres = await saveProfile(cookie, { ...sampleProfile, strokes: ['crawl', 'costas', 'peito'], bestStroke: 'peito', secondStroke: 'borboleta' })
  assert.equal(tres.status, 200)
  assert.equal(tres.body.profile.secondStroke, 'costas')
  assert.equal(tres.body.profile.worstStroke, null)
  // Só crawl e um estilo: sem segundo
  const dois = await saveProfile(cookie, { ...sampleProfile, strokes: ['crawl', 'peito'], bestStroke: 'peito' })
  assert.equal(dois.body.profile.secondStroke, null)
})

test('atualizar a anamnese troca as respostas', async () => {
  const cookie = await userFor('anamnese')
  await saveProfile(cookie)
  const res = await saveProfile(cookie, { ...sampleProfile, poolLength: 50, injuries: '', sessionMinutes: 40 })
  assert.equal(res.body.profile.poolLength, 50)
  assert.equal(res.body.profile.sessionMinutes, 40) // aula de 40 minutos
  assert.equal(res.body.profile.injuries, '')
})

test('valida as respostas da anamnese', async () => {
  const cookie = await userFor('anamnese')
  const invalid = [
    { swimmingSince: 'sempre' },
    { recentBreak: undefined },
    { continuousDistance: '5000' },
    { continuousDistance: 'ate_25' },
    { continuousDistance: '100_400' }, // faixa antiga
    { strokes: [] },
    { strokes: ['crawl', 'golfinho'] },
    { trainingDays: [] },
    { trainingDays: [7] },
    { sessionMinutes: 55 },
    { sessionMinutes: 35 },
    { poolLength: 33 },
    { equipment: ['nadadeira'] },
    { injuries: 'x'.repeat(501) },
    { reported400Hundredths: 1000 },
    { reported400Hundredths: 33245.5 },
    { bestStroke: 'costas' }, // não marcou costas
    { bestStroke: 'crawl' },
    { bestStroke: undefined }, // nada peito: precisa escolher
    { strokes: ['crawl'], bestStroke: 'peito' }, // só crawl: não tem melhor estilo
  ]
  for (const change of invalid) {
    const res = await saveProfile(cookie, { ...sampleProfile, ...change })
    assert.equal(res.status, 400, JSON.stringify(change))
  }
})

test('o tempo nos 400 m vem do último teste; sem teste, do tempo informado', async () => {
  const cookie = await userFor('tempo400')
  const informed = await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 40000 })
  // O tempo da anamnese também entra na evolução dos tempos (com a data de hoje)
  assert.deepEqual(informed.body.time400, { hundredths: 40000, source: 'informado', date: daysFromToday(0), poolLength: 25 })
  const evolucao = (await api('/api/tests', { cookie })).body.tests
  assert.deepEqual(evolucao.map((t) => [t.distance, t.timeHundredths, t.origin]), [[400, 40000, 'anamnese']])

  await api('/api/tests', {
    method: 'POST',
    cookie,
    body: { distance: 400, timeHundredths: 33245, date: daysFromToday(-3), confirmar: true },
  })
  const res = await api('/api/athlete-profile', { cookie })
  assert.equal(res.body.time400.source, 'teste')
  assert.equal(res.body.time400.hundredths, 33245)
  // A tabela de tempos vem calculada pelo teste: A1 do 100 = teste ÷ 4
  assert.deepEqual(res.body.tempos['100'].A1, [83.1125, 83.1125])

  // Piscina (DEC-L04 item 9): teste em piscina de 50 m e treino em 25 m -> o ritmo de treino desconta 2,5%
  await api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 34000, date: daysFromToday(-1), poolLength: 50, confirmar: true } })
  const p50 = (await api('/api/athlete-profile', { cookie })).body
  assert.equal(p50.time400.hundredths, 34000) // o tempo do teste, como foi feito
  assert.equal(p50.trainingTime400.hundredths, 33150) // 34000 × 0,975
  assert.deepEqual(p50.tempos['100'].A1, [82.875, 82.875])
  // Treina em piscina de 50 m e o teste foi em 50 m: sem ajuste
  const em50 = (await saveProfile(cookie, { ...sampleProfile, poolLength: 50, reported400Hundredths: 40000 })).body
  assert.equal(em50.trainingTime400.hundredths, 34000)
})

test('cálculo do nível: subníveis pelos pontos, tabela de tempos, requisitos, velocista, parada e Elite (DEC-L04)', () => {
  const base = { swimmingSince: 'mais_5a', recentBreak: 'nao', continuousDistance: 'mais_2000' }
  const t400 = (min, seg = 0) => ({ hundredths: (min * 60 + seg) * 100 })
  const sub = (perfil, time400, extra) => computeLevel(perfil, time400, extra).subnivel

  // 400 m em 5'00": exatamente no limite = 6 pontos (faixa de baixo) -> 15/17 = Avançado 2
  assert.equal(sub(base, t400(5)), 'avancado2')
  assert.equal(computeLevel(base, t400(5)).level, 'avancado')
  // 4'00" (abaixo do Elite, 4'30") com Avançado 2 -> Elite (treina como avançado)
  assert.equal(sub(base, t400(4)), 'elite')
  assert.equal(computeLevel(base, t400(4)).level, 'avancado')
  // Sem nenhum tempo: teto no Intermediário 3 (Avançado exige teste)
  assert.equal(sub(base, null), 'intermediario3')
  // Teto pela distância sem parar (2026-12-05): até 50 m -> Iniciante 1; 50 a 200 m -> Iniciante 2;
  // 200 a 400 m -> Intermediário 1
  assert.equal(sub({ ...base, continuousDistance: 'ate_50' }, t400(4)), 'iniciante1')
  assert.equal(sub({ ...base, continuousDistance: '50_100' }, t400(4)), 'iniciante2')
  assert.equal(sub({ ...base, continuousDistance: '100_200' }, t400(4)), 'iniciante2')
  assert.equal(sub({ ...base, continuousDistance: '200_400' }, t400(4)), 'intermediario1')
  // (é teto: com poucos pontos fica abaixo)
  assert.equal(sub({ swimmingSince: 'menos_6m', recentBreak: 'nao', continuousDistance: '200_400' }, null), 'iniciante2')
  // Faixas: 6m_2a (1) + 400_1000 (4) + 8'00" (2) = 7/17 = 41% -> Intermediário 1 (o antigo "recém-intermediário")
  const int1 = computeLevel({ swimmingSince: '6m_2a', recentBreak: 'nao', continuousDistance: '400_1000' }, t400(8))
  assert.equal(int1.subnivel, 'intermediario1')
  assert.equal(int1.recemIntermediario, true)
  // ...com 6'30" (4) = 9/17 = 53% -> Intermediário 2
  assert.equal(sub({ swimmingSince: '6m_2a', recentBreak: 'nao', continuousDistance: '400_1000' }, t400(6, 30)), 'intermediario2')
  // O melhor teste vale, em qualquer estilo da tabela: 100 m costas em 1'10" (8 pontos) -> 13/17 = 76% = Avançado 1
  const tests = [{ distance: 100, stroke: 'costas', hundredths: 7000, poolLength: 25 }]
  assert.equal(sub({ swimmingSince: '6m_2a', recentBreak: 'nao', continuousDistance: '400_1000' }, t400(8), { tests }), 'avancado1')
  // Piscina de 50 m: desconto de 2,5% para classificar (5'05" -> 4'57,4": 8 pontos em vez de 6)
  assert.equal(testLevelPoints({ distance: 400, stroke: 'crawl', hundredths: 30500, poolLength: 50 }).pontos, 8)
  assert.equal(testLevelPoints({ distance: 400, stroke: 'crawl', hundredths: 30500, poolLength: 25 }).pontos, 6)
  // Fora da tabela: costas 400, medley 100 em piscina de 50
  assert.equal(testLevelPoints({ distance: 400, stroke: 'costas', hundredths: 40000 }), null)
  assert.equal(testLevelPoints({ distance: 100, stroke: 'medley', hundredths: 9000, poolLength: 50 }), null)
  // Velocista com teste de 50 m: chega a avançado sem o mínimo sem parar (3 + 1 + 8 = 12/17 = 71%)
  const curto = [{ distance: 50, stroke: 'crawl', hundredths: 2900, poolLength: 25 }]
  assert.equal(sub({ ...base, continuousDistance: '50_100' }, null, { tests: curto }), 'avancado1')
  // Velocista (prova alvo de 50 m) sem teste: a mesma tabela da distância sem parar
  assert.equal(sub({ ...base, continuousDistance: 'ate_50' }, null, { provaAlvo: 50 }), 'iniciante1')
  assert.equal(sub({ ...base, continuousDistance: '200_400' }, null, { provaAlvo: 50 }), 'intermediario1')
  assert.equal(sub(base, null, { provaAlvo: 50 }), 'intermediario3')
  // Parado há mais de 6 meses: um subnível abaixo (do Elite, Avançado 1), em readaptação; piso no Iniciante 1
  const { pontos: _p, pontosMaximos: _m, semTeto: _s, subnivelAntesDaParada: _a, ...comParada6m } = computeLevel({ ...base, recentBreak: 'mais_6m' }, t400(4))
  assert.deepEqual(comParada6m, {
    level: 'avancado', subnivel: 'avancado1', returning: true, recemIntermediario: false, nivelAntesDaParada: 'avancado',
  })
  assert.equal(sub({ ...base, recentBreak: 'mais_6m', continuousDistance: 'ate_50' }, t400(4)), 'iniciante1')
  // Faixas da DEC-L21: 1 a 6 meses -> readaptação sem descer; 6 meses a 1 ano -> −1; 1 a 2 anos e mais de 2 anos -> −2
  const comParada = (recentBreak) => computeLevel({ ...base, recentBreak }, t400(5))
  assert.deepEqual(['nao', 'menos_1m', '1_3m', '4_6m', '6m_1a', '1_2a', 'mais_2a'].map((p) => [comParada(p).subnivel, comParada(p).returning]), [
    ['avancado2', false], ['avancado2', false], ['avancado2', true], ['avancado2', true],
    ['avancado1', true], ['intermediario3', true], ['intermediario3', true],
  ])
  // Iniciante 2 parado 18 meses -> Iniciante 1 (piso)
  assert.equal(sub({ swimmingSince: '6m_2a', recentBreak: '1_2a', continuousDistance: '200_400' }, t400(7)), 'iniciante1')
})

// ---------- Competições ----------

test('cadastra competição e lista só as próximas, da mais próxima', async () => {
  const cookie = await userFor('competicoes')
  const created = await api('/api/competitions', { method: 'POST', cookie, body: sampleCompetition })
  assert.equal(created.status, 201)
  // Sem escolher, a prova entra como C (não muda o treino)
  assert.equal(created.body.competition.priority, 'C')

  await api('/api/competitions', {
    method: 'POST',
    cookie,
    body: { ...sampleCompetition, name: 'Torneio de teste', date: daysFromToday(20), priority: 'C' },
  })

  const res = await api(`/api/competitions?today=${daysFromToday(0)}`, { cookie })
  assert.deepEqual(res.body.competitions.map((c) => c.name), ['Torneio de teste', 'Troféu Estadual'])
  // No dia seguinte à competição de daqui a 20 dias, ela some da lista
  const later = await api(`/api/competitions?today=${daysFromToday(21)}`, { cookie })
  assert.deepEqual(later.body.competitions.map((c) => c.name), ['Troféu Estadual'])
})

test('valida a competição', async () => {
  const cookie = await userFor('competicoes')
  const invalid = [
    { name: 'x' },
    { date: daysFromToday(-10) },
    { date: daysFromToday(800) },
    { date: '2026-02-30' },
    { modality: 'corrida' },
    { distance: undefined },
    { distance: 300 },
    { stroke: undefined },
    { stroke: 'costas', distance: 400 },
    { goalHundredths: 1000 },
    { priority: 'D' },
  ]
  for (const change of invalid) {
    const res = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, ...change } })
    assert.equal(res.status, 400, JSON.stringify(change))
  }
})

// ---------- Preparação (prova alvo) ----------

test('não deixa gerar treinos sem responder a anamnese', async () => {
  const cookie = await userFor('semAnamnese')
  const res = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  assert.equal(res.status, 409)
})

test('preparação com prova nova: a prova entra no calendário como alvo', async () => {
  const cookie = await userFor('provaNova')
  await saveProfile(cookie)
  const res = await api('/api/preparations', {
    method: 'POST',
    cookie,
    body: { goal: 'competir', competition: { ...sampleCompetition, priority: 'C' } },
  })
  assert.equal(res.status, 201)
  const { preparation } = res.body
  assert.equal(preparation.goal, 'competir')
  assert.equal(preparation.competition.name, 'Troféu Estadual')
  assert.equal(preparation.competition.priority, 'A') // prova alvo é sempre A
  assert.equal(preparation.active, true)

  const calendar = await api('/api/competitions', { cookie })
  assert.equal(calendar.body.competitions.length, 1)
})

test('preparação com prova do calendário: ela vira prioridade A', async () => {
  const cookie = await userFor('preparacao')
  await saveProfile(cookie)
  const { body } = await api('/api/competitions', {
    method: 'POST',
    cookie,
    body: { ...sampleCompetition, priority: 'B', modality: 'triatlo', distance: 1500 },
  })
  const res = await api('/api/preparations', {
    method: 'POST',
    cookie,
    body: { goal: 'competir', competitionId: body.competition.id },
  })
  assert.equal(res.status, 201)
  assert.equal(res.body.preparation.competition.priority, 'A')

  const current = await api('/api/preparations/current', { cookie })
  assert.equal(current.body.preparation.competition.modality, 'triatlo')
})

test('a cada geração a prova alvo pode mudar: a atual é a mais recente', async () => {
  const cookie = await userFor('preparacao')
  await saveProfile(cookie)
  await api('/api/preparations', {
    method: 'POST',
    cookie,
    body: { goal: 'competir', competition: { ...sampleCompetition, modality: 'triatlo', distance: 1500, name: 'Triatlo' } },
  })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })

  const current = await api('/api/preparations/current', { cookie })
  assert.equal(current.body.preparation.goal, 'condicionamento')
  assert.equal(current.body.preparation.competition, null)
  assert.equal(current.body.preparation.active, true)
})

test('preparação deixa de valer depois que a prova alvo passa', async () => {
  const cookie = await userFor('preparacao')
  await saveProfile(cookie)
  await api('/api/preparations', {
    method: 'POST',
    cookie,
    body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(10) } },
  })
  const res = await api(`/api/preparations/current?today=${daysFromToday(11)}`, { cookie })
  assert.equal(res.body.preparation.active, false)
})

test('valida a preparação', async () => {
  const cookie = await userFor('validaPreparacao')
  const other = await userFor('outraPessoa')
  await saveProfile(cookie)
  const { body } = await api('/api/competitions', { method: 'POST', cookie: other, body: sampleCompetition })

  const cases = [
    [{ goal: 'ganhar' }, 400],
    [{ goal: 'competir' }, 400], // sem prova
    [{ goal: 'competir', competitionId: 'abc' }, 400],
    [{ goal: 'competir', competitionId: body.competition.id }, 404], // prova de outra pessoa
    [{ goal: 'saude', competition: sampleCompetition }, 400],
    [{ goal: 'competir', competition: { ...sampleCompetition, modality: 'corrida' } }, 400],
  ]
  for (const [payload, status] of cases) {
    const res = await api('/api/preparations', { method: 'POST', cookie, body: payload })
    assert.equal(res.status, status, JSON.stringify(payload))
  }
  // Nenhuma tentativa inválida deixou preparação ou competição pela metade
  const current = await api('/api/preparations/current', { cookie })
  assert.equal(current.body.preparation, null)
  const calendar = await api('/api/competitions', { cookie })
  assert.deepEqual(calendar.body.competitions, [])
})

// ---------- Feedback e plano interno ----------

test('3 treinos seguidos pesados deixam os próximos mais leves, com as mesmas séries; o plano interno fica só no banco', async () => {
  const cookie = await userFor('feedback')
  // Nada só até 100 m: tudo em ritmo leve (esforço esperado 4)
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '50_100', reported400Hundredths: 36000 })
  const hoje = daysFromToday(0)
  const gerado = await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  assert.equal(gerado.status, 201)
  assert.ok(gerado.body.trainings.length > 3)
  assert.ok(gerado.body.trainings.every((t) => t.plano === undefined), 'o plano não vai para o atleta')

  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const { user: euMesmo } = (await api('/api/auth/me', { cookie })).body
  const proximos = await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })
  assert.equal(JSON.stringify(proximos.body.trainings).includes('esforcoEsperado'), false)

  // 1º e 2º pesados: nada muda (pode ser o dia do atleta)
  const [t1, t2, t3] = proximos.body.trainings
  for (const t of [t1, t2]) {
    const res = await api(`/api/trainings/${t.id}/complete`, { method: 'POST', cookie, body: { difficulty: 9, reason: 'forca' } })
    assert.equal(res.status, 200)
    assert.equal(res.body.reformulados, 0)
  }
  // 3º seguido: os próximos ficam mais leves (menos repetições na principal), com as MESMAS séries
  // (DEC-L31 item 2: o feedback não sorteia de novo)
  const antes = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(t3.id).plan)
  const seriesAntes = db.prepare('SELECT id, plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND plan IS NOT NULL AND date >= ? AND id != ? ORDER BY date')
    .all(euMesmo.id, hoje, t3.id).map((r) => [r.id, JSON.parse(r.plan).montagem.map((m) => m?.serie?.id ?? null)])
  const terceiro = await api(`/api/trainings/${t3.id}/complete`, { method: 'POST', cookie, body: { difficulty: 10, reason: 'forca' } })
  assert.ok(terceiro.body.reformulados > 0)
  const linha = db.prepare('SELECT difficulty, difficulty_reason FROM trainings WHERE id = ?').get(t3.id)
  assert.deepEqual([linha.difficulty, linha.difficulty_reason], [10, 'forca'])
  const novos = db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND plan IS NOT NULL AND date >= ? ORDER BY date')
    .all(euMesmo.id, hoje).map((r) => JSON.parse(r.plan))
  assert.ok(novos.length > 0)
  // O próximo começa com menos tempo na principal (depois volta a subir devagar, no condicionamento)
  assert.ok(novos[0].fatorPrincipal < antes.fatorPrincipal, `${novos[0].fatorPrincipal} >= ${antes.fatorPrincipal}`)
  for (const p of novos) {
    assert.equal(p.carga, -1)
    assert.equal(p.foco, 'forca')
    assert.ok(['acumulacao', 'transicao', 'recuperacao', 'realizacao'].includes(p.fase))
  }
  const seriesDepois = db.prepare('SELECT id, plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND plan IS NOT NULL AND date >= ? ORDER BY date')
    .all(euMesmo.id, hoje).map((r) => [r.id, JSON.parse(r.plan).montagem.map((m) => m?.serie?.id ?? null)])
  assert.deepEqual(seriesDepois, seriesAntes, 'as mesmas séries, nos mesmos treinos')
  // Faltou força nos 3: adaptação temporária nos treinos das próximas 2 semanas (o pé de pato perde a preferência)
  const { user: eu } = (await api("/api/auth/me", { cookie })).body
  const adaptacao = db.prepare("SELECT tipo, dados, ended_at FROM temporary_adaptations WHERE user_id = ? AND tipo LIKE 'foco_%'").get(eu.id)
  assert.equal(adaptacao.tipo, 'foco_forca')
  assert.equal(adaptacao.ended_at, null)
  // Vai para "o que mudou no seu planejamento"
  const alteracao = db.prepare('SELECT motivo, mudanca FROM plan_changes WHERE user_id = ? ORDER BY id DESC LIMIT 1').get(eu.id)
  assert.equal(alteracao.motivo, 'Feedback pesado em 3 treinos seguidos')
  assert.match(alteracao.mudanca, /^série principal −10% em \d+ treinos \(sem A3 nos 2 primeiros\); faltou força/)
  const ate = JSON.parse(adaptacao.dados).ate
  assert.ok(ate > hoje)
  const marcados = () => db.prepare('SELECT date, plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND plan IS NOT NULL AND date >= ? ORDER BY date, id')
    .all(eu.id, hoje).map((r) => [r.date < ate, JSON.parse(r.plan).focoAplicado ?? null])
  const confere = () => {
    const lista = marcados()
    assert.ok(lista.some(([dentro]) => dentro) && lista.some(([dentro]) => !dentro))
    // Dentro das 2 semanas: com o motivo; depois: sem
    for (const [dentro, foco] of lista) assert.equal(foco, dentro ? 'forca' : null)
  }
  confere()
  // Gerar os treinos de novo: a adaptação continua nas 2 semanas (DEC-L31 item 1)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  confere()
  // Concluir mais um (bem) não refaz de novo pelos mesmos 3
  const [t4] = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  const quarto = await api(`/api/trainings/${t4.id}/complete`, { method: 'POST', cookie, body: { difficulty: 4 } })
  assert.equal(quarto.body.reformulados, 0)
  db.close()
})

test('periodização: com prova alvo, vai até a prova; o teste na Transição depende do tempo', async () => {
  const cookie = await userFor('periodizacao')
  const hoje = daysFromToday(0)
  const prova = daysFromToday(60)
  // Só informou o tempo: na 1ª geração não tem teste
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const competition = { name: 'Copa', date: prova, modality: 'piscina_25', distance: 200, stroke: 'crawl' }
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition } })
  const primeira = await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const datas = primeira.body.trainings.map((t) => t.date)
  assert.ok(datas.at(-1) <= prova && datas.at(-1) > daysFromToday(50), datas.at(-1))
  const temTeste = (res) => res.body.trainings.some((t) => t.partes.some((p) => p.parte === 'teste'))
  assert.equal(temTeste(primeira), false)
  // 2ª geração com a mesma prova: sem teste (usuário, 2026-11-30: só com prova diferente da anterior)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...competition, name: 'Copa 2' } } })
  assert.equal(temTeste(await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })), false)
  // Prova diferente: o teste entra no começo da Transição
  const outraDistancia = competition.distance === 200 ? 100 : 200
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...competition, name: 'Copa 2b', distance: outraDistancia, events: undefined } } })
  assert.equal(temTeste(await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })), true)
  // Prova de 400 m em piscina: o teste é a própria prova
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...competition, name: 'Copa 3', distance: 400 } } })
  assert.equal(temTeste(await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })), false)
})

test('muda a prioridade de uma prova do calendário', async () => {
  // (o servidor limita os cadastros por hora: usa usuários dos outros testes)
  const cookie = await userFor('feedback')
  const outro = await userFor('periodizacao')
  const { body } = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, name: 'Torneio' } })
  const id = body.competition.id
  const res = await api(`/api/competitions/${id}`, { method: 'PATCH', cookie, body: { priority: 'B' } })
  assert.equal(res.status, 200)
  assert.equal(res.body.competition.priority, 'B')
  assert.equal((await api(`/api/competitions/${id}`, { method: 'PATCH', cookie, body: { priority: 'D' } })).status, 400)
  // A prova de outra pessoa não muda
  assert.equal((await api(`/api/competitions/${id}`, { method: 'PATCH', cookie: outro, body: { priority: 'B' } })).status, 404)
  // Principal (A) é só a prova alvo: não dá para marcar nem cadastrar como A
  assert.equal((await api(`/api/competitions/${id}`, { method: 'PATCH', cookie, body: { priority: 'A' } })).status, 400)
  assert.equal((await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, priority: 'A' } })).status, 400)
  // Remove do calendário
  assert.equal((await api(`/api/competitions/${id}`, { method: 'DELETE', cookie: outro })).status, 404)
  assert.equal((await api(`/api/competitions/${id}`, { method: 'DELETE', cookie })).status, 200)
  assert.equal((await api(`/api/competitions/${id}`, { method: 'DELETE', cookie })).status, 404)
})

test('só uma prova é a principal: a prova alvo', async () => {
  const cookie = await userFor('feedback')
  const nova = (name, date) => api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, name, date } })
  const a = (await nova('Prova 1', daysFromToday(30))).body.competition
  const b = (await nova('Prova 2', daysFromToday(50))).body.competition
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: a.id } })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: b.id } })
  const lista = (await api(`/api/competitions?today=${daysFromToday(0)}`, { cookie })).body.competitions
  const prioridade = (id) => lista.find((c) => c.id === id).priority
  // A nova alvo é a principal; a anterior vira importante
  assert.equal(prioridade(b.id), 'A')
  assert.equal(prioridade(a.id), 'B')
  assert.equal(lista.filter((c) => c.priority === 'A').length, 1)
  // A prova alvo não muda nem sai pelo calendário
  assert.equal((await api(`/api/competitions/${b.id}`, { method: 'PATCH', cookie, body: { priority: 'C' } })).status, 409)
  assert.equal((await api(`/api/competitions/${b.id}`, { method: 'DELETE', cookie })).status, 409)
  // Sem prova alvo: nenhuma é a principal
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const depois = (await api(`/api/competitions?today=${daysFromToday(0)}`, { cookie })).body.competitions
  assert.equal(depois.filter((c) => c.priority === 'A').length, 0)
})

test('sem prova (condicionamento): periodização padrão A-T-R', async () => {
  const cookie = await userFor('periodizacao')
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const { user } = (await api('/api/auth/me', { cookie })).body
  const etapas = db.prepare(`
    SELECT plan FROM trainings WHERE user_id = ? AND plan IS NOT NULL AND completed_at IS NULL ORDER BY date
  `).all(user.id).map((r) => JSON.parse(r.plan).etapa)
  db.close()
  assert.deepEqual([...new Set(etapas)], ['acumulacao1', 'transicao1', 'realizacao'])
})

test('trocar a prova alvo refaz a periodização para o tempo que falta', async () => {
  const cookie = await userFor('periodizacao')
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const hoje = daysFromToday(0)
  const nova = async (name, dias) => (await api('/api/competitions', {
    method: 'POST', cookie, body: { ...sampleCompetition, name, date: daysFromToday(dias) },
  })).body.competition
  const longe = await nova('Longe', 100)
  const perto = await nova('Perto', 40)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: longe.id } })
  const antes = (await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).body.trainings
  assert.ok(antes.at(-1).date > daysFromToday(90))
  // Troca para a prova mais perto: a periodização vai só até ela
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: perto.id } })
  const depois = (await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).body.trainings
  assert.ok(depois.at(-1).date <= perto.date && depois.at(-1).date > daysFromToday(30))
  const proximos = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  assert.ok(proximos.every((t) => t.date <= perto.date))
  // A antiga alvo vira importante; a nova é a única principal
  const lista = (await api(`/api/competitions?today=${hoje}`, { cookie })).body.competitions
  assert.equal(lista.find((c) => c.id === longe.id).priority, 'B')
  assert.equal(lista.find((c) => c.id === perto.id).priority, 'A')
})

test('registrar o teste de 400 m coloca os tempos (cd) nos treinos já montados, sem mudar as séries', async () => {
  const cookie = await userFor('feedback')
  // Sem tempo nenhum: o card mostra o descanso e o ritmo por extenso
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: null })
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const { user } = (await api('/api/auth/me', { cookie })).body
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const antes = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  // (o dia do teste não tem série principal)
  const principal = (t) => t.partes.find((p) => p.parte === 'principal') ?? { texto: '' }
  assert.ok(antes.every((t) => !/a\/c \d/.test(principal(t).texto)), 'sem tempo não tem cd')
  assert.ok(antes.some((t) => /de descanso/.test(principal(t).texto)))

  // Registra o teste de 400 m
  const teste = await api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 36000, date: hoje, confirmar: true } })
  assert.equal(teste.status, 201)
  assert.ok(teste.body.treinosAtualizados > 0)
  const depois = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  // As mesmas séries, nos mesmos dias...
  assert.deepEqual(depois.map((t) => [t.date, t.partes.map((p) => p.serieId)]), antes.map((t) => [t.date, t.partes.map((p) => p.serieId)]))
  // ... agora com o cd e sem o ritmo por extenso
  assert.ok(depois.some((t) => /a\/c \d/.test(principal(t).texto)))
  assert.ok(depois.every((t) => !/ritmo (leve|moderado|forte)/.test(principal(t).texto)))
  // Os campos antigos (histórico) também
  const linha = db.prepare('SELECT main_series FROM trainings WHERE id = ?').get(depois[0].id)
  assert.equal(linha.main_series.includes('ritmo leve'), false)
  db.close()
})

test('tempo novo com teste planejado: pergunta se vai fazer; sem tempos de novo, volta ao planejamento sem tempos', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: null })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const proximos = async () => (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  const diaDoTeste = (ts) => ts.find((t) => t.partes.some((p) => p.parte === 'teste'))
  const teste = diaDoTeste(await proximos())
  assert.ok(teste, 'sem tempo: teste depois de 1 mês')

  // Registra um tempo: os treinos ganham o cd e o app pergunta do teste planejado
  const registrar = () => api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 36000, date: hoje, confirmar: true } })
  const r1 = await registrar()
  assert.deepEqual(r1.body.testePlanejado, { id: teste.id, date: teste.date })
  // "Não vou fazer": no lugar entra um treino normal
  const nao = await api(`/api/trainings/${teste.id}/planned-test`, { method: 'POST', cookie, body: { fazer: false } })
  assert.equal(nao.status, 200)
  const semTeste = await proximos()
  assert.equal(diaDoTeste(semTeste), undefined)
  const trocado = semTeste.find((t) => t.date === teste.date)
  assert.ok(trocado.partes.some((p) => p.parte === 'principal'))
  assert.match(trocado.partes.find((p) => p.parte === 'principal').texto, /a\/c \d|A1|A2|A3|progressivo/)

  // Apaga o tempo: a evolução fica vazia e volta o planejamento sem tempos (com o teste)
  const { tests } = (await api('/api/tests', { cookie })).body
  for (const t of tests) await api(`/api/tests/${t.id}`, { method: 'DELETE', cookie })
  const deNovo = await proximos()
  assert.ok(diaDoTeste(deNovo), 'o teste volta')
  assert.ok(deNovo.every((t) => !/a\/c \d/.test(t.partes.find((p) => p.parte === 'principal')?.texto ?? '')))

  // Registra de novo e diz que vai fazer: o teste fica e não pergunta mais
  const r2 = await registrar()
  assert.ok(r2.body.testePlanejado)
  const sim = await api(`/api/trainings/${r2.body.testePlanejado.id}/planned-test`, { method: 'POST', cookie, body: { fazer: true } })
  assert.equal(sim.body.mantido, true)
  assert.ok(diaDoTeste(await proximos()))
  assert.equal((await registrar()).body.testePlanejado, null)
  // Resposta inválida
  assert.equal((await api(`/api/trainings/${r2.body.testePlanejado.id}/planned-test`, { method: 'POST', cookie, body: {} })).status, 400)
  db.close()
})

// ---------- Treinos sem resposta e faltas ----------

test('treinos que passaram sem resposta: falta provisória, alívio temporário e o "fiz" que desfaz', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '200_400', trainingDays: [1, 3, 5], reported400Hundredths: 42000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  // Treinos montados há 4 semanas: os que passaram ficam sem resposta
  await api(`/api/trainings/generate?today=${daysFromToday(-28)}`, { method: 'POST', cookie })
  const futuros = () => db.prepare('SELECT id, parts, plan FROM trainings WHERE user_id = ? AND date >= ? AND completed_at IS NULL ORDER BY date, id')
    .all(user.id, hoje).map((r) => ({ id: r.id, partes: JSON.parse(r.parts), plano: JSON.parse(r.plan) }))
  const antes = futuros()
  // Ao abrir o app: sem resposta já é falta (provisória) -> os 2 próximos ficam mais leves
  const aberto = (await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body
  assert.equal(aberto.maisLeves, 2)
  const pendentes = aberto.trainings
  assert.ok(pendentes.length >= 8)
  assert.ok(pendentes.every((t) => t.date < hoje && t.date >= daysFromToday(-21) && !t.completed && !t.missed))
  // Mais de 21 dias sem resposta: falta definitiva
  const velhos = db.prepare('SELECT missed_at FROM trainings WHERE user_id = ? AND date < ?').all(user.id, daysFromToday(-21))
  assert.ok(velhos.length > 0 && velhos.every((r) => r.missed_at))
  // Mais de 2 semanas sem treinar: guarda a data do gatilho da readaptação
  assert.equal(db.prepare('SELECT readaptation_trigger_date AS d FROM athlete_profiles WHERE user_id = ?').get(user.id).d, hoje)
  let planos = futuros().map((t) => t.plano)
  assert.ok(planos[0].maisLeve && planos[1].maisLeve && !planos[2].maisLeve)
  assert.ok(planos.slice(0, 2).every((p) => p.intensidade !== 'A3' && p.alivioFaltas))
  const [alivio] = db.prepare("SELECT * FROM temporary_adaptations WHERE user_id = ? AND tipo = 'alivio_faltas' AND ended_at IS NULL").all(user.id)
  assert.equal(alivio.treinos_restantes, 2)
  // Abrir de novo ou marcar falta não deixa mais leve outra vez
  assert.equal((await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body.maisLeves, 0)
  const falta = await api(`/api/trainings/${pendentes[0].id}/missed?today=${hoje}`, { method: 'POST', cookie })
  assert.equal(falta.body.maisLeves, 0)
  assert.ok(falta.body.training.missed)
  // "Fiz" nos 4 mais recentes: a regra deixa de valer e o alívio sai (as intensidades voltam)
  for (const t of pendentes.slice(-4)) {
    assert.equal((await api(`/api/trainings/${t.id}/complete?today=${hoje}`, { method: 'POST', cookie })).status, 200)
  }
  assert.deepEqual(futuros().slice(0, 2).map((t) => t.partes), antes.slice(0, 2).map((t) => t.partes))
  assert.ok(futuros().every((t) => !t.plano.maisLeve && !t.plano.alivioFaltas))
  assert.ok(db.prepare('SELECT ended_at FROM temporary_adaptations WHERE id = ?').get(alivio.id).ended_at)
  // Gatilho fica (já tinha passado das 2 semanas)
  assert.equal(db.prepare('SELECT readaptation_trigger_date AS d FROM athlete_profiles WHERE user_id = ?').get(user.id).d, hoje)
  // Não lista mais os respondidos; não deixa marcar falta em treino de hoje em diante
  const depois = (await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body.trainings
  assert.equal(depois.length, pendentes.length - 5)
  const [proximo] = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  assert.equal((await api(`/api/trainings/${proximo.id}/missed?today=${hoje}`, { method: 'POST', cookie })).status, 409)
  db.close()
})

test('alívio por faltas: sobrevive a gerar os treinos de novo e acaba depois de 2 treinos feitos', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '200_400', trainingDays: [1, 3, 5], reported400Hundredths: 42000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${daysFromToday(-14)}`, { method: 'POST', cookie })
  assert.equal((await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body.maisLeves, 2)
  const futuros = () => db.prepare('SELECT id, plan FROM trainings WHERE user_id = ? AND date >= ? AND completed_at IS NULL ORDER BY date, id')
    .all(user.id, hoje).map((r) => ({ id: r.id, plano: JSON.parse(r.plan) }))
  // Gerar os treinos de novo: os 2 próximos continuam mais leves
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  let lista = futuros()
  assert.ok(lista[0].plano.maisLeve && lista[1].plano.maisLeve && !lista[2].plano.maisLeve)
  // Fez o 1º mais leve: falta 1
  await api(`/api/trainings/${lista[0].id}/complete?today=${hoje}`, { method: 'POST', cookie })
  const alivio = () => db.prepare("SELECT treinos_restantes, ended_at FROM temporary_adaptations WHERE user_id = ? AND tipo = 'alivio_faltas'").get(user.id)
  assert.equal(alivio().treinos_restantes, 1)
  assert.equal(alivio().ended_at, null)
  lista = futuros()
  assert.ok(lista[0].plano.maisLeve && !lista[1].plano.maisLeve)
  // Fez o 2º: o alívio acaba
  await api(`/api/trainings/${lista[0].id}/complete?today=${hoje}`, { method: 'POST', cookie })
  assert.ok(alivio().ended_at)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  assert.ok(futuros().every((t) => !t.plano.maisLeve))
  db.close()
})

test('faltas de quem treina 4 vezes ou mais: só mais de 4 seguidas deixam mais leve', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '200_400', trainingDays: [1, 2, 3, 4, 5], reported400Hundredths: 42000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${daysFromToday(-14)}`, { method: 'POST', cookie })
  const aberto = (await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body
  assert.equal(aberto.maisLeves, 2)
  const maisLeve = () => JSON.parse(db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND date >= ? AND completed_at IS NULL ORDER BY date, id LIMIT 1')
    .get(user.id, hoje).plan).maisLeve
  // Fez todos menos os 5 últimos: 5 faltas seguidas, continua mais leve
  const pendentes = aberto.trainings
  for (const t of pendentes.slice(0, -5)) await api(`/api/trainings/${t.id}/complete?today=${hoje}`, { method: 'POST', cookie })
  assert.ok(maisLeve())
  // Com 4 seguidas, não vale mais (3x por semana valeria)
  await api(`/api/trainings/${pendentes.at(-5).id}/complete?today=${hoje}`, { method: 'POST', cookie })
  assert.ok(!maisLeve())
  db.close()
})

test('avançado: 3 dias ou mais sem treinar (sem resposta também) deixam o 1º treino da volta mais leve', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
  for (const dias of [[1, 3, 5], [1, 2, 3, 4, 5]]) {
    db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
    db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
    await saveProfile(cookie, {
      ...sampleProfile, swimmingSince: 'mais_5a', continuousDistance: 'mais_2000', trainingDays: dias, reported400Hundredths: 30000,
    })
    await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
    const hoje = daysFromToday(0)
    await api(`/api/trainings/generate?today=${daysFromToday(-10)}`, { method: 'POST', cookie })
    assert.equal((await api(`/api/trainings/pending?today=${hoje}`, { cookie })).body.maisLeves, 1)
    const planos = db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND date >= ? ORDER BY date').all(user.id, hoje)
      .map((r) => JSON.parse(r.plan))
    assert.ok(planos[0].maisLeve && !planos[1].maisLeve)
  }
  db.close()
})

test('histórico do planejamento: guarda o original, registra cada alteração e nunca apaga os feitos', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM temporary_adaptations WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, trainingDays: [1, 3, 5], reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  assert.deepEqual((await api('/api/plan-changes', { cookie })).body, { original: null, atual: null, alteracoes: [] })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  let r = (await api('/api/plan-changes', { cookie })).body
  assert.ok(r.original.treinos > 10 && r.original.metros > 0)
  assert.deepEqual(r.atual.treinos, r.original.treinos)
  assert.equal(r.atual.feitos, 0)
  assert.deepEqual(r.alteracoes, [])
  const { original } = r
  // Faz o 1º e gera de novo: o feito fica, o original não muda, a alteração é registrada
  const [primeiro] = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  await api(`/api/trainings/${primeiro.id}/complete?today=${hoje}`, { method: 'POST', cookie, body: { difficulty: 5 } })
  await api(`/api/trainings/generate?today=${daysFromToday(1)}`, { method: 'POST', cookie })
  r = (await api(`/api/plan-changes?today=${daysFromToday(1)}`, { cookie })).body
  assert.equal(r.atual.feitos, 1)
  // Atual = feitos + os que vão acontecer (sem as faltas)
  const vao = db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ?').get(user.id, daysFromToday(1)).n
  assert.equal(r.atual.treinos, vao + 1)
  assert.ok(db.prepare('SELECT completed_at FROM trainings WHERE id = ?').get(primeiro.id).completed_at)
  assert.ok(r.alteracoes.length >= 1)
  assert.equal(r.alteracoes[0].motivo, 'Treinos gerados de novo')
  assert.match(r.alteracoes[0].mudanca, /treinos refeitos/)
  assert.deepEqual(r.original, original, 'o original não muda')
  db.close()
})

test('remarcar o teste: vai para o dia que o atleta escolher', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: null })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const proximos = async () => (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  const ehTeste = (t) => t.partes.some((p) => p.parte === 'teste')
  const lista = await proximos()
  const teste = lista.find(ehTeste)
  const depois = lista.filter((t) => t.date > teste.date)
  // Para um dia com treino: os dois trocam de dia
  const r1 = await api(`/api/trainings/${teste.id}/reschedule-test?today=${hoje}`, { method: 'POST', cookie, body: { date: depois[1].date } })
  assert.equal(r1.status, 200)
  assert.equal(r1.body.trocado, true)
  let agora = await proximos()
  assert.ok(ehTeste(agora.find((t) => t.date === depois[1].date)))
  assert.ok(!ehTeste(agora.find((t) => t.date === teste.date)))
  // O número do treino segue o dia
  assert.equal(agora.find((t) => t.date === depois[1].date).title, depois[1].title)
  // Para um dia sem treino: o teste só muda de data
  const novoTeste = agora.find(ehTeste)
  const livre = (() => {
    const datas = new Set(agora.map((t) => t.date))
    for (let d = 1; d < 60; d++) { const x = daysFromToday(d); if (x > novoTeste.date && !datas.has(x)) return x }
  })()
  const r2 = await api(`/api/trainings/${novoTeste.id}/reschedule-test?today=${hoje}`, { method: 'POST', cookie, body: { date: livre } })
  assert.equal(r2.body.trocado, false)
  agora = await proximos()
  assert.ok(ehTeste(agora.find((t) => t.date === livre)))
  // Dia que já passou ou o mesmo dia: não
  assert.equal((await api(`/api/trainings/${novoTeste.id}/reschedule-test?today=${hoje}`, { method: 'POST', cookie, body: { date: daysFromToday(-1) } })).status, 400)
  // Treino que não é teste: não
  const normal = agora.find((t) => !ehTeste(t))
  assert.equal((await api(`/api/trainings/${normal.id}/reschedule-test?today=${hoje}`, { method: 'POST', cookie, body: { date: livre } })).status, 404)
  db.close()
})

test('tempo da anamnese: vai para a evolução e para os treinos já montados; não duplica', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: null })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const principal = async () => (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
    .map((t) => t.partes.find((p) => p.parte === 'principal')?.texto ?? '').join('\n')
  assert.ok(!/a\/c \d/.test(await principal()))
  // Informa o tempo na anamnese: entra na evolução e o cd entra nos treinos
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 37000 })
  let evolucao = (await api('/api/tests', { cookie })).body.tests
  assert.equal(evolucao.length, 1)
  assert.equal(evolucao[0].origin, 'anamnese')
  assert.ok(/a\/c \d/.test(await principal()))
  // Salvar a anamnese de novo com o mesmo tempo não duplica; tempo novo entra
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 37000 })
  assert.equal((await api('/api/tests', { cookie })).body.tests.length, 1)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  evolucao = (await api('/api/tests', { cookie })).body.tests
  assert.deepEqual(evolucao.map((t) => t.timeHundredths), [37000, 36000])
  // Apagou tudo da evolução: o tempo sai do perfil e os treinos voltam a ficar sem tempo
  for (const t of evolucao) await api(`/api/tests/${t.id}`, { method: 'DELETE', cookie })
  const perfil = (await api('/api/athlete-profile', { cookie })).body
  assert.equal(perfil.time400, null)
  assert.equal(perfil.profile.reported400Hundredths, null)
  assert.ok(!/a\/c \d/.test(await principal()))
  db.close()
})

test('página de periodização: cada treino com a fase, a intensidade, a metragem e o tempo', async () => {
  const cookie = await userFor('periodizacao')
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  await api(`/api/trainings/generate?today=${daysFromToday(0)}`, { method: 'POST', cookie })
  const res = await api('/api/trainings/periodization', { cookie })
  assert.equal(res.status, 200)
  const gerados = res.body.trainings.filter((t) => t.periodizacao)
  assert.ok(gerados.length > 10)
  assert.deepEqual([...new Set(gerados.filter((t) => !t.completed).map((t) => t.periodizacao.fase))], ['acumulacao', 'transicao', 'realizacao'])
  for (const t of gerados) {
    assert.ok(t.metros > 0 && t.minutos > 0, `${t.date}: ${t.metros} m, ${t.minutos} min`)
    assert.equal(t.metros, t.partes.reduce((s, p) => s + (p.metros ?? 0), 0))
    assert.equal(t.plan, undefined) // o plano interno não sai
  }
  // Em ordem de data
  assert.deepEqual(gerados.map((t) => t.date), gerados.map((t) => t.date).sort())
})

test('prova com distância, estilo e meta; o modelo Específico só para quem pode', async () => {
  const cookie = await userFor('preparacao')
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '200_400' })
  // A prova guarda distância, estilo e meta, e ganha o nome ("200 m costas")
  const comMeta = { ...sampleCompetition, name: 'Copa Meta', distance: 200, stroke: 'costas', goalHundredths: 15000 }
  const criada = await api('/api/competitions', { method: 'POST', cookie, body: comMeta })
  assert.equal(criada.status, 201)
  assert.deepEqual([criada.body.competition.event, criada.body.competition.distance, criada.body.competition.stroke, criada.body.competition.goalHundredths],
    ['200 m costas', 200, 'costas', 15000])
  // Águas abertas: sempre crawl
  const mar = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, name: 'Travessia', modality: 'maratona_aquatica', distance: 5000, stroke: 'peito' } })
  assert.deepEqual([mar.body.competition.event, mar.body.competition.stroke], ['5 km', 'crawl'])

  // Específico: com a prova de 200 m, a meta e quem nada até 400 m sem parar
  const ok = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: criada.body.competition.id, model: 'especifico' } })
  assert.equal(ok.status, 201)
  assert.equal(ok.body.preparation.model, 'especifico')
  assert.equal(ok.body.preparation.especifico.ok, true)
  // Sem meta: não pode
  const semMeta = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Sem meta' }, model: 'especifico' } })
  assert.equal(semMeta.status, 400)
  assert.match(semMeta.body.error, /meta/)
  // Não nada a distância da prova (5 km precisa de mais de 2 km sem parar)
  const longe = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: mar.body.competition.id, model: 'especifico' } })
  assert.equal(longe.status, 400)
  // Sem prova: só o Geral
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude', model: 'especifico' } })).status, 400)
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: criada.body.competition.id, model: 'outro' } })).status, 400)

  // Trocar o modelo no Perfil: refaz os treinos que ainda não foram feitos
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: criada.body.competition.id } })
  // (sem escolher o modelo, fica o da preparação atual: DEC-L39 item 2)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competitionId: criada.body.competition.id, model: 'geral' } })
  const atual = await api('/api/preparations/current', { cookie })
  assert.equal(atual.body.preparation.model, 'geral')
  await api('/api/trainings/generate', { method: 'POST', cookie })
  const troca = await api('/api/preparations/current', { method: 'PATCH', cookie, body: { model: 'especifico' } })
  assert.equal(troca.status, 200)
  assert.equal(troca.body.preparation.model, 'especifico')
  assert.ok(troca.body.refeitos > 0)
  // Os treinos refeitos já são do Específico (Transição e Realização), com o ritmo de prova novo
  const periodo = (await api('/api/trainings/periodization', { cookie })).body.trainings
  const daProva = periodo.filter((t) => ['transicao', 'realizacao'].includes(t.periodizacao?.fase))
    .flatMap((t) => (t.partes ?? []).filter((p) => p.parte === 'principal'))
  assert.ok(daProva.length > 0)
  // (a prova principal na maioria; as outras provas da competição revezam na Transição)
  assert.ok(daProva.every((p) => /^(Série principal( da prova)?|Ativação da prova)( · \d+ m \w+)?$/.test(p.titulo)), daProva.map((p) => p.titulo).join())
  assert.ok(daProva.filter((p) => p.titulo === 'Série principal da prova').length > daProva.length / 2)
  assert.ok(daProva.every((p) => !/10 x 100 m · RP/.test(p.texto)))
  // Passou a nadar menos (anamnese): o Específico deixa de valer
  await saveProfile(cookie, { ...sampleProfile, continuousDistance: '50_100' })
  assert.equal((await api('/api/preparations/current', { cookie })).body.preparation.model, 'geral')
  assert.equal((await api('/api/preparations/current', { method: 'PATCH', cookie, body: { model: 'especifico' } })).status, 400)
})

test('várias provas na mesma competição: a 1ª é a principal', async () => {
  const cookie = await userFor('preparacao')
  const events = [{ distance: 200, stroke: 'crawl', goalHundredths: 14000 }, { distance: 100, stroke: 'crawl' }, { distance: 50, stroke: 'costas' }]
  const res = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, name: 'Várias', events } })
  assert.equal(res.status, 201)
  const c = res.body.competition
  assert.equal(c.event, '200 m livre, 100 m livre, 50 m costas')
  assert.deepEqual([c.distance, c.stroke, c.goalHundredths], [200, 'crawl', 14000])
  assert.equal(c.events.length, 3)
  assert.equal(c.events[2].goalHundredths, null)
  // Repetida, inválida ou demais: não
  for (const ruim of [[events[0], events[0]], [events[0], { distance: 300, stroke: 'crawl' }], Array.from({ length: 7 }, (_, i) => ({ distance: [50, 100, 200, 400, 800, 1500][i % 6], stroke: i < 6 ? 'crawl' : 'costas' }))]) {
    assert.equal((await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, events: ruim } })).status, 400)
  }
  // A prova antiga (uma só) também aparece na lista
  const uma = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, name: 'Uma' } })
  assert.deepEqual(uma.body.competition.events, [{ distance: 200, stroke: 'crawl', goalHundredths: null }])
})

test('nado contínuo: 2 vezes "precisei parar" ao concluir fazem os próximos treinos voltarem um passo', async () => {
  const cookie = await userFor('feedback')
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'menos_6m', continuousDistance: '100_200', reported400Hundredths: 60000 }) // iniciante
  const hoje = daysFromToday(0)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Triatlo', modality: 'triatlo', distance: 1500 } } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const lista = async () => (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings.filter((t) => !t.completed && t.partes)
  const continuoDe = (t) => t.partes.find((p) => p.parte === 'continuo')
  const todos = await lista()
  const primeiro = todos.find(continuoDe)
  assert.equal(continuoDe(primeiro).metros, 150) // nada 100 m: começa em 150
  // Pergunta precisa ser sim ou não
  assert.equal((await api(`/api/trainings/${primeiro.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: 'talvez' } })).status, 400)
  assert.equal((await api(`/api/trainings/${primeiro.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: false } })).status, 200)
  // Uma vez só: fica (pendência 8)
  const segundo = (await lista()).find(continuoDe)
  assert.equal(continuoDe(segundo).metros, 150)
  const res = await api(`/api/trainings/${segundo.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: false } })
  assert.equal(res.status, 200)
  assert.ok(res.body.reformulados > 0)
  const depois = (await lista()).find(continuoDe)
  assert.equal(continuoDe(depois).metros, 100)
  // Sem parar e fácil: sobe já
  assert.equal((await api(`/api/trainings/${depois.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: true, continuoFacilidade: 'talvez' } })).status, 400)
  const antes = (await lista()).filter(continuoDe).slice(1)
  assert.equal((await api(`/api/trainings/${depois.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: true, continuoFacilidade: 'facil' } })).status, 200)
  const agora = await lista()
  assert.equal(continuoDe(agora.find(continuoDe)).metros, 150)
  // Pendência 15: só o nado contínuo mudou; o resto dos treinos ficou como estava (os mesmos ids e partes)
  for (const t of antes) {
    const n = agora.find((x) => x.id === t.id)
    assert.ok(n, 'o treino continua o mesmo')
    // (as mesmas séries e metragens; os tempos podem mudar por outras regras, como o fim da readaptação)
    const resto = (x) => x.partes.filter((p) => p.parte !== 'continuo').map((p) => [p.parte, p.serieId, p.metros])
    assert.deepEqual(resto(n), resto(t))
  }
  // Aviso "você evoluiu"; ok apaga
  assert.deepEqual((await api('/api/continuo-evolution', { cookie })).body.aviso, { de: 100, para: 150, em: hoje, fracionado: false })
  assert.equal((await api('/api/continuo-evolution', { method: 'POST', cookie, body: { acao: 'ok' } })).body.refeitos, 0)
  assert.equal((await api('/api/continuo-evolution', { cookie })).body.aviso, null)
})

test('nado contínuo: 400 m fácil na Acumulação sugere o teste de 400 m; o sim troca o próximo treino (pendência 8)', async () => {
  const cookie = await userFor('feedback')
  const { user } = (await api('/api/auth/me', { cookie })).body
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'menos_6m', continuousDistance: '100_200', reported400Hundredths: 60000 })
  const hoje = daysFromToday(0)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Triatlo', modality: 'triatlo', distance: 1500 } } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const lista = async () => (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings.filter((t) => !t.completed && t.partes)
  const primeiro = (await lista()).find((t) => t.partes.some((p) => p.parte === 'continuo'))
  // (o contínuo de 400 m: muda no plano, como se já tivesse chegado lá)
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const plano = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(primeiro.id).plan)
  db.prepare('UPDATE trainings SET plan = ? WHERE id = ?').run(JSON.stringify({ ...plano, serieDeTeste: { ...plano.serieDeTeste, distancia: 400 } }), primeiro.id)
  const sugestao = async () => (await api(`/api/test-400-suggestion?today=${hoje}`, { cookie })).body.sugestao
  await api(`/api/trainings/${primeiro.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5, nonstop: true, continuoFacilidade: 'mediano' } })
  assert.equal(await sugestao(), null) // 400 m mediano: ainda não (450 m ou mais)
  db.prepare("UPDATE trainings SET continuo_facilidade = 'facil' WHERE id = ?").run(primeiro.id)
  assert.deepEqual(await sugestao(), { metros: 400, facilidade: 'facil' })
  const r = await api(`/api/test-400-suggestion?today=${hoje}`, { method: 'POST', cookie, body: { fazer: true } })
  assert.equal(r.status, 200)
  const teste = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(r.body.teste.id).plan)
  assert.equal(teste.diaDeTeste, true)
  assert.equal(teste.tipoDeTeste, 'sugerido')
  assert.equal(await sugestao(), null) // uma vez por preparação
  assert.equal(db.prepare('SELECT teste400_sugerido AS s FROM preparations WHERE user_id = ? ORDER BY id DESC').get(user.id).s, 'aceita')
  db.close()
})

test('distância sem parar: 3 nados contínuos acima da ficha, com nota até 7, atualizam a ficha (pendência 13)', async () => {
  const cookie = await userFor('feedback')
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'menos_6m', continuousDistance: '100_200', reported400Hundredths: 60000 })
  const hoje = daysFromToday(0)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Triatlo', modality: 'triatlo', distance: 1500 } } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const ficha = async () => (await api('/api/athlete-profile', { cookie })).body.profile.continuousDistance
  const fazer = async (nota) => {
    const t = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings.find((x) => !x.completed && x.partes?.some((p) => p.parte === 'continuo'))
    const plano = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(t.id).plan)
    db.prepare('UPDATE trainings SET plan = ? WHERE id = ?').run(JSON.stringify({ ...plano, serieDeTeste: { ...plano.serieDeTeste, distancia: 250 } }), t.id)
    assert.equal((await api(`/api/trainings/${t.id}/complete`, { method: 'POST', cookie, body: { difficulty: nota, ...(nota >= 8 && { reason: 'respiracao' }), nonstop: true, continuoFacilidade: 'dificil' } })).status, 200)
  }
  await fazer(6)
  await fazer(8) // nota acima de 7: não conta
  await fazer(7)
  assert.equal(await ficha(), '100_200')
  await fazer(5)
  assert.equal(await ficha(), '200_400')
  db.close()
})

test('teste de 400 m: quem já tem tempo escolhe se faz o teste na preparação', async () => {
  const cookie = await userFor('periodizacao')
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const hoje = daysFromToday(0)
  const competition = { name: 'Copa Teste', date: daysFromToday(70), modality: 'piscina_25', distance: 200, stroke: 'crawl' }
  const temTeste = (res) => res.body.trainings.some((t) => t.partes.some((p) => p.parte === 'teste'))
  const gerar = async (withTest) => {
    const prep = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...competition, name: `Copa ${withTest}` }, withTest } })
    assert.equal(prep.status, 201)
    assert.equal(prep.body.preparation.withTest, withTest)
    return api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  }
  // Sim: o teste entra (mesmo só com o tempo informado)
  assert.equal(temTeste(await gerar(true)), true)
  // Não: sem teste
  assert.equal(temTeste(await gerar(false)), false)
  // Resposta inválida
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude', withTest: 'talvez' } })).status, 400)
  // Sem responder (ex.: "Tornar prova alvo"): vale a resposta anterior (não)
  const sem = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  assert.equal(sem.body.preparation.withTest, false)
})

test('objetivo misto (condicionamento + saúde): valida a mistura, guarda e gera os dias de saúde', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const dias = sampleProfile.trainingDays
  const preparar = (mix) => api('/api/preparations', { method: 'POST', cookie, body: { goal: 'misto', ...(mix && { mix }) } })
  assert.equal((await preparar(null)).status, 400)
  assert.equal((await preparar({ modo: 'dias', dias: [] })).status, 400)
  assert.equal((await preparar({ modo: 'dias', dias })).status, 400, 'precisa sobrar um dia de condicionamento')
  assert.equal((await preparar({ modo: 'dias', dias: [7] })).status, 400)
  assert.equal((await preparar({ modo: 'alternar', condicionamento: 0, saude: 1 })).status, 400)
  const ok = await preparar({ modo: 'alternar', condicionamento: 2, saude: 1 })
  assert.equal(ok.status, 201)
  assert.deepEqual(ok.body.preparation.mix, { modo: 'alternar', condicionamento: 2, saude: 1 })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const { trainings } = (await api('/api/trainings/periodization', { cookie })).body
  trainings.slice(0, 9).forEach((t, i) => {
    assert.equal(t.periodizacao.nomeDaEtapa === 'Saúde / emagrecimento', i % 3 === 2, `${t.title}: ${t.periodizacao.nomeDaEtapa}`)
  })
  // Escolhendo os dias de saúde
  const porDia = await preparar({ modo: 'dias', dias: [dias[0]] })
  assert.deepEqual(porDia.body.preparation.mix, { modo: 'dias', dias: [dias[0]] })
  // Objetivo saúde: todos os treinos de saúde, sem fases
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const saude = (await api('/api/trainings/periodization', { cookie })).body.trainings
  assert.ok(saude.every((t) => t.periodizacao.nomeDaEtapa === 'Saúde / emagrecimento' && t.periodizacao.fase === 'acumulacao'))
})

test('anamnese: faixas de tempo parado (DEC-L21) e a data da resposta', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  for (const recentBreak of ['1_3m', '4_6m', '6m_1a', '1_2a', 'mais_2a']) {
    const res = await saveProfile(cookie, { ...sampleProfile, recentBreak })
    assert.equal(res.status, 200)
    assert.equal(res.body.profile.recentBreak, recentBreak)
    assert.equal(res.body.profile.recentBreakDate, daysFromToday(0))
    assert.equal(res.body.level.returning, true)
  }
  // Não parou: sem data
  assert.equal((await saveProfile(cookie, { ...sampleProfile, recentBreak: 'nao' })).body.profile.recentBreakDate, null)
  assert.equal((await saveProfile(cookie, { ...sampleProfile, recentBreak: '7_9m' })).status, 400)
})

test('readaptação (DEC-L21): começa na volta, termina com 3 treinos seguidos sem nota pesada; pelas faltas também', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = NULL, readaptation_end_date = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, recentBreak: 'nao', reported400Hundredths: 42000 })
  const hoje = daysFromToday(0)
  // Parado de 1 a 3 meses: em readaptação desde a resposta (sem descer subnível)
  let r = (await saveProfile(cookie, { ...sampleProfile, recentBreak: '1_3m', reported400Hundredths: 42000 })).body
  assert.equal(r.level.returning, true)
  assert.equal(r.level.readaptacao.desde, hoje)
  assert.equal(r.level.readaptacao.primeiroTreino, null)
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  // (o próximo treino de cada vez: concluir pode refazer os seguintes, ex.: nado contínuo)
  const fazer = async (difficulty) => {
    const [t] = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
    assert.equal((await api(`/api/trainings/${t.id}/complete?today=${hoje}`, { method: 'POST', cookie, body: { difficulty, ...(difficulty >= 8 && { reason: 'respiracao' }) } })).status, 200)
    return t
  }
  const nivel = async () => (await api('/api/athlete-profile', { cookie })).body.level
  // 1º treino da volta: a readaptação conta dele
  const primeiro = await fazer(5)
  assert.equal((await nivel()).readaptacao.primeiroTreino, primeiro.date)
  // Nota pesada no meio: ainda não terminou
  await fazer(9)
  await fazer(5)
  assert.equal((await nivel()).returning, true)
  // 3 seguidos sem nota pesada: terminou (e vai para "o que mudou")
  await fazer(6)
  await fazer(5)
  // (em readaptação, a Acumulação tem os +10")
  const comMaisDez = () => db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ?').all(user.id, hoje)
    .filter((r) => JSON.parse(r.plan).maisDez === 'readaptacao').length
  const antesDoFim = comMaisDez()
  // (parado de 1 a 3 meses: a readaptação não soma os +10" — só de 3 meses para cima, usuário, 2026-12-06)
  assert.equal(antesDoFim, 0)
  const fim = await nivel()
  assert.equal(fim.returning, false)
  // Terminou: os +10" da readaptação saem dos treinos que faltam
  assert.equal(comMaisDez(), 0, `antes: ${antesDoFim}`)
  assert.equal(fim.readaptacao.terminouEm, hoje)
  assert.equal(fim.subnivel, r.level.subnivel, 'o subnível não muda')
  assert.ok(db.prepare("SELECT 1 FROM plan_changes WHERE user_id = ? AND motivo = 'Readaptação concluída'").get(user.id))
  // Pelas faltas: mais de 2 semanas sem continuidade -> readaptação de novo
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = ? WHERE user_id = ?').run(daysFromToday(1), user.id)
  const faltas = await nivel()
  assert.equal(faltas.returning, true)
  assert.equal(faltas.readaptacao.motivo, 'faltas')
  db.close()
})

test('volta de 3+ meses: até a readaptação terminar, só crawl; depois os estilos entram aos poucos (usuário, 2026-12-06)', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = NULL, readaptation_end_date = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, recentBreak: 'nao', reported400Hundredths: 42000 })
  const hoje = daysFromToday(0)
  const r = (await saveProfile(cookie, { ...sampleProfile, recentBreak: '4_6m', reported400Hundredths: 42000 })).body
  assert.equal(r.level.readaptacao.motivo, 'anamnese')
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const treinos = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  assert.ok(treinos.length > 0)
  // (o nado das séries e a sigla nas linhas; "crawl com pernada de borboleta" é educativo de crawl)
  const estilos = /"nado":"(peito|costas|borboleta|medley)"|· (PE|CO|BO|MD)\b/
  for (const t of treinos) {
    const texto = JSON.stringify(t.partes ?? t.sections ?? t)
    const i = texto.search(estilos); assert.ok(i < 0, `${t.date}: ${texto.slice(Math.max(0, i - 300), i + 80)}`)
  }
  // A readaptação termina (3 treinos seguidos sem nota pesada): os treinos que faltam são refeitos, com os estilos
  // (antes ficavam só crawl até o fim da preparação — simulação da Etapa 3.5)
  for (let k = 0; k < 3; k++) {
    const [t] = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
    assert.equal((await api(`/api/trainings/${t.id}/complete?today=${hoje}`, { method: 'POST', cookie, body: { difficulty: 5 } })).status, 200)
  }
  assert.ok(db.prepare("SELECT 1 FROM plan_changes WHERE user_id = ? AND motivo = 'Readaptação concluída: os estilos voltam aos treinos'").get(user.id))
  const depois = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  assert.ok(depois.some((t) => estilos.test(JSON.stringify(t.partes ?? t))), 'os estilos voltam')
  db.close()
})

test('PAR-Q (DEC-L37): só para competição, anual, guarda só se houve "sim" e a data; avançado com "sim" começa sem velocidade', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const hoje = daysFromToday(0)
  await api('/api/athlete-profile', { method: 'PUT', cookie, body: { ...sampleProfile, swimmingSince: 'mais_5a', continuousDistance: 'mais_2000', reported400Hundredths: 30000 } })
  db.prepare('UPDATE athlete_profiles SET parq_yes = NULL, parq_date = NULL WHERE user_id = ?').run(user.id)
  const criada = await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, priority: 'C' } })
  assert.equal(criada.status, 201, JSON.stringify(criada.body))
  const { competition } = criada.body
  // Competição sem o PAR-Q: não gera
  const sem = await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competitionId: competition.id } })
  assert.equal(sem.status, 409)
  assert.equal(sem.body.code, 'PARQ')
  // Saúde e condicionamento não pedem
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })).status, 201)
  // Respostas inválidas
  assert.equal((await api('/api/athlete-profile/parq', { method: 'POST', cookie, body: { respostas: [true, false] } })).status, 400)
  // Um "sim": guarda só que houve "sim" e a data
  const resp = (await api(`/api/athlete-profile/parq?today=${hoje}`, { method: 'POST', cookie, body: { respostas: [false, false, true, false, false, false, false] } })).body
  assert.deepEqual([resp.parq.sim, resp.parq.data, resp.parq.emDia], [true, hoje, true])
  assert.deepEqual({ ...db.prepare('SELECT parq_yes, parq_date FROM athlete_profiles WHERE user_id = ?').get(user.id) }, { parq_yes: 1, parq_date: hoje })
  // Depois de 1 ano: vence e pede de novo
  db.prepare('UPDATE athlete_profiles SET parq_date = ? WHERE user_id = ?').run(daysFromToday(-366), user.id)
  assert.equal((await api('/api/athlete-profile', { cookie })).body.parq.emDia, false)
  assert.equal((await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competitionId: competition.id } })).body.code, 'PARQ')
  // Respondido de novo: gera. Avançado começando agora (1ª periodização) com "sim": 2 semanas sem velocidade
  await api(`/api/athlete-profile/parq?today=${hoje}`, { method: 'POST', cookie, body: { respostas: [false, false, true, false, false, false, false] } })
  db.prepare('DELETE FROM preparations WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  assert.equal((await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competitionId: competition.id } })).status, 201)
  const gerados = (await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).body.trainings
  const temVelocidade = (t) => t.partes.some((p) => p.parte === 'velocidade')
  assert.ok(gerados.filter((t) => t.date < daysFromToday(14)).every((t) => !temVelocidade(t)), 'sem velocidade nas 2 primeiras semanas')
  assert.ok(gerados.filter((t) => t.date >= daysFromToday(28)).some(temVelocidade), 'velocidade normal depois de 4 semanas')
  db.close()
})

test('+10" (DEC-L20 L20.8): Intermediário 1 recém-promovido ganha no 1º A1; depois, não', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const hoje = daysFromToday(0)
  // Intermediário 1 (6m_2a + 400_1000 + 8'00"), sem lesão, sem "sim" no PAR-Q, sem parada
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id) // (o melhor teste conta no nível)
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: '6m_2a', continuousDistance: '400_1000', reported400Hundredths: 48000, injuries: '', recentBreak: 'nao' })
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = NULL, readaptation_end_date = NULL WHERE user_id = ?').run(user.id)
  const nivel = (await api('/api/athlete-profile', { cookie })).body.level
  assert.equal(nivel.subnivel, 'intermediario1')
  const primeiroA1 = async () => {
    db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
    const { competition } = (await api('/api/competitions', { method: 'POST', cookie, body: { ...sampleCompetition, date: daysFromToday(150), priority: 'C' } })).body
    await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competitionId: competition.id } })
    const ts = (await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).body.trainings
    const id = db.prepare("SELECT plan FROM trainings WHERE user_id = ? AND json_extract(plan, '$.etapa') = 'acumulacao1' ORDER BY date LIMIT 1").get(user.id)
    return ts.length > 0 && JSON.parse(id.plan).maisDez === 'primeiroA1'
  }
  // A preparação anterior foi como iniciante: recém-promovido -> +10" no 1º A1
  db.prepare("UPDATE preparations SET status = 'substituida' WHERE user_id = ?").run(user.id)
  db.prepare("INSERT INTO preparations (user_id, goal, model, created_at, subnivel) VALUES (?, 'saude', 'geral', ?, 'iniciante2')").run(user.id, new Date().toISOString())
  assert.equal(await primeiroA1(), true)
  // Na preparação seguinte (a anterior já como Intermediário 1): sem
  assert.equal(await primeiroA1(), false)
  db.close()
})

test('continuar a preparação (DEC-C01, L39): mantém o início, o modelo e o teste; nova recomeça', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const hoje = daysFromToday(0)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const nova = (date) => ({ ...sampleCompetition, name: `Prova ${date}`, date, priority: 'C' })
  const p1 = (await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competition: nova(daysFromToday(120)), withTest: false } })).body.preparation
  // Prova adiada, continuando: a mesma preparação (o mesmo início), com a prova nova
  const adiada = await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competition: nova(daysFromToday(180)), continuar: true } })
  assert.equal(adiada.status, 201)
  assert.equal(adiada.body.preparation.id, p1.id)
  assert.equal(adiada.body.preparation.createdAt, p1.createdAt)
  assert.equal(adiada.body.preparation.competition.date, daysFromToday(180))
  assert.equal(adiada.body.preparation.withTest, false, 'o teste fica (DEC-L16)')
  const ts = (await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).body.trainings
  assert.ok(ts.at(-1).date > daysFromToday(170), 'vai até a nova data')
  assert.ok(db.prepare("SELECT 1 FROM plan_changes WHERE user_id = ? AND motivo = 'Prova alvo trocada'").get(user.id))
  // Nova: outra preparação
  const p2 = (await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'competir', competition: nova(daysFromToday(90)) } })).body.preparation
  assert.notEqual(p2.id, p1.id)
  // Sem preparação em andamento: não dá para continuar
  db.prepare("UPDATE competitions SET date = ? WHERE id = ?").run(daysFromToday(-1), p2.competition.id)
  assert.equal((await api(`/api/preparations?today=${hoje}`, { method: 'POST', cookie, body: { goal: 'saude', continuar: true } })).status, 409)
  db.close()
})

test('periodizações anteriores: a lista e os treinos de cada uma; a página Treinos mostra só a atual', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  db.prepare('DELETE FROM preparations WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  // 1ª (saúde, há 8 semanas), com 2 treinos feitos
  await api(`/api/preparations?today=${daysFromToday(-60)}`, { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${daysFromToday(-60)}`, { method: 'POST', cookie })
  const [a, b] = db.prepare('SELECT id FROM trainings WHERE user_id = ? ORDER BY date LIMIT 2').all(user.id)
  for (const t of [a, b]) await api(`/api/trainings/${t.id}/complete`, { method: 'POST', cookie, body: { difficulty: 6 } })
  // 2ª (a atual)
  await api(`/api/preparations?today=${daysFromToday(0)}`, { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${daysFromToday(0)}`, { method: 'POST', cookie })
  const { preparations } = (await api('/api/preparations/history', { cookie })).body
  assert.equal(preparations.length, 1)
  const [anterior] = preparations
  assert.equal(anterior.goal, 'saude')
  assert.equal(anterior.feitos, 2)
  assert.equal(anterior.mediaDasNotas, 6)
  // Os treinos dela; e a página Treinos (sem escolher) só com a atual
  const daAnterior = (await api(`/api/trainings/periodization?preparationId=${anterior.id}`, { cookie })).body.trainings
  assert.ok(daAnterior.length >= 2 && daAnterior.filter((t) => t.completed).length === 2)
  const atual = (await api('/api/trainings/periodization', { cookie })).body.trainings
  assert.ok(atual.every((t) => !daAnterior.some((x) => x.id === t.id)))
  db.close()
})

test('regras da nota (explicação ao concluir) e resumo dos treinos pela API', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const regras = await api('/api/feedback/rules', { cookie })
  assert.equal(regras.status, 200)
  assert.equal(regras.body.treinosEmSequencia, 3)
  assert.equal(regras.body.pesadoAPartirDe, regras.body.nivel === 'avancado' ? 9 : 8)
  assert.equal(regras.body.facilAteNota, 3)
  const resumo = await api(`/api/trainings/summary?today=${daysFromToday(0)}`, { cookie })
  assert.equal(resumo.status, 200)
  assert.ok(['notas', 'motivos', 'semana', 'frequencia'].every((k) => resumo.body.summary[k]))
  assert.equal((await api('/api/trainings/summary')).status, 401)
})

test('treinos gerados ficam ligados à preparação e guardam a carga do atleta (sem etapa nem prova)', async () => {
  const cookie = await userFor('periodizacao') // (o limite de cadastros por hora: reaproveita um usuário)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const prep = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento', withTest: false } })
  const hoje = daysFromToday(0)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const linhas = db.prepare('SELECT preparation_id, plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ?').all(user.id, hoje)
  db.close()
  assert.ok(linhas.length > 0)
  assert.ok(linhas.every((r) => r.preparation_id === prep.body.preparation.id))
  for (const r of linhas) {
    const plano = JSON.parse(r.plan)
    assert.equal(typeof plano.cargaDoAtleta, 'number')
    // Na Transição o fator aplicado é menor que a carga do atleta (volume da etapa): a carga não leva a etapa junto
    if (plano.fase === 'transicao') assert.ok(plano.fatorPrincipal < plano.cargaDoAtleta, `${plano.fatorPrincipal} x ${plano.cargaDoAtleta}`)
  }
})

test('testes nos ritmos: sem o 400, estimado pelo 200 de crawl; costas com teste próprio vira o fator do estilo', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  db.prepare('DELETE FROM tests WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: null, otherTimes: [{ distance: 200, stroke: 'crawl', hundredths: 18000 }] })
  db.prepare("DELETE FROM tests WHERE user_id = ? AND distance = 400").run(user.id)
  const perfil = (await api('/api/athlete-profile', { cookie })).body
  assert.equal(perfil.time400, null)
  assert.equal(perfil.trainingTime400.source, 'estimado')
  // 200 em 3:00 -> 400 = 6:00 + 20" (Elite e avançado), + 30" (Intermediário 3) ou + 40" (os outros)
  assert.ok([38000, 39000, 40000].includes(perfil.trainingTime400.hundredths), String(perfil.trainingTime400.hundredths))
  assert.ok(perfil.tempos)
  db.close()
})

test('degrau (DEC-L25) e teste fora do esperado (DEC-L32 item 4)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['tests', 'trainings', 'preparations']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  db.prepare('UPDATE athlete_profiles SET recent_break_date = NULL, readaptation_trigger_date = NULL, readaptation_end_date = NULL, test_alert = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const nivel = (await api('/api/athlete-profile', { cookie })).body.level.level
  const inicial = nivel === 'iniciante' ? 1 : 2
  const teste = (distance, timeHundredths, date) => api('/api/tests', { method: 'POST', cookie, body: { distance, timeHundredths, date, stroke: 'crawl', poolLength: 25, confirmar: true } })
  assert.equal((await teste(100, 8000, daysFromToday(-30))).status, 201)
  await api(`/api/preparations?today=${daysFromToday(-24)}`, { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${daysFromToday(-24)}`, { method: 'POST', cookie })
  // Os treinos que já passaram, todos concluídos: os mais antigos com nota 7 (nem leve nem pesada)
  const passados = db.prepare('SELECT id FROM trainings WHERE user_id = ? AND date < ? ORDER BY date').all(user.id, daysFromToday(0)).map((t) => t.id)
  assert.ok(passados.length >= 7, String(passados.length))
  const nota = db.prepare("UPDATE trainings SET completed_at = '2026-01-01T00:00:00Z', difficulty = ? WHERE id = ?")
  const ultimos = passados.slice(-7)
  for (const id of passados.slice(0, -7)) nota.run(7, id)
  // 4 seguidos com nota até 6: sobe um degrau
  for (const id of ultimos.slice(0, 4)) nota.run(5, id)
  assert.equal((await api('/api/athlete-profile', { cookie })).body.degrau, Math.min(3, inicial + 1))
  // 3 seguidos pesados: desce um
  for (const id of ultimos.slice(4)) nota.run(10, id)
  assert.equal((await api('/api/athlete-profile', { cookie })).body.degrau, inicial)
  // Teste novo de 100 m bem mais lento (1:20 -> 1:35), com as notas pesadas: a carga cai 5%
  const carga = () => JSON.parse(db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ? ORDER BY date LIMIT 1').get(user.id, daysFromToday(0)).plan).cargaDoAtleta ?? 1
  const antes = carga()
  assert.equal((await teste(100, 9500, daysFromToday(0))).status, 201)
  assert.ok(Math.abs(carga() - (antes - 0.05)) < 0.011, `${antes} -> ${carga()}`)
  // Teste novo: o degrau volta ao inicial
  assert.equal((await api('/api/athlete-profile', { cookie })).body.degrau, inicial)
  db.close()
})

test('alívio depois do degrau 0 e sugestão de descer de nível (pendência 17)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions', 'tests', 'level_state']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  db.prepare('UPDATE athlete_profiles SET recent_break_date = NULL, readaptation_trigger_date = NULL, readaptation_end_date = NULL, test_alert = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  const perfil = async () => (await api('/api/athlete-profile', { cookie })).body
  const { level, degrau: inicial } = await perfil()
  assert.ok(level.subnivel !== 'iniciante1', level.subnivel)
  const sug = async () => (await api('/api/level-suggestion', { cookie })).body.sugestao
  let dia = -80
  const treino = (nota) => db.prepare("INSERT INTO trainings (user_id, date, title, created_at, completed_at, difficulty, parts) VALUES (?, ?, 'T', 'x', ?, ?, '[]')")
    .run(user.id, daysFromToday(dia), new Date(Date.now() + (dia++ + 100) * 1000).toISOString(), nota)
  const pesados = (n) => { for (let i = 0; i < n; i++) treino(10) }
  // Os degraus descem primeiro (3 pesados cada), até o 0
  pesados(3 * inicial)
  assert.deepEqual([(await perfil()).degrau, (await perfil()).alivio], [0, 0])
  // No degrau 0: 3 pesados = Alívio 1; mais 2 = Alívio 2
  pesados(3)
  assert.equal((await perfil()).alivio, 1)
  assert.equal(await sug(), null)
  pesados(2)
  assert.equal((await perfil()).alivio, 2)
  // (sem treinos montados com A2/A3 para baixar, o Alívio 2 já sugere; com eles, espera mais 2 pesados)
  pesados(2)
  let s = await sug()
  assert.equal(s.modo, 'descer')
  assert.equal(s.de.id, level.subnivel)
  // Recusou: mantém e não sugere de novo por um tempo
  await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'recusar' } })
  // O app não sugere de novo, mas o atleta pode pedir para descer (ainda no alívio)
  assert.equal((await sug()).modo, 'pedirDescer')
  assert.equal((await perfil()).level.subnivel, level.subnivel)
  db.prepare('UPDATE level_state SET descida_recusada_em = ? WHERE user_id = ?').run(daysFromToday(-40), user.id)
  s = await sug()
  assert.equal(s.modo, 'descer')
  // Aceitou: desce 1 subnível, o degrau volta ao inicial e o alívio sai
  const r = await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'aceitar' } })
  assert.equal(r.body.level.subnivel, s.para.id)
  const depois = await perfil()
  assert.equal(depois.alivio, 0)
  assert.equal(depois.degrau, depois.level.level === 'iniciante' ? 1 : 2)
  assert.equal(await sug(), null, 'não sugere subir logo em seguida')
  // (pedido depois da recusa: o mesmo caminho do aceite)
  db.prepare('UPDATE level_state SET confirmado = ?, descido_em = NULL, descida_recusada_em = ? WHERE user_id = ?').run(level.subnivel, daysFromToday(-1), user.id)
  assert.equal((await sug()).modo, 'pedirDescer')
  const pedido = await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'aceitar' } })
  assert.equal(pedido.body.level.subnivel, s.para.id)
  assert.equal(await sug(), null)
  // 6 semanas depois (com a evolução acompanhada), já pode sugerir subir de novo
  const passado = daysFromToday(-43)
  db.prepare('UPDATE level_state SET descido_em = ?, recusado_em = ?, evidencia_desde = ? WHERE user_id = ?').run(passado, passado, daysFromToday(-30), user.id)
  db.prepare("DELETE FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL").run(user.id)
  const subir = await sug()
  assert.equal(subir?.modo, 'sugerir')
  assert.equal(subir.para.id, s.de.id)
  db.close()
})

test('alívio: feedback pesado refaz os cards dos treinos já montados (pendência 17)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'trainings', 'preparations', 'competitions', 'tests', 'level_state']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  db.prepare('UPDATE athlete_profiles SET recent_break_date = NULL, readaptation_trigger_date = NULL, readaptation_end_date = NULL, test_alert = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  const { degrau: inicial } = (await api('/api/athlete-profile', { cookie })).body
  // Já no degrau 0 com 2 pesados seguidos (falta 1 para o Alívio 1)
  for (let i = 0; i < 3 * inicial + 2; i++) {
    db.prepare("INSERT INTO trainings (user_id, date, title, created_at, completed_at, difficulty, parts) VALUES (?, ?, 'T', 'x', ?, 10, '[]')")
      .run(user.id, daysFromToday(-80 + i), new Date(Date.now() - (100 - i) * 1000).toISOString())
  }
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  assert.equal((await api('/api/trainings/generate', { method: 'POST', cookie })).status, 201)
  const proximos = () => db.prepare('SELECT id, parts, plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND plan IS NOT NULL ORDER BY date, id').all(user.id)
  const [hoje, seguinte] = proximos()
  await api(`/api/trainings/${hoje.id}/complete`, { method: 'POST', cookie, body: { difficulty: 10, reason: 'respiracao' } })
  assert.equal((await api('/api/athlete-profile', { cookie })).body.alivio, 1)
  const depois = proximos().find((t) => t.id === seguinte.id)
  assert.equal(JSON.parse(depois.plan).alivio, 1)
  // (aqui os treinos vêm do gerador atual; o descanso e o modo do alívio estão nos testes do gerador novo)
  assert.ok(Array.isArray(JSON.parse(depois.parts)))
  db.close()
})

test('pedido de treino mais leve porque os treinos estão pesados: desce um passo na hora; cansado não (pendência 17)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'trainings', 'preparations', 'competitions', 'tests', 'level_state']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  db.prepare('UPDATE athlete_profiles SET recent_break_date = NULL, readaptation_trigger_date = NULL, readaptation_end_date = NULL, test_alert = NULL WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  const perfil = async () => (await api('/api/athlete-profile', { cookie })).body
  const { degrau: inicial } = await perfil()
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  await api('/api/trainings/generate', { method: 'POST', cookie })
  const [t1, t2, t3] = db.prepare('SELECT id FROM trainings WHERE user_id = ? AND plan IS NOT NULL ORDER BY date, id').all(user.id)
  const pedir = (t, motivo) => api(`/api/trainings/${t.id}/ajuste`, { method: 'POST', cookie, body: { direcao: 'leve', motivo, confirmar: true } })
  assert.equal((await pedir(t1, 'cansado')).body.aplicado, true)
  assert.equal((await perfil()).degrau, inicial, 'cansado: só aquele treino')
  const r = await pedir(t2, 'pesado')
  assert.equal(r.body.aplicado, true)
  assert.match(r.body.proposta, /próximos treinos/)
  assert.equal((await perfil()).degrau, inicial - 1)
  // No degrau 0, o pedido leva ao alívio
  db.prepare('UPDATE trainings SET plan = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(t3.id).plan), pedido: { direcao: 'leve', motivo: 'pesado', em: daysFromToday(0) } }), t3.id)
  const p = await perfil()
  assert.deepEqual([p.degrau, p.alivio], inicial === 2 ? [0, 0] : [0, 1])
  db.close()
})

test('alívio: os leves seguidos tiram um passo por vez (pendência 17)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['trainings', 'preparations', 'tests', 'level_state']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  const perfil = async () => (await api('/api/athlete-profile', { cookie })).body
  const { degrau: inicial } = await perfil()
  let dia = -80
  const treinos = (n, nota) => {
    for (let i = 0; i < n; i++) {
      db.prepare("INSERT INTO trainings (user_id, date, title, created_at, completed_at, difficulty, parts) VALUES (?, ?, 'T', 'x', ?, ?, '[]')")
        .run(user.id, daysFromToday(dia), new Date(Date.now() + (dia++ + 100) * 1000).toISOString(), nota)
    }
  }
  treinos(3 * inicial + 5, 10)
  assert.equal((await perfil()).alivio, 2)
  // Depois de descer, subir pede 4 leves + 2 (como no degrau): sai do Alívio 2, depois do 1, depois sobe o degrau
  treinos(6, 5)
  assert.deepEqual([(await perfil()).alivio, (await perfil()).degrau], [1, 0])
  treinos(6, 5)
  assert.deepEqual([(await perfil()).alivio, (await perfil()).degrau], [0, 0])
  treinos(6, 5)
  assert.equal((await perfil()).degrau, 1)
  db.close()
})

test('volta ao subnível de antes da parada pelos treinos (1 período bom = +1; todas as notas fáceis = +2)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['tests', 'trainings', 'preparations']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = NULL, readaptation_end_date = NULL, test_alert = NULL WHERE user_id = ?').run(user.id)
  // Parado de 1 a 2 anos: desce 2 subníveis; 3x por semana: período de 2 semanas
  await saveProfile(cookie, { ...sampleProfile, recentBreak: '1_2a', reported400Hundredths: 36000 })
  db.prepare('UPDATE athlete_profiles SET recent_break_date = ? WHERE user_id = ?').run(daysFromToday(-29), user.id)
  const sub = async () => (await api('/api/athlete-profile', { cookie })).body.level.subnivel
  const { SUBLEVELS } = await import('./athlete.js')
  const caiu = await sub()
  await api(`/api/preparations?today=${daysFromToday(-29)}`, { method: 'POST', cookie, body: { goal: 'saude' } })
  await api(`/api/trainings/generate?today=${daysFromToday(-29)}`, { method: 'POST', cookie })
  const nota = db.prepare("UPDATE trainings SET completed_at = '2026-01-01T00:00:00Z', difficulty = ? WHERE id = ?")
  const entre = (a, b) => db.prepare('SELECT id FROM trainings WHERE user_id = ? AND date >= ? AND date < ? ORDER BY date').all(user.id, daysFromToday(a), daysFromToday(b))
  // 1º período (2 semanas) bom, com notas normais: sobe 1
  for (const { id } of entre(-29, -15)) nota.run(6, id)
  assert.equal(SUBLEVELS.indexOf(await sub()), SUBLEVELS.indexOf(caiu) + 1)
  // 2º período com uma nota pesada: não sobe
  for (const { id } of entre(-15, -1)) nota.run(9, id)
  assert.equal(SUBLEVELS.indexOf(await sub()), SUBLEVELS.indexOf(caiu) + 1)
  // Todas fáceis no 2º período (desempenho muito acima): sobe 2, até o de antes (limite)
  for (const { id } of entre(-15, -1)) nota.run(3, id)
  assert.equal(SUBLEVELS.indexOf(await sub()), SUBLEVELS.indexOf(caiu) + 2)
  db.close()
})

test('situação da preparação (DEC-L41): a nova substitui a ativa; só uma ativa; prova que passou encerra', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  const situacoes = db.prepare('SELECT status FROM preparations WHERE user_id = ? ORDER BY id').all(user.id).map((p) => p.status)
  assert.equal(situacoes.at(-1), 'ativa')
  assert.equal(situacoes.filter((x) => x === 'ativa').length, 1)
  assert.equal(situacoes.at(-2), 'substituida')
  // O banco não aceita duas ativas
  assert.throws(() => db.prepare("UPDATE preparations SET status = 'ativa' WHERE user_id = ?").run(user.id))
  // Prova alvo que já passou: encerrada
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(30) } } })
  db.prepare('UPDATE competitions SET date = ? WHERE user_id = ?').run(daysFromToday(-5), user.id)
  const atual = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(atual.status, 'encerrada')
  db.close()
})

test('fim do bloco (DEC-L18): condicionamento avisa e espera; saúde gera o próximo bloco sozinha', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['trainings', 'preparations']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  // Condicionamento que começou há 9 semanas: o bloco acabou
  await api(`/api/preparations?today=${daysFromToday(-63)}`, { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  db.prepare('UPDATE preparations SET created_at = ? WHERE user_id = ?').run(`${daysFromToday(-63)}T10:00:00Z`, user.id)
  await api(`/api/trainings/generate?today=${daysFromToday(-63)}`, { method: 'POST', cookie })
  db.prepare('DELETE FROM trainings WHERE user_id = ? AND date >= ?').run(user.id, daysFromToday(0))
  let prep = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(prep.blocoConcluido, true)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND date >= ?').get(user.id, daysFromToday(0)).n, 0, 'nada novo sem confirmar')
  // Saúde: o próximo bloco sai sozinho ao abrir o app
  db.prepare("UPDATE preparations SET goal = 'saude' WHERE user_id = ?").run(user.id)
  prep = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(prep.blocoConcluido, false)
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND date >= ?').get(user.id, daysFromToday(0)).n > 0)
  db.close()
})

test('avaliação do bloco (DEC-L18 item 6): no fim do bloco o app avalia, ajusta a carga do próximo e mostra o resumo', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['trainings', 'preparations', 'block_reviews']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api(`/api/preparations?today=${daysFromToday(-63)}`, { method: 'POST', cookie, body: { goal: 'saude' } })
  db.prepare('UPDATE preparations SET created_at = ? WHERE user_id = ?').run(`${daysFromToday(-63)}T10:00:00Z`, user.id)
  await api(`/api/trainings/generate?today=${daysFromToday(-63)}`, { method: 'POST', cookie })
  db.prepare('DELETE FROM trainings WHERE user_id = ? AND date >= ?').run(user.id, daysFromToday(0))
  // Bloco pesado: todos feitos com nota 9
  db.prepare("UPDATE trainings SET completed_at = '2026-01-01T00:00:00Z', difficulty = 9 WHERE user_id = ?").run(user.id)
  const saudeAntes = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE user_id = ? ORDER BY date DESC').get(user.id).plan).fatorSaude
  const r = (await api('/api/preparations/current', { cookie })).body
  assert.equal(r.resumoDoBloco.situacao, 'sobrecarga')
  assert.ok(r.resumoDoBloco.motivos.includes('muitos treinos pesados'))
  const review = db.prepare('SELECT * FROM block_reviews WHERE user_id = ?').get(user.id)
  assert.ok(review.aplicada_em, 'entrou no próximo bloco')
  const proximo = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE user_id = ? AND date >= ? ORDER BY date').get(user.id, daysFromToday(0)).plan)
  // (saúde: o volume da saúde continua de onde parou, um passo abaixo)
  assert.ok(proximo.fatorSaude < saudeAntes, `${proximo.fatorSaude} < ${saudeAntes}`)
  // Uma avaliação só por bloco; fechou o resumo, ele some
  await api('/api/preparations/current', { cookie })
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM block_reviews WHERE user_id = ?').get(user.id).n, 1)
  await api(`/api/block-reviews/${review.id}/seen`, { method: 'POST', cookie })
  assert.equal((await api('/api/preparations/current', { cookie })).body.resumoDoBloco, null)
  // Avaliação opcional do bloco (DEC-C71): perguntas só dos estímulos que o bloco teve
  const av = (await api(`/api/block-reviews/${review.id}/evaluation`, { cookie })).body
  assert.ok(av.perguntas.some((p) => p.id === 'principal'))
  assert.equal(av.respostas, null)
  assert.equal((await api(`/api/block-reviews/${review.id}/evaluation`, { method: 'POST', cookie, body: { respostas: { inventado: 'igual' } } })).status, 400)
  assert.equal((await api(`/api/block-reviews/${review.id}/evaluation`, { method: 'POST', cookie, body: { respostas: { principal: 'dificil' }, observacao: 'cansei' } })).status, 200)
  assert.deepEqual((await api(`/api/block-reviews/${review.id}/evaluation`, { cookie })).body.respostas, { principal: 'dificil' })
  // 2 blocos seguidos com "ficou difícil" no mesmo estímulo: ponto de atenção (não muda o treino sozinho)
  const outro = Number(db.prepare("INSERT INTO block_reviews (user_id, inicio, fim, situacao, dados, created_at) VALUES (?, '2025-01-01', '2025-02-01', 'manteve', '{}', 'x')").run(user.id).lastInsertRowid)
  db.prepare("INSERT INTO period_evaluations (review_id, user_id, respostas, created_at) VALUES (?, ?, '{\"principal\":\"dificil\"}', 'x')").run(outro, user.id)
  const lista = (await api('/api/block-reviews', { cookie })).body
  assert.equal(lista.blocos.length, 2)
  assert.deepEqual(lista.atencao, ['principal'])
  // Avaliação de outro atleta: não encontra
  const outroAtleta = await userFor('anamnese')
  assert.equal((await api(`/api/block-reviews/${review.id}/evaluation`, { cookie: outroAtleta })).status, 404)
  db.close()
})

test('avaliação pós-competição (DEC-C111): por prova e estilo; obrigatória só das provas da próxima periodização; descartada depois de uma', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['race_evaluations', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  const competicao = (date, distance, stroke) => ({ ...sampleCompetition, date, events: [{ distance, stroke, goalHundredths: null }], distance, stroke })
  let r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: competicao(daysFromToday(40), 200, 'crawl') } })
  assert.equal(r.status, 201, JSON.stringify(r.body))
  db.prepare('UPDATE competitions SET date = ? WHERE user_id = ?').run(daysFromToday(-2), user.id)
  await api('/api/preparations/current', { cookie })
  const lista = (await api('/api/race-evaluations', { cookie })).body.avaliacoes
  assert.equal(lista.length, 1)
  assert.equal(lista[0].status, 'pendente')
  assert.ok(lista[0].perguntas.find((p) => p.id === 'trecho').opcoes.some((o) => /150 a 200 m/.test(o.rotulo)))
  // Próxima periodização com a mesma prova: precisa avaliar antes
  r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: competicao(daysFromToday(50), 200, 'crawl') } })
  assert.equal(r.status, 409)
  assert.equal(r.body.code, 'AVALIACAO_DA_PROVA')
  // Respostas incompletas ou sem o tempo: não aceita
  const respostas = Object.fromEntries(lista[0].perguntas.map((p) => [p.id, p.opcoes[1].valor]))
  assert.equal((await api(`/api/race-evaluations/${lista[0].id}`, { method: 'POST', cookie, body: { respostas: { folego: '0' }, resultado: 14000 } })).status, 400)
  assert.equal((await api(`/api/race-evaluations/${lista[0].id}`, { method: 'POST', cookie, body: { respostas } })).status, 400)
  assert.equal((await api(`/api/race-evaluations/${lista[0].id}`, { method: 'POST', cookie, body: { respostas, resultado: 14000, observacao: 'faltou no final' } })).status, 200)
  r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: competicao(daysFromToday(50), 200, 'crawl') } })
  assert.equal(r.status, 201)
  assert.equal((await api('/api/race-evaluations', { cookie })).body.avaliacoes[0].status, 'respondida')
  // Prova diferente na próxima: não cobra; a pendente espera uma periodização e depois é descartada
  db.prepare('UPDATE competitions SET date = ? WHERE user_id = ? AND priority = ?').run(daysFromToday(-1), user.id, 'A')
  await api('/api/preparations/current', { cookie })
  r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: competicao(daysFromToday(50), 100, 'costas') } })
  assert.equal(r.status, 201)
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM race_evaluations WHERE user_id = ? AND status = 'pendente'").get(user.id).n, 1)
  r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })
  assert.equal(r.status, 201)
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM race_evaluations WHERE user_id = ? AND status = 'pendente'").get(user.id).n, 0)
  db.close()
})

test('semana da prova (DEC-C24 a C27, C30 a C32): véspera, ativação, dia da prova sem treino, aquecimento e simulação', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['race_evaluations', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, trainingDays: [0, 1, 2, 3, 4, 5, 6], reported400Hundredths: 36000 })
  const prova = daysFromToday(30)
  const r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: prova, events: [{ distance: 200, stroke: 'crawl', goalHundredths: 15000 }, { distance: 100, stroke: 'crawl', goalHundredths: null }] } } })
  assert.equal(r.status, 201)
  await api('/api/trainings/generate', { method: 'POST', cookie })
  const treinos = db.prepare('SELECT date, plan, parts FROM trainings WHERE user_id = ? ORDER BY date').all(user.id).map((t) => ({ date: t.date, plano: JSON.parse(t.plan), partes: JSON.parse(t.parts) }))
  assert.ok(!treinos.some((t) => t.date === prova), 'no dia da prova não tem treino')
  const vespera = treinos.find((t) => t.date === daysFromToday(29))
  const ativacao = treinos.find((t) => t.date === daysFromToday(28))
  assert.equal(vespera.plano.diaDaProva, 'vespera')
  assert.ok(!vespera.partes.some((p) => ['velocidade', 'principal'].includes(p.parte)))
  assert.ok(vespera.partes.reduce((t, p) => t + p.metros, 0) <= 800)
  assert.equal(ativacao.plano.diaDaProva, 'ativacao')
  assert.match(ativacao.partes.find((p) => p.parte === 'principal').texto, /\(2x\) 2 x 50 m · c\/5' de intervalo\nRP \(~38" cada 50 m\) · CR · a\/c 1'45"/)
  // Aquecimento da prova: só nos 2 dias antes e no dia
  assert.equal((await api('/api/preparations/current', { cookie })).body.aquecimentoDaProva, null)
  const aq = (await api(`/api/preparations/current?today=${prova}`, { cookie })).body.aquecimentoDaProva
  assert.equal(aq.prova, '200 m crawl')
  assert.ok(aq.passos.length >= 4)
  assert.match(aq.entreProvas, /Várias provas/)
  // Simulação (C32): no máximo 2, nunca nos 2 dias antes
  for (let i = 0; i < 2; i++) assert.equal((await api('/api/preparations/current/simulation', { method: 'POST', cookie })).status, 200)
  assert.equal((await api('/api/preparations/current/simulation', { method: 'POST', cookie })).status, 409)
  const simulados = db.prepare('SELECT date, parts FROM trainings WHERE user_id = ? AND plan LIKE ?').all(user.id, '%"simulacao":true%')
  assert.equal(simulados.length, 2)
  for (const t of simulados) {
    assert.ok(t.date <= daysFromToday(27))
    assert.match(JSON.parse(t.parts).find((p) => p.parte === 'principal').texto, /^1 x 200 m · CR · ritmo confortável/)
  }
  assert.equal((await api('/api/preparations/current', { cookie })).body.preparation.simulacoes, 2)
  db.close()
})

test('saúde do atleta (DEC-C34, C64 a C66): leve adapta; importante recomenda parar, treino só leve; volta gradual; recorrência', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'condicionamento' } })
  await api('/api/trainings/generate', { method: 'POST', cookie })
  const proximos = () => db.prepare('SELECT plan, parts FROM trainings WHERE user_id = ? AND date >= ? ORDER BY date').all(user.id, daysFromToday(0))
    .map((t) => ({ plano: JSON.parse(t.plan), partes: JSON.parse(t.parts) }))
  const tipos = (await api('/api/health', { cookie })).body.tipos
  assert.ok(tipos.some((t) => t.valor === 'febre' && t.gravidade === 'importante'))
  assert.equal((await api('/api/health', { method: 'POST', cookie, body: { tipo: 'inventado' } })).status, 400)
  // Leve: os 2 próximos treinos mais leves
  let r = await api('/api/health', { method: 'POST', cookie, body: { tipo: 'resfriado' } })
  assert.equal(r.status, 201)
  assert.equal(r.body.estado, 'leve')
  let t = proximos()
  assert.equal(t.filter((x) => x.plano.saude).length, 2)
  // Importante: só A1 e sem velocidade até confirmar que está bem
  r = await api('/api/health', { method: 'POST', cookie, body: { tipo: 'febre' } })
  assert.equal(r.body.estado, 'pausa')
  const febre = r.body.relato.id
  t = proximos().filter((x) => x.plano.saude === `${febre}:pausa`)
  assert.ok(t.length > 0)
  for (const x of t) {
    assert.ok(!x.partes.some((p) => p.parte === 'velocidade'))
    assert.doesNotMatch(JSON.stringify(x.partes.map((p) => p.intensidades?.valores ?? [])), /A2|A3|AC/)
  }
  // Quer treinar mesmo assim: registra; o treino continua leve
  r = await api(`/api/health/${febre}/insist`, { method: 'POST', cookie })
  assert.equal(r.body.relato.insistiu, true)
  assert.equal((await api('/api/health', { cookie })).body.estado.modo, 'pausa')
  // Já está bem: volta gradual (3 treinos um degrau mais leves)
  r = await api(`/api/health/${febre}/resolve`, { method: 'POST', cookie })
  assert.equal(r.body.estado, 'volta')
  assert.equal(proximos().filter((x) => x.plano.saude === `${febre}:volta`).length, 3)
  // Sintoma de novo logo depois: volta como importante, e o mesmo tipo repetido é recorrente
  r = await api('/api/health', { method: 'POST', cookie, body: { tipo: 'febre' } })
  assert.equal(r.body.relato.voltou, true)
  assert.equal(r.body.relato.recorrente, true)
  assert.equal(r.body.relato.gravidade, 'importante')
  db.close()
})

test('reclassificação (DEC-C42 a C45, C56, C57): sugere subir, o atleta decide; recusas; evoluir ou manter; estabilização', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions', 'tests']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'mais_5a', continuousDistance: 'mais_2000', reported400Hundredths: 30000 })
  const nivel = async () => (await api('/api/athlete-profile', { cookie })).body.level.subnivel
  const calculado = await nivel()
  assert.equal(calculado, 'avancado2')
  // O app viu evolução, mas o confirmado é mais baixo: o nível não sobe sozinho
  const estado = (campos) => db.prepare(`UPDATE level_state SET ${Object.keys(campos).map((k) => `${k} = ?`).join(', ')} WHERE user_id = ?`).run(...Object.values(campos), user.id)
  // (o tempo da anamnese é antigo: a evidência vem da evolução, não de um teste novo)
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-60), user.id)
  estado({ confirmado: 'intermediario3', evidencia_desde: daysFromToday(-5) })
  assert.equal(await nivel(), 'intermediario3')
  const sug = async () => (await api('/api/level-suggestion', { cookie })).body.sugestao
  assert.equal(await sug(), null, 'acompanhando: a melhora precisa se repetir')
  estado({ evidencia_desde: daysFromToday(-30) })
  let s = await sug()
  assert.equal(s.modo, 'sugerir')
  assert.equal(s.para.id, 'avancado2')
  assert.ok(s.motivos.length > 0)
  // Recusa: mantém e não sugere de novo sem evidência nova
  assert.equal((await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'recusar' } })).status, 200)
  assert.equal(await sug(), null)
  assert.equal(await nivel(), 'intermediario3')
  // 2 recusas: pergunta se quer evoluir ou manter
  estado({ recusado: null, recusas: 2 })
  assert.equal((await sug()).modo, 'perguntar')
  await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'manter' } })
  assert.equal(await sug(), null)
  // Quer evoluir: aceita a sugestão; estabilização de 2 semanas
  estado({ preferencia: null, recusas: 2 })
  await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'evoluir' } })
  assert.equal((await sug()).modo, 'sugerir')
  const r = await api('/api/level-suggestion', { method: 'POST', cookie, body: { acao: 'aceitar' } })
  assert.equal(r.body.level.subnivel, 'avancado2')
  assert.equal(r.body.sugestao.modo, 'estabilizando')
  // 3 treinos seguidos pesados na estabilização: volta ao anterior
  for (let i = 1; i <= 3; i++) {
    db.prepare("INSERT INTO trainings (user_id, date, title, created_at, completed_at, difficulty, parts) VALUES (?, ?, 'T', 'x', ?, 9, '[]')")
      .run(user.id, daysFromToday(-i), new Date(Date.now() + i * 1000).toISOString())
  }
  assert.equal((await sug()).modo, 'revertido')
  assert.equal(await nivel(), 'intermediario3')
  // Anamnese editada pelo atleta: recalcula sem pedir aceite (DEC-C89)
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'mais_5a', continuousDistance: 'mais_2000', reported400Hundredths: 30000 })
  assert.equal(await nivel(), 'avancado2')
  db.close()
})

test('microtestes, balizadora e tentativas do teste (DEC-C11, C13, C38, C49, C51, C54)', async () => {
  const { aplicarMicroteste, aplicarAjusteDoPe, ajusteDoPePelosMicrotestes, resultadoDoMicroteste } = await import('./microtestes.js')
  const partes = [{ parte: 'principal', texto: '(2x) 4 x 100 m · c/2\' de intervalo\n1ª série: c/PÉ · A1 · CR · a/c 1\'50"\n2ª série: A2 · CR · a/c 1\'45"\n3ª série: A3 · CR · a/c 1\'40"' }]
  const r = aplicarMicroteste(partes, 'saida')
  assert.match(r.partes[0].texto, /1ª série: c\/PÉ · A1 · CR · a\/c 1'45"/)
  assert.match(r.partes[0].texto, /Desafio/)
  assert.match(aplicarMicroteste(partes, 'pe').partes[0].texto, /c\/PÉ · A1 · CR · a\/c 1'45"/)
  assert.equal(aplicarMicroteste([{ parte: 'principal', texto: '8 x 50 m · A3 · CR · a/c 1\'00"' }], 'saida').microteste, null, 'nunca em A3')
  assert.match(aplicarAjusteDoPe(partes, 10)[0].texto, /c\/PÉ · A1 · CR · a\/c 1'40"\n2ª série: A2 · CR · a\/c 1'45"/)
  assert.deepEqual(['facil', 'facil', 'facil', 'facil', 'dificil', 'dificil'].reduce((a, x, i, arr) => ajusteDoPePelosMicrotestes(arr.slice(0, i + 1)), 0), 5)
  assert.equal(resultadoDoMicroteste(4, 6), 'facil')
  assert.equal(resultadoDoMicroteste(6, 6), 'adequado')
  assert.equal(resultadoDoMicroteste(8, 6), 'dificil')

  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions', 'tests', 'block_reviews']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, trainingDays: [1, 3, 5], equipment: ['pe_de_pato'], reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(90) } } })
  await api('/api/trainings/generate', { method: 'POST', cookie })
  const planos = () => db.prepare('SELECT id, date, plan, parts FROM trainings WHERE user_id = ? ORDER BY date').all(user.id).map((t) => ({ ...t, plano: JSON.parse(t.plan), partes: JSON.parse(t.parts) }))
  let todos = planos()
  assert.ok(todos.some((t) => t.plano.microteste), 'microtestes nos treinos')
  const bal = todos.filter((t) => t.plano.balizadora)
  assert.ok(bal.length >= 2, 'balizadora a cada 4 semanas')
  assert.ok(bal.every((t) => t.partes.some((p) => p.balizadora && /(^|\n)4 x 100 m · A2 · CR/.test(p.texto))))
  // (o atleta não sabe que é a balizadora; o treino antes e o depois sem repetições de 100 m na principal — usuário, 2026-12-06)
  assert.ok(bal.every((t) => t.partes.every((p) => p.titulo !== 'Série balizadora' && !/balizadora/i.test(p.texto ?? ''))))
  // (a balizadora tem a preferência do volume: fica inteira e o treino cabe na aula — usuário, 2026-12-06)
  for (const t of bal) assert.ok(t.partes.reduce((s, p) => s + p.minutos, 0) <= 60, t.date)
  const tem100 = (t) => t.partes.some((p) => p.parte === 'principal' && /(^|\n|\s)\d+ x 100( m)?\b/.test(p.texto ?? ''))
  for (const b of bal) {
    const k = todos.indexOf(b)
    if (todos[k - 1]) assert.ok(!tem100(todos[k - 1]), `antes da balizadora: ${todos[k - 1].partes.find((p) => p.parte === 'principal')?.texto}`)
    if (todos[k + 1]) assert.ok(!tem100(todos[k + 1]), `depois da balizadora: ${todos[k + 1].partes.find((p) => p.parte === 'principal')?.texto}`)
  }
  // Balizadora feita: a 1ª é a referência; a 2ª bem mais lenta revê a carga
  const [b1, b2] = bal
  assert.equal((await api(`/api/trainings/${b1.id}/complete`, { method: 'POST', cookie, body: { difficulty: 6, balizadoraCentesimos: 9000 } })).status, 200)
  assert.equal((await api(`/api/trainings/${b2.id}/complete`, { method: 'POST', cookie, body: { difficulty: 6, balizadoraCentesimos: 9800 } })).status, 200)
  const comparacao = JSON.parse(db.prepare('SELECT plan FROM trainings WHERE id = ?').get(b2.id).plan).balizadora.comparacao
  assert.equal(comparacao.situacao, 'pior')
  assert.equal((await api(`/api/trainings/${todos[0].id}/complete`, { method: 'POST', cookie, body: { difficulty: 6, balizadoraCentesimos: 10 } })).status, 400)
  // Teste incompleto (competição): a 2ª tentativa vai para o próximo treino em até 7 dias; depois, distância menor
  const teste = todos.find((t) => t.plano.diaDeTeste) ?? (() => {
    const t = todos.find((x) => !x.plano.balizadora && x.date > daysFromToday(10))
    const partesDoTeste = [{ parte: 'teste', titulo: 'Teste de 400 m', texto: '400 m CR · o mais rápido que conseguir', metros: 400, minutos: 7 }]
    db.prepare('UPDATE trainings SET plan = ?, parts = ? WHERE id = ?').run(JSON.stringify({ ...t.plano, diaDeTeste: true, tipoDeTeste: 'periodizacao' }), JSON.stringify(partesDoTeste), t.id)
    return { ...t, partes: partesDoTeste }
  })()
  assert.equal((await api(`/api/trainings/${teste.id}/complete`, { method: 'POST', cookie, body: { difficulty: 9, reason: 'respiracao', nonstop: false } })).status, 200)
  todos = planos()
  const segunda = todos.find((t) => t.plano.tentativa === 2)
  assert.ok(segunda && segunda.date > teste.date && segunda.date <= new Date(Date.parse(teste.date) + 7 * 864e5).toISOString().slice(0, 10))
  assert.equal((await api(`/api/trainings/${segunda.id}/complete`, { method: 'POST', cookie, body: { difficulty: 9, reason: 'respiracao', nonstop: false } })).status, 200)
  const terceira = planos().find((t) => t.plano.tentativa === 3)
  assert.ok(terceira)
  assert.match(terceira.partes.find((p) => p.parte === 'teste').texto, /^200 m/)
  db.close()
})

test('pedidos, preferências e revisões (DEC-C58 a C60, C62, C68, C72, C75, C85, C95)', async () => {
  const { tempoIncoerente } = await import('./swimming.js')
  const anteriores = [{ distance: 400, time_hundredths: 36000 }, { distance: 100, time_hundredths: 8000 }]
  assert.match(tempoIncoerente(anteriores, 400, 28000), /mais rápido que o seu melhor/)
  assert.match(tempoIncoerente(anteriores, 200, 15000), /mais rápido que o do seu 100 m/)
  assert.equal(tempoIncoerente(anteriores, 200, 17500), null)

  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions', 'tests', 'block_reviews', 'plan_reviews', 'load_layers', 'temporary_adaptations', 'plan_changes']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, strokes: ['crawl', 'costas', 'peito'], reported400Hundredths: 36000 })
  // Tempo incoerente (C59): pede confirmação
  await api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 36000, date: daysFromToday(-2), confirmar: true } })
  const t1 = await api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 20000, date: daysFromToday(-1) } })
  assert.equal(t1.status, 409)
  assert.equal(t1.body.code, 'TEMPO_INCOERENTE')
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(80), events: [{ distance: 200, stroke: 'costas', goalHundredths: null }], distance: 200, stroke: 'costas' } } })
  await api('/api/trainings/generate', { method: 'POST', cookie })
  // Estilos da preparação (C95): peito contribui pouco; retirar tira o peito dos próximos treinos
  let prep = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(prep.estilos.find((e) => e.estilo === 'peito').contribui, 'pouco')
  assert.equal(prep.estilos.find((e) => e.estilo === 'costas').contribui, 'prova')
  prep = (await api('/api/preparations/current/styles', { method: 'PATCH', cookie, body: { estilos: ['costas'] } })).body.preparation
  assert.equal(prep.estilos.find((e) => e.estilo === 'peito').treina, false)
  const principais = db.prepare('SELECT parts FROM trainings WHERE user_id = ? AND date >= ?').all(user.id, daysFromToday(0))
    .flatMap((t) => JSON.parse(t.parts)).filter((p) => p.parte === 'principal').map((p) => p.texto).join('\n')
  assert.doesNotMatch(principais, /\bPE\b/)
  // Prioridades (C58, C72): guardadas, com a compatibilidade
  const pr = (await api('/api/athlete-profile/priorities', { method: 'PUT', cookie, body: { prioridades: ['tecnica', 'velocidade'] } })).body
  assert.deepEqual(pr.prioridades, ['tecnica', 'velocidade'])
  assert.ok(pr.opcoes.every((o) => ['compativel', 'parcial', 'incompativel'].includes(o.classe)))
  assert.equal((await api('/api/athlete-profile/priorities', { method: 'PUT', cookie, body: { prioridades: ['voar'] } })).status, 400)
  // Pedido de treino mais leve (C60): proposta, depois confirma
  const proximo = db.prepare('SELECT id FROM trainings WHERE user_id = ? AND date >= ? AND completed_at IS NULL ORDER BY date').get(user.id, daysFromToday(0))
  let r = await api(`/api/trainings/${proximo.id}/ajuste`, { method: 'POST', cookie, body: { direcao: 'leve', motivo: 'pouco_tempo' } })
  assert.equal(r.body.aplicado, false)
  assert.match(r.body.proposta, /25% menor/)
  assert.equal((await api(`/api/trainings/${proximo.id}/ajuste`, { method: 'POST', cookie, body: { direcao: 'leve', motivo: 'dor' } })).body.code, 'SAUDE')
  r = await api(`/api/trainings/${proximo.id}/ajuste`, { method: 'POST', cookie, body: { direcao: 'leve', motivo: 'pouco_tempo', confirmar: true } })
  assert.equal(r.body.aplicado, true)
  assert.equal((await api(`/api/trainings/${proximo.id}/ajuste`, { method: 'POST', cookie, body: { direcao: 'forte', motivo: 'quero_desafio' } })).status, 409, 'um pedido por treino')
  // Revisão (C62, C68): adaptações repetidas -> sugere; aceita: carga um passo abaixo, com resumo; camada de redução (C85)
  for (let i = 0; i < 3; i++) db.prepare("INSERT INTO temporary_adaptations (user_id, tipo, dados, treinos_restantes, created_at, ended_at) VALUES (?, 'foco_respiracao', '{}', 0, ?, ?)").run(user.id, new Date().toISOString(), new Date().toISOString())
  let rev = (await api('/api/plan-review', { cookie })).body
  assert.match(rev.revisao.motivo, /adaptações/)
  r = await api(`/api/plan-review/${rev.revisao.id}`, { method: 'POST', cookie, body: { aceitar: true } })
  assert.equal(r.body.status, 'aceita')
  assert.ok(r.body.resumo.oQueMudou && r.body.resumo.porQue && r.body.resumo.efeito)
  rev = (await api('/api/plan-review', { cookie })).body
  assert.equal(rev.revisao.status, 'aceita')
  assert.equal(rev.reducoes.length, 1)
  db.close()
})

test('feitas em parte (DEC-C40, C46, C48, C77, C80, C86, C109)', async () => {
  const { avaliarBloco } = await import('./avaliacaoDoBloco.js')
  const { loadRules } = await import('./series/regras.js')
  const { generateTrainings } = await import('./generator.js')
  const { loadLibrary } = await import('./series/index.js')
  const regras = loadRules()
  const dia = (n) => `2026-01-${String(n).padStart(2, '0')}`
  const pesados = Array.from({ length: 10 }, (_, i) => ({ date: dia(i + 1), concluido: true, nota: 9, esforcoEsperado: 6, partes: [{ parte: 'principal', metros: 1000, minutos: 30 }] }))
  // C48: experiente com bloco pesado -> investigar antes de reduzir
  assert.equal(avaliarBloco({ regras, nivel: 'avancado', subnivel: 'avancado1', inicio: dia(1), fim: dia(28), treinos: pesados }).ajuste, 0)
  assert.equal(avaliarBloco({ regras, nivel: 'intermediario', subnivel: 'intermediario1', inicio: dia(1), fim: dia(28), treinos: pesados }).ajuste, -0.1)
  // C46: treino com material fora do ritmo da evolução
  const comPe = pesados.map((t, i) => ({ ...t, nota: 6, partes: [{ parte: 'principal', metros: 1000, minutos: i >= 5 ? 20 : 30, material: i >= 5 ? ['pe_de_pato'] : [] }] }))
  assert.equal(avaliarBloco({ regras, nivel: 'intermediario', inicio: dia(1), fim: dia(28), treinos: comPe }).situacao, 'manteve')
  // C86: triatleta no máximo 3 A3 por semana
  const tri = {
    swimmingSince: 'mais_5a', recentBreak: 'nao', continuousDistance: 'mais_2000', strokes: ['crawl'], trainingDays: [0, 1, 2, 3, 4, 5, 6],
    sessionMinutes: 60, poolLength: 25, equipment: ['pe_de_pato'], injuries: '', bestStroke: 'crawl', level: 'avancado', subnivel: 'avancado1',
    time400: { hundredths: 30000 }, modalidade: 'triatlo', prova: { distancia: 1500, estilo: 'crawl' }, provas: [{ distancia: 1500, estilo: 'crawl' }],
  }
  const treinos = generateTrainings({ rules: regras, library: loadLibrary(), athlete: tri, today: '2026-11-23', periodizacao: { inicio: '2026-11-23', fim: '2027-02-20', semProva: false, provas: [], numeroInicial: 1 } })
  const porSemana = {}
  for (const t of treinos.filter((x) => x.plano.intensidade === 'A3')) {
    const s = Math.floor((Date.parse(t.date) - Date.parse('2026-11-23')) / (7 * 864e5))
    porSemana[s] = (porSemana[s] ?? 0) + 1
  }
  assert.ok(Object.values(porSemana).every((n) => n <= 3), JSON.stringify(porSemana))

  // C77: depois da prova, descanso completo deixa a semana de recuperação sem treinos
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['health_reports', 'race_evaluations', 'trainings', 'preparations', 'competitions', 'tests', 'block_reviews', 'plan_reviews', 'load_layers']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, trainingDays: [0, 1, 2, 3, 4, 5, 6], reported400Hundredths: 36000 })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(40) } } })
  db.prepare('UPDATE competitions SET date = ? WHERE user_id = ?').run(daysFromToday(-1), user.id)
  await api('/api/preparations/current', { cookie })
  assert.equal((await api('/api/preparations/current/pos-prova', { method: 'POST', cookie, body: { descanso: true } })).status, 200)
  const naSemana = db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND date >= ? AND date <= ?').get(user.id, daysFromToday(0), daysFromToday(6)).n
  assert.equal(naSemana, 0)
  assert.ok(db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND date > ?').get(user.id, daysFromToday(7)).n > 0, 'depois volta a Acumulação')
  // C80: não nadou por problema externo -> oferece um teste opcional
  const av = (await api('/api/race-evaluations', { cookie })).body.avaliacoes[0]
  const r = await api(`/api/race-evaluations/${av.id}`, { method: 'POST', cookie, body: { naoNadei: true, motivo: 'externo' } })
  assert.match(r.body.mensagem, /teste de 200 m/)
  db.close()
})

test('tempo de manutenção individual do degrau (DEC-C12): nível, fase e resposta', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['trainings', 'tests', 'level_state']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  const degrau = async () => (await api('/api/athlete-profile', { cookie })).body.degrau
  let dia = -60
  const nota = (difficulty, fase, extra = {}) => db.prepare("INSERT INTO trainings (user_id, date, title, created_at, completed_at, difficulty, parts, plan) VALUES (?, ?, 'T', 'x', ?, ?, '[]', ?)")
    .run(user.id, daysFromToday(dia++), new Date().toISOString(), difficulty, JSON.stringify({ fase, esforcoEsperado: 6, ...extra }))
  // Intermediário: 4 leves na Acumulação sobe; na Realização não sobe
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: '2a_5a', continuousDistance: '400_1000', reported400Hundredths: 42000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  const inicial = await degrau()
  for (let i = 0; i < 4; i++) nota(5, 'realizacao')
  assert.equal(await degrau(), inicial, 'Realização: mantém')
  for (let i = 0; i < 4; i++) nota(5, 'transicao')
  assert.equal(await degrau(), inicial, 'Transição: 5 treinos')
  nota(5, 'transicao')
  assert.equal(await degrau(), inicial + 1)
  // Desceu depois de subir: a próxima subida pede 2 a mais (4 + 2 na Acumulação)
  for (let i = 0; i < 3; i++) nota(9, 'acumulacao')
  assert.equal(await degrau(), inicial)
  for (let i = 0; i < 5; i++) nota(5, 'acumulacao')
  assert.equal(await degrau(), inicial)
  nota(5, 'acumulacao')
  assert.equal(await degrau(), inicial + 1)
  // Avançado: 6 leves e pelo menos 1 microteste fácil
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(user.id)
  await saveProfile(cookie, { ...sampleProfile, swimmingSince: 'mais_5a', continuousDistance: 'mais_2000', reported400Hundredths: 30000 })
  db.prepare('UPDATE tests SET date = ? WHERE user_id = ?').run(daysFromToday(-90), user.id)
  dia = -60
  const ini = await degrau()
  for (let i = 0; i < 6; i++) nota(5, 'acumulacao')
  assert.equal(await degrau(), ini, 'sem microteste fácil não sobe')
  nota(4, 'acumulacao', { microteste: { tipo: 'saida', segundos: 5 } })
  assert.equal(await degrau(), Math.min(3, ini + 1))
  db.close()
})

test('avaliarBloco: evoluiu, manteve, sobrecarga e sem dados', async () => {
  const { avaliarBloco } = await import('./avaliacaoDoBloco.js')
  const { loadRules } = await import('./series/regras.js')
  const regras = loadRules()
  const dia = (n) => `2026-01-${String(n).padStart(2, '0')}`
  const treino = (n, nota, segPorMetro = 2) => ({ date: dia(n), concluido: nota !== null, nota, esforcoEsperado: 6, partes: [{ parte: 'principal', metros: 1000, minutos: (1000 * segPorMetro) / 60 }] })
  const base = { regras, nivel: 'intermediario', inicio: dia(1), fim: dia(28) }
  const normais = Array.from({ length: 10 }, (_, i) => treino(i + 1, 6))
  assert.equal(avaliarBloco({ ...base, treinos: normais }).situacao, 'manteve')
  // ritmo 5% mais rápido no fim
  const maisRapido = normais.map((t, i) => (i >= 5 ? treino(i + 1, 6, 1.9) : t))
  assert.equal(avaliarBloco({ ...base, treinos: maisRapido }).situacao, 'evoluiu')
  assert.equal(avaliarBloco({ ...base, nivel: 'avancado', treinos: maisRapido }).situacao, 'manteve', 'avançado: pelos testes')
  // teste mais rápido que o melhor de antes
  const testes = [{ distance: 400, stroke: 'crawl', hundredths: 36000, date: '2025-12-01' }, { distance: 400, stroke: 'crawl', hundredths: 35500, date: dia(20) }]
  const r = avaliarBloco({ ...base, nivel: 'avancado', treinos: normais, testes })
  assert.equal(r.situacao, 'evoluiu')
  assert.equal(r.ajuste, 0.1)
  // poucos feitos
  const faltou = normais.map((t, i) => (i < 5 ? treino(i + 1, null) : t))
  assert.equal(avaliarBloco({ ...base, treinos: faltou }).situacao, 'sobrecarga')
  assert.equal(avaliarBloco({ ...base, treinos: normais.slice(0, 4) }).situacao, 'semDados')
  assert.equal(avaliarBloco({ ...base, treinos: normais.map((t) => ({ ...t, nota: 8 })) }).ajuste, -0.1)
  // O ajuste entra na carga do próximo bloco, dentro dos limites
  const { generateTrainings } = await import('./generator.js')
  const { loadLibrary } = await import('./series/index.js')
  const atleta = {
    swimmingSince: 'mais_5a', recentBreak: 'nao', continuousDistance: 'mais_2000', strokes: ['crawl'], trainingDays: [1, 3, 5],
    sessionMinutes: 60, poolLength: 25, equipment: [], injuries: '', bestStroke: 'crawl', level: 'intermediario', time400: { hundredths: 36000 },
  }
  const carga = (ajusteDoBloco) => generateTrainings({ rules: regras, library: loadLibrary(), athlete: atleta, today: '2026-11-24', dias: 7, ajusteDoBloco, random: () => 0.5 })[0].plano.cargaDoAtleta
  assert.equal(carga(-0.1), 0.9)
  assert.equal(carga(0.1), 1.1)
  assert.equal(carga(0.5), 1.1, 'até o máximo')
})

test('prova adiada ou antecipada (DEC-C02, C03): o feito fica e o resto é remontado de hoje até a nova data', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api(`/api/preparations?today=${daysFromToday(-28)}`, { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Primeira', date: daysFromToday(70) } } })
  db.prepare('UPDATE preparations SET created_at = ? WHERE user_id = ?').run(`${daysFromToday(-28)}T10:00:00Z`, user.id)
  await api(`/api/trainings/generate?today=${daysFromToday(-28)}`, { method: 'POST', cookie })
  db.prepare("UPDATE trainings SET completed_at = '2026-01-01T00:00:00Z', difficulty = 5 WHERE user_id = ? AND date < ?").run(user.id, daysFromToday(0))
  const feitos = db.prepare('SELECT id FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL').all(user.id).length
  // Antecipada: nova prova daqui a 5 semanas, continuando a preparação
  const r = await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', continuar: true, competition: { ...sampleCompetition, name: 'Antecipada', date: daysFromToday(35) } } })
  assert.equal(r.status, 201)
  assert.equal(db.prepare('SELECT replan_from FROM preparations WHERE user_id = ? ORDER BY id DESC').get(user.id).replan_from, daysFromToday(0))
  await api('/api/trainings/generate', { method: 'POST', cookie })
  assert.equal(db.prepare('SELECT id FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL').all(user.id).length, feitos, 'o feito fica')
  const futuros = db.prepare('SELECT date, plan FROM trainings WHERE user_id = ? AND date >= ? ORDER BY date').all(user.id, daysFromToday(0)).map((t) => ({ date: t.date, ...JSON.parse(t.plan) }))
  assert.ok(futuros.length > 0 && futuros.at(-1).date <= daysFromToday(35))
  assert.equal(futuros.at(-1).fase, 'realizacao')
  db.close()
})

test('viabilidade da meta (DEC-L15 L15.10 item 3): compatível, desafiadora ou pouco compatível pela melhora por semana', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['tests', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  // 100 m crawl em 1:20; prova de 100 m crawl daqui a 10 semanas
  await api('/api/tests', { method: 'POST', cookie, body: { distance: 100, timeHundredths: 8000, date: daysFromToday(-1), stroke: 'crawl', poolLength: 25, confirmar: true } })
  const classe = async (metaHundredths) => {
    db.prepare('DELETE FROM preparations WHERE user_id = ?').run(user.id)
    db.prepare('DELETE FROM competitions WHERE user_id = ?').run(user.id)
    await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(70), events: [{ distance: 100, stroke: 'crawl', goalHundredths: metaHundredths }] } } })
    return (await api('/api/preparations/current', { cookie })).body.preparation.viabilidade?.classe
  }
  assert.equal(await classe(7900), 'compativel') // 1,25% em 10 semanas = 0,125%/semana
  assert.equal(await classe(7700), 'desafiadora') // 3,75% = 0,375%/semana
  assert.equal(await classe(7200), 'pouco_compativel') // 10% = 1%/semana
  // Faixas pela evolução já mostrada (usuário, 2026-12-06): 1:24 há 8 semanas → 1:20 = 0,6%/semana, x 0,7 =
  // compatível até 0,42%, desafiadora até 0,67% (folga do Avançado 1). O tempo da anamnese não conta.
  db.prepare("INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, stroke) VALUES (?, 100, 8400, ?, ?, 'crawl')").run(user.id, daysFromToday(-57), new Date().toISOString())
  assert.equal(await classe(7700), 'compativel')
  assert.equal(await classe(7500), 'desafiadora') // 6,25% = 0,625%/semana
  assert.equal(await classe(7400), 'pouco_compativel') // 7,5% = 0,75%/semana
  assert.equal(await classe(7200), 'pouco_compativel')
  assert.equal((await api('/api/preparations/current', { cookie })).body.preparation.viabilidade.evolucaoPorSemana, 0.6)
  db.close()
})

test('trocar a meta da prova (PATCH /api/competitions/:id/goal): a viabilidade e o RP seguem a meta nova', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['tests', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/tests', { method: 'POST', cookie, body: { distance: 100, timeHundredths: 8000, date: daysFromToday(-1), stroke: 'crawl', poolLength: 25, confirmar: true } })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, date: daysFromToday(70), events: [{ distance: 100, stroke: 'crawl', goalHundredths: 7200 }] } } })
  let prep = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(prep.viabilidade.classe, 'pouco_compativel')
  const r = await api(`/api/competitions/${prep.competition.id}/goal`, { method: 'PATCH', cookie, body: { goalHundredths: 7900 } })
  assert.equal(r.status, 200)
  assert.equal(r.body.competition.events[0].goalHundredths, 7900)
  prep = (await api('/api/preparations/current', { cookie })).body.preparation
  assert.equal(prep.viabilidade.classe, 'compativel')
  // Meta absurda: recusada
  assert.equal((await api(`/api/competitions/${prep.competition.id}/goal`, { method: 'PATCH', cookie, body: { goalHundredths: 1000 } })).status, 400)
  db.close()
})

test('teste já feito na preparação não volta ao refazer (DEC-L16); "Tempo curto" com menos de 21 dias (DEC-L17)', async () => {
  const cookie = await userFor('periodizacao')
  const { user } = (await api('/api/auth/me', { cookie })).body
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  for (const t of ['tests', 'trainings', 'preparations', 'competitions']) db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).run(user.id)
  await saveProfile(cookie, { ...sampleProfile, reported400Hundredths: 36000 })
  await api('/api/tests', { method: 'POST', cookie, body: { distance: 400, timeHundredths: 36000, date: daysFromToday(-1), stroke: 'crawl', poolLength: 25, confirmar: true } })
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', withTest: true, competition: { ...sampleCompetition, date: daysFromToday(70) } } })
  const gerar = async () => (await api('/api/trainings/generate', { method: 'POST', cookie })).body.trainings
  const temTeste = (ts) => ts.some((t) => t.partes.some((p) => p.parte === 'teste'))
  assert.equal(temTeste(await gerar()), true)
  // O atleta fez o teste: refazer os treinos não marca outro
  db.prepare(`UPDATE trainings SET completed_at = '2026-01-01T00:00:00Z' WHERE user_id = ? AND parts LIKE '%"parte":"teste"%'`).run(user.id)
  assert.equal(temTeste(await gerar()), false)
  // Tempo curto: prova daqui a 15 dias
  await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'competir', competition: { ...sampleCompetition, name: 'Logo ali', date: daysFromToday(15) } } })
  assert.equal((await api('/api/preparations/current', { cookie })).body.preparation.tempoCurto, true)
  db.close()
})

test('nova periodização recomeça do Treino 1, mesmo com treinos dos próximos dias já marcados como feitos', async () => {
  // (reusa um usuário: o cadastro tem limite por hora; começa sem treinos nem preparações)
  const cookie = await userFor('feedback')
  await saveProfile(cookie)
  const { DatabaseSync } = await import('node:sqlite')
  const db = new DatabaseSync(join(dir, 'test.db'))
  const { user: eu } = (await api('/api/auth/me', { cookie })).body
  db.prepare('DELETE FROM trainings WHERE user_id = ?').run(eu.id)
  db.prepare('DELETE FROM preparations WHERE user_id = ?').run(eu.id)
  db.close()
  const hoje = daysFromToday(0)
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })).status, 201)
  assert.equal((await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })).status, 201)
  const antes = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings
  let feitos = 0
  for (const t of antes.slice(0, 4)) if ((await api(`/api/trainings/${t.id}/complete`, { method: 'POST', cookie, body: { difficulty: 5 } })).status === 200) feitos++
  assert.ok(feitos >= 1)
  // Gerar de novo na mesma preparação (readaptar): continua a contagem
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const mesma = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings.filter((t) => !t.completedAt)
  assert.equal(mesma[0].title, `Treino ${feitos + 1}`)
  // Nova periodização: recomeça do 1
  assert.equal((await api('/api/preparations', { method: 'POST', cookie, body: { goal: 'saude' } })).status, 201)
  await api(`/api/trainings/generate?today=${hoje}`, { method: 'POST', cookie })
  const nova = (await api(`/api/trainings/upcoming?today=${hoje}`, { cookie })).body.trainings.filter((t) => !t.completedAt)
  assert.equal(nova[0].title, 'Treino 1')
})
