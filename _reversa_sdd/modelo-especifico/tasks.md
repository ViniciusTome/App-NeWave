# Modelo Específico da prova, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P2b; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Gerador Geral (`gerador-de-treinos/`) e periodização (`periodizacao-atr/`)
- [ ] Preparação com `model` e competição alvo (`competicoes-e-preparacoes/`)

## Tarefas

- [ ] T-01, Elegibilidade (`podeUsarEspecifico`) e validação de provas · outras provas sem critério de distância: manter como está · ver E-07
  - Origem no legado: `server/especifico/index.js:25-41`; `server/athlete.js:594-600`
  - Critério de pronto: P2b §4.1
  - Confiança: 🟢

- [ ] T-02, Carga e validação na 1ª geração · ver E-11
  - Origem no legado: `especifico/index.js:105`; `generator.js:1053-1068`
  - Critério de pronto: P2b §2
  - Confiança: 🟢

- [ ] T-03, Fracionadas em RP
  - Origem no legado: `especifico/index.js:166` 🟡 (fim aproximado)
  - Critério de pronto: P2b §4.2
  - Confiança: 🟢

- [ ] T-04, Filtro, adaptação e ajuste de RP (descanso proporcional, limite por série, volume máximo) · descanso do RP substitui o escrito: manter como está · ver E-04
  - Origem no legado: `especifico/index.js:332-444`
  - Critério de pronto: passos 1-3 de P2b §4.3
  - Confiança: 🟢

- [ ] T-05, Proporção A3/A2/A1 da Transição · recomeça a cada geração: manter como está · ver E-02
  - Origem no legado: `especifico/index.js:307`
  - Critério de pronto: passo 4 de P2b §4.3
  - Confiança: 🟢

- [ ] T-06, Limite de metragem, versões curtas e tempo da aula · ver E-09, E-06
  - Origem no legado: `aplicarEspecifico`
  - Critério de pronto: passos 5 e 7 de P2b §4.3
  - Confiança: 🟢

- [ ] T-07, Escolha ponderada pelo volume e texto da principal · tempo estimado sem fator do estilo: manter como está · ver E-03, E-05
  - Origem no legado: `aplicarEspecifico`, `segundosDaRep`, `textoDaSerie`
  - Critério de pronto: passos 6 e 8; P2b §4.4
  - Confiança: 🟢

- [ ] T-08, "Saídas e técnica" sem regra por fase · ver E-01
  - Origem no legado: `complementar` (`especifico/index.js`)
  - Critério de pronto: passo 9 de P2b §4.3
  - Confiança: 🟢

- [ ] T-09, Outras provas na Transição (60/40) · modalidade herdada: manter como está · ver E-08
  - Origem no legado: `server/generator.js:798-865`
  - Critério de pronto: P2b §4.5
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Elegibilidade por faixa e meta (P2b §4.1)
- [ ] TT-02, Limite de 750 m na prova de 50 m (comportamento atual, E-09)
- [ ] TT-03, Proporção recomeça na regeneração (comportamento atual, E-02)
- [ ] TT-04, Educativo no "Saídas e técnica" da Realização (comportamento atual, E-01)

## Ordem Sugerida

1. T-01, T-02 → depois de `competicoes-e-preparacoes/`.
2. T-03 a T-07.
3. T-08 → junto com `tecnica-e-educativos/`; T-09.

## Lacunas Pendentes (🔴)

L-05, L-10, L-11 (ver `questions.md`) · L-15 (compartilhada) · L-22 (`perfil-e-capacidade-do-nadador/`).
