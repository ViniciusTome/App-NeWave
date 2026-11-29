# Fluxograma — `planStages` / `periodPhases` (periodização ATR)

> `server/generator.js:1611-1759` · parâmetros em `server/series/regras.json → periodizacao` · 🟢 CONFIRMED
> A análise de efeitos e contradições fica no P3. Aqui está só o algoritmo de divisão do período.

```mermaid
flowchart TD
    S(["planStages(total de dias, nível, treinos/semana, semProva)"]) --> A{"semProva?"}
    A -- sim --> STD["standardStages: A1 → T1 → R<br/>mínimos, depois ideais (21/21/7), depois máximos<br/>(o que sobra vai primeiro para a Acumulação)"]
    A -- não --> B["ciclo do nível<br/>inic./inter.: A, A, T · avançado: A, T"]
    B --> C["encaixa(ideal):<br/>1) Realização = max(6, ideal 7) dias"]
    C --> D{"cabe o mínimo da próxima fase do ciclo<br/>(de trás para frente)?"}
    D -- sim --> D1["se for T: + 7 dias de recuperação depois dela<br/>(a T logo antes da R só se treina > 3x/sem)"]
    D1 --> D2["fase recebe min(ideal, espaço livre)"]
    D2 --> D
    D -- não --> E{"sobra espaço E o ciclo pede outra A<br/>E a primeira é A?"}
    E -- sim --> E1["divide a 1ª A em duas"]
    E -- não --> F
    E1 --> F{"não coube nenhuma A?"}
    F -- sim --> F1["encaixa(mínimo) e usa se começar por A"]
    F -- não --> G
    F1 --> G{"1º ciclo incompleto<br/>(ex.: só 1 A antes da T)?"}
    G -- sim --> G1["tudo até a 1ª recuperação vira A<br/>(em partes de até 45 dias)"]
    G -- não --> H
    G1 --> H{"ainda começa por T ou recuperação?"}
    H -- sim --> H1["converte o início em Acumulação"]
    H -- não --> I
    H1 --> I["nomeia: A1/A2 (1ª e seguinte do ciclo) · T1/T2 · recuperacao · realizacao"]
    I --> J["distribui o que sobrou: A → T → R, até o máximo de cada etapa"]
    J --> K{"sobra ≥ 5 dias?"}
    K -- sim --> K1["põe uma Acumulação 1 no começo"]
    K -- não --> K2["a 1ª etapa cresce"]
    K1 --> R(["[{ etapa, dias }] na ordem cronológica"])
    K2 --> R
    STD --> R
```

## `periodPhases`

Converte o plano numa função `data → { etapa, nome, fase, semanaDaFase }`. O total de dias é `fim − início + 1`. Datas antes do início ou depois do fim ficam presas às pontas. `semanaDaFase = floor((dia − início da etapa)/7) + 1`.

## Limites das etapas (regras.json)

| Etapa | mín | máx | ideal |
|---|---|---|---|
| Acumulação 1 e 2 | 14 | 45 | 21 |
| Transição 1 e 2 | 14 | 30 | 21 |
| Recuperação | 7 | 7 | — |
| Realização | 6 | 8 | 7 |

Teto: `maximoDeDias = 366`. Sem prova: `semanasSemProva = 8`.
