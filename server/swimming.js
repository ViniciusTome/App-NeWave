// Rotas de dados de natação: testes de tempo e treinos (agendados e realizados).
// Todas exigem login e só enxergam os dados do próprio usuário.
import { HttpError, readJson, sendJson } from './http.js'
import { strokeMeters } from './generator.js'

// Testes aceitos (DEC-L32 item 3 e DEC-C53): só 50, 100, 200 e 400 m. Os antigos de 25, 800 e 1.500 m
// continuam no histórico, mas não entram mais no registro
export const TEST_DISTANCES = [50, 100, 200, 400]
// Estilo do teste (DEC-L04): o crawl é o de sempre; os outros entram na tabela de pontos do nível
export const TEST_STROKES = ['crawl', 'costas', 'peito', 'borboleta', 'medley']
export const TEST_POOLS = [25, 50]
const MAX_TIME_HUNDREDTHS = 2 * 60 * 60 * 100 // 2 horas
const MAX_SECTION_LENGTH = 2000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_UPCOMING = 50
// Feedback ao concluir: dificuldade da série principal de 1 (muito fácil) a 10 (muito
// difícil); a partir de 8, o motivo (o mesmo de server/series/regras.json, "feedback")
export const FEEDBACK = { motivoAPartirDe: 8, motivos: ['respiracao', 'forca'] }

// Aceita só datas reais (ex.: recusa 2026-02-30), a partir de 1900.
function isRealDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  if (Number.isNaN(time)) return false
  return new Date(time).toISOString().slice(0, 10) === value && value >= '1900-01-01'
}

// Datas de algo que já aconteceu: até amanhã (folga para fuso horário
// diferente entre aparelho e servidor).
function isValidDate(value) {
  return isRealDate(value) && Date.parse(`${value}T00:00:00Z`) <= Date.now() + DAY_MS
}

// "Hoje" no fuso do aparelho do atleta, enviado pelo front em ?today=AAAA-MM-DD.
// Sem esse dado (ou se vier inválido), usa a data do servidor em UTC.
function readToday(url) {
  const today = url.searchParams.get('today')
  return isRealDate(today) ? today : new Date().toISOString().slice(0, 10)
}

const optionalText = (value) => (typeof value === 'string' ? value.trim() : '')

const publicTest = (row) => ({
  id: row.id,
  distance: row.distance,
  timeHundredths: row.time_hundredths,
  date: row.date,
  // "anamnese" = o tempo que o atleta informou na anamnese
  origin: row.origin ?? 'teste',
  stroke: row.stroke ?? 'crawl',
  poolLength: row.pool_length ?? null,
})

const publicTraining = (row) => ({
  id: row.id,
  date: row.date,
  title: row.title,
  warmUp: row.warm_up,
  speed: row.speed,
  mainSeries: row.main_series,
  release: row.release,
  notes: row.notes,
  completed: row.completed_at !== null,
  // Treinos gerados: as partes, na ordem (aquecimento, velocidade, ...)
  partes: row.parts ? JSON.parse(row.parts) : null,
  // Feedback do atleta ao concluir (null quando não respondeu)
  difficulty: row.difficulty ?? null,
  difficultyReason: row.difficulty_reason ?? null,
  // O atleta disse que não fez (falta)
  missed: Boolean(row.missed_at),
})

