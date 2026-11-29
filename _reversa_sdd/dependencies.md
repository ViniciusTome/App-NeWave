# Dependências — App-NeWave

> Gerado pelo **Scout** (Reversa) em 2026-11-27
> Fonte das versões instaladas: `node_modules/<pkg>/package.json` (lidos, sem executar `npm`)

## Gerenciador de pacotes

🟢 **npm** (`package-lock.json`, `lockfileVersion: 3`). Módulos ESM (`"type": "module"`).

## Runtime

| Item | Exigência | Fonte |
|---|---|---|
| Node.js | ≥ 22.13 (necessário para `node:sqlite` / `DatabaseSync`) | `server/index.js:4-10`, README |

## Dependências de produção (front-end)

| Pacote | Declarado | Instalado | Uso |
|---|---|---|---|
| `react` | ^19.2.0 | 19.2.0 | UI |
| `react-dom` | ^19.1.1 | 19.2.0 | Renderização |
| `react-router-dom` | ^7.9.5 | 7.9.5 (com `react-router` 7.9.5) | Rotas `/page/*` e `/auth/*` |

## Dependências de desenvolvimento

| Pacote | Declarado | Instalado | Uso |
|---|---|---|---|
| `vite` | ^7.1.7 | 7.1.12 | Dev server, build, proxy `/api` |
| `@vitejs/plugin-react` | ^5.0.4 | 5.1.0 | JSX/Fast Refresh |
| `babel-plugin-react-compiler` | ^19.1.0-rc.3 | 19.1.0-rc.3 | React Compiler (memoização automática) |
| `eslint` / `@eslint/js` | ^9.36.0 | 9.39.0 | Lint |
| `eslint-plugin-react-hooks` | ^5.2.0 | 5.2.0 | Lint |
| `eslint-plugin-react-refresh` | ^0.4.22 | 0.4.24 | Lint |
| `globals` | ^16.4.0 | 16.5.0 | Lint |
| `@types/react`, `@types/react-dom` | ^19.1.x | — | Tipagem para o editor (o projeto não usa TypeScript) |

## Back-end: somente módulos nativos do Node

🟢 O servidor **não tem dependências npm**. Usa apenas:

| Módulo | Uso |
|---|---|
| `node:http` | Servidor HTTP e roteador próprio |
| `node:crypto` | `scrypt`, tokens de sessão/reset, verificação de assinatura do Google |
| `node:sqlite` (`DatabaseSync`) | Banco |
| `node:fs`, `node:path`, `node:url` | Leitura dos JSON de séries/regras, caminhos |
| `node:test` | Testes |

## Integrações externas

| Serviço | Onde | Observação |
|---|---|---|
| Google Identity (ID token) | `server/google.js`, `src/components/GoogleButton` | Ativado só com `GOOGLE_CLIENT_ID`. 🟡 INFERRED: busca as chaves públicas do Google via HTTPS |
| E-mail | `server/mailer.js` | 🟢 Apenas console; não há provedor real |

🟢 Não há serviços de terceiros para pagamentos, analytics ou IA no código.
