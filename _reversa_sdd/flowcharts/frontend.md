# Fluxograma: Front-end (P6c)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P6c**

## 1. Navegação e sessão

```mermaid
flowchart TD
    A[abre o app] --> M[GET /auth/me]
    M -- 200 --> U[usuário no AuthContext]
    M -- 401 --> N[sem usuário]
    U --> P[rotas /page/*: Início, Treinos, Desempenho, Perfil, Glossário]
    N --> L[/auth/login/]
    P -- sessão vence no meio do uso --> E[telas mostram 'Não autenticado.'<br/>sem voltar ao login até recarregar · U-07]
    L -- senha + Lembrar-me --> P
    L -- Google, sem Lembrar-me --> G[sessão de 30 dias · U-06]
    G --> P
```

## 2. "Gerar treinos" (P-09)

```mermaid
flowchart TD
    B[botão Gerar treinos] --> W{tem treinos agendados<br/>e o aviso não foi desligado?}
    W -- sim --> AV[aviso: vai perder esses treinos<br/>Não avisar novamente fica no aparelho · U-08]
    AV -- Sim, gerar novos --> J
    W -- não --> J[janela Gerar treinos]
    J --> AN{já respondeu a anamnese?}
    AN -- não --> F[anamnese] --> ALVO
    AN -- sim --> ALVO[prova alvo:<br/>continuar · calendário · nova · sem prova]
    ALVO --> R[resumo: nível, modelo, outras provas,<br/>teste de 400 m]
    R --> C[Confirmar e gerar]
    C --> P1[POST /preparations<br/>SEMPRE cria linha nova, created_at = agora · U-01]
    P1 --> P2[POST /trainings/generate]
    P2 --> ATR[periodizationInput: início = hoje<br/>ATR recomeça na Acumulação · P-09 confirmado]
    ATR --> DEL[apaga os não concluídos de hoje em diante · F-08]
    DEL --> OK[tela final: N treinos gerados, M substituídos]
    P1 -. se a 2ª chamada falhar .-> X[preparação nova gravada,<br/>treinos antigos mantidos · U-05]
```

## 3. Os quatro caminhos que regeneram

```mermaid
flowchart LR
    G1[Gerar treinos] --> NP[nova preparação] --> RE[ATR recomeça hoje]
    G2[Tornar prova alvo<br/>sem mandar o modelo · U-03] --> NP
    G3[Editar respostas<br/>com aviso confirmado] --> KP[mesma preparação] --> MA[ATR mantém o início]
    G4[Modelo Geral/Específico] --> KP
    RE --> GEN[buildPeriodization]
    MA --> GEN
```
