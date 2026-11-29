# Fluxograma — Regras de montagem (P5)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P5**. Fórmulas detalhadas no **P1 §5 e §8**.

## 1. Tempo da aula → partes (`buildTraining`, `generator.js:1070-1150`)

```mermaid
flowchart TD
    A[aula do atleta] --> C{iniciante e aula > 50?}
    C -- sim --> C1[aula = 50 · prepareAthlete]
    C -- não --> E
    C1 --> E[partsForLevel: 1ª estrutura com ateMinutos ≥ aula]
    E --> L{só leve? quem nada ≤ 100 m ou Recuperação}
    L -- sim --> L1[tira a velocidade]
    L -- não --> T
    L1 --> T[trocas = partes nadadas − 1 × 60 s · pausas fora]
    T --> F[livres = aula − pausas − trocas]
    F --> P[parte não principal = livres × peso ÷ Σ pesos<br/>Σ conta a principal 50 uma vez por principal · M-15]
    P --> S[escolhe a série de cada parte · tempo real]
    S --> PR[principal = livres − tempo real das outras − técnica − contínuo<br/>÷ nº de principais × fatorPrincipal]
    PR --> TC{total > 115% de min aula, máx?}
    TC -- sim --> TC1[tira técnica: solto, depois aquecimento]
    TC -- não --> MO
    TC1 --> MO[monta o card de cada parte]
    MO --> X{soma dos minutos + trocas > 110% da aula?}
    X -- sim --> X1[tira perna → solto → velocidade se houver contínuo]
    X -- não --> OUT[partes do treino]
    X1 --> OUT
```

## 2. Tempo de nado de uma repetição: qual modelo (`estimateSeconds`, `saidaFor`)

```mermaid
flowchart TD
    R[repetição: distância + intensidade] --> K{para quê?}
    K -- tempo estimado --> TB{atleta tem tempo de 400 m<br/>e o bloco não tem trechos?}
    TB -- sim --> TI{intensidade A1/A2/A3 ou vazia?}
    TI -- sim --> TA[a · tabela de tempos<br/>vazia = A2]
    TI -- "não: solto, forte/AA" --> TP
    TB -- não --> TP[b · ritmo do teste × 100 ÷ esforço<br/>sem tempo: DEFAULT_400 do nível]
    TA --> FT[× 1,6 se perna · × 0,9 se pé de pato]
    TP --> FT
    K -- saída do card --> SV{valor}
    SV -- A1/A2/A3 --> SA[a · tabela]
    SV -- N AC --> SB[c · melhor estimado + N<br/>400 m: o próprio teste]
    SV -- "NEG/POS/final forte/sai-che" --> SC[a · tabela do A2]
    K -- velocidade --> VV[c · melhor dos 50 × d/50<br/>avançado 25 m: saída fixa 30 s · T1/T2 25 s]
    K -- nado contínuo --> CC[d · ritmo do teste × 1,15 × fator do estilo]
```

## 3. Descanso de uma repetição (`blockRest`, `generator.js:63-81`)

```mermaid
flowchart TD
    B[bloco] --> D1{descanso escrito no JSON?}
    D1 -- sim --> OK1[usa o escrito]
    D1 -- não --> D2{intensidade definida e iniciante/recém-intermediário?}
    D2 -- sim --> D2A[meio da faixa da intensidade<br/>A1 10 · A2 15 · A3 30 · AA 30<br/>não olha a distância · M-07]
    D2 -- não --> D3{avançado e série só de crawl?}
    D3 -- sim --> D3A[descansosCrawl, interpolado]
    D3 -- não --> D3B[descansos do nível, interpolado]
    D2A --> M{sem parar ≤ 400 m e não é solto?<br/>inclui a faixa 400_1000 · M-08}
    D3A --> M
    D3B --> M
    M -- sim --> M1[mínimo A1 20 · A2 25 · A3 30 · outras 20]
    M -- não --> A1
    M1 --> A1{Acumulação 1 e não é solto?}
    A1 -- sim --> A1A[+10 s]
    A1 -- não --> RZ
    A1A --> RZ{Realização e não é solto?}
    RZ -- sim --> RZA[× 1,35, de 5 em 5, pelo menos +5 s]
    RZ -- não --> FIM[descanso]
    RZA --> FIM
```

> No **tempo estimado**, a intensidade que entra aqui é a do bloco no JSON (na principal, quase sempre vazia). Na **saída do card**, é a sorteada. Para o iniciante e o recém-intermediário, os dois caminhos dão descansos diferentes (M-07).

## 4. Valores de referência (cálculo manual, avançado, teste em 6'00")

| 100 m | Tabela (a) | % de esforço (b) |
|---|---|---|
| A1 | 90 s | 120 s |
| A2 | 88 s | 112,5 s |
| A3 | 86 s | 105,9 s |
| AA / velocidade | — | 92,3 s |
| Solto | — | 150 s |

| AC (sem descanso) | 50 m | 100 m |
|---|---|---|
| Melhor estimado (c) | 34 s | 72 s |
| 20 / 15 / 10 / 5 AC | 54 / 49 / 44 / 39 s | 92 / 87 / 82 / 77 s |
| A1 da tabela | 42,5 s | 90 s |
