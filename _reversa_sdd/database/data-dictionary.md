# Banco de dados: dicionário completo

> Data Master (Reversa) · 2026-11-27
> Fonte: **só o código**. O esquema vem de `server/db.js`; o uso, das consultas em `server/app.js`, `account.js`, `athlete.js` e `swimming.js`. O banco `server/data/newave.db` **não foi aberto**, e nenhum dado real foi consultado.
> Escala: 🟢 lido direto do DDL ou da migração · 🟡 deduzido das consultas ou do código · 🔴 depende de dados reais ou de validação humana
> Complementa o `_reversa_sdd/data-dictionary.md` (§12, §14, §15), que continua valendo. Aqui está o banco; lá, os objetos da API.

## Visão geral 🟢

| Item | Valor |
|---|---|
| Motor | SQLite pelo módulo nativo `node:sqlite` (`DatabaseSync`), Node ≥ 22.13 |
| Arquivo | `DATABASE_PATH` ou `server/data/newave.db` (a pasta é criada se não existir) |
| Pragmas | `journal_mode = WAL`, `foreign_keys = ON` (por conexão, ao abrir) |
| Conexão | Uma só, síncrona, aberta em `createApp` |
| Tabelas | 9: `users`, `sessions`, `password_resets`, `tests`, `trainings`, `athlete_profiles`, `competitions`, `preparations`, `support_messages` |
| Views, triggers, procedures | Nenhum no código 🟢 |
| CHECK constraints | Nenhuma 🟢 (ver D-01) |

## Domínios

| Domínio | Tabelas |
|---|---|
| Conta e acesso | `users`, `sessions`, `password_resets`, `support_messages` |
| Atleta | `athlete_profiles`, `tests` |
| Planejamento | `competitions`, `preparations` |
| Treinos | `trainings` |

Legenda: **Origem** = `C` coluna do `CREATE TABLE` · `M` coluna acrescentada por migração (`ALTER TABLE`).

## 1. `users` (conta)

| Coluna | Tipo | Nulo | Padrão | Origem | Observação |
|---|---|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | | C | |
| `name` | TEXT | não | | C | 2–100 (validado no app) |
| `email` | TEXT | não | | C | **UNIQUE**; minúsculas pelo app |
| `password_hash` | TEXT | não | | C | `scrypt$salt$hash` |
| `created_at` | TEXT | não | | C | ISO com hora (UTC) |
| `phone` | TEXT | sim | | M | **Sem uso**; a migração cria a coluna até em banco novo (D-07) |
| `birth_date` | TEXT | sim | | M | `AAAA-MM-DD` |
| `google_sub` | TEXT | sim | | M | Índice único parcial `idx_users_google` (`WHERE google_sub IS NOT NULL`) |
| `tutorial_seen_at` | TEXT | sim | | M | |
| `password_set` | INTEGER | não | `1` | M | 0 = conta criada pelo Google |

## 2. `sessions`

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| `token_hash` | TEXT PK | não | SHA-256 do token |
| `user_id` | INTEGER | não | FK → `users(id)` **ON DELETE CASCADE** |
| `expires_at` | INTEGER | não | Milissegundos desde 1970 |

Índice: `idx_sessions_user (user_id)`.

## 3. `password_resets`

Mesmas colunas e regras de `sessions` (`token_hash` PK, `user_id` FK CASCADE, `expires_at` em ms). Índice: `idx_resets_user (user_id)`.

## 4. `tests` (testes de tempo)

| Coluna | Tipo | Nulo | Origem | Observação |
|---|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | C | |
| `user_id` | INTEGER | não | C | FK → `users(id)` CASCADE |
| `distance` | INTEGER | não | C | 25/50/100/200/400/800/1500 (validado no app) |
| `time_hundredths` | INTEGER | não | C | Centésimos de segundo |
| `date` | TEXT | não | C | `AAAA-MM-DD` |
| `created_at` | TEXT | não | C | ISO com hora |
| `origin` | TEXT | sim | M | `'anamnese'` ou nulo (nulo conta como teste real) |

Índice: `idx_tests_user (user_id, distance, date)`.

## 5. `trainings` (treinos)

