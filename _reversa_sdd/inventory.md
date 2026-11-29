# Inventário — App-NeWave

> Gerado pelo **Scout** (Reversa) em 2026-11-27 · Nível de documentação: **completo**
> Raiz analisada: `App-NeWave-main/` (somente leitura)
> Escala: 🟢 CONFIRMED · 🟡 INFERRED · 🔴 GAP

---

## 1. Visão geral

🟢 **NeWave** (`package.json` → `name: "newave"`, `version: "0.6.5"`) é um aplicativo web/PWA de planejamento e acompanhamento de treinos de natação. Ele gera treinos automaticamente a partir da anamnese do atleta, da prova alvo e de uma biblioteca de séries em JSON.

| Camada | Tecnologia | Pasta |
|---|---|---|
| Front-end (SPA + PWA) | React 19.2 · React Router 7.9 · CSS Modules · Vite 7.1 · React Compiler (babel) | `src/`, `public/`, `index.html` |
| Back-end (API JSON) | Node.js puro (`node:http`, `node:crypto`, `node:sqlite`), **sem dependências de runtime** | `server/` |
| Banco | SQLite nativo (`DatabaseSync`), modo WAL, `foreign_keys = ON` | `server/data/newave.db` |
| Conhecimento de treino | Biblioteca de séries e regras em JSON + JS | `server/series/`, `server/especifico/`, `server/saude/`, `server/tecnica/` |

🟢 Requisito de runtime: Node **≥ 22.13** (verificação em `server/index.js:4-10`, encerra o processo se for menor).

---

## 2. Contagem de arquivos (sem `node_modules`, `.claude`, `.agents`, `.reversa`)

Total: **221 arquivos**.

| Extensão | Qtde | Bytes | Observação |
|---|---:|---:|---|
| `.jsx` | 80 | 256 520 | Componentes e páginas React |
| `.js` | 45 | 712 032 | Back-end, utilitários e testes |
| `.css` | 54 | 88 838 | CSS Modules |
| `.json` | 17 | 241 205 | Biblioteca de séries, regras, glossário, manifest |
| `.md` | 5 | 107 959 | README, LEIAMEs, tabela de percentuais, CLAUDE.md |
| `.mjs` | 2 | 51 771 | Scripts de stress |
| `.svg` / `.png` | 7 / 5 | — | Ícones e logos |
| `.db` / `.db-wal` / `.db-shm` | 1 / 1 / 1 | ~5,2 MB | Banco local com dados reais/semente (**não aberto**) |

Linguagem principal: **JavaScript** (ESM, `"type": "module"`), incluindo JSX.

---

## 3. Estrutura de pastas

```
App-NeWave-main/
├── index.html                 # shell da SPA
├── vite.config.js             # React + React Compiler; proxy /api → 127.0.0.1:3001
├── eslint.config.js
├── package.json / package-lock.json (lockfileVersion 3)
├── docs/
│   └── tabela-de-percentuais.md        # tabela do treinador: tempos de 100% a 60%
├── public/
│   ├── manifest.webmanifest            # PWA
│   ├── sw.js                           # service worker, CACHE = 'newave-v0.6.5'
│   └── icons/ (4 png), favicon.svg, vite.svg
├── scripts/
│   ├── stress.mjs (42 KB)              # stress do gerador (23 menções a ATR)
│   └── stress-api.mjs
├── server/
│   ├── index.js                        # ENTRY back-end
│   ├── app.js                          # createApp, roteador central (tabela de rotas)
│   ├── http.js                         # JSON, cookies, HttpError
│   ├── db.js                           # esquema SQLite + migrações por ALTER TABLE
│   ├── security.js                     # scrypt, tokens, rate limit
│   ├── account.js                      # conta, senha, suporte
│   ├── google.js                       # verificação de ID token do Google
│   ├── mailer.js                       # "email" no console
│   ├── athlete.js (48 KB)              # anamnese, nível, competições, preparações, rota de geração
│   ├── swimming.js (21 KB)             # testes, treinos, periodização, resumo
│   ├── generator.js (125 KB) ★         # MOTOR DE GERAÇÃO (63 menções a ATR/fases)
│   ├── seed.js                         # dados de exemplo
│   ├── series/ ★                       # BIBLIOTECA DE SÉRIES "geral"
│   │   ├── index.js (20 KB)            # loadLibrary, describe, fitsSession, canSwimInStroke
│   │   ├── regras.js (67 KB)           # loadRules, timeTable, regras de montagem
│   │   ├── regras.json (25 KB)         # parâmetros das regras (25 menções a ATR)
│   │   ├── aquecimento.json · principal.json · velocidade.json
│   │   ├── perna.json · solto.json · soltura.json
│   │   └── LEIAME.md (68 KB)           # guia de cadastro e regras de montagem
│   ├── especifico/ ★                   # modelo "Específico" (prova alvo): index.js, regras.json, series.json
│   ├── saude/                          # objetivo saúde/emagrecimento: index.js, regras.json, series.json, LEIAME.md
│   ├── tecnica/                        # educativos: index.js, educativos.json (48 KB), regras.json, treinador.json
│   ├── data/                           # newave.db (+ -wal, -shm) — ignorado no git
│   └── *.test.js (12 arquivos)
└── src/
    ├── main.jsx                        # ENTRY front-end
    ├── App.jsx                         # rotas React Router
    ├── services/api.js                 # cliente HTTP da API
    ├── contexts/ (AuthProvider)        hooks/ (useAuth, useAccount)
    ├── data/glossario.json
    ├── utils/  athlete.js · periodization.js · race.js · seriesClock.js(+test) · terms.js · format.js · glossary.js
    ├── router/index.jsx                # arquivo VAZIO (0 bytes)
    ├── Pages/  (10 páginas)
    └── components/ (≈45 componentes; destaque: GenerateTrainings/, AnamnesisForm, Periodization/,
                    Training/, TrainingSummary/, Intensity/, Volume/, Clock/, Dashboard/, CompetitionCalendar/)
```

