# Regras de montagem, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P5 e do P1; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] `regras.json` com as 34 seções (`data-dictionary.md` §13)
- [ ] Perfil, nível e tempo de 400 m (`perfil-e-capacidade-do-nadador/`)

## Tarefas

- [ ] T-01, `loadRules`/`validateRules` (17 seções; as outras 17 caem no padrão sem aviso) · manter como está · ver M-13
  - Origem no legado: `server/series/regras.js`; `server/index.js:25`
  - Critério de pronto: listas de P5 §2.1
  - Confiança: 🟢

- [ ] T-02, Constantes fora do JSON (`TEMPO_DAS_PARTES`, `ESFORCO_SOLTO`, ritmos da perna, tolerâncias, pontuação) · ver M-14
  - Origem no legado: `server/generator.js:23-43, 958-1035, 1177, 1258`
  - Critério de pronto: tabela de P5 §2.3
  - Confiança: 🟢

- [ ] T-03, Partes por nível e duração e divisão do tempo · Σ 150 com duas principais: manter como está · ver M-15, DT-02
  - Origem no legado: `regras.js → partsForLevel`; `generator.js:1078-1150`
  - Critério de pronto: tabela de P5 §3
  - Confiança: 🟢

- [ ] T-04, Quatro modelos de ritmo (`timeTable`/`repSeconds`, `paceFactor`, `bestTimeFor`, contínuo) · manter como está · ver M-01, M-03, M-05, M-06
  - Origem no legado: `regras.js:997-1033`; `generator.js:494-528`
  - Critério de pronto: exemplo de P5 §5
  - Confiança: 🟢

- [ ] T-05, Descanso (`blockRest`), saída (`saidaFor`), descanso sem tempos (`descansoFor`) · descanso do card × do tempo estimado: manter como está · ver M-07
  - Origem no legado: `generator.js:63, 120-299`
  - Critério de pronto: P1 §8.5-8.6; P5 §6.1-6.2
  - Confiança: 🟢

- [ ] T-06, Intervalo entre séries (só no card da principal) · ver M-09
  - Origem no legado: `regras.js → intervalBetweenSets`; `intervalText`
  - Critério de pronto: P1 §8.7; P5 §6.3
  - Confiança: 🟢

- [ ] T-07, AC por `acimaDoMelhor` (20/15/10/5 s em qualquer distância) · ver M-04
  - Origem no legado: `saidaFor` (`generator.js:120-299`)
  - Critério de pronto: tabela de P5 §6.4
  - Confiança: 🟢

- [ ] T-08, Intensidades da principal (escada, padrões, ritmo único; `hardestIntensity` PROVISÓRIO)
  - Origem no legado: `regras.js:1075, 1188`
  - Critério de pronto: P1 §8.8; P5 §7
  - Confiança: 🟢

- [ ] T-09, Texto do card (`cardText`, `renderPart`, `rhythmLabel`) · faixa do iniciante para o intermediário: manter como está · ver M-10
  - Origem no legado: `server/generator.js` 🟡 (linhas não registradas no P5)
  - Critério de pronto: P5 §7 (último item)
  - Confiança: 🟢 comportamento · 🟡 linhas

## Tarefas de Teste

- [ ] TT-01, Tabela de divisão por duração (P5 §3), inclusive 90' com Σ 150 (comportamento atual, M-15)
- [ ] TT-02, Exemplo de ritmos de P5 §5 nos quatro modelos (M-01)
- [ ] TT-03, AC de 50 m mais lento que o A1 (comportamento atual, M-04)
- [ ] TT-04, Seção não validada com nome errado usa o padrão (comportamento atual, M-13)

## Ordem Sugerida

1. T-01, T-02 (carga) → antes de `gerador-de-treinos/`.
2. T-03 a T-08 (cálculos).
3. T-09 (texto).

## Lacunas Pendentes (🔴)

L-25, L-26, L-27, L-28 (ver `questions.md`) · L-01, L-03 (`gerador-de-treinos/`) · L-22 (`perfil-e-capacidade-do-nadador/`).
