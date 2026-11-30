// Administrador (DEC-L45): papel definido só no servidor (ADMIN_EMAILS na configuração), nunca pelo
// cadastro. Vê as mensagens de suporte e as contagens; exclui a conta a pedido do atleta (DEC-L36).
// Privacidade (LGPD, item 4): só nome, email, contagens e suporte; nada de anamnese, lesões ou PAR-Q.
import { HttpError, readJson, sendJson } from './http.js'

export function createAdminRoutes({ db, requireUser, adminEmails = [] }) {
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

  return {
    isAdmin,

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
