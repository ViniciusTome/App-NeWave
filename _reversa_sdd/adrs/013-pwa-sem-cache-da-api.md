# ADR-013: PWA com a API fora do cache

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o app é instalável (manifesto e `sw.js`). O service worker guarda as telas e os arquivos do build, nunca as chamadas `/api/`. Só é registrado no build de produção. A versão muda pelo nome do cache.

**Motivo declarado 🟢 (citações):**
- `sw.js:3-6`: "As chamadas da API (/api/...) vão sempre para a internet: treinos e tempos precisam estar atualizados. O resto do app […] fica guardado no aparelho e abre mais rápido; sem internet, abre a última versão guardada."
- `main.jsx:13-14`: "só na versão publicada (no `npm run dev` o service worker atrapalharia as atualizações enquanto se programa)".
- README: "Para lançar uma versão nova: mude `version` no `package.json` e o `CACHE` em `public/sw.js`".

**Consequências registradas:** sem uso offline dos treinos (consequência direta da decisão, 🟢); nenhum achado de defeito.

**Confiança:** decisão 🟢 · motivo 🟢 (declarado)
