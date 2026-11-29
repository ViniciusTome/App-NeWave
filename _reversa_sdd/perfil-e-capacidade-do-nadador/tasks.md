# Perfil e capacidade do nadador, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P4, do P1 e do `modules.json`; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Tabelas `athlete_profiles` e `tests` (`database/data-dictionary.md` §6 e `tests`)
- [ ] Usuário autenticado (`conta-e-autenticacao/`)
- [ ] `timeTable` para a tabela de tempos (`regras-de-montagem/`)

## Tarefas

- [ ] T-01, Opções e validação da anamnese (`OPTIONS`; listas sem repetidos e na ordem; `bestStroke` entre BO/CO/PE marcados; lesões ≤ 500; 400 m de 3' a 30'; `pe_de_pato_peito` descartado; `1_6m` só leitura)
  - Origem no legado: `server/athlete.js:12-55` 🟡 (fim aproximado), `:87-265`
  - Critério de pronto: `data-dictionary.md` §12.2
  - Confiança: 🟢

- [ ] T-02, Pontos e cortes do nível (sem parar 0–6, experiência 0–3, 400 m 0–4; máximo 9 ou 13; 0,35 e 0,70) · o tempo pode baixar o nível: manter como está · ver A-04
  - Origem no legado: `server/athlete.js:36-83`
  - Critério de pronto: exemplo de P4 §3 (8/9 avançado → 9/13 intermediário)
  - Confiança: 🟢

- [ ] T-03, Travas e readaptação (`ate_50`/`50_100` iniciante; `100_200`/`200_400` ≤ intermediário; `mais_6m` −1 nível com `nivelAntesDaParada`) · readaptação sem prazo: manter como está · ver A-01, A-10
  - Origem no legado: `server/athlete.js:56-83`
  - Critério de pronto: `flowcharts/perfil-atleta.md` §1
  - Confiança: 🟢

- [ ] T-04, Recém-intermediário (razão < 0,525, antes da descida por parada; PROVISÓRIO)
  - Origem no legado: `server/athlete.js:79`
  - Critério de pronto: avançado que desce por `mais_6m` com razão ≥ 0,525 não é recém-intermediário
  - Confiança: 🟢

- [ ] T-05, `time400Of`: teste real > teste "anamnese" > perfil (data nula) · teste antigo vence o informado novo, e tirar o tempo não o tira: manter como está · ver A-06
  - Origem no legado: `server/athlete.js:398-409`
  - Critério de pronto: P4 §4
  - Confiança: 🟢

- [ ] T-06, Gravação da anamnese: `upsert`; tempo diferente do anterior → `INSERT tests (origin = 'anamnese', data de hoje)` + `refreshTimesFor` (só textos) · o resto não refaz os treinos: manter como está · ver A-05
  - Origem no legado: `server/athlete.js:637-664`
  - Critério de pronto: `flowcharts/perfil-atleta.md` §2
  - Confiança: 🟢

- [ ] T-07, `GET /api/athlete-profile` (`profileResponse`: perfil, tempo, nível, tabela)
  - Origem no legado: `server/athlete.js:398-423`, `:631-707`
  - Critério de pronto: `data-dictionary.md` §12.1
  - Confiança: 🟢

- [ ] T-08, `DEFAULT_400` por nível sem tempo (9'00" / 7'00" / 5'30", PROVISÓRIO) e limite de 50 min do iniciante (`aulaMinutos` guarda o original)
  - Origem no legado: `server/generator.js:23`, `:1379-1389`
  - Critério de pronto: P4 §3; `data-dictionary.md` §1
  - Confiança: 🟢

- [ ] T-09, Duas leituras da faixa "nada sem parar": início (`SEM_PARAR`, `inConditioning`) e fim (`NADA_SEM_PARAR_ATE`, `SWIMS_UP_TO`) · manter como está · ver A-03
  - Origem no legado: `server/generator.js:41-43, 1541-1542`; `server/especifico/index.js:25-41`; `src/utils/athlete.js:109`
  - Critério de pronto: tabela de `flowcharts/perfil-atleta.md` §3
  - Confiança: 🟢

- [ ] T-10, Dias de treino: `trainingDates` e nº de dias como treinos por semana (≤ 2, > 3, ≤ 3)
  - Origem no legado: `server/generator.js:1040-1048`
  - Critério de pronto: P4 §6
  - Confiança: 🟢

- [ ] T-11, Adaptação da borboleta do avançado voltando de parada (30 ou 60 dias) contada do 1º treino no app · manter como está · ver A-02
  - Origem no legado: `server/generator.js:313-328`; `inicioDosTreinos` em `periodizationInput`
  - Critério de pronto: P4 §2 (linha `recentBreak`), A-02
  - Confiança: 🟢 código · 🟡 efeito

- [ ] T-12, Tela "Editar respostas": aviso quando muda um dos 9 campos de `MUDAM_O_TREINO` com treinos agendados; `PUT` → `POST /api/trainings/generate` sem nova preparação · ver U-11, U-04
  - Origem no legado: `src/components/GenerateTrainings/AnamnesisForm.jsx:30-40, 222-261`
  - Critério de pronto: `data-dictionary.md` §16; P6c §3, caminho 3
  - Confiança: 🟢

- [ ] T-13, Textos e opções do front (rótulos, "Ainda sem tempo…", Medley marca os 4 estilos) · texto divergente e listas duplicadas: manter como estão · ver A-07, A-08
  - Origem no legado: `src/utils/athlete.js` (`:208`), `src/utils/race.js`
  - Critério de pronto: P4 §2 e §7
  - Confiança: 🟢

- [ ] T-14, Lesões e nascimento guardados, sem uso no nível nem no gerador · manter como está · ver G-21, C-10
  - Origem no legado: `athlete_profiles.injuries`; `users.birth_date` (gravado em `conta-e-autenticacao/`)
  - Critério de pronto: nenhuma leitura fora da validação e da persistência (P1 G-21; P6b §7)
  - Confiança: 🟢

- [ ] T-15, Migrações de valores antigos a cada subida (`ate_100` → `50_100`; `100_400` → `200_400`; tempo do perfil sem teste → teste "anamnese") · ver D-06
  - Origem no legado: `server/db.js:147-153` e passo 11 das migrações
  - Critério de pronto: `database/business-rules.md` (passos 5 e 11)
  - Confiança: 🟢 código · 🟡 quando acontece

## Tarefas de Teste

- [ ] TT-01, Nível com e sem tempo de 400 m (8/9 → 9/13; comportamento atual, A-04)
- [ ] TT-02, Travas por faixa e descida por `mais_6m`, sem prazo (comportamento atual, A-01)
- [ ] TT-03, Ordem do `time400Of` e tempo tirado que continua valendo (comportamento atual, A-06)
- [ ] TT-04, `200_400`: condicionamento no gerador e apto ao Específico de 400 m (comportamento atual, A-03)
- [ ] TT-05, Edição só de lesões não regenera; edição de dias com treinos agendados regenera sem mover o início do ATR (U-11, U-04)
- [ ] TT-06, Validação dos campos (§12.2)

## Ordem Sugerida

1. T-01, T-06, T-07 (gravação e leitura) → depende de `conta-e-autenticacao/`.
2. T-02 a T-05 (nível e tempo).
3. T-08 a T-11 (o que o gerador lê) → junto com `gerador-de-treinos/` T-01 e T-02.
4. T-12, T-13 (tela).
5. T-14, T-15 (registros e migração).

## Lacunas Pendentes (🔴)

L-04, L-21, L-22, L-23, L-24, L-37 (ver `questions.md`).
