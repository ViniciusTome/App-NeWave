import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from './db.js'

const comBanco = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'newave-db-'))
  try {
    return fn(join(dir, 'test.db'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}
const colunas = (db, tabela) => db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name)

test('carga e regeneração: tabelas e colunas novas (DEC-L41 item 1, DEC-L30, DEC-L31, DEC-L42)', () => comBanco((arquivo) => {
  const db = openDatabase(arquivo)
  assert.ok(colunas(db, 'trainings').includes('preparation_id'))
  assert.ok(colunas(db, 'athlete_profiles').includes('readaptation_trigger_date'))
  for (const tabela of ['temporary_adaptations', 'plan_originals', 'plan_changes']) assert.ok(colunas(db, tabela).length > 0, tabela)
  // Abrir de novo não quebra (migração idempotente)
  db.close()
  openDatabase(arquivo).close()
}))

test('banco antigo sem a situação da preparação: a última fica ativa e as outras substituídas (DEC-L41)', () => comBanco((arquivo) => {
  openDatabase(arquivo).close()
  const velho = new DatabaseSync(arquivo)
  velho.exec("INSERT INTO users (name, email, password_hash, created_at) VALUES ('C', 'c@example.com', 'x', '2026-01-01T00:00:00Z')")
  const user = velho.prepare('SELECT id FROM users').get().id
  velho.exec('DROP INDEX IF EXISTS idx_preparations_uma_ativa')
  velho.exec('ALTER TABLE preparations DROP COLUMN status')
  for (const goal of ['saude', 'condicionamento']) velho.prepare("INSERT INTO preparations (user_id, goal, created_at) VALUES (?, ?, '2026-01-05T00:00:00Z')").run(user, goal)
  velho.close()
  const db = openDatabase(arquivo)
  assert.deepEqual(db.prepare('SELECT status FROM preparations ORDER BY id').all().map((r) => r.status), ['substituida', 'ativa'])
  db.close()
}))

test('banco antigo: os treinos ficam ligados à preparação que valia quando foram criados', () => comBanco((arquivo) => {
  // Cria o banco atual e tira a coluna, simulando um banco de antes da ligação
  openDatabase(arquivo).close()
  const velho = new DatabaseSync(arquivo)
  velho.exec("INSERT INTO users (name, email, password_hash, created_at) VALUES ('A', 'a@example.com', 'x', '2026-01-01T00:00:00Z')")
  const user = velho.prepare('SELECT id FROM users').get().id
  velho.prepare("INSERT INTO preparations (user_id, goal, created_at, status) VALUES (?, 'saude', '2026-01-05T00:00:00Z', 'substituida')").run(user)
  velho.prepare("INSERT INTO preparations (user_id, goal, created_at) VALUES (?, 'condicionamento', '2026-02-01T00:00:00Z')").run(user)
  const [p1, p2] = velho.prepare('SELECT id FROM preparations ORDER BY id').all().map((r) => r.id)
  const treino = (data, criado) => velho.prepare('INSERT INTO trainings (user_id, date, created_at) VALUES (?, ?, ?)').run(user, data, criado)
  treino('2026-01-03', '2026-01-03T00:00:00Z') // antes de qualquer preparação
  treino('2026-01-10', '2026-01-05T00:00:00Z')
  treino('2026-02-10', '2026-02-01T00:00:00Z')
  velho.exec('DROP INDEX IF EXISTS idx_trainings_preparation')
  velho.exec('ALTER TABLE trainings DROP COLUMN preparation_id')
  velho.close()

  const db = openDatabase(arquivo)
  const ligados = db.prepare('SELECT date, preparation_id FROM trainings ORDER BY date').all().map((r) => [r.date, r.preparation_id])
  assert.deepEqual(ligados, [['2026-01-03', null], ['2026-01-10', p1], ['2026-02-10', p2]])
  db.close()
}))

test('excluir a conta apaga as adaptações, o planejamento original e o registro de alterações', () => comBanco((arquivo) => {
  const db = openDatabase(arquivo)
  db.exec("INSERT INTO users (name, email, password_hash, created_at) VALUES ('B', 'b@example.com', 'x', '2026-01-01T00:00:00Z')")
  const user = db.prepare('SELECT id FROM users').get().id
  db.prepare("INSERT INTO preparations (user_id, goal, created_at) VALUES (?, 'saude', '2026-01-05T00:00:00Z')").run(user)
  const prep = db.prepare('SELECT id FROM preparations').get().id
  const agora = '2026-01-05T00:00:00Z'
  db.prepare("INSERT INTO temporary_adaptations (user_id, tipo, treinos_restantes, created_at) VALUES (?, 'alivio_faltas', 2, ?)").run(user, agora)
  db.prepare("INSERT INTO plan_originals (preparation_id, user_id, trainings, created_at) VALUES (?, ?, '[]', ?)").run(prep, user, agora)
  db.prepare("INSERT INTO plan_changes (user_id, preparation_id, date, motivo, mudanca, created_at) VALUES (?, ?, '2026-01-06', 'feedback', 'principal -10%', ?)").run(user, prep, agora)
  db.prepare('DELETE FROM users WHERE id = ?').run(user)
  for (const tabela of ['temporary_adaptations', 'plan_originals', 'plan_changes']) {
    assert.equal(db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n, 0, tabela)
  }
  db.close()
}))

test('travas no banco (DEC-L43): um alvo, treino concluído ou falta, nota 1 a 10, opções válidas; dois treinos no dia podem', () => comBanco((arquivo) => {
  const db = openDatabase(arquivo)
  db.exec("INSERT INTO users (name, email, password_hash, created_at) VALUES ('D', 'd@example.com', 'x', '2026-01-01T00:00:00Z')")
  const user = db.prepare('SELECT id FROM users').get().id
  const prova = (priority, modality = 'piscina_25') => db.prepare("INSERT INTO competitions (user_id, name, date, modality, event, priority, created_at) VALUES (?, 'P', '2027-01-01', ?, '', ?, '2026-01-01')").run(user, modality, priority)
  prova('A')
  assert.throws(() => prova('A'), /UNIQUE/)
  assert.throws(() => prova('Z'), /prioridade/)
  assert.throws(() => prova('B', 'lago'), /modalidade/)
  const treino = (date) => db.prepare("INSERT INTO trainings (user_id, date, created_at) VALUES (?, ?, '2026-01-01')").run(user, date).lastInsertRowid
  const t = treino('2026-02-01')
  treino('2026-02-01') // (a dobra: dois no mesmo dia continuam possíveis)
  db.prepare("UPDATE trainings SET completed_at = '2026-02-01' WHERE id = ?").run(t)
  assert.throws(() => db.prepare("UPDATE trainings SET missed_at = '2026-02-02' WHERE id = ?").run(t), /falta/)
  assert.throws(() => db.prepare('UPDATE trainings SET difficulty = 11 WHERE id = ?').run(t), /nota/)
  assert.throws(() => db.prepare("INSERT INTO preparations (user_id, goal, created_at) VALUES (?, 'nadar', '2026-01-01')").run(user), /objetivo/)
  assert.throws(() => db.prepare("INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, stroke) VALUES (?, 100, 7000, '2026-01-01', '2026-01-01', 'cachorrinho')").run(user), /estilo/)
  db.close()
}))
