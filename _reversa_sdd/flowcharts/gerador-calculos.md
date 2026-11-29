# Fluxograma — Cálculos de tempo, descanso, saída e intensidade

> `server/generator.js` (`estimateSeconds`, `blockRest`, `restOfPhase`, `saidaFor`, `saidasDaSerie`, `saidaVelocidade`, `descansoFor`) e `server/series/regras.js` (`timeTable`, `repSeconds`, `restFor`, `effortFor`, `drawIntensities`) · 🟢 CONFIRMED

## 1. Descanso de uma repetição: `blockRest` → `restOfPhase`

```mermaid
flowchart TD
    S(["bloco, atleta"]) --> A{"bloco.descanso escrito?"}
    A -- sim --> Z(["esse valor (fixo)"])
    A -- não --> B{"tem intensidade E (iniciante<br/>ou recém-intermediário)?"}
    B -- sim --> B1["meio da faixa da intensidade<br/>A1 10 · A2 15 · A3 30 · AA 30"]
    B -- não --> B2["meio de restFor(nível, distância, só crawl)<br/>tabela interpolada, de 5 em 5"]
    B1 --> C
    B2 --> C{"nada ≤ 400 m sem parar<br/>E não é solto?"}
    C -- sim --> C1["max(descanso, mínimo: A1 20 · A2 25 · A3 30 · outras 20)"]
    C -- não --> D
    C1 --> D{"Acumulação 1 E não é solto?"}
    D -- sim --> D1["+10 s"]
    D -- não --> E
    D1 --> E{"Realização E não é solto?"}
    E -- sim --> E1["restOfPhase: max(arred5(d × 1,35), arred5(d) + 5)"]
    E -- não --> R(["descanso (s)"])
    E1 --> R
```

## 2. Saída (a/c) de uma repetição: `saidaFor`

```mermaid
flowchart TD
    S(["bloco, valor, fator do estilo"]) --> T{"atleta tem tabela?"}
    T -- não --> N(["null → o card mostra o descanso 'D..'"])
    T -- sim --> V{"valor"}
    V -- "A1/A2/A3" --> V1["nado = repSeconds(tabela, dist, valor)"]
    V -- "N AC" --> V2["nado = melhor estimado + N<br/>(400 m: o próprio teste)"]
    V -- "NEG/POS/sai-che/final forte" --> V3["nado = repSeconds(A2)"]
    V1 --> F["nado × fator do estilo (1 ou 1,35)"]
    V2 --> F
    V3 --> F
    F --> D{"ritmo livre E dist ≤ 100?"}
    D -- sim --> D1["descanso = 25 s"]
    D -- não --> D2["descanso = blockRest(intensidade)"]
    D1 --> S1
    D2 --> S1["saída = arred5(nado + descanso)<br/>Realização: arred5(nado + descanso × 1,35), pelo menos +5"]
    S1 --> AC{"AC abaixo de 15?"}
    AC -- sim --> AC1["max(saída, saída do 15 AC)"]
    AC -- não --> R(["saída (s)"])
    AC1 --> R
```

Ajustes de série (`saidasDaSerie`):
- `ajustarAoA1`: uma saída de A2 ou A3 **menor** que a do A1 vira a do A1 (exceção: avançado em T/R, 40%). Uma saída **maior**: no máximo A1 + 20 s.
- `acNoMesmoNivel`: numa série com vários AC, a saída nunca diminui.
- O fator do estilo, por série, vem de `strokeFactor`: a série toda usa o estilo mais lento; ida crawl e volta no melhor estilo usam a média.

## 3. Tempo estimado: `estimateSeconds`

```mermaid
flowchart TD
    S(["série, variação, atleta, pace"]) --> P{"porSensacao?"}
    P -- sim --> P1(["duracaoMinutos × 60"])
    P -- não --> A["fator = (perna ? 1,6 : 1) × (pé de pato ? 0,9 : 1)"]
    A --> B{"para cada bloco"}
    B --> B1{"tem tabela E sem trechos?"}
    B1 -- sim --> B2["nado = repSeconds(dist, intensidade do bloco ?? A2)"]
    B1 -- não --> B3["nado = dist/100 × pace × 100/esforço%"]
    B2 --> B4
    B3 --> B4["nado × fator · descanso = blockRest → restOfPhase (exceto solto)"]
    B4 --> B5["total += vezes × reps × (nado + descanso)<br/>+ (vezes−1) × max(0, intervalo − descanso)"]
    B5 --> B
    B --> C{"série com vezes > 1?"}
    C -- sim --> C1["total = total × vezes + (vezes−1) × max(0, intervalo − último descanso)"]
    C -- não --> R(["segundos"])
    C1 --> R
```

> 🟢 Ponto crítico (G-02): na escolha da principal, `estimateSeconds` roda **antes** do `drawIntensities`, com a intensidade do bloco (em geral em aberto, então A2) e **sem material**. O tempo gravado no card não é recalculado depois.

## 4. Intensidades da principal: `drawIntensities`

```mermaid
flowchart TD
    S(["série, variação, proibidas, fase, tipos da etapa"]) --> U["unidade: série (Nx≥2) | bloco (pirâmide) | repetição"]
    U --> Q{"série simples de 400 m E AC permitido E 70%?"}
    Q -- sim --> Q1(["30 AC · série toda · c/PÉ + PALM"])
    Q -- não --> T["tipos = da etapa ou padrão<br/>− NEG/POS/final forte se houver rep < 50 m<br/>− sai/che se não for tudo 50 m<br/>− AC se proibido"]
    T --> W["tipo = sorteio ponderado"]
    W --> I{"tipo"}
    I -- intensidades --> I1{"repetições > 7 OU ritmo único?<br/>(ritmo único: fora da Acumulação sempre;<br/>na Acumulação 50%)"}
    I1 -- sim --> I2["série toda: A1, A2 ou A3 (sem A3 se proibido)"]
    I1 -- não --> I3["padrão de mesmo tamanho ou escada<br/>(teto A2 se A3 proibido)"]
    I -- AC --> I4["20/15/10/5 AC (as últimas n)<br/>sem A3: só > 10"]
    I -- finalForte --> I5["(d−25) NAD x 25 fo"]
    I -- "NEG/POS/saiChe" --> I6["série toda"]
    I2 --> M
    I3 --> M
    I4 --> M
    I5 --> M
    I6 --> M{"tem A3?"}
    M -- sim --> M1["A3 com c/PÉ ou c/PÉ + PALM<br/>(só na série/bloco com A3)"]
    M -- não --> R(["{ tipo, unidade, valores, variação }"])
    M1 --> R
```

## 5. Valores de referência (regras.json)

| Intensidade | Esforço iniciante | Esforço avançado | Descanso (faixa) | `recuperacaoHoras` (não usado, G-03) |
|---|---|---|---|---|
| A1 | 60–70% | 75% | 0–20 s | 0–6 h |
| A2 | 70–80% | 80% | 0–30 s | 12–24 h |
| A3 | 80–85% | 85% | 0–60 s | 24–48 h |
| AA / forte | 95–100% | 95–100% | 0–60 s | 6–24 h |
| solto | 60% (constante no código) | — | — | — |

Fator do estilo: crawl 1 · costas, peito, borboleta e medley **1,35**.
