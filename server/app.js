import { createServer } from 'node:http'
import { openDatabase } from './db.js'
import {
  HttpError,
  clientIp,
  configureProxy,
  parseCookies,
  readJson,
  sendJson,
  tooManyRequests,
} from './http.js'
import { createConsoleMailer, emailConfirmationMessage, passwordResetMessage } from './mailer.js'
import { createSwimmingRoutes } from './swimming.js'
import { createAthleteRoutes } from './athlete.js'
import { createAccountRoutes } from './account.js'
import { createAdminRoutes } from './admin.js'
import { createEvaluationRoutes } from './avaliacoes.js'
import { createGoogleVerifier } from './google.js'
import { loadLibrary } from './series/index.js'
import { loadRules } from './series/regras.js'
import {
  createRateLimiter,
  generateToken,
  hashPassword,
  hashToken,
  spendVerificationTime,
  verifyPassword,
} from './security.js'

const SESSION_COOKIE = 'newave_session'
const DAY_MS = 24 * 60 * 60 * 1000
// Sessão (DEC-L40): 30 dias sem usar; cada uso recomeça o prazo (renovado no máximo 1x por dia).
// Sem "Lembrar-me": a mesma regra para a senha e o Google
const SESSION_MS = 30 * DAY_MS
const RESET_TTL_MS = 60 * 60 * 1000 // o link de "esqueci a senha" vale 1 hora
const FORGOT_PASSWORD_REPLY =
  'Se existir uma conta com este email, enviamos um link para redefinir a senha.'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const publicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  createdAt: row.created_at,
  // Já viu o tutorial do app? (na 1ª vez que entra, ele abre sozinho)
  tutorialSeen: Boolean(row.tutorial_seen_at),
})

function isValidPassword(password) {
  return typeof password === 'string' && password.length >= 8 && password.length <= 128
}

// Primeira versão só para maiores de 18 (DEC-L37 item 2): a caixa "Declaro ter 18 anos ou mais"
const ADULT_REQUIRED = 'Para criar a conta, confirme que você tem 18 anos ou mais.'

function validateRegistration({ name, email, password, adult }) {
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) {
    return 'Informe seu nome (de 2 a 100 caracteres).'
  }
  if (typeof email !== 'string' || email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return 'Informe um email válido.'
  }
  if (!isValidPassword(password)) {
    return 'A senha deve ter de 8 a 128 caracteres.'
  }
  if (adult !== true) return ADULT_REQUIRED
  return null
}

