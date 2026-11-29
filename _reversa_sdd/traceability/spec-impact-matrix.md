# Spec Impact Matrix

> Arquiteto (Reversa) · 2026-11-27 · fontes: linhas de `import`, consultas SQL, chamadas `api(...)`, `app.js` (injeções) e os achados aprovados
> **Como ler:** cada linha diz "mudar **X** afeta **Y**", com o **tipo** da dependência e a **evidência** que a sustenta.
> - Técnicas: **[IMP]** importação · **[INJ]** injeção · **[DADO]** tabela ou arquivo · **[HTTP]** chamada à API · **[EVT]** evento entre telas
> - Funcionais: **[FUN]** demonstrada pelo código (uma regra liga as duas coisas) · **[FUN-INF]** inferida, **não** demonstrada (🟡)
>
> A matriz não diz se o impacto é bom ou ruim, nem propõe mudanças.

## 1. Componentes

| Código | Componente |
|---|---|
| K01 | `server/series/regras.json` + `regras.js` (regras de montagem e periodização) |
| K02 | `server/series/*.json` + `index.js` (biblioteca geral) |
| K03 | `server/especifico/` |
| K04 | `server/saude/` |
| K05 | `server/tecnica/` |
| K06 | `server/generator.js` |
| K07 | `server/athlete.js` |
| K08 | `server/swimming.js` |
| K09 | `server/account.js` |
| K10 | `server/app.js` (roteador, conta, sessão, injeções) |
| K11 | `server/security.js` · `google.js` · `mailer.js` · `http.js` |
| K12 | `server/db.js` (esquema e migrações) |
| K13 | `src/services/api.js` |
| K14 | Gerar treinos (`TrainingButton`, `GenerateTrainings`, `AnamnesisForm`, `RaceFields`) |
| K15 | Perfil (`AthleteSummary`, `CompetitionCalendar`, `AccountForms`, `Profile`, `PersonalData`) |
| K16 | Início e treino (`Carousel`, `CompleteTraining`, `PendingTrainings`, `Clock`, `utils/seriesClock.js`) |
| K17 | Treinos (`TrainingPage`, `Periodization`, `CardsTraining`, `Volume`, `Intensity`, `utils/periodization.js`) |
| K18 | `src/utils/athlete.js` · `race.js` (listas e validações do front) |
| K19 | `AuthProvider` · `ProtectedRoute` |
| K20 | `public/sw.js` |

## 2. Visão resumida (quem afeta quem)

Legenda: **T** técnica confirmada · **F** funcional confirmada · **f** funcional inferida (🟡) · vazio = nenhuma relação encontrada

| X ↓ afeta → | K06 | K07 | K08 | K09 | K10 | K12 | K14 | K15 | K16 | K17 | K18 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| K01 regras | T F | T F | F | | T | | | | F | F | f |
| K02 biblioteca | T F | | | | T | | | | | | |
| K03 Específico | T F | T F | | | | | | f | | | f |
| K04 Saúde | T F | | | | | | | | | | |
| K05 Técnica | T F | | | | | | | | | | |
| K06 gerador | — | T F | T | | | | | | F | F | |
| K07 athlete | | — | F | | T | | F | F | F | F | |
| K08 swimming | | F | — | | T | | | | F | F | |
| K09 account | | | | — | T | | | F | | | |
| K10 app | T | T | T | T | — | T | F | F | F | F | |
| K12 db | | T | T | T | T | — | | | | | |
| K13 api.js | | | | | | | T | T | T | T | |
| K18 utils front | | | | | | | T | T | | T | — |

## 3. Relações com evidência

### 3.1 Regras e bibliotecas

