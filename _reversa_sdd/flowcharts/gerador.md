# Fluxograma — Gerador de treinos (visão do módulo)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Detalhes por função: `gerador-generateTrainings.md`, `gerador-buildTraining.md`, `gerador-planStages.md`, `gerador-calculos.md`

## 1. Do clique em "Gerar treinos" ao banco

```mermaid
sequenceDiagram
    autonumber
    participant UI as Front (GenerateTrainings)
    participant API as athlete.js · generate
    participant IN as periodizationInput
    participant DB as SQLite
    participant GEN as generator.generateTrainings
    participant ESP as especifico / saude / tecnica

    UI->>API: POST /api/trainings/generate?today=AAAA-MM-DD
    API->>IN: buildPeriodization(userId, today)
    IN->>DB: anamnese, testes 400 m, preparação, competições, 10 últimos treinos feitos, próximo plano
    IN-->>API: { rules, library, athlete, historico, periodizacao, ... }
    API->>GEN: generateTrainings(entrada)
    loop cada dia de treino até o fim da preparação
        GEN->>GEN: etapa ATR do dia + efeitos + proibições
        GEN->>GEN: buildTraining (ou buildTestTraining)
        GEN->>ESP: aplicarEspecifico / aplicarSaude (se for o caso)
        GEN->>GEN: plano interno + memória de repetição
    end
    GEN-->>API: treinos[]
    API->>DB: BEGIN · DELETE futuros não concluídos · INSERT cada treino (parts, plan) · COMMIT
    API-->>UI: 201 { trainings (sem plano), replaced }
```

## 2. Camadas de decisão (como as funções se encaixam)

```mermaid
flowchart TD
    A["Anamnese + nível + tempo 400 m + preparação + histórico"] --> B["prepareAthlete<br/>tabela de tempos · limite de minutos do nível"]
    B --> C["feedbackAdjustment<br/>carga · foco · fatorPrincipal"]
    C --> D["periodPhases / planStages<br/>etapa ATR de cada dia"]
    D --> E{"Para cada data"}
    E --> F["Efeitos da etapa<br/>semA3 · descansoExtra · descansoMaior · volume · tipos · soLeve · foco"]
    F --> G["Proibições<br/>A3 seguido · carga pesada"]
    G --> H{"Dia de teste?"}
    H -- sim --> T["buildTestTraining<br/>aquecimento · 400 m · recuperação A1 c/PÉ · soltura"]
    H -- não --> I["buildTraining"]
    I --> I1["Estrutura do nível × duração da aula"]
    I1 --> I2["Orçamento de tempo por parte"]
    I2 --> I3["pickForPart → pickAmong<br/>filtra · ajusta (Nx) · variações · pontua · sorteia"]
    I3 --> I4["drawIntensities (principal)"]
    I4 --> I5["Estilos · materiais por série · intervalo"]
    I5 --> I6["renderPart → saídas / descansos → cardText"]
    I6 --> I7["Cortes por excesso de tempo"]
    T --> J
    I7 --> J{"Sobreposição?"}
    J -- "Específico + Transição/Realização" --> K["aplicarEspecifico"]
    J -- "Dia de saúde" --> L["aplicarSaude"]
    J -- não --> M["Treino do Geral"]
    K --> N["Pós: títulos · metros por estilo · plano interno"]
    L --> N
    M --> N
    N --> O["Atualiza bloqueadas, recentes e anterior (A3)"]
    O --> E
```

## 3. Ciclos de realimentação (depois da geração)

```mermaid
flowchart LR
    C1["Concluir treino<br/>nota 1-10 · motivo · nonstop"] --> R1["reformulateIfNeeded"]
    R1 -- "3 seguidos fora do esperado<br/>ou contínuo mudou" --> G["buildPeriodization<br/>(regenera os futuros)"]
    F1["Faltas"] --> R2["applyAbsenceRule → lightenTraining<br/>(só intensidades)"]
    T1["Novo teste de 400 m"] --> R3["refreshTimesFor → refreshTimes<br/>(só textos: cd e ritmo)"]
    M1["Troca Geral/Específico"] --> G
    P1["Não vai fazer o teste"] --> R4["generateTrainings dias=1, semTeste"]
    G -. "usa plano.fatorPrincipal como base<br/>(ver G-01)" .-> C1
```
