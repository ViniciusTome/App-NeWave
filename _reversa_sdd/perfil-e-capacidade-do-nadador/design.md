# Perfil e capacidade do nadador, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P4 §1-8 e P1 §3, P6c §3, `data-dictionary.md` §1, §12 e §16, `flowcharts/perfil-atleta.md`, `database/`
> Os algoritmos completos **não são copiados**: cada seção aponta para o texto aprovado.

## Interface

**Rotas** (contrato central em `openapi/newave-api.yaml`, a gerar):

| Método | Caminho | Entrada | Saída | Status codes |
|--------|---------|---------|-------|--------------|
| GET | `/api/athlete-profile` | sessão | `{ profile \| null, time400 \| null, level \| null, tempos \| null }` (`data-dictionary.md` §12.1) | 200, 401 🟢 · outros 🟡 (não listados no P4) |
| PUT | `/api/athlete-profile` | campos da anamnese (§12.2); a tela não manda `?today=` (U-09) | mesmo formato do GET | 200, 401 🟢 · código do erro de validação 🟡 (não registrado no P4) |

**Funções** 🟢:

| Símbolo | Assinatura | Retorno | Observação |
|---------|-----------|---------|------------|
| `computeLevel` | `(profile, time400)` 🟡 assinatura exata não registrada | `{ level, returning, recemIntermediario, nivelAntesDaParada }` | `athlete.js:56-83` |
| `time400Of` | `(userId)` 🟡 | `{ hundredths, source, date } \| null` | `athlete.js:398-409` |
| `profileResponse` | `(userId)` 🟡 | resposta do GET | `athlete.js:398-423` |
| `prepareAthlete` | `(athlete)` 🟡 | atleta com `tabela`, `teste400`, `aulaMinutos` | `generator.js:1379-1389` |
| `inConditioning` | `(athlete)` 🟡 | bool (sem parar < 400 pelo início da faixa) | `generator.js:1541-1542` |
| `trainingDates` | `(hoje, dias, total)` | datas cujo dia da semana está em `trainingDays` | `generator.js:1040-1048` |
| `podeUsarEspecifico` | `(athlete, prova)` 🟡 | `{ ok, motivo }` (fim da faixa) | `especifico/index.js:32-41` |

Constantes: `OPTIONS`, `POINTS` (`athlete.js:12-83`, junto com `computeLevel`), `DEFAULT_400` (`generator.js:23`), `SEM_PARAR` (`generator.js:41`), `NADA_SEM_PARAR_ATE` (`especifico/index.js:25`), `SWIMS_UP_TO` (`src/utils/athlete.js:109`), `MUDAM_O_TREINO` (`AnamnesisForm:30-40`).

## Fluxo Principal

**Leitura do perfil** 🟢
1. `profileOf` lê `athlete_profiles`.
2. `time400Of` escolhe o tempo: teste real → teste "anamnese" → `reported_400_hundredths` (P4 §4).
3. `computeLevel` soma os pontos, divide pelo máximo (9 ou 13), aplica os cortes 0,35/0,70, as travas, a descida por `mais_6m` e o recém-intermediário (P1 §3.2; fluxograma §1).
4. Com tempo, `timeTable` monta a tabela de tempos; a resposta junta perfil, tempo, nível e tabela.

**Gravação da anamnese** 🟢 (fluxograma §2)
1. Valida cada campo (§12.2); `pe_de_pato_peito` é descartado.
2. `upsert` em `athlete_profiles`.
3. Se `reported400Hundredths` veio e é diferente do anterior: `INSERT tests` com `origin = 'anamnese'` e data de hoje, e `refreshTimesFor` reescreve saídas, ritmos e velocidade dos treinos montados (séries iguais).
4. Caso contrário, os treinos montados não mudam (A-05).

**Na geração** 🟢: `periodizationInput` repassa perfil, nível e `time400`; `prepareAthlete` usa o `DEFAULT_400` do nível quando não há tempo e limita o iniciante a 50 min; `trainingDates` tira as datas dos dias marcados; o nº de dias marcados vira "treinos por semana".

