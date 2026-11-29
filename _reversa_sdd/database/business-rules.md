# Banco de dados: regras de negócio no banco

> Data Master (Reversa) · 2026-11-27 · fonte: `server/db.js` e as consultas do servidor (o banco não foi aberto, nenhum dado real foi consultado)
> Escala: 🟢 lido do DDL, da migração ou da consulta · 🟡 efeito deduzido, não testado · 🔴 depende de dados reais ou de validação humana

## 1. O que o banco garante 🟢

| Regra | Onde |
|---|---|
| Email único (`users.email UNIQUE`) | `db.js:19` |
| Uma conta por `google_sub` (índice único parcial) | `db.js:174` |
| No máximo uma anamnese por usuário (`athlete_profiles.user_id` PK) | `db.js:79` |
| Token de sessão e de redefinição únicos (PK) | `db.js:27, 36` |
| Chaves estrangeiras com CASCADE e SET NULL | `relationships.md` §1 |
| Valores padrão: `password_set = 1`, `model = 'geral'`, textos do treino `''`, `injuries = ''`, `event = ''` | DDL e migrações |

**Triggers, views, procedures e funções:** nenhum. Por isso não foi gerado `procedures.md`. 🟢

## 2. O que fica só no código

Todas as regras de domínio são validadas no servidor, e nenhuma tem CHECK no banco: prioridade A/B/C, nota 1–10, motivo, objetivo, modelo, distâncias de teste, faixas da anamnese, formato das datas e dos JSON. 🟢 (D-01)

## 3. Migrações 🟢

Não há tabela de versão nem arquivos de migração. A cada vez que o servidor sobe, `openDatabase` executa:

| # | Passo | Tipo | Roda quando |
|---|---|---|---|
| 1 | `CREATE TABLE/INDEX IF NOT EXISTS` das 8 primeiras tabelas | esquema | sempre (sem efeito se já existem) |
| 2 | `trainings.completed_at` + `UPDATE trainings SET completed_at = created_at` | esquema + **dados** | só se a coluna não existe: todo treino antigo vira concluído |
| 3 | `trainings`: `parts`, `difficulty`, `difficulty_reason`, `plan`, `missed_at`, `nonstop_ok` | esquema | se a coluna não existe |
| 4 | `tests.origin` | esquema | se a coluna não existe |
| 5 | `INSERT INTO tests … 'anamnese'` para quem tem `reported_400_hundredths` e nenhum teste de 400 m | **dados** | **sempre** (o comentário diz "uma vez só"; a guarda é o `NOT EXISTS`) |
| 6 | `athlete_profiles.best_stroke` | esquema | se a coluna não existe |
| 7 | `users`: `phone`, `birth_date`, `google_sub`, `tutorial_seen_at`, `password_set` + índice do Google | esquema | se a coluna não existe |
| 8 | `competitions`: `distance`, `stroke`, `goal_hundredths`, `events` | esquema | se a coluna não existe |
| 9 | `preparations`: `model`, `with_test`, `mix` | esquema | se a coluna não existe |
| 10 | `CREATE TABLE IF NOT EXISTS support_messages` | esquema | sempre |
| 11 | `UPDATE athlete_profiles`: `ate_100` → `50_100`; `100_400` → `200_400` | **dados** | **sempre** (sem efeito depois da 1ª vez) |

