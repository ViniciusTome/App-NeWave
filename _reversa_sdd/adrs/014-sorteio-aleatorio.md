# ADR-014: Sorteio com `Math.random`, injetável nos testes

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** a escolha entre as melhores séries, materiais, estilos e intensidades é sorteada. A função recebe `random` como parâmetro; em produção é `Math.random`, e os testes passam um gerador próprio.

**Evidências 🟢:** `generateTrainings(…, random, …)` (`modules.json`, gerador); G-18.

**Motivo declarado:** 🔴 **não declarado.** 🟡 O parâmetro injetável sugere a intenção de testar, mas isso não está escrito.

**Consequências registradas:** G-18 (a mesma entrada dá treinos diferentes); combinada com o ADR-008, cada regeneração sorteia de novo as séries futuras (F-07).

**Confiança:** decisão 🟢 · motivo 🔴 (inferência de testabilidade 🟡)
