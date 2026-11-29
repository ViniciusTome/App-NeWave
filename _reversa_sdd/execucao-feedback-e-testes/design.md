# Execução, feedback e testes, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P6a e P1 §8.1, §10; `data-dictionary.md` §14; `flowcharts/treinos-e-testes.md`; `state-machines.md`

## Interface

**Rotas** (contrato central em `openapi/newave-api.yaml`): tabela completa em P6a §2. 🟢

| Grupo | Rotas |
|---|---|
| Testes | `GET/POST /api/tests`, `DELETE /api/tests/:id` |
| Treinos | `GET /api/trainings`, `/upcoming`, `/pending`, `/summary`; `POST /api/trainings`, `/:id/complete`, `/:id/missed` |
| Teste planejado | `POST /api/trainings/:id/planned-test`, `/:id/reschedule-test` |
| Feedback | `GET /api/feedback/rules` |

Objetos: treino público §14.1, teste §14.2, plano §14.3, resumo §14.4 (`data-dictionary.md`).

## Fluxo Principal

1. **Concluir** → `readFeedback` → grava → com nota ou `nonstop`, `reformulateIfNeeded` → `feedbackAdjustment` (P1 §8.1) → se mudou, `buildPeriodization` (regenera tudo). 🟢
2. **Falta** → `applyAbsenceRule` → `lightenTraining` nos próximos (P1 §10). 🟢
3. **Teste 400 m** → `refreshTimesFor` → `testePlanejado` na resposta. 🟢
4. **Relógio** → `planoDaSerie` lê o card por regex (P6a §8). 🟢

## Fluxos Alternativos

- "Fiz" em lote sem nota (F-01). 🟢
- Apagar o último tempo → regenera. 🟢
- Teste planejado "Não" → `generateTrainings({ dias: 1, semTeste })`. 🟢
- Remarcar com treino no dia → troca conteúdo e plano (F-13). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `swimming.js` → `athlete.js` (funções injetadas) | [INJ] | AR-02; `app.js:374-382` |
| Feedback → gerador (regeneração) | [FUN] | F-07; ADR-008 |
| Testes → `time400Of` | [DADO] | `perfil-e-capacidade-do-nadador/` |
| Plano do treino → ajustes | [DADO] | D-09 (treino sem `plan` fica fora) |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Regenerar em vez de ajustar | ADR-008 | 🟢 (motivo 🔴 L-31) |
| "Hoje" vem do aparelho | ADR-010 | 🟢 |
| Estados do treino derivados das colunas | DT-04; `state-machines.md` | 🟢 |

## Estado Interno

Estados derivados de `completed_at`, `missed_at` e data; alívio em `plano.maisLeve`. 🟢

## Observabilidade

Nenhum log; a tela informa o ajuste. 🟢

## Riscos e Lacunas

- 🔴 L-29, L-30, L-31, L-32, L-42, L-44 (`questions.md`).
- 🟡 F-01, F-06, F-13 (efeitos); F-11 (regex não executado).
