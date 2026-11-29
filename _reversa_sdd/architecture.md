# Arquitetura: visão geral

> Arquiteto (Reversa) · 2026-11-27 · nível **completo**
> Fontes: artefatos aprovados (`inventory.md`, `dependencies.md`, `code-analysis.md` P1 a P6c, `database/`, `domain.md`, `state-machines.md`, `permissions.md`, `adrs/`, `flowcharts/`, `.reversa/context/`), mais `package.json` e as linhas de `import` do código, para confirmar dependências. Nada foi executado; o banco não foi aberto; nenhum módulo foi reanalisado.
> Escala: 🟢 confirmado pelo código · 🟡 efeito ou relação deduzidos, não testados · 🔴 depende de validação humana
> Este documento **descreve** a arquitetura atual. Não propõe mudanças nem decide arquitetura futura.

## 1. Tipos de dependência usados nesta documentação

Seguindo a orientação do usuário, toda relação é marcada com o tipo:

| Marca | Tipo | Como se comprova |
|---|---|---|
| **[IMP]** | técnica: importação de módulo | linha `import … from` no código 🟢 |
| **[HTTP]** | técnica: chamada pela API | `api('/…')` no front e rota em `app.js` 🟢 |
| **[DADO]** | técnica: leitura ou escrita de tabela ou arquivo | consulta SQL ou `readFileSync` 🟢 |
| **[INJ]** | técnica: função passada por parâmetro (injeção) | chamada em `app.js` 🟢 |
| **[EVT]** | técnica: evento de janela entre telas | `dispatchEvent` / `addEventListener` 🟢 |
| **[FUN]** | funcional / de negócio, **demonstrada pelo código** (uma regra que liga as duas coisas) | regra com evidência 🟢 |
| **[FUN-INF]** | funcional / de negócio **inferida**: não está demonstrada pelo código | 🟡, nunca apresentada como confirmada |

## 2. Visão em camadas 🟢

```mermaid
flowchart TB
    subgraph Navegador
        SW[Service worker<br/>public/sw.js]
        SPA[SPA React 19<br/>telas, AuthContext, api.js]
    end
    subgraph Servidor Node ≥ 22.13
        RT[Roteador e conta<br/>app.js · http.js · security.js · google.js · mailer.js]
        DOM[Domínio<br/>athlete.js · swimming.js · account.js]
        GEN[Gerador<br/>generator.js]
        LIB[Bibliotecas e regras<br/>series/ · especifico/ · saude/ · tecnica/ JSON + JS]
        DB[(SQLite<br/>server/data/newave.db)]
    end
    G[Google Identity]
    SPA -- "[HTTP] /api via proxy do Vite ou mesmo domínio" --> RT
    SW -. "cache das telas; /api fora do cache" .- SPA
    SPA -- "script GSI no navegador" --> G
    RT -- "[HTTP] chaves JWKS" --> G
    RT -- "[IMP]" --> DOM
    DOM -- "[IMP]" --> GEN
    GEN -- "[IMP]" --> LIB
    DOM -- "[DADO]" --> DB
    RT -- "[DADO]" --> DB
    LIB -- "[DADO] readFileSync" --> LIB
```

| Camada | Tecnologia | Evidência |
|---|---|---|
| Front | React `^19.2.0`, React DOM `^19.1.1`, React Router `^7.9.5`, Vite `^7.1.7`, React Compiler (babel), CSS Modules | `package.json` 🟢 |
| Servidor | Node puro: `node:http`, `node:crypto`, `node:sqlite`, `fetch`; nenhuma dependência de execução | `package.json` (só React em `dependencies`), ADR-001 🟢 |
| Banco | SQLite em arquivo, WAL, chaves estrangeiras | `db.js`, `database/` 🟢 |
| Regras e catálogos | JSON lidos do disco ao subir (geral) ou na 1ª geração (especializados) | ADR-004, E-11 🟢 |
| Versão do app | `0.6.5` (`package.json`) e cache `newave-v0.6.5` (`sw.js`); o README fala em "versão 0.2" | 🟢 (ver AR-08) |

## 3. Fluxo principal: do atleta ao treino gravado 🟢

1. **Tela** "Gerar treinos" (`TrainingButton` → `GenerateTrainings`) lê perfil, preparação e provas. [HTTP]
2. **Confirmar**: `POST /api/preparations` (nova linha em `preparations`) e depois `POST /api/trainings/generate`. [HTTP] (U-01)
3. **`athlete.generate`** → `buildPeriodization` → `periodizationInput` lê anamnese, testes, preparação, provas e histórico. [DADO]
4. **`generateTrainings`** (gerador) monta cada treino com a biblioteca geral, as regras e as bibliotecas especializadas. [IMP]
5. **Gravação**: apaga os não concluídos de hoje em diante e insere os novos com `parts` e `plan`. [DADO] (F-08, D-05)
6. **Telas** recarregam pelos eventos `newave:trainings-changed` e `newave:athlete-changed`. [EVT]

Os outros caminhos que regeneram estão em P6c §3 e no ADR-008.

## 4. Decisões arquiteturais (já registradas)

Os motivos e a confiança de cada decisão estão em `adrs/`. Aqui só o mapa:

| Área | ADR |
|---|---|
| Servidor sem dependências | 001 |
| SQLite e migrações a cada subida | 002 |
| Sessão e privacidade de contas | 003 |
| Regras em JSON validados | 004 |
| Valores provisórios do gerador | 005 |
| Tempo da aula como unidade de volume | 006 |
| Periodização ancorada na preparação | 007 |
| Regenerar em vez de ajustar | 008 |
| Plano interno escondido | 009 |
| "Hoje" do aparelho | 010 |
| Email adiado | 011 |
| Login com o Google | 012 |
| PWA sem cache da API | 013 |
| Sorteio aleatório | 014 |
| Bibliotecas especializadas sobre o Geral | 015 |

