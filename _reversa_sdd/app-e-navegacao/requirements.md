# App e navegação

> Redator (Reversa) · 2026-11-27 · feature 12 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P6c §1-2 e §6 (aprovado); `data-dictionary.md` §16; `flowcharts/frontend.md`; `architecture.md`, `c4-containers.md`, `c4-components.md` (AR-01 a AR-08); `permissions.md` §4; ADR-010, ADR-013; DT-01, DT-03. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (já aprovada):** AR-01, AR-02, AR-04, AR-07 prioritários; AR-03, AR-05, AR-08 secundários; AR-06 sem prioridade; U-09, U-10 secundários; U-12, U-13 sem prioridade; DT-01 secundário; DT-03 sem prioridade. U-01 a U-08 e U-11 estão nas features donas.

## Visão Geral

Casca do aplicativo React/Vite: rotas de tela, proteção por sessão, cliente da API, atualização entre telas por eventos, PWA e as telas que não pertencem a outra feature (Início, Treinos, Desempenho, Perfil como contêiner, Glossário, Pagamentos). 🟢

## Responsabilidades

- Rotas abertas e protegidas (`App.jsx`, `ProtectedRoute`). 🟢
- Cliente da API (`services/api.js`, `ApiError`). 🟢
- Eventos `newave:*-changed` para recarregar telas. 🟢
- "Hoje" do aparelho em `?today=`. 🟢
- Service worker e cache das telas. 🟢
- Montar as telas com os componentes das features (tabela de P6c §2). 🟢

## Regras de Negócio

- Telas, componentes e rotas da API que cada uma chama: P6c §2. 🟢
- `/page/*` exige sessão; a sessão só é conferida ao abrir o app. 🟢 (`permissions.md` §4, U-07 em `conta-e-autenticacao/`)
- O login não redireciona quem já está logado. 🟡 (`permissions.md` §4)
- **Front e servidor não compartilham código**: listas, limites e textos existem nos dois lados. 🟢 (**AR-01**; A-07, A-08, F-12, P-08)
- **O front recalcula regras** (fase atual, volume, intensidades, bloqueio do Específico, validação de prova). 🟢 código · 🟡 risco de divergência (**AR-04**)
- Algumas chamadas não mandam `?today=` (periodização, concluir, `POST /tests`, `PUT /athlete-profile`). 🟢 chamadas · 🟡 efeito (U-09, D-10)
- `POST /api/trainings` não é usado por nenhuma tela. 🟢 (U-10)
- `src/router/index.jsx` está vazio. 🟢 (U-12)
- "Pagamentos" é só texto (plano gratuito). 🟢 (U-13)
- PWA: `/api/` nunca passa pelo cache; telas pela rede com a última guardada; `/assets/` guardado (cache `newave-v0.6.5`); SW só no build de produção. 🟢 (ADR-013)
- Três números de versão (0.6.5, `newave-v0.6.5`, README 0.2). 🟢 (AR-08)
- README desatualizado em pontos de regra. 🟢 (DT-01)
- Não há papel de treinador nem administrador. 🟢 (DT-03) · 🔴 L-45
- Testes só no servidor (+ `seriesClock.test.js`); nenhum teste de tela. 🟢 (**AR-07**)
- Scripts `seed`, `stress`, `stress:api` escrevem no banco e não foram analisados. 🟢 existem · 🔴 L-46 (AR-06)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Rotas abertas e protegidas | Must | P6c §1 🟢 |
| RF-02 | Cliente da API com `ApiError` | Must | `data-dictionary.md` §16 🟢 |
| RF-03 | Atualização entre telas por eventos | Should | Três eventos de §16 🟢 |
| RF-04 | Enviar "hoje" do aparelho | Must | `todayIso()` 🟢 · ver U-09 |
| RF-05 | PWA com cache das telas, sem cache da API | Should | `public/sw.js` 🟢 |
| RF-06 | Telas Início, Treinos, Desempenho, Perfil, Glossário | Must | P6c §2 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Stack | React (React Compiler), react-router-dom, Vite, CSS Modules; sem biblioteca de estado | P6c §1 | 🟢 |
| Offline | Telas da última visita sem internet; API sempre na rede | ADR-013 | 🟢 |
| Teste | Sem testes de componente/tela | AR-07 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um atleta com sessão válida
Quando ele abre /page/training
Então a tela chama GET /api/trainings/periodization e GET /api/athlete-profile

# Comportamento atual · ver U-09
Dado o atleta concluindo um treino perto da meia-noite
Então a chamada não manda ?today= e o servidor usa a data UTC

# Comportamento atual · ADR-013
Dado o app instalado e sem internet
Quando o atleta abre uma tela já visitada
Então a tela aparece, mas as chamadas /api/ falham
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01, RF-02, RF-04, RF-06 | Must | Base de todas as telas |
| RF-03, RF-05 | Should | Conveniência |

## Achados relacionados

- **Prioritários:** AR-01, AR-02, AR-04, AR-07.
- **Secundários:** AR-03, AR-05, AR-08, U-09, U-10, DT-01. **Sem prioridade:** AR-06, U-12, U-13, DT-03.
- Ligações: U-01 a U-05 (`competicoes-e-preparacoes/`), U-06, U-07 (`conta-e-autenticacao/`), U-11 (`perfil-e-capacidade-do-nadador/`), U-08 (`competicoes-e-preparacoes/`).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `src/main.jsx`, `src/App.jsx` | entrada e rotas | 🟢 |
| `src/router/index.jsx` | vazio (U-12) | 🟢 |
| `src/services/api.js` (`:1`, `:39-47`) | `api`, `ApiError`, eventos | 🟢 |
| `src/components/ProtectedRoute` 🟡 (caminho exato não registrado) | proteção | 🟢 |
| `src/Pages/*`, `src/components/Aside`, `Dashboard`, `Volume`, `Intensity`, `Times`, `Profile`, `PersonalData`, `Payments`, `Support`, `GlossaryPage` | telas | 🟢 |
| `public/sw.js`, manifesto | PWA | 🟢 |
| `package.json`, `vite.config.js` | scripts, versão, proxy | 🟢 |
