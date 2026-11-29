# Treino de saúde, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P2b. **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Gerador Geral (`gerador-de-treinos/`)
- [ ] Preparação com objetivo e mistura (`competicoes-e-preparacoes/`)

## Tarefas

- [ ] T-01, Carga e validação do módulo na 1ª geração
  - Origem no legado: `server/saude/index.js:13`; `generator.js:1053-1068`
  - Critério de pronto: P2b §2
  - Confiança: 🟢

- [ ] T-02, `isHealthDay` (saúde, misto por dias ou sequência C/S)
  - Origem no legado: `server/generator.js:1486-1494, 1891`
  - Critério de pronto: P2b §3; P4 §7
  - Confiança: 🟢

- [ ] T-03, `aplicarSaude` em 7 passos · séries A3 na etapa sem A3: manter como está · ver S-02; técnica do solto perdida: manter · ver S-01; material só na nota: manter · ver S-03
  - Origem no legado: `server/saude/index.js:82-182`
  - Critério de pronto: P2b §5.2
  - Confiança: 🟢

- [ ] T-04, Tempo e metros das séries · ver S-04
  - Origem no legado: `segundosDaSerie`, `metrosDaSerie`
  - Critério de pronto: P2b §5.3
  - Confiança: 🟢

- [ ] T-05, `fatorDeSaude` e nado contínuo do nível
  - Origem no legado: `server/generator.js:1808-1824, 1936`
  - Critério de pronto: P2b §5.4
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Dia de saúde no misto (dias e alternância)
- [ ] TT-02, A3 do dia seguinte bloqueado depois de série intensiva (comportamento atual, S-02)
- [ ] TT-03, Velocidade mantida em ~5% dos treinos (sorteio)

## Ordem Sugerida

1. T-01, T-02.
2. T-03, T-04, T-05.

## Lacunas Pendentes (🔴)

L-12 (ver `questions.md`) · L-15 (compartilhada).
