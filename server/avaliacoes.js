// Avaliações do atleta no fim do bloco/periodização:
// - DEC-C71 (Etapa 2): opcional, nunca bloqueia; perguntas só dos estímulos que o bloco teve.
//   É indicador complementar: não muda a prescrição sozinha. Comparada entre blocos: o mesmo
//   estímulo "ficou difícil" em 2 avaliações seguidas vira um ponto de atenção (para reavaliar).
import { HttpError, readJson, sendJson } from './http.js'

export const OPCOES_DO_BLOCO = [
  { valor: 'melhorou', rotulo: 'Senti que melhorei' },
  { valor: 'igual', rotulo: 'Ficou igual' },
  { valor: 'dificil', rotulo: 'Ficou difícil' },
  { valor: 'nao_sei', rotulo: 'Não sei dizer' },
]

const ESTIMULOS = [
  { id: 'velocidade', pergunta: 'Nas séries de velocidade (tiros curtos e fortes), como você se sentiu?', teve: (p) => p.parte === 'velocidade' && p.metros > 0 },
  { id: 'principal', pergunta: 'Na série principal, como você se sentiu ao longo do bloco?', teve: (p) => p.parte === 'principal' && p.metros > 0 },
  { id: 'pernada', pergunta: 'Nas séries de perna (pernada), como você se sentiu?', teve: (p) => /\bperna\b/i.test(p.texto ?? '') },
  { id: 'aerobica', pergunta: 'No fôlego para nadar mais tempo (resistência aeróbica), como você se sentiu?', teve: (p) => p.parte === 'principal' && /\bA[12]\b/.test(JSON.stringify(p.intensidades ?? '')) },
  { id: 'forca', pergunta: 'Na força (séries com palmar, paraquedas ou elástico), como você se sentiu?', teve: (p) => ['principal', 'velocidade'].includes(p.parte) && /PALM|PARAQ|ELÁST|ELAST/i.test(p.texto ?? '') },
]

// Perguntas personalizadas: só dos estímulos que apareceram nos treinos feitos do bloco
export function perguntasDoBloco(treinosFeitos) {
  const partes = treinosFeitos.flatMap((t) => t.partes ?? [])
  return ESTIMULOS.filter((e) => partes.some(e.teve)).map(({ id, pergunta }) => ({ id, pergunta }))
}

// Pontos de atenção: estímulos marcados "ficou difícil" nas 2 últimas avaliações respondidas
export function pontosDeAtencao(avaliacoes) {
  const [ultima, penultima] = avaliacoes
  if (!ultima || !penultima) return []
  return Object.keys(ultima).filter((id) => ultima[id] === 'dificil' && penultima[id] === 'dificil')
}

// Perguntas pós-competição, adaptadas à distância (o trecho onde começou a dificuldade)
export function perguntasDaProva(distancia) {
  const trechos = distancia <= 50
    ? ['Na 1ª metade (0 a 25 m)', 'Na 2ª metade (25 a 50 m)']
    : [`No início (0 a ${distancia / 4} m)`, `No meio (${distancia / 4} a ${(distancia * 3) / 4} m)`, `No final (${(distancia * 3) / 4} a ${distancia} m)`]
  const op = (...rotulos) => rotulos.map((rotulo, i) => ({ valor: String(i), rotulo }))
  return [
    { id: 'velocidadeNoFinal', pergunta: 'No final da prova, você conseguiu manter a velocidade?', opcoes: op('Manteve', 'Caiu um pouco', 'Caiu muito') },
    { id: 'folego', pergunta: 'E o fôlego?', opcoes: op('Sobrou', 'Na medida', 'Faltou') },
    { id: 'ritmo', pergunta: 'Como você distribuiu o ritmo?', opcoes: op('Saí rápido demais', 'Equilibrado', 'Saí devagar demais') },
    { id: 'tecnica', pergunta: 'A técnica no cansaço:', opcoes: op('Se manteve', 'Piorou um pouco', 'Piorou muito') },
    { id: 'trecho', pergunta: 'Em que trecho começou a dificuldade?', opcoes: op('Não senti dificuldade', ...trechos) },
  ]
}

