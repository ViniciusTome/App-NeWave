# Regras de montagem

> Redator (Reversa) · 2026-11-27 · feature 5 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P5 §1-8 (aprovado) e P1 §5, §8; `data-dictionary.md` §13; `flowcharts/regras-montagem.md`, `flowcharts/gerador-calculos.md`; RN-15 a RN-18; ADR-004, ADR-005, ADR-006. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P5):** prioritários **M-01, M-02, M-03, M-04, M-06, M-07, M-15**; M-05, M-08 a M-14 mantidos. DT-02 prioritário (Detetive).
> **Aviso:** a aprovação do P5 não valida as regras. Fórmula de ritmo, descanso e distribuição de tempo só serão definidos na comparação com a metodologia (L-25 a L-28).

## Visão Geral

Transforma os parâmetros de `server/series/regras.json` (34 seções) e as constantes do código em partes da sessão, tempos, metragens, descansos, saídas, intervalos e intensidades. É usada pelo gerador (`gerador-de-treinos/`) a cada sessão. 🟢

## Responsabilidades

- Validar o `regras.json` ao subir o servidor (17 das 34 seções). 🟢
- Definir as partes por nível e duração (`partsForLevel`). 🟢
- Dividir o tempo da aula entre as partes (pesos PROVISÓRIOS). 🟢
- Converter intensidade em tempo pelos quatro modelos de ritmo. 🟢
- Calcular descanso, saída (a/c) e intervalo entre séries. 🟢
- Sortear as intensidades da principal (escada, padrões, ritmo único). 🟢

## Regras de Negócio