★ = áreas de prioridade máxima definidas pelo usuário (P1–P3).

---

## 4. Pontos de entrada

| Caminho | Tipo | Função |
|---|---|---|
| `server/index.js` | server_entry | Valida a versão do Node, **carrega e valida a biblioteca de séries e `regras.json` antes de subir** (sai com erro se houver série inválida), cria o app e escuta em `HOST:PORT` |
| `server/app.js` | app_factory | `createApp({ dbPath, secureCookies, appUrl, mailer, supportEmail, googleClientId })`, com a tabela de rotas em `app.js:396-433` |
| `src/main.jsx` → `src/App.jsx` | app_entry | SPA; rotas `/page/*` protegidas por `ProtectedRoute`, rotas `/auth/*` públicas |
| `public/sw.js` | service_worker | Cache do shell do app; `/api` sempre via rede |
| `server/seed.js` | script | `npm run seed -- email` (**escreve no banco: não será executado**) |
| `scripts/stress*.mjs` | script | Testes de carga (**não serão executados**) |

### Scripts do `package.json`

| Script | Comando | Efeito |
|---|---|---|
| `dev` | `vite` | Front-end em `:5173` |
| `server` | `node --watch server/index.js` | API em `127.0.0.1:3001` |
| `build` / `preview` | `vite build` / `vite preview` | Build de produção |
| `lint` | `eslint .` | Lint |
| `test:server` | `node --test` em 13 arquivos | Testes (back-end + `seriesClock`) |
| `seed` | `node server/seed.js` | Popula o banco |
| `stress` / `stress:api` | `node scripts/stress*.mjs` | Carga |

---

## 5. API (roteador central em `server/app.js:396-433`)

🟢 São 38 rotas, agrupadas pelo handler:

| Grupo | Rotas |
|---|---|
| Autenticação (`app.js`) | `POST /api/auth/register` · `login` · `logout` · `GET /api/auth/me` · `POST /api/auth/forgot-password` · `reset-password` · `GET /api/auth/config` · `POST /api/auth/google` · `POST /api/account/tutorial` |
| Conta (`account.js`) | `GET/PATCH/DELETE /api/account` · `POST /api/account/password` · `POST /api/support` |
| Natação (`swimming.js`) | `GET/POST /api/tests` · `DELETE /api/tests/:id` · `GET /api/trainings` · `/upcoming` · `/periodization` · `/pending` · `/summary` · `POST /api/trainings` · `/:id/missed` · `/:id/complete` |
| Atleta e geração (`athlete.js`) | `GET /api/feedback/rules` · **`POST /api/trainings/generate`** · `GET/PUT /api/athlete-profile` · `GET/POST /api/competitions` · `PATCH/DELETE /api/competitions/:id` · `POST /api/trainings/:id/planned-test` · `/:id/reschedule-test` · `GET/PATCH /api/preparations/current` · `POST /api/preparations` |

---

## 6. Grafo de dependências internas (back-end)

