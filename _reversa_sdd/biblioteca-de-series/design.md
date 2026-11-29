# Biblioteca de séries, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P2 §1-8, `data-dictionary.md` §2, §2.1, §3, `flowcharts/biblioteca-series.md`
> Os algoritmos completos **não são copiados**: cada seção aponta para o texto aprovado.

## Interface

**Sem rota HTTP.** A biblioteca é usada só dentro do servidor. 🟢

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `loadLibrary` | `(dir)` | `{ [parte]: SerieDescrita[] }` | `series/index.js:366`; chamada em `index.js:20` e `app.js:383` |
| `loadPart` | `(part, dir)` | `SerieDescrita[]` ou erro | `series/index.js:349` |
| `validate` | `(series)` | `string[]` (problemas) | `series/index.js:133` |
| `describe` | `(serie)` | `SerieDescrita` | `series/index.js:110` |
| `poolsFor` | `(blocos)` | `number[]` | `series/index.js:79` |
| `strokeOptions` / `materialOptions` / `seriesVariations` | ver `modules.json` | variações | `regras.js:580, 448, 686` |
| `adaptToDistance` | `(rules, serie, athlete)` | série ou `null` | `generator.js:711` |
| `rotateSetMaterials` | `(rules, parte, serie, variation, intensidades, athlete, random)` | variação | `generator.js:409` |

**Estruturas** 🟢: série crua e descrita (`data-dictionary.md` §2), bloco e trecho (§2), constantes `PARTS`, `NADOS`, `INTENSIDADES`, `USOS`, `MATERIAIS`, `PISCINAS`, `OUTROS_NADOS`, `PROVAS`, `SEM_PARAR` (§2.1), variação (§3).

**Catálogo atual** 🟢: aquecimento 12 · velocidade 10 · solto 4 · principal 44 (34 gerais + 10 de condicionamento) · perna 6 · soltura 5 = 81. Detalhe por parte em P2 §3.

## Fluxo Principal

1. **Subida**: `index.js` chama `loadLibrary`; cada parte passa por `loadPart` → `JSON.parse` → `validate` → `describe`. Com problema, o servidor encerra. Depois, `app.js` carrega de novo para as rotas (B-12). 🟢
2. **Seleção** (dentro de `pickAmong`, 11 etapas): adaptar → aptidão → não repetir → 2ª principal diferente → nº de séries → variações → borboleta → mistura → foco do estilo → alternância da 2ª principal → pontuação e sorteio. Tabela em P2 §6. 🟢
3. **Depois da escolha**: estilo da velocidade, principal livre vira CR, estilo da perna e, por último, `rotateSetMaterials`. P2 §6 e §7.3. 🟢
4. **Atleta visto pela principal** (`athleteForMain`): com prova no crawl, só crawl; com prova num estilo, crawl + estilos das provas. P2 §6. 🟢

## Fluxos Alternativos

- **Arquivo ausente:** a parte fica vazia, sem erro. 🟢
- **Atleta que aguenta ≤ 100 m:** adaptação por divisão (P2 §8.1); séries com repetição > 200 m, ida e volta ou trechos são descartadas. 🟢
- **Atleta que aguenta 200 m:** não é adaptado; séries maiores não passam no filtro. 🟢
- **Sem o material obrigatório:** a série some das opções. 🟢
- **Sem o material de `materialPorSerie`:** a série vai nadando, com a observação no card (B-04). 🟢
- **Nenhuma série serve:** o fallback de `pickForPart` aceita repetir e tira o foco; no fim, a parte some (G-17). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `index.js`, `app.js` → `series/index.js` | [IMP] | `index.js:14`; `app.js:16` |
| `series/regras.js` → `series/index.js` | [IMP] | `regras.js:11` |
| `generator.js` → `series/index.js` | [IMP] | `generator.js:12` (I-09) |
| `series/index.js` → arquivos JSON | [DADO] `readFileSync` | `series/index.js:355` |
| `regras.json` → filtros e variações | [DADO] [FUN] | parâmetros listados em `data-dictionary.md` §2.1 |
| `id` da série → "não repetir" com o histórico | [FUN-INF] | I-10, B-08 (🟡) |
| Séries fora da biblioteca | — | `diaDoTeste.completarCom`, séries sintéticas, `especifico/`, `saude/`, `tecnica/` (P2 §2) |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Catálogo em JSON com validação na subida (fail fast) | ADR-004; `index.js:17-18` | 🟢 (motivo declarado) |
| Classificação mínima no JSON; o contexto vem das regras | P2 §3.1 | 🟢 (motivo 🔴) |
| Variação = produto nado × material | `seriesVariations` | 🟢 |

## Estado Interno

Catálogo em memória, imutável, carregado na subida. Nenhum estado gravado no banco. As séries escolhidas ficam copiadas no `plano` de cada treino (`generator.js:1270-1274`), o que protege o reprocessamento de mudanças no catálogo (B-08). 🟢

## Observabilidade

Na subida, o terminal mostra a contagem por parte ou a lista de problemas da validação. 🟢

## Riscos e Lacunas

- 🔴 L-06 (B-02), L-07 (B-07), L-08 (B-03), L-09 (catálogo validado?), em `questions.md`.
- 🔴 B-10 e B-11: perna sem intensidade escrita; "por enquanto" na intensidade da principal.
- 🟡 B-05, B-06, B-08: riscos de texto livre, `id` repetido entre arquivos e `id` alterado.
