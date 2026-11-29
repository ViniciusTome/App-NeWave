# C4 nível 2: Containers

> Arquiteto (Reversa) · 2026-11-27 · fontes: `package.json`, `vite.config.js` (P6b), `index.js` (P6b), `sw.js` (P6c), `database/`
> Marcas de dependência: ver `architecture.md` §1.

```mermaid
flowchart LR
    subgraph Aparelho do atleta
        SPA["SPA React<br/>Vite build · React Router<br/>src/"]
        SW["Service worker<br/>public/sw.js<br/>cache newave-v0.6.5"]
        LS[("localStorage<br/>aviso de gerar, tema do relógio,<br/>explicação da nota")]
    end
    subgraph Máquina do servidor
        VP["Proxy do Vite<br/>dev e preview<br/>/api → 127.0.0.1:3001"]
        API["API Node<br/>server/index.js + app.js<br/>HOST 127.0.0.1 · PORT 3001"]
        FS[("Arquivos JSON<br/>series/ especifico/ saude/ tecnica/")]
        DB[("SQLite<br/>server/data/newave.db (WAL)")]
    end
    GI["Google Identity"]

    SPA -- "[HTTP] fetch /api, cookie same-origin" --> VP
    VP -- "[HTTP]" --> API
    SW -. "intercepta GET de telas e /assets; ignora /api" .- SPA
    SPA -- "[DADO]" --> LS
    API -- "[DADO] SQL síncrono" --> DB
    API -- "[DADO] readFileSync" --> FS
    SPA -- "[HTTP] script GSI" --> GI
    API -- "[HTTP] JWKS" --> GI
```

| Container | Tecnologia | Responsabilidade | Evidência | Confiança |
|---|---|---|---|---|
| SPA | React 19, Vite 7, React Router 7, CSS Modules | telas, sessão no `AuthContext`, chamadas à API | `package.json`; P6c §1 | 🟢 |
| Service worker | Cache Storage | abrir as telas sem internet; nunca guarda `/api` | `sw.js:29-59`; ADR-013 | 🟢 (só no build de produção) |
| localStorage | navegador | só conveniências do aparelho ("Não avisar novamente" e outras) | `TrainingButton:9`; P6a | 🟢 |
| Proxy do Vite | Vite dev/preview | repassa `/api` ao servidor | `vite.config.js:15-23` | 🟢 · em produção 🔴 L-35 |
| API Node | Node ≥ 22.13, sem dependências | rotas, conta, domínio, gerador | `index.js:4-10, 31-57` | 🟢 |
| Arquivos JSON | disco | catálogos de séries e regras | ADR-004 | 🟢 |
| SQLite | `node:sqlite` | todos os dados do atleta | `database/` | 🟢 |

**Como a produção é publicada:** 🔴 não há configuração de publicação no projeto (sem Dockerfile, compose, CI ou nuvem). O README pede "o front-end e a API no mesmo domínio" e HTTPS. Fica em L-35.
