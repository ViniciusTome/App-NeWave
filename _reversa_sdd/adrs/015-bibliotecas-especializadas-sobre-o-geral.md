# ADR-015: Específico, Saúde e Técnica aplicados sobre o Geral

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o modelo Geral monta o treino inteiro; depois, o Específico (modelo `especifico`, com meta, na T/R) ou a Saúde (dia de saúde) **substituem** a principal e ajustam as outras partes; a Técnica é colocada dentro do Geral (aquecimento ou solto). Cada biblioteca tem os próprios JSON e regras.

**Evidências 🟢:** `generator.js:1958-1971`; P2b §3; `saude/LEIAME.md`.

**Motivo declarado:** 🔴 **não declarado** para a ordem de precedência nem para as bibliotecas não receberem as proibições de A3 do Geral.

**Consequências registradas:** G-07, S-01, S-02, E-01, E-02, E-06, E-11, T-03 · L-10, L-12.

**Confiança:** decisão 🟢 · motivo 🔴
