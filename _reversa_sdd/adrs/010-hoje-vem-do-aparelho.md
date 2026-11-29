# ADR-010: O "hoje" vem do aparelho

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o front manda `?today=AAAA-MM-DD` (data local do aparelho); sem ele, o servidor usa a data UTC. As datas de treino e de prova são datas sem hora; os carimbos (`created_at`…) são UTC.

**Motivo declarado 🟢 (citações):** README, "O `today` é a data de hoje no aparelho do atleta, para o 'hoje' não mudar por causa do fuso; sem ele, vale a data do servidor (UTC)." · `swimming.js:36`, "'Hoje' no fuso do aparelho do atleta, enviado pelo front em ?today=AAAA-MM-DD."

**Consequências registradas:** F-15 (o "hoje" pode ser escolhido pelo cliente), U-09 (chamadas sem `today`), D-10 (dois relógios no início do ATR), A-12.

**Confiança:** decisão 🟢 · motivo 🟢 (declarado)
