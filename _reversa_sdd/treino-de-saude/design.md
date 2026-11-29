# Treino de saúde, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P2b §2, §3, §5; `data-dictionary.md` §8; `flowcharts/especifico-saude-tecnica.md`

## Interface

Sem rota própria. Ativada por `objetivo` e `mistura` da preparação (`competicoes-e-preparacoes/`). 🟢

| Símbolo | Papel | Onde |
|---------|-------|------|
| `isHealthDay` | dia de saúde | `generator.js:1486-1494` |
| `aplicarSaude` | troca a principal | `saude/index.js:82-182` |
| `segundosDaSerie` / `metrosDaSerie` | tempo e metros | P2b §5.3 |
| `fatorDeSaude` | volume | `generator.js:1808-1824` |

Estrutura da série: `data-dictionary.md` §8.

## Fluxo Principal

1. O Geral monta o treino; o dia é de saúde e não é de teste. 🟢
2. `aplicarSaude` (P2b §5.2, passos 1-7). 🟢
3. Nado contínuo do nível no lugar da 2ª principal (P2b §5.4). 🟢

## Fluxos Alternativos

- Nenhuma série cabe: a mais curta. 🟢
- Série com perna: a perna do treino sai e o tempo vai para a principal. 🟢
- Passou da aula: sai o solto do meio, depois a perna. 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `preparations.goal`/`mix` → dia de saúde | [DADO] | `generator.js:1781` |
| Feedback (`carga`) → `fatorDeSaude` | [FUN] | `execucao-feedback-e-testes/` |
| Dia de saúde → recuperação do A3 do dia seguinte | [FUN] | S-02, `regras-de-montagem/` |
| Técnica no solto ↔ retirada do solto | [FUN] | S-01, `tecnica-e-educativos/` |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Saúde "sem fases" = etapa `acumulacao2` | P2b §3 | 🟢 (intenção 🔴 L-12) |
| Bibliotecas especializadas sobre o Geral | ADR-015 | 🟢 |

## Estado Interno

Nenhum próprio; o `fatorSaude` fica no `plan` de cada treino. 🟢

## Observabilidade

A parte recebe `saude: <tipo>` e a explicação do tipo. 🟢

## Riscos e Lacunas

- 🔴 L-12 (`questions.md`); L-15 (compartilhada com `modelo-especifico/`).
- 🟡 S-01 (frequência), S-06.
