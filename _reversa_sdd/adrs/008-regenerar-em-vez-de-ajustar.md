# ADR-008: Regenerar tudo em vez de ajustar só o necessário

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** quando algo muda (nova geração, feedback de 3 seguidos, nado contínuo que muda de passo, troca de modelo, anamnese com aviso, ficar sem tempo), o servidor chama `buildPeriodization`, que **apaga** todo treino não concluído de hoje em diante e gera de novo, sorteando outra vez as séries. Só o tempo novo de 400 m e o alívio por faltas reescrevem os treinos sem regenerar.

**Evidências 🟢:** `athlete.js:326-328, 534-556, 842-858`; comentário `athlete.js:325`, "Gerar treinos: os agendados que ainda não foram feitos são substituídos".

**Motivo declarado:** 🔴 **não declarado.**

**Consequências registradas:** F-06 (alívio perdido), F-07 (feedback refaz tudo), F-08 e U-08 (manuais apagados), D-05 (sem histórico), P-01, P-02, E-02, G-15, G-16 (contagens que recomeçam) · L-31, L-42.

**Confiança:** decisão 🟢 · motivo 🔴
