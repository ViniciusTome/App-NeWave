# ADR-005: Valores provisórios do autor, a trocar pelos do treinador

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o gerador funciona com valores marcados `PROVISÓRIO` (tempo de 400 m padrão, ritmo da principal e do solto, fatia de cada parte, meio das faixas de descanso e de intervalo, classificação de intensidades). A lista está em `domain.md` §3.

**Motivo declarado 🟢 (citação):** `generator.js:6-11`, "Tudo que está marcado com PROVISÓRIO é estimativa minha, para o gerador já funcionar, e vai ser trocado pelos critérios do treinador: o tempo de cada série (ritmo por intensidade); quanto do tempo de aula vai para cada parte; intensidade e fase da temporada das séries principais (ainda ignoradas); o valor usado dentro das faixas de descanso (o meio da faixa)."

**Observação 🟢:** parte dessa lista já mudou desde o comentário. A intensidade e as fases **são** aplicadas hoje (G-05, DT-01). O comentário não foi atualizado.

**Não declarado 🔴:** quais valores o treinador já validou. Isso fica para a comparação metodológica.

**Consequências registradas:** M-01, M-02, M-14, G-12 · lacunas L-01, L-04, L-25, L-27, L-28.

**Confiança:** decisão 🟢 · motivo 🟢 (declarado) · situação atual de cada valor 🔴
