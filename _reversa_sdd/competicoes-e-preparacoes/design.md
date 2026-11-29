# Competições e preparações, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P4 §7, P6c §3-5; `data-dictionary.md` §12.3-12.4, §16; `state-machines.md` §2; `flowcharts/frontend.md`

## Interface

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/competitions` | — | lista de competições (§12.3) | 200, 401 |
| POST | `/api/competitions` | competição (§12.3) | competição | 200/201 🟡, 400 🟡, 401 |
| PATCH | `/api/competitions/:id` | campos, ex.: prioridade | competição | 200, 401, 404 (de outro atleta) |
| DELETE | `/api/competitions/:id` | — | — | 401, 404; A não removível (código 🟡) |
| POST | `/api/preparations` | `{ goal, competitionId? \| competition?, model?, mix?, withTest? }` (§16) | preparação (§12.4) | 200/201 🟡, 401 |
| GET | `/api/preparations/current` | — | preparação atual | 200, 401 |
| PATCH | `/api/preparations/current` | `{ model }` | preparação | 200, 401, 409 (não ativa) |

Os códigos marcados 🟡 não estão nos artefatos aprovados; ficam para conferência no OpenAPI. Contrato central em `openapi/newave-api.yaml`.

## Fluxo Principal

"Gerar treinos" em 5 passos: P6c §5; chamadas: `POST /api/preparations` → `POST /api/trainings/generate` (P6c §4, `flowcharts/frontend.md`). 🟢

## Fluxos Alternativos

- Caminhos 2 a 4 até o gerador: tabela de P6c §3. 🟢
- Prioridade de outras provas no resumo: `PATCH /competitions/:id` na hora. 🟢
- Prova alvo apagada ou vencida: preparação Vencida (`state-machines.md` §2). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `preparations.created_at` → início do ATR | [DADO] | ADR-007; `periodizacao-atr/` |
| `preparations.model`/`goal`/`mix` → Específico, Saúde | [DADO] | `modelo-especifico/`, `treino-de-saude/` |
| Competições A/B no período → volume, outras provas | [DADO] | L-R5 (lógica, sem chave) |
| Front → servidor (duas chamadas) | [HTTP] | U-05 |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Uma preparação por geração | ADR-007 | 🟢 (motivo 🔴 L-19, L-38) |
| Regenerar em vez de ajustar | ADR-008 | 🟢 |
| Preparação atual = maior `id` | D-04 | 🟢 |

## Estado Interno

Preparação sem coluna de estado; estados derivados (`state-machines.md` §2). No aparelho: `newave:nao-avisar-gerar` (§16). 🟢

## Observabilidade

Nenhum log. Os textos da tela não falam do reinício do ATR (U-02). 🟢

## Riscos e Lacunas

- 🔴 L-38, L-39, L-41, L-43 (`questions.md`); L-19 (`periodizacao-atr/`).
- 🟡 U-01 e U-05 (efeitos), D-03, D-14.
