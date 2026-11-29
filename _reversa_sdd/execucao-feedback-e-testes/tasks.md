# Execução, feedback e testes, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P6a e do P1; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Tabelas `trainings` e `tests` (`database/`)
- [ ] Gerador (`gerador-de-treinos/`) para as regenerações

## Tarefas

- [ ] T-01, Rotas de listagem (histórico, próximos, pendentes 21 dias, periodização) com limites
  - Origem no legado: `server/swimming.js` (`:212-214`, `:349-354`)
  - Critério de pronto: P6a §2
  - Confiança: 🟢

- [ ] T-02, Concluir treino e `readFeedback` · concluir antes da data e depois de falta: manter como está · ver F-02, F-03; limite em 3 lugares: manter · ver F-12
  - Origem no legado: `server/swimming.js:15, 74-90`; `CompleteTraining:7`
  - Critério de pronto: P6a §4
  - Confiança: 🟢

- [ ] T-03, `reformulateIfNeeded` + `feedbackAdjustment` · regenera tudo: manter como está · ver F-07; "Fiz" sem nota: manter · ver F-01
  - Origem no legado: `server/athlete.js:842-858`; `server/generator.js:1562-1590`
  - Critério de pronto: P1 §8.1; P6a §4
  - Confiança: 🟢

- [ ] T-04, Falta e `applyAbsenceRule` · sem resposta interrompe a contagem: manter · ver F-04; alívio perdido na regeneração: manter · ver F-06
  - Origem no legado: `server/athlete.js:730-765`
  - Critério de pronto: P6a §5; P1 §10
  - Confiança: 🟢

- [ ] T-05, Testes (criar, listar, apagar) e `refreshTimesFor` · só o 400 m conta: manter · ver F-09
  - Origem no legado: `server/swimming.js`; `server/athlete.js` (`refreshTimesFor`)
  - Critério de pronto: P6a §2 e §7
  - Confiança: 🟢

- [ ] T-06, Teste planejado e remarcação · ver F-13, F-14
  - Origem no legado: `server/athlete.js` (`plannedTest`, `answerPlannedTest`, `rescheduleTest`)
  - Critério de pronto: P6a §7
  - Confiança: 🟢

- [ ] T-07, Resumo do Desempenho (`trainingSummary`)
  - Origem no legado: `server/swimming.js`
  - Critério de pronto: P6a §6
  - Confiança: 🟢

- [ ] T-08, Treino manual (`POST /api/trainings`) · apagado na regeneração: manter · ver F-08
  - Origem no legado: `server/swimming.js`
  - Critério de pronto: P6a §2
  - Confiança: 🟢

- [ ] T-09, Relógio de saída e cronômetro · fim da série diferente do estimado: manter · ver F-10; formatos mal lidos: manter · ver F-11 (🟡)
  - Origem no legado: `src/utils/seriesClock.js`; `src/components/Clock/*`
  - Critério de pronto: P6a §8
  - Confiança: 🟢 · F-11 🟡

## Tarefas de Teste

- [ ] TT-01, Três notas pesadas regeneram com −0,1 (RN-22)
- [ ] TT-02, "Fiz" em lote bloqueia o ajuste (comportamento atual, F-01)
- [ ] TT-03, Contagem de faltas para no sem resposta (comportamento atual, F-04)
- [ ] TT-04, Regeneração apaga treino manual e alívio (comportamento atual, F-06, F-08)
- [ ] TT-05, Formatos do card de F-11 (hoje sem teste; confirmaria ou não o 🟡)

## Ordem Sugerida

1. T-01, T-02, T-05 → depois de `gerador-de-treinos/` e `perfil-e-capacidade-do-nadador/`.
2. T-03, T-04, T-06.
3. T-07, T-08, T-09.

## Lacunas Pendentes (🔴)

L-29, L-30, L-31, L-32, L-42, L-44 (ver `questions.md`).