| # | Mudar X | Afeta Y | Tipo | Evidência | Confiança |
|---|---|---|---|---|---|
| I-01 | K01 `regras.json` | K06 gerador (partes, descansos, ritmos, intensidades, etapas) | [IMP] [DADO] [FUN] | `generator.js:13-17` importa `regras.js`; P1, P5 | 🟢 |
| I-02 | K01 | K07 (feedback, faltas, teste na periodização, tabela de tempos) | [IMP] [FUN] | `athlete.js:6` (`timeTable`); `athlete.js:472-474, 616-628` | 🟢 |
| I-03 | K01 | K10 (`perguntarDosUltimosDias` passado ao `swimming`) | [IMP] [INJ] | `app.js:17, 372, 381` | 🟢 |
| I-04 | K01 | K08 (janela da pergunta de falta) | [FUN] via [INJ] | `app.js:381` | 🟢 |
| I-05 | K01 | K16 (explicação da nota usa `/feedback/rules`) | [HTTP] [FUN] | `CompleteTraining:82`; F-12 (o limite da tela não vem do JSON) | 🟢 |
| I-06 | K01 | K17 (tabela de tempos em `Times`) | [HTTP] [FUN] | `Times/index.jsx:17, 24` | 🟢 |
| I-07 | K01 | K18 (opções e textos do front) | [FUN-INF] | as listas do front são cópias por convenção (A-08, P-08) | 🟡 |
| I-08 | K01 ou K02 com erro | o servidor inteiro (não sobe) | [FUN] | `index.js:17-29` (fail fast) | 🟢 |
| I-09 | K02 biblioteca | K06 (séries disponíveis e adaptação) | [IMP] [DADO] | `generator.js:12`; P2 | 🟢 |
| I-10 | K02 (`id` de série) | "não repetir" com o histórico | [FUN] | B-08 (o `id` antigo deixa de bater) | 🟡 |
| I-11 | K03 Específico | K06 (principal na T/R, limite de metragem) | [IMP] [FUN] | `generator.js:18`; P2b | 🟢 |
| I-12 | K03 | K07 (elegibilidade e validação de provas) | [IMP] [FUN] | `athlete.js:7`; E-07 | 🟢 |
| I-13 | K03 | K15 e K18 (bloqueio do Específico na tela) | [FUN-INF] | `specificBlocker` no front repete o critério (P4, AR-04) | 🟡 |
| I-14 | K04 Saúde | K06 (dias de saúde) | [IMP] [FUN] | `generator.js:19`; P2b | 🟢 |
| I-15 | K05 Técnica | K06 e K03 (educativos e "Saídas e técnica") | [IMP] [FUN] | `generator.js:20`; `especifico/index.js:9`; E-01 | 🟢 |
| I-16 | K03, K04 ou K05 com erro | a 1ª geração de cada atleta (não o servidor) | [FUN] | E-11 | 🟢 |

### 3.2 Gerador e domínio

| # | Mudar X | Afeta Y | Tipo | Evidência | Confiança |
|---|---|---|---|---|---|
| I-17 | K06 gerador | K07 (todos os reprocessamentos) | [IMP] [FUN] | `athlete.js:5` (8 funções importadas) | 🟢 |
| I-18 | K06 (`strokeMeters`) | K08 (metros por estilo no Resumo) | [IMP] | `swimming.js:4` | 🟢 |
| I-19 | K06 (formato do `plan` e das `parts`) | K07, K08 e as telas que leem o `plan` exposto (K17) | [DADO] [FUN] | `database/relationships.md` L-R7, L-R9; D-09; P6a §14.3 | 🟢 |
| I-20 | K06 (texto do card) | K16 relógio de saída (lê o texto por regex) | [FUN] | `seriesClock.js`; F-10, F-11 | 🟢 (dependência) · 🟡 (formatos, F-11) |
| I-21 | K07 (preparação, `created_at`) | periodização de todos os treinos futuros | [DADO] [FUN] | `athlete.js:464`; P-09, U-01 | 🟢 |
| I-22 | K07 (`deleteUpcoming`) | treinos agendados à mão e o alívio por faltas | [DADO] [FUN] | `athlete.js:326-328`; F-06, F-08 | 🟢 |
| I-23 | K08 concluir/falta/teste | K07 (regenera, alivia, reescreve) | [INJ] [FUN] | `app.js:374-382` | 🟢 |
| I-24 | K08 (definição de falta) | Resumo do Desempenho e K09 (sequência do Perfil) | [FUN] (definições diferentes) | F-04, C-08, DT-04 | 🟢 |
| I-25 | K09 (exclusão) | todas as tabelas do atleta | [DADO] [FUN] | cascata (`database/relationships.md` §1) | 🟢 |

