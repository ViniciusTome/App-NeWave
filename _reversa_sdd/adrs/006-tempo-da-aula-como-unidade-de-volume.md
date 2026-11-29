# ADR-006: O tempo da aula controla o volume

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o tamanho do treino é decidido pelo **tempo** (minutos da aula, menos pausas, dividido por pesos entre as partes), e não por uma meta de metros. Os metros saem das séries que cabem no tempo. O volume da etapa multiplica só o tempo da principal.

**Evidências 🟢:** `generator.js:32-35, 1078-1150, 1934-1941`; P1 §5; G-09.

**Motivo declarado:** 🔴 **não declarado.** A fatia de cada parte está marcada como provisória (ADR-005), mas o uso do tempo como unidade não é explicado.

**Consequências registradas:** G-08 (redução do treino menor que o percentual), G-09, M-02 (ter ou não o tempo de 400 m muda o tamanho), M-15 e DT-02 (duas principais) · L-01, L-02, L-28.

**Confiança:** decisão 🟢 · motivo 🔴
