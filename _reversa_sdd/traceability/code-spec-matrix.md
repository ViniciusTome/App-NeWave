# Matriz código × spec

> Redator (Reversa) · 2026-11-27 · fonte: `inventory.md` §3-4, `.reversa/context/surface.json`, seções "Rastreabilidade de Código" das 12 features. Nenhum código foi relido.
> Cobertura: 🟢 o arquivo é descrito por uma spec com evidência aprovada · 🟡 coberto só em parte ou por grupo (arquivos não enumerados nos artefatos) · n/a sem unit (candidato a análise adicional).
> Complementa `traceability/spec-impact-matrix.md` (I-01..I-42), que trata das dependências.

## Back-end

| Arquivo do legado | Unit correspondente | Cobertura |
|---------|---------------------|-----------|
| `server/index.js` | `conta-e-autenticacao/` (entrada, env), `regras-de-montagem/` (fail fast) | 🟢 |
| `server/app.js` | `conta-e-autenticacao/`; ligação [INJ] em `execucao-feedback-e-testes/`; rotas em `openapi/` | 🟢 |
| `server/http.js`, `security.js`, `google.js`, `mailer.js`, `account.js` | `conta-e-autenticacao/` | 🟢 |
| `server/db.js` | `database/` (Data Master); tabelas por feature | 🟢 |
| `server/athlete.js` | `perfil-e-capacidade-do-nadador/` (`:12-265`, `:398-423`, `:631-707`), `competicoes-e-preparacoes/` (`:322`, `:326-328`, `:390-392`, `:589-610`, `:860-946`), `periodizacao-atr/` (`:456-530`), `execucao-feedback-e-testes/` (`:532-858`), `gerador-de-treinos/` (`generate`) | 🟢 |
| `server/swimming.js` | `execucao-feedback-e-testes/`; `periodizacao-atr/` (`:212-214`, `:315-334`) | 🟢 |
| `server/generator.js` | `gerador-de-treinos/`; partes em `biblioteca-de-series/`, `periodizacao-atr/`, `regras-de-montagem/`, `modelo-especifico/`, `treino-de-saude/`, `tecnica-e-educativos/`, `perfil-e-capacidade-do-nadador/` | 🟢 |
| `server/series/index.js`, `*.json` (6), `LEIAME.md` | `biblioteca-de-series/` | 🟢 |
| `server/series/regras.js`, `regras.json` | `regras-de-montagem/`; partes em `biblioteca-de-series/`, `periodizacao-atr/` | 🟢 |
| `server/especifico/index.js`, `regras.json`, `series.json` | `modelo-especifico/` | 🟢 |
| `server/saude/index.js`, `regras.json`, `series.json`, `LEIAME.md` | `treino-de-saude/` | 🟢 |
| `server/tecnica/index.js`, `regras.json`, `educativos.json`, `treinador.json` | `tecnica-e-educativos/` | 🟢 |
| `server/generator.test.js`, `series.test.js`, `especifico.test.js`, `saude.test.js`, `tecnica.test.js`, `app.test.js`, `account.test.js`, `google.test.js` | unit do módulo testado (só pelos nomes) | 🟡 |
| demais `server/*.test.js` (12 no total) | não enumerados nos artefatos | 🟡 |
| `server/seed.js` | — (L-46) | n/a |
| `server/data/newave.db*` | — (banco não aberto; L-44) | n/a |

## Front-end

| Arquivo do legado | Unit correspondente | Cobertura |
|---------|---------------------|-----------|
| `src/main.jsx`, `src/App.jsx`, `src/router/index.jsx` | `app-e-navegacao/` | 🟢 |
| `src/services/api.js` | `app-e-navegacao/` | 🟢 |
| `src/contexts/AuthProvider.jsx`, `src/Pages/Login`, `RegisterPage` (+ Esqueci, Nova senha, Logout) | `conta-e-autenticacao/` | 🟢 |
| `src/hooks/` (`useAuth`, `useAccount`) | `conta-e-autenticacao/` (inferido pelo nome) | 🟡 |
| `src/components/GenerateTrainings/` (exceto `AnamnesisForm`), `CompetitionCalendar`, `AthleteSummary`, `TrainingButton` | `competicoes-e-preparacoes/` | 🟢 |
| `src/components/GenerateTrainings/AnamnesisForm.jsx`, `src/utils/athlete.js` | `perfil-e-capacidade-do-nadador/` | 🟢 |
| `src/utils/race.js` | `perfil-e-capacidade-do-nadador/`, `competicoes-e-preparacoes/` | 🟢 |
| `src/components/Periodization/`, `src/utils/periodization.js` | `periodizacao-atr/` | 🟢 |
| `src/components/Carousel`, `CompleteTraining`, `PendingTrainings`, `Clock/*`, `src/utils/seriesClock.js` (+ test) | `execucao-feedback-e-testes/` | 🟢 |
| `src/components/Aside`, `Dashboard`, `Volume`, `Intensity`, `Times`, `Profile`, `PersonalData`, `Payments`, `Support`, `Training/`, `TrainingSummary/`, `src/Pages/*` (10) | `app-e-navegacao/` (por grupo, P6c §2) | 🟡 |
| `src/utils/terms.js`, `format.js`, `glossary.js`, `src/data/glossario.json`, `GlossaryPage` | `app-e-navegacao/` (Glossário, só citado) | 🟡 |
| demais componentes (≈ 45 no total) e `*.css` (54) | não enumerados | n/a |

## Outros

| Arquivo do legado | Unit correspondente | Cobertura |
|---------|---------------------|-----------|
| `public/sw.js`, `public/manifest.webmanifest`, ícones | `app-e-navegacao/` | 🟢 |
| `package.json`, `vite.config.js` | `app-e-navegacao/` (versão, scripts), `conta-e-autenticacao/` (proxy, C-03) | 🟢 |
| `docs/tabela-de-percentuais.md` | `regras-de-montagem/` (M-06) | 🟢 |
| `README.md` | DT-01 (desatualizado); citado em várias units | 🟡 |
| `scripts/stress.mjs`, `scripts/stress-api.mjs` | — (L-46) | n/a |
| `index.html`, `eslint.config.js`, `package-lock.json` | — (configuração sem regra de negócio) | n/a |

## Cobertura estimada

Todos os arquivos com regra de negócio do back-end e os pontos de entrada estão ligados a uma unit 🟢. Ficam 🟡 os testes não enumerados, as telas descritas por grupo e o glossário. Ficam n/a os scripts que escrevem no banco (`seed`, `stress`; L-46), o banco, os estilos e a configuração de build. A estimativa é qualitativa: os artefatos não enumeram os 221 arquivos um a um, e não houve nova leitura para contá-los.