### 3.3 Servidor, banco e conta

| # | Mudar X | Afeta Y | Tipo | Evidência | Confiança |
|---|---|---|---|---|---|
| I-26 | K10 tabela de rotas | K13 e todas as telas | [HTTP] | `app.js:395-433`; `api(...)` em `src/` | 🟢 |
| I-27 | K10 sessão (cookie, validade) | K19 e toda rota protegida | [IMP] [FUN] | `requireUser`; C-05, U-07 | 🟢 |
| I-28 | K11 `security.js` (limites) | cadastro, login, reset, Google, senha, suporte | [IMP] | `app.js:18-25, 110-116`; `account.js:4, 43-44` | 🟢 |
| I-29 | K11 `google.js` | login com o Google | [IMP] | `app.js:15, 69` | 🟢 |
| I-30 | K11 `mailer.js` | "Esqueci a senha" e suporte | [IMP] [INJ] | `app.js:11, 65`; `index.js:48` | 🟢 |
| I-31 | K11 `http.js` (`readJson`, erros) | todas as rotas | [IMP] | `account.js:3`, `athlete.js:4`, `swimming.js:3` | 🟢 |
| I-32 | K12 esquema | K07, K08, K09, K10 (todas as consultas) | [DADO] | `app.js:2` (`openDatabase`); `database/` | 🟢 |
| I-33 | K12 migrações | bancos existentes a cada subida | [DADO] [FUN] | D-06, D-08 | 🟢 |

### 3.4 Front-end

| # | Mudar X | Afeta Y | Tipo | Evidência | Confiança |
|---|---|---|---|---|---|
| I-34 | K13 `api.js` | todas as telas | [IMP] | todos os componentes importam `api` | 🟢 |
| I-35 | K13 (eventos) | recarga entre K14, K15, K16, K17 | [EVT] | `api.js:39-48`; P6c §1 | 🟢 |
| I-36 | K14 (corpo de "Confirmar e gerar") | K07 preparação e periodização | [HTTP] [FUN] | `GenerateTrainings:105-114, 181-186`; U-01 | 🟢 |
| I-37 | K15 ("Tornar prova alvo", modelo, anamnese) | K07 preparação, modelo e regeneração | [HTTP] [FUN] | `CompetitionCalendar:59-60`; `AthleteSummary:29`; `AnamnesisForm:261`; U-03, U-04 | 🟢 |
| I-38 | K16 (concluir, "Fiz" em lote, falta) | K08 e, por injeção, K07 | [HTTP] [FUN] | `PendingTrainings:39-64`; F-01 | 🟢 |
| I-39 | K18 listas do front | K14, K15 (o que a tela aceita) | [IMP] | `GenerateTrainings:5-11`; `race.js:3` | 🟢 |
| I-40 | K18 listas do front | aceitação pelo servidor (K07) | [FUN-INF] | as listas não são compartilhadas (AR-01, A-08) | 🟡 |
| I-41 | K17 cálculos do front | o que o atleta vê sobre fases, volume e intensidade | [FUN-INF] | AR-04; P-07, P-08 | 🟡 |
| I-42 | K20 `sw.js` (`CACHE`) | atualização do app instalado | [FUN] | `sw.js:1-7, 21-27`; ADR-013 | 🟢 |

## 4. Observações

- Nenhuma relação [FUN-INF] foi usada como base de conclusão. Elas ficam para o Revisor confirmar ou descartar.
- Os scripts `seed` e `stress` não entram na matriz porque não foram analisados (AR-06, L-46).
