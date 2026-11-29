# ADR-007: Periodização ancorada na preparação; uma preparação por geração

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:**
1. Cada "Gerar treinos" (e cada "Tornar prova alvo") grava uma **nova** preparação; a de maior `id` é a atual.
2. A periodização ATR vai do `created_at` da preparação ativa até a prova (ou 8 semanas), montada de trás para frente.
3. Consequência direta: cada geração recomeça a periodização no dia de hoje (P-09, confirmado no P6c).

**Texto do código sobre o "o quê" 🟢:**
- `db.js:110-111`: "Cada vez que o atleta gera treinos, ele escolhe o objetivo e a prova alvo (ou nenhuma prova). A mais recente é a preparação atual."
- `athlete.js:3`: "a prova alvo é escolhida a cada vez que ele gera treinos".
- `CompetitionCalendar:48`: "Trocar a prova alvo: nova preparação e a periodização refeita para o tempo que falta".

**Motivo declarado:** 🔴 **não declarado** para recomeçar a base quando a prova é a mesma ("Continuar com a prova atual"). Os textos acima descrevem a escolha da prova, não a intenção de reiniciar o ATR.

**Consequências registradas:** P-09, U-01, U-02, U-04, U-05, D-03, D-04, D-10, P-07 · lacunas L-19, L-38, L-39, L-41.

**Confiança:** decisão 🟢 · motivo 🔴 (não validado como correto, conforme a aprovação do P6c)
