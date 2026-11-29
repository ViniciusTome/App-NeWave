# Técnica e educativos, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P2b §2, §6; `data-dictionary.md` §9-10; `flowcharts/especifico-saude-tecnica.md`

## Interface

Sem rota própria. Chamada pelo `buildTraining` (Geral) e pelo `complementar` (Específico). 🟢

| Símbolo | Papel | Onde |
|---------|-------|------|
| `parteDaTecnica` | aquecimento ou solto | `tecnica/index.js:86-104` |
| `chanceNaFase` | chance por nível × fase | `tecnica/index.js` |
| `montarTecnica` | escolhe e formata o item | `tecnica/index.js` |
| `estadoDaTecnica` | passo e contagem pelo histórico | `tecnica/index.js` |

Estrutura do item e registro: `data-dictionary.md` §9-10.

## Fluxo Principal

1. `parteDaTecnica`: chance da fase → aquecimento (≥ 30 min) ou solto (≥ 45 min), 50/50 se os dois. 🟢
2. `montarTecnica`: filtro `serve` → foco do dia (a cada 2 soltos) ou educativo menos usado → formato e tempo. 🟢
3. Registro em `plan.tecnica[]`. 🟢

## Fluxos Alternativos

- Sequências concluídas: iniciante recebe só educativos comuns (T-02). 🟢
- Parte encurtada (Específico) ou retirada (Saúde): o item some, o estado já avançou (E-06, S-01). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| Etapa → chance | [FUN] | `periodizacao-atr/` |
| Histórico (10 treinos) → estado | [DADO] | G-14 |
| `especifico/` → `montarTecnica` | [FUN] | AR-03, E-01 |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Viradas fora por `conteudosFora` | T-02 | 🟢 (motivo 🔴 L-14) |
| "2+ níveis = todos" | T-01 (regra explícita, com teste) | 🟢 (origem 🔴 L-13) |

## Estado Interno

Derivado do histórico a cada geração; nada em memória entre chamadas. 🟢

## Observabilidade

Nenhum log. 🟢

## Riscos e Lacunas

- 🔴 L-13, L-14 (`questions.md`); L-10 (`modelo-especifico/`).
- 🟡 T-03 (intenção).
