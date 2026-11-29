# ADR-001: Backend em Node puro, sem dependências

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o servidor usa só módulos nativos do Node (`node:http`, `node:crypto`, `node:sqlite`, `fetch`), sem framework nem bibliotecas. Roteamento por regex (`app.js:395-452`), JSON e cookies à mão (`http.js`), verificação do JWT do Google à mão (`google.js`). Exige Node ≥ 22.13 (`index.js:4-10`).

**Evidências 🟢:** README, "Backend em Node.js puro (`http`, `crypto` e `sqlite` nativos, sem dependências extras)"; `google.js:4`, "Sem bibliotecas: só node:crypto e fetch".

**Motivo declarado:** 🔴 **não declarado.** Os textos dizem *o que* foi feito, não *por quê*.

**Consequências registradas:** a verificação do Google e os limites de tentativas são código próprio (C-03, C-04); o roteamento tem 38 rotas numa tabela (P6b §1).

**Confiança:** decisão 🟢 · motivo 🔴
