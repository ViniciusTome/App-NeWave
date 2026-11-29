# Fluxograma — Perfil do atleta (P4)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P4**

## 1. Nível (`computeLevel`, `athlete.js:56-83`)

```mermaid
flowchart TD
    A[anamnese + time400] --> P[pontos = sem parar 0-6 + experiência 0-3]
    P --> T{tem tempo de 400 m?}
    T -- sim --> T1[+ 0-4 pontos · máximo 13]
    T -- não --> T2[máximo 9]
    T1 --> R[razão = pontos / máximo]
    T2 --> R
    R --> N{razão}
    N -- "< 0,35" --> I[iniciante]
    N -- "< 0,70" --> M[intermediário]
    N -- "≥ 0,70" --> AV[avançado]
    I --> TR
    M --> TR
    AV --> TR{sem parar}
    TR -- "ate_50 / 50_100" --> TI[iniciante sempre]
    TR -- "100_200 / 200_400" --> TM[no máximo intermediário]
    TR -- outras --> PA
    TI --> PA
    TM --> PA{recentBreak = mais_6m?}
    PA -- sim --> DN[guarda nivelAntesDaParada · desce 1 · 'em readaptação' sem prazo A-01]
    PA -- não --> RI
    DN --> RI{intermediário e razão < 0,525?}
    RI -- sim --> RIM[recemIntermediario = true]
    RI -- não --> OUT[nível · recalculado a cada leitura, não guardado]
    RIM --> OUT
```

## 2. Tempo de 400 m (`time400Of`) e gravação da anamnese

```mermaid
flowchart TD
    S[PUT anamnese] --> V[validateProfile]
    V --> U[upsert athlete_profiles]
    U --> C{reported400 informado e diferente do anterior?}
    C -- sim --> I[INSERT tests origin=anamnese, data de hoje]
    I --> RF[refreshTimesFor: só os textos dos treinos montados]
    C -- não --> NADA[treinos montados não mudam · A-05<br/>tirar o tempo não apaga o teste · A-06]
    RF --> OUT[profileResponse]
    NADA --> OUT

    Q[time400Of] --> Q1{teste real?}
    Q1 -- sim --> R1[source teste]
    Q1 -- não --> Q2{tests origin=anamnese?}
    Q2 -- sim --> R2[source informado]
    Q2 -- não --> Q3{reported400 no perfil?}
    Q3 -- sim --> R3[source informado, date null]
    Q3 -- não --> R4[null → DEFAULT_400 do nível nas contas]
```

## 3. Leituras da faixa "nada sem parar"

| Faixa | `SEM_PARAR` (gerador: início) | `NADA_SEM_PARAR_ATE` (Específico: fim) | Nível |
|---|---|---|---|
| ate_50 | 50 | 50 | iniciante |
| 50_100 | 50 | 100 | iniciante |
| 100_200 | 100 · condicionamento | 200 | ≤ intermediário |
| 200_400 | 200 · condicionamento | 400 | ≤ intermediário |
| 400_1000 | 400 | 1 000 | livre |
| 1000_2000 | 1 000 | 2 000 | livre |
| mais_2000 | 2 000 | ∞ | livre |
