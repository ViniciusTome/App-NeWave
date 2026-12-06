// Anamnese do atleta, calendário de competições e preparação (prova alvo).
// É a base do botão "Gerar treinos": as respostas ficam guardadas para o atleta
// não repetir tudo, e a prova alvo é escolhida a cada vez que ele gera treinos.
import { HttpError, readJson, sendJson } from './http.js'
import { DEFAULT_400, trocarContinuo, applyFocus, refreshTimes as reRender, feedbackAdjustment, generateTrainings, inConditioning, intensitiesOf, legacyFields, lightenTraining, prepareAthlete, refreshTimes, rescaleTraining, restoreIntensities, seriesUsadas, testSeriesDistance } from './generator.js'
import { comPeDePatoNaPrincipal } from './geradorNovo/treino.js'
import { degrauInicial, estimarDistancia, fatorDoEstiloPeloTeste, timeTable } from './series/regras.js'
import { avaliarBloco } from './avaliacaoDoBloco.js'
import { aquecimentoDaProva } from './semanaDaProva.js'
import { ajusteDoPePelosMicrotestes, resultadoDoMicroteste } from './microtestes.js'
import { MODELOS, nomeDaProva, podeUsarEspecifico, validarProva, validarProvas } from './especifico/index.js'

const DAY_MS = 24 * 60 * 60 * 1000
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

// Opções aceitas em cada pergunta. As mesmas chaves estão em src/utils/athlete.js.
export const OPTIONS = {
  swimmingSince: ['menos_6m', '6m_2a', '2a_5a', 'mais_5a'],
  // Faixas da DEC-L21. Respostas antigas que o formulário não mostra mais: '1_6m' (antes de dividir
  // em 1 a 3 e 4 a 6 meses; vale como 1 a 3) e 'mais_6m' (antes das faixas de 6 meses a 2 anos; vale como 6 meses a 1 ano)
  recentBreak: ['nao', 'menos_1m', '1_3m', '4_6m', '6m_1a', '1_2a', 'mais_2a', 'mais_6m', '1_6m'],
  continuousDistance: ['ate_50', '50_100', '100_200', '200_400', '400_1000', '1000_2000', 'mais_2000'],
  strokes: ['crawl', 'costas', 'peito', 'borboleta'],
  sessionMinutes: [30, 40, 45, 50, 60, 75, 90, 120],
  poolLength: [25, 50],
  equipment: ['pe_de_pato', 'palmar', 'prancha', 'pull_buoy', 'snorkel', 'paraquedas'],
  modality: ['triatlo', 'maratona_aquatica', 'piscina_25', 'piscina_50'],
  priority: ['A', 'B', 'C'],
  goal: ['competir', 'condicionamento', 'saude', 'misto'],
}

const MIN_400 = 3 * 60 * 100 // 3 minutos
const MAX_400 = 30 * 60 * 100 // 30 minutos
const MAX_COMPETITION_DAYS = 2 * 366 // até dois anos à frente

// ---------- Nível do atleta (DEC-L04) ----------

// O nível não é perguntado: é calculado a partir de respostas objetivas e dos tempos.
// Pontos: sem parar 0–6; há quanto tempo nada 0–3; tempo 0–8 pelo melhor teste
// (50/100/200/400 m, qualquer estilo da tabela). Total 9 sem tempo, 17 com tempo.
const POINTS = {
  continuousDistance: {
    ate_50: 0, '50_100': 1, '100_200': 2, '200_400': 3, '400_1000': 4, '1000_2000': 5, mais_2000: 6,
  },
  swimmingSince: { menos_6m: 0, '6m_2a': 1, '2a_5a': 2, mais_5a: 3 },
}
const MAX_POINTS = { continuousDistance: 6, swimmingSince: 3, tempo: 8 }

// Tabela de pontos do tempo (piscina de 25 m), em segundos: os limites de 2, 4, 6 e 8 pontos
// e o de Elite. [0 pts se >= l[0]; 2 se >= l[1]; 4 se >= l[2]; 6 se >= l[3]; 8 abaixo; Elite < l[4]].
// O tempo exato do limite fica na faixa de baixo (ex.: 1'06" crawl = 6 pontos).
const m = (min, seg) => min * 60 + seg
export const LEVEL_TIME_TABLE = {
  crawl: { 50: [55, 46, 37, 30, 26], 100: [m(2, 0), m(1, 40), m(1, 20), m(1, 6), 58], 200: [m(4, 15), m(3, 35), m(2, 50), m(2, 20), m(2, 5)], 400: [m(9, 0), m(7, 30), m(6, 0), m(5, 0), m(4, 30)] },
  borboleta: { 50: [58, 49, 39, 32, 28], 100: [m(2, 7), m(1, 46), m(1, 25), m(1, 10), m(1, 1)], 200: [m(4, 30), m(3, 48), m(3, 0), m(2, 28), m(2, 12)] },
  costas: { 50: [m(1, 1), 51, 41, 33, 29], 100: [m(2, 12), m(1, 50), m(1, 28), m(1, 13), m(1, 4)], 200: [m(4, 41), m(3, 57), m(3, 7), m(2, 34), m(2, 18)] },
  peito: { 50: [m(1, 7), 56, 45, 36, 31], 100: [m(2, 25), m(2, 1), m(1, 37), m(1, 20), m(1, 10)], 200: [m(5, 9), m(4, 20), m(3, 26), m(2, 49), m(2, 31)] },
  medley: { 100: [m(2, 13), m(1, 51), m(1, 29), m(1, 13), m(1, 4)], 200: [m(4, 43), m(3, 59), m(3, 9), m(2, 35), m(2, 19)], 400: [m(9, 59), m(8, 20), m(6, 40), m(5, 33), m(5, 0)] },
}
// Para classificar, o tempo de piscina de 50 m tem desconto de 2,5% (item 9)
const DESCONTO_PISCINA_50 = 0.025

// Pontos e Elite de um teste ({ distance, stroke, hundredths, poolLength }); null se não está na tabela
export function testLevelPoints({ distance, stroke = 'crawl', hundredths, poolLength = null }) {
  const limites = LEVEL_TIME_TABLE[stroke]?.[distance]
  if (!limites || !hundredths) return null
  // (medley de 100 m só existe em piscina de 25 m)
  if (stroke === 'medley' && distance === 100 && poolLength === 50) return null
  const segundos = (hundredths / 100) * (poolLength === 50 ? 1 - DESCONTO_PISCINA_50 : 1)
  const pontos = segundos >= limites[0] ? 0 : segundos >= limites[1] ? 2 : segundos >= limites[2] ? 4 : segundos >= limites[3] ? 6 : 8
  return { pontos, elite: segundos < limites[4] }
}

// Para treinar (ritmos, AC, saídas), vale a piscina em que o atleta treina (item 9): teste em
// piscina de 25 m e treino em 50 m soma 2,5%; teste em 50 m e treino em 25 m desconta 2,5%.
// (piscina do teste não informada: considera a mesma do treino)
export function forTrainingPool(time400, poolLength) {
  if (!time400?.poolLength || !poolLength || time400.poolLength === poolLength) return time400
  const fator = poolLength === 50 ? 1 + DESCONTO_PISCINA_50 : 1 - DESCONTO_PISCINA_50
  return { ...time400, hundredths: Math.round(time400.hundredths * fator), hundredthsNoTeste: time400.hundredths }
}

// Oito subníveis dentro dos três níveis (o treino continua pelas regras do nível)
export const SUBLEVELS = ['iniciante1', 'iniciante2', 'intermediario1', 'intermediario2', 'intermediario3', 'avancado1', 'avancado2', 'elite']
const SUBLEVEL_LIMITS = [0.2, 0.35, 0.47, 0.59, 0.7, 0.85] // I1 < 20% · I2 < 35% · Int1 < 47% · Int2 < 59% · Int3 < 70% · Av1 < 85% · Av2
const levelOfSublevel = (sub) => (sub.startsWith('iniciante') ? 'iniciante' : sub.startsWith('intermediario') ? 'intermediario' : 'avancado')
const idx = (sub) => SUBLEVELS.indexOf(sub)

// Tempo parado que deixa em readaptação, e quantos subníveis desce (DEC-L21 item 1)
const READAPTACAO = ['1_3m', '4_6m', '1_6m', '6m_1a', 'mais_6m', '1_2a', 'mais_2a']
const SUBNIVEIS_A_DESCER = { '6m_1a': 1, mais_6m: 1, '1_2a': 2, mais_2a: 2 }

// `tests` = todos os tempos do atleta ({ distance, stroke, hundredths, poolLength }), incluindo o
// 400 m informado (`time400`). `provaAlvo` = distância da prova alvo (velocista: 50 ou 100 m).
export const breakStartsReadaptation = (recentBreak) => READAPTACAO.includes(recentBreak)

export function computeLevel(profile, time400, opcoes = {}) {
  const { tests = [], provaAlvo = null } = opcoes
  const tempos = [...tests]
  if (time400 && !tempos.some((t) => t.distance === 400 && (t.stroke ?? 'crawl') === 'crawl' && t.hundredths === time400.hundredths)) {
    tempos.push({ distance: 400, stroke: 'crawl', hundredths: time400.hundredths, poolLength: null })
  }
  const pontuados = tempos.map(testLevelPoints).filter(Boolean)
  const comTempo = pontuados.length > 0
  let points = POINTS.continuousDistance[profile.continuousDistance] + POINTS.swimmingSince[profile.swimmingSince]
  let max = MAX_POINTS.continuousDistance + MAX_POINTS.swimmingSince
  if (comTempo) {
    points += Math.max(...pontuados.map((p) => p.pontos))
    max += MAX_POINTS.tempo
  }
  const ratio = points / max
  let i = SUBLEVEL_LIMITS.findIndex((l) => ratio < l)
  if (i === -1) i = idx('avancado2')

  // Requisitos (item 5)
  // Teto pela distância sem parar (usuário, 2026-12-05): até 50 m → Iniciante 1; de 50 a 200 m → até Iniciante 2;
  // de 200 a 400 m → até Intermediário 1; mais de 400 m → sem teto (os pontos decidem)
  const semParar = profile.continuousDistance
  const maisDe50 = semParar !== 'ate_50'
  const maisDe200 = ['200_400', '400_1000', '1000_2000', 'mais_2000'].includes(semParar)
  const maisDe400 = ['400_1000', '1000_2000', 'mais_2000'].includes(semParar)
  // Velocista: tem teste de 50 ou 100 m, ou a prova alvo é de 50 ou 100 m
  const testeCurto = tempos.some((t) => [50, 100].includes(t.distance) && testLevelPoints(t))
  const velocista = testeCurto || [50, 100].includes(provaAlvo)
  if (velocista && testeCurto) {
    // Com teste de 50/100 m: chega a intermediário ou avançado sem o mínimo sem parar
  } else {
    // (o velocista sem teste segue a mesma tabela)
    if (!maisDe50) i = Math.min(i, idx('iniciante1'))
    if (!maisDe200) i = Math.min(i, idx('iniciante2'))
    if (!maisDe400) i = Math.min(i, idx('intermediario1'))
  }
  if (!comTempo) i = Math.min(i, idx('intermediario3')) // sem nenhum tempo: teto no Intermediário 3 (Avançado exige teste)
  // Elite: Avançado 2 + tempo de elite em alguma distância
  if (i === idx('avancado2') && pontuados.some((p) => p.elite)) i = idx('elite')

  // Reclassificação (DEC-C42, C57): subir de subnível só quando o atleta aceita a sugestão. `teto` = o
  // subnível confirmado; o calculado acima dele é a evidência (fica em `semTeto`)
  const semTeto = SUBLEVELS[i]
  if (opcoes.teto && idx(opcoes.teto) >= 0 && i > idx(opcoes.teto)) i = idx(opcoes.teto)

  // Parada (DEC-L21 item 1): de 1 a 6 meses, readaptação; 6 meses a 1 ano, readaptação e um
  // subnível abaixo; mais de 1 ano, dois abaixo (piso no Iniciante 1; o Elite desce a partir do Avançado 2)
  const returning = READAPTACAO.includes(profile.recentBreak)
  const antesDaParada = SUBLEVELS[i]
  // (o que ele já recuperou pelos treinos, quem já tinha o nível antes da parada: `recuperados`)
  const desce = Math.max(0, (SUBNIVEIS_A_DESCER[profile.recentBreak] ?? 0) - (opcoes.recuperados ?? 0))
  if (desce) i = Math.max(0, Math.min(i, idx('avancado2')) - desce)
  const subnivel = SUBLEVELS[i]
  const level = levelOfSublevel(subnivel)
  return {
    level,
    subnivel,
    returning,
    // Intermediário 1 substitui o "recém-intermediário" (descanso por intensidade, como o iniciante)
    recemIntermediario: subnivel === 'intermediario1',
    nivelAntesDaParada: levelOfSublevel(antesDaParada),
    // (para a reclassificação: o subnível antes da parada, o calculado sem o teto e os pontos)
    subnivelAntesDaParada: antesDaParada,
    semTeto,
    pontos: points,
    pontosMaximos: max,
  }
}

// ---------- Validação ----------

function isRealDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value
}

// Competição: de ontem (folga de fuso) até dois anos à frente
function isValidCompetitionDate(value) {
  if (!isRealDate(value)) return false
  const time = Date.parse(`${value}T00:00:00Z`)
  return time >= Date.now() - 2 * DAY_MS && time <= Date.now() + MAX_COMPETITION_DAYS * DAY_MS
}

function readToday(req) {
  const today = new URL(req.url, 'http://localhost').searchParams.get('today')
  return isRealDate(today) ? today : new Date().toISOString().slice(0, 10)
}

const ONLY_ONE_TARGET = 'Só a prova alvo é a principal: escolha a prova alvo em "Gerar treinos".'
const IS_TARGET = 'Essa é a sua prova alvo. Para trocar, use "Gerar treinos".'

const oneOf = (list, value, message) => {
  if (!list.includes(value)) throw new HttpError(400, message)
  return value
}

// Lista sem repetidos, só com opções válidas
function listOf(list, value, { min = 0, message }) {
  if (!Array.isArray(value) || value.some((item) => !list.includes(item))) {
    throw new HttpError(400, message)
  }
  const unique = list.filter((item) => value.includes(item)) // mantém a ordem das opções
  if (unique.length < min) throw new HttpError(400, message)
  return unique
}

function validateProfile(body) {
  const injuries = typeof body.injuries === 'string' ? body.injuries.trim() : ''
  if (injuries.length > 500) throw new HttpError(400, 'Descreva as lesões em até 500 caracteres.')

  let reported400 = null
  if (body.reported400Hundredths !== null && body.reported400Hundredths !== undefined) {
    reported400 = body.reported400Hundredths
    if (!Number.isSafeInteger(reported400) || reported400 < MIN_400 || reported400 > MAX_400) {
      throw new HttpError(400, 'Informe um tempo nos 400 m entre 3 e 30 minutos.')
    }
  }

  return {
    swimmingSince: oneOf(OPTIONS.swimmingSince, body.swimmingSince, 'Diga há quanto tempo você nada.'),
    recentBreak: oneOf(OPTIONS.recentBreak, body.recentBreak, 'Diga se ficou parado recentemente.'),
    continuousDistance: oneOf(
      OPTIONS.continuousDistance,
      body.continuousDistance,
      'Diga quanto você nada sem parar.',
    ),
    strokes: listOf(OPTIONS.strokes, body.strokes, { min: 1, message: 'Escolha pelo menos um estilo.' }),
    trainingDays: listOf([0, 1, 2, 3, 4, 5, 6], body.trainingDays, {
      min: 1,
      message: 'Escolha pelo menos um dia de treino.',
    }),
    sessionMinutes: oneOf(OPTIONS.sessionMinutes, body.sessionMinutes, 'Escolha quanto tempo tem por treino.'),
    poolLength: oneOf(OPTIONS.poolLength, body.poolLength, 'Escolha o tamanho da piscina.'),
    // (o pé de pato de peito saiu do app: quem tinha marcado continua salvando sem ele)
    equipment: listOf(OPTIONS.equipment, (body.equipment ?? []).filter((m) => m !== 'pe_de_pato_peito'), { message: 'Material inválido.' }),
    injuries,
    reported400Hundredths: reported400,
    bestStroke: validateBestStroke(body),
    secondStroke: validateSecondStroke(body),
    otherTimes: validateOtherTimes(body.otherTimes),
  }
}

// Outros tempos da anamnese (DEC-L04 item 8), opcionais: as distâncias e estilos da tabela de
// pontos do nível. Vários por distância (ex.: 200 m crawl e 200 m borboleta), um por distância e estilo.
// (o 400 m de crawl é a pergunta principal; medley não tem 50 m; costas, peito e borboleta não têm 400 m)
const OTHER_TIME_STROKES = ['crawl', 'costas', 'peito', 'borboleta', 'medley']
export const OTHER_TIME_OPTIONS = {
  50: ['crawl', 'costas', 'peito', 'borboleta'],
  100: OTHER_TIME_STROKES,
  200: OTHER_TIME_STROKES,
  400: ['medley'],
}
function validateOtherTimes(lista) {
  if (lista === undefined || lista === null) return null // (sem o campo: não mexe nos tempos)
  if (!Array.isArray(lista) || lista.length > 15) throw new HttpError(400, 'Tempos inválidos.')
  const vistos = new Set()
  return lista.map((t) => {
    const estilos = OTHER_TIME_OPTIONS[t?.distance]
    if (!estilos) throw new HttpError(400, 'Informe tempos de 50, 100, 200 ou 400 m.')
    if (!estilos.includes(t.stroke)) throw new HttpError(400, `Esse estilo não vale para os ${t.distance} m.`)
    const chave = `${t.distance}|${t.stroke}`
    if (vistos.has(chave)) throw new HttpError(400, `O tempo de ${t.distance} m ${t.stroke} apareceu duas vezes.`)
    vistos.add(chave)
    // De 30 centésimos por metro (15" nos 50 m) a 4,5 segundos por metro
    if (!Number.isSafeInteger(t.hundredths) || t.hundredths < t.distance * 30 || t.hundredths > t.distance * 450) {
      throw new HttpError(400, `Informe um tempo válido nos ${t.distance} m.`)
    }
    return { distance: t.distance, stroke: t.stroke, hundredths: t.hundredths }
  })
}

// Melhor estilo: um dos estilos (borboleta, costas, peito) que o atleta marcou.
// Quem só nada crawl não tem melhor estilo (null).
const BEST_STROKE_OPTIONS = ['borboleta', 'costas', 'peito']

function validateBestStroke(body) {
  const marcados = Array.isArray(body.strokes) ? BEST_STROKE_OPTIONS.filter((s) => body.strokes.includes(s)) : []
  if (marcados.length === 0) {
    if (body.bestStroke !== null && body.bestStroke !== undefined) {
      throw new HttpError(400, 'Só escolha o melhor estilo se nadar borboleta, costas ou peito.')
    }
    return null
  }
  if (!marcados.includes(body.bestStroke)) {
    throw new HttpError(400, 'Escolha o seu melhor estilo entre os que você nada (borboleta, costas ou peito).')
  }
  return body.bestStroke
}

// Segundo estilo (usuário, 2026-12-04), entre borboleta, costas e peito, sem o melhor:
// - nada 2 deles: o que não é o melhor (não precisa escolher);
// - nada os 3 (medley): escolhe; o que sobra é o pior estilo (worstStroke, calculado);
// - nada 1 ou nenhum: não tem.
function validateSecondStroke(body) {
  const marcados = Array.isArray(body.strokes) ? BEST_STROKE_OPTIONS.filter((s) => body.strokes.includes(s)) : []
  const resto = marcados.filter((s) => s !== body.bestStroke)
  if (resto.length === 0) return null
  if (resto.length === 1) return resto[0]
  if (!resto.includes(body.secondStroke)) throw new HttpError(400, 'Escolha o seu segundo estilo.')
  return body.secondStroke
}

// Pior estilo: só quem nada os três (borboleta, costas e peito) tem — o que não é nem o melhor nem o segundo
export const worstStrokeOf = ({ strokes, bestStroke, secondStroke }) => {
  const marcados = BEST_STROKE_OPTIONS.filter((s) => (strokes ?? []).includes(s))
  if (marcados.length < 3 || !bestStroke || !secondStroke) return null
  return marcados.find((s) => s !== bestStroke && s !== secondStroke) ?? null
}

function validateCompetition(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (name.length < 2 || name.length > 100) {
    throw new HttpError(400, 'Dê um nome para a competição (até 100 caracteres).')
  }
  if (!isValidCompetitionDate(body.date)) {
    throw new HttpError(400, 'Informe a data da competição, de hoje até dois anos à frente.')
  }
  const modality = oneOf(OPTIONS.modality, body.modality, 'Escolha a modalidade da competição.')
  // As provas que vai nadar (distância, estilo e meta opcional); a 1ª é a principal
  const { provas, erro } = validarProvas({ modality, events: body.events, distance: body.distance, stroke: body.stroke, goalHundredths: body.goalHundredths })
  if (erro) throw new HttpError(400, erro)
  const prova = provas[0]

  return {
    name,
    date: body.date,
    modality,
    // Nome das provas (ex.: "100 m livre, 200 m livre"), para as telas e as regras que leem o texto
    event: provas.map((p) => nomeDaProva({ modality, ...p })).join(', '),
    events: provas,
    distance: prova.distance,
    stroke: prova.stroke,
    goalHundredths: prova.goalHundredths,
    // Sem escolher: C (não muda o treino). A e B: na semana da prova o volume diminui
    priority: oneOf(OPTIONS.priority, body.priority ?? 'C', 'Escolha a prioridade A, B ou C.'),
  }
}

// ---------- Formato das respostas ----------

const publicProfile = (row) => ({
  swimmingSince: row.swimming_since,
  recentBreak: row.recent_break,
  recentBreakDate: row.recent_break_date ?? null,
  parq: row.parq_date ? { sim: row.parq_yes === 1, data: row.parq_date } : null,
  continuousDistance: row.continuous_distance,
  strokes: JSON.parse(row.strokes),
  trainingDays: JSON.parse(row.training_days),
  sessionMinutes: row.session_minutes,
  poolLength: row.pool_length,
  equipment: JSON.parse(row.equipment).filter((m) => m !== 'pe_de_pato_peito'),
  injuries: row.injuries,
  reported400Hundredths: row.reported_400_hundredths,
  bestStroke: row.best_stroke,
  secondStroke: row.second_stroke ?? null,
  worstStroke: worstStrokeOf({ strokes: JSON.parse(row.strokes), bestStroke: row.best_stroke, secondStroke: row.second_stroke }),
  updatedAt: row.updated_at,
})

const publicCompetition = (row) => ({
  id: row.id,
  name: row.name,
  date: row.date,
  modality: row.modality,
  event: row.event,
  distance: row.distance ?? null,
  stroke: row.stroke ?? null,
  goalHundredths: row.goal_hundredths ?? null,
  // Todas as provas da competição (a 1ª é a principal)
  events: parseEvents(row),
  priority: row.priority,
})

function parseEvents(row) {
  try {
    if (row.events) return JSON.parse(row.events)
  } catch {
    // cai na prova única abaixo
  }
  return row.distance ? [{ distance: row.distance, stroke: row.stroke, goalHundredths: row.goal_hundredths ?? null }] : []
}

// Objetivo misto (condicionamento + saúde). O atleta escolhe:
// - { modo: 'dias', dias: [1, 4] }: os dias da semana de saúde (entre os dias de treino;
//   pelo menos um de cada);
// - { modo: 'alternar', condicionamento: 2, saude: 1 }: a sequência (de 1 a 3 de cada).
function validateMix(body, profileRow) {
  const dias = profileRow ? JSON.parse(profileRow.training_days) : []
  if (body?.modo === 'dias') {
    const escolhidos = [...new Set(Array.isArray(body.dias) ? body.dias : [])]
    if (escolhidos.length === 0 || escolhidos.some((d) => !dias.includes(d))) {
      throw new HttpError(400, 'Escolha os dias de saúde entre os seus dias de treino.')
    }
    if (escolhidos.length >= dias.length) throw new HttpError(400, 'Deixe pelo menos um dia para o condicionamento.')
    return { modo: 'dias', dias: escolhidos.sort() }
  }
  if (body?.modo === 'alternar') {
    const ok = (n) => Number.isInteger(n) && n >= 1 && n <= 3
    if (!ok(body.condicionamento) || !ok(body.saude)) throw new HttpError(400, 'Escolha de 1 a 3 treinos de cada para alternar.')
    return { modo: 'alternar', condicionamento: body.condicionamento, saude: body.saude }
  }
  throw new HttpError(400, 'Escolha como misturar: os dias de saúde ou alternando os treinos.')
}

function parseId(value) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id <= 0) throw new HttpError(400, 'Competição inválida.')
  return id
}

// ---------- Rotas ----------

