# Periodização ATR, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P3, do P1 e do `modules.json`; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] `regras.json → periodizacao` (`data-dictionary.md` §11.3)
- [ ] Tabelas `preparations` e `competitions` (`database/`)
- [ ] Nível e treinos por semana do atleta (`perfil-e-capacidade-do-nadador/`)

## Tarefas

- [ ] T-01, Âncora do período: `inicio = min(created_at da ativa, hoje)`, `fim` = prova ou `inicio + 55 dias`, `semProva`, `numeroInicial`, `provas` · início reiniciado a cada nova preparação: manter como está · ver P-09
  - Origem no legado: `server/athlete.js:461-504`
  - Critério de pronto: fórmulas de P3 §2
  - Confiança: 🟢

- [ ] T-02, `planStages` em oito passos (R → ciclo do nível → divisão → mínimos → 1º ciclo incompleto → nunca começa por T → nomes → distribuição das sobras)
  - Origem no legado: `server/generator.js:1611-1713`
  - Critério de pronto: os 8 cenários de P3 §3, inclusive os casos de borda de P-03 e P-04 (manter como estão)
  - Confiança: 🟢

- [ ] T-03, `standardStages` (sem prova: A1 → T1 → R por mínimos, ideais e máximos) · período < 34 dias = tudo R · ver P-13
  - Origem no legado: `server/generator.js:1717-1735`
  - Critério de pronto: 56 dias = 28 + 21 + 7
  - Confiança: 🟢

- [ ] T-04, `periodPhases` e `semanaDaFase` (blocos de 7 dias desde o início da etapa); `semanaDe` (segunda a domingo) · ver P-10
  - Origem no legado: `server/generator.js:1739-1775`
  - Critério de pronto: `data-dictionary.md` §11.2
  - Confiança: 🟢

- [ ] T-05, Efeitos de cada etapa no laço do gerador (matriz de P3 §4) e sobreposições (saúde, condicionamento sem prova)
  - Origem no legado: `server/generator.js:1886-1950`; `regras.json → periodizacao.etapas`
  - Critério de pronto: cada linha da matriz de P3 §4
  - Confiança: 🟢

- [ ] T-06, Volume da Realização pelos treinos desta geração · recomeça em 0,85 ao regenerar: manter como está · ver P-02
  - Origem no legado: `server/generator.js:1869-1875`
  - Critério de pronto: `0,85 − 0,25 × posição / (n − 1)`; um treino só: 0,6
  - Confiança: 🟢

- [ ] T-07, Redução antes de prova intermediária A/B
  - Origem no legado: `server/generator.js:1878-1883`; `regras.json → provaIntermediaria`
  - Critério de pronto: −12,5% no dia, em linha nos 7 dias antes
  - Confiança: 🟢

- [ ] T-08, Teste de 400 m no 1º dia de Transição da geração · pode remarcar ao regenerar: manter como está · ver P-01
  - Origem no legado: `server/generator.js:1944-1950`
  - Critério de pronto: só com `testeNaTransicao` (`data-dictionary.md` §11.1)
  - Confiança: 🟢

- [ ] T-09, Limite de 366 dias gerados · ver P-11
  - Origem no legado: `regras.json → periodizacao.maximoDeDias`
  - Critério de pronto: prova a 400 dias gera só 366
  - Confiança: 🟢

- [ ] T-10, Rota da periodização: todos os treinos do usuário, do mais antigo, até 500, com os campos do plano · ver P-07, D-11
  - Origem no legado: `server/swimming.js:212-214, 315-334`
  - Critério de pronto: `data-dictionary.md` §11.4 (caminho correto: `/api/trainings/periodization`)
  - Confiança: 🟢

- [ ] T-11, Tela: agrupar por fase, "Você está aqui", textos fixos de cada fase · textos divergentes: manter como estão · ver P-08
  - Origem no legado: `src/utils/periodization.js:66`; `src/components/Periodization/`; `Pages/TrainingPage`
  - Critério de pronto: P3 §7
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Os 8 cenários de divisão de P3 §3
- [ ] TT-02, Sem prova: 28 + 21 + 7
- [ ] TT-03, Nova preparação reinicia o ATR (comportamento atual, P-09)
- [ ] TT-04, Regeneração no meio da R volta a 0,85 (comportamento atual, P-02)
- [ ] TT-05, Prova intermediária B reduz 12,5% no dia
- [ ] TT-06, Rota limitada a 500 treinos (comportamento atual, P-07)

## Ordem Sugerida

1. T-01 (âncora) → depende de `competicoes-e-preparacoes/` (criação da preparação).
2. T-02 a T-04 (divisão e fases).
3. T-05 a T-09 (efeitos no gerador) → junto com `gerador-de-treinos/` T-04.
4. T-10, T-11 (exibição).

## Lacunas Pendentes (🔴)

L-16, L-17, L-18, L-19, L-20 (ver `questions.md`) · L-38 (em `competicoes-e-preparacoes/`) · P-05 (intenção da nomeação).
