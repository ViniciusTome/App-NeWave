# Fluxograma — Específico · Saúde · Técnica (P2b)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P2b**

## 1. Precedência no dia (`generator.js:1958-1971`)

```mermaid
flowchart TD
    A[dia da periodização] --> T{dia de teste?}
    T -- sim --> BT[buildTestTraining] --> OUT
    T -- não --> BG[buildTraining Geral<br/>técnica já dentro: parteDaTecnica + montarTecnica]
    BG --> E{modelo = especifico?}
    E -- sim --> PD[escolherProva: Transição → principal 60% / outras 40%]
    PD --> SM{prova do dia sem meta?}
    SM -- sim --> G1[Geral com foco no estilo da prova] --> OUT
    SM -- não --> AE[aplicarEspecifico] --> OUT
    E -- não --> S{objetivo saude/misto<br/>e isHealthDay?}
    S -- sim --> AS[aplicarSaude] --> OUT
    S -- não --> OUT[partes do treino]
```

## 2. `aplicarEspecifico` (`especifico/index.js:332-444`)

```mermaid
flowchart TD
    A[partes do Geral] --> C0{prova com meta, fase T/R,<br/>sem teste, tem principal?}
    C0 -- não --> RET[partes sem mudança]
    C0 -- sim --> F[catálogo + fractionedSeries<br/>grupo · fase · material]
    F --> AD[adaptar: piscina 50 · borboleta ≤ 100]
    AD --> RP[ajustarRitmoDeProva<br/>descanso ∝ tiro · rep ≤ D/dist · intervalo ×1,5 · volume máx RP]
    RP --> V{sobrou alguma?}
    V -- não --> RET
    V -- sim --> TR{Transição?}
    TR -- sim --> IT[intensidadeDoTreino A3 .5 / A2 .4 / A1 .1<br/>A2/A1 só depois de A3 · estado por geração E-02]
    IT --> FI[filtra a intensidade exata; vazio → todas]
    TR -- não --> LIM
    FI --> LIM[limite = D × 15 ≤ 100 m / × 10]
    LIM --> CB{menor série cabe<br/>no que sobra?}
    CB -- não --> CUT[tira a perna · versões curtas:<br/>aquecimento → solto → soltura → velocidade<br/>técnica perdida E-06]
    CB -- sim --> ESC
    CUT --> ESC[escolha: cabe em metros e tempo ×1,1<br/>menos repetida · sorteio por volume]
    ESC --> N{nenhuma cabe?}
    N -- sim --> DIM[menor excesso + diminuir até caber]
    N -- não --> AULA
    DIM --> AULA{passa da aula ×1,1?}
    AULA -- sim --> CUT2[encurta partes · depois diminui a série]
    AULA -- não --> PR
    CUT2 --> PR[principal da prova: RP pela meta, A1-A3 com a/c]
    PR --> CP{sobram ≥ 8 min?}
    CP -- sim --> COMP[Saídas e técnica, fora do limite<br/>montarTecnica sem chanceNaFase E-01]
    CP -- não --> OUT[partes novas]
    COMP --> OUT
```

## 3. `aplicarSaude` (`saude/index.js:82-182`)

```mermaid
flowchart TD
    A[partes do Geral] --> C0{teste ou sem principal?}
    C0 -- sim --> RET[partes sem mudança]
    C0 -- não --> CAND[candidatas: nível + material exigido]
    CAND --> VEL{random ≥ 0,05?}
    VEL -- sim, 95% --> TV[tira velocidade + solto seguinte<br/>técnica do solto perdida S-01]
    VEL -- não --> TP
    TV --> TP[tempo = min aula livre, partes que saíram × min fator 1]
    TP --> MC{série mais curta > tempo + 60 s<br/>e velocidade ficou?}
    MC -- sim --> TV2[tira a velocidade] --> E1
    MC -- não --> E1[1ª série: perto do alvo, penaliza passar ×1,5,<br/>+600 s série recente, +120 s tipo recente]
    E1 --> P{série tem perna?}
    P -- sim --> TPE[tira a parte de perna, recalcula o tempo]
    P -- não --> SB
    TPE --> SB{sobra ≥ 300 s?}
    SB -- sim --> E2[2ª série: outro tipo, sem perna]
    SB -- não --> MT
    E2 --> MT[monta as principais<br/>intensidade A3 possível em etapa semA3 S-02]
    MT --> AU{passa da aula?}
    AU -- sim --> RM[tira solto do meio, depois perna]
    AU -- não --> OUT[partes novas]
    RM --> OUT
```

## 4. Técnica: `parteDaTecnica` → `montarTecnica` (`tecnica/index.js:86-205`)

```mermaid
flowchart TD
    A[treino Geral] --> CH{chanceNaFase nível × fase<br/>sorteio}
    CH -- não --> NONE[sem técnica]
    CH -- sim --> L{aula ≥ 45 e solto<br/>depois da velocidade?}
    L -- sim --> Q{aula ≥ 30?}
    Q -- sim --> R50{50%}
    R50 -- solto --> SOL
    R50 -- aquecimento --> AQ
    Q -- não --> SOL
    L -- não --> AQ2{aula ≥ 30?}
    AQ2 -- sim --> AQ[aquecimento]
    AQ2 -- não --> NONE
    SOL[solto] --> FD{estado.soltos++ par?}
    FD -- sim --> FOCO[foco do dia: próximo passo da sequência peso 2<br/>ou fundamento peso 1]
    FD -- não --> EDU
    AQ --> EDU[educativo: serve nível/material/estilo<br/>menos usado · peso estilo prova 3, crawl 2]
    FOCO -->|nada serve| EDU
    FOCO --> FMT
    EDU --> FMT[formato: item ou 4/6/8 × 25 m D20"<br/>piscina 50: 50 m, metade das reps]
    FMT --> REG[texto + metros + segundos ×1,4<br/>registro → plan.tecnica]
```