```
index.js ─► app.js ─► db.js, http.js, security.js, mailer.js, google.js
                  ├─► account.js
                  ├─► swimming.js ─► generator.js (strokeMeters)
                  ├─► athlete.js ─► generator.js ★ (generateTrainings, prepareAthlete, feedbackAdjustment,
                  │                lightenTraining, refreshTimes, seriesUsadas, testSeriesDistance, legacyFields)
                  │             ├─► series/regras.js (timeTable)
                  │             └─► especifico/index.js (MODELOS, podeUsarEspecifico, validarProvas, nomeDaProva)
                  ├─► series/index.js (loadLibrary)
                  └─► series/regras.js (loadRules)

generator.js ★ ─► series/index.js (canSwimInStroke, describe, fitsSession)
              ├─► series/regras.js
              ├─► especifico/index.js (aplicarEspecifico, loadEspecifico, textoDaSerie) ─► tecnica/index.js
              ├─► saude/index.js (aplicarSaude, loadSaude)
              └─► tecnica/index.js (estadoDaTecnica, loadTecnica, montarTecnica, parteDaTecnica)
```

🟡 INFERRED: `athlete.js` orquestra a geração (rota → perfil → `generateTrainings`), e `generator.js` compõe as quatro bibliotecas (geral, específico, saúde, técnica). Isso será confirmado pelo Arqueólogo.

---

## 7. Banco de dados (superficial: detalhe com o Data Master)

🟢 Esquema definido em `server/db.js`, com migrações incrementais via `PRAGMA table_info` + `ALTER TABLE ... ADD` (não há pasta de migrations).

Tabelas: `users`, `sessions`, `password_resets`, `tests`, `trainings`, `athlete_profiles`, `competitions`, `preparations`, `support_messages`.
Índices: `idx_sessions_user`, `idx_resets_user`, `idx_tests_user`, `idx_trainings_user`, `idx_competitions_user`, `idx_preparations_user`, `idx_users_google` (UNIQUE).

🟡 INFERRED: a biblioteca de séries **não fica no banco**, é lida de JSON no boot. O banco guarda o atleta, as preparações e os treinos já gerados. Por isso o Data Master participa principalmente pelo lado do **perfil/preparação → entrada do gerador** e **treinos gerados → saída persistida + feedback**.

---

## 8. Testes

🟢 Framework: **`node:test`** nativo. São 13 arquivos no `test:server`: `app`, `swimming`, `athlete`, `series`, `regras`, `generator` (95 KB), `tecnica`, `account`, `google`, `especifico`, `saude`, `resumo` e `src/utils/seriesClock`.
🟢 Não há testes de componentes React nem E2E.
🟡 Os testes `generator.test.js` + `regras.test.js` (≈140 KB juntos) são a especificação viva mais rica das regras de treino. Serão **lidos, não executados**.

---

## 9. Configuração, CI/CD e deploy

- 🟢 Variáveis de ambiente (todas opcionais): `PORT`, `HOST`, `DATABASE_PATH`, `APP_URL`, `SUPPORT_EMAIL`, `GOOGLE_CLIENT_ID`, `NODE_ENV`.
- 🟢 Não há `.env.example`, CI/CD (`.github/`), `Dockerfile` nem `docker-compose`.
- 🟢 Não há repositório git na cópia analisada, então não existe histórico para arqueologia.

---

## 10. Observações preliminares para as próximas fases

Estas observações são **pistas**, não conclusões. Serão verificadas pelo Arqueólogo e consolidadas pelo Revisor (P7).

| # | Observação | Status |
|---|---|---|
| O1 | O README diz que no gerador "a intensidade e as fases da temporada ainda não entram", mas `generator.js` tem 63 menções a ATR/fases e `series/regras.json` tem 25. O README parece desatualizado em relação ao código. | 🟡 INFERRED |
| O2 | O README descreve a versão do app como "0.2", enquanto `package.json` e `sw.js` estão em `0.6.5`. | 🟢 CONFIRMED (divergência de documento) |
| O3 | O README lista `src/router/` como "configuração de rotas", mas `src/router/index.jsx` está vazio. As rotas ficam em `App.jsx`. | 🟢 CONFIRMED |
| O4 | O README cita `src/assets/`, que não existe na cópia analisada. | 🟢 CONFIRMED |
| O5 | O README marca valores do gerador como "PROVISÓRIO" (tempo de série, divisão do tempo, descanso). É preciso localizar essas marcas no código. | 🔴 GAP |
| O6 | Há três famílias de regras (geral `series/`, `especifico/`, `saude/`) mais `tecnica/`. A precedência entre elas ainda é desconhecida. | 🔴 GAP |
| O7 | Rotas existentes no código e ausentes da tabela do README: `/api/trainings/periodization`, `/pending`, `/summary`, `/:id/missed`, `/api/feedback/rules`, `/api/competitions/:id`, `planned-test`, `reschedule-test`, `/api/auth/config`, `/api/auth/google`. Rota de tela `/page/glossario` também ausente. | 🟢 CONFIRMED |
