# Competições e preparações, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P4 e do P6c; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Tabelas `competitions` e `preparations` (`database/`)
- [ ] Anamnese (`perfil-e-capacidade-do-nadador/`)

## Tarefas

- [ ] T-01, Validação e CRUD de competições · data até 2 dias atrás e listas duplicadas: manter · ver A-12, A-08
  - Origem no legado: `server/athlete.js:87-265, 860-946`
  - Critério de pronto: `data-dictionary.md` §12.3
  - Confiança: 🟢

- [ ] T-02, `demoteOtherTargets` (uma só A) · sem perguntar: manter · ver A-11, D-02
  - Origem no legado: `server/athlete.js:322, 906, 916`
  - Critério de pronto: RN-08
  - Confiança: 🟢

- [ ] T-03, `createPreparation` (sempre linha nova) · ATR recomeça: manter · ver U-01, P-09
  - Origem no legado: `server/athlete.js:938`
  - Critério de pronto: P6c §4
  - Confiança: 🟢

- [ ] T-04, Preparação atual e `preparationResponse` (`active`, elegibilidade do Específico)
  - Origem no legado: `server/athlete.js:390-392, 589-610`
  - Critério de pronto: `data-dictionary.md` §12.4; `state-machines.md` §2
  - Confiança: 🟢

- [ ] T-05, `PATCH /api/preparations/current` (modelo; 409 se não ativa; regenera se há treinos futuros)
  - Origem no legado: `server/athlete.js` (`setModel`/`changeModel`)
  - Critério de pronto: P6c §3, caminho 4
  - Confiança: 🟢

- [ ] T-06, Tela "Gerar treinos" (aviso, carregar, prova alvo, resumo, confirmar) · sem aviso do reinício e duas chamadas: manter · ver U-02, U-05, U-08
  - Origem no legado: `src/components/GenerateTrainings/index.jsx:105-114, 176-196`; `TrainingButton`
  - Critério de pronto: P6c §5
  - Confiança: 🟢

- [ ] T-07, "Tornar prova alvo" sem `model` · manter · ver U-03
  - Origem no legado: `src/components/CompetitionCalendar:50-68`
  - Critério de pronto: P6c §3, caminho 2
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Duas confirmações seguidas criam duas preparações (comportamento atual, U-01)
- [ ] TT-02, Rebaixamento da A antiga para B (comportamento atual, A-11)
- [ ] TT-03, `PATCH` com preparação vencida → 409
- [ ] TT-04, Prova A não removível

## Ordem Sugerida

1. T-01, T-02 → T-03, T-04, T-05 → `periodizacao-atr/` T-01.
2. T-06, T-07.

## Lacunas Pendentes (🔴)

L-38, L-39, L-41, L-43 (ver `questions.md`) · L-19 (`periodizacao-atr/`).