## Fluxos Alternativos

- **Edição pela tela "Editar respostas"** (`AnamnesisForm:222-261`): mudou um dos 9 campos e há treinos agendados → aviso → `PUT` → `POST /api/trainings/generate`, sem nova preparação; o início do ATR se mantém (U-04, U-11). Sem treinos agendados, ou mudança só em lesões/400 m: só `PUT`. 🟢
- **1ª vez em "Gerar treinos" sem anamnese:** a tela pede a anamnese antes (P6c §5). 🟢
- **Sem tempo de 400 m:** `time400 = null`; nível pelo máximo 9; ritmos pelo `DEFAULT_400` do nível. 🟢
- **Tempo tirado da anamnese:** o teste "anamnese" continua e segue valendo (A-06). 🟢
- **Teste "anamnese" apagado:** limpa o `reported_400_hundredths` igual (L-R8); se sobrar tempo no perfil sem teste de 400 m, a migração do passo 5 recria o teste "anamnese" na próxima subida (D-06). 🟢 código · 🟡 quando acontece
- **Avançado voltando de parada** (`1_3m`, `4_6m`, `1_6m`, `mais_6m`): adaptação da borboleta por 30 ou 60 dias contados do 1º treino no app (A-02). 🟢 código · 🟡 efeito
- **Só nada crawl:** `bestStroke = null`; crawl nunca é "melhor estilo". 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| `athlete_profiles` → nível, gerador | [DADO] [FUN] | `findProfile` (`database/relationships.md`) |
| `tests` (400 m, `origin`) → `time400Of` | [DADO] | RN-03; L-R8 (ligação pelo valor, sem chave) |
| Nível → estrutura, descanso, intensidades, faltas | [FUN] | `gerador-de-treinos/`, `regras-de-montagem/` (M-07) |
| Faixa sem parar (início) → condicionamento, filtro de séries, nado contínuo, descanso mínimo | [FUN] | P4 §5; M-08 |
| Faixa sem parar (fim) → elegibilidade do Específico | [FUN] | `modelo-especifico/` (RN-13, E-07) |
| `trainingDays` → datas, treinos por semana | [FUN] | `periodizacao-atr/` (recuperação antes da R), `execucao-feedback-e-testes/` (faltas) |
| Opções do front ↔ opções do servidor | [FUN-INF] | A-08 (convenção, sem fonte única) |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Nível calculado, nunca perguntado nem gravado | `profileResponse` | 🟢 (motivo 🔴) |
| Pontuação como "regra inicial, para ser ajustada pelo treinador" | comentário de `computeLevel` (P1 §3.2) | 🟢 texto · 🔴 L-04 |
| `DEFAULT_400` e recém-intermediário marcados PROVISÓRIO | ADR-005; `domain.md` §3 | 🟢 (valores 🔴 L-04) |
| Tempo informado também gravado como teste | L-R8 | 🟢 (motivo 🔴) |
| Listas de opções duplicadas front × servidor | A-08 | 🟢 |

## Estado Interno

Nenhum estado em memória. O perfil fica em `athlete_profiles` (uma linha por usuário); o tempo informado fica também em `tests`. Nível, readaptação e condicionamento são **derivados** a cada leitura (`state-machines.md`, DT-04). A readaptação não tem data de início nem de fim (A-01). 🟢

## Observabilidade

Nenhum log. O atleta vê o nível ("em readaptação", quando for o caso) e o tempo no Perfil. 🟢

## Riscos e Lacunas

- 🔴 L-04, L-21, L-22, L-23, L-24, L-37 (`questions.md`).
- 🟡 A-02: efeito da adaptação contada desde o 1º treino, lido no código e não executado.
- 🟡 D-06: quando o tempo informado volta como teste na subida.
- 🟡 Assinaturas exatas e códigos de erro das rotas não estão nos artefatos aprovados; ficam para o OpenAPI, sem nova leitura de código nesta feature.
