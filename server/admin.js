// Administrador (DEC-L45): papel definido só no servidor (ADMIN_EMAILS na configuração), nunca pelo
// cadastro. Vê as mensagens de suporte e as contagens; exclui a conta a pedido do atleta (DEC-L36).
// Privacidade (LGPD, item 4): só nome, email, contagens e suporte; nada de anamnese, lesões ou PAR-Q.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { HttpError, readJson, sendJson } from './http.js'
import { OPCOES, assinatura, objetivosDa, parecenca, metrosDaSerie, minutosDaSerie, textoDaSerie, validarSerie } from './bibliotecaNova.js'

// Séries de velocidade que também servem para o dia de saúde (usuário, 2026-12-06): crawl, melhor e 2º estilo, de 200 a 400 m
export const VELOCIDADE_PARA_SAUDE = [109, 110, 111, 112, 113, 114, 115, 116, 119, 121, 127, 129, 134, 135, 136]

export function createAdminRoutes({ db, requireUser, adminEmails = [], bibliotecaNovaPath = null }) {
  const admins = new Set(adminEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  const isAdmin = (user) => Boolean(user?.email) && admins.has(user.email.toLowerCase())
  const requireAdmin = (req) => {
    const user = requireUser(req)
    if (!isAdmin(user)) throw new HttpError(403, 'Só o administrador pode ver isso.')
    return user
  }

  const contagens = db.prepare(`
    SELECT (SELECT COUNT(*) FROM users) AS atletas,
           (SELECT COUNT(*) FROM trainings) AS treinos,
           (SELECT COUNT(*) FROM trainings WHERE completed_at IS NOT NULL) AS treinosFeitos,
           (SELECT COUNT(*) FROM support_messages) AS mensagens
  `)
  const listaDeAtletas = db.prepare(`
    SELECT u.id, u.name, u.email, u.created_at,
           (SELECT COUNT(*) FROM trainings t WHERE t.user_id = u.id) AS treinos,
           (SELECT COUNT(*) FROM trainings t WHERE t.user_id = u.id AND t.completed_at IS NOT NULL) AS feitos
    FROM users u
    WHERE ? = '' OR lower(u.name) LIKE ? OR lower(u.email) LIKE ?
    ORDER BY u.id DESC LIMIT 200
  `)
  const mensagens = db.prepare('SELECT id, user_id, name, email, message, created_at FROM support_messages ORDER BY id DESC LIMIT 200')
  const findUser = db.prepare('SELECT id, email FROM users WHERE id = ?')
  const deleteSupport = db.prepare('DELETE FROM support_messages WHERE user_id = ?')
  const deleteUser = db.prepare('DELETE FROM users WHERE id = ?')

  // ---------- Biblioteca nova de séries ----------
  const listSeries = db.prepare('SELECT * FROM series_library ORDER BY parte, id DESC')
  const findSerie = db.prepare('SELECT * FROM series_library WHERE id = ?')
  const sameSignature = db.prepare('SELECT * FROM series_library WHERE assinatura = ? AND id != ?')
  const insertSerie = db.prepare('INSERT INTO series_library (parte, tipo, dados, assinatura, ativa, created_at, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)')
  // (a coluna 'parte' guarda os rótulos separados por vírgula, para o gerador filtrar)
  const updateSerie = db.prepare('UPDATE series_library SET parte = ?, tipo = ?, dados = ?, assinatura = ?, updated_at = ? WHERE id = ?')
  const setAtiva = db.prepare('UPDATE series_library SET ativa = ?, updated_at = ? WHERE id = ?')
  const deleteSerie = db.prepare('DELETE FROM series_library WHERE id = ?')
  const publica = (row) => {
    const serie = JSON.parse(row.dados)
    return { id: row.id, ativa: row.ativa === 1, ...serie, metros: metrosDaSerie(serie), minutos: minutosDaSerie(serie), texto: textoDaSerie(serie), atualizadaEm: row.updated_at }
  }
  const iguais = (serie, id = 0) => sameSignature.all(assinatura(serie), id)
    .map((r) => ({ r, outra: JSON.parse(r.dados) }))
    .filter(({ outra }) => objetivosDa(outra).some((o) => objetivosDa(serie).includes(o)))
    .map(({ r, outra }) => ({ id: r.id, parte: r.parte, nivel: parecenca(serie, outra), texto: textoDaSerie(outra) }))
    .sort((x, y) => y.nivel - x.nivel)
  const identicas = (serie, id) => iguais(serie, id).filter((x) => x.nivel === 3)
  // Arquivo do projeto (server/series/biblioteca-nova.json): atualizado a cada mudança; com o banco vazio,
  // as séries vêm dele (outro computador, ou o banco apagado)
  const gravarArquivo = () => {
    if (!bibliotecaNovaPath) return
    const series = db.prepare('SELECT * FROM series_library ORDER BY id').all().map((r) => ({ id: r.id, ativa: r.ativa === 1, ...JSON.parse(r.dados) }))
    writeFileSync(bibliotecaNovaPath, `${JSON.stringify(series, null, 2)}\n`)
  }
  // Ao iniciar, as séries do arquivo que o banco não tem entram (2026-12-04: séries acrescentadas no arquivo do
  // projeto chegam ao banco de quem já cadastrava). Id que o banco já tem fica como está no banco (o banco é o
  // mais novo: o arquivo é regravado a cada mudança); série idêntica a uma do banco não entra de novo
  if (bibliotecaNovaPath && existsSync(bibliotecaNovaPath)) {
    try {
      const agora = new Date().toISOString()
      const inserir = db.prepare('INSERT INTO series_library (id, parte, tipo, dados, assinatura, ativa, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      const noBanco = db.prepare('SELECT id, dados FROM series_library').all()
      const ids = new Set(noBanco.map((r) => r.id))
      const conteudos = new Set(noBanco.map((r) => r.dados))
      let novas = 0
      for (const item of JSON.parse(readFileSync(bibliotecaNovaPath, 'utf8'))) {
        const { serie } = validarSerie(item)
        if (!serie) continue
        const dados = JSON.stringify(serie)
        if (ids.has(item.id) || conteudos.has(dados)) continue
        inserir.run(item.id, serie.partes.join(','), serie.tipo, dados, assinatura(serie), item.ativa === false ? 0 : 1, agora, agora)
        conteudos.add(dados)
        novas++
      }
      if (novas && noBanco.length) gravarArquivo()
    } catch (err) {
      console.error('Biblioteca nova: não deu para ler', bibliotecaNovaPath, err.message)
    }
  }

  // Acerto (usuário, 2026-12-06): 15 séries de velocidade servem também para o dia de saúde. Uma vez só, no banco
  // de quem já tinha as séries (o arquivo do projeto já vem acertado); depois, o admin decide
  const ACERTO_VELOCIDADE_SAUDE = 'velocidade-saude-2026-12-06'
  if (!db.prepare('SELECT 1 FROM acertos_feitos WHERE nome = ?').get(ACERTO_VELOCIDADE_SAUDE)) {
    const mudar = db.prepare('UPDATE series_library SET dados = ?, updated_at = ? WHERE id = ?')
    const agora = new Date().toISOString()
    let mudou = 0
    for (const id of VELOCIDADE_PARA_SAUDE) {
      const r = db.prepare('SELECT dados FROM series_library WHERE id = ?').get(id)
      if (!r) continue
      const serie = JSON.parse(r.dados)
      if (!serie.partes?.includes('velocidade') || serie.objetivos?.includes('saude')) continue
      mudar.run(JSON.stringify({ ...serie, objetivos: [...(serie.objetivos ?? []), 'saude'] }), agora, id)
      mudou++
    }
    db.prepare('INSERT INTO acertos_feitos (nome, feito_em) VALUES (?, ?)').run(ACERTO_VELOCIDADE_SAUDE, agora)
    if (mudou) gravarArquivo()
  }

  // A assinatura mudou (2026-12-01: "para quem" saiu dela): recalcula as já gravadas
  for (const r of db.prepare('SELECT id, dados, assinatura FROM series_library').all()) {
    const nova = assinatura(JSON.parse(r.dados))
    if (nova !== r.assinatura) db.prepare('UPDATE series_library SET assinatura = ? WHERE id = ?').run(nova, r.id)
  }

  const lerSerie = async (req) => {
    const { serie, erros } = validarSerie(await readJson(req))
    if (erros) throw new HttpError(400, erros.join(' '))
    return serie
  }

  return {
    isAdmin,

    // GET /api/admin/series -> a biblioteca nova inteira e as opções do formulário
    listarSeries(req, res) {
      requireAdmin(req)
      sendJson(res, 200, { series: listSeries.all().map(publica), opcoes: OPCOES })
    },

    // POST /api/admin/series/conferir -> enquanto o treinador escreve: erros e séries iguais (sem salvar)
    async conferirSerie(req, res) {
      requireAdmin(req)
      const body = await readJson(req)
      const { serie, erros } = validarSerie(body)
      sendJson(res, 200, { erros: erros ?? [], iguais: serie ? iguais(serie, Number(body.id) || 0) : [], texto: serie ? textoDaSerie(serie) : null, metros: serie ? metrosDaSerie(serie) : null, minutos: serie ? minutosDaSerie(serie) : null })
    },

    // POST /api/admin/series -> cadastra (série igual a outra não entra)
    async criarSerie(req, res) {
      requireAdmin(req)
      const serie = await lerSerie(req)
      const repetidas = identicas(serie)
      if (repetidas.length) throw new HttpError(409, `Essa série é idêntica a outra já cadastrada (nº ${repetidas[0].id}).`, {}, 'SERIE_IGUAL')
      const agora = new Date().toISOString()
      const id = Number(insertSerie.run(serie.partes.join(','), serie.tipo, JSON.stringify(serie), assinatura(serie), agora, agora).lastInsertRowid)
      gravarArquivo()
      sendJson(res, 201, { serie: publica(findSerie.get(id)) })
    },

    // PUT /api/admin/series/:id -> edita
    async editarSerie(req, res, { id }) {
      requireAdmin(req)
      const row = findSerie.get(Number(id))
      if (!row) throw new HttpError(404, 'Série não encontrada.')
      const serie = await lerSerie(req)
      const repetidas = identicas(serie, row.id)
      if (repetidas.length) throw new HttpError(409, `Essa série é idêntica a outra já cadastrada (nº ${repetidas[0].id}).`, {}, 'SERIE_IGUAL')
      updateSerie.run(serie.partes.join(','), serie.tipo, JSON.stringify(serie), assinatura(serie), new Date().toISOString(), row.id)
      gravarArquivo()
      sendJson(res, 200, { serie: publica(findSerie.get(row.id)) })
    },

    // POST /api/admin/series/:id/variacoes (usuário, 2026-12-01): a série escrita é igual à nº :id e só muda o
    // equipamento -> as variações dela que faltam entram na série que já existe (sem criar outra)
    async juntarVariacoes(req, res, { id }) {
      requireAdmin(req)
      const row = findSerie.get(Number(id))
      if (!row) throw new HttpError(404, 'Série não encontrada.')
      const nova = await lerSerie(req)
      const existente = JSON.parse(row.dados)
      if (parecenca(nova, existente) < 2) throw new HttpError(409, 'Só dá para juntar o equipamento numa série igual (mesma série e mesmo modo).', {}, 'SERIE_DIFERENTE')
      const chave = (v) => JSON.stringify(v.porSerie ?? [v.equipamentos, v.porRepeticao ?? null])
      const ja = new Set(existente.variacoes.map(chave))
      const { serie, erros } = validarSerie({ ...existente, variacoes: [...existente.variacoes, ...nova.variacoes.filter((v) => !ja.has(chave(v)))] })
      if (!serie) throw new HttpError(400, erros.join(' '))
      updateSerie.run(serie.partes.join(','), serie.tipo, JSON.stringify(serie), assinatura(serie), new Date().toISOString(), row.id)
      gravarArquivo()
      sendJson(res, 200, { serie: publica(findSerie.get(row.id)) })
    },

    // PATCH /api/admin/series/:id { ativa } -> ativa ou desativa (sem apagar)
    async ativarSerie(req, res, { id }) {
      requireAdmin(req)
      const { ativa } = await readJson(req)
      if (typeof ativa !== 'boolean') throw new HttpError(400, 'Diga se a série fica ativa.')
      if (setAtiva.run(Number(ativa), new Date().toISOString(), Number(id)).changes === 0) throw new HttpError(404, 'Série não encontrada.')
      gravarArquivo()
      sendJson(res, 200, { serie: publica(findSerie.get(Number(id))) })
    },

    // DELETE /api/admin/series/:id -> apaga
    apagarSerie(req, res, { id }) {
      requireAdmin(req)
      if (deleteSerie.run(Number(id)).changes === 0) throw new HttpError(404, 'Série não encontrada.')
      gravarArquivo()
      sendJson(res, 200, { ok: true })
    },

    // GET /api/admin/resumo -> contagens
    resumo(req, res) {
      requireAdmin(req)
      sendJson(res, 200, { ...contagens.get() })
    },

    // GET /api/admin/atletas?busca= -> nome, email e contagens (nada de anamnese)
    atletas(req, res) {
      requireAdmin(req)
      const busca = String(new URL(req.url, 'http://localhost').searchParams.get('busca') ?? '').trim().toLowerCase().slice(0, 100)
      const padrao = `%${busca}%`
      sendJson(res, 200, {
        atletas: listaDeAtletas.all(busca, padrao, padrao).map((a) => ({
          id: a.id, name: a.name, email: a.email, createdAt: a.created_at, treinos: a.treinos, feitos: a.feitos,
        })),
      })
    },

    // GET /api/admin/suporte -> as mensagens, da mais nova
    suporte(req, res) {
      requireAdmin(req)
      sendJson(res, 200, {
        mensagens: mensagens.all().map((m) => ({ id: m.id, userId: m.user_id, name: m.name, email: m.email, message: m.message, createdAt: m.created_at })),
      })
    },

    // DELETE /api/admin/atletas/:id { confirmEmail } -> exclui a conta a pedido do atleta (confirma o email)
    async excluirAtleta(req, res, { id }) {
      const admin = requireAdmin(req)
      const body = await readJson(req)
      const alvo = findUser.get(Number(id))
      if (!alvo) throw new HttpError(404, 'Atleta não encontrado.')
      if (alvo.id === admin.id) throw new HttpError(409, 'Para excluir a sua própria conta, use o Perfil.')
      if (String(body.confirmEmail ?? '').trim().toLowerCase() !== alvo.email.toLowerCase()) {
        throw new HttpError(400, 'Para confirmar, escreva o email da conta.')
      }
      deleteSupport.run(alvo.id)
      deleteUser.run(alvo.id) // em cascata: sessões, perfil, treinos, testes, provas, preparações
      sendJson(res, 200, { ok: true })
    },
  }
}
