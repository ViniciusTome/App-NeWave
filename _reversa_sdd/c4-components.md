# C4 nível 3: Componentes

> Arquiteto (Reversa) · 2026-11-27 · fontes: linhas de `import` do código, `app.js` (rotas e injeções), `modules.json`, P1 a P6c
> Marcas: **[IMP]** importação · **[INJ]** injeção · **[DADO]** tabela ou arquivo · **[HTTP]** · **[EVT]** · **[FUN]** funcional demonstrada · **[FUN-INF]** funcional inferida (🟡)

## 1. API Node

```mermaid
flowchart TB
    IDX["index.js<br/>entrada, fail fast"]
    APP["app.js<br/>roteador, cadastro, login,<br/>sessão, Google, reset"]
    HTTP["http.js<br/>JSON, cookies, erros"]
    SEC["security.js<br/>scrypt, tokens, limites"]
    GOO["google.js<br/>JWT RS256, JWKS"]
    MAIL["mailer.js<br/>console"]
    ACC["account.js<br/>Perfil, senha, suporte, exclusão"]
    SWM["swimming.js<br/>testes, treinos, falta, resumo"]
    ATH["athlete.js<br/>anamnese, nível, provas,<br/>preparação, geração, ajustes"]
    GEN["generator.js<br/>generateTrainings"]
    SER["series/index.js + regras.js<br/>biblioteca geral e regras"]
    ESP["especifico/"]
    SAU["saude/"]
    TEC["tecnica/"]
    DBJ["db.js<br/>esquema e migrações"]

    IDX -->|IMP| APP
    IDX -->|IMP| SER
    IDX -->|IMP| MAIL
    APP -->|IMP| DBJ
    APP -->|IMP| HTTP
    APP -->|IMP| SEC
    APP -->|IMP| GOO
    APP -->|IMP| MAIL
    APP -->|IMP| ACC
    APP -->|IMP| SWM
    APP -->|IMP| ATH
    APP -->|IMP| SER
    ACC -->|IMP| HTTP
    ACC -->|IMP| SEC
    SWM -->|IMP| HTTP
    SWM -->|"IMP (strokeMeters)"| GEN
    ATH -->|IMP| HTTP
    ATH -->|IMP| GEN
    ATH -->|"IMP (timeTable)"| SER
    ATH -->|"IMP (Específico)"| ESP
    GEN -->|IMP| SER
    GEN -->|IMP| ESP
    GEN -->|IMP| SAU
    GEN -->|IMP| TEC
    ESP -->|IMP| TEC
    SWM -. "INJ: onTrainingCompleted, onTimesChanged,<br/>plannedTest, onTrainingMissed (app.js:374-382)" .-> ATH
```

| Componente | Responsabilidade | Dados que usa [DADO] | Evidência |
|---|---|---|---|
| `index.js` | Node ≥ 22.13, valida biblioteca e regras, lê variáveis, sobe o servidor | JSON (validação) | P6b §1 🟢 |
| `app.js` | 38 rotas, conta e sessão, injeções entre módulos | `users`, `sessions`, `password_resets` | P6b 🟢 |
| `account.js` | Perfil, senha, suporte, exclusão | `users`, `sessions`, `trainings`, `support_messages` | P6b §7 🟢 |
| `swimming.js` | testes, treinos, falta, pendentes, resumo | `tests`, `trainings`, `athlete_profiles` | P6a 🟢 |
| `athlete.js` | anamnese, nível, provas, preparação, geração e ajustes | `athlete_profiles`, `tests`, `competitions`, `preparations`, `trainings` | P4, `database/relationships.md` §3 🟢 |
| `generator.js` | monta os treinos (sem acesso ao banco) | nenhum direto 🟢 | P1 |
| `series/` | carrega e valida a biblioteca e o `regras.json` | JSON | P2, P5 🟢 |
| `especifico/`, `saude/`, `tecnica/` | bibliotecas especializadas | JSON próprios | P2b 🟢 |
| `db.js` | abre o banco, cria e migra o esquema | todas as tabelas | Data Master 🟢 |