// { difficulty?, reason? } do "Concluir treino"
function readFeedback(body) {
  // Nado contínuo: conseguiu nadar sem parar? (true / false; sem a pergunta, null)
  if (body.nonstop !== undefined && body.nonstop !== null && typeof body.nonstop !== 'boolean') {
    throw new HttpError(400, 'Diga se conseguiu nadar o contínuo sem parar.')
  }
  const nonstop = typeof body.nonstop === 'boolean' ? body.nonstop : null
  // Sem parar: foi fácil, mediano ou difícil? (pendência 8; opcional)
  const f = body.continuoFacilidade
  if (f !== undefined && f !== null && !FACILIDADES.includes(f)) throw new HttpError(400, 'Diga se o nado contínuo foi fácil, mediano ou difícil.')
  const facilidade = nonstop === true && f ? f : null
  if (body.difficulty === undefined || body.difficulty === null) return { difficulty: null, reason: null, nonstop, facilidade }
  const { difficulty, reason } = body
  if (!Number.isInteger(difficulty) || difficulty < 1 || difficulty > 10) {
    throw new HttpError(400, 'Diga de 1 a 10 como foi a série principal.')
  }
  if (difficulty < FEEDBACK.motivoAPartirDe) return { difficulty, reason: null, nonstop, facilidade }
  if (!FEEDBACK.motivos.includes(reason)) {
    throw new HttpError(400, 'Conte se foi difícil pela respiração ou pela força.')
  }
  return { difficulty, reason, nonstop, facilidade }
}
const FACILIDADES = ['facil', 'mediano', 'dificil']

// Tempo incoerente com os testes anteriores do mesmo estilo (DEC-C59): mesma distância, mais de 15% mais
// rápido ou 25% mais lento que o melhor; ou o ritmo de uma distância maior mais rápido que o de uma menor
// (ou o contrário, com folga de 3%). Devolve o motivo ou null.
export function tempoIncoerente(anteriores, distance, hundredths) {
  const porCem = (d, t) => t / (d / 100)
  const mesma = anteriores.filter((t) => t.distance === distance).map((t) => t.time_hundredths)
  if (mesma.length) {
    const melhor = Math.min(...mesma)
    if (hundredths < melhor * 0.85) return 'Esse tempo é bem mais rápido que o seu melhor nessa distância.'
    if (hundredths > melhor * 1.25) return 'Esse tempo é bem mais lento que o seu melhor nessa distância.'
  }
  const ritmo = porCem(distance, hundredths)
  for (const t of anteriores.filter((x) => x.distance !== distance)) {
    const outro = porCem(t.distance, t.time_hundredths)
    if (distance > t.distance && ritmo < outro * 0.97) return `O ritmo desse ${distance} m está mais rápido que o do seu ${t.distance} m.`
    if (distance < t.distance && ritmo > outro * 1.03) return `O ritmo desse ${distance} m está mais lento que o do seu ${t.distance} m.`
  }
  return null
}

function parseId(value) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(404, 'Não encontrado.')
  return id
}

// ---------- Resumo dos treinos (Desempenho) ----------

const addDaysIso = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const metrosDe = (row) => {
  try {
    return (row.parts ? JSON.parse(row.parts) : []).reduce((t, p) => t + (p.metros ?? 0), 0)
  } catch {
    return 0
  }
}
const media = (lista) => (lista.length ? Math.round((lista.reduce((t, x) => t + x, 0) / lista.length) * 10) / 10 : null)