export function createAthleteRoutes({ db, requireUser, library, rules }) {
  const findProfile = db.prepare('SELECT * FROM athlete_profiles WHERE user_id = ?')
  const upsertProfile = db.prepare(`
    INSERT INTO athlete_profiles (
      user_id, swimming_since, recent_break, continuous_distance, strokes, training_days,
      session_minutes, pool_length, equipment, injuries, reported_400_hundredths, best_stroke,
      second_stroke, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      swimming_since = excluded.swimming_since,
      recent_break = excluded.recent_break,
      continuous_distance = excluded.continuous_distance,
      strokes = excluded.strokes,
      training_days = excluded.training_days,
      session_minutes = excluded.session_minutes,
      pool_length = excluded.pool_length,
      equipment = excluded.equipment,
      injuries = excluded.injuries,
      reported_400_hundredths = excluded.reported_400_hundredths,
      best_stroke = excluded.best_stroke,
      second_stroke = excluded.second_stroke,
      updated_at = excluded.updated_at
  `)
  const setBreakDate = db.prepare('UPDATE athlete_profiles SET recent_break_date = ? WHERE user_id = ?')
  // Teste de 400 m mais recente registrado pelo atleta
  // O tempo informado na anamnese também vai para a evolução dos tempos
  const insertAnamnesisTest = db.prepare(`
    INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, origin, pool_length) VALUES (?, 400, ?, ?, ?, 'anamnese', ?)
  `)
  // O último teste de 400 m de crawl de verdade ("+ Teste"); e o último informado na anamnese
  // (os tempos de treino vêm do 400 m de crawl)
  const latest400Test = db.prepare(`
    SELECT time_hundredths, date, origin, pool_length FROM tests
    WHERE user_id = ? AND distance = 400 AND stroke = 'crawl' AND (origin IS NULL OR origin <> 'anamnese') ORDER BY date DESC, id DESC LIMIT 1
  `)
  const latest400Informed = db.prepare(`
    SELECT time_hundredths, date, pool_length FROM tests
    WHERE user_id = ? AND distance = 400 AND stroke = 'crawl' AND origin = 'anamnese' ORDER BY date DESC, id DESC LIMIT 1
  `)
  // Os outros tempos informados na anamnese (50, 100 e 200 m, com o estilo: DEC-L04 item 8):
  // o mais recente de cada distância
  const insertInformedTime = db.prepare(`
    INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, origin, stroke, pool_length)
    VALUES (?, ?, ?, ?, ?, 'anamnese', ?, ?)
  `)
  const latestInformed = db.prepare(`
    SELECT distance, stroke, time_hundredths FROM tests
    WHERE user_id = ? AND origin = 'anamnese' AND NOT (distance = 400 AND stroke = 'crawl') ORDER BY date, id
  `)
  // O mais recente de cada distância e estilo (ex.: 200 m crawl e 200 m borboleta)
  // Ritmos (DEC-L32 + DEC-L25): o tempo mais recente de cada distância e estilo (teste ou anamnese),
  // só 50, 100, 200 e 400 m
  const latestTimes = db.prepare(`
    SELECT distance, stroke, time_hundredths, pool_length FROM tests
    WHERE user_id = ? AND distance IN (50, 100, 200, 400) ORDER BY date, id
  `)
  const temposPorEstilo = (userId) => {
    const por = {}
    for (const r of latestTimes.all(userId)) {
      const estilo = r.stroke ?? 'crawl'
      por[estilo] = { ...(por[estilo] ?? {}), [r.distance]: { hundredths: r.time_hundredths, poolLength: r.pool_length ?? null } }
    }
    return por
  }

  // Degrau da tabela de percentuais (DEC-L25 itens 5 a 7) e teste fora do esperado (DEC-L32 item 4)
  const lastRegisteredTestDate = db.prepare(`
    SELECT MAX(date) AS date FROM tests WHERE user_id = ? AND (origin IS NULL OR origin <> 'anamnese')
  `)
  const pedidosPesados = db.prepare(`SELECT plan FROM trainings WHERE user_id = ? AND plan LIKE '%"motivo":"pesado"%'`)
  const notesSince = db.prepare(`
    SELECT date, difficulty, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NOT NULL AND difficulty IS NOT NULL AND date > ? ORDER BY date, id
  `)
  const lastNotes = db.prepare(`
    SELECT difficulty FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND difficulty IS NOT NULL
    ORDER BY date DESC, id DESC LIMIT ?
  `)
  const lastTwoCrawlTests = db.prepare(`
    SELECT id, distance, time_hundredths FROM tests
    WHERE user_id = ? AND stroke = 'crawl' AND distance IN (50, 100, 200, 400) AND (origin IS NULL OR origin <> 'anamnese')
    ORDER BY date DESC, id DESC LIMIT 2
  `)
  const findTestAlert = db.prepare('SELECT test_alert FROM athlete_profiles WHERE user_id = ?')
  const setTestAlert = db.prepare('UPDATE athlete_profiles SET test_alert = ? WHERE user_id = ?')
  const latestGoal = db.prepare('SELECT goal FROM preparations WHERE user_id = ? ORDER BY id DESC LIMIT 1')
  const pesadoDo = (nivel) => rules?.feedback?.pesadoAPartirDe?.[nivel] ?? rules?.feedback?.pesadoAPartirDe?.padrao ?? 8

  // Degrau atual: começa no inicial do nível a cada teste novo ou mudança de nível (DEC-L25 item 7) e anda um por vez
  // pelas notas desde então: sobe com 4 seguidos com nota até 6; desce com 3 seguidos pesados
  // (respostas do usuário, 2026-11-30); entre o piso (0) e o teto (3)
  // Também recomeça quando o nível muda: na volta de uma parada (readaptação, DEC-L21) ou na preparação
  // em que o subnível passou a outro nível
  const preparationsLevels = db.prepare('SELECT subnivel, created_at FROM preparations WHERE user_id = ? ORDER BY id')
  const nivelDoSubnivel = (sub) => (!sub ? null : sub.startsWith('iniciante') ? 'iniciante' : sub.startsWith('intermediario') ? 'intermediario' : 'avancado')
  function mudancaDeNivelEm(userId) {
    let anterior = null
    let data = null
    for (const p of preparationsLevels.all(userId)) {
      const nivel = nivelDoSubnivel(p.subnivel)
      if (nivel && anterior && nivel !== anterior) data = p.created_at.slice(0, 10)
      if (nivel) anterior = nivel
    }
    return data
  }
  // Volta ao subnível de antes da parada pelos treinos (pedido do usuário, 2026-11-30; DEC-L21 item 4):
  // quem caiu por parada já tinha o nível. A cada período bom desde a volta (sem nota pesada e sem
  // falta) sobe 1 subnível, até o de antes; período com todas as notas fáceis (desempenho muito acima)
  // sobe 2. Período: 1 semana com 4x ou mais por semana; 2 semanas com 3x; 3 semanas com 1 ou 2x.
  const doneOrMissedSince = db.prepare(`
    SELECT date, difficulty, missed_at, completed_at FROM trainings
    WHERE user_id = ? AND date >= ? AND date < ? AND (completed_at IS NOT NULL OR missed_at IS NOT NULL) ORDER BY date, id
  `)
  function recuperadosDe(userId, profile, row, today) {
    const cfg = rules?.ritmos?.voltaAoNivel
    if (!cfg || !row?.recent_break_date || !SUBNIVEIS_A_DESCER[profile.recentBreak]) return 0
    const porSemana = profile.trainingDays?.length ?? 0
    const dias = porSemana >= 4 ? cfg.diasCom4xOuMais : porSemana === 3 ? cfg.diasCom3x : cfg.diasCom1a2x
    const nivel = levelOfSublevel(computeLevel(profile, null, {}).subnivel)
    const pesado = pesadoDo(nivel)
    let recuperados = 0
    for (let inicio = row.recent_break_date; maisDias(inicio, dias) <= today; inicio = maisDias(inicio, dias)) {
      const treinos = doneOrMissedSince.all(userId, inicio, maisDias(inicio, dias))
      const notas = treinos.filter((t) => t.completed_at && Number.isInteger(t.difficulty)).map((t) => t.difficulty)
      const bom = notas.length > 0 && !treinos.some((t) => t.missed_at && !t.completed_at) && notas.every((n) => n < pesado)
      if (!bom) continue
      recuperados += notas.length >= 2 && notas.every((n) => n <= (rules.feedback?.facilAteNota ?? 3)) ? 2 : 1
    }
    return recuperados
  }

  // Degrau e alívio (pendência 17, usuário, 2026-12-06): no degrau 0, 3 pesados seguidos = Alívio 1 (mais
  // descanso); mais 2 = Alívio 2 (modo um abaixo); mais 2 = sugerir descer de nível. Os leves seguidos tiram
  // um alívio por vez antes de subir o degrau. Recomeça no teste novo, na mudança de nível e na descida aceita.
  function estadoDaCargaDe(userId, nivel) {
    const cfg = rules?.ritmos?.mudancaDeDegrau ?? {}
    const cfgAlivio = rules?.ritmos?.alivio
    const readaptacao = readaptationState(userId)
    const descido = findLevelState.get(userId)?.descido_em ?? null
    const desde = [lastRegisteredTestDate.get(userId)?.date, readaptacao.ativa ? readaptacao.desde : null, mudancaDeNivelEm(userId), descido]
      .filter(Boolean).sort().at(-1) ?? '0000-00-00'
    let degrau = degrauInicial(rules, nivel)
    let alivio = 0
    let sugerirDescer = false
    let leves = 0
    let pesados = 0
    // Tempo de manutenção individual (DEC-C12): pelo nível, pela fase e pela resposta
    let extra = 0 // a mais depois de uma subida que teve de descer
    let subiu = false
    let microFacil = false
    // Pedido de treino mais leve porque "os treinos estão pesados" (usuário, 2026-12-06): desce um passo na hora
    const pedidos = pedidosPesados.all(userId).map((r) => parsePlan(r.plan)?.pedido?.em).filter((em) => em && em > desde)
      .map((em) => ({ data: em, pedido: true }))
    const eventos = [...notesSince.all(userId, desde).map((n) => ({ ...n, data: n.date })), ...pedidos]
      .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : (a.pedido ? 1 : 0) - (b.pedido ? 1 : 0)))
    for (const { difficulty, plan, pedido } of eventos) {
      if (pedido) {
        if (degrau > 0) degrau--
        else if (cfgAlivio && alivio < 2) alivio++
        else if (cfgAlivio) sugerirDescer = true
        pesados = 0
        leves = 0
        if (subiu || alivio > 0) extra = cfg.maisDepoisDeDescer ?? 2
        subiu = false
        continue
      }
      // Microteste (DEC-C11): fácil conta em dobro para subir; difícil mantém (não sobe e não desce sozinho)
      const plano = parsePlan(plan)
      const micro = plano?.microteste ? resultadoDoMicroteste(difficulty, plano.esforcoEsperado) : null
      if (micro === 'dificil') { leves = 0; continue }
      if (micro === 'facil') microFacil = true
      pesados = difficulty >= pesadoDo(nivel) ? pesados + 1 : 0
      const limite = degrau > 0 || alivio === 0 || !cfgAlivio ? cfg.descerComTreinos ?? 3 : cfgAlivio.avancarComTreinos ?? 2
      if (pesados >= limite && (degrau > 0 || cfgAlivio)) {
        if (degrau > 0) degrau--
        else if (alivio < 2) alivio++
        else sugerirDescer = true
        pesados = 0
        leves = 0
        // (no alívio, sair pede os leves a mais, como depois de uma descida)
        if (subiu || alivio > 0) extra = cfg.maisDepoisDeDescer ?? 2
        subiu = false
        continue
      }
      // Realização e recuperação: o estímulo se mantém (não sobe)
      if ((cfg.fasesSemSubir ?? []).includes(plano?.fase)) { leves = 0; continue }
      leves = difficulty <= (cfg.subirComNotaAte ?? 6) ? leves + (micro === 'facil' ? 2 : 1) : 0
      const precisa = (nivel === 'avancado' ? cfg.subirComTreinosAvancado ?? 6 : cfg.subirComTreinos ?? 4) +
        (plano?.fase === 'transicao' ? cfg.maisNaTransicao ?? 1 : 0) + extra
      // Saindo do alívio: um passo por vez (sem pedir microteste)
      if (alivio > 0 && leves >= precisa) {
        alivio--
        sugerirDescer = false
        leves = 0
        continue
      }
      // (avançado: menos frequente e mais seletivo, com pelo menos 1 microteste fácil no caminho)
      if (leves >= precisa && (nivel !== 'avancado' || microFacil)) {
        degrau = Math.min(3, degrau + 1)
        leves = 0
        microFacil = false
        subiu = true
        extra = 0
      }
    }
    return { degrau, alivio, sugerirDescer }
  }
  const degrauAtualDe = (userId, nivel) => estadoDaCargaDe(userId, nivel).degrau
  const alivioDe = (userId, level) => (level ? estadoDaCargaDe(userId, level.level).alivio : 0)

  // Teste novo de crawl mais lento que o esperado (o estimado pelo teste anterior), além do limite do
  // objetivo (competição 3,3%; os outros 5%), E as notas já vinham pesadas (2 dos últimos 4): a carga
  // cai 5% e continua caindo 5% a cada treino pesado, até a nota voltar ao normal. Um teste sozinho
  // (um dia ruim) não muda nada. Devolve quantos treinos mudaram.
  // Nível para a estimativa entre distâncias: o Elite tem a tabela dele (usuário, 2026-12-01)
  const nivelDosRitmos = (level) => (['elite', 'intermediario3'].includes(level?.subnivel) ? level.subnivel : level?.level ?? null)

  function avaliarTeste(userId, today, nivel) {
    const cfg = rules?.ritmos?.discrepancia
    if (!cfg) return 0
    const [novo, anterior] = lastTwoCrawlTests.all(userId)
    const alerta = parseAlert(findTestAlert.get(userId)?.test_alert)
    if (!novo || !anterior || alerta?.testId === novo.id) return 0
    const esperado = estimarDistancia(rules, nivelDosRitmos(profileResponse(userId).level) ?? nivel, anterior.distance, anterior.time_hundredths / 100, novo.distance)
    const limite = latestGoal.get(userId)?.goal === 'competir' ? cfg.competicao : cfg.outros
    const maisLento = esperado && novo.time_hundredths / 100 > esperado * (1 + limite)
    const notas = lastNotes.all(userId, cfg.ultimosTreinos ?? 4).filter((t) => t.difficulty >= pesadoDo(nivel)).length
    const ativo = Boolean(maisLento && notas >= (cfg.pesadosNecessarios ?? 2))
    setTestAlert.run(JSON.stringify({ testId: novo.id, ativo, esperado, data: today }), userId)
    return ativo ? adjustLoad(userId, today, { carga: -1, passo: cfg.passo ?? 0.05, motivo: 'teste mais lento com notas pesadas' }) : 0
  }
  const parseAlert = (txt) => {
    try {
      return txt ? JSON.parse(txt) : null
    } catch {
      return null
    }
  }

  const informedTimesOf = (userId) => {
    const porProva = new Map()
    for (const r of latestInformed.all(userId)) porProva.set(`${r.distance}|${r.stroke}`, { distance: r.distance, stroke: r.stroke, hundredths: r.time_hundredths })
    return [...porProva.values()].sort((a, b) => a.distance - b.distance || OTHER_TIME_STROKES.indexOf(a.stroke) - OTHER_TIME_STROKES.indexOf(b.stroke))
  }

  const listUpcomingCompetitions = db.prepare(`
    SELECT * FROM competitions WHERE user_id = ? AND date >= ? ORDER BY date, id LIMIT 100
  `)
  const findCompetition = db.prepare('SELECT * FROM competitions WHERE id = ? AND user_id = ?')
  const insertCompetition = db.prepare(`
    INSERT INTO competitions (user_id, name, date, modality, event, distance, stroke, goal_hundredths, events, priority, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const setPriority = db.prepare('UPDATE competitions SET priority = ? WHERE id = ? AND user_id = ?')
  const setCompetitionGoal = db.prepare('UPDATE competitions SET goal_hundredths = ?, events = ? WHERE id = ? AND user_id = ?')
  // Só uma prova é a principal (A): a prova alvo. As outras que eram A viram importantes (B).
  const demoteOtherTargets = db.prepare(`UPDATE competitions SET priority = 'B' WHERE user_id = ? AND priority = 'A' AND id IS NOT ?`)
  const deleteCompetition = db.prepare('DELETE FROM competitions WHERE id = ? AND user_id = ?')

  // Gerar treinos: os agendados que ainda não foram feitos são substituídos
  const deleteUpcoming = db.prepare(
    'DELETE FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ?',
  )
  const completedDates = db.prepare(
    'SELECT DISTINCT date FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND date >= ?',
  )
  // Últimos treinos feitos com o feedback e o plano interno (para ajustar os próximos)
  const feedbackHistory = db.prepare(`
    SELECT date, difficulty, difficulty_reason, plan, nonstop_ok, continuo_facilidade FROM (
      SELECT date, id, difficulty, difficulty_reason, plan, nonstop_ok, continuo_facilidade FROM trainings
      WHERE user_id = ? AND completed_at IS NOT NULL AND plan IS NOT NULL
      ORDER BY date DESC, id DESC LIMIT 10
    ) ORDER BY date, id
  `)
  // Treinos ainda não feitos, com o plano (para reescrever com um tempo novo)
  const upcomingWithPlan = db.prepare(`
    SELECT id, parts, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND parts IS NOT NULL AND plan IS NOT NULL
  `)
  // Ritmo médio do atleta (DEC-C83): os últimos treinos concluídos
  const recentCompletedParts = db.prepare(`
    SELECT parts FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND parts IS NOT NULL
    ORDER BY date DESC, id DESC LIMIT ?`)
  const findTrainingRow = db.prepare('SELECT id, date, title, parts, plan, completed_at FROM trainings WHERE id = ? AND user_id = ?')
  const trainingNear = db.prepare(`
    SELECT parts FROM trainings WHERE user_id = ? AND parts IS NOT NULL AND date < ? ORDER BY date DESC, id DESC LIMIT 1
  `)
  const trainingAfter = db.prepare(`
    SELECT parts FROM trainings WHERE user_id = ? AND parts IS NOT NULL AND date > ? ORDER BY date, id LIMIT 1
  `)
  const replaceTraining = db.prepare(`
    UPDATE trainings SET parts = ?, plan = ?, warm_up = ?, speed = ?, main_series = ?, release = ? WHERE id = ? AND user_id = ?
  `)
  const setPlan = db.prepare('UPDATE trainings SET plan = ? WHERE id = ? AND user_id = ?')
  const trainingOnDate = db.prepare(`
    SELECT id, title, parts, plan, warm_up, speed, main_series, release, completed_at FROM trainings
    WHERE user_id = ? AND date = ? ORDER BY id LIMIT 1
  `)
  const moveTraining = db.prepare('UPDATE trainings SET date = ? WHERE id = ? AND user_id = ?')
  const swapContent = db.prepare(`
    UPDATE trainings SET title = ?, parts = ?, plan = ?, warm_up = ?, speed = ?, main_series = ?, release = ?
    WHERE id = ? AND user_id = ?
  `)
  // Treinos que já passaram, do mais recente (para contar as faltas seguidas)
  const pastTrainings = db.prepare(`
    SELECT date, completed_at, missed_at FROM trainings WHERE user_id = ? AND date < ? ORDER BY date DESC, id DESC LIMIT 30
  `)
  const lastCompleted = db.prepare('SELECT MAX(date) AS date FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL')
  const upcomingOrdered = db.prepare(`
    SELECT id, parts, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND parts IS NOT NULL AND plan IS NOT NULL
    ORDER BY date, id LIMIT ?
  `)
  const updateParts = db.prepare(`
    UPDATE trainings SET parts = ?, warm_up = ?, speed = ?, main_series = ?, release = ? WHERE id = ? AND user_id = ?
  `)
  // Data do primeiro treino do atleta (o teste de quem não tem tempo vem depois de 1 mês)
  const firstTrainingDate = db.prepare('SELECT MIN(date) AS date FROM trainings WHERE user_id = ?')
  // Último treino antes de hoje (para não repetir as séries dele no primeiro treino novo)
  const lastPartsBefore = db.prepare(
    'SELECT parts FROM trainings WHERE user_id = ? AND date < ? AND parts IS NOT NULL ORDER BY date DESC, id DESC LIMIT 1',
  )
  const insertGenerated = db.prepare(`
    INSERT INTO trainings
      (user_id, date, title, warm_up, speed, main_series, release, notes, created_at, completed_at, parts, plan, preparation_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, '', ?, NULL, ?, ?, ?)
  `)

  // Situação (DEC-L41): a nova substitui a ativa; a prova que passou encerra a preparação
  const replaceActivePreparation = db.prepare("UPDATE preparations SET status = 'substituida' WHERE user_id = ? AND status = 'ativa'")
  const closePreparation = db.prepare("UPDATE preparations SET status = 'encerrada' WHERE id = ? AND status = 'ativa'")
  // Avaliação pós-competição (DEC-C111): uma por prova e estilo da competição alvo que passou
  const insertRaceEvaluation = db.prepare(`
    INSERT OR IGNORE INTO race_evaluations (user_id, competition_id, preparation_id, distance, stroke, created_at) VALUES (?, ?, ?, ?, ?, ?)
  `)
  const pendingRaceEvaluations = db.prepare("SELECT id, distance, stroke FROM race_evaluations WHERE user_id = ? AND status = 'pendente'")
  // Pendentes que já passaram por uma periodização inteira: descartadas (DEC-C111)
  const discardOldRaceEvaluations = db.prepare(`
    UPDATE race_evaluations SET status = 'descartada'
    WHERE user_id = ? AND status = 'pendente'
      AND (SELECT COUNT(*) FROM preparations p WHERE p.user_id = race_evaluations.user_id AND p.id > race_evaluations.preparation_id) >= 1
  `)
  const setReplanFrom = db.prepare('UPDATE preparations SET replan_from = ? WHERE id = ?')
  // Dias de Acumulação já feitos na preparação (treinos concluídos em Acumulação: do 1º ao último)
  const acumulacaoFeita = db.prepare(`
    SELECT MIN(date) AS de, MAX(date) AS ate FROM trainings
    WHERE preparation_id = ? AND completed_at IS NOT NULL AND json_extract(plan, '$.fase') = 'acumulacao'
  `)
  const countOfPreparation = db.prepare('SELECT COUNT(*) AS total FROM trainings WHERE preparation_id = ?')
  const findCurrentPreparation = db.prepare(`
    SELECT * FROM preparations WHERE user_id = ? ORDER BY id DESC LIMIT 1
  `)

  // Sugestão do teste de 400 m (pendência 8, usuário, 2026-12-06): o último nado contínuo feito foi de
  // 400 m ou mais e fácil, ou de 450 m ou mais e mediano (ou fácil), e o atleta ainda está na Acumulação ou
  // no começo da Transição (o próximo treino). Uma vez por preparação; sem teste já marcado nos próximos treinos.
  const ultimoContinuo = db.prepare(`
    SELECT date, plan, nonstop_ok, continuo_facilidade FROM trainings
    WHERE user_id = ? AND completed_at IS NOT NULL AND plan LIKE '%"serieDeTeste":{%' ORDER BY date DESC, id DESC LIMIT 1
  `)
  const marcarTeste400 = db.prepare('UPDATE preparations SET teste400_sugerido = ? WHERE id = ?')
  function sugestaoDoTeste400(userId, today) {
    const cfg = rules.serieDeTeste?.sugerirTeste
    const prep = findCurrentPreparation.get(userId)
    if (!cfg || !prep || prep.teste400_sugerido) return null
    const r = ultimoContinuo.get(userId)
    const plano = r ? parsePlan(r.plan) : null
    const metros = plano?.serieDeTeste?.distancia
    if (!metros || plano.serieDeTeste.fracionado || r.nonstop_ok !== 1) return null
    const ok = (r.continuo_facilidade === 'facil' && metros >= cfg.facilAPartirDe) ||
      (['facil', 'mediano'].includes(r.continuo_facilidade) && metros >= cfg.medianoAPartirDe)
    if (!ok) return null
    const proximos = upcomingOrdered.all(userId, today, 6).map((x) => ({ id: x.id, plan: parsePlan(x.plan) }))
    if (proximos.length === 0 || proximos.some((x) => x.plan?.diaDeTeste)) return null
    const { fase, semanaDaFase } = proximos[0].plan ?? {}
    if (!(fase === 'acumulacao' || (fase === 'transicao' && (semanaDaFase ?? 1) <= cfg.semanasDaTransicao))) return null
    return { metros, facilidade: r.continuo_facilidade, treinoId: proximos[0].id }
  }

  // Distância que nada sem parar atualizada sozinha (pendência 13, usuário, 2026-12-06): o nado contínuo feito sem
  // parar, com nota até 'notaAte', numa distância acima da faixa da ficha; com 'vezes' assim (não precisam ser
  // seguidas) depois da última mudança da ficha, ela passa para a faixa dessas distâncias (a menor das 'vezes'
  // maiores). Devolve a faixa nova ou null.
  const continuosSemParar = db.prepare(`
    SELECT plan, difficulty FROM trainings
    WHERE user_id = ? AND completed_at IS NOT NULL AND nonstop_ok = 1 AND completed_at > ? AND plan LIKE '%"serieDeTeste":{%'
  `)
  const setContinuousDistance = db.prepare('UPDATE athlete_profiles SET continuous_distance = ?, updated_at = ? WHERE user_id = ?')
  const ATE_DA_FAIXA = { ate_50: 50, '50_100': 100, '100_200': 200, '200_400': 400, '400_1000': 1000, '1000_2000': 2000, mais_2000: Infinity }
  function atualizarSemParar(userId) {
    const cfg = rules.serieDeTeste?.atualizarFicha
    const row = findProfile.get(userId)
    if (!cfg || !row) return null
    const ate = ATE_DA_FAIXA[row.continuous_distance]
    const acima = continuosSemParar.all(userId, row.updated_at)
      .map((r) => ({ plano: parsePlan(r.plan), nota: r.difficulty }))
      .filter(({ plano, nota }) => plano?.serieDeTeste?.distancia > ate && !plano.serieDeTeste.fracionado && Number.isInteger(nota) && nota <= cfg.notaAte)
      .map(({ plano }) => plano.serieDeTeste.distancia)
      .sort((a, b) => b - a)
    if (acima.length < cfg.vezes) return null
    const d = acima[cfg.vezes - 1]
    const faixa = OPTIONS.continuousDistance.find((f) => d <= ATE_DA_FAIXA[f])
    setContinuousDistance.run(faixa, new Date().toISOString(), userId)
    return faixa
  }

  // Feedback rápido (pendência 6, usuário, 2026-12-06): quem nada até 50 m sem parar e marcou "muito difícil" já
  // tem o próximo treino mais fácil (não espera 3 treinos): pé de pato na principal; sem variação com pé de pato
  // (ou sem o material), os modos descem um degrau. Só o próximo treino; fácil não obriga a subir.
  function feedbackRapido(userId, today, profile, historico) {
    const cfg = rules.feedback?.rapido
    const ultimo = historico.at(-1)
    if (!cfg || !cfg.semParar.includes(profile.continuousDistance) || !Number.isInteger(ultimo?.difficulty) || ultimo.difficulty < cfg.notaAPartirDe) return 0
    const row = upcomingWithDate.all(userId, today)[0]
    if (!row) return 0
    const plano = JSON.parse(row.plan)
    if (plano.feedbackRapido === ultimo.date) return 0
    const athlete = prepareAthlete(rules, { ...atletaDe(userId), alivio: alivioDe(userId, profileResponse(userId).level) })
    let { treino, trocadas } = comPeDePatoNaPrincipal(rules, athlete, { partes: JSON.parse(row.parts), plano })
    if (!trocadas) treino = lightenTraining(rules, athlete, treino, 'degrau')
    treino.plano = { ...treino.plano, feedbackRapido: ultimo.date }
    const f = legacyFields(treino.partes)
    replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
    logChange(userId, today, 'Treino muito difícil (quem nada até 50 m sem parar)', trocadas ? 'o próximo treino tem pé de pato na série principal' : 'o próximo treino ficou mais leve')
    return 1
  }

  // ---------- Histórico do planejamento (DEC-L42) ----------
  const findOriginal = db.prepare('SELECT trainings, created_at FROM plan_originals WHERE preparation_id = ?')
  const insertOriginal = db.prepare('INSERT INTO plan_originals (preparation_id, user_id, trainings, created_at) VALUES (?, ?, ?, ?)')
  const insertChange = db.prepare(`
    INSERT INTO plan_changes (user_id, preparation_id, date, motivo, mudanca, detalhes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
  `)
  const listChanges = db.prepare('SELECT date, motivo, mudanca, created_at FROM plan_changes WHERE user_id = ? AND preparation_id = ? ORDER BY id DESC LIMIT 200')
  const trainingsOfPreparation = db.prepare(`
    SELECT date, title, parts, plan, completed_at, missed_at FROM trainings WHERE user_id = ? AND preparation_id = ? ORDER BY date, id
  `)
  // Resumo de um treino para o histórico: o que o atleta reconhece (data, fase, metros, principal)
  const resumoDoTreino = (date, title, partes, plano) => ({
    date,
    title,
    fase: plano?.fase ?? null,
    metros: (partes ?? []).reduce((t, p) => t + (p.metros ?? 0), 0),
    principal: (partes ?? []).filter((p) => p.parte === 'principal').map((p) => p.texto.split('\n')[0]).join(' + '),
  })
  // Registra uma alteração do planejamento da preparação atual
  const logChange = (userId, today, motivo, mudanca, detalhes = {}) => {
    // (sem preparação, de uma versão antiga do app: fica registrado sem ela)
    const prep = findCurrentPreparation.get(userId)
    insertChange.run(userId, prep?.id ?? null, today, motivo, mudanca, JSON.stringify(detalhes), new Date().toISOString())
  }
  const insertPreparation = db.prepare(`
    INSERT INTO preparations (user_id, goal, competition_id, model, with_test, mix, created_at, subnivel) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const setModel = db.prepare('UPDATE preparations SET model = ? WHERE id = ? AND user_id = ?')
  const preparationsWithStats = db.prepare(`
    SELECT p.id, p.goal, p.status, c.name AS competition_name, c.date AS competition_date,
      MIN(t.date) AS inicio, MAX(t.date) AS fim, COUNT(t.id) AS treinos,
      SUM(t.completed_at IS NOT NULL) AS feitos, AVG(t.difficulty) AS media
    FROM preparations p LEFT JOIN competitions c ON c.id = p.competition_id
    LEFT JOIN trainings t ON t.preparation_id = p.id AND t.user_id = p.user_id
    WHERE p.user_id = ? GROUP BY p.id ORDER BY p.id DESC LIMIT 50
  `)
  const continuePreparation = db.prepare(`
    UPDATE preparations SET goal = ?, competition_id = ?, model = ?, with_test = ?, mix = ? WHERE id = ? AND user_id = ?
  `)

  // Tempo nos 400 m: o teste registrado tem preferência sobre o tempo informado na anamnese
  function time400Of(userId, profile) {
    const test = latest400Test.get(userId)
    if (test) return { hundredths: test.time_hundredths, source: 'teste', date: test.date, poolLength: test.pool_length ?? null }
    // O tempo da anamnese (na evolução dos tempos) continua sendo "informado"
    const informado = latest400Informed.get(userId)
    if (informado) return { hundredths: informado.time_hundredths, source: 'informado', date: informado.date, poolLength: informado.pool_length ?? null }
    if (profile?.reported400Hundredths) {
      return { hundredths: profile.reported400Hundredths, source: 'informado', date: null }
    }
    return null
  }

  // Sem o 400 m de crawl: estimado pelo teste de crawl mais próximo (200, 100 ou 50 m; DEC-L32 item 2)
  function estimated400Of(userId, nivel) {
    const crawl = temposPorEstilo(userId).crawl ?? {}
    for (const d of [200, 100, 50]) {
      if (!crawl[d]) continue
      const segundos = estimarDistancia(rules, nivel, d, crawl[d].hundredths / 100, 400)
      if (segundos) return { hundredths: Math.round(segundos * 100), source: 'estimado', de: d, date: null, poolLength: crawl[d].poolLength }
    }
    return null
  }

  const profileOf = (userId) => {
    const row = findProfile.get(userId)
    return row ? publicProfile(row) : null
  }

  // Tempos que entram no nível (todos; a tabela escolhe o melhor) e a distância da prova alvo
  // da preparação atual (velocista: 50 ou 100 m)
  const levelTests = db.prepare('SELECT distance, stroke, time_hundredths, pool_length FROM tests WHERE user_id = ?')
  const targetOf = db.prepare(`
    SELECT c.distance, c.events FROM preparations p JOIN competitions c ON c.id = p.competition_id
    WHERE p.user_id = ? ORDER BY p.id DESC LIMIT 1
  `)
  const targetDistanceOf = (userId) => {
    const row = targetOf.get(userId)
    if (!row) return null
    try {
      const [principal] = row.events ? JSON.parse(row.events) : []
      return principal?.distance ?? row.distance ?? null
    } catch {
      return row.distance ?? null
    }
  }

  // ---------- PAR-Q (DEC-L37 item 4) ----------
  const setParq = db.prepare('UPDATE athlete_profiles SET parq_yes = ?, parq_date = ? WHERE user_id = ?')
  const parqValidade = () => rules?.parq?.validadeEmDias ?? 365
  // Respondido há menos de 1 ano?
  const parqEmDia = (parq, today) => Boolean(parq?.data) && maisDias(parq.data, parqValidade()) > today
  const parqState = (parq, today) => (parq
    ? { ...parq, venceEm: maisDias(parq.data, parqValidade()), emDia: parqEmDia(parq, today) }
    : { sim: null, data: null, venceEm: null, emDia: false })

  // ---------- Microtestes, balizadora e estagnação (DEC-C11, C13, C38, C47, C51) ----------
  const microtestsDone = db.prepare(`
    SELECT difficulty, plan FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND difficulty IS NOT NULL AND plan LIKE '%"microteste"%' ORDER BY date, id
  `)
  const lastBenchmark = db.prepare(`SELECT date, plan FROM trainings WHERE user_id = ? AND date < ? AND plan LIKE '%"balizadora"%' ORDER BY date DESC, id DESC LIMIT 1`)
  const lastTwoReviews = db.prepare('SELECT situacao FROM block_reviews WHERE user_id = ? ORDER BY fim DESC LIMIT 2')
  function microtestesDo(userId, today) {
    const pe = microtestsDone.all(userId).map((r) => ({ nota: r.difficulty, plano: parsePlan(r.plan) }))
      .filter((r) => r.plano?.microteste?.tipo === 'pe').map((r) => resultadoDoMicroteste(r.nota, r.plano.esforcoEsperado)).filter(Boolean)
    const estado = findLevelState.get(userId)
    const manter = estado?.preferencia === 'manter' && diasEntre(estado.preferencia_em, today) < (rules?.reclassificacao?.perguntarDeNovoEmDias ?? 84)
    const avaliacoes = lastTwoReviews.all(userId)
    const ultimaBal = lastBenchmark.get(userId, today)
    const balAnterior = ultimaBal ? parsePlan(ultimaBal.plan)?.balizadora : null
    return {
      ajusteDoPe: ajusteDoPePelosMicrotestes(pe, rules?.microtestes?.ajusteMaximoDoPe ?? 15),
      ultimaBalizadora: ultimaBal?.date ?? null,
      // (a série de parâmetro de evolução da última balizadora: a próxima repete a mesma — usuário, 2026-12-06)
      balizadoraAnterior: balAnterior?.serieId ? { id: balAnterior.serieId, variacao: balAnterior.variacao ?? 0 } : null,
      preferenciaDeNivel: manter ? 'manter' : null,
      // Estagnado (C38, C47): 2 blocos seguidos sem evoluir, e quer evoluir -> mais microestímulos
      estagnado: !manter && avaliacoes.length === 2 && avaliacoes.every((r) => r.situacao === 'manteve'),
    }
  }

  // Série balizadora (DEC-C51): compara com a anterior (mesma série, condições parecidas). Dentro do
  // esperado: só acompanha. Bem mais lenta: revê a carga (um passo abaixo). Bem mais rápida: registra.
  const benchmarksDone = db.prepare(`
    SELECT id, date, plan FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND plan LIKE '%"balizadora"%' ORDER BY date DESC, id DESC LIMIT 30
  `)
  // A mesma série: a de parâmetro de evolução pelo id; a 4 x 100 A2 antiga, qualquer número de séries
  const mesmaBalizadora = (b) => (b?.serie ?? '').replace(/^\d+x(?=4x100-A2$)/, '')
  function compararBalizadora(userId, today) {
    const cfg = rules?.microtestes?.balizadora
    const [ultima, ...outras] = benchmarksDone.all(userId).map((r) => ({ ...r, plano: parsePlan(r.plan) }))
    const atual = ultima?.plano?.balizadora
    if (!cfg || !atual?.resultado || atual.comparacao) return null
    const antes = outras.find((r) => r.plano?.balizadora?.resultado && mesmaBalizadora(r.plano.balizadora) === mesmaBalizadora(atual))?.plano.balizadora.resultado
    const variacao = antes ? Math.round(((antes - atual.resultado) / antes) * 1000) / 10 : null
    const situacao = variacao === null ? 'primeira' : variacao >= (cfg.melhor ?? 0.03) * 100 ? 'melhor' : variacao <= -(cfg.pior ?? 0.05) * 100 ? 'pior' : 'dentro'
    setPlan.run(JSON.stringify({ ...ultima.plano, balizadora: { ...atual, comparacao: { anterior: antes ?? null, variacao, situacao } } }), ultima.id, userId)
    if (situacao === 'pior') {
      logChange(userId, today, 'Série balizadora bem mais lenta que a anterior', 'a carga dos próximos treinos foi revista (um passo abaixo)')
      adjustLoad(userId, today, { carga: -1, motivo: 'série balizadora mais lenta' })
    }
    return situacao
  }

  // Teste incompleto (DEC-C54): inválido; a 2ª tentativa vai para o próximo treino em até 7 dias; com
  // as duas incompletas, a 3ª e última numa distância menor (400 -> 200 -> 100 -> 50)
  const lastIncompleteTest = db.prepare(`
    SELECT id, date, parts, plan FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND nonstop_ok = 0 AND plan LIKE '%"diaDeTeste":true%'
    ORDER BY date DESC, id DESC LIMIT 1
  `)
  function tentativaDoTeste(userId, today) {
    const t = lastIncompleteTest.get(userId)
    const plano = parsePlan(t?.plan)
    if (!t || !plano || plano.tentativaSeguinte || plano.objetivo === 'semLimite') return null
    // Condicionamento, saúde e emagrecimento: sem esse limite (só a competição)
    if (findCurrentPreparation.get(userId)?.goal !== 'competir') return null
    const tentativa = plano.tentativa ?? 1
    if (tentativa >= 3) return null
    const alvo = upcomingWithDate.all(userId, maisDias(t.date, 1))
      .map((r) => ({ ...r, plano: parsePlan(r.plan) }))
      .find((r) => r.date <= maisDias(t.date, 7) && !r.plano?.diaDeTeste && !r.plano?.diaDaProva && !r.plano?.simulacao)
    if (!alvo) {
      setPlan.run(JSON.stringify({ ...plano, tentativaSeguinte: 'sem-dia' }), t.id, userId)
      return null
    }
    let partes = JSON.parse(t.parts)
    let distancia = plano.testeDe ?? 400
    if (tentativa === 2) {
      // 3ª e última: distância menor
      distancia = { 400: 200, 200: 100, 100: 50 }[distancia] ?? distancia
      partes = partes.map((p) => (p.parte !== 'teste' ? p : {
        ...p, titulo: `Teste de ${distancia} m`, texto: p.texto.replace(/^\d+ m/, `${distancia} m`), metros: distancia,
        minutos: Math.max(1, Math.round((p.minutos * distancia) / (plano.testeDe ?? 400))),
      }))
    }
    partes = partes.map((p) => (p.parte !== 'teste' ? p : {
      ...p, observacao: `${tentativa === 2 ? 'Última tentativa, numa distância menor' : '2ª tentativa'}: o teste anterior ficou incompleto (não vale). ${p.observacao ?? ''}`.trim(),
    }))
    const f = legacyFields(partes)
    replaceTraining.run(JSON.stringify(partes), JSON.stringify({ ...alvo.plano, diaDeTeste: true, tipoDeTeste: plano.tipoDeTeste, tentativa: tentativa + 1, testeDe: distancia }),
      f.warmUp, f.speed, f.mainSeries, f.release, alvo.id, userId)
    setPlan.run(JSON.stringify({ ...plano, tentativaSeguinte: alvo.date }), t.id, userId)
    logChange(userId, today, 'Teste incompleto', `${tentativa + 1}ª tentativa no treino de ${alvo.date.split('-').reverse().slice(0, 2).join('/')}${tentativa === 2 ? ` (${distancia} m)` : ''}`)
    return alvo.date
  }

  // ---------- Revisão da programação (DEC-C62, C67, C68, C75) ----------
  const insertReviewSuggestion = db.prepare(`
    INSERT OR IGNORE INTO plan_reviews (user_id, chave, motivo, indicadores, created_at) VALUES (?, ?, ?, ?, ?)
  `)
  const pendingPlanReview = db.prepare("SELECT * FROM plan_reviews WHERE user_id = ? AND status = 'pendente' ORDER BY id DESC LIMIT 1")
  const lastAnsweredPlanReview = db.prepare("SELECT * FROM plan_reviews WHERE user_id = ? AND status = 'aceita' AND resposta_em >= ? ORDER BY id DESC LIMIT 1")
  const findPlanReview = db.prepare('SELECT * FROM plan_reviews WHERE id = ? AND user_id = ?')
  const answerPlanReview = db.prepare('UPDATE plan_reviews SET status = ?, resumo = ?, resposta_em = ? WHERE id = ? AND user_id = ?')
  const adaptationsSince = db.prepare("SELECT COUNT(*) AS total FROM temporary_adaptations WHERE user_id = ? AND tipo LIKE 'foco_%' AND created_at >= ?")
  const prorrogacoesSince = db.prepare("SELECT COALESCE(SUM(json_extract(dados, '$.prorrogacoes')), 0) AS total FROM temporary_adaptations WHERE user_id = ? AND tipo LIKE 'foco_%' AND created_at >= ?")
  const targetChanges = db.prepare("SELECT COUNT(*) AS total FROM plan_changes WHERE user_id = ? AND preparation_id = ? AND motivo = 'Prova alvo trocada'")
  const lastTwoBlockReviews = db.prepare('SELECT situacao, fim FROM block_reviews WHERE user_id = ? ORDER BY fim DESC LIMIT 2')

  // O app procura motivos para uma revisão mais ampla; cada evidência tem a sua chave (recusada, só
  // volta com evidência nova)
  function detectarRevisao(userId, today) {
    const sugestoes = []
    const adaptacoes = adaptationsSince.get(userId, `${maisDias(today, -60)}T00:00:00`).total + prorrogacoesSince.get(userId, `${maisDias(today, -60)}T00:00:00`).total
    if (adaptacoes >= 3) sugestoes.push([`adaptacoes:${adaptacoes}`, 'As adaptações temporárias se repetiram', [`${adaptacoes} adaptações (falta de ar ou de força) nos últimos 60 dias`]])
    const prep = findCurrentPreparation.get(userId)
    const trocas = prep ? targetChanges.get(userId, prep.id).total : 0
    if (trocas >= 3) sugestoes.push([`datas:${prep.id}:${trocas}`, 'A data (ou a prova) mudou várias vezes', [`${trocas} mudanças da prova alvo nesta preparação`]])
    const readapt = readaptationState(userId)
    if (readapt.ativa && readapt.desde && diasEntre(readapt.desde, today) >= 42) {
      sugestoes.push([`readaptacao:${readapt.desde}`, 'A readaptação está demorando', [`readaptação desde ${readapt.desde.split('-').reverse().join('/')} (mais de 6 semanas)`]])
    }
    const [b1, b2] = lastTwoBlockReviews.all(userId)
    if (b1?.situacao === 'sobrecarga' && b2?.situacao === 'sobrecarga') sugestoes.push([`sobrecarga:${b1.fim}`, 'Dois blocos seguidos pesados demais', ['as 2 últimas avaliações de bloco deram sobrecarga']])
    for (const [chave, motivo, indicadores] of sugestoes) insertReviewSuggestion.run(userId, chave, motivo, JSON.stringify(indicadores), new Date().toISOString())
  }

  // ---------- Prioridades (DEC-C58, C72) e estilos da preparação (DEC-C95) ----------
  const CAPACIDADES = ['folego', 'velocidade', 'tecnica', 'forca']
  const prioridadesDe = (userId) => {
    try {
      return JSON.parse(db.prepare('SELECT prioridades FROM athlete_profiles WHERE user_id = ?').get(userId)?.prioridades ?? '[]')
    } catch {
      return []
    }
  }
  // Compatível, parcialmente compatível ou incompatível com o nível (explica e oferece alternativa)
  function compatibilidade(cap, level) {
    const nivel = level?.level
    if (cap === 'velocidade' && nivel === 'iniciante') {
      return { classe: 'incompativel', texto: 'Velocidade vem depois da base: por enquanto o app prioriza fôlego e técnica, que preparam você para ela.' }
    }
    if (cap === 'velocidade' && level?.subnivel === 'intermediario1') {
      return { classe: 'parcial', texto: 'No Intermediário 1 a velocidade entra aos poucos; ela cresce quando você evoluir de nível.' }
    }
    if (cap === 'forca' && nivel === 'iniciante') {
      return { classe: 'parcial', texto: 'A força entra com pé de pato e séries curtas; o palmar vem mais para frente.' }
    }
    return { classe: 'compativel', texto: null }
  }
  // (crawl sempre; medley só se nada os quatro; sem escolha = todos os que ele nada)
  function estilosDaPreparacao(profile, prep) {
    const nada = profile?.strokes ?? []
    let escolhidos = null
    try {
      escolhidos = prep?.estilosTreino ?? (prep?.estilos_treino ? JSON.parse(prep.estilos_treino) : null)
    } catch {
      escolhidos = null
    }
    if (!Array.isArray(escolhidos)) return nada
    return nada.filter((e) => e === 'crawl' || escolhidos.includes(e))
  }

  // ---------- Reclassificação de nível (DEC-C42 a C45, C56, C57) ----------
  const findLevelState = db.prepare('SELECT * FROM level_state WHERE user_id = ?')
  const upsertLevelState = db.prepare(`
    INSERT INTO level_state (user_id, confirmado, evidencia_desde, updated_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET confirmado = excluded.confirmado, evidencia_desde = excluded.evidencia_desde, updated_at = excluded.updated_at
  `)

  // O subnível confirmado é o teto do calculado: a 1ª classificação (anamnese) já vale; subir depois só
  // com o aceite do atleta. Descer pela anamnese (o que ele mesmo informou) vale na hora; pela parada,
  // a DEC-L21 continua (o confirmado é o de antes da parada, e a volta até ele não precisa de aceite).
  function confirmedLevel(userId, semTeto, hoje) {
    const estado = findLevelState.get(userId)
    const agora = new Date().toISOString()
    if (!estado?.confirmado) {
      upsertLevelState.run(userId, semTeto, null, agora)
      return semTeto
    }
    const acima = SUBLEVELS.indexOf(semTeto) > SUBLEVELS.indexOf(estado.confirmado)
    if (acima && !estado.evidencia_desde) upsertLevelState.run(userId, estado.confirmado, hoje, agora)
    else if (!acima && SUBLEVELS.indexOf(semTeto) < SUBLEVELS.indexOf(estado.confirmado)) upsertLevelState.run(userId, semTeto, null, agora)
    else if (!acima && estado.evidencia_desde) upsertLevelState.run(userId, estado.confirmado, null, agora)
    return SUBLEVELS.indexOf(semTeto) < SUBLEVELS.indexOf(estado.confirmado) ? semTeto : estado.confirmado
  }

  const SUBNIVEL_NOME = {
    iniciante1: 'Iniciante 1', iniciante2: 'Iniciante 2', intermediario1: 'Intermediário 1', intermediario2: 'Intermediário 2',
    intermediario3: 'Intermediário 3', avancado1: 'Avançado 1', avancado2: 'Avançado 2', elite: 'Elite',
  }
  const setLevelState = (userId, campos) => {
    const atual = findLevelState.get(userId) ?? {}
    const novo = { ...atual, ...campos }
    db.prepare(`
      INSERT INTO level_state (user_id, confirmado, evidencia_desde, recusas, recusado, recusado_em, preferencia, preferencia_em, anterior, aceito_em, estabiliza_ate, revertido_em, descido_em, descida_recusada_em, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET confirmado = excluded.confirmado, evidencia_desde = excluded.evidencia_desde, recusas = excluded.recusas,
        recusado = excluded.recusado, recusado_em = excluded.recusado_em, preferencia = excluded.preferencia, preferencia_em = excluded.preferencia_em,
        anterior = excluded.anterior, aceito_em = excluded.aceito_em, estabiliza_ate = excluded.estabiliza_ate, revertido_em = excluded.revertido_em,
        descido_em = excluded.descido_em, descida_recusada_em = excluded.descida_recusada_em, updated_at = excluded.updated_at
    `).run(userId, novo.confirmado ?? null, novo.evidencia_desde ?? null, novo.recusas ?? 0, novo.recusado ?? null, novo.recusado_em ?? null,
      novo.preferencia ?? null, novo.preferencia_em ?? null, novo.anterior ?? null, novo.aceito_em ?? null, novo.estabiliza_ate ?? null,
      novo.revertido_em ?? null, novo.descido_em ?? null, novo.descida_recusada_em ?? null, new Date().toISOString())
  }
  const latestTestDate = db.prepare('SELECT MAX(date) AS date FROM tests WHERE user_id = ?')
  const ratedSince = db.prepare(`
    SELECT difficulty, plan FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND completed_at >= ? AND difficulty IS NOT NULL
    ORDER BY completed_at DESC LIMIT 3
  `)

  // A série principal dos próximos treinos ainda tem A2 ou A3 para baixar (o Alívio 2 muda alguma coisa)
  const proximosPlanos = db.prepare(`
    SELECT plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND plan IS NOT NULL ORDER BY date, id LIMIT 6
  `)
  function temModoParaBaixar(userId, today) {
    const modos = proximosPlanos.all(userId, today).flatMap((r) => (parsePlan(r.plan)?.montagem ?? [])
      .filter((m) => m?.novo && m.parte === 'principal')
      .flatMap((m) => m.serie.blocos.flatMap((b) => [b.modo, ...(b.alterna ?? []).map((x) => x.modo), ...(b.trechos ?? []).map((t) => t.modo)])))
    return modos.length === 0 || modos.some((m) => m === 'A2' || m === 'A3')
  }
  function sugestaoDeDescer(userId, today, level, estado) {
    const cfg = rules?.ritmos?.alivio
    const i = SUBLEVELS.indexOf(estado.confirmado)
    if (!cfg || i <= 0) return null
    const carga = estadoDaCargaDe(userId, level.level)
    const para = SUBLEVELS[i - 1]
    const de = { id: estado.confirmado, nome: SUBNIVEL_NOME[estado.confirmado] }
    // Recusou há pouco: o app não sugere de novo, mas o atleta pode pedir enquanto estiver no alívio (usuário, 2026-12-06)
    if (estado.descida_recusada_em && diasEntre(estado.descida_recusada_em, today) < (cfg.sugerirDescerDeNovoEmDias ?? 28)) {
      return carga.alivio >= 1 ? { modo: 'pedirDescer', de, para: { id: para, nome: SUBNIVEL_NOME[para] } } : null
    }
    if (carga.alivio < 2 || (!carga.sugerirDescer && temModoParaBaixar(userId, today))) return null
    // Competição: na Realização só registra e sugere depois (C42)
    const prep = findCurrentPreparation.get(userId)
    if (prep?.goal === 'competir' && prep.status === 'ativa' && parsePlan(nextPlan.get(userId, today)?.plan)?.fase === 'realizacao') return null
    return {
      modo: 'descer',
      de,
      para: { id: para, nome: SUBNIVEL_NOME[para] },
      motivos: [
        'Os treinos continuaram pesados mesmo com os tempos de saída mais folgados',
        'Também com mais descanso entre as repetições',
        carga.sugerirDescer ? 'E com as intensidades mais leves' : 'A série principal já está no ritmo mais leve (A1)',
      ],
    }
  }

  // Sugestão de subnível (DEC-C42 a C45, C56, C57): o que mostrar agora ao atleta
  function levelSuggestion(userId, today) {
    const cfg = rules?.reclassificacao ?? {}
    let { profile, level } = profileResponse(userId)
    if (!profile || !level) return null
    let estado = findLevelState.get(userId)
    if (!estado) return null
    // Estabilização depois do aceite (C57): 3 treinos seguidos pesados voltam ao subnível anterior
    if (estado.estabiliza_ate) {
      const pesadoAPartirDe = rules?.feedback?.pesadoAPartirDe?.[level.level] ?? rules?.feedback?.pesadoAPartirDe?.padrao ?? 8
      const ultimos = ratedSince.all(userId, estado.aceito_em)
      if (ultimos.length === 3 && ultimos.every((t) => t.difficulty >= pesadoAPartirDe) && estado.anterior) {
        setLevelState(userId, { confirmado: estado.anterior, estabiliza_ate: null, revertido_em: today, evidencia_desde: null, recusado: estado.confirmado, recusado_em: today })
        try {
          buildPeriodization(userId, today, 'Nível novo pesado demais: volta ao subnível anterior')
        } catch {
          // (sem preparação: fica para o próximo "Gerar treinos")
        }
        ;({ level } = profileResponse(userId))
        estado = findLevelState.get(userId)
      } else if (today > estado.estabiliza_ate) {
        setLevelState(userId, { estabiliza_ate: null, anterior: null })
        estado = findLevelState.get(userId)
      }
    }
    if (estado.revertido_em && diasEntre(estado.revertido_em, today) <= 7) {
      return { modo: 'revertido', atual: { id: estado.confirmado, nome: SUBNIVEL_NOME[estado.confirmado] } }
    }
    if (estado.estabiliza_ate) return { modo: 'estabilizando', atual: { id: estado.confirmado, nome: SUBNIVEL_NOME[estado.confirmado] }, ate: estado.estabiliza_ate }
    // Descer de nível pelo feedback (pendência 17): depois dos alívios, ainda pesado; ou no Alívio 2 com a série já em A1
    const descer = sugestaoDeDescer(userId, today, level, estado)
    if (descer) return descer
    const semTeto = level.semTeto
    if (!semTeto || SUBLEVELS.indexOf(semTeto) <= SUBLEVELS.indexOf(estado.confirmado)) return null
    const de = { id: estado.confirmado, nome: SUBNIVEL_NOME[estado.confirmado] }
    const para = { id: semTeto, nome: SUBNIVEL_NOME[semTeto] }
    // Preferência "manter" (C43, C47): não sugere até perguntar de novo
    if (estado.preferencia === 'manter' && diasEntre(estado.preferencia_em, today) < (cfg.perguntarDeNovoEmDias ?? 84)) return null
    if ((estado.recusas ?? 0) >= (cfg.recusasParaPerguntar ?? 2)) return { modo: 'perguntar', de, para }
    // Recusou: só com evidência nova (subnível acima do recusado) ou depois de um tempo
    // (depois de descer pelo feedback, o subnível de cima volta a ser sugerido em 6 semanas)
    const espera = estado.descido_em && estado.recusado_em === estado.descido_em
      ? rules?.ritmos?.alivio?.sugerirSubirDepoisDeDescerEmDias ?? 42 : cfg.sugerirDeNovoEmDias ?? 56
    if (estado.recusado && SUBLEVELS.indexOf(semTeto) <= SUBLEVELS.indexOf(estado.recusado) &&
      diasEntre(estado.recusado_em, today) < espera) return null
    // Melhora que se repete (C45, C57) ou teste novo (C56)
    const teste = latestTestDate.get(userId)?.date
    const testeNovo = Boolean(teste && estado.evidencia_desde && teste >= estado.evidencia_desde)
    if (!testeNovo && diasEntre(estado.evidencia_desde ?? today, today) < (cfg.acompanhamentoEmDias ?? 28)) return null
    // Competição: na Realização só registra e sugere depois (C42)
    const prep = findCurrentPreparation.get(userId)
    if (prep?.goal === 'competir' && prep.status === 'ativa' && parsePlan(nextPlan.get(userId, today)?.plan)?.fase === 'realizacao') return null
    const motivos = [
      `Pontos de nível: ${level.pontos ?? '?'} de ${level.pontosMaximos ?? '?'}`,
      ...(testeNovo ? ['Seu teste mais recente mostrou um tempo de outro nível'] : [`A evolução se manteve por ${cfg.acompanhamentoEmDias ?? 28} dias ou mais`]),
    ]
    return { modo: 'sugerir', de, para, motivos }
  }

  function profileResponse(userId) {
    const row = findProfile.get(userId)
    const profile = row ? publicProfile(row) : null
    const time400 = time400Of(userId, profile)
    const recuperados = profile ? recuperadosDe(userId, profile, readaptationRow.get(userId), new Date().toISOString().slice(0, 10)) : 0
    const opcoesDoNivel = profile ? { recuperados, tests: levelTests.all(userId).map((t) => ({ distance: t.distance, stroke: t.stroke, hundredths: t.time_hundredths, poolLength: t.pool_length })), provaAlvo: targetDistanceOf(userId) } : null
    const livre = profile ? computeLevel(profile, time400, opcoesDoNivel) : null
    const teto = livre ? confirmedLevel(userId, livre.subnivelAntesDaParada, new Date().toISOString().slice(0, 10)) : null
    const calculado = livre ? { ...computeLevel(profile, time400, { ...opcoesDoNivel, teto }), semTeto: livre.subnivelAntesDaParada } : null
    // Em readaptação: pela anamnese ou pelas faltas, até o app ver que terminou (DEC-L21). O
    // subnível perdido na parada não volta sozinho (volta por teste).
    // Sem o 400 m: o estimado pelo 200, 100 ou 50 m de crawl (DEC-L32 item 2) para os ritmos (o nível
    // já conta os testes curtos)
    const paraTreinar = time400 ?? (profile && rules ? estimated400Of(userId, nivelDosRitmos(calculado)) : null)
    // O tempo para treinar: na piscina em que o atleta treina (DEC-L04 item 9)
    const trainingTime400 = paraTreinar && profile ? forTrainingPool(paraTreinar, profile.poolLength) : paraTreinar
    // Tabela de tempos (A1, A2, A3 de cada distância), pelo teste de 400 m
    const tempos = trainingTime400 && rules ? timeTable(rules, trainingTime400.hundredths / 100) : null
    const readaptacao = profile ? readaptationState(userId) : null
    const level = calculado && { ...calculado, returning: readaptacao.ativa, readaptacao }
    const parq = profile ? parqState(profile.parq, new Date().toISOString().slice(0, 10)) : null
    // Degrau atual da tabela de percentuais (DEC-L25)
    const carga = level ? estadoDaCargaDe(userId, level.level) : null
    return { profile, time400, trainingTime400, level, tempos, degrau: carga?.degrau ?? null, alivio: carga?.alivio ?? null, informedTimes: profile ? informedTimesOf(userId) : [], parq }
  }

  const countUpcomingGenerated = db.prepare(`
    SELECT COUNT(*) AS total FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND parts IS NOT NULL
  `)
  const nextPlan = db.prepare(`
    SELECT plan FROM trainings WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND plan IS NOT NULL
    ORDER BY date, id LIMIT 1
  `)
  const countPreparations = db.prepare('SELECT COUNT(*) AS total FROM preparations WHERE user_id = ?')
  // Provas no meio da preparação (a semana delas tem menos volume)
  const competitionsBetween = db.prepare(`
    SELECT id, date, priority, events, distance, stroke, goal_hundredths FROM competitions WHERE user_id = ? AND date >= ? AND date <= ?
  `)
  // Treinos da periodização que já passaram (para a numeração continuar)
  const countSince = db.prepare('SELECT COUNT(*) AS total FROM trainings WHERE user_id = ? AND date >= ? AND date < ?')
  const countDoneOfPreparationFrom = db.prepare('SELECT COUNT(*) AS total FROM trainings WHERE user_id = ? AND preparation_id = ? AND completed_at IS NOT NULL AND date >= ?')

  const parsePlan = (texto) => {
    try {
      return texto ? JSON.parse(texto) : null
    } catch {
      return null
    }
  }
  // Séries da biblioteca nova (tabela do admin); sem a tabela (bancos antigos), nenhuma
  const lerBibliotecaNova = () => {
    try {
      return db.prepare('SELECT id, ativa, dados FROM series_library').all().map((r) => ({ ...JSON.parse(r.dados), id: r.id, ativa: r.ativa === 1 }))
    } catch {
      return []
    }
  }
  const readHistory = (userId) => feedbackHistory.all(userId)
    .map((r) => ({ date: r.date, difficulty: r.difficulty, reason: r.difficulty_reason, plan: parsePlan(r.plan), nonstop: r.nonstop_ok === null ? null : r.nonstop_ok === 1, facilidade: r.continuo_facilidade ?? null }))
  // Carga do atleta no próximo treino montado (DEC-L31 item 3; planos antigos: o fator aplicado)
  const nextFactor = (userId, today) => {
    const plano = parsePlan(nextPlan.get(userId, today)?.plan)
    return plano?.cargaDoAtleta ?? plano?.fatorPrincipal ?? null
  }

  // ---------- Avaliação do bloco (DEC-L18 item 6; DEC-C07, C08) ----------
  const lastReviewOfPreparation = db.prepare('SELECT * FROM block_reviews WHERE user_id = ? AND preparation_id = ? ORDER BY fim DESC LIMIT 1')
  const trainingsBetween = db.prepare(`
    SELECT date, completed_at, missed_at, difficulty, plan, parts FROM trainings
    WHERE user_id = ? AND date >= ? AND date <= ? AND parts IS NOT NULL ORDER BY date, id
  `)
  const lastTrainingOfPreparation = db.prepare('SELECT MAX(date) AS date FROM trainings WHERE preparation_id = ? AND date <= ?')
  const allTests = db.prepare('SELECT distance, stroke, time_hundredths AS hundredths, date FROM tests WHERE user_id = ? ORDER BY date')
  const insertReview = db.prepare(`
    INSERT OR IGNORE INTO block_reviews (user_id, preparation_id, inicio, fim, situacao, ajuste, dados, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const pendingReview = db.prepare('SELECT * FROM block_reviews WHERE user_id = ? AND aplicada_em IS NULL ORDER BY fim DESC LIMIT 1')
  const applyReviews = db.prepare('UPDATE block_reviews SET aplicada_em = ? WHERE user_id = ? AND aplicada_em IS NULL')
  const unseenReview = db.prepare('SELECT * FROM block_reviews WHERE user_id = ? AND vista_em IS NULL ORDER BY fim DESC LIMIT 1')
  const markReviewSeen = db.prepare('UPDATE block_reviews SET vista_em = ? WHERE id = ? AND user_id = ?')

  // O bloco terminou: avalia do início dele (o dia depois da avaliação anterior da preparação, ou
  // o começo da preparação) até 'ate' (o último treino do bloco). Uma vez por bloco.
  function fecharBloco(userId, preparation, ate) {
    if (!rules || !preparation) return null
    const anterior = lastReviewOfPreparation.get(userId, preparation.id)
    const inicio = anterior ? maisDias(anterior.fim, 1) : preparation.createdAt.slice(0, 10)
    const fim = lastTrainingOfPreparation.get(preparation.id, ate)?.date
    if (!fim || fim < inicio) return null
    const treinos = trainingsBetween.all(userId, inicio, fim).map((r) => ({
      date: r.date, concluido: Boolean(r.completed_at), falta: Boolean(r.missed_at), nota: r.difficulty,
      esforcoEsperado: parsePlan(r.plan)?.esforcoEsperado ?? null, partes: JSON.parse(r.parts ?? '[]'),
    }))
    if (treinos.length === 0) return null
    const { level } = profileResponse(userId)
    const nivel = level?.level ?? null
    const r = avaliarBloco({ regras: rules, nivel, subnivel: level?.subnivel ?? null, inicio, fim, treinos, testes: allTests.all(userId) })
    // Experiente com bloco pesado (DEC-C48): investigar antes de reduzir -> sugestão de revisão (C68)
    if (r.investigar) {
      insertReviewSuggestion.run(userId, `regressao:${fim}`, 'O último bloco foi pesado demais',
        JSON.stringify([...r.motivos, 'antes de reduzir: vale olhar sono, rotina, recuperação e carga fora da piscina']), new Date().toISOString())
    }
    insertReview.run(userId, preparation.id, inicio, fim, r.situacao, r.ajuste, JSON.stringify({ nivel, objetivo: preparation.goal, ...r }), new Date().toISOString())
    return r
  }

  const healthResponse = (r) => r && ({
    id: r.id, tipo: r.tipo, nome: rules?.saudeDoAtleta?.tipos?.[r.tipo]?.nome ?? r.tipo, gravidade: r.gravidade, local: r.local,
    observacao: r.observacao, recorrente: r.recorrente === 1, voltou: r.voltou === 1, data: r.data,
    insistiu: Boolean(r.insistiu_em), resolvido: r.resolvido_em ? r.resolvido_em.slice(0, 10) : null,
  })

  const reviewResponse = (row) => {
    if (!row) return null
    const dados = JSON.parse(row.dados)
    return { id: row.id, inicio: row.inicio, fim: row.fim, situacao: row.situacao, ajuste: row.ajuste, motivos: dados.motivos ?? [], indicadores: dados.indicadores ?? {}, objetivo: dados.objetivo ?? null }
  }

  // ---------- Adaptações temporárias (DEC-C61): o motivo do feedback (faltou ar / faltou força) ----------
  const insertAdaptation = db.prepare(`
    INSERT INTO temporary_adaptations (user_id, tipo, dados, treinos_restantes, origem, created_at) VALUES (?, ?, ?, ?, ?, ?)
  `)
  const endAdaptations = db.prepare(`
    UPDATE temporary_adaptations SET ended_at = ? WHERE user_id = ? AND ended_at IS NULL AND tipo LIKE ?
  `)
  const activeAdaptations = db.prepare(`
    SELECT id, tipo, dados, treinos_restantes, created_at FROM temporary_adaptations WHERE user_id = ? AND ended_at IS NULL ORDER BY id
  `)
  const endAdaptation = db.prepare('UPDATE temporary_adaptations SET ended_at = ? WHERE id = ?')
  const setAdaptationData = db.prepare('UPDATE temporary_adaptations SET dados = ? WHERE id = ?')
  const lastNotesWithReason = db.prepare(`
    SELECT difficulty, difficulty_reason FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND difficulty IS NOT NULL ORDER BY date DESC, id DESC LIMIT ?
  `)
  const upcomingUntil = db.prepare(`
    SELECT id, parts, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND date < ? AND parts IS NOT NULL AND plan IS NOT NULL
    ORDER BY date, id
  `)
  const maisDias = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

  // Deixa as adaptações em vigor nos treinos do período delas (o motivo do feedback: as 2
  // próximas semanas de treino, regra do usuário). Sobrevive quando o app refaz os treinos;
  // passou o período, fica encerrada
  // ---------- Saúde do atleta (DEC-C34, C64 a C66) ----------
  const insertHealth = db.prepare(`
    INSERT INTO health_reports (user_id, tipo, gravidade, local, observacao, recorrente, voltou, created_at, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const openHealth = db.prepare('SELECT * FROM health_reports WHERE user_id = ? AND resolvido_em IS NULL ORDER BY id DESC')
  const lastResolvedImportant = db.prepare(`
    SELECT * FROM health_reports WHERE user_id = ? AND gravidade = 'importante' AND resolvido_em IS NOT NULL ORDER BY resolvido_em DESC LIMIT 1
  `)
  const healthHistory = db.prepare('SELECT * FROM health_reports WHERE user_id = ? ORDER BY id DESC LIMIT 50')
  const findHealth = db.prepare('SELECT * FROM health_reports WHERE id = ? AND user_id = ?')
  const resolveHealth = db.prepare('UPDATE health_reports SET resolvido_em = ? WHERE id = ? AND user_id = ? AND resolvido_em IS NULL')
  const insistHealth = db.prepare('UPDATE health_reports SET insistiu_em = ? WHERE id = ? AND user_id = ? AND insistiu_em IS NULL')
  // (treinos concluídos depois do relato ou da melhora: pelo momento em que foram marcados como feitos)
  const doneSinceDate = db.prepare('SELECT COUNT(*) AS total FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND completed_at >= ?')
  const upcomingWithDate = db.prepare(`
    SELECT id, date, parts, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND parts IS NOT NULL AND plan IS NOT NULL ORDER BY date, id
  `)
  const nextTargetDate = db.prepare("SELECT MIN(date) AS date FROM competitions WHERE user_id = ? AND priority = 'A' AND date >= ?")

  // O que a saúde pede agora: 'pausa' (importante em aberto: só A1, sem velocidade), 'leve' (sintoma leve:
  // um degrau mais leve nos próximos treinos) ou 'volta' (depois de um importante: volta gradual)
  function healthState(userId, today) {
    const cfg = rules?.saudeDoAtleta
    if (!cfg) return null
    const abertos = openHealth.all(userId)
    const importante = abertos.find((r) => r.gravidade === 'importante')
    if (importante) return { modo: 'pausa', report: importante, ate: maisDias(today, cfg.diasDePausa ?? 14) }
    const leve = abertos.find((r) => r.gravidade === 'leve')
    if (leve) {
      const restantes = (cfg.treinosLeves ?? 2) - doneSinceDate.get(userId, leve.created_at).total
      if (restantes <= 0) {
        resolveHealth.run(new Date().toISOString(), leve.id, userId)
      } else {
        // Perto da prova: o treino fica normal, com aviso (DEC-C64)
        const prova = nextTargetDate.get(userId, today)?.date
        const perto = prova && diasEntre(today, prova) <= (cfg.provaEmDias ?? 7)
        return { modo: perto ? 'avisoPertoDaProva' : 'leve', report: leve, restantes }
      }
    }
    const r = lastResolvedImportant.get(userId)
    if (r) {
      const restantes = (cfg.treinosDeVolta ?? 3) - doneSinceDate.get(userId, r.resolvido_em).total
      if (restantes > 0) return { modo: 'volta', report: r, restantes }
    }
    return null
  }

  function applyHealthRestrictions(userId, today) {
    const estado = healthState(userId, today)
    if (!estado || estado.modo === 'avisoPertoDaProva') return 0
    const athlete = atletaDe(userId)
    if (!athlete) return 0
    const tag = `${estado.report.id}:${estado.modo}`
    const proximos = upcomingWithDate.all(userId, today)
    const alvo = estado.modo === 'pausa' ? proximos.filter((r) => r.date <= estado.ate) : proximos.slice(0, estado.restantes)
    let aplicados = 0
    for (const row of alvo) {
      const plano = JSON.parse(row.plan)
      if (plano.saude === tag) continue
      let treino = lightenTraining(rules, athlete, { partes: JSON.parse(row.parts), plano }, 'degrau')
      if (estado.modo === 'pausa') {
        treino = lightenTraining(rules, athlete, treino, 'degrau')
        treino = { ...treino, partes: treino.partes.filter((p) => p.parte !== 'velocidade') }
      }
      treino.plano = { ...treino.plano, saude: tag }
      const f = legacyFields(treino.partes)
      replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
      aplicados++
    }
    return aplicados
  }

  function applyActiveAdaptations(userId, today) {
    const ativas = activeAdaptations.all(userId).filter((a) => a.tipo.startsWith('foco_'))
    const alivio = applyAbsenceRelief(userId, today) + applyHealthRestrictions(userId, today)
    if (ativas.length === 0) return alivio
    const { profile, trainingTime400: time400, level } = profileResponse(userId)
    if (!profile || !level) return 0
    const athlete = { ...profile, level: level.level, recemIntermediario: level.recemIntermediario, nivelAntesDaParada: level.nivelAntesDaParada, time400, ritmoDaVelocidade: ritmoDaVelocidadeDe(userId, profile, level), alivio: alivioDe(userId, level) }
    const agora = new Date().toISOString()
    let aplicados = 0
    db.exec('BEGIN')
    try {
      for (const a of ativas) {
        const dados = JSON.parse(a.dados || '{}')
        let { ate } = dados
        if (!ate || today >= ate) {
          // Prorrogação (DEC-C61): o motivo continua (as 2 últimas notas pesadas com o mesmo motivo) -> mais um
          // período; as prorrogações contam para sugerir uma revisão mais ampla (DEC-C62)
          const foco = a.tipo.slice('foco_'.length)
          const ultimas = lastNotesWithReason.all(userId, 2)
          const continua = ultimas.length === 2 && ultimas.every((t) => t.difficulty >= pesadoDo(profileResponse(userId).level?.level) && t.difficulty_reason === foco)
          if (ate && continua && (dados.prorrogacoes ?? 0) < 3) {
            const novoAte = maisDias(today, 7 * (rules.feedback?.focoTemporario?.semanas ?? 2))
            setAdaptationData.run(JSON.stringify({ ...dados, ate: novoAte, prorrogacoes: (dados.prorrogacoes ?? 0) + 1 }), a.id)
            logChange(userId, today, 'Adaptação temporária prorrogada', `${foco === 'respiracao' ? 'falta de ar' : 'falta de força'} continua: mais ${rules.feedback?.focoTemporario?.semanas ?? 2} semanas`)
            ate = novoAte
          } else {
            endAdaptation.run(agora, a.id)
            continue
          }
        }
        const foco = a.tipo.slice('foco_'.length)
        for (const row of upcomingUntil.all(userId, today, ate)) {
          const plano = JSON.parse(row.plan)
          if (!plano.montagem || plano.focoAplicado === foco) continue
          const treino = applyFocus(rules, athlete, { partes: JSON.parse(row.parts), plano }, foco)
          const f = legacyFields(treino.partes)
          replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
          aplicados++
        }
      }
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
    return aplicados + alivio
  }

  // ---------- Faltas (DEC-L30, DEC-L31 item 1) ----------
  const atletaDe = (userId) => {
    const { profile, trainingTime400: time400, level } = profileResponse(userId)
    if (!profile || !level) return null
    return { ...profile, level: level.level, recemIntermediario: level.recemIntermediario, nivelAntesDaParada: level.nivelAntesDaParada, time400 }
  }
  const diasEntre = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000)
  const reliefOf = (userId) => activeAdaptations.all(userId).find((a) => a.tipo === 'alivio_faltas') ?? null
  const upcomingForRelief = db.prepare(`
    SELECT id, parts, plan FROM trainings
    WHERE user_id = ? AND completed_at IS NULL AND date >= ? AND parts IS NOT NULL AND plan IS NOT NULL
    ORDER BY date, id
  `)
  const doneWithRelief = db.prepare(`
    SELECT COUNT(*) AS total FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND json_extract(plan, '$.alivioFaltas') = ?
  `)
  const setRemaining = db.prepare('UPDATE temporary_adaptations SET treinos_restantes = ? WHERE id = ?')
  const firstPastTraining = db.prepare('SELECT MIN(date) AS date FROM trainings WHERE user_id = ? AND date < ?')
  const readTrigger = db.prepare('SELECT readaptation_trigger_date FROM athlete_profiles WHERE user_id = ?')
  const setTrigger = db.prepare('UPDATE athlete_profiles SET readaptation_trigger_date = ? WHERE user_id = ?')

  // ---------- Readaptação (DEC-L21) ----------
  const readaptationRow = db.prepare(`
    SELECT recent_break, recent_break_date, readaptation_trigger_date, readaptation_end_date FROM athlete_profiles WHERE user_id = ?
  `)
  const setReadaptationEnd = db.prepare('UPDATE athlete_profiles SET readaptation_end_date = ? WHERE user_id = ?')
  const firstDoneFrom = db.prepare('SELECT MIN(date) AS date FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND date >= ?')
  // Os treinos desde o início (feitos ou que já passaram), do mais recente
  const recentSince = db.prepare(`
    SELECT date, completed_at, difficulty FROM trainings
    WHERE user_id = ? AND date >= ? AND (completed_at IS NOT NULL OR date < ?) ORDER BY date DESC, id DESC LIMIT ?
  `)
  // Estado: começa pela resposta da anamnese (1 mês ou mais parado, com a data da resposta) ou
  // pelas faltas (mais de 2 semanas sem continuidade, DEC-C36); o mais recente vale. Conta do 1º
  // treino feito depois disso. Termina quando o app vê que acabou (readaptation_end_date).
  function readaptationState(userId) {
    const row = readaptationRow.get(userId)
    if (!row) return { ativa: false, desde: null, primeiroTreino: null, terminouEm: null, motivo: null }
    const pelaAnamnese = breakStartsReadaptation(row.recent_break) ? (row.recent_break_date ?? '0000-01-01') : null
    const pelasFaltas = row.readaptation_trigger_date
    const desde = [pelaAnamnese, pelasFaltas].filter(Boolean).sort().at(-1) ?? null
    if (!desde) return { ativa: false, desde: null, primeiroTreino: null, terminouEm: row.readaptation_end_date ?? null, motivo: null }
    const terminouEm = row.readaptation_end_date && row.readaptation_end_date >= desde ? row.readaptation_end_date : null
    return {
      ativa: !terminouEm,
      desde: desde === '0000-01-01' ? null : desde,
      primeiroTreino: firstDoneFrom.get(userId, desde).date ?? null,
      terminouEm,
      motivo: desde === pelasFaltas ? 'faltas' : 'anamnese',
    }
  }
  // Intermediário 1 recém-promovido (L20.8 item 3): a preparação atual é a 1ª como Intermediário 1
  // e a anterior foi como iniciante
  // O teste da preparação já foi feito? E a prova mudou em relação à preparação anterior?
  const testDoneInPreparation = db.prepare(`
    SELECT COUNT(*) AS total FROM trainings
    WHERE preparation_id = ? AND completed_at IS NOT NULL AND parts LIKE '%"parte":"teste"%'
  `)
  const previousPreparationEvent = db.prepare(`
    SELECT p.goal, c.distance, c.stroke, c.events FROM preparations p LEFT JOIN competitions c ON c.id = p.competition_id
    WHERE p.user_id = ? AND p.id < ? ORDER BY p.id DESC LIMIT 1
  `)
  function provaDiferenteDaAnterior(userId, ativa) {
    if (!ativa?.id) return true
    const anterior = previousPreparationEvent.get(userId, ativa.id)
    if (!anterior) return true
    const principal = (row) => {
      try {
        const [e] = row.events ? JSON.parse(row.events) : []
        return e ? `${e.distance}|${e.stroke}` : row.distance ? `${row.distance}|${row.stroke}` : null
      } catch {
        return row.distance ? `${row.distance}|${row.stroke}` : null
      }
    }
    const atual = ativa.competition ? principal({ events: JSON.stringify(ativa.competition.events ?? []), distance: ativa.competition.distance, stroke: ativa.competition.stroke }) : null
    const antes = principal(anterior)
    return atual !== antes || (!atual && ativa.goal !== anterior.goal)
  }

  const lastTwoPreparations = db.prepare('SELECT subnivel FROM preparations WHERE user_id = ? ORDER BY id DESC LIMIT 2')
  const recemPromovido = (userId, level) => {
    if (level.subnivel !== 'intermediario1') return false
    const [, anterior] = lastTwoPreparations.all(userId)
    return Boolean(anterior?.subnivel?.startsWith('iniciante'))
  }

  // Bagagem (DEC-L20 L20.7; critério do usuário): pelo menos 2 periodizações completas no app
  // (com treinos feitos na Acumulação, na Transição e na Realização), a última com média das
  // notas até 8, e sem parada longa desde então (gatilho de readaptação ou resposta de parada)
  const pastCompetitivePreparations = db.prepare(`
    SELECT p.id, c.date FROM preparations p JOIN competitions c ON c.id = p.competition_id
    WHERE p.user_id = ? AND p.goal = 'competir' AND c.date < ? ORDER BY c.date
  `)
  const donePlansOf = db.prepare('SELECT plan, difficulty FROM trainings WHERE user_id = ? AND preparation_id = ? AND completed_at IS NOT NULL')
  // Segundos por metro (com descansos) dos últimos treinos concluídos: metros ÷ tempo estimado
  // de cada parte nadada (sem a hidratação). Sem histórico: null (o gerador usa o teste de 400 m)
  function ritmoMedioDe(userId, rules) {
    let metros = 0
    let segundos = 0
    for (const { parts } of recentCompletedParts.all(userId, rules.divisao?.treinosParaORitmo ?? 5)) {
      for (const p of JSON.parse(parts)) {
        if (p.parte === 'hidratacao' || !(p.metros > 0) || !(p.minutos > 0)) continue
        metros += p.metros
        segundos += p.minutos * 60
      }
    }
    return metros > 0 ? segundos / metros : null
  }

  // Ritmo das séries de velocidade (DEC-L25 + L32, Etapa 2b; usuário, 2026-12-06): os testes de crawl de 50, 100 e
  // 200 m (na piscina do treino); a distância sem teste, estimada pelo teste curto mais próximo (do 400 não se
  // estima para baixo), e o degrau atual da tabela de percentuais. Sem teste curto: null (fica a tabela do 400)
  function ritmoDaVelocidadeDe(userId, profile, level) {
    if (!rules || !profile || !level) return null
    const crawl = temposPorEstilo(userId).crawl ?? {}
    const reais = Object.fromEntries([50, 100, 200].filter((d) => crawl[d])
      .map((d) => [d, forTrainingPool({ hundredths: crawl[d].hundredths, poolLength: crawl[d].poolLength }, profile.poolLength).hundredths / 100]))
    if (!Object.keys(reais).length) return null
    const nivel = nivelDosRitmos(level) ?? level.level
    const melhores = {}
    for (const d of [50, 100, 200]) {
      if (reais[d]) { melhores[d] = reais[d]; continue }
      const de = Object.keys(reais).map(Number).sort((x, y) => Math.abs(x - d) - Math.abs(y - d))[0]
      const t = estimarDistancia(rules, nivel, de, reais[de], d)
      if (t) melhores[d] = t
    }
    const pcts = rules.ritmos?.degraus?.[degrauAtualDe(userId, level.level)]
    return pcts ? { melhores, pcts } : null
  }

  function fatoresDosEstilosDe(userId, profile, level, time400) {
    if (!time400 || !rules) return {}
    const tabela = timeTable(rules, time400.hundredths / 100)
    const por = temposPorEstilo(userId)
    const fatores = {}
    for (const estilo of ['costas', 'peito', 'borboleta', 'medley']) {
      if (!por[estilo]) continue
      // (na piscina do treino, como o 400: DEC-L04 item 9)
      const tempos = Object.fromEntries(Object.entries(por[estilo]).map(([d, t]) =>
        [d, forTrainingPool({ hundredths: t.hundredths, poolLength: t.poolLength }, profile.poolLength).hundredths / 100]))
      const f = fatorDoEstiloPeloTeste(rules, { level: level?.level, degrau: degrauAtualDe(userId, level?.level) }, tempos, tabela)
      if (f) fatores[estilo] = f
    }
    return fatores
  }

  // Viabilidade da meta (DEC-L15 L15.10 item 3): melhora necessária por semana = (tempo atual na prova
  // − meta) ÷ tempo atual ÷ semanas até a prova. Até 0,25% compatível; até 0,5% desafiadora; acima,
  // pouco compatível (o app recomenda rever; a decisão é do atleta); as faixas sobem com a evolução já
  // mostrada nos testes (usuário, 2026-12-06). Tempo atual: o teste do estilo na
  // distância (ou estimado pelo mais próximo, DEC-L32); sem teste do estilo, o do crawl x o fator do estilo
  // Evolução já mostrada (usuário, 2026-12-06): a maior melhora por semana (%) entre o 1º e o último teste
  // do mesmo estilo e distância na janela, sem os tempos da anamnese; null sem testes suficientes
  const testesDaJanela = db.prepare(`
    SELECT distance, stroke, time_hundredths AS t, date FROM tests
    WHERE user_id = ? AND date >= ? AND date <= ? AND (origin IS NULL OR origin <> 'anamnese') ORDER BY date, id
  `)
  function evolucaoPorSemana(userId, today, cfg) {
    if (!cfg) return null
    const series = {}
    for (const r of testesDaJanela.all(userId, maisDias(today, -7 * cfg.janelaEmSemanas), today)) {
      const k = `${r.stroke ?? 'crawl'}-${r.distance}`
      series[k] = [...(series[k] ?? []), r]
    }
    let melhor = null
    for (const ts of Object.values(series)) {
      const [primeiro, ultimo] = [ts[0], ts[ts.length - 1]]
      const semanas = diasEntre(primeiro.date, ultimo.date) / 7
      if (semanas < cfg.minimoDeSemanas) continue
      const ritmo = (primeiro.t - ultimo.t) / primeiro.t / semanas * 100
      if (melhor === null || ritmo > melhor) melhor = ritmo
    }
    return melhor === null ? null : Math.min(cfg.teto, melhor)
  }

  function viabilidadeDaMeta(userId, competition, today) {
    const cfg = rules?.viabilidadeDaMeta
    const prova = competition?.events?.[0] ?? (competition?.distance ? { distance: competition.distance, stroke: competition.stroke, goalHundredths: competition.goalHundredths } : null)
    if (!cfg || !prova?.goalHundredths || ![50, 100, 200, 400].includes(prova.distance)) return null
    const nivel = nivelDosRitmos(profileResponse(userId).level)
    const por = temposPorEstilo(userId)
    const atualDe = (estilo) => {
      const tempos = por[estilo] ?? {}
      for (const d of [prova.distance, 200, 100, 400, 50]) {
        if (!tempos[d]) continue
        const t = estimarDistancia(rules, nivel, d, tempos[d].hundredths / 100, prova.distance)
        if (t) return t
      }
      return null
    }
    const estilo = prova.stroke ?? 'crawl'
    const atual = atualDe(estilo) ?? (estilo !== 'crawl' && atualDe('crawl') ? atualDe('crawl') * (rules.saidas?.fatorDoEstilo?.[estilo] ?? 1.3) : null)
    if (!atual) return null
    const meta = prova.goalHundredths / 100
    const semanas = Math.max(1, diasEntre(today, competition.date) / 7)
    const porSemana = Math.max(0, (atual - meta) / atual / semanas) * 100
    // (faixas pela evolução que o atleta já mostrou, se for maior que a padrão)
    // (faixas do subnível: quanto mais rápido, menor a melhora esperada; a evolução entra reduzida)
    const [baseCompativel, baseDesafiadora] = cfg.porSubnivel?.[profileResponse(userId).level?.subnivel] ?? [cfg.compativelAte, cfg.desafiadoraAte]
    const evolucao = evolucaoPorSemana(userId, today, cfg.evolucao)
    const compativelAte = Math.max(baseCompativel, (evolucao ?? 0) * (cfg.evolucao?.fator ?? 1))
    const desafiadoraAte = compativelAte + (baseDesafiadora - baseCompativel)
    const classe = porSemana <= compativelAte ? 'compativel' : porSemana <= desafiadoraAte ? 'desafiadora' : 'pouco_compativel'
    const r2 = (x) => Math.round(x * 100) / 100
    return { classe, melhoraPorSemana: r2(porSemana), tempoAtual: Math.round(atual * 100), evolucaoPorSemana: evolucao === null ? null : r2(Math.max(0, evolucao)) }
  }

  function acumulacaoJaFeita(preparationId) {
    const { de, ate } = acumulacaoFeita.get(preparationId) ?? {}
    return de && ate ? diasEntre(de, ate) + 1 : 0
  }

  // Evolução individual (DEC-C06), pelo que o app já mede: 'evoluindo' (sem nota pesada nas últimas 4
  // semanas e: a última avaliação de bloco "evoluiu", o degrau acima do inicial ou o Intermediário 3);
  // 'semEvolucao' (a última avaliação "manteve" ou pesada); null (sem dados: a regra do nível)
  const notesSinceDay = db.prepare('SELECT difficulty FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND difficulty IS NOT NULL AND date >= ?')
  const lastBlockReview = db.prepare('SELECT situacao FROM block_reviews WHERE user_id = ? ORDER BY fim DESC LIMIT 1')
  function evolucaoDe(userId, level, today, preparationId = null) {
    if (!level) return null
    const pesada = notesSinceDay.all(userId, maisDias(today, -28)).some((t) => t.difficulty >= pesadoDo(level.level))
    const ultima = lastBlockReview.get(userId)?.situacao ?? null
    const degrauSubiu = degrauAtualDe(userId, level.level) > degrauInicial(rules, level.level)
    // (intermediário: só equilibra A = T se já fez 3 semanas de Acumulação nesta preparação)
    const fezA = !preparationId || acumulacaoJaFeita(preparationId) >= (rules.periodizacao?.montagem?.primeiraAcumulacaoMinima ?? 21)
    if (!pesada && fezA && (ultima === 'evoluiu' || degrauSubiu || level.subnivel === 'intermediario3')) return 'evoluindo'
    if (ultima === 'manteve' || ultima === 'sobrecarga') return 'semEvolucao'
    return null
  }

  // Intermediário experiente (DEC-C16; usuário, 2026-12-01): o Intermediário 3, ou 12 semanas no nível
  // com evolução demonstrada nesse tempo (degrau acima do inicial, avaliação de bloco "evoluiu" ou subiu
  // de subnível dentro do intermediário). Os outros intermediários são recém-promovidos.
  const reviewEvolvedSince = db.prepare("SELECT COUNT(*) AS total FROM block_reviews WHERE user_id = ? AND situacao = 'evoluiu' AND fim >= ?")
  const firstTrainingOf = db.prepare('SELECT MIN(date) AS date FROM trainings WHERE user_id = ?')
  function velocidadeDoIntermediarioDe(userId, level, today) {
    if (level?.level !== 'intermediario') return null
    if (level.subnivel === 'intermediario3') return 'experiente'
    // desde quando é intermediário: a mudança de nível registrada; sem ela, a 1ª preparação como intermediário
    const historico = preparationsLevels.all(userId)
    const primeira = historico.find((p) => nivelDoSubnivel(p.subnivel) === 'intermediario')
    const desde = mudancaDeNivelEm(userId) ?? primeira?.created_at?.slice(0, 10) ?? firstTrainingOf.get(userId)?.date ?? today
    const semanas = diasEntre(desde, today) / 7
    if (semanas < (rules?.saidas?.intermediarioExperiente?.semanasNoNivel ?? 12)) return 'recem'
    const subiuSubnivel = historico.filter((p) => p.created_at.slice(0, 10) >= desde && nivelDoSubnivel(p.subnivel) === 'intermediario')
      .some((p, i, arr) => i > 0 && SUBLEVELS.indexOf(p.subnivel) > SUBLEVELS.indexOf(arr[0].subnivel))
    const evoluiu = degrauAtualDe(userId, 'intermediario') > degrauInicial(rules, 'intermediario') ||
      reviewEvolvedSince.get(userId, desde).total > 0 || subiuSubnivel
    return evoluiu ? 'experiente' : 'recem'
  }

  function bagagemDe(userId, today) {
    const completas = pastCompetitivePreparations.all(userId, today).filter((p) => {
      const fases = new Set(donePlansOf.all(userId, p.id).map((t) => parsePlan(t.plan)?.fase).filter(Boolean))
      return ['acumulacao', 'transicao', 'realizacao'].every((f) => fases.has(f))
    })
    if (completas.length < 2) return false
    const ultima = completas.at(-1)
    const notas = donePlansOf.all(userId, ultima.id).map((t) => t.difficulty).filter(Number.isInteger)
    if (notas.length === 0 || notas.reduce((a, b) => a + b, 0) / notas.length > 8) return false
    const row = readaptationRow.get(userId)
    const parouDepois = (row?.readaptation_trigger_date && row.readaptation_trigger_date > ultima.date) ||
      (breakStartsReadaptation(row?.recent_break) && (row?.recent_break_date ?? '') > ultima.date)
    return !parouDepois
  }

  // Início da volta dos estilos: a resposta da anamnese (1 mês ou mais parado); conta do 1º
  // treino feito depois dela (sem treino feito ainda: da data da resposta)
  // Pé de pato nos primeiros treinos da volta (pendência 7, usuário, 2026-12-06): parado de 1 a 6 meses (ou a
  // readaptação pelas faltas), os 'treinos' primeiros treinos; mais de 6 meses, 'semanas' semanas; quem nada
  // 'todoDiaAPartirDe' dias ou mais por semana, 'semanasTodoDia'. Conta do 1º treino feito depois da volta.
  // Devolve { ate } (até o dia), { restantes } (treinos) ou null.
  const doneCountFrom = db.prepare('SELECT COUNT(*) AS total FROM trainings WHERE user_id = ? AND completed_at IS NOT NULL AND date >= ?')
  function peDePatoNaVoltaDe(userId, profile, level, today) {
    const cfg = rules.readaptacao?.peDePato
    const r = level?.readaptacao
    if (!cfg || !r?.ativa) return null
    const longa = r.motivo === 'anamnese' && cfg.paradaLonga.includes(profile.recentBreak)
    if (r.motivo === 'anamnese' && !longa && !cfg.paradaCurta.includes(profile.recentBreak)) return null
    const inicio = r.primeiroTreino ?? today
    const todoDia = (profile.trainingDays ?? []).length >= cfg.todoDiaAPartirDe
    if (todoDia || longa) return { ate: maisDias(inicio, (todoDia ? cfg.semanasTodoDia : cfg.semanas) * 7 - 1) }
    const feitos = r.desde ? doneCountFrom.get(userId, r.desde).total : 0
    return feitos < cfg.treinos ? { restantes: cfg.treinos - feitos } : null
  }

  // Readaptação que começou agora (pelas faltas): os treinos já montados ganham o pé de pato da volta
  function peDePatoNosProximos(userId, today) {
    const { profile, level } = profileResponse(userId)
    const volta = profile && level ? peDePatoNaVoltaDe(userId, profile, level, today) : null
    if (!volta) return 0
    const athlete = prepareAthlete(rules, { ...atletaDe(userId), alivio: alivioDe(userId, level) })
    let mudados = 0
    upcomingWithDate.all(userId, today).forEach((row, i) => {
      const plano = JSON.parse(row.plan)
      if (!(volta.ate ? row.date <= volta.ate : i < volta.restantes) || plano.diaDeTeste || plano.peDePatoNaVolta) return
      const { treino, trocadas } = comPeDePatoNaPrincipal(rules, athlete, { partes: JSON.parse(row.parts), plano })
      if (!trocadas) return
      treino.plano = { ...treino.plano, peDePatoNaVolta: true }
      const f = legacyFields(treino.partes)
      replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
      mudados++
    })
    return mudados
  }

  // Aviso "você evoluiu" do nado contínuo (pendência 15)
  const saveContinuoAviso = db.prepare('INSERT INTO continuo_avisos (user_id, dados) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET dados = excluded.dados')
  const findContinuoAviso = db.prepare('SELECT dados FROM continuo_avisos WHERE user_id = ?')
  const deleteContinuoAviso = db.prepare('DELETE FROM continuo_avisos WHERE user_id = ?')

  // Parada de 3 meses ou mais (usuário, 2026-12-06): a readaptação é só de crawl, e os estilos começam a
  // contar do fim dela
  const paradaDe3Meses = (recentBreak) => (rules.periodizacao?.maisDezNaReadaptacao?.paradas ?? []).includes(recentBreak)
  const voltaDosEstilosDe = (userId) => {
    const row = readaptationRow.get(userId)
    if (!row || !breakStartsReadaptation(row.recent_break)) return null
    const fim = paradaDe3Meses(row.recent_break) ? readaptationState(userId).terminouEm : null
    const desde = fim ?? row.recent_break_date ?? '0000-01-01'
    return firstDoneFrom.get(userId, desde).date ?? (desde === '0000-01-01' ? null : desde)
  }

  // Fim (DEC-C67, resposta do usuário): os 3 últimos treinos desde a volta foram feitos, sem
  // falta entre eles, com nota abaixo do "pesado" do nível. Devolve true se terminou agora.
  function checkReadaptationEnd(userId, today, athlete) {
    const estado = readaptationState(userId)
    if (!estado.ativa || !estado.primeiroTreino) return false
    const cfg = rules.feedback ?? {}
    const n = rules.readaptacao?.treinosParaTerminar ?? 3
    const pesado = cfg.pesadoAPartirDe?.[athlete.level] ?? cfg.pesadoAPartirDe?.padrao ?? 8
    const ultimos = recentSince.all(userId, estado.primeiroTreino, today, n)
    if (ultimos.length < n || !ultimos.every((t) => t.completed_at && Number.isInteger(t.difficulty) && t.difficulty < pesado)) return false
    // (volta de 3 meses ou mais: os treinos estavam só com crawl; terminando, os próximos são refeitos com os estilos)
    const voltaSoCrawl = estado.motivo === 'anamnese' && paradaDe3Meses(findProfile.get(userId)?.recent_break)
    setReadaptationEnd.run(today, userId)
    // Os +10" da readaptação saem a partir do treino seguinte (DEC-L21 item 3): os treinos que
    // faltam ficam com o descanso normal, com as mesmas séries
    for (const row of upcomingWithPlan.all(userId, today)) {
      const plano = JSON.parse(row.plan)
      if (plano.maisDez !== 'readaptacao' || !plano.montagem) continue
      const montagem = plano.montagem.map((m) => (m?.dia ? { ...m, dia: { ...m.dia, descansoExtra: 0 } } : m))
      const novoPlano = { ...plano, montagem, maisDez: null }
      const partes = reRender(rules, athlete, { partes: JSON.parse(row.parts), plano: novoPlano })
      const f = legacyFields(partes)
      replaceTraining.run(JSON.stringify(partes), JSON.stringify(novoPlano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
    }
    logChange(userId, today, 'Readaptação concluída', `${n} treinos seguidos sem nota pesada: volta à carga normal do nível (sem os +10" na Acumulação)`)
    return voltaSoCrawl ? 'refazer' : true
  }
  // Sem resposta há mais de 21 dias: a falta provisória vira definitiva
  const markOldMissed = db.prepare(`
    UPDATE trainings SET missed_at = ? WHERE user_id = ? AND date < ? AND completed_at IS NULL AND missed_at IS NULL
  `)

  // A regra de faltas vale hoje? Falta = treino que passou e não foi feito (marcado como
  // falta ou ainda sem resposta: a mesma definição do Resumo e da sequência). Devolve a regra
  // do nível ou null.
  function absenceRule(userId, today, athlete) {
    const regra = rules.faltas?.[athlete.level]
    if (!regra) return null
    let seguidas = 0
    for (const t of pastTrainings.all(userId, today)) {
      if (t.completed_at) break
      seguidas++
    }
    if (seguidas === 0) return null
    if (regra.faltasSeguidasMaisQue !== undefined) {
      // Quem treina 4 vezes ou mais por semana precisa de mais faltas seguidas
      const limite = typeof regra.faltasSeguidasMaisQue === 'number' ? regra.faltasSeguidasMaisQue
        : athlete.trainingDays.length >= 4 ? regra.faltasSeguidasMaisQue['4xOuMais'] : regra.faltasSeguidasMaisQue.ate3x
      return seguidas > limite ? regra : null
    }
    const ultimo = lastCompleted.get(userId).date
    return (ultimo ? diasEntre(ultimo, today) : Infinity) >= regra.diasSemTreinar ? regra : null
  }

  // O alívio por faltas em vigor nos próximos treinos que faltam fazer (sobrevive quando o
  // app refaz os treinos). Cada treino guarda as intensidades de antes, para desfazer.
  // Devolve quantos treinos ficaram mais leves agora.
  function applyAbsenceRelief(userId, today) {
    const a = reliefOf(userId)
    if (!a) return 0
    const { como, total } = JSON.parse(a.dados || '{}')
    const restantes = Math.max(0, (total ?? a.treinos_restantes) - doneWithRelief.get(userId, a.id).total)
    if (restantes !== a.treinos_restantes) setRemaining.run(restantes, a.id)
    if (restantes === 0) {
      endAdaptation.run(new Date().toISOString(), a.id)
      return 0
    }
    const athlete = atletaDe(userId)
    if (!athlete) return 0
    let aplicados = 0
    for (const row of upcomingForRelief.all(userId, today).slice(0, restantes)) {
      const plano = JSON.parse(row.plan)
      if (plano.alivioFaltas === a.id) continue
      const treino = { partes: JSON.parse(row.parts), plano }
      // (já mais leve por uma versão antiga do app: só marca)
      const novo = plano.maisLeve ? { partes: treino.partes, plano: { ...plano } } : lightenTraining(rules, athlete, treino, como)
      novo.plano.alivioFaltas = a.id
      if (!plano.maisLeve) novo.plano.antesDoAlivio = intensitiesOf(treino)
      const f = legacyFields(novo.partes)
      replaceTraining.run(JSON.stringify(novo.partes), JSON.stringify(novo.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
      aplicados++
    }
    return aplicados
  }

  // "Fiz" num treino que era falta provisória e a regra deixou de valer: o alívio sai dos
  // treinos (se nenhum treino mais leve foi feito ainda)
  function undoAbsenceRelief(userId, a, athlete) {
    endAdaptation.run(new Date().toISOString(), a.id)
    for (const row of upcomingForRelief.all(userId, '0000-01-01')) {
      const plano = JSON.parse(row.plan)
      if (plano.alivioFaltas !== a.id) continue
      const { alivioFaltas: _a, antesDoAlivio, ...resto } = plano
      const treino = antesDoAlivio
        ? restoreIntensities(rules, athlete, { partes: JSON.parse(row.parts), plano: resto }, antesDoAlivio)
        : { partes: JSON.parse(row.parts), plano: resto }
      const f = legacyFields(treino.partes)
      replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
    }
  }

  // Confere as faltas (ao abrir o app, ao marcar falta e ao concluir um treino):
  // 1. sem resposta há mais de 21 dias vira falta definitiva;
  // 2. mais de 2 semanas sem continuidade: guarda a data do gatilho da readaptação (DEC-L21);
  // 3. a regra de faltas: os próximos treinos mais leves, como adaptação temporária para os
  //    2 próximos treinos feitos (1 no avançado); a regra deixou de valer antes de fazer um
  //    deles ("Fiz" num treino sem resposta): o alívio sai.
  // Devolve quantos treinos ficaram mais leves agora.
  function checkAbsences(userId, today) {
    const athlete = atletaDe(userId)
    if (!athlete) return 0
    const cfg = rules.faltas ?? {}
    db.exec('BEGIN')
    try {
      markOldMissed.run(new Date().toISOString(), userId, maisDias(today, -(cfg.perguntarDosUltimosDias ?? 21)))
      // Readaptação: desde o último treino feito (ou o primeiro treino, se nunca fez)
      const desde = lastCompleted.get(userId).date ?? firstPastTraining.get(userId, today).date
      const gatilho = readTrigger.get(userId)?.readaptation_trigger_date ?? null
      if (desde && diasEntre(desde, today) > (cfg.readaptacaoDepoisDeDias ?? 14) && (!gatilho || gatilho <= desde)) {
        setTrigger.run(today, userId)
        peDePatoNosProximos(userId, today)
      }
      // Readaptação: terminou? (a cada treino concluído com nota)
      const fimDaReadaptacao = checkReadaptationEnd(userId, today, athlete)
      const regra = absenceRule(userId, today, athlete)
      let a = reliefOf(userId)
      if (a && !regra) {
        const { total } = JSON.parse(a.dados || '{}')
        if (doneWithRelief.get(userId, a.id).total === 0 && a.treinos_restantes === total) {
          undoAbsenceRelief(userId, a, athlete)
          logChange(userId, today, '"Fiz" em treino que estava sem resposta', 'os treinos mais leves voltaram ao normal')
        }
        a = null
      } else if (!a && regra) {
        insertAdaptation.run(userId, 'alivio_faltas', JSON.stringify({ como: regra.comoDiminuir, total: regra.treinosMaisLeves }),
          regra.treinosMaisLeves, 'faltas', new Date().toISOString())
        logChange(userId, today, regra.diasSemTreinar !== undefined ? `${regra.diasSemTreinar} dias ou mais sem treinar` : 'Faltas seguidas',
          regra.treinosMaisLeves === 1 ? '1º treino da volta mais leve' : `${regra.treinosMaisLeves} próximos treinos mais leves`)
      }
      const aplicados = applyAbsenceRelief(userId, today)
      db.exec('COMMIT')
      // Volta de 3 meses ou mais (usuário, 2026-12-06): só crawl até a readaptação acabar — acabou, os treinos que faltam
      // são refeitos com os estilos (voltando aos poucos: voltaDosEstilos)
      if (fimDaReadaptacao === 'refazer') buildPeriodization(userId, today, 'Readaptação concluída: os estilos voltam aos treinos')
      return aplicados
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }

  // Feedback pesado ou fácil (DEC-L31 item 2): muda só a carga dos treinos futuros, com as
  // mesmas séries (a principal fica com mais ou menos repetições). Pesado: os 2 primeiros
  // também ficam sem A3. Devolve quantos treinos mudaram.
  // Camadas de redução (DEC-C85): cada redução entra como camada; a volta desfaz a última primeiro (LIFO)
  const pushLayer = db.prepare('INSERT INTO load_layers (user_id, motivo, passo, created_at) VALUES (?, ?, ?, ?)')
  const lastLayer = db.prepare('SELECT * FROM load_layers WHERE user_id = ? AND removed_at IS NULL ORDER BY id DESC LIMIT 1')
  const popLayer = db.prepare('UPDATE load_layers SET removed_at = ? WHERE id = ?')
  const activeLayers = db.prepare('SELECT motivo, passo, created_at FROM load_layers WHERE user_id = ? AND removed_at IS NULL ORDER BY id')
  function registrarCamada(userId, today, carga, passo, motivo) {
    if (carga < 0) {
      pushLayer.run(userId, motivo ?? 'notas pesadas', Math.abs(passo), new Date().toISOString())
    } else if (carga > 0) {
      const ultima = lastLayer.get(userId)
      if (ultima) {
        popLayer.run(new Date().toISOString(), ultima.id)
        logChange(userId, today, 'Volta da carga', `desfeita a redução mais recente (${ultima.motivo})`)
      }
    }
  }

  function adjustLoad(userId, today, { carga, foco = null, passo: passoFixo = null, motivo = null }) {
    const { profile, trainingTime400: time400, level } = profileResponse(userId)
    const athlete = { ...profile, level: level.level, recemIntermediario: level.recemIntermediario, nivelAntesDaParada: level.nivelAntesDaParada, time400, ritmoDaVelocidade: ritmoDaVelocidadeDe(userId, profile, level), alivio: alivioDe(userId, level) }
    const cfg = rules.feedback ?? {}
    const cond = inConditioning(rules, athlete) ? rules.condicionamento : null
    const minimo = cfg.fatorMinimo ?? 0.5
    const maximo = (cond ? cond.fatorMaximo : cfg.fatorMaximo) ?? 1
    const passo = carga * (passoFixo ?? cfg.ajusteDaPrincipal ?? 0.1)
    registrarCamada(userId, today, carga, passo, motivo)
    let mudados = 0
    db.exec('BEGIN')
    try {
      upcomingOrdered.all(userId, today, 500).forEach((row, k) => {
        const plano = JSON.parse(row.plan)
        if (!plano.montagem) return
        const antes = plano.cargaDoAtleta ?? plano.fatorPrincipal ?? 1
        const depois = Math.round(Math.min(maximo, Math.max(minimo, antes + passo)) * 100) / 100
        let treino = { partes: JSON.parse(row.parts), plano }
        if (depois !== antes) treino = rescaleTraining(rules, athlete, treino, depois / antes)
        treino.plano = {
          ...treino.plano,
          cargaDoAtleta: depois,
          fatorPrincipal: Math.round((plano.fatorPrincipal ?? antes) * (depois / antes) * 100) / 100,
          carga,
          // (o foco do feedback fica registrado; as séries já sorteadas não mudam)
          foco: foco ?? plano.foco ?? null,
        }
        // Pesado: os 2 primeiros sem A3 (como antes)
        if (carga < 0 && k < 2) {
          const semA3 = lightenTraining(rules, athlete, treino, 'tirarA3')
          const { maisLeve: _marca, ...planoSemMarca } = semA3.plano
          treino = { partes: semA3.partes, plano: { ...planoSemMarca, semA3PorFeedback: true } }
        }
        const f = legacyFields(treino.partes)
        replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
        mudados++
      })
      // Pesado com motivo (faltou ar / faltou força): adaptação temporária nos próximos treinos
      // (a mais nova substitui a anterior)
      if (carga < 0 && foco) {
        const agora = new Date().toISOString()
        endAdaptations.run(agora, userId, 'foco_%')
        // (vale para os treinos das próximas 2 semanas: até o dia `ate`, sem ele)
        const dias = (cfg.focoTemporario?.semanas ?? 2) * 7
        insertAdaptation.run(userId, `foco_${foco}`, JSON.stringify({ ate: maisDias(today, dias) }), 0, 'feedback', agora)
      }
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
    if (mudados > 0) {
      const pct = Math.round(Math.abs(passo) * 100)
      const focoTexto = { respiracao: '; faltou ar: repetições longas divididas ao meio nas próximas 2 semanas', forca: '; faltou força: menos pé de pato, mais palmar nas próximas 2 semanas' }
      logChange(userId, today,
        carga < 0 ? 'Feedback pesado em 3 treinos seguidos' : 'Feedback fácil em 3 treinos seguidos',
        `série principal ${carga < 0 ? '−' : '+'}${pct}% em ${mudados} ${mudados === 1 ? 'treino' : 'treinos'}${carga < 0 ? ' (sem A3 nos 2 primeiros)' : ''}${carga < 0 && foco ? focoTexto[foco] ?? '' : ''}`,
        { carga, foco })
    }
    applyActiveAdaptations(userId, today)
    return mudados
  }

  // Monta (ou refaz) todos os treinos da periodização, de hoje até o fim, e guarda no
  // banco com o plano interno de cada um. Os dias com treino concluído ficam como estão.
  // Periodização: do dia da preparação até a prova alvo; sem prova, `semanasSemProva` semanas.
  // Entre periodizações não há mais semana de recuperação (usuário, 2026-12-06): se a nova começa no dia
  // seguinte ao fim da anterior (sem nenhum dia de treino no meio), os primeiros treinos ficam mais leves.
  // Depois da prova alvo: sempre emendada (menos com o descanso completo); misto: a cada bloco novo.
  const previousPreparation = db.prepare('SELECT id, status, goal, created_at FROM preparations WHERE user_id = ? AND id < ? ORDER BY id DESC LIMIT 1')
  const ultimoTreinoDaPreparacao = db.prepare('SELECT MAX(date) AS d FROM trainings WHERE preparation_id = ?')
  function periodizacaoEmendada(userId, { posProva, descansoCompleto, misto, inicio, profile }) {
    if (posProva) return !descansoCompleto
    if (misto) return true
    const atual = findCurrentPreparation.get(userId)
    const anterior = atual ? previousPreparation.get(userId, atual.id) : null
    const ultimo = anterior ? ultimoTreinoDaPreparacao.get(anterior.id)?.d : null
    if (!ultimo || ultimo >= inicio) return false
    // (a anterior chegou ao fim: a prova passou ou as semanas da periodização sem prova se cumpriram)
    const semanas = rules.periodizacao?.semanasSemProva ?? 8
    if (anterior.status !== 'encerrada' && diasEntre(anterior.created_at.slice(0, 10), ultimo) < semanas * 7 - 7) return false
    for (let d = maisDias(ultimo, 1); d < inicio; d = maisDias(d, 1)) {
      if ((profile?.trainingDays ?? []).includes(new Date(`${d}T12:00:00Z`).getUTCDay())) return false
    }
    return true
  }

  // Tudo o que o gerador precisa para montar os treinos do atleta a partir de hoje
  function periodizationInput(userId, today) {
    const { profile, trainingTime400: time400, level } = profileResponse(userId)
    if (!profile) throw new HttpError(409, 'Responda a anamnese antes de gerar treinos.')

    const preparacao = preparationResponse(userId, today)
    const ativa = preparacao?.active ? preparacao : null
    // Modalidade da prova alvo (ex.: triatlo), para a regra da recuperação
    const modalidade = ativa?.competition?.modality ?? null
    // Depois da prova alvo (DEC-L18 item 2 + DEC-C77): semana de recuperação e, até o atleta escolher
    // uma nova competição ou treinar sem prova, Acumulação (a partir do dia seguinte à prova)
    const posProva = preparacao?.status === 'encerrada' && preparacao.goal === 'competir' ? preparacao.competition?.date ?? null : null
    // Misto e saúde (DEC-L18 itens 4 e 5): blocos de 8 semanas seguidos, sem fim; o bloco de hoje
    const desde = [ativa?.createdAt?.slice(0, 10) ?? today, today].sort()[0]
    const semanasDoBloco = (rules.periodizacao?.semanasSemProva ?? 8) * 7
    const blocoDeHoje = ['misto', 'saude'].includes(ativa?.goal) ? maisDias(desde, Math.floor(diasEntre(desde, today) / semanasDoBloco) * semanasDoBloco) : desde
    // Prova adiada ou antecipada: a periodização recomeça a contar do dia da troca (DEC-C02, C03)
    const remontada = ativa?.goal === 'competir' && ativa.replanFrom && ativa.replanFrom <= today ? ativa.replanFrom : null
    const inicio = posProva ? maisDias(posProva, 1) : remontada ?? blocoDeHoje
    const semanas = rules.periodizacao?.semanasSemProva ?? 8
    const semProva = new Date(`${inicio}T12:00:00Z`)
    semProva.setUTCDate(semProva.getUTCDate() + semanas * 7 - 1)
    const fim = ativa?.goal === 'competir' && ativa.competition?.date ? ativa.competition.date : semProva.toISOString().slice(0, 10)
    // Teste da periodização no começo da Transição: quem tem o teste registrado, desde a
    // 1ª vez; quem só informou o tempo, a partir da 2ª vez que gera os treinos. Prova alvo
    // de 400 m em piscina: o teste é a própria prova (no fim da Realização).
    const regra = rules.testeNaPeriodizacao
    const geracao = countPreparations.get(userId).total
    const aPartirDe = time400?.source === 'teste' ? regra?.aPartirDaGeracao?.tempoDoTeste ?? 1 : regra?.aPartirDaGeracao?.tempoInformado ?? 2
    const provaDe400 = regra?.excecao?.modalidades?.includes(modalidade) && (ativa?.competition?.distance
      ? ativa.competition.distance === Number(regra.excecao.prova)
      : new RegExp(`\\b${regra.excecao.prova}\\b`).test(ativa?.competition?.event ?? ''))
    // O atleta respondeu se quer o teste: vale a resposta. Sem resposta: a regra (a partir da geração)
    const escolheu = ativa?.withTest ?? null
    // Teste (DEC-L16 + usuário, 2026-11-30): só se a prova for diferente da preparação anterior E o atleta
    // quiser; e nunca de novo se o teste desta preparação já foi feito (refazer os treinos não marca outro)
    const testeJaFeito = ativa?.id ? testDoneInPreparation.get(ativa.id).total > 0 : false
    const testeNaTransicao = Boolean(regra && time400 && !provaDe400 && !testeJaFeito && provaDiferenteDaAnterior(userId, ativa) &&
      (escolheu === null ? geracao >= aPartirDe : escolheu))

    let seriesAnteriores = []
    try {
      const ultimo = lastPartsBefore.get(userId, today)
      seriesAnteriores = ultimo ? [...seriesUsadas(JSON.parse(ultimo.parts))] : []
    } catch {
      seriesAnteriores = []
    }
    return {
      rules, library, today, seriesAnteriores,
      // Biblioteca nova (séries do admin): o gerador usa quando a chave está ligada (Etapa 3)
      bibliotecaNova: lerBibliotecaNova(),
      historico: readHistory(userId),
      fatorDoProximo: nextFactor(userId, today),
      // Avaliação do bloco que terminou: o próximo começa um passo acima ou abaixo (DEC-L18 item 6)
      ajusteDoBloco: pendingReview.get(userId)?.ajuste ?? 0,
      inicioDosTreinos: [firstTrainingDate.get(userId)?.date ?? today, today].sort()[0],
      periodizacao: {
        // Número do 1º treino: os da periodização até ontem + os desta preparação já feitos de hoje em diante.
        // Nova preparação recomeça do Treino 1; gerar de novo na mesma (readaptar) continua a contagem
        inicio, fim, testeNaTransicao,
        numeroInicial: countSince.get(userId, inicio, today).total + countDoneOfPreparationFrom.get(userId, findCurrentPreparation.get(userId)?.id ?? -1, today).total + 1,
        // 1ª preparação: nomes por extenso nos treinos (com a abreviação entre parênteses)
        primeira: geracao <= 1,
        // Sem prova (condicionamento ou saúde): periodização padrão A-T-R
        semProva: !(ativa?.goal === 'competir' && ativa.competition),
        // Competir sem data (DEC-L18 item 1 + DEC-C76): Acumulação com 1 treino de Transição a cada 3
        // semanas, nunca Realização
        semData: ativa?.goal === 'competir' && !ativa.competition,
        posProva,
        // (DEC-C77: a semana de recuperação sem treinos, se ele escolheu descanso completo)
        descansoCompleto: Boolean(posProva && findCurrentPreparation.get(userId)?.descanso_pos_prova),
        // Misto: A 35 + T 21, sem Realização (DEC-L18 item 4; sem a semana de recuperação, usuário 2026-12-06)
        misto: ativa?.goal === 'misto',
        // Começou logo depois do fim da anterior (usuário, 2026-12-06): os 1 ou 2 primeiros treinos mais leves
        emendada: periodizacaoEmendada(userId, { posProva, descansoCompleto: Boolean(posProva && findCurrentPreparation.get(userId)?.descanso_pos_prova),
          misto: ativa?.goal === 'misto' && blocoDeHoje > desde, inicio, profile }),
        // As importantes (prioridade A ou B), menos a prova alvo
        provas: competitionsBetween.all(userId, today, fim)
          .filter((c) => c.id !== ativa?.competition?.id && (rules.periodizacao?.provaIntermediaria?.prioridades ?? []).includes(c.priority))
          .map((c) => c.date),
      },
      athlete: {
        // Microtestes e balizadora (DEC-C11, C13, C38, C47, C51)
        ...microtestesDo(userId, today),
        // Prioridades do atleta (DEC-C58, C72)
        prioridades: prioridadesDe(userId),
        ...profile, level: level.level, recemIntermediario: level.recemIntermediario, nivelAntesDaParada: level.nivelAntesDaParada, time400, modalidade,
        // Estilos que o atleta quer treinar nesta preparação (DEC-C95): os que ele nada, menos os retirados
        strokes: estilosDaPreparacao(profile, ativa),
        // Volta de 1 mês ou mais parado (DEC-L21 item 5): borboleta, costas e peito começam curtos,
        // contando do 1º treino depois da volta
        voltaDosEstilos: voltaDosEstilosDe(userId),
        // Pé de pato na principal nos primeiros treinos da volta (pendência 7)
        peDePatoNaVolta: peDePatoNaVoltaDe(userId, profile, level, today),
        // +10" na Acumulação (DEC-L20 L20.8 + DEC-L21): no 1º A1 da 1ª periodização, da volta de mais
        // de 6 meses, de quem tem problema de saúde e do Iniciante 1 e 2; em toda Acumulação na readaptação
        maisDez: {
          primeiroA1: countPreparations.get(userId).total <= 1 || recemPromovido(userId, level) || ['6m_1a', '1_2a', 'mais_2a', 'mais_6m'].includes(profile.recentBreak) ||
            Boolean(profile.injuries) || Boolean(profile.parq?.sim) || ['iniciante1', 'iniciante2'].includes(level.subnivel),
          // (só quem ficou parado 3 meses ou mais — usuário, 2026-12-06; a readaptação pelas faltas não soma)
          todaAcumulacao: Boolean(level.readaptacao?.ativa) && level.readaptacao.motivo === 'anamnese' && paradaDe3Meses(profile.recentBreak),
        },
        // Volta de 3 meses ou mais: só crawl enquanto a readaptação durar (usuário, 2026-12-06)
        soCrawlNaVolta: Boolean(level.readaptacao?.ativa) && level.readaptacao.motivo === 'anamnese' && paradaDe3Meses(profile.recentBreak),
        // Montagem do ATR (DEC-L20): o subnível (padrões curtos) e a "bagagem" (L20.7)
        subnivel: level.subnivel ?? null,
        // Intermediário experiente ou recém-promovido (DEC-C16, C18, C19): a velocidade
        velocidadeDoIntermediario: velocidadeDoIntermediarioDe(userId, level, today),
        // Prova antecipada ou adiada (DEC-C06): a evolução de cada atleta conta na remontagem
        evolucaoNaRemontada: remontada ? evolucaoDe(userId, level, today, ativa.id) : null,
        // (prova antecipada: o avançado que já fez a 1ª Acumulação pode ir direto à Transição; o
        // iniciante e o intermediário mantêm a Acumulação, DEC-C03)
        bagagem: bagagemDe(userId, today) || (remontada && level.level === 'avancado' && acumulacaoJaFeita(ativa.id) >= (rules.periodizacao?.montagem?.primeiraAcumulacaoMinima ?? 21)),
        // Estilos com teste próprio (DEC-L25 + L32): o ritmo do estilo pela tabela de degraus, como
        // fator sobre o crawl; sem teste do estilo, o fator padrão (crawl +30%)
        fatoresDosEstilos: fatoresDosEstilosDe(userId, profile, level, time400),
        ritmoDaVelocidade: ritmoDaVelocidadeDe(userId, profile, level),
        alivio: alivioDe(userId, level),
        // Ritmo médio com descansos (segundos por metro) para dividir o treino em metros (DEC-C83)
        ritmoMedio: ritmoMedioDe(userId, rules),
        // Avançado começando agora (1ª periodização no app) com algum "sim" no PAR-Q: velocidade
        // aos poucos a partir do início da preparação (DEC-L37 item 4)
        velocidadeAosPoucos: level.level === 'avancado' && profile.parq?.sim && countPreparations.get(userId).total <= 1 && ativa
          ? (ativa.createdAt ?? today).slice(0, 10) : null,
        // Modelo de treino e a prova alvo (distância, estilo e meta), para o Específico
        modelo: ativa?.model ?? 'geral',
        // Objetivo (saúde e misto têm os treinos de saúde) e, no misto, como mistura
        objetivo: ativa?.goal ?? null,
        mistura: ativa?.mix ?? null,
        prova: ativa?.competition?.distance
          ? { distancia: ativa.competition.distance, estilo: ativa.competition.stroke, metaCentesimos: ativa.competition.goalHundredths, modalidade }
          : null,
        // Todas as provas da competição alvo (os estilos da série principal; a mais longa
        // é a distância que o atleta precisa conseguir nadar sem parar)
        provas: (ativa?.competition?.events ?? []).map((e) => ({ distancia: e.distance, estilo: e.stroke, metaCentesimos: e.goalHundredths ?? null })),
        // Estilos das outras provas importantes (prioridade B) da preparação: também entram
        // nos treinos, junto com o da prova alvo
        estilosImportantes: ativa?.goal === 'competir' ? [...new Set(competitionsBetween.all(userId, today, fim)
          .filter((c) => c.id !== ativa?.competition?.id && c.priority === 'B')
          .flatMap((c) => parseEvents(c).map((e) => e.stroke)).filter(Boolean))] : [],
        // As provas importantes inteiras (distância, estilo e meta), para o Específico da Transição
        provasImportantes: ativa?.goal === 'competir' ? competitionsBetween.all(userId, today, fim)
          .filter((c) => c.id !== ativa?.competition?.id && c.priority === 'B')
          .flatMap((c) => parseEvents(c).map((e) => ({ distancia: e.distance, estilo: e.stroke, metaCentesimos: e.goalHundredths ?? null })))
          .filter((p) => p.distancia && p.estilo) : [],
      },
    }
  }

  // Monta (ou refaz) todos os treinos da periodização, de hoje até o fim, e guarda no
  // banco com o plano interno de cada um. Os dias com treino concluído ficam como estão.
  function buildPeriodization(userId, today, motivo = 'Treinos gerados de novo') {
    const jaFeitos = new Set(completedDates.all(userId, today).map((r) => r.date))
    const trainings = generateTrainings({ ...periodizationInput(userId, today), datasOcupadas: [...jaFeitos] }).filter((t) => !jaFeitos.has(t.date))

    const now = new Date().toISOString()
    // Cada treino guarda de qual preparação veio (DEC-L41 item 1)
    const preparationId = findCurrentPreparation.get(userId)?.id ?? null
    let replaced = 0
    db.exec('BEGIN')
    try {
      replaced = Number(deleteUpcoming.run(userId, today).changes)
      for (const t of trainings) {
        const f = legacyFields(t.partes)
        insertGenerated.run(
          userId, t.date, t.title, f.warmUp, f.speed, f.mainSeries, f.release, now,
          JSON.stringify(t.partes), JSON.stringify(t.plano), preparationId,
        )
      }
      // (a avaliação do bloco entrou na carga destes treinos)
      applyReviews.run(now, userId)
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
    // Histórico (DEC-L42): a 1ª vez guarda o planejamento original; depois, registra a alteração
    if (preparationId) {
      if (!findOriginal.get(preparationId)) {
        const original = trainingsOfPreparation.all(userId, preparationId)
          .map((r) => resumoDoTreino(r.date, r.title, JSON.parse(r.parts ?? '[]'), JSON.parse(r.plan ?? 'null')))
        insertOriginal.run(preparationId, userId, JSON.stringify(original), now)
      } else {
        logChange(userId, today, motivo, `${trainings.length} ${trainings.length === 1 ? 'treino refeito' : 'treinos refeitos'} a partir de ${today.split('-').reverse().slice(0, 2).join('/')}`)
      }
    }
    // As adaptações temporárias sobrevivem quando o app refaz os treinos (DEC-L31 item 1)
    applyActiveAdaptations(userId, today)
    return { trainings, replaced }
  }

  // Tempo novo (teste de 400 m ou da anamnese): reescreve os treinos que ainda não foram
  // feitos com os tempos atuais. Devolve quantos treinos foram atualizados.
  // Alívio (pendência 17): mudou depois do feedback -> os cards dos treinos já montados são refeitos
  // (mais descanso; no Alívio 2, o modo um abaixo). As séries não mudam.
  const NOME_DO_ALIVIO = ['Fim do alívio: descansos e intensidades normais', 'Alívio 1: mais descanso nas repetições', 'Alívio 2: intensidades um pouco mais leves (e mais descanso)']
  function aplicarAlivio(userId, today) {
    const { level } = profileResponse(userId)
    if (!level || !rules?.ritmos?.alivio) return 0
    const atual = alivioDe(userId, level)
    const aplicado = parsePlan(nextPlan.get(userId, today)?.plan)?.alivio ?? 0
    if (atual === aplicado) return 0
    const mudados = refreshTimesFor(userId, today, { semLog: true })
    if (mudados > 0) logChange(userId, today, NOME_DO_ALIVIO[atual], `${mudados} ${mudados === 1 ? 'treino refeito' : 'treinos refeitos'} (as séries não mudaram)`)
    return mudados
  }

  function refreshTimesFor(userId, today = new Date().toISOString().slice(0, 10), { semLog = false } = {}) {
    const { profile, trainingTime400: time400, level } = profileResponse(userId)
    if (!profile || !level) return 0
    // Ficou sem tempo nenhum: volta ao planejamento sem tempos (descanso no lugar do cd,
    // ritmo por extenso, sem AC e o teste depois de 1 mês de treino)
    if (!time400) {
      if (upcomingWithPlan.all(userId, today).length === 0) return 0
      return buildPeriodization(userId, today, 'Tempo de 400 m apagado: planejamento sem tempos').trainings.length
    }
    const athlete = { ...profile, level: level.level, recemIntermediario: level.recemIntermediario, nivelAntesDaParada: level.nivelAntesDaParada, time400, ritmoDaVelocidade: ritmoDaVelocidadeDe(userId, profile, level), alivio: alivioDe(userId, level) }
    let atualizados = 0
    db.exec('BEGIN')
    try {
      for (const row of upcomingWithPlan.all(userId, today)) {
        const plano = JSON.parse(row.plan)
        if (!plano.montagem) continue
        const partes = refreshTimes(rules, athlete, { partes: JSON.parse(row.parts), plano })
        const f = legacyFields(partes)
        replaceTraining.run(JSON.stringify(partes), JSON.stringify({ ...plano, alivio: athlete.alivio ?? 0 }), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
        atualizados++
      }
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
    if (atualizados > 0 && !semLog) logChange(userId, today, 'Tempo novo de 400 m', `tempos de ${atualizados} ${atualizados === 1 ? 'treino atualizados' : 'treinos atualizados'} (as séries não mudaram)`)
    return atualizados
  }

  function preparationResponse(userId, today) {
    const row = findCurrentPreparation.get(userId)
    if (!row) return null
    const competitionRow = row.competition_id ? findCompetition.get(row.competition_id, userId) : null
    const competition = competitionRow ? publicCompetition(competitionRow) : null
    const especifico = podeUsarEspecifico({ goal: row.goal, competition, profile: profileOf(userId) })
    // A prova alvo passou: a preparação fica encerrada (DEC-L41)
    let status = row.status ?? 'ativa'
    if (status === 'ativa' && row.goal === 'competir' && competition && competition.date < today) {
      closePreparation.run(row.id)
      status = 'encerrada'
    }
    // A prova alvo passou: uma avaliação pós-competição por prova e estilo (DEC-C111)
    if (status === 'encerrada' && row.goal === 'competir' && competitionRow && competition.date < today) {
      const agora = new Date().toISOString()
      for (const e of parseEvents(competitionRow)) {
        if (e.distance && e.stroke) insertRaceEvaluation.run(userId, competitionRow.id, row.id, e.distance, e.stroke, agora)
      }
    }
    return {
      id: row.id,
      status,
      goal: row.goal,
      competition,
      // Modelo de treino: Geral ou Específico da prova (só para quem pode usar)
      model: especifico.ok ? row.model : 'geral',
      // Objetivo misto: como mistura condicionamento e saúde
      mix: row.mix ? JSON.parse(row.mix) : null,
      // Quer o teste de 400 m nesta preparação? (null = não perguntado)
      withTest: row.with_test === null || row.with_test === undefined ? null : row.with_test === 1,
      especifico,
      createdAt: row.created_at,
      replanFrom: row.replan_from ?? null,
      // (a escolha guardada: null = todos os que ele nada)
      estilosTreino: (() => {
        try {
          return row.estilos_treino ? JSON.parse(row.estilos_treino) : null
        } catch {
          return null
        }
      })(),
      // Estilos desta preparação (DEC-C95): os que ele nada, com o quanto contribuem para a prova
      estilos: (() => {
        const profile = profileOf(userId)
        const nada = profile?.strokes ?? []
        const naProva = new Set((competition?.events ?? []).map((e) => e.stroke))
        const treina = new Set(estilosDaPreparacao(profile, row))
        return nada.map((e) => ({
          estilo: e, treina: treina.has(e),
          contribui: e === 'crawl' ? 'base' : row.goal !== 'competir' || !competition ? 'ok' : naProva.has(e) || (naProva.has('medley') && e !== 'medley') ? 'prova' : 'pouco',
        }))
      })(),
      // Depois da prova (DEC-C77): escolheu descanso completo na semana de recuperação?
      descansoPosProva: row.descanso_pos_prova === null || row.descanso_pos_prova === undefined ? null : row.descanso_pos_prova === 1,
      // Simulações da prova já marcadas nesta preparação (DEC-C32: no máximo 2)
      simulacoes: row.goal === 'competir' ? trainingsOfPreparation.all(userId, row.id).filter((t) => parsePlan(t.plan)?.simulacao).length : 0,
      // Menos de 21 dias da preparação até a prova (DEC-L17 item 4): "Tempo curto: a preparação será reduzida."
      tempoCurto: row.goal === 'competir' && Boolean(competition) && competition.date >= today &&
        diasEntre(row.created_at.slice(0, 10), competition.date) < (rules?.periodizacao?.tempoCurtoAbaixoDeDias ?? 21),
      // A meta da prova alvo é compatível, desafiadora ou pouco compatível? (DEC-L15 L15.4 e L15.10)
      viabilidade: row.goal === 'competir' && competition && competition.date >= today ? viabilidadeDaMeta(userId, competition, today) : null,
      // Condicionamento: o bloco de 8 semanas terminou (DEC-L18 item 3): nada novo até o atleta confirmar
      blocoConcluido: row.goal === 'condicionamento' && countOfPreparation.get(row.id).total > 0 &&
        countUpcomingGenerated.get(userId, today).total === 0,
      // Preparação ainda vale se não tem prova ou se a prova ainda não passou
      active: row.goal !== 'competir' || (competition !== null && competition.date >= today),
    }
  }

  return {
    // GET /api/athlete-profile -> anamnese (ou null), tempo nos 400 m e nível calculado
    // GET /api/feedback/rules -> como a nota da série principal muda os próximos treinos, com
    // os números do nível do atleta (para explicar na 1ª vez que ele conclui um treino)
    getFeedbackRules(req, res) {
      const user = requireUser(req)
      const nivel = profileResponse(user.id).level?.level ?? null
      const cfg = rules.feedback ?? {}
      sendJson(res, 200, {
        nivel,
        treinosEmSequencia: cfg.treinosEmSequencia ?? 3,
        // Pesado: nota a partir disso (o avançado, que já está acostumado, só a partir de 9)
        pesadoAPartirDe: cfg.pesadoAPartirDe?.[nivel] ?? cfg.pesadoAPartirDe?.padrao ?? 8,
        // Fácil: nota até isso (ou bem abaixo do esperado do treino)
        facilAteNota: cfg.facilAteNota ?? 3,
        // Motivo: a partir de 8; o avançado só a partir de 9
        perguntarMotivoAPartirDe: cfg.perguntarMotivoAPartirDe?.[nivel] ?? cfg.perguntarMotivoAPartirDe?.padrao ?? 8,
      })
    },

    getProfile(req, res) {
      const user = requireUser(req)
      sendJson(res, 200, profileResponse(user.id))
    },

    // PUT /api/athlete-profile -> cria ou atualiza a anamnese
    async saveProfile(req, res) {
      const user = requireUser(req)
      const profile = validateProfile(await readJson(req))
      const now = new Date().toISOString()
      const anterior = findProfile.get(user.id)
      const antes = anterior?.reported_400_hundredths ?? null
      // Anamnese nova ou editada pelo atleta (DEC-C89): o nível é recalculado pelo que ele informou, sem
      // pedir aceite (a reclassificação por evolução, DEC-C42, é a dos testes e dos treinos)
      db.prepare('DELETE FROM level_state WHERE user_id = ?').run(user.id)
      upsertProfile.run(
        user.id,
        profile.swimmingSince,
        profile.recentBreak,
        profile.continuousDistance,
        JSON.stringify(profile.strokes),
        JSON.stringify(profile.trainingDays),
        profile.sessionMinutes,
        profile.poolLength,
        JSON.stringify(profile.equipment),
        profile.injuries,
        profile.reported400Hundredths,
        profile.bestStroke,
        profile.secondStroke,
        now,
        now,
      )
      // A data da resposta "ficou parado" (DEC-L21 item 2): muda quando a resposta muda
      if (!anterior || anterior.recent_break !== profile.recentBreak) {
        setBreakDate.run(profile.recentBreak === 'nao' ? null : readToday(req), user.id)
      }
      // Outros tempos (50, 100, 200 m): os novos ou mudados entram na evolução dos tempos,
      // na piscina em que o atleta treina
      if (profile.otherTimes) {
        const atuais = informedTimesOf(user.id)
        for (const t of profile.otherTimes) {
          const igual = atuais.find((a) => a.distance === t.distance && a.stroke === t.stroke && a.hundredths === t.hundredths)
          if (!igual) insertInformedTime.run(user.id, t.distance, t.hundredths, readToday(req), now, t.stroke, profile.poolLength)
        }
      }
      // Tempo novo nos 400 m: entra na evolução dos tempos e nos treinos já montados
      if (profile.reported400Hundredths && profile.reported400Hundredths !== antes) {
        insertAnamnesisTest.run(user.id, profile.reported400Hundredths, readToday(req), now, profile.poolLength)
        refreshTimesFor(user.id, readToday(req))
      }
      sendJson(res, 200, profileResponse(user.id))
    },

    // GET /api/competitions?today=AAAA-MM-DD -> competições de hoje em diante, da mais próxima
    getCompetitions(req, res) {
      const user = requireUser(req)
      const rows = listUpcomingCompetitions.all(user.id, readToday(req))
      sendJson(res, 200, { competitions: rows.map(publicCompetition) })
    },

    // POST /api/competitions { name, date, modality, event?, priority? }
    async createCompetition(req, res) {
      const user = requireUser(req)
      const body = await readJson(req)
      // A principal (A) é só a prova alvo, escolhida no "Gerar treinos"
      if (body.priority === 'A') throw new HttpError(400, ONLY_ONE_TARGET)
      const c = validateCompetition(body)
      const id = insertCompetition.run(
        user.id, c.name, c.date, c.modality, c.event, c.distance, c.stroke, c.goalHundredths, JSON.stringify(c.events), c.priority, new Date().toISOString(),
      ).lastInsertRowid
      sendJson(res, 201, { competition: publicCompetition(findCompetition.get(Number(id), user.id)) })
    },

    // PATCH /api/competitions/:id { priority: 'B' (importante) | 'C' (participação) }
    async updateCompetitionPriority(req, res, { id }) {
      const user = requireUser(req)
      const { priority } = await readJson(req)
      if (priority === 'A') throw new HttpError(400, ONLY_ONE_TARGET)
      oneOf(['B', 'C'], priority, 'Escolha se a prova é importante ou só participação.')
      const competition = findCompetition.get(parseId(id), user.id)
      if (!competition) throw new HttpError(404, 'Competição não encontrada.')
      if (competition.priority === 'A') throw new HttpError(409, IS_TARGET)
      setPriority.run(priority, competition.id, user.id)
      sendJson(res, 200, { competition: publicCompetition(findCompetition.get(competition.id, user.id)) })
    },

    // PATCH /api/competitions/:id/goal { goalHundredths } -> troca a meta da prova principal da competição.
    // Na prova alvo do Específico, os treinos que faltam são remontados com o ritmo de prova novo
    async updateCompetitionGoal(req, res, { id }) {
      const user = requireUser(req)
      const body = await readJson(req)
      const competition = findCompetition.get(parseId(id), user.id)
      if (!competition) throw new HttpError(404, 'Competição não encontrada.')
      const [principal, ...outras] = parseEvents(competition)
      if (!principal) throw new HttpError(409, 'Essa competição não tem prova cadastrada.')
      const goalHundredths = body.goalHundredths === null ? null : Number(body.goalHundredths)
      const { erro } = validarProva({ modality: competition.modality, distance: principal.distance, stroke: principal.stroke, goalHundredths })
      if (erro) throw new HttpError(400, erro)
      const events = [{ ...principal, goalHundredths }, ...outras]
      setCompetitionGoal.run(goalHundredths, JSON.stringify(events), competition.id, user.id)
      const today = readToday(req)
      let treinosRefeitos = 0
      const atual = preparationResponse(user.id, today)
      if (atual?.active && atual.competition?.id === competition.id) {
        logChange(user.id, today, 'Meta da prova alterada', goalHundredths ? 'o ritmo de prova (RP) segue a meta nova' : 'prova sem meta')
        if (atual.model === 'especifico' && countUpcomingGenerated.get(user.id, today).total > 0) {
          treinosRefeitos = buildPeriodization(user.id, today, 'Meta da prova alterada').trainings.length
        }
      }
      sendJson(res, 200, { competition: publicCompetition(findCompetition.get(competition.id, user.id)), treinosRefeitos })
    },

    // DELETE /api/competitions/:id (a prova alvo não sai do calendário por aqui)
    removeCompetition(req, res, { id }) {
      const user = requireUser(req)
      const competition = findCompetition.get(parseId(id), user.id)
      if (!competition) throw new HttpError(404, 'Competição não encontrada.')
      if (competition.priority === 'A') throw new HttpError(409, IS_TARGET)
      deleteCompetition.run(competition.id, user.id)
      sendJson(res, 200, { ok: true })
    },

    // POST /api/trainings/generate?today=AAAA-MM-DD -> gera os treinos dos próximos
    // dias (primeira versão do gerador) e substitui os agendados que não foram feitos
    async generate(req, res) {
      const user = requireUser(req)
      const resultado = buildPeriodization(user.id, readToday(req))
      // O plano interno fica só no banco: o atleta não recebe
      const semPlano = (t) => Object.fromEntries(Object.entries(t).filter(([k]) => k !== 'plano'))
      sendJson(res, 201, { trainings: resultado.trainings.map(semPlano), replaced: resultado.replaced })
    },

    // Gera a periodização sem uma requisição (o seed de exemplo usa o gerador, DEC-L31 item 4)
    generateFor(userId, today) {
      return buildPeriodization(userId, today)
    },

    // Tempo novo (teste de 400 m): reescreve os treinos que ainda não foram feitos com
    // os tempos atuais (cd, ritmo, velocidade). As séries e as intensidades não mudam.
    // Devolve quantos treinos foram atualizados.
    refreshTrainingTimes(userId, today = new Date().toISOString().slice(0, 10)) {
      const mudados = refreshTimesFor(userId, today)
      // Teste novo fora do esperado (DEC-L32 item 4)
      const nivel = profileResponse(userId).level?.level
      return mudados + (nivel ? avaliarTeste(userId, today, nivel) : 0)
    },

    // Faltas (DEC-L30): confere ao abrir o app, ao marcar falta e ao concluir um treino.
    // Devolve quantos treinos ficaram mais leves agora.
    checkAbsences(userId, today = new Date().toISOString().slice(0, 10)) {
      return checkAbsences(userId, today)
    },

    // Teste de 400 m planejado (o de quem não tinha tempo) que o atleta ainda não disse
    // se vai fazer. Devolve { id, date } ou null.
    plannedTest(userId, today = new Date().toISOString().slice(0, 10)) {
      for (const row of upcomingWithPlan.all(userId, today)) {
        const plano = JSON.parse(row.plan)
        if (plano.tipoDeTeste === 'semTempo' && !plano.testeConfirmado) {
          return { id: row.id, date: findTrainingRow.get(row.id, userId).date }
        }
      }
      return null
    },

    // POST /api/trainings/:id/planned-test { fazer: true | false }
    // O atleta registrou um tempo e tinha um teste planejado: vai fazer o teste? Sim: o
    // teste fica. Não: no lugar entra um treino normal da etapa (sem repetir as séries
    // do treino anterior nem do seguinte).
    async answerPlannedTest(req, res, { id }) {
      const user = requireUser(req)
      const { fazer } = await readJson(req)
      if (typeof fazer !== 'boolean') throw new HttpError(400, 'Responda se vai fazer o teste.')
      const row = findTrainingRow.get(parseId(id), user.id)
      const plano = row?.plan ? JSON.parse(row.plan) : null
      if (!row || row.completed_at || !plano?.diaDeTeste) throw new HttpError(404, 'Teste planejado não encontrado.')
      if (fazer) {
        setPlan.run(JSON.stringify({ ...plano, testeConfirmado: true }), row.id, user.id)
        return sendJson(res, 200, { mantido: true })
      }
      const entrada = periodizationInput(user.id, row.date)
      const vizinhos = [trainingNear.get(user.id, row.date), trainingAfter.get(user.id, row.date)]
        .flatMap((r) => (r ? [...seriesUsadas(JSON.parse(r.parts))] : []))
      const [novo] = generateTrainings({
        ...entrada, dias: 1, semTeste: true, seriesAnteriores: vizinhos,
        periodizacao: { ...entrada.periodizacao, numeroInicial: plano.numero ?? 1 },
      })
      if (!novo || novo.date !== row.date) throw new HttpError(409, 'Não deu para montar um treino nesse dia.')
      const f = legacyFields(novo.partes)
      replaceTraining.run(JSON.stringify(novo.partes), JSON.stringify(novo.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, user.id)
      sendJson(res, 200, { mantido: false })
    },

    // POST /api/trainings/:id/reschedule-test { date } -> o atleta não pode ir no dia do
    // teste: o teste vai para o dia que ele escolher (de preferência na semana seguinte).
    // Se nesse dia já tem treino, os dois trocam de dia; se não tem, o teste só muda de data.
    async rescheduleTest(req, res, { id }) {
      const user = requireUser(req)
      const { date } = await readJson(req)
      const today = readToday(req)
      if (!isRealDate(date) || date <= today) throw new HttpError(400, 'Escolha um dia daqui para a frente.')
      const row = findTrainingRow.get(parseId(id), user.id)
      const plano = row?.plan ? JSON.parse(row.plan) : null
      if (!row || row.completed_at || !plano?.diaDeTeste) throw new HttpError(404, 'Teste não encontrado.')
      if (date === row.date) throw new HttpError(400, 'Escolha um dia diferente do que está marcado.')
      const outro = trainingOnDate.get(user.id, date)
      if (outro?.completed_at) throw new HttpError(409, 'Nesse dia você já tem um treino concluído.')
      const teste = trainingOnDate.get(user.id, row.date)
      db.exec('BEGIN')
      try {
        if (outro) {
          // Troca o conteúdo: o teste vai para o dia escolhido; o treino daquele dia vem para cá
          // (o "Treino N" de cada dia fica, para a numeração seguir a ordem das datas)
          swapContent.run(teste.title, outro.parts, outro.plan, outro.warm_up, outro.speed, outro.main_series, outro.release, teste.id, user.id)
          swapContent.run(outro.title, teste.parts, teste.plan, teste.warm_up, teste.speed, teste.main_series, teste.release, outro.id, user.id)
        } else {
          moveTraining.run(date, row.id, user.id)
        }
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }
      logChange(user.id, today, 'Teste remarcado', `teste de ${row.date.split('-').reverse().slice(0, 2).join('/')} para ${date.split('-').reverse().slice(0, 2).join('/')}`)
      sendJson(res, 200, { date, trocado: Boolean(outro) })
    },

    // Depois de concluir um treino: se os últimos 3 seguidos saíram do esperado,
    // refaz os treinos já montados (os próximos, não concluídos). Devolve quantos refez.
    reformulateIfNeeded(userId, today = new Date().toISOString().slice(0, 10)) {
      const { profile, level } = profileResponse(userId)
      if (!profile || !level) return 0
      // Nadou sem parar acima da ficha 3 vezes: a ficha muda e os próximos treinos são refeitos (pendência 13)
      const faixaNova = atualizarSemParar(userId)
      // Série balizadora feita (DEC-C51) e teste incompleto (DEC-C54)
      compararBalizadora(userId, today)
      tentativaDoTeste(userId, today)
      // (concluiu um treino: a adaptação temporária anda um treino e segue nos próximos)
      applyActiveAdaptations(userId, today)
      // Alívio (pendência 17): entrou, avançou ou saiu -> refaz os cards
      const peloAlivio = aplicarAlivio(userId, today)
      // Teste fora do esperado com notas pesadas: mais 5% a cada treino pesado; nota normal encerra
      const alerta = parseAlert(findTestAlert.get(userId)?.test_alert)
      let peloTeste = 0
      if (alerta?.ativo) {
        const [ultima] = lastNotes.all(userId, 1)
        if (ultima && ultima.difficulty >= pesadoDo(level.level)) peloTeste = adjustLoad(userId, today, { carga: -1, passo: rules.ritmos?.discrepancia?.passo ?? 0.05, motivo: 'teste mais lento com notas pesadas' })
        else setTestAlert.run(JSON.stringify({ ...alerta, ativo: false, fim: today }), userId)
      }
      const historico = readHistory(userId)
      const peloRapido = feedbackRapido(userId, today, profile, historico)
      const ajuste = feedbackAdjustment(rules, { ...profile, level: level.level }, historico, nextFactor(userId, today), today)
      if (countUpcomingGenerated.get(userId, today).total === 0) return peloAlivio || peloRapido
      if (faixaNova) return buildPeriodization(userId, today, 'Distância sem parar atualizada pelos treinos').trainings.length
      // Nado contínuo (série de teste): subiu ou desceu um passo -> os próximos treinos mudam
      const proximo = upcomingOrdered.all(userId, today, 6).map((r) => parsePlan(r.plan)).find((p) => p?.serieDeTeste)
      let novaDistancia = null
      let paraContinuo = null
      if (proximo?.serieDeTeste) {
        const { athlete } = periodizationInput(userId, today)
        const pace = (athlete.time400?.hundredths ?? 0) / 400 || null
        const calc = testSeriesDistance(rules, prepareAthlete(rules, athlete), historico, pace, proximo.serieDeTeste.alvo ?? null)
        if (calc?.distancia && calc.distancia !== proximo.serieDeTeste.distancia) {
          novaDistancia = calc.distancia
          paraContinuo = { athlete, pace: pace ?? (DEFAULT_400[athlete.level] ?? DEFAULT_400.intermediario) / 400 }
        }
      }
      if (ajuste.carga === 0 && !novaDistancia) return peloTeste || peloAlivio || peloRapido
      // Nado contínuo mudou de passo (pendência 15): só o contínuo dos próximos treinos muda; o resto fica como está
      // (o treino bem mais longo: a principal diminui um pouco). Subiu: o aviso "você evoluiu"
      let peloContinuo = 0
      if (novaDistancia) {
        const de = proximo.serieDeTeste.distancia
        const pronto = prepareAthlete(rules, paraContinuo.athlete)
        for (const row of upcomingWithDate.all(userId, today)) {
          const plano = JSON.parse(row.plan)
          if (!plano.serieDeTeste) continue
          const novo = trocarContinuo(rules, pronto, { partes: JSON.parse(row.parts), plano }, novaDistancia, paraContinuo.pace)
          if (!novo) continue
          const f = legacyFields(novo.partes)
          replaceTraining.run(JSON.stringify(novo.partes), JSON.stringify(novo.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, userId)
          peloContinuo++
        }
        const nome = proximo.serieDeTeste.fracionado ? 'Nado em partes' : 'Nado contínuo'
        logChange(userId, today, `${nome}: ${novaDistancia > de ? 'subiu' : 'voltou'} um passo`, `de ${de} m para ${novaDistancia} m; só essa parte mudou em ${peloContinuo} ${peloContinuo === 1 ? 'treino' : 'treinos'}`)
        if (novaDistancia > de) saveContinuoAviso.run(userId, JSON.stringify({ de, para: novaDistancia, em: today, fracionado: Boolean(proximo.serieDeTeste.fracionado) }))
        if (ajuste.carga === 0) return peloContinuo
      }
      return adjustLoad(userId, today, { ...ajuste, motivo: ajuste.carga < 0 ? 'notas pesadas em sequência' : null })
    },

    // PATCH /api/preparations/current { model: 'geral' | 'especifico' } -> troca o modelo
    // de treino da preparação atual e refaz os treinos que ainda não foram feitos
    async changeModel(req, res) {
      const user = requireUser(req)
      const { model } = await readJson(req)
      oneOf(MODELOS, model, 'Escolha o modelo de treino: Geral ou Específico da prova.')
      const today = readToday(req)
      const atual = preparationResponse(user.id, today)
      if (!atual?.active) throw new HttpError(409, 'Use "Gerar treinos" para escolher a prova alvo antes.')
      if (model === 'especifico' && !atual.especifico.ok) throw new HttpError(400, atual.especifico.motivo)
      setModel.run(model, atual.id, user.id)
      const refeitos = countUpcomingGenerated.get(user.id, today).total > 0 ? buildPeriodization(user.id, today, `Modelo trocado para ${model === 'especifico' ? 'o Específico' : 'o Geral'}`).trainings.length : 0
      sendJson(res, 200, { preparation: preparationResponse(user.id, today), refeitos })
    },

    // POST /api/athlete-profile/parq?today=AAAA-MM-DD { respostas: [7 x true/false] } -> PAR-Q.
    // Guarda só se houve algum "sim" e a data (LGPD, DEC-L37 item 5); as respostas não ficam.
    async answerParq(req, res) {
      const user = requireUser(req)
      const { respostas } = await readJson(req)
      if (!findProfile.get(user.id)) throw new HttpError(409, 'Responda a anamnese antes.')
      if (!Array.isArray(respostas) || respostas.length !== 7 || !respostas.every((r) => typeof r === 'boolean')) {
        throw new HttpError(400, 'Responda as 7 perguntas com sim ou não.')
      }
      const today = readToday(req)
      setParq.run(respostas.some(Boolean) ? 1 : 0, today, user.id)
      sendJson(res, 200, profileResponse(user.id))
    },

    // GET /api/plan-changes?today=AAAA-MM-DD -> o que mudou no planejamento da preparação atual (DEC-L42):
    // as alterações (da mais nova) e o original × o atual (treinos e metros, no total e por fase)
    getPlanChanges(req, res) {
      const user = requireUser(req)
      const prep = findCurrentPreparation.get(user.id)
      const original = prep ? findOriginal.get(prep.id) : null
      if (!prep || !original) {
        sendJson(res, 200, { original: null, atual: null, alteracoes: [] })
        return
      }
      const resumo = (lista) => {
        const porFase = {}
        for (const t of lista) {
          const f = (porFase[t.fase ?? 'outros'] ??= { treinos: 0, metros: 0 })
          f.treinos++
          f.metros += t.metros
        }
        return { treinos: lista.length, metros: lista.reduce((x, t) => x + t.metros, 0), porFase }
      }
      // Atual: os feitos e os que ainda vão acontecer (as faltas ficam no histórico e no Resumo)
      const today = readToday(req)
      const atual = trainingsOfPreparation.all(user.id, prep.id)
        .filter((r) => r.completed_at || r.date >= today)
        .map((r) => ({ ...resumoDoTreino(r.date, r.title, JSON.parse(r.parts ?? '[]'), JSON.parse(r.plan ?? 'null')), feito: Boolean(r.completed_at) }))
      sendJson(res, 200, {
        desde: original.created_at.slice(0, 10),
        original: resumo(JSON.parse(original.trainings)),
        atual: { ...resumo(atual), feitos: atual.filter((t) => t.feito).length },
        alteracoes: listChanges.all(user.id, prep.id).map((c) => ({ date: c.date, motivo: c.motivo, mudanca: c.mudanca })),
      })
    },

    // GET /api/preparations/history -> as periodizações anteriores (todas menos a atual), da mais
    // nova: prova alvo ou objetivo, início e fim, treinos feitos e planejados e a média das notas
    getPreparationHistory(req, res) {
      const user = requireUser(req)
      const [, ...anteriores] = preparationsWithStats.all(user.id)
      sendJson(res, 200, {
        preparations: anteriores.filter((p) => p.treinos > 0).map((p) => ({
          id: p.id,
          goal: p.goal,
          status: p.status,
          competition: p.competition_name ? { name: p.competition_name, date: p.competition_date } : null,
          inicio: p.inicio,
          fim: p.fim,
          treinos: p.treinos,
          feitos: p.feitos,
          mediaDasNotas: p.media === null ? null : Math.round(p.media * 10) / 10,
        })),
      })
    },

    // GET /api/preparations/current?today=AAAA-MM-DD -> preparação mais recente (ou null)
    getCurrentPreparation(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const preparation = preparationResponse(user.id, today)
      // A prova alvo passou e ainda não há treinos depois dela: monta a semana de recuperação e a
      // Acumulação até o atleta escolher (DEC-L18 item 2)
      const prova = preparation?.status === 'encerrada' && preparation.goal === 'competir' ? preparation.competition?.date : null
      // Fim do bloco (DEC-L18 item 6): a prova alvo passou, o condicionamento concluiu ou o bloco de
      // 8 semanas do misto/saúde acabou -> avalia e ajusta o próximo
      const blocoDeSaudeAcabou = ['misto', 'saude'].includes(preparation?.goal) && countOfPreparation.get(preparation.id).total > 0 &&
        countUpcomingGenerated.get(user.id, today).total === 0
      if (prova) fecharBloco(user.id, preparation, prova)
      else if (preparation?.blocoConcluido || blocoDeSaudeAcabou) fecharBloco(user.id, preparation, today)
      if (prova && profileOf(user.id) && countUpcomingGenerated.get(user.id, maisDias(prova, 1)).total === 0) {
        try {
          buildPeriodization(user.id, today, 'A prova alvo passou: semana de recuperação e Acumulação até a próxima escolha')
        } catch {
          // (sem dados para montar: fica para o próximo "Gerar treinos")
        }
      }
      // Misto e saúde: o bloco de 8 semanas acabou -> o próximo, sozinho (DEC-L18 itens 4 e 5)
      if (['misto', 'saude'].includes(preparation?.goal) && profileOf(user.id) && countOfPreparation.get(preparation.id).total > 0 &&
        countUpcomingGenerated.get(user.id, today).total === 0) {
        try {
          buildPeriodization(user.id, today, 'Novo bloco de 8 semanas')
        } catch {
          // (sem dados para montar: fica para o próximo "Gerar treinos")
        }
      }
      // Dia da prova alvo chegando (até 2 dias antes e no dia): o aquecimento da prova (DEC-C30, C31)
      let aquecimento = null
      const alvo = preparation?.goal === 'competir' && preparation.status !== 'encerrada' ? preparation.competition : null
      if (alvo && diasEntre(today, alvo.date) >= 0 && diasEntre(today, alvo.date) <= 2) {
        const { profile, trainingTime400, level } = profileResponse(user.id)
        aquecimento = {
          data: alvo.date,
          ...aquecimentoDaProva({
            level: level?.level, modalidade: alvo.modality, pace: trainingTime400 ? trainingTime400.hundredths / 400 : null,
            provas: (alvo.events ?? []).filter((e) => e.distance).map((e) => ({ distancia: e.distance, estilo: e.stroke, metaCentesimos: e.goalHundredths ?? null })),
          }),
        }
        if (!aquecimento.prova || !profile) aquecimento = null
      }
      sendJson(res, 200, { preparation, resumoDoBloco: reviewResponse(unseenReview.get(user.id)), aquecimentoDaProva: aquecimento })
    },

    // POST /api/preparations/current/simulation -> simulação da distância da prova (DEC-C32): a pedido do
    // atleta, para se familiarizar (ritmo confortável, não é teste). No máximo 2 por preparação, na
    // Transição ou na Realização, nunca nos 2 dias antes da prova; só para quem já nada a distância sem
    // parar. Entra no próximo treino que serve, no lugar da série principal, sem somar metros ao treino.
    requestSimulation(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const prep = preparationResponse(user.id, today)
      const prova = prep?.goal === 'competir' && prep.active ? prep.competition : null
      if (!prova?.distance) throw new HttpError(409, 'A simulação é para quem tem uma prova alvo marcada.')
      const profile = profileOf(user.id)
      const consegue = { ate_50: 50, '50_100': 100, '100_200': 200, '200_400': 400, '400_1000': 1000, '1000_2000': 2000, mais_2000: Infinity }[profile?.continuousDistance] ?? 0
      if (consegue < prova.distance) {
        throw new HttpError(409, `Para simular a prova, você precisa nadar ${prova.distance} m sem parar. Por enquanto, siga os treinos: eles vão te levando até lá.`)
      }
      const treinos = trainingsOfPreparation.all(user.id, prep.id).map((r) => ({ ...r, plano: parsePlan(r.plan) }))
      const feitas = treinos.filter((t) => t.plano?.simulacao).length
      if (feitas >= 2) throw new HttpError(409, 'Você já tem 2 simulações nesta preparação (o máximo).')
      const alvo = db.prepare(`
        SELECT id, date, parts, plan FROM trainings
        WHERE user_id = ? AND preparation_id = ? AND completed_at IS NULL AND missed_at IS NULL AND date >= ? AND date <= ? AND parts IS NOT NULL
        ORDER BY date
      `).all(user.id, prep.id, today, maisDias(prova.date, -3))
        .map((r) => ({ ...r, plano: parsePlan(r.plan), partes: JSON.parse(r.parts) }))
        .find((t) => ['transicao', 'realizacao'].includes(t.plano?.fase) && !t.plano?.simulacao && !t.plano?.diaDeTeste && !t.plano?.diaDaProva &&
          t.partes.some((p) => p.parte === 'principal'))
      if (!alvo) throw new HttpError(409, 'Não há um treino que sirva para a simulação: ela entra na Transição ou na Realização, até 3 dias antes da prova.')
      const principais = alvo.partes.filter((p) => p.parte === 'principal')
      const metrosDaPrincipal = principais.reduce((t, p) => t + p.metros, 0)
      const minutosDaPrincipal = principais.reduce((t, p) => t + p.minutos, 0)
      const estilo = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD' }[prova.stroke] ?? 'CR'
      const sobra = Math.floor(Math.max(0, metrosDaPrincipal - prova.distance) / 50) * 50
      const simulacao = {
        parte: 'principal', titulo: `Simulação da prova · ${prova.distance} m`, nado: 'livre', material: [],
        texto: `1 x ${prova.distance} m · ${estilo} · ritmo confortável, sem parar\nSimulação da prova: não é teste. Nade solto, sentindo a prova inteira.${sobra >= 100 ? `\nDepois, ${sobra} m solto (A1).` : ''}`,
        metros: Math.max(prova.distance, metrosDaPrincipal),
        minutos: Math.max(minutosDaPrincipal, Math.round((prova.distance / 100) * 1.6 + 2)),
        intensidades: { tipo: 'simulacao', valores: ['A2'] }, simulacao: true,
      }
      // A principal vira a simulação (uma só); passando da metragem da principal, saem a velocidade e a perna
      let partes = []
      let colocada = false
      for (const p of alvo.partes) {
        if (p.parte === 'principal') {
          if (!colocada) partes.push(simulacao)
          colocada = true
        } else partes.push(p)
      }
      if (prova.distance > metrosDaPrincipal) partes = partes.filter((p) => !['velocidade', 'perna'].includes(p.parte))
      const f = legacyFields(partes)
      updateParts.run(JSON.stringify(partes), f.warmUp, f.speed, f.mainSeries, f.release, alvo.id, user.id)
      db.prepare('UPDATE trainings SET plan = ? WHERE id = ? AND user_id = ?').run(JSON.stringify({ ...alvo.plano, simulacao: true }), alvo.id, user.id)
      logChange(user.id, today, 'Simulação da prova pedida pelo atleta', `simulação de ${prova.distance} m no treino de ${alvo.date.split('-').reverse().slice(0, 2).join('/')}`)
      sendJson(res, 200, { date: alvo.date, restantes: 1 - feitas })
    },

    // GET /api/health -> o relato em aberto (com o que o app recomenda), o histórico e os tipos
    getHealth(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const estado = healthState(user.id, today)
      const cfg = rules?.saudeDoAtleta ?? {}
      sendJson(res, 200, {
        estado: estado ? { modo: estado.modo, relato: healthResponse(estado.report), restantes: estado.restantes ?? null } : null,
        historico: healthHistory.all(user.id).map(healthResponse),
        tipos: Object.entries(cfg.tipos ?? {}).map(([valor, t]) => ({ valor, nome: t.nome, gravidade: t.gravidade })),
      })
    },

    // POST /api/health { tipo, local, observacao } -> relata um sintoma ou dor (DEC-C34, C64, C65, C66)
    async reportHealth(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const body = await readJson(req)
      const cfg = rules?.saudeDoAtleta ?? {}
      const tipo = cfg.tipos?.[body.tipo]
      if (!tipo) throw new HttpError(400, 'Escolha o que você está sentindo.')
      const local = typeof body.local === 'string' ? body.local.trim().slice(0, 80) : ''
      const observacao = typeof body.observacao === 'string' ? body.observacao.trim().slice(0, 1000) : ''
      // Recorrente (C65): o mesmo tipo (ou o mesmo local) já relatado nos últimos dias
      const desde = maisDias(today, -(cfg.recorrenteEmDias ?? 90))
      const anteriores = healthHistory.all(user.id).filter((r) => r.data >= desde &&
        (r.tipo === body.tipo || (local && r.local && r.local.toLowerCase() === local.toLowerCase())))
      const recorrente = anteriores.length + 1 >= (cfg.recorrenteCom ?? 2)
      // Voltou (C66): sintoma de novo logo depois de resolver um importante -> trata como importante
      const ultimo = lastResolvedImportant.get(user.id)
      const voltou = Boolean(ultimo && diasEntre(ultimo.resolvido_em.slice(0, 10), today) <= (cfg.voltouEmDias ?? 14))
      const gravidade = voltou ? 'importante' : tipo.gravidade
      // Um relato em aberto por vez: o novo substitui o anterior
      for (const r of openHealth.all(user.id)) resolveHealth.run(new Date().toISOString(), r.id, user.id)
      const id = Number(insertHealth.run(user.id, body.tipo, gravidade, local, observacao, Number(recorrente), Number(voltou), new Date().toISOString(), today).lastInsertRowid)
      if (findCurrentPreparation.get(user.id) && profileOf(user.id)) {
        try {
          buildPeriodization(user.id, today, gravidade === 'importante' ? 'Problema de saúde: treinos só leves até você confirmar que está bem' : 'Sintoma leve: próximos treinos mais leves')
        } catch {
          applyActiveAdaptations(user.id, today)
        }
      }
      sendJson(res, 201, { relato: healthResponse(findHealth.get(id, user.id)), estado: healthState(user.id, today)?.modo ?? null })
    },

    // POST /api/health/:id/insist -> quer treinar mesmo assim: fica registrado; o alerta não se repete e o
    // treino continua leve até ele confirmar que está bem (a recusa não é sinal de que está apto)
    insistHealth(req, res, { id }) {
      const user = requireUser(req)
      const r = findHealth.get(parseId(id), user.id)
      if (!r) throw new HttpError(404, 'Relato não encontrado.')
      insistHealth.run(new Date().toISOString(), r.id, user.id)
      sendJson(res, 200, { relato: healthResponse(findHealth.get(r.id, user.id)) })
    },

    // POST /api/health/:id/resolve -> "Já estou bem": volta gradual (DEC-C66)
    resolveHealthReport(req, res, { id }) {
      const user = requireUser(req)
      const today = readToday(req)
      const r = findHealth.get(parseId(id), user.id)
      if (!r) throw new HttpError(404, 'Relato não encontrado.')
      resolveHealth.run(new Date().toISOString(), r.id, user.id)
      if (findCurrentPreparation.get(user.id) && profileOf(user.id)) {
        try {
          buildPeriodization(user.id, today, r.gravidade === 'importante' ? 'Melhorou: volta gradual aos treinos' : 'Melhorou: treinos normais')
        } catch {
          // (sem dados para montar: fica para o próximo "Gerar treinos")
        }
      }
      sendJson(res, 200, { relato: healthResponse(findHealth.get(r.id, user.id)), estado: healthState(user.id, today)?.modo ?? null })
    },

    // GET /api/level-suggestion -> sugestão de subnível (ou a estabilização/volta depois do aceite)
    // GET /api/continuo-evolution -> { aviso: { de, para, em, fracionado } | null } (pendência 15)
    getContinuoEvolution(req, res) {
      const user = requireUser(req)
      const r = findContinuoAviso.get(user.id)
      sendJson(res, 200, { aviso: r ? JSON.parse(r.dados) : null })
    },

    // POST /api/continuo-evolution { acao: 'ok' | 'refazer' } -> 'refazer': refaz os próximos treinos com o nado
    // contínuo novo (séries novas); os dois apagam o aviso
    async answerContinuoEvolution(req, res) {
      const user = requireUser(req)
      const { acao } = await readJson(req)
      if (!['ok', 'refazer'].includes(acao)) throw new HttpError(400, 'Responda ok ou refazer.')
      deleteContinuoAviso.run(user.id)
      const refeitos = acao === 'refazer' ? buildPeriodization(user.id, readToday(req), 'O atleta pediu para refazer os treinos com o nado contínuo novo').trainings.length : 0
      sendJson(res, 200, { refeitos })
    },

    // GET /api/test-400-suggestion?today= -> { sugestao: { metros, facilidade } | null } (pendência 8)
    getTest400Suggestion(req, res) {
      const user = requireUser(req)
      const s = sugestaoDoTeste400(user.id, readToday(req))
      sendJson(res, 200, { sugestao: s && { metros: s.metros, facilidade: s.facilidade } })
    },

    // POST /api/test-400-suggestion { fazer } -> sim: o próximo treino vira o teste de 400 m; não: não pergunta
    // de novo nesta preparação
    async answerTest400Suggestion(req, res) {
      const user = requireUser(req)
      const { fazer } = await readJson(req)
      if (typeof fazer !== 'boolean') throw new HttpError(400, 'Responda se quer fazer o teste.')
      const s = sugestaoDoTeste400(user.id, readToday(req))
      if (!s) throw new HttpError(404, 'Nenhuma sugestão de teste agora.')
      const prep = findCurrentPreparation.get(user.id)
      if (!fazer) {
        marcarTeste400.run('recusada', prep.id)
        return sendJson(res, 200, { teste: null })
      }
      const row = findTrainingRow.get(s.treinoId, user.id)
      const plano = JSON.parse(row.plan)
      const entrada = periodizationInput(user.id, row.date)
      const [novo] = generateTrainings({
        ...entrada, dias: 1, testeAgora: true,
        periodizacao: { ...entrada.periodizacao, numeroInicial: plano.numero ?? 1 },
      })
      if (!novo || novo.date !== row.date || !novo.plano.diaDeTeste) throw new HttpError(409, 'Não deu para montar o teste nesse dia.')
      const f = legacyFields(novo.partes)
      replaceTraining.run(JSON.stringify(novo.partes), JSON.stringify({ ...novo.plano, testeConfirmado: true }), f.warmUp, f.speed, f.mainSeries, f.release, row.id, user.id)
      marcarTeste400.run('aceita', prep.id)
      sendJson(res, 200, { teste: { id: row.id, date: row.date } })
    },

    getLevelSuggestion(req, res) {
      const user = requireUser(req)
      sendJson(res, 200, { sugestao: levelSuggestion(user.id, readToday(req)) })
    },

    // POST /api/level-suggestion { acao: 'aceitar' | 'recusar' | 'evoluir' | 'manter' }
    async answerLevelSuggestion(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const { acao } = await readJson(req)
      const sugestao = levelSuggestion(user.id, today)
      if (!sugestao || !['sugerir', 'perguntar', 'descer', 'pedirDescer'].includes(sugestao.modo)) throw new HttpError(409, 'Não há sugestão de nível agora.')
      const estado = findLevelState.get(user.id)
      if (acao === 'aceitar' && ['descer', 'pedirDescer'].includes(sugestao.modo)) {
        // (o subnível de cima fica como recusado: só sugere subir de novo com evidência nova ou depois de um tempo)
        setLevelState(user.id, {
          anterior: null, confirmado: sugestao.para.id, descido_em: today, descida_recusada_em: null, evidencia_desde: null,
          estabiliza_ate: null, recusas: 0, recusado: sugestao.de.id, recusado_em: today, revertido_em: null,
        })
        try {
          buildPeriodization(user.id, today, `Nível mais leve aceito: ${sugestao.para.nome}`)
        } catch {
          // (sem preparação: fica para o próximo "Gerar treinos")
        }
      } else if (acao === 'recusar' && sugestao.modo === 'descer') {
        setLevelState(user.id, { descida_recusada_em: today })
      } else if (acao === 'aceitar' && sugestao.modo === 'sugerir') {
        setLevelState(user.id, {
          anterior: estado.confirmado, confirmado: sugestao.para.id, aceito_em: new Date().toISOString(), evidencia_desde: null,
          estabiliza_ate: maisDias(today, rules?.reclassificacao?.estabilizacaoEmDias ?? 14), recusas: 0, recusado: null, revertido_em: null,
        })
        try {
          buildPeriodization(user.id, today, `Novo nível aceito: ${sugestao.para.nome}`)
        } catch {
          // (sem preparação: fica para o próximo "Gerar treinos")
        }
      } else if (acao === 'recusar' && sugestao.modo === 'sugerir') {
        setLevelState(user.id, { recusas: (estado.recusas ?? 0) + 1, recusado: sugestao.para.id, recusado_em: today })
      } else if (acao === 'evoluir' && sugestao.modo === 'perguntar') {
        // Quer evoluir: a próxima sugestão já pode aparecer
        setLevelState(user.id, { preferencia: 'evoluir', preferencia_em: today, recusas: 0, recusado: null, recusado_em: null, evidencia_desde: maisDias(today, -(rules?.reclassificacao?.acompanhamentoEmDias ?? 28)) })
      } else if (acao === 'manter' && sugestao.modo === 'perguntar') {
        setLevelState(user.id, { preferencia: 'manter', preferencia_em: today, recusas: 0 })
      } else {
        throw new HttpError(400, 'Resposta inválida.')
      }
      sendJson(res, 200, { sugestao: levelSuggestion(user.id, today), level: profileResponse(user.id).level })
    },

    // POST /api/trainings/:id/ajuste { direcao: 'leve' | 'forte', motivo, confirmar } -> pedido de treino mais
    // leve ou mais forte (DEC-C60): o app pergunta o motivo, interpreta, mostra o que vai mudar e só
    // muda com a confirmação. Recuperação prevalece sobre o desejo de mais carga (DEC-C81).
    async requestAdjustment(req, res, { id }) {
      const user = requireUser(req)
      const today = readToday(req)
      const { direcao, motivo, confirmar = false } = await readJson(req)
      const row = findTrainingRow.get(parseId(id), user.id)
      if (!row || row.completed_at || !row.plan) throw new HttpError(404, 'Treino não encontrado.')
      const plano = parsePlan(row.plan)
      if (plano.pedido) throw new HttpError(409, 'Esse treino já foi ajustado a seu pedido.')
      const MOTIVOS = { leve: ['pesado', 'cansado', 'pouco_tempo', 'dor', 'outro'], forte: ['facil_demais', 'quero_desafio', 'outro'] }
      if (!MOTIVOS[direcao]?.includes(motivo)) throw new HttpError(400, 'Conte o motivo do pedido.')
      if (motivo === 'dor') {
        throw new HttpError(409, 'Dor merece cuidado: conte em "Não está bem?" no Início, para o app ajustar os treinos com segurança.', {}, 'SAUDE')
      }
      let proposta
      let razao = null
      let maisLeve = false
      if (direcao === 'leve') {
        if (motivo === 'pouco_tempo') {
          razao = 0.75
          proposta = 'A série principal fica 25% menor neste treino (o resto continua igual).'
        } else {
          maisLeve = true
          proposta = 'A série principal fica um degrau mais leve neste treino (A3 vira A2, A2 vira A1).' +
            (motivo === 'pesado' ? ' E os próximos treinos ficam um pouco mais leves também.' : '')
        }
      } else {
        // Mais forte: só com recuperação em dia (sem sintoma, sem readaptação, sem notas pesadas, fora da semana da prova)
        const nivel = profileResponse(user.id).level
        const pesadas = lastNotes.all(user.id, 3).filter((t) => t.difficulty >= pesadoDo(nivel?.level)).length
        const impedimento = healthState(user.id, today) ? 'você relatou um sintoma ou está voltando dele'
          : readaptationState(user.id).ativa ? 'você está em readaptação'
          : pesadas > 0 ? 'os últimos treinos tiveram nota pesada'
          : plano.diaDaProva || plano.fase === 'realizacao' ? 'é a semana da prova (Realização)'
          : null
        if (impedimento) {
          return sendJson(res, 200, { aplicado: false, proposta: null, recusa: `Agora não dá para deixar mais forte: ${impedimento}. A recuperação vem primeiro.` })
        }
        razao = 1.1
        proposta = 'A série principal fica 10% maior neste treino, no mesmo ritmo (volume e intensidade nunca sobem juntos).'
      }
      if (confirmar !== true) return sendJson(res, 200, { aplicado: false, proposta })
      const athlete = atletaDe(user.id)
      let treino = { partes: JSON.parse(row.parts), plano }
      treino = maisLeve ? lightenTraining(rules, athlete, treino, 'degrau') : rescaleTraining(rules, athlete, treino, razao)
      treino.plano = { ...treino.plano, pedido: { direcao, motivo, em: today } }
      const f = legacyFields(treino.partes)
      replaceTraining.run(JSON.stringify(treino.partes), JSON.stringify(treino.plano), f.warmUp, f.speed, f.mainSeries, f.release, row.id, user.id)
      logChange(user.id, today, `Pedido do atleta: treino mais ${direcao === 'leve' ? 'leve' : 'forte'}`, proposta)
      // (os treinos estão pesados: o degrau ou o alívio desce um passo; os próximos treinos são refeitos)
      if (motivo === 'pesado') aplicarAlivio(user.id, today)
      sendJson(res, 200, { aplicado: true, proposta })
    },

    // GET /api/athlete-profile/priorities -> prioridades (DEC-C58, C72), com a compatibilidade de cada uma
    getPriorities(req, res) {
      const user = requireUser(req)
      const level = profileResponse(user.id).level
      const prioridades = prioridadesDe(user.id)
      sendJson(res, 200, {
        prioridades,
        opcoes: CAPACIDADES.map((c) => ({ valor: c, ...compatibilidade(c, level) })),
        atualizadoEm: db.prepare('SELECT prioridades_em FROM athlete_profiles WHERE user_id = ?').get(user.id)?.prioridades_em ?? null,
      })
    },

    // PUT /api/athlete-profile/priorities { prioridades: [...] } -> muda a qualquer momento; só os treinos
    // futuros, sem reiniciar o A-T-R e sem tirar estímulo importante (DEC-C72)
    async savePriorities(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const { prioridades } = await readJson(req)
      if (!Array.isArray(prioridades) || prioridades.some((p) => !CAPACIDADES.includes(p))) throw new HttpError(400, 'Escolha as prioridades da lista.')
      if (!findProfile.get(user.id)) throw new HttpError(409, 'Responda a anamnese antes.')
      db.prepare('UPDATE athlete_profiles SET prioridades = ?, prioridades_em = ? WHERE user_id = ?').run(JSON.stringify([...new Set(prioridades)]), today, user.id)
      if (findCurrentPreparation.get(user.id)) {
        try {
          buildPeriodization(user.id, today, 'Prioridades do atleta alteradas')
        } catch {
          // (sem dados para montar: fica para o próximo "Gerar treinos")
        }
      }
      const level = profileResponse(user.id).level
      sendJson(res, 200, { prioridades: prioridadesDe(user.id), opcoes: CAPACIDADES.map((c) => ({ valor: c, ...compatibilidade(c, level) })) })
    },

    // PATCH /api/preparations/current/styles { estilos: [...] } -> estilos que quer treinar nesta preparação
    // (DEC-C95): o crawl fica sempre; o histórico fica e só os treinos futuros mudam
    async saveStyles(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const { estilos } = await readJson(req)
      const atual = findCurrentPreparation.get(user.id)
      const profile = profileOf(user.id)
      if (!atual || !profile) throw new HttpError(409, 'Não há preparação em andamento.')
      if (!Array.isArray(estilos) || estilos.some((e) => !(profile.strokes ?? []).includes(e))) throw new HttpError(400, 'Escolha entre os estilos que você nada.')
      db.prepare('UPDATE preparations SET estilos_treino = ? WHERE id = ?').run(JSON.stringify([...new Set(['crawl', ...estilos])]), atual.id)
      try {
        buildPeriodization(user.id, today, 'Estilos da preparação alterados')
      } catch {
        // (sem dados para montar: fica para o próximo "Gerar treinos")
      }
      sendJson(res, 200, { preparation: preparationResponse(user.id, today) })
    },

    // GET /api/plan-review -> sugestão de revisão em aberto (ou o resumo da última aceita, por 7 dias) e as
    // reduções ativas (DEC-C85)
    getPlanReview(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      detectarRevisao(user.id, today)
      const pendente = pendingPlanReview.get(user.id)
      const aceita = pendente ? null : lastAnsweredPlanReview.get(user.id, `${maisDias(today, -7)}T00:00:00`)
      const r = pendente ?? aceita
      sendJson(res, 200, {
        revisao: r && { id: r.id, status: r.status, motivo: r.motivo, indicadores: JSON.parse(r.indicadores), resumo: r.resumo ? JSON.parse(r.resumo) : null },
        reducoes: activeLayers.all(user.id),
      })
    },

    // POST /api/plan-review/:id { aceitar: boolean } -> revisão aceita: carga um passo abaixo nos treinos futuros
    // (sem reiniciar o A-T-R, DEC-C69), com o resumo do que mudou; recusada: fica como está (DEC-C68)
    async answerPlanReview(req, res, { id }) {
      const user = requireUser(req)
      const today = readToday(req)
      const { aceitar } = await readJson(req)
      if (typeof aceitar !== 'boolean') throw new HttpError(400, 'Responda se aceita a revisão.')
      const r = findPlanReview.get(parseId(id), user.id)
      if (!r || r.status !== 'pendente') throw new HttpError(404, 'Revisão não encontrada.')
      if (!aceitar) {
        answerPlanReview.run('recusada', null, new Date().toISOString(), r.id, user.id)
        return sendJson(res, 200, { status: 'recusada' })
      }
      const mudados = countUpcomingGenerated.get(user.id, today).total > 0 ? adjustLoad(user.id, today, { carga: -1, motivo: `revisão: ${r.motivo.toLowerCase()}` }) : 0
      const resumo = {
        oQueMudou: mudados ? `A série principal dos próximos ${mudados} treinos ficou cerca de 10% menor.` : 'Os próximos treinos serão montados um passo mais leves.',
        porQue: r.motivo,
        efeito: 'Recuperar melhor e voltar a evoluir; a carga volta aos poucos, conforme as suas notas. A fase da preparação continua a mesma.',
      }
      answerPlanReview.run('aceita', JSON.stringify(resumo), new Date().toISOString(), r.id, user.id)
      logChange(user.id, today, `Revisão aceita: ${r.motivo}`, resumo.oQueMudou)
      sendJson(res, 200, { status: 'aceita', resumo })
    },

    // POST /api/preparations/current/pos-prova { descanso: boolean } -> semana de recuperação depois da prova
    // alvo: treinos leves (recomendado) ou descanso completo (sem perder nível) (DEC-C77)
    async choosePostRaceRest(req, res) {
      const user = requireUser(req)
      const today = readToday(req)
      const { descanso } = await readJson(req)
      if (typeof descanso !== 'boolean') throw new HttpError(400, 'Escolha treinos leves ou descanso completo.')
      const atual = findCurrentPreparation.get(user.id)
      const prep = preparationResponse(user.id, today)
      if (!atual || prep?.status !== 'encerrada' || prep.goal !== 'competir') throw new HttpError(409, 'A escolha é para a semana depois da prova alvo.')
      db.prepare('UPDATE preparations SET descanso_pos_prova = ? WHERE id = ?').run(Number(descanso), atual.id)
      try {
        buildPeriodization(user.id, today, descanso ? 'Depois da prova: descanso completo na semana de recuperação' : 'Depois da prova: semana de recuperação com treinos leves')
      } catch {
        // (sem dados para montar: fica para o próximo "Gerar treinos")
      }
      sendJson(res, 200, { preparation: preparationResponse(user.id, today) })
    },

    // POST /api/block-reviews/:id/seen -> o atleta fechou o resumo do bloco
    markBlockReviewSeen(req, res, { id }) {
      const user = requireUser(req)
      markReviewSeen.run(new Date().toISOString(), parseId(id), user.id)
      sendJson(res, 200, { ok: true })
    },

    // POST /api/preparations
    //   { goal: 'competir', competitionId }            -> prova do calendário
    //   { goal: 'competir', competition: { ... } }     -> prova nova (entra no calendário)
    //   { goal: 'condicionamento' | 'saude' }          -> sem prova alvo
    // A prova escolhida vira prioridade A (prova alvo).
    async createPreparation(req, res) {
      const user = requireUser(req)
      const body = await readJson(req)
      const goal = oneOf(OPTIONS.goal, body.goal, 'Escolha o objetivo da preparação.')

      if (!findProfile.get(user.id)) {
        throw new HttpError(409, 'Responda a anamnese antes de gerar treinos.')
      }
      // Competição: o PAR-Q respondido há menos de 1 ano (DEC-L37 item 4)
      if (goal === 'competir' && !parqEmDia(profileOf(user.id).parq, readToday(req))) {
        throw new HttpError(409, 'Responda o questionário de prontidão (PAR-Q) antes de gerar treinos para competição.', {}, 'PARQ')
      }

      const now = new Date().toISOString()
      let competitionId = null
      let aviso = null

      db.exec('BEGIN')
      try {
        if (goal === 'competir') {
          if (body.competition) {
            const c = validateCompetition({ ...body.competition, priority: 'A' })
            // (um alvo só, travado no banco: o antigo vira B antes de entrar o novo)
            demoteOtherTargets.run(user.id, null)
            competitionId = Number(
              insertCompetition.run(user.id, c.name, c.date, c.modality, c.event, c.distance, c.stroke, c.goalHundredths, JSON.stringify(c.events), 'A', now).lastInsertRowid,
            )
            demoteOtherTargets.run(user.id, competitionId)
          } else {
            competitionId = parseId(body.competitionId)
            const existing = findCompetition.get(competitionId, user.id)
            // Filtrar pelo usuário impede usar a competição de outra pessoa
            if (!existing) throw new HttpError(404, 'Competição não encontrada.')
            if (!isValidCompetitionDate(existing.date)) {
              throw new HttpError(400, 'Essa competição já passou. Escolha outra prova alvo.')
            }
            demoteOtherTargets.run(user.id, competitionId)
            setPriority.run('A', competitionId, user.id)
          }
        } else if (body.competition || body.competitionId) {
          throw new HttpError(400, 'Sem objetivo de competir, não escolha prova alvo.')
        } else {
          // Sem prova alvo: nenhuma prova é a principal
          demoteOtherTargets.run(user.id, null)
        }

        // Modelo: sem escolher, fica o da preparação atual (DEC-L39 item 2: nunca volta ao Geral sem aviso)
        const atual = findCurrentPreparation.get(user.id)
        const model = oneOf(MODELOS, body.model ?? atual?.model ?? 'geral', 'Escolha o modelo de treino: Geral ou Específico da prova.')
        if (model === 'especifico') {
          const pode = podeUsarEspecifico({ goal, competition: competitionId ? publicCompetition(findCompetition.get(competitionId, user.id)) : null, profile: profileOf(user.id) })
          if (!pode.ok) throw new HttpError(400, pode.motivo)
        }
        // Teste de 400 m na periodização: o atleta que já tem tempo escolhe (sim ou não)
        if (body.withTest !== undefined && body.withTest !== null && typeof body.withTest !== 'boolean') {
          throw new HttpError(400, 'Responda se quer fazer o teste de 400 m.')
        }
        // Misto: os dias de saúde (dias da semana do treino) ou alternando (ex.: 2 de condicionamento, 1 de saúde)
        const mix = goal === 'misto' ? JSON.stringify(validateMix(body.mix, findProfile.get(user.id))) : null
        // Avaliação pós-competição obrigatória antes da próxima periodização (DEC-C111), só das provas
        // que entram nela (mesma distância e estilo); as outras esperam uma periodização
        if (goal === 'competir' && body.continuar !== true) {
          const provas = new Set(parseEvents(findCompetition.get(competitionId, user.id)).map((e) => `${e.distance}-${e.stroke}`))
          const faltam = pendingRaceEvaluations.all(user.id).filter((r) => provas.has(`${r.distance}-${r.stroke}`))
          if (faltam.length) {
            throw new HttpError(409, 'Antes de começar, avalie como foi a sua última prova (leva uns 2 minutos).', {}, 'AVALIACAO_DA_PROVA')
          }
        }
        if (body.continuar === true) {
          // Continuar a preparação atual (DEC-C01, DEC-L39): mantém o início (as fases do A-T-R
          // seguem de onde estão) e o teste (DEC-L16); só a prova alvo, o modelo e o objetivo
          // mudam. A periodização é remontada do início até a data nova (prova adiada ou antecipada,
          // DEC-C02 e C03); os treinos feitos ficam.
          if (!atual || !preparationResponse(user.id, readToday(req))?.active) {
            throw new HttpError(409, 'Não há preparação em andamento para continuar. Comece uma nova.')
          }
          const withTest = typeof body.withTest === 'boolean' ? Number(body.withTest) : atual.with_test
          continuePreparation.run(goal, competitionId, model, withTest, mix, atual.id, user.id)
          if (atual.competition_id !== competitionId) {
            // Prova muito diferente com pouco tempo (DEC-C74): explica os limites, sem prometer
            const antiga = atual.competition_id ? findCompetition.get(atual.competition_id, user.id) : null
            const nova = competitionId ? findCompetition.get(competitionId, user.id) : null
            if (antiga?.distance && nova?.distance && Math.max(antiga.distance, nova.distance) / Math.min(antiga.distance, nova.distance) >= 4 &&
              diasEntre(readToday(req), nova.date) < 42) {
              aviso = `Mudança grande (${antiga.distance} m → ${nova.distance} m) com pouco tempo até a prova: a preparação se adapta ao que dá, mas não dá para garantir o mesmo resultado de uma preparação completa.`
            }
            // Prova adiada ou antecipada (DEC-C02, C03): o que já foi feito fica; o resto é remontado de
            // hoje até a nova data, contando a Acumulação já feita
            setReplanFrom.run(readToday(req), atual.id)
            // (DEC-C06: a evolução do atleta entra na remontagem; o histórico diz qual foi considerada)
            const evol = evolucaoDe(user.id, profileResponse(user.id).level, readToday(req), atual.id)
            const comEvolucao = evol === 'evoluindo' ? ' Considerada a sua evolução: a Transição pode vir mais cedo.'
              : evol === 'semEvolucao' ? ' Considerada a sua evolução: o tempo a mais reforça a base (Acumulação).' : ''
            logChange(user.id, readToday(req), 'Prova alvo trocada', `a preparação continua: o que já foi feito fica e o resto é remontado até a nova data.${comEvolucao}`)
          }
        } else {
          // Nova preparação: recomeça o A-T-R. O teste: a resposta (o "Gerar treinos" pergunta e o
          // "Tornar prova alvo" manda o teste novo, DEC-L16); sem resposta, vale a da preparação anterior
          const withTest = typeof body.withTest === 'boolean' ? Number(body.withTest) : atual?.with_test ?? null
          discardOldRaceEvaluations.run(user.id)
          replaceActivePreparation.run(user.id)
          insertPreparation.run(user.id, goal, competitionId, model, withTest, mix, now, profileResponse(user.id).level?.subnivel ?? null)
        }
        db.exec('COMMIT')
      } catch (err) {
        db.exec('ROLLBACK')
        throw err
      }

      sendJson(res, 201, { preparation: preparationResponse(user.id, readToday(req)), aviso })
    },
  }
}