export function createEvaluationRoutes({ db, requireUser }) {
  const findReview = db.prepare('SELECT * FROM block_reviews WHERE id = ? AND user_id = ?')
  const doneOfBlock = db.prepare(`
    SELECT parts FROM trainings WHERE user_id = ? AND date >= ? AND date <= ? AND completed_at IS NOT NULL AND parts IS NOT NULL
  `)
  const findEvaluation = db.prepare('SELECT * FROM period_evaluations WHERE review_id = ?')
  const saveEvaluation = db.prepare(`
    INSERT INTO period_evaluations (review_id, user_id, respostas, observacao, created_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(review_id) DO UPDATE SET respostas = excluded.respostas, observacao = excluded.observacao, created_at = excluded.created_at
  `)
  const evaluationsOfUser = db.prepare(`
    SELECT r.id, r.inicio, r.fim, r.situacao, e.respostas, e.observacao FROM block_reviews r
    LEFT JOIN period_evaluations e ON e.review_id = r.id
    WHERE r.user_id = ? ORDER BY r.fim DESC LIMIT 30
  `)

  const reviewOf = (req, id) => {
    const user = requireUser(req)
    const review = findReview.get(Number(id), user.id)
    if (!review) throw new HttpError(404, 'Avaliação do bloco não encontrada.')
    return { user, review }
  }
  const perguntasDe = (user, review) =>
    perguntasDoBloco(doneOfBlock.all(user.id, review.inicio, review.fim).map((r) => ({ partes: JSON.parse(r.parts) })))

  const raceEvaluations = db.prepare(`
    SELECT r.*, c.name AS competition_name, c.date AS competition_date FROM race_evaluations r
    LEFT JOIN competitions c ON c.id = r.competition_id
    WHERE r.user_id = ? AND r.status != 'descartada' ORDER BY c.date DESC, r.id LIMIT 50
  `)
  const findRace = db.prepare("SELECT * FROM race_evaluations WHERE id = ? AND user_id = ? AND status != 'descartada'")
  const answerRace = db.prepare(`
    UPDATE race_evaluations SET status = ?, respostas = ?, observacao = ?, resultado_centesimos = ?, answered_at = ? WHERE id = ? AND user_id = ?
  `)
  const raceResponse = (r) => ({
    id: r.id, competicao: r.competition_name ?? null, data: r.competition_date ?? null, distancia: r.distance, estilo: r.stroke,
    status: r.status, respostas: r.respostas ? JSON.parse(r.respostas) : null, observacao: r.observacao ?? '',
    resultado: r.resultado_centesimos ?? null, perguntas: perguntasDaProva(r.distance),
  })

  return {
    // GET /api/race-evaluations -> avaliações pós-competição (pendentes e respondidas)
    listRaceEvaluations(req, res) {
      const user = requireUser(req)
      sendJson(res, 200, { avaliacoes: raceEvaluations.all(user.id).map(raceResponse) })
    },

    // POST /api/race-evaluations/:id { respostas, observacao, resultado (centésimos) } ou { naoNadei: true }
    async answerRaceEvaluation(req, res, { id }) {
      const user = requireUser(req)
      const row = findRace.get(Number(id), user.id)
      if (!row) throw new HttpError(404, 'Avaliação da prova não encontrada.')
      const body = await readJson(req)
      const agora = new Date().toISOString()
      if (body.naoNadei === true) {
        // Não participou (DEC-C80): desistência ou problema externo -> oferece um teste opcional da distância
        // (fica separado dos resultados oficiais); doença ou lesão -> segue as regras de saúde. Sem resultado,
        // sem presumir piora.
        const motivo = ['desistencia', 'externo', 'saude'].includes(body.motivo) ? body.motivo : 'externo'
        answerRace.run('descartada', JSON.stringify({ naoNadei: motivo }), '', null, agora, row.id, user.id)
        return sendJson(res, 200, {
          ok: true,
          mensagem: motivo === 'saude'
            ? 'Cuide-se primeiro. Se ainda estiver com sintomas, conte em "Não está bem?" no Início.'
            : `Se quiser, faça um teste de ${row.distance} m num treino e registre em Tempos: ele fica separado dos resultados de competição.`,
        })
      }
      const perguntas = perguntasDaProva(row.distance)
      const respostas = {}
      for (const p of perguntas) {
        const v = body.respostas?.[p.id]
        if (!p.opcoes.some((o) => o.valor === v)) throw new HttpError(400, `Responda: ${p.pergunta}`)
        respostas[p.id] = v
      }
      const resultado = body.resultado === null || body.resultado === undefined ? row.resultado_centesimos : Number(body.resultado)
      if (!Number.isInteger(resultado) || resultado <= 0 || resultado > 36_000_000) throw new HttpError(400, 'Informe o seu tempo na prova.')
      const observacao = typeof body.observacao === 'string' ? body.observacao.trim().slice(0, 1000) : ''
      answerRace.run('respondida', JSON.stringify(respostas), observacao, resultado, agora, row.id, user.id)
      // Resultado × meta e × resultados anteriores da mesma prova (DEC-C79): mais uma fonte, não a única.
      // Abaixo da meta: investigar as causas, sem aumentar a carga sozinho.
      const competicao = db.prepare('SELECT events, goal_hundredths, distance, stroke FROM competitions WHERE id = ?').get(row.competition_id)
      let meta = null
      try {
        meta = (JSON.parse(competicao?.events ?? '[]').find((e) => e.distance === row.distance && e.stroke === row.stroke)?.goalHundredths) ?? null
      } catch {
        meta = null
      }
      if (!meta && competicao?.distance === row.distance && competicao?.stroke === row.stroke) meta = competicao.goal_hundredths ?? null
      const anteriores = db.prepare(`
        SELECT resultado_centesimos FROM race_evaluations WHERE user_id = ? AND id != ? AND distance = ? AND stroke = ? AND status = 'respondida' AND resultado_centesimos IS NOT NULL
      `).all(user.id, row.id, row.distance, row.stroke).map((r) => r.resultado_centesimos)
      const melhorAnterior = anteriores.length ? Math.min(...anteriores) : null
      const seg = (c) => Math.round(c) / 100
      const tempo = (c) => `${Math.floor(c / 6000)}'${((c % 6000) / 100).toFixed(2).padStart(5, '0').replace('.', ',')}"`
      const partes = []
      if (meta) partes.push(resultado <= meta ? `Meta batida (${seg(meta - resultado).toFixed(2).replace('.', ',')}" abaixo).` : `${seg(resultado - meta).toFixed(2).replace('.', ',')}" acima da meta: na próxima preparação o app olha as causas (as respostas desta avaliação ajudam), sem aumentar a carga sozinho.`)
      if (melhorAnterior) partes.push(resultado < melhorAnterior ? 'Seu melhor resultado nessa prova!' : `Seu melhor nessa prova continua ${tempo(melhorAnterior)}.`)
      sendJson(res, 200, { ok: true, comparacao: { meta, melhorAnterior, mensagem: partes.join(' ') || null } })
    },

    // GET /api/block-reviews/:id/evaluation -> perguntas do bloco e as respostas (se já respondeu)
    getEvaluation(req, res, { id }) {
      const { user, review } = reviewOf(req, id)
      const salva = findEvaluation.get(review.id)
      sendJson(res, 200, {
        perguntas: perguntasDe(user, review),
        opcoes: OPCOES_DO_BLOCO,
        respostas: salva ? JSON.parse(salva.respostas) : null,
        observacao: salva?.observacao ?? '',
      })
    },

    // POST /api/block-reviews/:id/evaluation { respostas: { estimulo: opção }, observacao }
    async saveEvaluation(req, res, { id }) {
      const { user, review } = reviewOf(req, id)
      const body = await readJson(req)
      const ids = new Set(perguntasDe(user, review).map((p) => p.id))
      const validas = new Set(OPCOES_DO_BLOCO.map((o) => o.valor))
      const respostas = Object.fromEntries(Object.entries(body.respostas ?? {}).filter(([k, v]) => ids.has(k) && validas.has(v)))
      if (Object.keys(respostas).length === 0) throw new HttpError(400, 'Responda pelo menos uma pergunta.')
      const observacao = typeof body.observacao === 'string' ? body.observacao.trim().slice(0, 1000) : ''
      saveEvaluation.run(review.id, user.id, JSON.stringify(respostas), observacao, new Date().toISOString())
      sendJson(res, 200, { ok: true })
    },

    // GET /api/block-reviews -> blocos avaliados (do mais recente), com as respostas e os pontos de atenção
    listReviews(req, res) {
      const user = requireUser(req)
      const linhas = evaluationsOfUser.all(user.id).map((r) => ({
        id: r.id, inicio: r.inicio, fim: r.fim, situacao: r.situacao,
        respostas: r.respostas ? JSON.parse(r.respostas) : null, observacao: r.observacao ?? '',
      }))
      const respondidas = linhas.filter((l) => l.respostas).map((l) => l.respostas)
      sendJson(res, 200, {
        blocos: linhas,
        perguntas: Object.fromEntries(ESTIMULOS.map((e) => [e.id, e.pergunta])),
        opcoes: OPCOES_DO_BLOCO,
        atencao: pontosDeAtencao(respondidas),
      })
    },
  }
}
