# Fluxograma — `buildTraining` e a escolha das séries

> `server/generator.js:1070-1263` (`buildTraining`), `918-1033` (`pickForPart`, `pickAmong`) · 🟢 CONFIRMED

## 1. `buildTraining`: montagem da sessão

```mermaid
flowchart TD
    S(["buildTraining(doDia)"]) --> A1["leve = quem nada ≤ 100 m OU etapa soRitmoLeve"]
    A1 --> A2["estrutura = partsForLevel(nível, minutos)<br/>− velocidade se leve<br/>− 2ª principal se houver contínuo"]
    A2 --> A3["trocas × 60 s · pausas (hidratação 5')<br/>segundosLivres · Σ pesos"]
    A3 --> A4["parteComTecnica = parteDaTecnica (aquecimento OU solto)"]
    A4 --> B{"Para cada parte ≠ principal, em ordem"}
    B --> B1["orçamento = livres × peso/Σpesos"]
    B1 --> B2["escolha = pickForPart(parte, orçamento)"]
    B2 --> B3{"parte com técnica?"}
    B3 -- sim --> B4["montarTecnica → soma tempo"]
    B3 -- não --> B5["usado += segundos"]
    B4 --> B5
    B5 --> B
    B --> C{"serieDeTeste?"}
    C -- sim --> C1["monta 'Nado contínuo' ou 'Nado em partes'<br/>usado += tempo"]
    C -- não --> D
    C1 --> D["orçamentoPrincipal = (livres − usado)/nº principais × fatorPrincipal"]
    D --> E{"Para cada principal"}
    E --> E1["pickForPart(principal, orçamento, primeiraPrincipal)"]
    E1 --> E2{"leve OU série toda em A1?"}
    E2 -- sim --> E3["intensidades = A1 série toda"]
    E2 -- não --> E4["drawIntensities(proibidas, fase, tipos da etapa)<br/>(AC proibido sem tabela)"]
    E3 --> E
    E4 --> E
    E --> F{"total > min(aula, máx nível) × 1,15?"}
    F -- sim --> F1["tira a técnica do solto, depois a do aquecimento"]
    F -- não --> G
    F1 --> G{"Montagem final de cada parte"}
    G --> G1["velocidade: withSpeedStroke (sorteia o estilo)<br/>principal: withCrawl · perna: withLegStroke"]
    G1 --> G2["rotateSetMaterials (material diferente a cada série)"]
    G2 --> G3["intervalo entre as séries (faixa por nível)"]
    G3 --> G4["partMontage → plano"]
    G4 --> G5["sorteiaSaidaPorIntensidade (avançado T/R, 40%)"]
    G5 --> G6["renderPart → texto + aviso"]
    G6 --> G
    G --> H{"minutos + trocas > aula × 1,1?"}
    H -- sim --> H1["tira perna → solto → (velocidade, se houver contínuo)"]
    H -- não --> R(["partes[]"])
    H1 --> R
```

## 2. `pickForPart`: ordem de fallback

```mermaid
flowchart LR
    A["com foco de estilo"] --> A1{"pickAmong evitando<br/>as séries de ontem"}
    A1 -- achou --> OK(["escolha"])
    A1 -- não --> A2{"2ª principal:<br/>sem alternar crawl/estilo,<br/>evitando ontem"}
    A2 -- achou --> OK
    A2 -- não --> A3{"pickAmong sem evitar"}
    A3 -- achou --> OK
    A3 -- não --> B["repete tudo SEM o foco de estilo"]
    B --> B1{"achou?"}
    B1 -- sim --> OK
    B1 -- não --> N(["null → a parte some do treino"])
```

## 3. `pickAmong`: filtro, pontuação e sorteio

```mermaid
flowchart TD
    S(["para cada série da biblioteca da parte"]) --> F1["adaptToDistance (quem nada ≤ 100 m)"]
    F1 --> F2{"seriesFits?<br/>uso treino · aula · piscina · sem parar ·<br/>paraQuemNadaAte · estilos exigidos"}
    F2 -- não --> X["descarta"]
    F2 -- sim --> F3{"bloqueada (id/família)?<br/>igual à 1ª principal?"}
    F3 -- sim --> X
    F3 -- não --> F4["setOptions: escolhe o nº de séries (Nx)<br/>que mais se aproxima do orçamento"]
    F4 --> F5["variações = seriesVariations ∩ material e piscina do atleta"]
    F5 --> F6["principal: butterflyRule · + mistura sorteada"]
    F6 --> F7["foco de estilo (prova/crawl/outros) · 2ª principal alterna"]
    F7 --> F8{"sobrou variação?"}
    F8 -- não --> X
    F8 -- sim --> F9["segundos = estimateSeconds(1ª variação)<br/>candidata"]
    F9 --> P["pontuação = foraDoTempo (×1,5 se passa)<br/>− bônus (respiração/força/perna de peito)<br/>+ 60 × usos recentes"]
    P --> P1["ordena; mantém até max(60 s, 15%) da melhor; top 3"]
    P1 --> P2["sorteio ponderado por serie.peso"]
    P2 --> P3["variação: mistura (50%) ou sorteio por peso<br/>(força × 4 c/palmar · perna de peito × 10 sem pé)"]
    P3 --> R(["{ serie, variation, segundos }"])
```

## 4. Tabela: o que pesa na escolha

| Fator | Efeito | Fonte |
|---|---|---|
| Distância até o orçamento de tempo | Principal: passar do tempo custa 1,5× ficar abaixo | `pickAmong` |
| Repetição nos últimos 4 treinos | +60 s de "distância" por ocorrência (id, texto, família) | `recentWindow(4)` |
| Feedback "respiração" | −90 s para séries com repetições ≤ 50 m | `athlete.foco` |
| Feedback "força" ou Transição 2 | −90 s se houver variação c/palmar sem pé de pato; essa variação tem peso × 4; materiais "só braços" vão primeiro nas séries | `foco` |
| Prova de peito ou medley, na perna | −600 s e peso × 10 para variações sem pé de pato | `estiloDaProva.perna` |
| `peso` da série no JSON | Peso no sorteio entre as 3 melhores | biblioteca |
| Borboleta na principal | Peso × 0,4; só ≤ 100 m; c/PALM + BOIA × 0,1 | `borboleta` |
