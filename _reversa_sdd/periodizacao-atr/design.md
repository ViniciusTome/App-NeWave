# Periodização ATR, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P3 §1-7 e P1 §7, `data-dictionary.md` §11, `flowcharts/periodizacao-atr.md`, `flowcharts/gerador-planStages.md`, `state-machines.md` §3
> Os algoritmos completos **não são copiados**: cada seção aponta para o texto aprovado.
> **Nota de referência:** o P3 (§7) e o `data-dictionary.md` (§11.4) escrevem a rota como `GET /api/periodization`. O caminho na tabela de rotas é **`GET /api/trainings/periodization`** (`app.js:415`, P6b). Os documentos aprovados não foram alterados.

## Interface

**Rota** (contrato central em `openapi/newave-api.yaml`, a gerar):

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/trainings/periodization` | sem `?today=` na chamada da tela (U-09) | `{ trainings: [...campos públicos, periodizacao: { fase, etapa, nomeDaEtapa, intensidade, diaDeTeste } \| null, metros, minutos] }` | 200, 401 |

**Funções** 🟢:

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `planStages` | `(rules, total, level, treinosPorSemana, semProva)` | `[{ etapa, dias }]` | `generator.js:1611` |
| `standardStages` | `(rules, total, modelo)` | `[{ etapa, dias }]` | `generator.js:1717` (sem prova) |
| `periodPhases` | `(rules, inicio, fim, level, treinosPorSemana, semProva)` | `(date) => { etapa, nome, fase, semanaDaFase }` | `generator.js:1739` |
| `semanaDe` | `(iso)` | segunda-feira da semana | `generator.js:1771` |
| `volumeDaEtapa` / `volumeDaProva` | `(etapa, i)` / `(date)` | fator | `generator.js:1869, 1878` |
| `periodizationInput` | `(userId, today)` | entrada com `periodizacao` | `athlete.js:456` |
| `currentPhase` | `(trainings, today)` | fase ou `null` | `src/utils/periodization.js:66` |

Estruturas: entrada `periodizacao`, saídas e `regras.json → periodizacao` em `data-dictionary.md` §11.1 a §11.3.

## Fluxo Principal

1. `periodizationInput` calcula `inicio`, `fim`, `semProva`, `numeroInicial` e `provas` (P3 §2). 🟢
2. `periodPhases` chama `planStages` (com prova) ou `standardStages` (sem prova) com o total de dias do período. 🟢
3. `planStages` (P1 §7.2, oito passos): encaixa a R → volta pelo ciclo do nível pondo a recuperação depois de cada T → divide a 1ª Acumulação se o ciclo pedir → com período curto, tenta com os mínimos → o 1º ciclo incompleto vira Acumulação → nunca começa por T → nomeia A1/A2/T1/T2 → distribui os dias que sobram até os máximos. 🟢 Fluxograma: `flowcharts/gerador-planStages.md`.
4. No laço do gerador, cada data recebe a etapa e os efeitos da matriz de P3 §4, com as sobreposições (saúde → A2; condicionamento sem prova → A2 em T e R; prova intermediária → fator menor). 🟢
5. O teste de 400 m vai para o 1º dia de Transição da geração, se `testeNaTransicao` (RN-12). 🟢
6. O `plano` de cada treino guarda `fase`, `etapa`, `nomeDaEtapa`, `intensidade`, `diaDeTeste`. A rota de periodização expõe esses campos; a tela agrupa por fase e marca "Você está aqui" (P3 §7). 🟢

## Fluxos Alternativos

- **Nova preparação** ("Gerar treinos" ou "Tornar prova alvo"): o início vira hoje e o ATR recomeça (P-09, U-01). "Editar respostas" e "Modelo de treino" mantêm o início (U-04). 🟢
- **Período de 6 a 12 dias:** só Realização (P-03). 🟢
- **Período de 13 a 20 dias:** Acumulação abaixo do mínimo + R 8 (P-03). 🟢
- **Iniciante 3x/semana em 84 dias:** três Acumulações seguidas, sem recuperação (P-04). 🟢
- **Prova já passou ou sem preparação ativa:** início = hoje em toda geração (P-06). 🟢
- **Sem prova, depois de 55 dias:** fase presa na R (P-06). 🟢
- **Prova a mais de 366 dias:** a geração para nos 366 (P-11). 🟢
- **Sem prova, período < 34 dias:** tudo Realização; hoje inalcançável (P-13). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `regras.json → periodizacao` → `planStages`, efeitos | [DADO] [FUN] | P3 §1; I-01 |
| `preparations.created_at` → início do período | [DADO] [FUN] | `athlete.js:464`; I-21 |
| `competitions` (A/B no período) → volume | [DADO] [FUN] | `competitionsBetween`; L-R5 (lógica, sem chave) |
| Etapa → Específico, outras provas e técnica | [FUN] | matriz de P3 §4; `especifico/regras.json`, `tecnica/regras.json` |
| Etapa no `plano` → tela da periodização | [DADO] [HTTP] | I-19; P3 §7 |
| Cálculo de fase no front (`currentPhase`) ↔ regra do servidor | [FUN-INF] | AR-04, I-41 (🟡) |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Período ancorado na preparação; uma preparação por geração | ADR-007 | 🟢 (motivo 🔴) |
| ATR recalculado do zero a cada geração | P3 §2 | 🟢 (motivo 🔴) |
| Etapa calculada por data, não gravada como estado | `state-machines.md` §3 ([DERIV]) | 🟢 |
| Montagem de trás para frente a partir da prova | P1 §7.2 | 🟢 (motivo 🔴, L-20) |

## Estado Interno

Nenhum estado próprio entre chamadas. A etapa de cada treino fica gravada no `plano` (`trainings.plan`); o período é refeito a cada geração. As transições entre etapas são **conceituais** (`state-machines.md` §3): o código não "transita", ele dá a cada data a etapa do plano. 🟢

## Observabilidade

Nenhum log. A tela mostra as fases e os treinos de cada uma. 🟢

## Riscos e Lacunas

- 🔴 L-16 (P-01), L-17 (P-03), L-18 (P-06), L-19 (P-09), L-20 (metodologia), em `questions.md`.
- 🔴 P-05: intenção da nomeação das etapas.
- 🟡 P-01 e P-06: efeitos lidos no código, não executados.
- 🟡 G-01: possível acúmulo do fator de volume entre gerações (feature 1).
