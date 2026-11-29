# Gerador de treinos, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Faixas de linha montadas a partir do início das funções registradas em `modules.json` e no P1; o fim de cada faixa é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias nem correções. Onde o comportamento atual tem achado registrado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] `regras-de-montagem/` (parâmetros e funções de ritmo, descanso, saída e intensidade) disponível
- [ ] `biblioteca-de-series/` carregada e validada
- [ ] `periodizacao-atr/` (`planStages`, `periodPhases`) disponível
- [ ] Entrada do atleta conforme `data-dictionary.md` §1; tabelas em `database/`

## Tarefas

- [ ] T-01, Montar a entrada (`periodizationInput`): perfil, nível, `time400`, histórico de 10 com `plan`, fator do próximo, séries anteriores, início dos treinos e o objeto `periodizacao`
  - Origem no legado: `server/athlete.js:456-530`
  - Critério de pronto: campos idênticos à tabela de P1 §3.1
  - Confiança: 🟢

- [ ] T-02, Preparar o atleta: ritmo base (400/4/100 ou `DEFAULT_400`), tabela de tempos, aula limitada ao máximo do nível
  - Origem no legado: `server/generator.js:22-23, 1379-1389`
  - Critério de pronto: iniciante com aula de 60 min fica com 50 min
  - Confiança: 🟢

- [ ] T-03, Ajuste pelo feedback (carga, foco, fator 0,6–1,1; condicionamento 0,7 até 1,0; não ajustar duas vezes)
  - Origem no legado: `server/generator.js:1562-1590`
  - Critério de pronto: 3 notas ≥ 8 (avançado ≥ 9) → fator −0,1. Manter a base vinda do plano como está · ver G-01
  - Confiança: 🟢 (regra) · 🟡 (G-01)

- [ ] T-04, Laço por data: etapa, efeitos, proibições de A3, fator da principal, dia de teste, montagem, sobreposições, pós-processamento
  - Origem no legado: `server/generator.js:1777-2043`
  - Critério de pronto: comportamento de P1 §4.2 passo a passo
  - Confiança: 🟢

- [ ] T-05, Estrutura e divisão do tempo da sessão (pesos 15/12/5/50/12/6, 60 s por troca, principal com o resto real × fator)
  - Origem no legado: `server/generator.js:35, 1078-1150`
  - Critério de pronto: exemplo de P1 §5.2 (intermediário, 60 min) reproduzido. Com duas principais, manter Σ 150 · ver M-15, DT-02
  - Confiança: 🟢

- [ ] T-06, Ordem de escolha e cortes (técnica acima de 115%, perna/solto acima de 110%)
  - Origem no legado: `server/generator.js:1150-1263`
  - Critério de pronto: ordem de P1 §5.3
  - Confiança: 🟢

- [ ] T-07, Seleção de séries: filtros, `setOptions`, variações, pontuação e sorteio entre as 3 melhores, fallbacks; parte some se nada servir · ver G-17
  - Origem no legado: `server/generator.js:883-1035`
  - Critério de pronto: fórmulas de P1 §6.4
  - Confiança: 🟢

- [ ] T-08, Estimar o tempo da principal com A2 e sem material, sem recalcular depois · ver G-02
  - Origem no legado: `server/generator.js:494-528`
  - Critério de pronto: `minutos` do card igual à estimativa anterior ao sorteio
  - Confiança: 🟢

- [ ] T-09, Teste de 400 m (`buildTestTraining`) e nado contínuo (`testSeriesDistance`)
  - Origem no legado: `server/generator.js:1407-1540`
  - Critério de pronto: P1 §8.3 e RN-12
  - Confiança: 🟢

- [ ] T-10, Pós-processamento e plano interno (títulos, `extenso` na 1ª preparação, metros por estilo, `plano`)
  - Origem no legado: `server/generator.js` (fim de `generateTrainings`)
  - Critério de pronto: saída `{ date, title, partes, metros, minutos, plano }`
  - Confiança: 🟢

- [ ] T-11, Gravação (`buildPeriodization`): apagar não concluídos ≥ hoje, pular datas com treino concluído, inserir, transação · manter a exclusão como está · ver F-08, D-05
  - Origem no legado: `server/athlete.js:326-328, 384-388, 534-556`
  - Critério de pronto: `replaced` = nº de treinos apagados
  - Confiança: 🟢

- [ ] T-12, Funções de reprocessamento: `lightenTraining`, `refreshTimes`, `strokeMeters`, `legacyFields`, `seriesUsadas`
  - Origem no legado: `server/generator.js:1344-1400`; importadas em `athlete.js:5`, `swimming.js:4`
  - Critério de pronto: usadas pelos fluxos de `execucao-feedback-e-testes/`
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Geração completa com tempo e prova (Critério de Aceitação 1)
- [ ] TT-02, Atleta sem tempo: `DEFAULT_400`, descanso no card, sem AC
- [ ] TT-03, Acumulação sem A3; regra do A3 seguido
- [ ] TT-04, Sem anamnese → 409
- [ ] TT-05, Determinismo com `random` injetado (como em `generator.test.js`)
- [ ] TT-06, Parte sem série possível some (comportamento atual, G-17)

## Ordem Sugerida

1. T-01, T-02 (entrada) → depende de `perfil-e-capacidade-do-nadador/`.
2. T-05 a T-08 (sessão) → dependem de `regras-de-montagem/` e `biblioteca-de-series/`.
3. T-04 (laço) → depende de `periodizacao-atr/`.
4. T-03, T-09, T-10, T-11, T-12.

## Lacunas Pendentes (🔴)

L-01, L-02, L-03 (ver `questions.md`) · L-31 (feedback) · L-24 (lesões) · G-01 e G-20 (validar).