## 4. Achados do Data Master para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| D-01 | **Nenhuma regra de domínio está no banco.** Não há CHECK. Prioridade, nota, objetivo, modelo, distância e formatos só são validados no servidor. Um dado gravado fora das rotas (seed, script, versão antiga) seria aceito. | 🟢 CONFIRMED |
| D-02 | **"Uma só prova alvo" é regra lógica.** O banco aceita duas provas `A` no mesmo usuário; quem evita é o `demoteOtherTargets`. E nada liga a prova `A` à `competition_id` da preparação atual (L-R3, L-R4). | 🟢 CONFIRMED (ausência de restrição) |
| D-03 | **Treinos não apontam para a preparação.** A ligação é só pelo período (datas). O banco não guarda de qual preparação veio cada treino, e como toda geração cria preparação nova (U-01), o histórico mistura treinos de várias preparações. | 🟢 CONFIRMED (esquema) · 🟡 INFERRED (efeito em relatórios e na periodização) |
| D-04 | **A "preparação atual" é a de maior `id`.** Não há coluna de estado; a tabela só cresce (uma linha por "Gerar treinos" ou "Tornar prova alvo"). `countPreparations` usa esse total para o teste de 400 m (P6c, §4). | 🟢 CONFIRMED |
| D-05 | **Regenerar apaga as linhas de vez.** Não há exclusão lógica nem histórico dos planos gerados: os treinos substituídos somem do banco (liga ao F-08). | 🟢 CONFIRMED |
| D-06 | **Migrações sem versão, executadas a cada subida.** Duas migrações de dados (passos 5 e 11) rodam sempre. No passo 5, se um atleta ficar com `reported_400_hundredths` preenchido e nenhum teste de 400 m, o tempo informado volta como teste "anamnese" no próximo reinício. Apagar o teste igual ao informado limpa o perfil (L-R8), o que torna o caso raro. | 🟢 CONFIRMED (código) · 🟡 INFERRED (quando o caso acontece) |
| D-07 | **A coluna `phone` é criada até em banco novo**, sem uso (a migração roda porque a coluna não existe). | 🟢 CONFIRMED |
| D-08 | **A migração de `completed_at` marcou todo treino antigo como concluído.** Bancos dessa época têm treinos "concluídos" que podem não ter sido feitos. | 🟢 CONFIRMED (código) · 🔴 GAP (se ainda existem bancos assim) |
| D-09 | **Sete colunas guardam JSON em TEXT** (`strokes`, `training_days`, `equipment`, `parts`, `plan`, `events`, `mix`) sem validação no banco. O gerador depende do `plan` (feedback, tempos, alívio, teste). Treino sem `plan` fica fora desses ajustes. | 🟢 CONFIRMED |
| D-10 | **Datas em dois relógios.** `trainings.date` e "hoje" vêm do aparelho; `created_at` é UTC. O início do ATR é `created_at` cortado em 10 caracteres (data UTC) comparado com o "hoje" do aparelho, com `min(...)`. Perto da meia-noite, as duas datas podem diferir em um dia. Liga F-15 e U-09. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| D-11 | **A página Treinos/Periodização lê no máximo 500 treinos, dos mais antigos para os mais novos** (`ORDER BY date, id LIMIT 500`). Com mais de 500 treinos, os mais recentes (os da preparação atual) ficariam de fora. Outros limites: 30 treinos passados na regra de faltas, 20 pendentes, 100 provas. | 🟢 CONFIRMED (consulta) · 🟡 INFERRED (só aparece depois de 500 treinos) |
| D-12 | **Nada impede dois treinos no mesmo dia** (não há unicidade em `user_id, date`). `trainingOnDate` pega o de menor `id`. | 🟢 CONFIRMED |
| D-13 | **Um treino pode ter `completed_at` e `missed_at` juntos** no banco (F-03). O banco não define o estado. | 🟢 CONFIRMED |
| D-14 | **`competitions.events` repete a 1ª prova nas colunas** `distance`, `stroke` e `goal_hundredths`, sem garantia de que continuem iguais. | 🟢 CONFIRMED (esquema) · 🟡 INFERRED (divergência real) |

## 5. Lacunas que exigem validação humana (🔴)

- L-41: o treino deve guardar de qual preparação veio (para histórico e relatórios)? (D-03, D-04)
- L-42: os treinos substituídos numa regeneração devem ser guardados em algum histórico? (D-05, F-08)
- L-43: as regras de domínio devem ser garantidas também no banco (prova alvo única, estados do treino)? (D-01, D-02, D-12, D-13)
- L-44: existem bancos antigos em uso com treinos marcados como concluídos pela migração? Isso só se confirma com dados reais, mediante autorização. (D-08)

> **Aprovado por Vinicius em 2026-11-27 como documentação.** Mantida a distinção: 🟢 confirmado pelo código · 🟡 efeito ainda não testado · 🔴 depende de validação humana. **Prioritários:** D-02, D-03, D-05 e D-10. **Prioridade secundária:** D-01, D-04, D-06, D-11, D-12 e D-13. **Registrados, sem prioridade por enquanto:** D-07, D-08, D-09 e D-14. As lacunas L-41 a L-44 continuam abertas. Nenhuma decisão de arquitetura ou de regra de negócio foi tomada nesta etapa.