// Resumo de todos os treinos juntos, ao longo do tempo. `rows` = os treinos do atleta (com
// date, completed_at, missed_at, difficulty, difficulty_reason, parts); `today` = AAAA-MM-DD.
// - notas: a média das notas da série principal nas últimas 4 semanas e nas 4 antes;
// - motivos: nos últimos 10 treinos com nota, quantas vezes faltou ar / faltou força;
// - semana: metros planejados e nadados na semana (de segunda a domingo);
// - frequencia: nos últimos 30 dias, treinos feitos e faltas (dos que já passaram);
// - estilos: % dos metros de cada estilo, no que foi nadado nas últimas 4 semanas e no que está
//   planejado para as próximas 4 (`melhorEstilo` = o "ME" dos treinos antigos, sem o cálculo).
export function trainingSummary(rows, today, melhorEstilo = null) {
  const comNota = rows.filter((r) => r.completed_at && Number.isInteger(r.difficulty)).sort((a, b) => (a.date < b.date ? 1 : -1))
  const entre = (de, ate) => comNota.filter((r) => r.date > de && r.date <= ate).map((r) => r.difficulty)
  const recentes = entre(addDaysIso(today, -28), today)
  const anteriores = entre(addDaysIso(today, -56), addDaysIso(today, -28))
  const ultimos = comNota.slice(0, 10)
  const diaDaSemana = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7
  const segunda = addDaysIso(today, -diaDaSemana)
  const domingo = addDaysIso(segunda, 6)
  const daSemana = rows.filter((r) => r.date >= segunda && r.date <= domingo)
  const passados = rows.filter((r) => r.date > addDaysIso(today, -30) && (r.date < today || r.completed_at))
  return {
    notas: { recentes: media(recentes), treinosRecentes: recentes.length, anteriores: media(anteriores), treinosAnteriores: anteriores.length },
    motivos: {
      treinos: ultimos.length,
      respiracao: ultimos.filter((r) => r.difficulty_reason === 'respiracao').length,
      forca: ultimos.filter((r) => r.difficulty_reason === 'forca').length,
    },
    semana: {
      inicio: segunda,
      fim: domingo,
      planejado: daSemana.reduce((t, r) => t + metrosDe(r), 0),
      nadado: daSemana.filter((r) => r.completed_at).reduce((t, r) => t + metrosDe(r), 0),
      treinos: daSemana.length,
      feitos: daSemana.filter((r) => r.completed_at).length,
    },
    frequencia: {
      dias: 30,
      treinos: passados.length,
      feitos: passados.filter((r) => r.completed_at).length,
      faltas: passados.filter((r) => !r.completed_at).length,
    },
    estilos: {
      nadado: porcentagemDosEstilos(rows.filter((r) => r.completed_at && r.date > addDaysIso(today, -28) && r.date <= today), melhorEstilo),
      planejado: porcentagemDosEstilos(rows.filter((r) => !r.completed_at && !r.missed_at && r.date >= today && r.date < addDaysIso(today, 28)), melhorEstilo),
    },
  }
}

// { metros, porEstilo: { crawl: 52, peito: 30, ... } } (% inteiros) dos treinos
function porcentagemDosEstilos(rows, melhorEstilo) {
  const metros = {}
  for (const row of rows) {
    let partes = []
    try {
      partes = row.parts ? JSON.parse(row.parts) : []
    } catch {
      partes = []
    }
    for (const p of partes) {
      const daParte = p.estilos ?? strokeMeters(p.texto, p.metros ?? 0, melhorEstilo)
      for (const [e, m] of Object.entries(daParte)) metros[e] = (metros[e] ?? 0) + m
    }
  }
  const total = Object.values(metros).reduce((t, m) => t + m, 0)
  if (total === 0) return { metros: 0, porEstilo: {} }
  return { metros: total, porEstilo: Object.fromEntries(Object.entries(metros).map(([e, m]) => [e, Math.round((m * 100) / total)])) }
}

