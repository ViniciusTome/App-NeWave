# Técnica e educativos, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P2b. **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Gerador Geral e periodização (`gerador-de-treinos/`, `periodizacao-atr/`)

## Tarefas

- [ ] T-01, Carga, validação e `conteudosFora` · viradas descartadas: manter como está · ver achado T-02
  - Origem no legado: `server/tecnica/index.js:24-69`
  - Critério de pronto: P2b §2 e §6.1
  - Confiança: 🟢

- [ ] T-02, `parteDaTecnica` e `chanceNaFase`
  - Origem no legado: `server/tecnica/index.js:86-104`; `server/generator.js:1107-1122`
  - Critério de pronto: P2b §6.2
  - Confiança: 🟢

- [ ] T-03, `montarTecnica`: filtro `serve`, foco do dia, educativo, formato, tempo · "2+ níveis = todos": manter como está · ver achado T-01; peso do estilo da prova só no Específico: manter · ver achado T-03; fator 1,4: manter · ver achado T-04
  - Origem no legado: `server/tecnica/index.js`
  - Critério de pronto: P2b §6.3
  - Confiança: 🟢

- [ ] T-04, Registro em `plan.tecnica[]` e `estadoDaTecnica` pelos 10 últimos treinos · ver G-14
  - Origem no legado: `server/tecnica/index.js`; `periodizationInput`
  - Critério de pronto: `data-dictionary.md` §10
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Chance por nível × fase (tabela de P2b §6.2)
- [ ] TT-02, Educativo de 2 níveis chega ao iniciante (comportamento atual, achado T-01)
- [ ] TT-03, Nunca técnica no aquecimento e no solto ao mesmo tempo

## Ordem Sugerida

1. T-01 → T-02 → T-03 → T-04.

## Lacunas Pendentes (🔴)

L-13, L-14 (ver `questions.md`) · L-10 (`modelo-especifico/`).
