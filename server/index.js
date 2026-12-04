// Ponto de entrada do backend: `npm run server`
import { fileURLToPath } from 'node:url'

const [major, minor] = process.versions.node.split('.').map(Number)
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(
    `O backend precisa do Node 22.13 ou mais novo (você está com ${process.versions.node}).`,
  )
  process.exit(1)
}

// Configuração local (usuário, 2026-12-04): o arquivo .env.local na pasta do projeto, se existir
// (ex.: ADMIN_EMAILS e ADMIN_PASSWORD). Fica só no seu computador: o .gitignore não deixa ele ir pro GitHub.
// O que já vier do terminal vale mais que o arquivo
const { existsSync } = await import('node:fs')
const envLocal = fileURLToPath(new URL('../.env.local', import.meta.url))
if (existsSync(envLocal)) {
  process.loadEnvFile(envLocal)
  console.log('Configuração lida de .env.local')
}

const { createApp } = await import('./app.js')
const { createConsoleMailer, createResendMailer } = await import('./mailer.js')
const { loadLibrary } = await import('./series/index.js')
const { loadRules } = await import('./series/regras.js')

// Confere a biblioteca de séries e as regras (server/series/) antes de subir:
// se alguém digitou algo errado, o terminal mostra qual série e qual campo.
try {
  const library = loadLibrary()
  const counts = Object.entries(library)
    .filter(([, series]) => series.length > 0)
    .map(([part, series]) => `${series.length} de ${part}`)
  console.log(`Biblioteca de séries: ${counts.join(', ') || 'vazia'}.`)
  loadRules() // confere server/series/regras.json
} catch (err) {
  console.error(err.message)
  process.exit(1)
}

const port = Number(process.env.PORT ?? 3001)
const host = process.env.HOST ?? '127.0.0.1' // só aceita conexões da sua própria máquina
const dbPath =
  process.env.DATABASE_PATH ?? fileURLToPath(new URL('./data/newave.db', import.meta.url))

const isProduction = process.env.NODE_ENV === 'production'

if (isProduction && !process.env.RESEND_API_KEY) {
  console.warn('Atenção: sem RESEND_API_KEY e EMAIL_FROM, "Esqueci a senha" e a confirmação de email não enviam mensagens.')
}

const app = createApp({
  dbPath,
  secureCookies: isProduction,
  // Endereço do front-end, usado no link enviado por email
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  // Em desenvolvimento, o "email" aparece no terminal do servidor
  // Resend (DEC-L34): ligado com RESEND_API_KEY e EMAIL_FROM; sem eles, os emails aparecem no terminal
  mailer: process.env.RESEND_API_KEY && process.env.EMAIL_FROM
    ? createResendMailer({ apiKey: process.env.RESEND_API_KEY, from: process.env.EMAIL_FROM })
    : createConsoleMailer({ showContent: !isProduction }),
  // Confirmação de email no cadastro (DEC-L33): desligada até a publicação (EMAIL_CONFIRMATION=1 liga)
  requireEmailConfirmation: process.env.EMAIL_CONFIRMATION === '1',
  // Para onde vão as mensagens do "Entre em contato" (sem ele, ficam guardadas no banco)
  supportEmail: process.env.SUPPORT_EMAIL ?? null,
  // "Entrar com o Google": o client ID criado no Google Cloud (sem ele, o botão não aparece)
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? null,
  // Atrás do proxy da hospedagem (HTTPS): quantos proxies na frente (ex.: TRUST_PROXY=1), para o limite
  // de tentativas pegar o IP real de quem errou (DEC-L35)
  trustProxyHops: Number(process.env.TRUST_PROXY ?? 0),
  // Administradores (DEC-L45): emails separados por vírgula
  adminEmails: (process.env.ADMIN_EMAILS ?? '').split(','),
  adminPassword: process.env.ADMIN_PASSWORD ?? null,
  adminName: process.env.ADMIN_NAME ?? 'Administrador',
  // Biblioteca nova de séries (usuário, 2026-12-01): o painel grava também neste arquivo do projeto, para
  // o treinador subir para o GitHub; com o banco vazio, as séries são carregadas dele
  bibliotecaNovaPath: process.env.BIBLIOTECA_NOVA ?? fileURLToPath(new URL('./series/biblioteca-nova.json', import.meta.url)),
})

app.server.listen(port, host, () => {
  console.log(`API do NeWave rodando em http://${host}:${port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => {
    await app.close()
    process.exit(0)
  })
}
