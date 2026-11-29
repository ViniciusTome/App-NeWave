# ADR-009: Plano interno no banco, escondido do atleta

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** cada treino gerado guarda um `plan` (JSON) com etapa, fase, intensidade, esforço esperado, fator da principal, montagem das partes e dados do teste. As rotas não o devolvem; só a rota da periodização expõe alguns campos (`fase`, `etapa`, `nomeDaEtapa`, `intensidade`, `diaDeTeste`).

**Evidências 🟢:** `athlete.js:714`, "O plano interno fica só no banco: o atleta não recebe"; `db.js:136-137`, "o plano interno do treino gerado (esforço esperado, fase...), que o atleta não vê".

**Motivo declarado:** 🔴 **não declarado** (o texto diz que fica escondido, não por quê).

**Consequências registradas:** D-09 (JSON sem validação no banco), L-R7 e L-R9 (vínculos dentro do JSON), treinos sem `plan` fora do feedback.

**Confiança:** decisão 🟢 · motivo 🔴
