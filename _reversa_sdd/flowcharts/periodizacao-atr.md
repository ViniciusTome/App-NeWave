# Fluxograma — Periodização ATR (P3)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P3**. O algoritmo de `planStages` está em `gerador-planStages.md`.

## 1. Âncora e ciclo de vida do período

```mermaid
flowchart TD
    A[buildPeriodization: Gerar treinos · feedback · troca de modelo · tempo removido] --> B[preparationResponse]
    B --> C{preparação ativa?<br/>sem prova: sempre · com prova: data ≥ hoje}
    C -- não --> D[inicio = hoje · fim = hoje + 55<br/>período móvel: ATR recomeça a cada geração · P-06b]
    C -- sim --> E[inicio = created_at da preparação]
    E --> F{competir com prova?}
    F -- sim --> G[fim = data da prova]
    F -- não --> H[fim = inicio + 55 dias<br/>depois disso: total 1 dia, fase presa em R · P-06a]
    D --> P
    G --> P
    H --> P[periodPhases inicio..fim<br/>planStages sobre o período INTEIRO]
    P --> Q[gera de hoje até min fim, hoje + 365]
    Q --> R[apaga os não feitos ≥ hoje e grava os novos]
    N[nova preparação: created_at novo] -.reinicia em A1 · P-09.-> E
```

## 2. Fase de cada dia no laço de `generateTrainings`

```mermaid
flowchart TD
    D[data] --> F[faseDe data → etapa]
    F --> S{dia de saúde?}
    S -- sim --> A2[acumulacao2 · nome Saúde / emagrecimento]
    S -- não --> C{condicionamento e sem prova<br/>e etapa T ou R?}
    C -- sim --> A2b[acumulacao2]
    C -- não --> E[etapa do plano]
    A2 --> EF
    A2b --> EF
    E --> EF[efeitos: tipos · semA3 · volume · descanso · foco · soRitmoLeve]
    EF --> V[volume: fixo ou 0,85→0,6 pelos treinos DESTA geração · P-02]
    V --> PI[× prova intermediária: até −12,5% nos 7 dias antes]
    EF --> T{1º dia de T nesta geração<br/>e testeNaTransicao?}
    T -- sim --> TT[dia de teste · P-01]
    T -- não --> M[montagem: Geral → Específico ou Saúde]
```

## 3. Casos de borda da divisão (calculados pelo código)

| Dias até a prova | Divisão |
|---|---|
| 6–12 | R (6–12 dias) |
| 13–20 | A1 (5–12) · R 8 |
| 30 | A1 23 · R 7 |
| 84 (iniciante 4x) | A1 25 · A2 24 · T1 21 · Rec 7 · R 7 |
| 84 (iniciante 3x) | A1 14 · A2 21 · A2 21 · T1 21 · R 7 |
| 84 (avançado 5x) | A1 28 · A2 21 · T1 21 · Rec 7 · R 7 |
| 56 sem prova | A1 28 · T1 21 · R 7 |
