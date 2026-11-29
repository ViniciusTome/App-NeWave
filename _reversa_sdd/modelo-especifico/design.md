# Modelo Específico da prova, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P2b §2-4; `data-dictionary.md` §7; `flowcharts/especifico-saude-tecnica.md`
> O pipeline completo **não é copiado**: ver P2b §4.3.

## Interface

Sem rota própria. Entra pela preparação (`model` em `POST /api/preparations` e `PATCH /api/preparations/current`, `competicoes-e-preparacoes/`) e pelo gerador. 🟢

| Símbolo | Papel | Onde |
|---------|-------|------|
| `podeUsarEspecifico` | `{ ok, motivo }` exibido ao atleta | `especifico/index.js:32-41` |
| `validarProva(s)` | provas da competição | `especifico/index.js` |
| `aplicarEspecifico` | troca a principal | `:332-444` |
| `intensidadeDoTreino` | A3/A2/A1 da Transição | `:307` |
| `fractionedSeries` | fracionadas em RP | `:166` |
| `segundosDaRep` | tempo estimado | P2b §4.4 |

Estruturas: `athlete.prova`, `provas[]`, `provasImportantes[]`, série e `regras.json` em `data-dictionary.md` §7.1-7.3; estado em memória §7.4.

## Fluxo Principal

1. O Geral monta o treino (`buildTraining`). 🟢
2. Se `modelo = especifico`, a prova tem meta e a fase é T ou R: `aplicarEspecifico` (P2b §4.3, passos 1-9). 🟢
3. Na Transição, `escolherProva` decide se o dia é da principal ou de outra prova (60/40, P2b §4.5). 🟢

## Fluxos Alternativos

- Outra prova sem meta: Geral com foco no estilo dela. 🟢
- Nenhuma série cabe: a de menor excesso, diminuída passo a passo. 🟢
- Atleta deixa de ser elegível: `preparationResponse` devolve `geral` (E-07). 🟢
- "Tornar prova alvo" volta o modelo para Geral (U-03, `competicoes-e-preparacoes/`). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `preparations.model` → ativação | [DADO] | `generator.js:1780` |
| Etapa (T/R) → ativação e tipos | [FUN] | `periodizacao-atr/` |
| Faixa sem parar (fim) → elegibilidade | [FUN] | A-03 |
| `especifico/` → `tecnica/` (`montarTecnica`) | [FUN] | AR-03 |
| Competições B → outras provas | [DADO] | `competicoes-e-preparacoes/` |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Bibliotecas especializadas sobre o Geral | ADR-015 | 🟢 (motivo 🔴) |
| Estado da proporção só em memória por chamada | E-02 | 🟢 (motivo 🔴) |

## Estado Interno

`estadoEspecifico` e `contaDasProvas` vivem só durante uma chamada de `generateTrainings` (`data-dictionary.md` §7.4). 🟢

## Observabilidade

Nenhum log; o motivo da não elegibilidade aparece na tela. 🟢

## Riscos e Lacunas

- 🔴 L-05, L-10, L-11 (`questions.md`); L-15 (origem das séries, compartilhada).
- 🟡 E-02 (efeito na proporção real), E-05 (texto final), E-08 (dado da prova B).