- O servidor não sobe com regra inválida nas 17 seções validadas; nas outras 17, nome errado vira o padrão do código sem aviso. 🟢 (M-13, G-12)
- Chaves lidas e não usadas, ou usadas e nunca definidas: `recuperacaoHoras` (G-03), `testeNaPeriodizacao.quando` (G-11), `etapas.*.intervaloExtra` (G-04); comentários divergem (G-20, M-12). 🟢
- Parâmetros só no código: `TEMPO_DAS_PARTES` 15/12/5/50/12/6, `ESFORCO_SOLTO` 60%, perna ×1,6, pé de pato ×0,9, `DEFAULT_400`, tolerâncias e pesos da pontuação (P5 §2.3). 🟢 (M-14) · 🔴 L-01
- Divisão do tempo: P1 §5.2; tabela por duração em P5 §3. Com duas principais o peso 50 conta duas vezes (Σ 150) e as outras partes encolhem. 🟢 (**M-15**, DT-02) · 🔴 L-28
- Iniciante: aquecimento, principal e solto (Σ 70), aula ≤ 50 min. Hidratação (5') só acima de 75 min. 🟢
- **Sem meta de metragem**: a metragem é a soma dos volumes das séries escolhidas. 🟢 (G-09)
- **Quatro modelos de ritmo** (tabela, % de esforço, melhor tempo estimado, nado contínuo; P5 §5). 🟢 (**M-01**) · 🔴 L-25
- Ter ou não o tempo de 400 m muda o tamanho do treino (≈ 32% no exemplo do intermediário). 🟢 conta · 🟡 efeito (**M-02**)
- Velocidade e solto sempre por % de esforço; a velocidade sai mais lenta que o A3 da tabela. 🟢 (**M-03**) · 🔴 L-25
- Duas fórmulas para "% do máximo" (×1,333 × ×1,25 em 75%). 🟢 (M-05) · 🔴 L-25
- A tabela de percentuais é declarada "não usada", mas a fórmula dela entra em `bestTimeFor`. 🟢 (**M-06**) · 🔴 L-25
- AC nas distâncias curtas sai mais lento que o A1 (50 m: 54/49/44 s × 42,5 s). 🟢 conta (**M-04**) · 🔴 L-26
- Iniciante e recém-intermediário: o tempo estimado usa um descanso e o card outro; descanso por intensidade sem olhar a distância. 🟢 (**M-07**) · 🔴 L-27
- Descanso mínimo "até 400 m" inclui `400_1000`; condicionamento não. 🟢 (M-08) · 🔴 L-22 (`perfil-e-capacidade-do-nadador/`)
- O intervalo só aparece no card da principal; nas outras partes entra no tempo e não no card. 🟢 (M-09)
- Sem tempos, o intermediário vê "60-70%" e as contas usam 70%. 🟢 (M-10)
- Duas tolerâncias de tempo (técnica 115%, perna/solto/velocidade 110%). 🟢 (M-11)
- LEIAME diverge do código/JSON em cinco pontos (M-12). 🟢
- Intensidades: escada, padrões do JSON (n = 3, 4, 5, 7) e ritmo único concorrem com chance igual; `hardestIntensity` conta AC 5–10 como A3 e NEG/POS/final forte como A2 (PROVISÓRIO). 🟢 (P5 §7)
- Acumulação sem A3; A3 sempre com material; A3 em dois seguidos só em T/R com limites. 🟢 (RN-18, G-03, G-07, G-16) · 🔴 L-03

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Validar o `regras.json` no boot (17 seções) | Must | Lista de P5 §2.1 🟢 · ver M-13 |
| RF-02 | Montar as partes por nível e duração | Must | `regras.json → niveis` (RN-16) 🟢 |
| RF-03 | Dividir o tempo da aula pelos pesos | Must | Tabela de P5 §3 🟢 · ver M-15 |
| RF-04 | Converter intensidade em tempo (4 modelos) | Must | Exemplo de P5 §5 🟢 · ver M-01 |
| RF-05 | Calcular descanso, saída e intervalo | Must | P1 §8.5-8.7; P5 §6 🟢 · ver M-07, M-09 |
| RF-06 | Sortear as intensidades da principal | Must | P1 §8.8; P5 §7 🟢 |
| RF-07 | Montar o texto do card | Should | `cardText`/`renderPart` (P5 §1) 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Configuração | Regras em JSON validado no boot (fail fast) | `index.js:25` → `loadRules`; ADR-004 | 🟢 |
| Manutenção | Parâmetros centrais fora do JSON | P5 §2.3 (M-14) | 🟢 |
| Documentação | LEIAME e comentários divergentes | M-12, G-20, DT-02 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz: divisão do tempo
Dado um atleta intermediário com aula de 60 min, sem técnica
Quando a sessão é montada
Então o aquecimento tem cerca de 8'15" e a principal cerca de 27'30" antes do fator

# Comportamento atual · ver M-15 (🔴 L-28)
Dado um atleta avançado com aula de 90 min
Quando a sessão é montada
Então há duas principais e o aquecimento tem cerca de 7'54"

# Comportamento atual · ver M-04 (🔴 L-26)
Dado um avançado com 400 m em 6'00"
Quando um 50 m em 20 AC é calculado
Então a saída sem descanso é 54 s, mais lenta que o A1 de 42,5 s
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-06 | Must | Toda sessão depende |
| RF-07 | Should | Apresentação |

## Achados relacionados

- **Prioritários (usuário, P5):** M-01, M-02, M-03, M-04, M-06, M-07, M-15.
- **Mantidos (P5):** M-05, M-08, M-09, M-10, M-11, M-12, M-13, M-14.
- **De outras etapas:** DT-02 (prioritário); G-03, G-04, G-07, G-09, G-11, G-12, G-16, G-20 (sem prioridade definida, P1).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/series/regras.json` | 34 seções (`data-dictionary.md` §13) | 🟢 |
| `server/series/regras.js` | `validateRules`, `loadRules`, `partsForLevel`, `restFor`, `effortFor`, `timeTable`/`repSeconds` (`:997-1033`), `drawIntensities` (`:1075`), `ladder`, `intervalBetweenSets`, `hardestIntensity` (`:1188`), `recoveryWaived` | 🟢 |
| `server/generator.js` | `TEMPO_DAS_PARTES` (`:35`), `blockRest` (`:63`), `saidaFor` (`:120-299`), `estimateSeconds` (`:494`), `cardText`, `renderPart`, `buildTraining` (`:1070-1263`) | 🟢 |
| `docs/tabela-de-percentuais.md` | tabela do treinador (M-06) | 🟢 |
| `server/series/LEIAME.md` | manual (M-12) | 🟢 |
