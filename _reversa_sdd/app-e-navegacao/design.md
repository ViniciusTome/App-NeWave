# App e navegação, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P6c §1-2; `architecture.md`; `c4-containers.md`; `c4-components.md`; `data-dictionary.md` §16

## Interface

Sem rota de API própria; consome todas as rotas (mapa tela × rota em P6c §2; contrato em `openapi/newave-api.yaml`). Rotas de tela em P6c §1. 🟢

| Item | Contrato | Onde |
|------|----------|------|
| `api(caminho, opções)` | `fetch('/api' + caminho)`, `credentials: 'same-origin'`, JSON só com corpo | `services/api.js` |
| `ApiError` | `{ message, status (0 = sem conexão), code }` | `services/api.js:1` |
| Eventos | `newave:trainings-changed`, `athlete-changed`, `account-changed` | `services/api.js:39-47` |
| `AuthContext` | `data-dictionary.md` §16 | `contexts/AuthProvider.jsx` |

## Fluxo Principal

`main.jsx` → (produção) registra `sw.js` → `App.jsx` → `ProtectedRoute` confere a sessão → tela → chamadas à API → eventos recarregam as telas afetadas. 🟢 (`flowcharts/frontend.md`)

## Fluxos Alternativos

- Sem sessão: redireciona ao login. 🟢
- Sem internet: telas do cache, API falha (`ApiError` status 0). 🟢
- Sessão vencida no meio do uso: erro na tela (U-07, `conta-e-autenticacao/`). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| Front → servidor | [HTTP] único canal | AR-01 |
| Regras recalculadas no front ↔ servidor | [FUN-INF] | AR-04; I-41 (🟡) |
| Proxy do Vite (dev/preview) | [HTTP] | C-03 |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| PWA sem cache da API | ADR-013 | 🟢 |
| "Hoje" vem do aparelho | ADR-010 | 🟢 |
| Sem biblioteca de estado (contexto + eventos) | P6c §1 | 🟢 (motivo 🔴) |

## Estado Interno

`AuthContext` em memória; `localStorage` só para `newave:nao-avisar-gerar` e a explicação da nota; Cache Storage do PWA. 🟢

## Observabilidade

Nenhuma telemetria. 🟢

## Riscos e Lacunas

- 🔴 L-45, L-46 (`questions.md`); L-40 (`conta-e-autenticacao/`).
- 🟡 AR-04 (divergência), U-09 (efeito por rota), comportamento do login com sessão já aberta.
