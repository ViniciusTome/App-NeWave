// Coloca dados de exemplo (testes, anamnese, competições e treinos do gerador) na conta de um usuário,
// para ver o Dashboard preenchido durante o desenvolvimento.
//
// Uso:  npm run seed -- seu@email.com
import { fileURLToPath } from 'node:url'
import { openDatabase } from './db.js'
import { createAthleteRoutes } from './athlete.js'
import { loadLibrary } from './series/index.js'
import { loadRules } from './series/regras.js'

// Ferramenta de desenvolvimento (DEC-L46): não roda na produção
if (process.env.NODE_ENV === 'production') {
  console.error('O seed é só para desenvolvimento: ele não roda com NODE_ENV=production.')
  process.exit(1)
}

const email = process.argv[2]?.trim().toLowerCase()
if (!email) {
  console.error('Informe o email da conta. Exemplo: npm run seed -- seu@email.com')
  process.exit(1)
}

const dbPath =
  process.env.DATABASE_PATH ?? fileURLToPath(new URL('./data/newave.db', import.meta.url))
const db = openDatabase(dbPath)

const user = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email)
if (!user) {
  console.error(`Nenhuma conta com o email ${email}. Crie a conta no app primeiro.`)
  db.close()
  process.exit(1)
}

const daysAgo = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)
const daysAhead = (days) => daysAgo(-days)
const now = new Date().toISOString()

// Tempos em centésimos de segundo, melhorando aos poucos (com uma piora no meio)
const tests = [
  [400, [33910, 33580, 33620, 33120, 32890, 32640], [84, 70, 56, 42, 28, 7]],
  [100, [7690, 7610, 7540, 7555, 7420], [80, 60, 45, 30, 10]],
  [50, [3420, 3380, 3310], [75, 40, 12]],
]

// Treinos: montados pelo próprio gerador (DEC-L31 item 4), a partir de 3 semanas atrás.
// Os que já passaram ficam feitos, com nota (alguns sem); o último que passou fica sem resposta
// (falta provisória). Nota de cada treino feito, na ordem (null = sem nota).
const notas = [5, 6, null, 7, 8, 6, 5, null, 7, 6]
const motivo = { 8: 'respiracao' }

// Anamnese e calendário de exemplo: uma prova alvo (A) e uma de teste (C) no meio da preparação
const competitions = [
  [60, 'Troféu Estadual', 'piscina_50', '200 m livre', 'A'],
  [20, 'Torneio de Inverno', 'piscina_25', '100 m livre', 'C'],
]

const insertTest = db.prepare(
  'INSERT INTO tests (user_id, distance, time_hundredths, date, created_at) VALUES (?, ?, ?, ?, ?)',
)
const completeTraining = db.prepare(`
  UPDATE trainings SET completed_at = ?, difficulty = ?, difficulty_reason = ? WHERE id = ?
`)

const upsertProfile = db.prepare(`
  INSERT OR REPLACE INTO athlete_profiles (
    user_id, swimming_since, recent_break, continuous_distance, strokes, training_days,
    session_minutes, pool_length, equipment, injuries, reported_400_hundredths, best_stroke, created_at, updated_at
  ) VALUES (?, '2a_5a', 'nao', '1000_2000', '["crawl","costas"]', '[1,3,5]', 60, 25,
    '["pe_de_pato","palmar","pull_buoy"]', '', NULL, 'costas', ?, ?)
`)
const insertCompetition = db.prepare(`
  INSERT INTO competitions (user_id, name, date, modality, event, priority, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
`)
const insertPreparation = db.prepare(`
  INSERT INTO preparations (user_id, goal, competition_id, created_at) VALUES (?, 'competir', ?, ?)
`)

db.exec('BEGIN')
try {
  upsertProfile.run(user.id, now, now)
  for (const [days, name, modality, event, priority] of competitions) {
    const id = insertCompetition.run(user.id, name, daysAhead(days), modality, event, priority, now).lastInsertRowid
    // (só uma preparação ativa: a nova substitui a anterior, DEC-L41)
    if (priority === 'A') {
      db.prepare("UPDATE preparations SET status = 'substituida' WHERE user_id = ? AND status = 'ativa'").run(user.id)
      insertPreparation.run(user.id, id, now)
    }
  }
  for (const [distance, times, days] of tests) {
    times.forEach((time, i) => insertTest.run(user.id, distance, time, daysAgo(days[i]), now))
  }
  db.exec('COMMIT')
} catch (err) {
  db.exec('ROLLBACK')
  throw err
}

// O gerador (o mesmo do botão "Gerar treinos"), começando 3 semanas atrás
const athlete = createAthleteRoutes({ db, requireUser: () => user, library: loadLibrary(), rules: loadRules() })
athlete.generateFor(user.id, daysAgo(21))
const passados = db.prepare('SELECT id FROM trainings WHERE user_id = ? AND date < ? ORDER BY date, id').all(user.id, daysAgo(0))
const feitos = passados.slice(0, -1)
feitos.forEach(({ id }, i) => {
  const nota = notas[i % notas.length]
  completeTraining.run(now, nota, motivo[nota] ?? null, id)
})
const agendados = db.prepare('SELECT COUNT(*) AS n FROM trainings WHERE user_id = ? AND date >= ?').get(user.id, daysAgo(0)).n
db.close()

const testCount = tests.reduce((sum, [, times]) => sum + times.length, 0)
console.log(
  `Pronto! ${testCount} testes, ${feitos.length} treinos realizados, 1 sem resposta, ${agendados} agendados, ` +
    `anamnese e ${competitions.length} competições adicionados para ${user.name}.`,
)
