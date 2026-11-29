# Fluxograma — Biblioteca de séries (P2)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P2**

## 1. Carga e validação (ao subir o servidor)

```mermaid
flowchart TD
    A[npm run server → server/index.js] --> B[loadLibrary]
    B --> C{Para cada parte em PARTS}
    C --> D{parte.json existe?}
    D -- não --> E[parte = lista vazia]
    D -- sim --> F{JSON.parse ok?}
    F -- não --> X[throw: não é um JSON válido]
    F -- sim --> G[validate: lista de problemas]
    G --> H{problemas?}
    H -- sim --> Y[throw: série X / campo Y]
    H -- não --> I[series.map describe → volume, maiorDistancia, exige, piscinas]
    X --> Z[console.error + process.exit 1]
    Y --> Z
    I --> J[loadRules: confere regras.json]
    J --> K[createApp → app.js:383 chama loadLibrary de novo e entrega às rotas]
    K --> L[(Biblioteca em memória, sem recarga)]
```

## 2. Seleção de uma série para uma parte (`pickAmong`)

```mermaid
flowchart TD
    S[library parte] --> A1[adaptToDistance]
    A1 -->|null| DROP[descarta]
    A1 --> A2{seriesFits?<br/>uso treino · aula · piscina ·<br/>sem parar · paraQuemNadaAte · estilos}
    A2 -- não --> DROP
    A2 -- sim --> A3{id / família<br/>no treino anterior?}
    A3 -- sim, e sem repetir --> DROP
    A3 -- não --> A4["setOptions: (Nx) de mínimo até N+aumentarAte<br/>fica a que mais se aproxima do tempo"]
    A4 --> A5[seriesVariations = strokeOptions × materialOptions<br/>filtra variationFits e exigePe]
    A5 --> A6{principal?}
    A6 -- sim --> A7[butterflyRule]
    A6 -- não --> A8
    A7 --> A8[drawMixedStrokes → + variação 'misto']
    A8 --> A9{foco de estilo da prova?}
    A9 -- sim --> A10[variationsForFocus: crawl / prova / outros]
    A9 -- não --> A11
    A10 --> A11{2ª principal?}
    A11 -- sim --> A12[allowedAsSecondMain: alterna crawl ↔ estilo]
    A11 -- não --> A13
    A12 --> A13{sobrou variação?}
    A13 -- não --> DROP
    A13 -- sim --> C[candidata: série, variações, segundos]
    C --> P[pontuação: foraDoTempo − bônus + 60 × repetições recentes]
    P --> Q[até 3 finalistas dentro de max 60 s, 15% do orçamento]
    Q --> R[sorteio pelo peso da série]
    R --> V{tem 'misto'?}
    V -- sim, 50% --> M[variação = misto]
    V -- não --> W[sorteio das variações pelo peso<br/>força: palmar ×4 · perna de peito: sem pé ×10]
```

## 3. Pós-escolha em `buildTraining` (`generator.js:1206-1220`)

```mermaid
flowchart LR
    E[escolha] --> V{parte}
    V -- velocidade --> S1[withSpeedStroke: estilo sorteado<br/>prova ×4]
    V -- principal --> S2[withCrawl: livre → CR]
    V -- perna --> S3[withLegStroke: um 5 · dois 3 · MD 2<br/>com pé: sem peito nem MD]
    S1 --> R
    S2 --> R
    S3 --> R
    V -- outras --> R
    R[rotateSetMaterials] --> RC{principal ou velocidade,<br/>≥ 2 séries, material não fixo,<br/>≥ 2 opções?}
    RC -- não --> OUT[variação mantida]
    RC -- sim --> BT[backtracking: material ≠ do anterior<br/>A3/exigePe → só com pé de pato]
    BT --> OUT2[padrao por_serie: SOBRESCREVE o material sorteado · B-02]
```

## 4. `adaptToDistance` (quem nada ≤ 100 m sem parar)

```mermaid
flowchart TD
    A[série] --> B{porSensacao ou<br/>maiorDistancia ≤ aguenta?}
    B -- sim --> OK[série como está]
    B -- não --> C{aguenta > 100?}
    C -- sim --> OK
    C -- não --> D[para cada bloco]
    D --> E{distância ≤ aguenta?}
    E -- sim --> K[mantém]
    E -- não --> F{tem pé de pato e<br/>distância ≤ 75?}
    F -- sim --> K2[mantém + exigePe 75]
    F -- não --> G{> 200 m, ida e volta<br/>ou trechos?}
    G -- sim --> NULL[null: descarta a série]
    G -- não --> H{pedaço em aguenta, 50, 25<br/>que divide a distância?}
    H -- não --> NULL
    H -- sim --> I[reps × distância/pedaço, distância = pedaço]
    K --> J
    K2 --> J
    I --> J[funde blocos iguais vizinhos]
    J --> L{virou bloco único sem vezes<br/>ou pirâmide toda igual?}
    L -- sim --> NULL
    L -- não --> M[reescreve o texto por regex<br/>mantém id, família e peso → describe]
```

## 5. `materialOptions`: árvore de decisão

```mermaid
flowchart TD
    A[série + parte + atleta] --> B{materialPorSerie?}
    B -- sim --> B1{atleta tem tudo?}
    B1 -- sim --> R1[por_serie escrito]
    B1 -- não --> R2[sem_material · B-04]
    B -- não --> C{material no bloco?}
    C -- sim --> R3[fixo]
    C -- não --> D{repetição > 400 m ou<br/>≥ 400 m em pirâmide?}
    D -- sim --> D1{tem pé de pato + palmar?}
    D1 -- não --> R4[nenhuma: série descartada]
    D1 -- sim --> D2{todos os blocos?}
    D2 -- sim --> R5[obrigatorio]
    D2 -- não --> R6[obrigatorio_por_bloco + pirâmide alternada]
    D -- não --> E{A3 escrito no bloco?}
    E -- sim --> R7[opções do A3 + sem material só p/ semMaterialSo]
    E -- não --> F{regra da parte existe?}
    F -- não --> R8[sem_material]
    F -- sim --> R9[sem_material + serie_inteira × opções<br/>+ modelos porSerie N + pirâmide alternada]
```
