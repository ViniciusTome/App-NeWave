# Fluxograma — Treinos e testes (P6a)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P6a**

## 1. Ciclo de vida de um treino

```mermaid
stateDiagram-v2
    [*] --> Agendado: geração · registro manual planned
    Agendado --> Concluido: Concluir treino (inclusive antes da data · F-02)
    Agendado --> Apagado: qualquer regeneração (F-08)
    Agendado --> SemResposta: a data passa
    SemResposta --> Concluido: Sim, fiz · Fiz em lote, sem nota (F-01)
    SemResposta --> Falta: Não fiz
    SemResposta --> Esquecido: mais de 21 dias (não pergunta mais · F-04)
    Falta --> Concluido: só pela API (F-03)
    Concluido --> [*]
    Apagado --> [*]
```

## 2. Concluir com feedback (`completeTraining` → `reformulateIfNeeded`)

```mermaid
flowchart TD
    A[POST complete: nota?, motivo?, nonstop?] --> V{nota ≥ 8 sem motivo?}
    V -- sim --> E400[400: conte o motivo]
    V -- não --> G[grava completed_at, nota, motivo, nonstop_ok]
    G --> Q{tem nota ou nonstop?}
    Q -- não --> FIM[fim: sem ajuste]
    Q -- sim --> H[10 últimos concluídos com plano, por data]
    H --> FA[feedbackAdjustment · P1 §8.1<br/>exige nota nos 3 últimos]
    FA --> C{carga ≠ 0?}
    C -- sim --> R[buildPeriodization: regenera tudo · F-07]
    C -- não --> CT{próximo tem nado contínuo e o passo mudou?}
    CT -- sim --> R
    CT -- não --> FIM
    R --> MSG[tela: ajustamos os próximos para você]
```

## 3. Falta (`missTraining` → `applyAbsenceRule`)

```mermaid
flowchart TD
    A[Não fiz] --> M[missed_at = agora · só data < hoje e não concluído]
    M --> D{dias de treino por semana ≤ 3?}
    D -- não --> FIM[nada]
    D -- sim --> S[conta faltas seguidas do mais recente para trás<br/>para no 1º que não é falta · F-04]
    S --> N{nível}
    N -- iniciante/intermediário --> N1{seguidas > 3?}
    N -- avançado --> N2{≥ 3 dias desde o último concluído?}
    N1 -- não --> FIM
    N2 -- não --> FIM
    N1 -- sim --> P
    N2 -- sim --> P{próximo já está maisLeve?}
    P -- sim --> FIM
    P -- não --> L[lightenTraining nos próximos 2 · avançado 1<br/>só intensidades · some na regeneração · F-06]
```

## 4. Teste de 400 m

```mermaid
flowchart TD
    T[POST tests 400 m] --> RF[refreshTimesFor: reescreve os textos]
    RF --> PT{teste planejado sem resposta? tipoDeTeste semTempo}
    PT -- não --> FIM[fim]
    PT -- sim --> TELA[Evolução dos tempos pergunta: vai fazer o teste?<br/>o cronômetro do card não pergunta · F-14]
    TELA -- sim --> OK[testeConfirmado]
    TELA -- não --> TR[generateTrainings dias 1, semTeste<br/>troca o dia por um treino normal da etapa]
    DEL[DELETE tests] --> RF2{ainda tem algum tempo?}
    RF2 -- sim --> RF
    RF2 -- não --> REG[buildPeriodization: volta ao planejamento sem tempos]
```

## 5. Relógio de saída: espera no fim da série (F-10)

| | Entre as repetições | Fim da série |
|---|---|---|
| Relógio (modo descanso) | descanso | **intervalo + descanso** |
| Relógio (modo a/c) | a/c | **a/c + intervalo** |
| Tempo estimado (`estimateSeconds`) | descanso | **intervalo no lugar do descanso** (`max(0, intervalo − descanso)` a mais) |