export function createApp({
  dbPath,
  secureCookies = false,
  mailer = createConsoleMailer(),
  appUrl = 'http://localhost:5173', // endereço do front-end, usado no link do email
  supportEmail = null, // para onde vão as mensagens do "Entre em contato" (sem ele, só ficam guardadas)
  googleClientId = null, // "Entrar com o Google" (sem ele, o botão não aparece)
  verifyGoogle = googleClientId ? createGoogleVerifier({ clientId: googleClientId }) : null,
  // Atrás do proxy da hospedagem (DEC-L35 item 2): quantos proxies confiáveis ficam na frente; o IP
  // real é o que eles anotam no X-Forwarded-For (0 = sem proxy: o IP da conexão)
  trustProxyHops = 0,
  // Confirmação de email no cadastro (DEC-L33 item 1): construída, desligada até a publicação com o Resend
  requireEmailConfirmation = false,
  // Administradores (DEC-L45): os emails definidos na configuração do servidor (ADMIN_EMAILS)
  adminEmails = [],
  // Conta do administrador pronta (usuário, 2026-12-04): com a senha (ADMIN_PASSWORD), o 1º email de
  // ADMIN_EMAILS ganha a conta ao iniciar, se ainda não existir (email confirmado, tutorial já visto)
  adminPassword = null,
  adminName = 'Administrador',
  // Biblioteca nova de séries: o arquivo do projeto onde o painel grava as séries (null = só no banco)
  bibliotecaNovaPath = null,
}) {
  const db = openDatabase(dbPath)
  configureProxy(trustProxyHops)

  const findUserByEmail = db.prepare(
    'SELECT id, name, email, password_hash, created_at, tutorial_seen_at, email_confirmed_at, google_sub FROM users WHERE email = ?',
  )
  const insertUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, created_at, adult_declared_at) VALUES (?, ?, ?, ?, ?)',
  )
  const insertSession = db.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  )
  const findSessionUser = db.prepare(`
    SELECT u.id, u.name, u.email, u.created_at, u.tutorial_seen_at, s.expires_at AS session_expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?
  `)
  const renewSession = db.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?')
  const deleteExpiredSessions = db.prepare('DELETE FROM sessions WHERE expires_at <= ?')
  const deleteUserSessions = db.prepare('DELETE FROM sessions WHERE user_id = ?')

  const insertReset = db.prepare(
    'INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
  )
  const findReset = db.prepare(
    'SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?',
  )
  const consumeReset = db.prepare(
    'DELETE FROM password_resets WHERE token_hash = ? AND expires_at > ?',
  )
  const deleteUserResets = db.prepare('DELETE FROM password_resets WHERE user_id = ?')
  const deleteExpiredResets = db.prepare('DELETE FROM password_resets WHERE expires_at <= ?')
  const updatePassword = db.prepare('UPDATE users SET password_hash = ?, password_set = 1 WHERE id = ?')
  const findUserByGoogle = db.prepare('SELECT id, name, email, password_hash, created_at, tutorial_seen_at FROM users WHERE google_sub = ?')
  const linkGoogle = db.prepare('UPDATE users SET google_sub = ? WHERE id = ?')
  const insertGoogleUser = db.prepare(
    'INSERT INTO users (name, email, password_hash, created_at, google_sub, password_set, adult_declared_at, email_confirmed_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
  )
  // Confirmação de email e a "dona do email" do Google (DEC-L33)
  const insertConfirmation = db.prepare('INSERT INTO email_confirmations (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
  const findConfirmation = db.prepare('SELECT user_id FROM email_confirmations WHERE token_hash = ? AND expires_at > ?')
  const deleteUserConfirmations = db.prepare('DELETE FROM email_confirmations WHERE user_id = ?')
  const confirmEmail = db.prepare('UPDATE users SET email_confirmed_at = ? WHERE id = ? AND email_confirmed_at IS NULL')
  const takeOverAccount = db.prepare('UPDATE users SET google_sub = ?, password_hash = ?, password_set = 0, email_confirmed_at = ? WHERE id = ?')
  const deleteUserById = db.prepare('DELETE FROM users WHERE id = ?')
  const CONFIRMATION_TTL_MS = 2 * DAY_MS

  function sendConfirmation(user) {
    deleteUserConfirmations.run(user.id)
    const token = generateToken()
    insertConfirmation.run(hashToken(token), user.id, Date.now() + CONFIRMATION_TTL_MS)
    const message = emailConfirmationMessage({ name: user.name, link: `${appUrl}/auth/confirm-email?token=${token}` })
    Promise.resolve().then(() => mailer.send({ to: user.email, ...message }))
      .catch((err) => console.error('Falha ao enviar o email de confirmação:', err))
  }

  // Limites de tentativas
  const registerLimiter = createRateLimiter({ db, name: 'register', max: 10, windowMs: 60 * 60 * 1000 })
  const loginLimiter = createRateLimiter({ db, name: 'login', max: 10, windowMs: 15 * 60 * 1000 }) // por IP + email
  const loginIpLimiter = createRateLimiter({ db, name: 'loginIp', max: 100, windowMs: 15 * 60 * 1000 }) // por IP
  const forgotLimiter = createRateLimiter({ db, name: 'forgot', max: 3, windowMs: 60 * 60 * 1000 }) // por IP + email
  const forgotIpLimiter = createRateLimiter({ db, name: 'forgotIp', max: 10, windowMs: 60 * 60 * 1000 }) // por IP
  const resetLimiter = createRateLimiter({ db, name: 'reset', max: 10, windowMs: 15 * 60 * 1000 }) // links inválidos, por IP
  const googleLimiter = createRateLimiter({ db, name: 'google', max: 30, windowMs: 15 * 60 * 1000 }) // tokens inválidos, por IP

  deleteExpiredSessions.run(Date.now())
  deleteExpiredResets.run(Date.now())

  function cookieHeader(value, maxAgeSeconds) {
    let cookie = `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/`
    if (maxAgeSeconds !== undefined) cookie += `; Max-Age=${maxAgeSeconds}`
    if (secureCookies) cookie += '; Secure'
    return cookie
  }

  const getSessionToken = (req) => parseCookies(req.headers.cookie)[SESSION_COOKIE]

  function getSessionUser(req) {
    const token = getSessionToken(req)
    if (!token) return null
    const agora = Date.now()
    const row = findSessionUser.get(hashToken(token), agora)
    if (!row) return null
    // Renova com o uso (no máximo 1x por dia, para não gravar a cada pedido)
    if (row.session_expires_at - agora < SESSION_MS - DAY_MS) renewSession.run(agora + SESSION_MS, hashToken(token))
    const { session_expires_at: _vence, ...user } = row
    return user
  }

  function requireUser(req) {
    const user = getSessionUser(req)
    if (!user) throw new HttpError(401, 'Não autenticado.')
    return user
  }

  async function register(req, res) {
    const ip = clientIp(req)
    const key = `register:${ip}`
    const wait = registerLimiter.retryAfterMs(key)
    if (wait) throw tooManyRequests(wait)

    const body = await readJson(req)
    registerLimiter.fail(key) // todo cadastro conta como tentativa

    const error = validateRegistration(body)
    if (error) throw new HttpError(400, error)

    const name = body.name.trim()
    const email = body.email.trim().toLowerCase()
    const emailTaken = new HttpError(409, 'Já existe uma conta com este email.')

    if (findUserByEmail.get(email)) throw emailTaken

    const passwordHash = await hashPassword(body.password)
    const createdAt = new Date().toISOString()

    let id
    try {
      id = insertUser.run(name, email, passwordHash, createdAt, createdAt).lastInsertRowid
    } catch (err) {
      // duas requisições ao mesmo tempo com o mesmo email
      if (String(err.message).includes('UNIQUE')) throw emailTaken
      throw err
    }

    // Confirmação ligada: manda o link; o login espera a confirmação
    if (requireEmailConfirmation) sendConfirmation({ id: Number(id), name, email })
    sendJson(res, 201, {
      user: publicUser({ id: Number(id), name, email, created_at: createdAt }),
      confirmarEmail: requireEmailConfirmation,
    })
  }

  // POST /api/auth/confirm-email { token } -> confirma o email da conta (link do email)
  async function confirmEmailRoute(req, res) {
    const body = await readJson(req)
    const row = typeof body.token === 'string' ? findConfirmation.get(hashToken(body.token), Date.now()) : null
    if (!row) throw new HttpError(400, 'Esse link de confirmação não vale mais. Entre com email e senha para receber outro.', {}, 'invalid_confirmation_link')
    confirmEmail.run(new Date().toISOString(), row.user_id)
    deleteUserConfirmations.run(row.user_id)
    sendJson(res, 200, { ok: true })
  }

  async function login(req, res) {
    const ip = clientIp(req)
    const body = await readJson(req)

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    if (!email || !password || email.length > 254 || password.length > 128) {
      throw new HttpError(400, 'Informe email e senha.')
    }

    const emailKey = `${ip}:${email}`
    const wait = Math.max(loginLimiter.retryAfterMs(emailKey), loginIpLimiter.retryAfterMs(ip))
    if (wait) throw tooManyRequests(wait)

    const row = findUserByEmail.get(email)
    let valid = false
    if (row) {
      valid = await verifyPassword(password, row.password_hash)
    } else {
      await spendVerificationTime(password)
    }

    if (!valid) {
      loginLimiter.fail(emailKey)
      loginIpLimiter.fail(ip)
      // Mesma mensagem para "email não existe" e "senha errada"
      throw new HttpError(401, 'Email ou senha incorretos.')
    }

    loginLimiter.reset(emailKey)
    // Confirmação ligada e email ainda não confirmado: manda outro link e não entra
    if (requireEmailConfirmation && !row.email_confirmed_at) {
      sendConfirmation(row)
      throw new HttpError(403, 'Confirme o seu email: mandamos um link para a sua caixa de entrada.', {}, 'EMAIL_NAO_CONFIRMADO')
    }
    abrirSessao(res, row)
  }

  // Abre a sessão (cookie) e responde com o usuário
  function abrirSessao(res, row) {
    deleteExpiredSessions.run(Date.now())
    const token = generateToken()
    insertSession.run(hashToken(token), row.id, Date.now() + SESSION_MS)
    sendJson(res, 200, { user: { ...publicUser(row), isAdmin: admin.isAdmin(row) } }, { 'Set-Cookie': cookieHeader(token, SESSION_MS / 1000) })
  }

  // GET /api/auth/config -> o que o front precisa para os botões de login (Google)
  function authConfig(req, res) {
    sendJson(res, 200, { googleClientId: verifyGoogle ? googleClientId : null })
  }

  // POST /api/auth/google { credential, adult?, escolha? } -> entra com a conta Google. Conta nova é
  // criada na hora; conta com o mesmo email já confirmado é ligada ao Google; não confirmado, a
  // pessoa escolhe 'assumir' ou 'zerar' (DEC-L33 itens 3 e 6).
  async function loginGoogle(req, res) {
    if (!verifyGoogle) throw new HttpError(404, 'Entrar com o Google não está disponível.')
    const ip = clientIp(req)
    const wait = googleLimiter.retryAfterMs(ip)
    if (wait) throw tooManyRequests(wait)
    const body = await readJson(req)
    let google = null
    try {
      google = await verifyGoogle(body.credential)
    } catch (err) {
      console.error('Falha ao conferir o login do Google:', err)
      throw new HttpError(502, 'Não foi possível falar com o Google. Tente novamente.')
    }
    if (!google) {
      googleLimiter.fail(ip)
      throw new HttpError(401, 'Não foi possível entrar com o Google. Tente novamente.')
    }
    let row = findUserByGoogle.get(google.sub)
    if (!row) {
      row = findUserByEmail.get(google.email)
      // Conta com o mesmo email: só liga sozinho se o email dela já foi confirmado (DEC-L33 item 3).
      // Não confirmado: quem é dono do email (o Google confirmou) escolhe assumir a conta ou começar do zero
      if (row && !row.email_confirmed_at) {
        if (body.escolha === 'assumir') {
          takeOverAccount.run(google.sub, await hashPassword(generateToken()), new Date().toISOString(), row.id)
          deleteUserSessions.run(row.id)
        } else if (body.escolha === 'zerar') {
          deleteUserById.run(row.id)
          row = null
        } else {
          throw new HttpError(409, 'Já existe uma conta com esse email, ainda não confirmada. Você pode assumir essa conta (a senha dela deixa de valer) ou começar do zero (ela é apagada).', {}, 'CONTA_NAO_CONFIRMADA')
        }
      } else if (row) linkGoogle.run(google.sub, row.id)
      if (!row) {
        // Conta nova: precisa da declaração de 18 anos ou mais (na tela de cadastro)
        if (body.adult !== true) {
          throw new HttpError(409, 'Para criar uma conta nova, marque "Declaro ter 18 anos ou mais" na tela de cadastro.', {}, 'MAIORIDADE')
        }
        // Conta nova: sem senha no app (pode criar uma depois, no Perfil)
        const name = google.name.length >= 2 ? google.name.slice(0, 100) : google.email.split('@')[0]
        const createdAt = new Date().toISOString()
        const semSenha = await hashPassword(generateToken())
        const id = Number(insertGoogleUser.run(name, google.email, semSenha, createdAt, google.sub, createdAt, createdAt).lastInsertRowid)
        row = { id, name, email: google.email, created_at: createdAt }
      }
    }
    abrirSessao(res, row)
  }

  // POST /api/account/google { credential } -> "Conectar Google" no Perfil (DEC-L33 item 4): só por
  // dentro da conta, logado. A conta Google não pode já ser de outra pessoa
  async function connectGoogle(req, res) {
    const user = requireUser(req)
    if (!verifyGoogle) throw new HttpError(404, 'Entrar com o Google não está disponível.')
    const body = await readJson(req)
    let google = null
    try {
      google = await verifyGoogle(body.credential)
    } catch (err) {
      console.error('Falha ao conferir o login do Google:', err)
      throw new HttpError(502, 'Não foi possível falar com o Google. Tente novamente.')
    }
    if (!google) throw new HttpError(401, 'Não foi possível conectar o Google. Tente novamente.')
    const dona = findUserByGoogle.get(google.sub)
    if (dona && dona.id !== user.id) throw new HttpError(409, 'Essa conta Google já está ligada a outra conta do NeWave.')
    linkGoogle.run(google.sub, user.id)
    sendJson(res, 200, { ok: true })
  }

  function logout(req, res) {
    const token = getSessionToken(req)
    if (token) deleteSession.run(hashToken(token))
    res.writeHead(204, { 'Set-Cookie': cookieHeader('', 0), 'Cache-Control': 'no-store' })
    res.end()
  }

  // (ao abrir o app: o cookie também ganha mais 30 dias, junto com a sessão)
  function me(req, res) {
    const user = requireUser(req)
    sendJson(res, 200, { user: { ...publicUser(user), isAdmin: admin.isAdmin(user) } }, { 'Set-Cookie': cookieHeader(getSessionToken(req), SESSION_MS / 1000) })
  }

  // POST /api/account/tutorial -> o tutorial foi visto (ou pulado): não abre mais sozinho
  const markTutorialSeen = db.prepare('UPDATE users SET tutorial_seen_at = ? WHERE id = ?')
  function tutorialSeen(req, res) {
    const user = requireUser(req)
    markTutorialSeen.run(new Date().toISOString(), user.id)
    sendJson(res, 200, { ok: true })
  }

  async function forgotPassword(req, res) {
    const ip = clientIp(req)
    const body = await readJson(req)

    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    if (!email || email.length > 254) throw new HttpError(400, 'Informe seu email.')

    // O limite vale para qualquer email, exista conta ou não. Assim ele não
    // revela nada, e ninguém consegue usar o app para lotar a caixa de alguém.
    const emailKey = `${ip}:${email}`
    const wait = Math.max(forgotLimiter.retryAfterMs(emailKey), forgotIpLimiter.retryAfterMs(ip))
    if (wait) throw tooManyRequests(wait)
    forgotLimiter.fail(emailKey)
    forgotIpLimiter.fail(ip)

    const user = findUserByEmail.get(email)
    if (user) {
      deleteExpiredResets.run(Date.now())
      deleteUserResets.run(user.id) // um pedido novo invalida o anterior

      const token = generateToken()
      insertReset.run(hashToken(token), user.id, Date.now() + RESET_TTL_MS)

      const link = `${appUrl}/auth/reset-password?token=${token}`
      const message = passwordResetMessage({ name: user.name, link })

      // Sem await de propósito: a resposta demora igual com ou sem conta.
      Promise.resolve()
        .then(() => mailer.send({ to: user.email, ...message }))
        .catch((err) => console.error('Falha ao enviar o email de redefinição:', err))
    }

    // Mesma resposta nos dois casos, para não revelar quem tem conta.
    sendJson(res, 200, { message: FORGOT_PASSWORD_REPLY })
  }

  async function resetPassword(req, res) {
    const ip = clientIp(req)
    const wait = resetLimiter.retryAfterMs(ip)
    if (wait) throw tooManyRequests(wait)

    const body = await readJson(req)
    const token = typeof body.token === 'string' ? body.token : ''
    const invalidLink = new HttpError(
      400,
      'Este link é inválido ou expirou. Peça um novo.',
      {},
      'invalid_reset_link',
    )

    const tokenHash = hashToken(token)
    const reset = token && token.length <= 200 ? findReset.get(tokenHash, Date.now()) : null
    if (!reset) {
      resetLimiter.fail(ip)
      throw invalidLink
    }

    // Senha fraca não gasta o link: a pessoa pode corrigir e tentar de novo.
    if (!isValidPassword(body.password)) {
      throw new HttpError(400, 'A senha deve ter de 8 a 128 caracteres.')
    }

    const passwordHash = await hashPassword(body.password)

    // Tudo ou nada: gasta o link, troca a senha e derruba as sessões abertas.
    // O link só é gasto se ainda estiver válido, então dois pedidos ao mesmo
    // tempo com o mesmo link não funcionam os dois.
    let changed = false
    db.exec('BEGIN')
    try {
      if (consumeReset.run(tokenHash, Date.now()).changes === 1) {
        updatePassword.run(passwordHash, reset.user_id)
        deleteUserResets.run(reset.user_id)
        deleteUserSessions.run(reset.user_id)
        changed = true
      }
      db.exec('COMMIT')
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }

    if (!changed) {
      resetLimiter.fail(ip)
      throw invalidLink
    }

    sendJson(res, 200, { message: 'Senha alterada com sucesso.' })
  }

  const rules = loadRules()
  // Ao concluir um treino, o feedback pode refazer os próximos (3 seguidos fora do esperado)
  const swimming = createSwimmingRoutes({
    db, requireUser, onTrainingCompleted: (userId) => athlete.reformulateIfNeeded(userId),
    // Tempo novo (teste de 400 m): os treinos não feitos ganham os tempos, sem mudar as séries
    onTimesChanged: (userId) => athlete.refreshTrainingTimes(userId),
    plannedTest: (userId) => athlete.plannedTest(userId),
    // Faltas (ao abrir o app, ao marcar falta e ao concluir): muitas seguidas deixam os próximos treinos mais leves
    onAbsencesChanged: (userId, today) => athlete.checkAbsences(userId, today),
    askAboutLastDays: rules.faltas?.perguntarDosUltimosDias ?? 21,
  })
  const athlete = createAthleteRoutes({ db, requireUser, library: loadLibrary(), rules })
  // Perfil: números de verdade, dados pessoais, senha, suporte e excluir a conta
  const account = createAccountRoutes({
    db, requireUser, mailer, supportEmail,
    sessionTokenHash: (req) => {
      const token = getSessionToken(req)
      return token ? hashToken(token) : null
    },
    logoutCookie: () => cookieHeader('', 0),
  })

  // Rotas da API. Trechos como ":id" viram parâmetros (ex.: /api/tests/7).
  const admin = createAdminRoutes({ db, requireUser, adminEmails, bibliotecaNovaPath })
  const avaliacoes = createEvaluationRoutes({ db, requireUser })
  const routes = [
    ['GET', '/api/admin/resumo', admin.resumo],
    ['GET', '/api/admin/atletas', admin.atletas],
    ['GET', '/api/admin/suporte', admin.suporte],
    ['DELETE', '/api/admin/atletas/:id', admin.excluirAtleta],
    ['GET', '/api/admin/series', admin.listarSeries],
    ['POST', '/api/admin/series/conferir', admin.conferirSerie],
    ['POST', '/api/admin/series', admin.criarSerie],
    ['PUT', '/api/admin/series/:id', admin.editarSerie],
    ['POST', '/api/admin/series/:id/variacoes', admin.juntarVariacoes],
    ['PATCH', '/api/admin/series/:id', admin.ativarSerie],
    ['DELETE', '/api/admin/series/:id', admin.apagarSerie],
    ['POST', '/api/auth/register', register],
    ['POST', '/api/auth/login', login],
    ['POST', '/api/auth/logout', logout],
    ['GET', '/api/auth/me', me],
    ['POST', '/api/auth/confirm-email', confirmEmailRoute],
    ['POST', '/api/account/tutorial', tutorialSeen],
    ['POST', '/api/auth/forgot-password', forgotPassword],
    ['POST', '/api/auth/reset-password', resetPassword],
    ['GET', '/api/auth/config', authConfig],
    ['POST', '/api/auth/google', loginGoogle],
    ['GET', '/api/account', account.getAccount],
    ['PATCH', '/api/account', account.updateAccount],
    ['DELETE', '/api/account', account.deleteAccount],
    ['POST', '/api/account/password', account.changePassword],
    ['POST', '/api/account/google', connectGoogle],
    ['POST', '/api/support', account.sendSupport],
    ['GET', '/api/tests', swimming.getTests],
    ['POST', '/api/tests', swimming.createTest],
    ['DELETE', '/api/tests/:id', swimming.removeTest],
    ['GET', '/api/trainings', swimming.getTrainings],
    ['GET', '/api/trainings/upcoming', swimming.getUpcomingTrainings],
    ['GET', '/api/trainings/periodization', swimming.getPeriodization],
    ['GET', '/api/trainings/pending', swimming.getPendingTrainings],
    ['GET', '/api/trainings/summary', swimming.getTrainingSummary],
    ['GET', '/api/feedback/rules', athlete.getFeedbackRules],
    ['POST', '/api/trainings/:id/missed', swimming.missTraining],
    ['POST', '/api/trainings/generate', athlete.generate],
    ['POST', '/api/trainings', swimming.createTraining],
    ['POST', '/api/trainings/:id/complete', swimming.completeTraining],
    ['GET', '/api/athlete-profile', athlete.getProfile],
    ['PUT', '/api/athlete-profile', athlete.saveProfile],
    ['POST', '/api/athlete-profile/parq', athlete.answerParq],
    ['GET', '/api/competitions', athlete.getCompetitions],
    ['POST', '/api/competitions', athlete.createCompetition],
    ['PATCH', '/api/competitions/:id', athlete.updateCompetitionPriority],
    ['PATCH', '/api/competitions/:id/goal', athlete.updateCompetitionGoal],
    ['DELETE', '/api/competitions/:id', athlete.removeCompetition],
    ['POST', '/api/trainings/:id/planned-test', athlete.answerPlannedTest],
    ['POST', '/api/trainings/:id/reschedule-test', athlete.rescheduleTest],
    ['GET', '/api/preparations/history', athlete.getPreparationHistory],
    ['GET', '/api/preparations/current', athlete.getCurrentPreparation],
    ['POST', '/api/block-reviews/:id/seen', athlete.markBlockReviewSeen],
    ['GET', '/api/block-reviews', avaliacoes.listReviews],
    ['GET', '/api/block-reviews/:id/evaluation', avaliacoes.getEvaluation],
    ['POST', '/api/block-reviews/:id/evaluation', avaliacoes.saveEvaluation],
    ['GET', '/api/race-evaluations', avaliacoes.listRaceEvaluations],
    ['POST', '/api/race-evaluations/:id', avaliacoes.answerRaceEvaluation],
    ['GET', '/api/plan-changes', athlete.getPlanChanges],
    ['PATCH', '/api/preparations/current', athlete.changeModel],
    ['POST', '/api/preparations/current/simulation', athlete.requestSimulation],
    ['GET', '/api/health', athlete.getHealth],
    ['POST', '/api/preparations/current/pos-prova', athlete.choosePostRaceRest],
    ['GET', '/api/plan-review', athlete.getPlanReview],
    ['POST', '/api/plan-review/:id', athlete.answerPlanReview],
    ['GET', '/api/athlete-profile/priorities', athlete.getPriorities],
    ['PUT', '/api/athlete-profile/priorities', athlete.savePriorities],
    ['PATCH', '/api/preparations/current/styles', athlete.saveStyles],
    ['POST', '/api/trainings/:id/ajuste', athlete.requestAdjustment],
    ['GET', '/api/continuo-evolution', athlete.getContinuoEvolution],
    ['POST', '/api/continuo-evolution', athlete.answerContinuoEvolution],
    ['GET', '/api/test-400-suggestion', athlete.getTest400Suggestion],
    ['POST', '/api/test-400-suggestion', athlete.answerTest400Suggestion],
    ['GET', '/api/level-suggestion', athlete.getLevelSuggestion],
    ['POST', '/api/level-suggestion', athlete.answerLevelSuggestion],
    ['POST', '/api/health', athlete.reportHealth],
    ['POST', '/api/health/:id/insist', athlete.insistHealth],
    ['POST', '/api/health/:id/resolve', athlete.resolveHealthReport],
    ['POST', '/api/preparations', athlete.createPreparation],
  ].map(([method, path, handler]) => {
    const names = []
    const pattern = path.replace(/:(\w+)/g, (_, name) => {
      names.push(name)
      return '([^/]+)'
    })
    return { method, regex: new RegExp(`^${pattern}$`), names, handler }
  })

  function findRoute(method, pathname) {
    for (const route of routes) {
      if (route.method !== method) continue
      const match = route.regex.exec(pathname)
      if (!match) continue
      const params = Object.fromEntries(route.names.map((name, i) => [name, match[i + 1]]))
      return { handler: route.handler, params }
    }
    return null
  }

  const server = createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url, 'http://localhost')
      const route = findRoute(req.method, pathname)
      if (!route) throw new HttpError(404, 'Rota não encontrada.')
      await route.handler(req, res, route.params)
    } catch (err) {
      if (res.headersSent) {
        res.destroy()
        return
      }
      if (err instanceof HttpError) {
        sendJson(res, err.status, { error: err.message, code: err.code }, err.headers)
        return
      }
      console.error('Erro inesperado:', err)
      sendJson(res, 500, { error: 'Erro interno do servidor.' })
    }
  })

  // Cria a conta do administrador, se configurada e ainda não existir (a senha só vem da configuração
  // local do servidor, nunca do repositório)
  const emailDoAdmin = (adminEmails.find((e) => e && e.trim()) ?? '').trim().toLowerCase()
  const adminPronto = (async () => {
    if (!adminPassword || !emailDoAdmin || findUserByEmail.get(emailDoAdmin)) return false
    if (!isValidPassword(adminPassword)) {
      console.warn('ADMIN_PASSWORD precisa ter de 8 a 128 caracteres: a conta do administrador não foi criada.')
      return false
    }
    const agora = new Date().toISOString()
    const id = insertUser.run(adminName, emailDoAdmin, await hashPassword(adminPassword), agora, agora).lastInsertRowid
    db.prepare('UPDATE users SET email_confirmed_at = ?, tutorial_seen_at = ? WHERE id = ?').run(agora, agora, id)
    console.log(`Conta do administrador criada: ${emailDoAdmin}`)
    return true
  })().catch((err) => {
    console.error('Não deu para criar a conta do administrador:', err.message)
    return false
  })

  return {
    server,
    adminPronto,
    async close() {
      registerLimiter.close()
      googleLimiter.close()
      account.close()
      loginLimiter.close()
      loginIpLimiter.close()
      forgotLimiter.close()
      forgotIpLimiter.close()
      resetLimiter.close()
      await new Promise((resolve) => {
        server.close(resolve)
        server.closeAllConnections()
      })
      db.close()
    },
  }
}
