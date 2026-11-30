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

  return {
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