**Observação 🟢:** o gerador não acessa o banco. Toda a entrada chega pronta de `athlete.js` (`periodizationInput`), e a saída volta para `athlete.js` gravar.

## 2. SPA React

```mermaid
flowchart TB
    MAIN["main.jsx<br/>registra o SW (prod)"]
    APPF["App.jsx<br/>rotas"]
    AUTH["AuthProvider / authContext<br/>useAuth"]
    PR["ProtectedRoute + Tutorial"]
    API["services/api.js<br/>fetch /api, eventos"]
    GENUI["Gerar treinos<br/>TrainingButton, GenerateTrainings,<br/>AnamnesisForm, RaceFields"]
    PERF["Perfil<br/>Profile, AthleteSummary, CompetitionCalendar,<br/>PersonalData, AccountForms, Support"]
    HOME["Início<br/>Carousel, CompleteTraining, PendingTrainings,<br/>Dashboard, Clock"]
    TRN["Treinos<br/>Periodization, CardsTraining, Volume, Intensity, Times"]
    UT["utils/<br/>athlete, race, periodization, format,<br/>seriesClock, glossary, terms"]
    GL[("src/data/glossario.json")]

    MAIN -->|IMP| APPF
    APPF -->|IMP| AUTH
    APPF -->|IMP| PR
    AUTH -->|IMP| API
    GENUI -->|IMP| API
    PERF -->|IMP| API
    HOME -->|IMP| API
    TRN -->|IMP| API
    GENUI -->|IMP| UT
    PERF -->|IMP| UT
    HOME -->|IMP| UT
    TRN -->|IMP| UT
    UT -->|"IMP (glossary, terms)"| GL
    GENUI -. "EVT trainings-changed / athlete-changed" .-> HOME
    GENUI -. EVT .-> TRN
    PERF -. EVT .-> PERF
    HOME -. "EVT trainings-changed" .-> TRN
```

| Componente | Responsabilidade | Rotas [HTTP] | Evidência |
|---|---|---|---|
| `services/api.js` | única porta para a API; eventos entre telas | todas | P6c §1 🟢 |
| `AuthProvider` | sessão ao abrir, login, Google, logout, reset | `/auth/*` | P6c 🟢 |
| Gerar treinos | assistente; cria preparação e gera | preparations, generate, competitions, athlete-profile | P6c §3-5 🟢 |
| Perfil | preparação, modelo, provas, dados pessoais, conta | account, competitions, preparations/current, generate | P6c §2 🟢 |
| Início | carrossel, concluir, pendentes, tempos, histórico | upcoming, complete, pending, missed, tests, summary | P6a 🟢 |
| Treinos | fases, cartões, volume, intensidade, tempos | trainings/periodization, athlete-profile | P3, P6c 🟢 |
| `utils/` | listas de opções e cálculos do front | — | P4, P6c 🟢 (AR-04) |

## 3. Relações funcionais entre componentes

| De → Para | Relação | Tipo | Evidência | Confiança |
|---|---|---|---|---|
| Concluir treino (`swimming`) → regeneração (`athlete`) | nota de 3 seguidos muda a carga e refaz a periodização | [FUN] via [INJ] | `app.js:375`; `athlete.js:842-858` | 🟢 |
| Falta (`swimming`) → alívio (`athlete`) | faltas seguidas deixam os próximos mais leves | [FUN] via [INJ] | `app.js:380`; `athlete.js:730-765` | 🟢 |
| Teste de 400 m (`swimming`) → textos e nível (`athlete`) | tempo novo reescreve os treinos e muda o nível | [FUN] via [INJ] | `app.js:377`; `swimming.js:280-296` | 🟢 |
| Preparação → periodização → treinos | o `created_at` ancora o período | [FUN] | P-09, U-01 | 🟢 |
| Resumo do Desempenho ↔ regra de faltas | contam a falta de jeitos diferentes | [FUN] (divergente) | F-04, C-08, DT-04 | 🟢 |
| Telas de volume e intensidade ↔ regras do gerador | o front recalcula a partir do `plan` exposto | [FUN-INF] | AR-04 | 🟡 |
| Técnica ↔ histórico de 10 treinos | sequência pode recomeçar | [FUN-INF] | G-14 | 🟡 |