| Coluna | Tipo | Nulo | Padrão | Origem | Observação |
|---|---|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | | C | |
| `user_id` | INTEGER | não | | C | FK → `users(id)` CASCADE |
| `date` | TEXT | não | | C | `AAAA-MM-DD`; **não é única** por usuário |
| `title` | TEXT | não | `''` | C | |
| `warm_up`, `speed`, `main_series`, `release`, `notes` | TEXT | não | `''` | C | Campos de texto antigos; nos gerados, preenchidos a partir das partes |
| `created_at` | TEXT | não | | C | |
| `completed_at` | TEXT | sim | | C/M | Nulo = não concluído |
| `parts` | TEXT (JSON) | sim | | C/M | Partes do treino gerado (§5 do dicionário principal) |
| `difficulty` | INTEGER | sim | | M | Nota 1–10 |
| `difficulty_reason` | TEXT | sim | | M | `respiracao` · `forca` |
| `plan` | TEXT (JSON) | sim | | M | Plano interno (§6 do dicionário principal); o atleta não recebe |
| `missed_at` | TEXT | sim | | M | Falta |
| `nonstop_ok` | INTEGER | sim | | M | 1 / 0 / nulo |

Índice: `idx_trainings_user (user_id, date)`.

Estados (pelas colunas, 🟢): agendado (`completed_at` e `missed_at` nulos, data ≥ hoje) · sem resposta (os dois nulos, data < hoje) · concluído (`completed_at`) · falta (`missed_at`). O banco não impede `completed_at` e `missed_at` juntos (F-03).

## 6. `athlete_profiles` (anamnese)

| Coluna | Tipo | Nulo | Padrão | Origem | Observação |
|---|---|---|---|---|---|
| `user_id` | INTEGER PK | não | | C | PK **e** FK → `users(id)` CASCADE (1:1) |
| `swimming_since`, `recent_break`, `continuous_distance` | TEXT | não | | C | Códigos das opções (P4) |
| `strokes`, `training_days`, `equipment` | TEXT (JSON) | não | | C | Listas |
| `session_minutes`, `pool_length` | INTEGER | não | | C | |
| `injuries` | TEXT | não | `''` | C | |
| `reported_400_hundredths` | INTEGER | sim | | C | Tempo informado |
| `best_stroke` | TEXT | sim | | M | |
| `created_at`, `updated_at` | TEXT | não | | C | Gravação por `INSERT … ON CONFLICT(user_id) DO UPDATE` |

## 7. `competitions` (calendário de provas)

| Coluna | Tipo | Nulo | Padrão | Origem | Observação |
|---|---|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | | C | |
| `user_id` | INTEGER | não | | C | FK → `users(id)` CASCADE |
| `name`, `date`, `modality` | TEXT | não | | C | |
| `event` | TEXT | não | `''` | C | |
| `priority` | TEXT | não | | C | `A` (alvo) · `B` (importante) · `C` (participação); só pelo app |
| `created_at` | TEXT | não | | C | |
| `distance` | INTEGER | sim | | M | Prova principal |
| `stroke` | TEXT | sim | | M | |
| `goal_hundredths` | INTEGER | sim | | M | Meta |
| `events` | TEXT (JSON) | sim | | M | Todas as provas; a 1ª repete as colunas acima |

Índice: `idx_competitions_user (user_id, date)`.

## 8. `preparations` (preparações)

| Coluna | Tipo | Nulo | Padrão | Origem | Observação |
|---|---|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | | C | A maior é a "atual" (D-04) |
| `user_id` | INTEGER | não | | C | FK → `users(id)` CASCADE |
| `goal` | TEXT | não | | C | `competir` · `condicionamento` · `saude` · `misto` |
| `competition_id` | INTEGER | sim | | C | FK → `competitions(id)` **ON DELETE SET NULL** |
| `created_at` | TEXT | não | | C | Âncora do início do ATR (P-09) |
| `model` | TEXT | não | `'geral'` | M | `geral` · `especifico` |
| `with_test` | INTEGER | sim | | M | 1 / 0 / nulo (não perguntado) |
| `mix` | TEXT (JSON) | sim | | M | Objetivo misto |

Índice: `idx_preparations_user (user_id, id)`.

## 9. `support_messages`

| Coluna | Tipo | Nulo | Observação |
|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | não | |
| `user_id` | INTEGER | sim | FK → `users(id)` **ON DELETE SET NULL** |
| `name`, `email`, `message`, `created_at` | TEXT | não | Cópia do nome e do email no envio |

Sem índice.

## 10. Formatos de data 🟢

| Formato | Colunas |
|---|---|
| `AAAA-MM-DD` (data do aparelho, via `?today=`, ou escolhida) | `trainings.date`, `tests.date`, `competitions.date`, `users.birth_date` |
| ISO com hora, UTC (`new Date().toISOString()`) | todos os `created_at`, `updated_at`, `completed_at`, `missed_at`, `tutorial_seen_at` |
| Inteiro em ms | `sessions.expires_at`, `password_resets.expires_at` |

As comparações são de texto (ordem lexical). Ver D-10.
