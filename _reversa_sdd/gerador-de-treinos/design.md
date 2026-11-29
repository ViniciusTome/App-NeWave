# Gerador de treinos, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P1 §1-12, `flowcharts/gerador*.md`, `data-dictionary.md` §1-6, `c4-components.md`
> Os algoritmos completos **não são copiados** aqui: cada seção aponta para o texto aprovado.

## Interface

**Rota** (contrato central em `openapi/newave-api.yaml`, a gerar):

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| POST | `/api/trainings/generate?today=AAAA-MM-DD` | sem corpo | `{ trainings: Treino[] (sem plano), replaced: number }` | 201, 401, 409 (sem anamnese) |

**Funções** 🟢:

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `generateTrainings` | `(rules, library, athlete, today, random, dias, seriesAnteriores, inicioDosTreinos, historico, fatorDoProximo, periodizacao, semTeste, tecnica, especifico, saude)` | `Treino[]` | `generator.js:1777` |
| `buildTraining` | `(rules, library, athlete, pace, random, recentes, proibidas, bloqueadas, fatorPrincipal, tecnica, estadoTecnica, focoDoEstilo)` | `Parte[]` | `generator.js:1070` |
| `buildTestTraining` | `(rules, library, athlete, pace, random, recentes)` | `Parte[]` | `generator.js:1407` |
| `pickForPart` / `pickAmong` | `(args[, evitar])` | `{ serie, variation, segundos } \| null` | `generator.js:918, 958` |
| `feedbackAdjustment` | `(rules, athlete, historico, fatorDoProximo)` | `{ carga, foco, fatorPrincipal }` | `generator.js:1562` |
| `prepareAthlete` | `(rules, athlete)` | `athlete` com tabela de tempos e aula limitada | `generator.js:1379` |
| `lightenTraining` / `refreshTimes` | reprocessamento | partes e plano | `generator.js:1344, 1394` |
| `periodizationInput` / `buildPeriodization` | `(userId, today)` | entrada / `{ trainings, replaced }` | `athlete.js:456, 534` |

Estruturas: `athlete` (entrada) em `data-dictionary.md` §1 · `Parte` §5 · `Treino` e `PlanoInterno` §6.

## Fluxo Principal

1. `athlete.generate` → `buildPeriodization(userId, today)` (`athlete.js:711-717`). 🟢
2. `periodizationInput` monta a entrada: perfil, nível, `time400`, histórico de 10, fator do próximo, séries anteriores, início dos treinos, `periodizacao { inicio, fim, testeNaTransicao, numeroInicial, primeira, semProva, provas }`. Detalhe: P1 §3.1. 🟢
3. Antes do laço: ritmo base, `prepareAthlete`, `feedbackAdjustment`, condicionamento, estilos da prova, memória de 4 treinos, estado da técnica, nado contínuo, saúde, fases, foco de estilo, volume da etapa. Detalhe: P1 §4.1. 🟢
4. Para cada data: etapa → efeitos → proibições → fator da principal → dia de teste? → `buildTestTraining` ou `buildTraining` → Específico ou Saúde → pós-processamento. Detalhe: P1 §4.2 e `flowcharts/gerador-generateTrainings.md`. 🟢
5. `buildTraining`: estrutura → divisão do tempo → partes não principais → técnica → contínuo → principal(is) → intensidades → corte da técnica (115%) → montagem final → corte por excesso (110%). Detalhe: P1 §5 e `flowcharts/gerador-buildTraining.md`. 🟢
6. Seleção: filtros eliminatórios → ajuste do nº de séries → variações → pontuação (`foraDoTempo` com peso 1,5 acima do orçamento, bônus, repetição) → sorteio entre as 3 melhores. Detalhe: P1 §6. 🟢
7. `buildPeriodization` apaga os não concluídos de hoje em diante, grava os novos (pulando datas com treino concluído) numa transação e devolve sem o `plano`. 🟢

## Fluxos Alternativos

- **Sem tempo de 400 m:** `DEFAULT_400`; descanso no lugar da saída; sem AC; teste 30 dias depois do 1º treino. 🟢
- **Condicionamento sem prova:** T e R viram Acumulação 2. Com prova, passa por T e R. 🟢
- **Dia de saúde:** etapa Acumulação 2, principal da Saúde (feature 7). 🟢
- **Modelo Específico na T/R com meta:** principal da prova, limite de metragem (feature 6). 🟢
- **Avançado voltando de parada:** regras de borboleta suavizadas por 30 a 60 dias (A-02). 🟢
- **Nenhuma série serve:** a parte some (G-17). 🟢
- **Erro em biblioteca especializada:** falha na 1ª geração (E-11). 🟢
- **Sem anamnese:** 409. 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `athlete.js` → `generator.js` | [IMP] | `athlete.js:5` (I-17) |
| `generator.js` → `series/index.js`, `series/regras.js` | [IMP] [DADO] | `generator.js:12-17` (I-01, I-09) |
| `generator.js` → `especifico/`, `saude/`, `tecnica/` | [IMP] | `generator.js:18-20` (I-11, I-14, I-15) |
| `swimming.js` → `generator.js` (`strokeMeters`) | [IMP] | `swimming.js:4` (I-18) |
| Texto do card → relógio de saída do front | [FUN] | I-20 (F-10, F-11 🟡) |
| Banco | indireto, via `athlete.js` | `database/relationships.md` §3 |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Tempo da aula como unidade de volume | ADR-006 | 🟢 (motivo 🔴) |
| Valores provisórios a trocar pelos do treinador | ADR-005, `generator.js:6-11` | 🟢 (motivo declarado) |
| Regenerar tudo em vez de ajustar | ADR-008 | 🟢 (motivo 🔴) |
| Plano interno escondido | ADR-009 | 🟢 (motivo 🔴) |
| Sorteio com `random` injetável | ADR-014 | 🟢 (motivo 🔴) |
| Bibliotecas especializadas sobre o Geral | ADR-015 | 🟢 (motivo 🔴) |

## Estado Interno

Dentro de uma chamada (some ao fim): `recentes` (4 treinos), `bloqueadas`, `anterior`, `estadoTecnica`, `estadoEspecifico` (zerado a cada geração, E-02), contagem de semanas com A3 seguido (G-16). Persistido: o `plano` de cada treino (`trainings.plan`). 🟢

## Observabilidade

Não há logs nem métricas no gerador. A resposta da rota informa `trainings` e `replaced`. 🟢

## Riscos e Lacunas

- 🟡 G-01: possível acúmulo do fator de volume entre gerações (lógica lida, não executada).
- 🟡 G-14: técnica e feedback usam só os 10 últimos treinos.
- 🔴 L-01, L-02, L-03 (`questions.md`) · L-31 (feedback, em `execucao-feedback-e-testes/`) · L-24 (lesões, em `perfil-e-capacidade-do-nadador/`) · G-20 (velocidade de 25" na T ou na R).