## 5. Estado em memória do processo 🟢

| Estado | Onde | Some ao reiniciar? |
|---|---|---|
| Limites de tentativas | `createRateLimiter` (`security.js:36`) | sim (C-04) |
| Chaves públicas do Google | `createGoogleKeys` (`google.js:13-25`) | sim (recarrega) |
| Biblioteca geral e `regras.json` | carregadas em `index.js` e de novo em `app.js` (B-12) | recarrega |
| Bibliotecas especializadas | carregadas na 1ª geração (E-11) | recarrega |
| Hash falso para igualar o tempo | `security.js:25` | recria |

## 6. Dívidas técnicas (só registro)

> **Nenhuma correção é proposta, e a ordem não é prioridade.** As prioridades são as que o usuário já deu em cada etapa.

| Tema | Achados existentes | Novos |
|---|---|---|
| Regra ou parâmetro duplicado em vários lugares | F-12, A-08, M-14, D-14 | AR-04 |
| Validação parcial ou tardia | M-13, E-11, B-06, D-01 | — |
| Comentários e documentação desatualizados | G-05, G-19, E-12, DT-01, DT-02, M-06 | AR-08 |
| Migrações sem versão | D-06, D-07, D-08 | — |
| Estado só em memória | C-04 | AR-05 |
| Concentração de responsabilidades | — | AR-02, AR-03 |
| Áreas sem teste | C-01, C-03, C-05, C-09, F-11 (relógio) | AR-07 |
| Arquivos sem uso | U-12 (`router/index.jsx`), D-07 (`phone`), U-10 (rota sem tela) | — |
| Ferramentas que gravam no mesmo banco, não analisadas | — | AR-06 |

## 7. Achados do Arquiteto para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| AR-01 | **Front e servidor não compartilham código.** O front não importa nada de `server/`; a ligação é só [HTTP] por `services/api.js`. Por isso as listas de opções, limites e textos de regra existem nos dois lados (A-08, F-12, P-08, A-07). | 🟢 CONFIRMED (busca de `import` em `src/`) |
| AR-02 | **`athlete.js` concentra a orquestração do domínio**: anamnese, nível, provas, preparação, geração e todos os reprocessamentos. É o **único** módulo que importa o gerador para gerar (`athlete.js:5`). `swimming.js` não importa `athlete.js`: os efeitos de concluir, faltar e registrar tempo chegam a ele por funções **injetadas** em `app.js:374-382` ([INJ]). | 🟢 CONFIRMED |
| AR-03 | **O gerador depende diretamente de todas as bibliotecas** (`generator.js:12-20`: `series/`, `especifico/`, `saude/`, `tecnica/`), e o Específico importa a Técnica (`especifico/index.js:9`). Uma mudança em qualquer biblioteca passa pelo gerador. | 🟢 CONFIRMED |
| AR-04 | **O front recalcula informações de negócio a partir dos dados da API**: fase atual (`utils/periodization.js`), volume da semana e do mês (`Volume`), distribuição de intensidades (`Intensity`), bloqueio do Específico (`specificBlocker`) e validação de prova (`utils/race.js`). O servidor tem as regras originais. | 🟢 CONFIRMED (código) · 🟡 INFERRED (risco de divergência; P-07 e A-07 já mostram casos) |
| AR-05 | **O servidor guarda estado no processo** (§5) e usa uma conexão SQLite. Rodar mais de uma instância dividiria os limites de tentativas e o cache. | 🟢 CONFIRMED (estado) · 🟡 INFERRED (efeito com várias instâncias, não testado) |
| AR-06 | **`npm run seed`, `stress` e `stress:api`** (`package.json:13-15`) escrevem dados no banco. Pelas regras desta análise, `seed.js` e `scripts/` **não foram analisados**. | 🟢 CONFIRMED (scripts existem) · 🔴 GAP: L-46 |
| AR-07 | **Testes só no servidor**: o `test:server` roda 12 arquivos de `server/` e um utilitário do front (`seriesClock.test.js`). Não há teste de componente nem de tela. | 🟢 CONFIRMED (`package.json:12`) |
| AR-08 | **Três números de versão**: `package.json` 0.6.5, cache do service worker `newave-v0.6.5` e o README em "versão 0.2" (com o exemplo `newave-v0.3.0`). | 🟢 CONFIRMED (divergência de documentação) |

## 8. Lacuna nova (🔴)

- L-46: os scripts `seed`, `stress` e `stress:api` fazem parte do produto e devem ser documentados? Analisá-los exigiria autorização, porque eles escrevem no banco quando executados. (AR-06)

> **Aprovado por Vinicius em 2026-11-27 como documentação.** Isso **não** é aprovação de uma arquitetura futura nem validação das regras atuais do aplicativo. As relações inferidas ([FUN-INF]) continuam marcadas como tal. **Prioritários:** AR-01, AR-02, AR-04 e AR-07. **Prioridade secundária:** AR-03, AR-05 e AR-08. **Registrado sem prioridade:** AR-06. A lacuna L-46 continua aberta; os scripts `seed`, `stress` e `stress:api` não serão analisados nem executados sem autorização específica.

## 9. Documentos desta etapa

`c4-context.md` · `c4-containers.md` · `c4-components.md` · `erd-complete.md` · `traceability/spec-impact-matrix.md`