export function createSwimmingRoutes({
  db, requireUser, onTrainingCompleted = () => 0, onTimesChanged = () => 0, plannedTest = () => null,
  onAbsencesChanged = () => 0, askAboutLastDays = 21,
}) {
  const listTests = db.prepare(`
    SELECT id, distance, time_hundredths, date, origin, stroke, pool_length FROM tests
    WHERE user_id = ? ORDER BY date, id
  `)
  const insertTest = db.prepare(`
    INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, stroke, pool_length)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  const deleteTest = db.prepare('DELETE FROM tests WHERE id = ? AND user_id = ?')
  const findTest = db.prepare('SELECT time_hundredths, origin FROM tests WHERE id = ? AND user_id = ?')
  // Apagou o tempo que veio da anamnese: ele sai também do perfil (a evolução manda)
  const clearReported = db.prepare(`
    UPDATE athlete_profiles SET reported_400_hundredths = NULL WHERE user_id = ? AND reported_400_hundredths = ?
  `)

  const TRAINING_COLUMNS =
    'id, date, title, warm_up, speed, main_series, release, notes, completed_at, parts, difficulty, difficulty_reason, missed_at'
  // Histórico: treinos concluídos e treinos cuja data já passou
  const listHistory = db.prepare(`
    SELECT ${TRAINING_COLUMNS} FROM trainings
    WHERE user_id = ? AND (completed_at IS NOT NULL OR date < ?)
    ORDER BY date DESC, id DESC LIMIT ?
  `)
  // Próximos: ainda não concluídos, de hoje em diante (o carrossel da Home)
  const listUpcoming = db.prepare(`
    SELECT ${TRAINING_COLUMNS} FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ?
    ORDER BY date, id LIMIT ?
  `)
  const findTraining = db.prepare(`SELECT ${TRAINING_COLUMNS} FROM trainings WHERE id = ? AND user_id = ?`)
  // Página Treinos/Periodização: todos os treinos, com a fase de cada um
  const listPeriodization = db.prepare(`
    SELECT ${TRAINING_COLUMNS}, plan FROM trainings WHERE user_id = ? ORDER BY date, id LIMIT 500
  `)
  // Os treinos de uma periodização (preparação); a atual = a mais recente
  const listOfPreparation = db.prepare(`
    SELECT ${TRAINING_COLUMNS}, plan FROM trainings WHERE user_id = ? AND preparation_id = ? ORDER BY date, id LIMIT 500
  `)
  const latestPreparation = db.prepare('SELECT id FROM preparations WHERE user_id = ? ORDER BY id DESC LIMIT 1')
  // Sem resposta: passou da data, não foi concluído nem marcado como falta
  const listPending = db.prepare(`
    SELECT ${TRAINING_COLUMNS} FROM trainings
    WHERE user_id = ? AND date < ? AND date >= ? AND completed_at IS NULL AND missed_at IS NULL
    ORDER BY date, id LIMIT 20
  `)
  const markMissed = db.prepare(`
    UPDATE trainings SET missed_at = ? WHERE id = ? AND user_id = ? AND completed_at IS NULL AND missed_at IS NULL AND date < ?
  `)
  const insertTraining = db.prepare(`
    INSERT INTO trainings
      (user_id, date, title, warm_up, speed, main_series, release, notes, created_at, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  // Resumo (Desempenho): os treinos das últimas 8 semanas até o fim desta semana
  const bestStrokeOf = db.prepare('SELECT best_stroke, strokes FROM athlete_profiles WHERE user_id = ?')
  const listForSummary = db.prepare(`
    SELECT date, completed_at, missed_at, difficulty, difficulty_reason, parts FROM trainings
    WHERE user_id = ? AND date >= ? AND date <= ?
  `)
  // (concluído tira a falta: o treino nunca fica concluído e falta juntos, DEC-L43)
  const completeTraining = db.prepare(`
    UPDATE trainings SET completed_at = ?, difficulty = ?, difficulty_reason = ?, nonstop_ok = ?, continuo_facilidade = ?, missed_at = NULL
    WHERE id = ? AND user_id = ? AND completed_at IS NULL
  `)

  return {
    // GET /api/trainings/summary?today=AAAA-MM-DD -> resumo dos treinos ao longo do tempo
    getTrainingSummary(req, res) {
      const user = requireUser(req)
      const today = readToday(new URL(req.url, 'http://localhost'))
      const rows = listForSummary.all(user.id, addDaysIso(today, -56), addDaysIso(today, 28))
      const perfil = bestStrokeOf.get(user.id)
      const summary = trainingSummary(rows, today, perfil?.best_stroke ?? null)
      // Os estilos que o atleta marcou na anamnese (para mostrar todos, mesmo com 0%)
      summary.estilos.daAnamnese = perfil ? JSON.parse(perfil.strokes) : []
      sendJson(res, 200, { summary })
    },

    // GET /api/tests -> todos os testes do usuário, do mais antigo ao mais novo
    getTests(req, res) {
      const user = requireUser(req)
      sendJson(res, 200, { tests: listTests.all(user.id).map(publicTest) })
    },

    // POST /api/tests  { distance, timeHundredths, date, stroke?, poolLength? }
    // (sem estilo: crawl; sem piscina: não informada)
    async createTest(req, res) {
      const user = requireUser(req)
      const { distance, timeHundredths, date, stroke = 'crawl', poolLength = null, confirmar = false } = await readJson(req)
      if (!TEST_STROKES.includes(stroke)) throw new HttpError(400, 'Escolha o estilo do teste.')
      if (poolLength !== null && !TEST_POOLS.includes(poolLength)) throw new HttpError(400, 'Escolha a piscina do teste (25 ou 50 m).')

      if (!TEST_DISTANCES.includes(distance)) {
        throw new HttpError(400, `Escolha uma distância válida (${TEST_DISTANCES.join(', ')} m).`)
      }
      if (
        !Number.isSafeInteger(timeHundredths) ||
        timeHundredths <= 0 ||
        timeHundredths > MAX_TIME_HUNDREDTHS
      ) {
        throw new HttpError(400, 'Informe um tempo válido.')
      }
      if (!isValidDate(date)) {
        throw new HttpError(400, 'Informe uma data válida, que não esteja no futuro.')
      }

      // Tempo fora do coerente (DEC-C59): pede confirmação antes de salvar (pode ter sido erro de digitação)
      if (confirmar !== true) {
        const problema = tempoIncoerente(db.prepare('SELECT distance, time_hundredths FROM tests WHERE user_id = ? AND stroke = ?').all(user.id, stroke), distance, timeHundredths)
        if (problema) throw new HttpError(409, `${problema} Confira se o tempo e a distância estão certos (os testes precisam ser cronometrados).`, {}, 'TEMPO_INCOERENTE')
      }
      const id = insertTest.run(user.id, distance, timeHundredths, date, new Date().toISOString(), stroke, poolLength)
        .lastInsertRowid
      // Teste novo: os treinos que ainda não foram feitos ganham os tempos novos (cd, ritmo; o 400
      // estimado e os estilos também vêm dos testes de 50, 100 e 200 m: DEC-L32). Teste de 400 m de
      // crawl com um teste planejado: o app pergunta se ele vai fazer.
      const de400Crawl = distance === 400 && stroke === 'crawl'
      const treinosAtualizados = onTimesChanged(user.id)
      const testePlanejado = de400Crawl ? plannedTest(user.id) : null
      sendJson(res, 201, {
        test: { id: Number(id), distance, timeHundredths, date, origin: 'teste', stroke, poolLength },
        treinosAtualizados,
        testePlanejado,
      })
    },

    // DELETE /api/tests/:id
    removeTest(req, res, { id }) {
      const user = requireUser(req)
      // Filtrar pelo usuário impede apagar o teste de outra pessoa
      const teste = findTest.get(parseId(id), user.id)
      if (deleteTest.run(parseId(id), user.id).changes === 0) {
        throw new HttpError(404, 'Teste não encontrado.')
      }
      if (teste?.origin === 'anamnese') clearReported.run(user.id, teste.time_hundredths)
      onTimesChanged(user.id) // sem esse teste, os tempos podem mudar
      res.writeHead(204, { 'Cache-Control': 'no-store' })
      res.end()
    },

    // GET /api/trainings?limit=10&today=AAAA-MM-DD -> histórico, do mais recente:
    // treinos concluídos e os que passaram da data sem serem feitos (completed: false)
    getTrainings(req, res) {
      const user = requireUser(req)
      const url = new URL(req.url, 'http://localhost')
      const requested = Number(url.searchParams.get('limit') ?? 10)
      const limit = Number.isInteger(requested) ? Math.min(Math.max(requested, 1), 50) : 10
      const trainings = listHistory.all(user.id, readToday(url), limit)
      sendJson(res, 200, { trainings: trainings.map(publicTraining) })
    },

    // GET /api/trainings/periodization?preparationId=N -> os treinos da periodização (do mais
    // antigo ao mais novo) com a fase, a intensidade da principal, a metragem e o tempo de cada
    // um. Sem preparationId: a atual (a preparação mais recente); sem preparação, todos.
    // O plano interno continua guardado: só sai o que a página mostra.
    getPeriodization(req, res) {
      const user = requireUser(req)
      const pedido = new URL(req.url, 'http://localhost').searchParams.get('preparationId')
      const preparationId = pedido ? parseId(pedido) : latestPreparation.get(user.id)?.id ?? null
      const rows = preparationId ? listOfPreparation.all(user.id, preparationId) : listPeriodization.all(user.id)
      const trainings = rows.map((row) => {
        const plano = row.plan ? JSON.parse(row.plan) : null
        const partes = row.parts ? JSON.parse(row.parts) : []
        return {
          ...publicTraining(row),
          periodizacao: plano && {
            fase: plano.fase ?? null,
            etapa: plano.etapa ?? null,
            nomeDaEtapa: plano.nomeDaEtapa ?? null,
            intensidade: plano.intensidade ?? null,
            diaDeTeste: Boolean(plano.diaDeTeste),
          },
          metros: partes.reduce((s, p) => s + (p.metros ?? 0), 0),
          // (com o tempo morto das trocas entre as partes, guardado no plano)
          minutos: partes.reduce((s, p) => s + (p.minutos ?? 0), 0) + (plano?.minutosDeTroca ?? 0),
        }
      })
      sendJson(res, 200, { trainings })
    },

    // GET /api/trainings/upcoming?today=AAAA-MM-DD -> treinos agendados de hoje em diante,
    // ainda não concluídos, do mais próximo ao mais distante
    getUpcomingTrainings(req, res) {
      const user = requireUser(req)
      const today = readToday(new URL(req.url, 'http://localhost'))
      const trainings = listUpcoming.all(user.id, today, MAX_UPCOMING)
      sendJson(res, 200, { trainings: trainings.map(publicTraining) })
    },

    // POST /api/trainings/:id/complete -> marca o treino como realizado
    // GET /api/trainings/pending?today=AAAA-MM-DD -> treinos que passaram da data sem
    // resposta (dos últimos dias): o app pergunta se o atleta fez ou não
    getPendingTrainings(req, res) {
      const user = requireUser(req)
      const today = readToday(new URL(req.url, 'http://localhost'))
      const desde = new Date(Date.parse(`${today}T12:00:00Z`) - askAboutLastDays * DAY_MS).toISOString().slice(0, 10)
      // (confere as faltas antes: sem resposta também é falta, provisória)
      const maisLeves = onAbsencesChanged(user.id, today)
      sendJson(res, 200, { trainings: listPending.all(user.id, today, desde).map(publicTraining), maisLeves })
    },

    // POST /api/trainings/:id/missed?today=AAAA-MM-DD -> o atleta não fez esse treino.
    // Muitas faltas deixam os próximos treinos mais leves (só as intensidades).
    missTraining(req, res, { id }) {
      const user = requireUser(req)
      const today = readToday(new URL(req.url, 'http://localhost'))
      const trainingId = parseId(id)
      if (markMissed.run(new Date().toISOString(), trainingId, user.id, today).changes === 0) {
        if (!findTraining.get(trainingId, user.id)) throw new HttpError(404, 'Treino não encontrado.')
        throw new HttpError(409, 'Esse treino não pode ser marcado como falta.')
      }
      const maisLeves = onAbsencesChanged(user.id, today)
      sendJson(res, 200, { training: publicTraining(findTraining.get(trainingId, user.id)), maisLeves })
    },

    // POST /api/trainings/:id/complete  { difficulty?: 1-10, reason?: 'respiracao' | 'forca' }
    async completeTraining(req, res, { id }) {
      const user = requireUser(req)
      const trainingId = parseId(id)
      const comCorpo = (req.headers['content-type'] ?? '').toLowerCase().startsWith('application/json')
      const corpo = comCorpo ? await readJson(req) : {}
      const { difficulty, reason, nonstop, facilidade } = readFeedback(corpo)
      // Série balizadora (DEC-C51): o tempo médio das repetições (centésimos; 50, 100, 150 m...), se o atleta anotou
      const balizadora = corpo.balizadoraCentesimos === undefined || corpo.balizadoraCentesimos === null ? null : Number(corpo.balizadoraCentesimos)
      if (balizadora !== null && (!Number.isInteger(balizadora) || balizadora < 1500 || balizadora > 60000)) {
        throw new HttpError(400, 'Informe o tempo médio das repetições (entre 15" e 10\').')
      }
      if (completeTraining.run(new Date().toISOString(), difficulty, reason, nonstop === null ? null : Number(nonstop), facilidade, trainingId, user.id).changes === 0) {
        // Filtrar pelo usuário impede concluir o treino de outra pessoa
        if (!findTraining.get(trainingId, user.id)) throw new HttpError(404, 'Treino não encontrado.')
        throw new HttpError(409, 'Esse treino já foi concluído.')
      }
      if (balizadora !== null) {
        const row = db.prepare('SELECT plan FROM trainings WHERE id = ? AND user_id = ?').get(trainingId, user.id)
        const plano = row?.plan ? JSON.parse(row.plan) : null
        if (plano?.balizadora) {
          db.prepare('UPDATE trainings SET plan = ? WHERE id = ? AND user_id = ?')
            .run(JSON.stringify({ ...plano, balizadora: { ...plano.balizadora, resultado: balizadora } }), trainingId, user.id)
        }
      }
      // "Fiz" num treino sem resposta desfaz a falta (e o alívio, se a regra deixou de valer);
      // um treino mais leve feito conta para o fim do alívio
      onAbsencesChanged(user.id, readToday(new URL(req.url, 'http://localhost')))
      // 3 treinos seguidos fora do esperado: os próximos treinos são refeitos
      const reformulados = difficulty !== null || nonstop !== null ? onTrainingCompleted(user.id) : 0
      sendJson(res, 200, { training: publicTraining(findTraining.get(trainingId, user.id)), reformulados })
    },

    // POST /api/trainings  { date, title?, warmUp?, speed?, mainSeries?, release?, notes? }
    // Registra um treino já realizado (data até hoje). Treino agendado só vem do gerador
    // (DEC-L31 item 4: o agendamento à mão saiu).
    async createTraining(req, res) {
      const user = requireUser(req)
      const body = await readJson(req)
      if (!isValidDate(body.date)) {
        throw new HttpError(400, 'Informe uma data válida, que não esteja no futuro.')
      }

      const fields = {
        title: optionalText(body.title),
        warmUp: optionalText(body.warmUp),
        speed: optionalText(body.speed),
        mainSeries: optionalText(body.mainSeries),
        release: optionalText(body.release),
        notes: optionalText(body.notes),
      }

      if (fields.title.length > 100) throw new HttpError(400, 'O título pode ter até 100 caracteres.')
      if (Object.values(fields).some((text) => text.length > MAX_SECTION_LENGTH)) {
        throw new HttpError(400, `Cada parte do treino pode ter até ${MAX_SECTION_LENGTH} caracteres.`)
      }
      if (!fields.warmUp && !fields.speed && !fields.mainSeries && !fields.release) {
        throw new HttpError(400, 'Preencha pelo menos uma parte do treino.')
      }

      const now = new Date().toISOString()
      const id = insertTraining.run(
        user.id,
        body.date,
        fields.title,
        fields.warmUp,
        fields.speed,
        fields.mainSeries,
        fields.release,
        fields.notes,
        now,
        now,
      ).lastInsertRowid

      sendJson(res, 201, {
        training: { id: Number(id), date: body.date, ...fields, completed: true },
      })
    },
  }
}
