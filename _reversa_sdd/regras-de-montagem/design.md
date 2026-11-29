# Regras de montagem, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P5 e P1 §5, §8; `data-dictionary.md` §13; `flowcharts/regras-montagem.md`, `flowcharts/gerador-calculos.md`
> Fórmulas e tabelas **não são copiadas**: cada seção aponta para o texto aprovado.

## Interface

Sem rota própria: é biblioteca interna do gerador. Os números do feedback saem por `GET /api/feedback/rules` (`execucao-feedback-e-testes/`). 🟢

| Símbolo | Papel | Onde |
|---------|-------|------|
| `loadRules` / `validateRules` | carga e validação no boot | `regras.js`; `index.js:25` |
| `partsForLevel` | partes por nível e duração | `regras.js` |
| `timeTable` / `repSeconds` | tabela de tempos pelo 400 m | `regras.js:997-1033` |
| `paceFactor`, `bestTimeFor` | % de esforço e melhor tempo | P5 §5 |
| `blockRest`, `saidaFor`, `descansoFor`, `intervalBetweenSets` | descanso, saída, intervalo | `generator.js:63, 120-299`; P1 §8.5-8.7 |
| `estimateSeconds` | tempo estimado da série | `generator.js:494` |
| `drawIntensities`, `ladder`, `hardestIntensity` | intensidades | `regras.js:1075, 1188` |

Mapa das seções do JSON: `data-dictionary.md` §13; constantes fora do JSON: §13.1 e P5 §2.3.

## Fluxo Principal

1. Boot: `loadRules` valida 17 seções; erro impede a subida (P5 §2.1). 🟢
2. Por sessão: `partsForLevel` → divisão do tempo (P1 §5.2) → escolha das séries por parte (`gerador-de-treinos/`, `biblioteca-de-series/`). 🟢
3. Para cada série: intensidade sorteada (P1 §8.8) → tempo pelo modelo do caso (P5 §5) → descanso/saída/intervalo (P1 §8.5-8.7, P5 §6) → `estimateSeconds` confere se cabe. 🟢
4. A principal fica com o tempo que sobrou × `fatorPrincipal`; o card é escrito por `cardText`/`renderPart`. 🟢

## Fluxos Alternativos

- **Sem tempo de 400 m:** % de esforço com `DEFAULT_400` (M-02). 🟢
- **Aula > 75 min:** 2ª principal e hidratação (M-15). 🟢
- **Iniciante:** estrutura reduzida e aula ≤ 50 min. 🟢
- **Seção não validada com nome errado:** valor padrão do código, sem aviso (M-13). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `regras.json` → gerador | [DADO] [FUN] | ADR-004; I-01 |
| Tempo de 400 m e nível → ritmos e descansos | [FUN] | `perfil-e-capacidade-do-nadador/` |
| Etapa → tipos, A3, descanso extra | [FUN] | `periodizacao-atr/` (matriz P3 §4) |
| `docs/tabela-de-percentuais.md` → `bestTimeFor` | [FUN] (só a fórmula) | M-06 |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Regras em JSON validado no boot | ADR-004 | 🟢 (motivo 🔴) |
| Valores PROVISÓRIOS à espera do treinador | ADR-005; `domain.md` §3 | 🟢 texto · 🔴 L-01, L-25 a L-28 |
| Tempo da aula como unidade de volume | ADR-006; G-09 | 🟢 (motivo 🔴) |

## Estado Interno

Regras carregadas uma vez em memória; sem estado entre sessões. 🟢

## Observabilidade

Só o erro de validação no boot. 🟢

## Riscos e Lacunas

- 🔴 L-25, L-26, L-27, L-28 (`questions.md`); L-01, L-03 (`gerador-de-treinos/`); L-22 (`perfil-e-capacidade-do-nadador/`).
- 🟡 M-02: efeito no tamanho do treino calculado à mão, não executado.
