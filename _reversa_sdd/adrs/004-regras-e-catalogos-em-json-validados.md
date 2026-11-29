# ADR-004: Regras e catálogos em JSON, validados ao subir

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** as séries (`server/series/*.json`, `especifico/`, `saude/`, `tecnica/`) e boa parte dos parâmetros (`regras.json`) ficam em JSON, editáveis sem mexer no código. A biblioteca geral e o `regras.json` são validados ao subir o servidor; com erro, o servidor não sobe (fail fast). O LEIAME ensina a cadastrar séries.

**Motivo declarado 🟢 (parcial):** `index.js:17-18`, "Confere a biblioteca de séries e as regras […] antes de subir: se alguém digitou algo errado, o terminal mostra qual série e qual campo."

**Não declarado 🔴:** por que parte dos parâmetros ficou no código (M-14) e por que as bibliotecas especializadas são validadas só na primeira geração (E-11).

**Consequências registradas:** M-13 (17 de 34 seções não validadas), M-14 (parâmetros centrais só no código), E-11, B-06, B-12, F-12 (limite da nota em três lugares).

**Confiança:** decisão 🟢 · motivo 🟢 para o fail fast · 🔴 para as exceções
