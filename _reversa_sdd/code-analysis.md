# Análise de código — App-NeWave

> Gerado pelo **Arqueólogo** (Reversa) · início em 2026-11-27
> Nível: **completo**, com **análise aprofundada (detalhado) do gerador**, a pedido do usuário
> Escala: 🟢 **CONFIRMED** (comprovado pelo código) · 🟡 **INFERRED** (deduzido, não comprovado) · 🔴 **GAP** (ausente ou precisa de validação humana)
>
> **Aviso metodológico:** este documento descreve o que o programa **faz**. Ele **não** afirma que as regras de treinamento estão corretas. Os comentários do código atribuem várias regras ao "treinador", mas isso foi registrado como fato do código, não como validação da metodologia.

## Índice de módulos

| # | Módulo | Status |
|---|---|---|
| P1 | **Gerador de treinos** (`server/generator.js` + dependências) | ✅ analisado nesta seção |
| P2 | Biblioteca de séries (`server/series/`) | ✅ analisado (seção P2, abaixo do P1) |
| P2b | Específico · Saúde · Técnica | ✅ analisado (seção P2b, depois do P2) |
| P3 | Periodização ATR | ✅ analisado (seção P3, depois do P2b) |
| P4 | Perfil e capacidade do nadador | ✅ analisado (seção P4, depois do P3) |
| P5 | Regras de montagem | ✅ analisado (seção P5, depois do P4) |
| P6a | Treinos e testes | ✅ analisado (seção P6a, depois do P5) |
| P6b | Conta e autenticação | ✅ analisado (seção P6b, depois do P6a) |
| P6c | Front-end | ✅ analisado (seção P6c, depois do P6b) · P-09 confirmado |

---

# P1 — Gerador de treinos

## 1. Arquivos e responsabilidades

| Arquivo | Papel no gerador |
|---|---|
| `server/athlete.js` | **Orquestração e persistência.** A rota `POST /api/trainings/generate` chama `buildPeriodization` → `periodizationInput` (monta a entrada) → `generateTrainings` → grava no banco. O arquivo também contém `computeLevel` (nível) e os reprocessamentos (feedback, faltas, tempo novo, troca de modelo, teste planejado). |
| `server/generator.js` (≈2 050 linhas) | **Motor.** Datas, periodização ATR, montagem de cada sessão, escolha de séries, intensidades, saídas, descansos e texto do card. |
| `server/series/regras.js` | **Regras de montagem executáveis**: estrutura por nível, variações de nado e material, intervalos, descansos, tabela de tempos, sorteio de intensidades, mistura de estilos. |
| `server/series/regras.json` | **Parâmetros** de quase todas as regras: níveis, etapas ATR, intensidades, descansos, feedback, condicionamento e outros. |
| `server/series/index.js` | **Biblioteca**: carrega e valida os JSON de séries e calcula metadados (`volume`, `maiorDistancia`, `piscinas`, `exige`). |
| `server/especifico/index.js` + `regras.json` | Troca a série principal pela "série da prova" na Transição e na Realização (modelo Específico). |
| `server/saude/index.js` | Troca a série principal pela série de saúde nos dias de saúde. |
| `server/tecnica/index.js` | Educativos no aquecimento ou no solto e "foco do dia" (sequências de saída e virada). |

## 2. Visão geral: como as funções trabalham juntas

O gerador **não tem treinos prontos**. Cada sessão é **composta parte a parte**, e a unidade que governa tudo é o **tempo da aula**, não a metragem. Em resumo (🟢):

1. **Entrada** (`periodizationInput`): anamnese + nível calculado + tempo dos 400 m + preparação ativa (objetivo, prova alvo, modelo) + histórico dos últimos 10 treinos concluídos.
2. **Preparação do atleta** (`prepareAthlete`): gera a **tabela de tempos** a partir dos 400 m e limita a duração da aula ao máximo do nível (iniciante: 50 min).
3. **Ajuste pelo feedback** (`feedbackAdjustment`): define `carga` (−1, 0 ou +1), `foco` (respiração ou força) e `fatorPrincipal`, o multiplicador do tempo da série principal.
4. **Calendário**: `trainingDates` lista os dias de treino até o fim da preparação, e `periodPhases`/`planStages` atribui a **etapa ATR** de cada dia.
5. **Para cada dia** (laço em `generateTrainings`):
   - a etapa aplica **efeitos**: proíbe A3, aumenta descanso, aplica um fator de volume, define os tipos de intensidade permitidos e pode deixar o treino só em ritmo leve;
   - as **regras de recuperação** acrescentam proibições (A3 seguido, carga pesada);
   - é decidido se o dia é **teste de 400 m** (`buildTestTraining`) ou **treino normal** (`buildTraining`);
   - `buildTraining` monta a sessão: **estrutura do nível** → divisão do **tempo entre as partes** → para cada parte, **escolhe a série** da biblioteca que mais se aproxima do tempo reservado (`pickForPart`/`pickAmong`) → **sorteia as intensidades** da principal (`drawIntensities`) → define **estilos e materiais** → calcula **saídas e descansos** → escreve o **texto do card** (`renderPart`/`cardText`);
   - o resultado pode ser **sobrescrito** pelos módulos Específico (`aplicarEspecifico`) ou Saúde (`aplicarSaude`);
   - o treino recebe um **plano interno** (`plano`), escondido do atleta, que guarda etapa, intensidade, esforço esperado, fator e a montagem de cada parte para reprocessar depois.
6. **Persistência**: os treinos não concluídos a partir de hoje são apagados e regravados, numa única transação.
7. **Ciclos de realimentação** (fora da geração): feedback de 3 treinos seguidos, faltas, teste novo e troca de modelo reescrevem ou regeneram os treinos futuros a partir do `plano`.

O fluxograma completo está em `flowcharts/gerador.md`. Os fluxogramas por função estão em `flowcharts/gerador-*.md`.

## 3. Entrada do gerador

### 3.1 `periodizationInput(userId, today)` (`athlete.js:456-530`) 🟢

| Campo | Origem | Observação |
|---|---|---|
| `athlete` | `athlete_profiles` + `computeLevel` + `time400Of` + preparação | Ver o dicionário em `data-dictionary.md §1` |
| `time400` | Último teste de 400 m real; senão o tempo "informado" na anamnese (tabela `tests`, `origin='anamnese'`); senão `reported400Hundredths` | O teste registrado tem prioridade |
| `historico` | Os **10** últimos treinos concluídos com `plan` (`feedbackHistory`) | Do mais antigo para o mais novo |
| `fatorDoProximo` | `fatorPrincipal` do próximo treino ainda não feito | Evita ajustar duas vezes pelo mesmo feedback |
| `seriesAnteriores` | Séries do último treino antes de hoje | Não se repetem no 1º treino novo |
| `inicioDosTreinos` | Data do primeiro treino do atleta | Base para o "teste depois de 30 dias" |
| `periodizacao.inicio` | Data de criação da preparação ativa (ou hoje, o que for menor) | |
| `periodizacao.fim` | Data da competição alvo; sem prova, `inicio + 8 semanas − 1 dia` | `semanasSemProva: 8` |
| `periodizacao.testeNaTransicao` | Há regra **e** `time400` **e** a prova alvo não é de 400 m em piscina **e** (resposta do atleta em `withTest`; sem resposta: nº de preparações ≥ 1 se o tempo veio de teste, ou ≥ 2 se foi informado) | |
| `periodizacao.numeroInicial` | Treinos desde o início da preparação + 1 | A numeração "Treino N" continua |
| `periodizacao.primeira` | `countPreparations ≤ 1` | Na 1ª preparação o card mostra os nomes por extenso |
| `periodizacao.semProva` | Objetivo diferente de `competir` ou sem competição | Usa o modelo padrão A-T-R |
| `periodizacao.provas` | Datas das competições de prioridade A/B entre hoje e o fim, exceto a alvo | Reduzem o volume na semana delas |

🟢 **Toda geração vai de hoje até o fim da preparação** (até 366 dias). O default de 14 dias (`DIAS_PADRAO`) só vale quando `periodizacao` é nulo, o que **nunca acontece** pela rota `generate`. O README ("gera as próximas duas semanas") está desatualizado.

### 3.2 Nível do atleta: `computeLevel` (`athlete.js:56-83`) 🟢

```
pontos  = P(distância sem parar) [0..6] + P(tempo que nada) [0..3] (+ P(tempo nos 400 m) [0..4], se houver)
máximo  = 9 (ou 13 com o tempo)
razão   = pontos / máximo
nível   = razão < 0,35 → iniciante | < 0,70 → intermediário | senão → avançado
```
Travas (aplicadas depois):
- nada até 100 m sem parar (`ate_50`, `50_100`) → **iniciante**, sempre;
- nada de 100 a 400 m (`100_200`, `200_400`) → **no máximo intermediário**;
- parado há mais de 6 meses (`mais_6m`) → **desce um nível** e guarda `nivelAntesDaParada`;
- `recemIntermediario` = intermediário com razão < 0,525 (marcado como **PROVISÓRIO**): usa o descanso por intensidade, como o iniciante.

Pontos do tempo nos 400 m: ≥ 9 min → 0 · ≥ 7,5 → 1 · ≥ 6 → 2 · ≥ 5 → 3 · < 5 → 4.

🔴 GAP: o código chama a pontuação de "regra inicial, para ser ajustada pelo treinador". A metodologia por trás desses limites precisa de validação humana.

## 4. Fluxo de execução de `generateTrainings` (`generator.js:1777-2043`)

### 4.1 Preparação, antes do laço 🟢

| Passo | Código | Regra |
|---|---|---|
| Ritmo base | `pace = tempo400 / 4 / 100` | Segundos por 100 m. Sem tempo, usa **`DEFAULT_400`** (PROVISÓRIO): iniciante 9'00", intermediário 7'00", avançado 5'30" |
| Sem referência | `semReferencia = !time400` | O card troca a saída (a/c) pelo descanso (D20") e o ritmo por extenso ("ritmo leve (60-70% do seu máximo)"). O tipo AC fica proibido |
| `prepareAthlete` | `generator.js:1379` | `tabela = timeTable(400 m)`; `sessionMinutes = min(aula, maxMinutosDeTreino do nível)` (só o iniciante tem limite, 50 min) |
| Feedback | `feedbackAdjustment` | Ver §8.1 |
| Condicionamento | `inConditioning` | Sem parar **< 400 m** (`ate_50`…`200_400`) → condicionamento |
| Estilos da prova | `raceStrokes` | Estilos (≠ crawl) das provas alvo e das importantes que o atleta nada. Medley só se ele nada os 4 |
| Memória de repetição | `recentWindow(4)` | Séries dos últimos 4 treinos perdem prioridade |
| Técnica | `estadoDaTecnica(historico)` | Em que passo de cada sequência o atleta está |
| Nado contínuo (série de teste) | `testSeriesDistance` | **Só para o iniciante**, com prova, no modelo Geral. Ver §8.3 |
| Saúde | contínuo da saúde + `fatorDeSaude` | Só se o objetivo for `saude` ou `misto` |
| Teste sem tempo | `testeAPartirDe = inicioDosTreinos + 30 dias` | |
| Fases | `periodPhases(...)` | Ver §7 |
| Foco de estilo | `styleFocusSchedule` | Com prova num estilo, a principal segue a proporção **40% estilo da prova / 40% crawl / 20% outros** (se o atleta nada outros estilos; senão, 60/40), em ordem determinística |
| Outras provas (Específico) | `escolherProva` | Na Transição, as outras provas ficam com **40%** das principais, revezando |
| Volume da etapa | `volumeDaEtapa` | Número fixo, ou caindo de forma linear treino a treino (Realização: 0,85 → 0,60) |
| Prova intermediária | `volumeDaProva` | Nos 7 dias antes de uma prova A/B, o fator cai de forma linear até **−12,5%** no dia |

### 4.2 Laço por dia: as decisões 🟢

Para cada data `i`:

1. **Etapa do dia**: `faseDe(date)`. Exceções:
   - dia de saúde → `acumulacao2` (sem fases);
   - em condicionamento **e** sem prova → as etapas de Transição e Realização viram `acumulacao2`. Com prova alvo, o atleta em condicionamento passa pela Transição e pela Realização normalmente.
2. **Efeitos da etapa** (`regras.periodizacao.etapas[etapa]`): `descansoExtra`, `descansoMaior`, `intervaloExtra`, `tipos`, `velocidadeAvancado25`, `soRitmoLeve`, `foco`, `semA3`, `volume`. O `foco` do feedback tem prioridade sobre o `foco` da etapa.
3. **Intensidades proibidas** (`proibidas`):
   - `semA3` da etapa (Acumulação 1 e 2, Recuperação) → sem A3;
   - `carga < 0` (os últimos 3 treinos ficaram pesados) → sem A3 nos **2 primeiros** treinos gerados;
   - **regra do A3 seguido**: se o treino anterior teve A3 e a recuperação não foi dispensada, o A3 só pode se repetir quando **todas** estas condições valem: a fase está em `[transicao, realizacao]`, o treino antes do anterior não teve A3 (nunca 3 seguidos), os dois treinos estão na mesma semana (segunda a domingo), a semana ainda não usou essa exceção e menos de `floor(0,35 × nº de semanas geradas)` semanas já usaram. Caso contrário o A3 fica proibido e o treino é marcado como `recuperacao: true`.
4. **Fator da principal**:
   ```
   base = saúde ? 1
        : condicionamento ? min(1, ajuste.fatorPrincipal + i × 0,02)
        : ajuste.fatorPrincipal
   fatorPrincipal = round2( base × (saúde ? 1 : volumeDaEtapa) × volumeDaProva )
   ```
5. **Dia de teste**:
   - *teste sem tempo*: o atleta não tem referência, não está em condicionamento, o teste ainda não foi marcado e já passaram 30 dias;
   - *teste da periodização*: `testeNaTransicao`, há referência, não está em condicionamento, ainda não foi marcado e é o 1º dia com fase `transicao`.
6. **Montagem**: `buildTestTraining`, ou `buildTraining` com `rulesVoltando` (regras de borboleta suavizadas para o avançado voltando de uma parada).
7. **Sobreposições**: o Específico troca a principal (se a prova tem meta), ou a Saúde troca a principal (dia de saúde).
8. **Pós-processamento**: títulos ("Série principal · 100 m costas"), retirada de `_montagem` e `_tecnica` para o `plano`, `extenso` na 1ª preparação, metros por estilo (`strokeMeters`), atualização de `bloqueadas`, `recentes` e `anterior`.
9. **Saída**: `{ date, title: "Treino N", partes, metros, minutos, plano }`.

## 5. Montagem de uma sessão: `buildTraining` (`generator.js:1070-1263`)

### 5.1 Estrutura por nível e duração (`regras.json → niveis`, `partsForLevel`) 🟢

| Nível | Aula | Partes, na ordem |
|---|---|---|
| Iniciante | qualquer (aula limitada a 50 min) | aquecimento · **principal** · solto |
| Intermediário / Avançado | ≤ 50 min | aquecimento · velocidade · solto · principal · soltura |
| | ≤ 75 min | aquecimento · velocidade · solto · principal · perna · soltura |
| | > 75 min | aquecimento · velocidade · solto · principal · **hidratação (5')** · perna · **2ª principal** · soltura |

Modificadores: "só leve" (quem nada ≤ 100 m sem parar, ou a etapa de Recuperação) → sem **velocidade**. Com nado contínuo → fica só a 1ª principal, e o contínuo entra antes dela.

🟢 O iniciante **não tem velocidade nem soltura**: o treino termina com "solto".

### 5.2 Divisão do tempo (PROVISÓRIO no código) 🟢

```
trocas         = (nº de partes nadadas − 1 [+1 se houver contínuo]) × 60 s   (tempoMorto)
segundosLivres = (aula − pausas) × 60 − trocas
pesos          = { aquecimento 15, velocidade 12, solto 5, principal 50, perna 12, soltura 6 }
orçamento(parte não principal) = segundosLivres × peso(parte) / Σ pesos das partes presentes
orçamento(principal)           = (segundosLivres − tempo REAL das outras partes [+ técnica + contínuo]) / nº de principais × fatorPrincipal
```

Exemplo (cálculo manual a partir do código, intermediário com aula de 60 min, sem pausa): 6 partes, 5 trocas = 300 s, livres = 3 300 s, Σ pesos = 100 → aquecimento ≈ 8'15", velocidade ≈ 6'36", solto ≈ 2'45", perna ≈ 6'36", soltura ≈ 3'18". A principal fica com **o que sobrar de verdade**, multiplicado pelo fator.

🟢 **O fator de volume da etapa (0,85, 0,6…) atua só no tempo da série principal.** Aquecimento, velocidade, perna e soltura mantêm a mesma fatia em todas as etapas.

### 5.3 Ordem de escolha 🟢

1. Primeiro, **todas as partes que não são a principal**, na ordem da estrutura, cada uma com o seu orçamento.
2. **Técnica**: entra no aquecimento **ou** no solto depois da velocidade, nunca nos dois (`parteDaTecnica`). A chance depende do nível e da fase (`tecnica/regras.json → porNivelEFase`).
3. **Nado contínuo**, se houver: o tempo dele sai do orçamento da principal.
4. **Série(s) principal(is)** com o tempo restante. A 2ª principal precisa ter texto diferente da 1ª e **alternar crawl e estilo** (`allowedAsSecondMain`).
5. **Intensidades da principal**: em "só leve", ou numa série escrita toda em A1, a série inteira vai em A1; senão, `drawIntensities`.
6. **Corte da técnica** se o total passar de `min(aula, máx do nível) × 1,15`: sai primeiro a do solto, depois a do aquecimento. O passo da sequência volta um.
7. **Montagem final**, parte a parte: estilo da velocidade (sorteado) e da perna (um, dois alternando ou medley); a principal "livre" vira CR; materiais por série (`rotateSetMaterials`); intervalo entre as séries; `partMontage` (guardado no plano); sorteio de "saída por intensidade" (avançado, Transição/Realização, 40%); `renderPart`.
8. **Corte por excesso**: se a soma dos minutos + trocas passar de **aula × 1,1**, sai a **perna**, depois o **solto** (e, com o contínuo, a **velocidade**).

## 6. Seleção e combinação das séries: `pickForPart` → `pickAmong`

### 6.1 Filtros eliminatórios (`pickAmong`, `seriesFits`, `variationFits`) 🟢

Uma série da biblioteca da parte só concorre se passar por todos:

| # | Critério | Fonte |
|---|---|---|
| 1 | **Adaptação a quem nada pouco** (`adaptToDistance`): se o atleta aguenta ≤ 100 m sem parar, as repetições maiores são divididas na distância que ele aguenta (4 x 100 → 8 x 50), até 200 m. Com pé de pato, os 75 m ficam (e a série exige pé de pato). Uma série que não dá para dividir, ou uma pirâmide que ficaria toda igual, é descartada | `quemNadaPouco` |
| 2 | `usos` inclui `treino` | JSON da série |
| 3 | `aulaAcimaDeMinutos` < aula | JSON da série |
| 4 | A piscina do atleta está em `piscinas` (calculado: a distância fecha na piscina) | `describe` |
| 5 | `maiorDistancia` ≤ o que o atleta nada sem parar (início da faixa: "100 a 200 m" → 100 m) | `SEM_PARAR` |
| 6 | `paraQuemNadaAte`: série só para quem nada pouco | JSON |
| 7 | O atleta nada os estilos exigidos (e "outro estilo", se for o caso) | `describe.exige` |
| 8 | Não foi usada no treino anterior (id, família ou texto), **só** em aquecimento, velocidade, principal e perna | `naoRepetirNoTreinoSeguinte` |
| 9 | 2ª principal ≠ 1ª principal | |
| 10 | Tem ao menos uma **variação** possível (estilo × material) que o atleta consegue fazer | `seriesVariations` |

### 6.2 Ajuste do número de séries (`setOptions`) 🟢

Nas séries "(Nx)" das partes aquecimento, velocidade, principal e perna, o gerador testa de `mínimo` até `N + aumentarAte[nível]`, com máximo 6, e fica com a quantidade cujo tempo estimado mais se aproxima do orçamento. O mínimo é 2 (iniciante: 1; aula ≤ 30 min: 1). O `aumentarAte` é 0 para o iniciante (que só diminui) e 1 para os demais.

### 6.3 Variações de nado e material (`seriesVariations` = `strokeOptions` × `materialOptions`) 🟢

- **Nados**: `livre` (sempre), mais, conforme `outrosNados` da série e os estilos do atleta: `medley` alternado, `medley_por_serie`, `medley_individual` (200/400 m; 100 m só em piscina de 25 m), `medley_sem_crawl` (150 m), `ida_crawl_volta_*`, `melhor_estilo_e_medley`, um **estilo** (borboleta/costas/peito até 200 m) e `estilos_por_serie`. Limite por nível: **borboleta até 100 m** para iniciante e intermediário.
- **Material**: `sem_material`, `serie_inteira` (opções da parte), `por_serie` (modelos), `fixo` (escrito no JSON), `obrigatorio` (repetições > 400 m, ou pirâmides a partir de 400 m: **pé de pato + palmar**; quem não tem o material **não recebe a série**), `obrigatorio_por_bloco` e `piramide_alternada`.
- **A3 na série** → material próprio: c/PÉ ou c/PÉ + PALM. Sem material só para o avançado, com peso 0,1.
- **Mistura de estilos** (`drawMixedStrokes`): só na principal, a partir de (2x). Nunca o mesmo estilo em duas repetições seguidas. O crawl entra em cerca de 50% das repetições (avançado 30%); em 25% das séries a variação usa 30% de crawl (avançado: 0%). A borboleta longa vira "BO/CO" ou "BO/CR". Quando a mistura cabe, ela é escolhida em **50%** das vezes.
- **Borboleta na principal** (`butterflyRule`): peso × 0,4; só repetições ≤ 100 m; com palmar + pull buoy, × 0,1. Avançado voltando de uma parada: peso 0,1 e ≤ 50 m por 30 a 60 dias, conforme o tempo parado.

### 6.4 Pontuação e sorteio 🟢

```
foraDoTempo(s) = |s − orçamento| × (s > orçamento ? 1,5 : 1)       // passar do tempo pesa 50% mais
bônus          = 90  se foco=respiração e maiorDistancia ≤ 50
               + 90  se foco=força e houver variação c/palmar sem pé de pato
               + 600 se a perna for para prova de peito/medley e houver variação sem pé de pato
repetição      = 60 × (vezes que o id, o texto e a família apareceram nos últimos 4 treinos)   // só nas partes "não repetir"
distância      = foraDoTempo − bônus + repetição
candidatas     = ordenadas por distância; ficam as que estão até max(60 s, 15% do orçamento) da melhor; no máximo 3
escolha        = sorteio ponderado pelo `peso` da série (padrão 1)
variação       = mistura com 50% de chance (se existir); senão sorteio por peso × (força & palmar ? 4) × (perna de peito & sem pé ? 10)
```

Ordem de fallback de `pickForPart`: (a) com foco de estilo, sem repetir → (b) 2ª principal: sem alternar crawl/estilo, sem repetir → (c) aceita repetir → (d) tudo isso de novo sem o foco de estilo. Se nada servir, **a parte some do treino** sem aviso (`if (!escolha) return`).

🟢 **O tempo da série é estimado antes de as intensidades serem sorteadas**, com a intensidade do bloco ou, se ela estiver em aberto, **A2** (PROVISÓRIO), e sem material. O `minutos` gravado no card **não é recalculado** depois do sorteio de A1/A3, nem depois da troca de material.

## 7. Periodização ATR no gerador: `planStages` / `periodPhases` (`generator.js:1611-1759`)

> Análise completa no P3. Aqui fica o que o gerador consome.

### 7.1 Etapas e efeitos (`regras.json → periodizacao.etapas`) 🟢

| Etapa | Fase | Dias (mín–máx) | Tipos na principal | Proíbe A3 | Volume da principal | Outros efeitos |
|---|---|---|---|---|---|---|
| Acumulação 1 | acumulação | 14–45 | 100% intensidades | ✔ | 1,00 | **+10 s de descanso** por repetição (exceto no solto) |
| Acumulação 2 | acumulação | 14–45 | 100% intensidades | ✔ | 1,00 | — |
| Transição 1 | transição | 14–30 | int 50 · AC 20 · final forte 15 · NEG 10 · POS 5 · sai/che 10 | — | **0,85** | Velocidade de 25 m do avançado a cada 25" |
| Transição 2 | transição | 14–30 | idem | — | **0,85** | `foco: força` (palmar, palmar + pull buoy) |
| Recuperação | recuperação | 7 | 100% intensidades | ✔ | **0,60** | **Só ritmo leve** (A1) e sem velocidade |
| Realização | realização | 6–8 | int 30 · AC 35 · final forte 35 | — | **0,85 → 0,60** (linear) | **Descanso +30 a 40%** (usa 35%, de 5 em 5 s, pelo menos +5 s) |

Ciclo por nível (montado **de trás para frente**, a partir da prova): iniciante e intermediário `[A, A, T]`; avançado `[A, T]`. Depois de cada Transição vem **1 semana de recuperação**. A recuperação logo antes da Realização só entra para quem treina **> 3x por semana**. Dias ideais: A 21, T 21, R 7. Sem prova: `A1 → T1 → R` (ex.: 8 semanas = 28 + 21 + 7, confirmado em `generator.test.js:1182`).

### 7.2 Algoritmo de `planStages` (resumo) 🟢

1. Encaixa a **Realização** (ideal 7, mínimo 6).
2. Volta pelo ciclo do nível (T, A, A, T…), pondo a semana de recuperação depois de cada T, enquanto couber o mínimo da etapa.
3. Se sobrou espaço e o ciclo pede outra Acumulação, divide a primeira em duas.
4. Período curto sem nenhuma Acumulação: tenta de novo com os dias **mínimos**.
5. Primeiro ciclo incompleto: tudo até a 1ª recuperação vira Acumulação (a base).
6. A periodização nunca começa pela Transição: o que vem antes da 1ª Acumulação ou Realização vira Acumulação.
7. Nomeia: a 1ª Acumulação de cada ciclo é a A1 e a seguinte a A2; a 1ª Transição é a T1 e as outras a T2.
8. Distribui os dias que sobraram: Acumulação → Transição → Realização, até o máximo de cada etapa. Se ainda sobrar ≥ 5 dias, cria uma Acumulação 1 no começo; senão, a 1ª etapa cresce.

## 8. Cálculos

### 8.1 Feedback: `feedbackAdjustment` (`generator.js:1562`) 🟢

- Considera os **3 últimos** treinos concluídos com `esforcoEsperado` (todos precisam ter nota).
- **Pesado**: as 3 notas ≥ 8 (avançado ≥ 9) **e** o esforço esperado < esse limite → `carga = −1`.
- **Fácil**: as 3 notas ≤ esperado − 2, **ou** ≤ 3 → `carga = +1`.
- Não ajusta de novo se o próximo treino já tem outro fator.
- `fatorPrincipal = clamp(base ± 0,1; 0,6; 1,1)`. Em condicionamento o máximo é 1,0, e a base inicial 0,7.
- `foco` = o motivo mais frequente (respiração ou força) entre as notas ≥ 8; em empate, vale o mais recente.
- Esforço esperado (escondido do atleta): A1 = 4 · A2 = 6 · A3 = 8 · teste = 9, tomado da intensidade mais forte da principal.

### 8.2 Tabela de tempos: `timeTable` / `repSeconds` (`regras.js:997-1033`) 🟢

```
50 m  : base = T400/8 → A1 = base−3..−2 · A2 = base−5..−4 · A3 = base−7..−6
100 m : base = T400/4 → A1 = base      · A2 = base−2      · A3 = base−4
200 m : base = T400/2 → A1 = base+4..+6 · A2 = base       · A3 = base−6..−4
400 m : AC = T400 + 30
```
Usa o meio de cada faixa. Distâncias fora da tabela (25, 75, 150, 300, 800…) são **interpoladas pelo ritmo por 100 m** das vizinhas; fora dos extremos, vale o ritmo da ponta.

Exemplo (manual, T400 = 6'00" = 360 s): 100 m A1 90 s, A2 88 s, A3 86 s · 200 m A1 185 s, A2 180 s, A3 175 s · 50 m A1 42,5 s, A2 40,5 s, A3 38,5 s.

### 8.3 Nado contínuo: `testSeriesDistance` (`generator.js:1511`) 🟢

- **Alvo**: a prova mais longa da competição alvo, limitada ao que cabe em **40% da aula** no ritmo × 1,15.
- **Início**: um passo acima do que o atleta nada hoje (anamnese).
- **Passos**: +50 m até 400 · +100 até 1 000 · +250 até 2 000 · +500 acima.
- **Desce** um passo se no último treino não nadou sem parar, se deu nota 10 onde era 8–9, ou se teve 3 treinos pesados seguidos. **Sobe** com 3 seguidos sem parar e sem ficar pesado.
- **Ritmo estimado**: `distância/100 × pace × 1,15 × fator do estilo` (costas/peito × 1,35 quando a prova é nesse estilo).

### 8.4 Tempo estimado de uma série: `estimateSeconds` (`generator.js:494`) 🟢

```
por bloco:
  nado     = (tabela(distância, intensidade do bloco ou A2)  ou  distância/100 × pace × 100/esforço%) × fator
             fator = 1,6 se perna × 0,9 se pé de pato
  descanso = blockRest(...) → restOfPhase (Realização) [exceto no solto]
  total   += vezes × repetições × (nado + descanso)
  (vezes > 1) total += (vezes−1) × max(0, intervalo − descanso)
série (vezes > 1): total = total × vezes + (vezes−1) × max(0, intervalo − último descanso)
porSensacao: duracaoMinutos × 60
```
Esforço % por intensidade: A1 65 / 70 / 75 · A2 75 / 77,5 / 80 · A3 82,5 / 83,75 / 85 (iniciante / intermediário* / avançado), AA 97,5, solto 60. *O intermediário é a média entre o meio da faixa do iniciante e o valor do avançado (**PROVISÓRIO**).

### 8.5 Descanso entre repetições: `blockRest` (`generator.js:63`) 🟢

Na ordem de prioridade:
1. `descanso` escrito no bloco do JSON.
2. Iniciante ou recém-intermediário **com intensidade definida**: o meio da faixa da intensidade (A1 0–20 → 10 s · A2 0–30 → 15 s · A3 0–60 → 30 s · AA 0–60 → 30 s).
3. Senão, a **tabela por distância e nível** (meio da faixa, interpolado). Avançado em série só de crawl usa `descansosCrawl`.
4. **Mínimo** para quem nada ≤ 400 m sem parar: A1 20 · A2 25 · A3 30 · outras 20 (exceto no solto).
5. **Acumulação 1**: +10 s (exceto no solto).
6. **Realização**: × 1,35, arredondado de 5 em 5, pelo menos +5 s (exceto no solto).

| Tabela `descansos` (s) | 50 | 100 | 200 | 400 | 800 |
|---|---|---|---|---|---|
| Iniciante | 25–40 | 30–40 | 40–60 | 60 | 120 |
| Intermediário | 15–30 | 20–30 | 40 | 60 | 120 |
| Avançado | 15–30 | 20–30 | 40 | 60 | 120 |
| Avançado, só crawl | 15–20 | 20 | 40 (150: 30 · 300: 50) | 60 | 120 |

### 8.6 Saída (a/c): `saidaFor`, `saidasDaSerie` (`generator.js:120-299`) 🟢

```
nado  = A1/A2/A3 → tabela          | "N AC" → melhor tempo estimado + N
        NEG/POS/sai-che/final forte → tabela do A2
nado ×= fator do estilo (crawl 1; costas, peito, borboleta e medley 1,35)
desc. = NEG/POS/final forte em ≤ 100 m → 25 s ; senão blockRest(intensidade ou A2/A3)
saída = arredonda5(nado + desc.)  [Realização: arredonda5(nado + desc × 1,35), pelo menos +5]
```
Ajustes:
- A2 ou A3 com saída **menor** que a do A1 **fica com a do A1** ("mais descanso perto do 100%"). Exceção: avançado na Transição ou Realização, em 40% das séries (cada intensidade fica com a sua).
- Saída **maior** que a do A1: no máximo **+20 s**.
- AC abaixo de 15 (10 AC, 5 AC) fica com a saída do 15 AC. Numa série com vários AC, a saída nunca diminui.
- Melhor tempo estimado: `A1 / (1 + (100 − esforço A1)/100)`; nos 400 m, o próprio teste.
- **Velocidade**: avançado nos 25 m a cada 30". O valor de 25" (`velocidadeAvancado25`) está configurado **só na Transição 1 e 2**, embora os comentários digam "na Realização" (ver G-20). Nos demais casos: melhor tempo do 50 proporcional à distância + 25 s.
- **Sem tempos**: no lugar da saída vai o texto "D{descanso} de descanso".

### 8.7 Intervalo entre séries: `intervalBetweenSets` / `intervalRangeFor` 🟢

- Principal: iniciante 2'–3', intermediário e avançado 2' (no cálculo de tempo usa o meio da faixa, **PROVISÓRIO**).
- Velocidade: uma saída, ou 60 s na Realização ou em séries de 8 repetições.
- Outras partes: uma saída.

### 8.8 Intensidades da principal: `drawIntensities` (`regras.js:1075`) 🟢

1. A **unidade** que recebe a intensidade: **série** (com "(Nx)", N ≥ 2), **bloco** (pirâmide) ou **repetição** (série simples).
2. Série simples de 400 m: em **70%** das vezes, "30 AC" na série toda com c/PÉ + PALM (ou c/PÉ).
3. **Tipo** por sorteio ponderado (da etapa ou o padrão). Repetições < 50 m excluem NEG, POS e final forte; `sai/che` só em séries só de 50 m; sem tempos, nada de AC.
4. Valores por tipo:
   - `intensidades`: padrões `[A1 A2 A3]`, `[A1 A2 A1 A3]`, `[A1 A2 A1 A2 A3]`, `[A1 A2 A1 A3 A1 A2 A1]` ou a escada `ladder(n)`. **Fora da Acumulação, série simples sempre vai num ritmo só.** Na Acumulação, ritmo único em 50% das vezes, ou sempre, se o atleta não tem pé de pato (o ritmo por repetição exige c/PÉ + PALM ou c/PÉ, e a série toda vai com esse material). Mais de 7 repetições → ritmo único. Sem A3 → teto A2.
   - `AC`: 20 → 15 → 10 → 5 AC (as últimas n). Sem A3, só os maiores que 10.
   - `finalForte`: "(d−25) NAD x 25 fo" (por bloco nas pirâmides).
   - `NEG`, `POS`, `sai/che`: a série toda.
5. Todas as séries com o mesmo valor → vira "série toda".
6. **A3 sempre com equipamento** (c/PÉ ou c/PÉ + PALM), só onde houver A3.

## 9. Saída e persistência 🟢

- Cada treino é `{ date, title, partes[], metros, minutos, plano }`. A estrutura está em `data-dictionary.md`.
- `buildPeriodization` (`athlete.js:534`) apaga os treinos **não concluídos de hoje em diante**, regrava todos (com `parts` e `plan` em JSON e os campos legados `warm_up`, `speed`, `main_series`, `release`) e **pula as datas que já têm treino concluído**. Tudo numa transação.
- A rota devolve os treinos **sem o `plano`**.

## 10. Reprocessamentos que reaproveitam o gerador 🟢

| Gatilho | Função | O que muda |
|---|---|---|
| 3 treinos seguidos fora do esperado, ou o nado contínuo mudou de passo | `reformulateIfNeeded` → `buildPeriodization` | **Regenera** todos os futuros |
| Faltas (inic./inter. > 3 seguidas; avançado ≥ 3 dias sem treinar; só quem treina ≤ 3x/sem) | `applyAbsenceRule` → `lightenTraining` | Só as **intensidades** dos próximos 2 treinos (avançado: 1). Degrau: A3→A2, A2→A1, AC/NEG/POS/final forte→A2. Avançado: só o A3 (e AC ≤ 10) → A2 |
| Novo tempo de 400 m | `refreshTimesFor` → `refreshTimes` | Só os **textos** (saídas e ritmos), a partir de `plano.montagem`. Se o atleta ficou sem tempo, regenera |
| Troca Geral ↔ Específico | `changeModel` → `buildPeriodization` | Regenera |
| "Não vou fazer o teste" | `answerPlannedTest` → `generateTrainings({dias: 1, semTeste})` | Troca o dia de teste por um treino normal da etapa |
| Remarcar o teste | `rescheduleTest` | Troca o conteúdo com o treino do dia escolhido |

## 11. Módulos sobrepostos (integração, detalhes no P2b) 🟢

- **Específico** (`aplicarEspecifico`): só se `modelo = especifico`, a prova tem meta e a fase é Transição ou Realização. Troca a 1ª principal por uma série da prova ou uma fracionada gerada. Limita a **metragem do treino inteiro** a 15× a prova (≤ 100 m) ou 10× (demais), encurtando a perna, o aquecimento, o solto, a soltura e a velocidade. Na Transição, a intensidade por treino segue **A3 50% / A2 40% / A1 10%**, em ordem determinística, e um treino A2 ou A1 sempre vem depois de um A3. Pode acrescentar "Saídas e técnica" fora do limite.
- **Saúde** (`aplicarSaude`): tira a velocidade (e o solto seguinte) em 95% dos treinos, troca a principal por uma ou duas séries de saúde do nível e aplica `fatorDeSaude`, que começa baixo e sobe a cada treino de saúde.
- **Técnica** (`montarTecnica`): um educativo, ou o "foco do dia" no solto (um treino sim, outro não), com estado de sequência continuado pelo histórico.

## 12. Constantes provisórias (marcadas no próprio código) 🟢

`DEFAULT_400`, `TEMPO_DAS_PARTES`, `DIAS_PADRAO`, `ESFORCO_SOLTO = 60`, `RITMO_PERNA = 1,6`, `RITMO_PE_DE_PATO = 0,9`, meio das faixas de descanso e intervalo, esforço do intermediário (média), `recemIntermediario` (razão < 0,525), A2 como intensidade padrão para estimar tempo, NEG/POS/final forte contando como A2 na recuperação.

## 13. Achados do P1 para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| G-01 | **Possível acúmulo do fator de volume entre gerações.** O `fatorPrincipal` gravado no plano já inclui o volume da etapa (ex.: 0,85) e a redução da prova intermediária. Na geração seguinte, ele vira a **base** (`ultimoPlano.fatorPrincipal` ou `fatorDoProximo`) e é multiplicado de novo pelo volume da etapa: regenerar na Transição daria 0,85 × 0,85 ≈ 0,72. Os testes só cobrem uma geração com histórico vazio (`generator.test.js:1146`). | 🟡 INFERRED (lógica lida no código; não executado) · 🔴 GAP: validar |
| G-02 | O tempo da principal (e o `minutos` do card) é estimado com **A2 e sem material**, antes do sorteio de A1/A3 e da troca de material, e não é recalculado depois. | 🟢 CONFIRMED |
| G-03 | A recuperação do A3 olha o **treino anterior**, não as horas passadas. `intensidades.*.recuperacaoHoras` (0–6, 12–24, 24–48 h) é validado, mas **não é usado** pelo gerador. O comentário fala em "até 48 h". | 🟢 CONFIRMED |
| G-04 | `intervaloExtra` é lido da etapa, mas **nenhuma etapa o define**. O comentário "Acumulação 1: maior" (`generator.js:1221`) contradiz o objetivo da A1 no JSON ("intervalo entre as séries é o normal"). | 🟢 CONFIRMED |
| G-05 | O cabeçalho de `generator.js` (linhas 1-11) e o README dizem que a intensidade e as fases da temporada ainda são ignoradas. O código aplica as duas. Documentação desatualizada. | 🟢 CONFIRMED |
| G-06 | `recoveryWaived` exige **≤ 2 treinos/semana E aula < 60 min**. O comentário do JSON diz "até 2x por semana **(ou** aula curta)". | 🟢 CONFIRMED (divergência de texto) |
| G-07 | O **Específico** e a **Saúde** não recebem as `proibidas`: a recuperação do A3, a carga pesada e a Acumulação sem A3 não se aplicam às séries que eles colocam. Na Transição, o Específico pode pôr A3 em treinos seguidos. | 🟢 CONFIRMED (as proibições não são passadas) · 🟡 INFERRED (efeito prático) |
| G-08 | O volume por etapa reduz só a principal. Partes fixas mantêm a sua fatia, então a redução do treino inteiro é menor que o percentual sugere. | 🟢 CONFIRMED |
| G-09 | O volume é controlado por **tempo**. Não existe meta de metragem por etapa, nível ou semana: os metros são consequência das séries que cabem no tempo. | 🟢 CONFIRMED |
| G-10 | A estrutura do iniciante não tem velocidade nem soltura. | 🟢 CONFIRMED |
| G-11 | `testeNaPeriodizacao.quando` e `excecao.quando: "fim_realizacao"` **não são lidos**. A prova de 400 m em piscina só desliga o teste. | 🟢 CONFIRMED |
| G-12 | Os defaults do código divergem do JSON (`parteDaAula` 0,6 × 0,4; `fatorMinimo` 0,5 × 0,6). O JSON prevalece. | 🟢 CONFIRMED (baixo impacto) |
| G-13 | `hardestIntensity` conta 5–10 AC como A3, e `lightenTraining('tirarA3')` trata 1–10 AC. Sem efeito na prática (os AC gerados são 20/15/10/5). | 🟢 CONFIRMED (baixo impacto) |
| G-14 | O estado da técnica e o feedback usam só os **10 últimos** treinos concluídos. Uma sequência de técnica feita há mais de 10 treinos pode recomeçar. | 🟡 INFERRED |
| G-15 | Condicionamento: o +0,02 por treino conta pelo **índice na geração atual** e recomeça do fator gravado a cada regeneração. | 🟢 CONFIRMED |
| G-16 | O limite "A3 seguido em até 35% das semanas" conta as semanas **desta geração**, não as da periodização inteira. | 🟢 CONFIRMED |
| G-17 | Se nenhuma série servir para uma parte, ela some do treino sem aviso. | 🟢 CONFIRMED |
| G-18 | O sorteio usa `Math.random`: a mesma entrada produz treinos diferentes a cada geração. Só os testes injetam `random`. | 🟢 CONFIRMED |
| G-19 | O README diz "próximas duas semanas", mas a geração vai até o fim da preparação (≤ 366 dias). | 🟢 CONFIRMED |
| G-21 | O campo **lesões** (`injuries`, texto livre da anamnese) é guardado, mas **não influencia** a geração. Nenhuma referência no gerador nem nos módulos. | 🟢 CONFIRMED · 🔴 GAP: intenção |
| G-20 | A velocidade de 25 m do avançado a cada 25" está configurada na **Transição 1 e 2** (`velocidadeAvancado25`). Os comentários de `generator.js:152` e de `regras.json → saidas._comentarioVelocidade` dizem "na Realização". Código e documentação discordam sobre a etapa. | 🟢 CONFIRMED (divergência) · 🔴 GAP: qual é a intenção |

### Lacunas que exigem validação humana (🔴)

- L-01: a origem metodológica dos pesos de tempo por parte (15/12/5/50/12/6).
- L-02: se o fator de volume da etapa deveria valer para o treino todo ou só para a principal.
- L-03: se a recuperação do A3 deveria ser por horas (o JSON tem `recuperacaoHoras`) ou por treino.
- L-04: os limiares de `computeLevel` e o `DEFAULT_400` por nível.
- L-05: a proporção Específico A3/A2/A1 e o limite de 15×/10× a prova.

---

# P2 — Biblioteca de séries

> Arqueólogo · 2026-11-27 · nível **completo**
> Escopo: `server/series/index.js`, os 6 `*.json` da biblioteca, `server/series/LEIAME.md` e as funções de `regras.js` e `generator.js` que **classificam, selecionam, combinam e adaptam** as séries. A pontuação do sorteio, o tempo e as intensidades já estão no P1 (§6 e §8) e aqui só aparecem por referência.
> Fluxogramas: `flowcharts/biblioteca-series.md`.

## 1. Arquivos e responsabilidades

| Arquivo | Papel |
|---|---|
| `server/series/index.js` (369 linhas) | Enums do domínio (`PARTS`, `NADOS`, `INTENSIDADES`, `USOS`, `MATERIAIS`, `PISCINAS`, `OUTROS_NADOS`, `PROVAS`), **validação** (`validate`), **metadados calculados** (`describe`), regras de provas de piscina (`canAlternateMedley`, `individualMedleyPools`, `canSwimInStroke`, `canSwimMedleyWithoutCrawl`), `fitsSession`, **carga** (`loadPart`, `loadLibrary`). |
| `aquecimento.json` · `velocidade.json` · `solto.json` · `principal.json` · `perna.json` · `soltura.json` | **Catálogo bruto**: uma lista de séries por parte do treino. |
| `server/series/LEIAME.md` (780 linhas) | Guia do treinador: como cadastrar séries e o que cada regra do `regras.json` faz. É documentação, e o código não o lê. |
| `server/series/regras.js` | `materialOptions`, `strokeOptions`, `seriesVariations`, `drawMixedStrokes`, `drawMixedStrokesInGroup`, `allowedAsSecondMain`, `strokeCategory`. |
| `server/generator.js` | `adaptToDistance`, `seriesFits`, `variationFits`, `setOptions`, `pickForPart`, `pickAmong`, `butterflyRule`, `variationsForFocus`, `athleteForMain`, `rotateSetMaterials`, `withLegStroke`, `withSpeedStroke`, `withCrawl`. |

## 2. Armazenamento e ciclo de vida 🟢

- **Um arquivo JSON por parte.** O nome do arquivo é a parte (`PARTS = aquecimento, velocidade, solto, principal, perna, soltura`, `index.js:12`). Cada arquivo é uma lista `[ {série}, ... ]`. Um arquivo que não existe vira `[]` sem erro (`loadPart`, `index.js:351`).
- **Carga quando o servidor sobe e falha rápida.** `server/index.js:20` chama `loadLibrary()`, mostra a contagem por parte e, se houver erro, encerra o processo com `process.exit(1)`. Um JSON inválido ou uma série com problema **impedem o servidor de subir** (`index.js:347-364`).
- **A biblioteca é carregada duas vezes ao subir**: uma em `server/index.js:20` (só para conferir) e outra em `app.js:383` (`createAthleteRoutes({ library: loadLibrary() })`), que é a usada pelas rotas. Depois disso ela fica em memória, sem recarga: **mudar um JSON exige reiniciar o servidor**.
- **Imutável em tempo de execução.** O gerador só lê `library[parte]`. As variações e adaptações são objetos novos, criados com `describe({...})`.
- **Não há banco nem API para séries.** O catálogo vive só no código-fonte. Não existe tela de cadastro, e o "cadastro" é editar o JSON (LEIAME §"Como cadastrar").
- **Séries fora da biblioteca** (fontes paralelas, 🟢):
  - `regras.json → diaDoTeste.completarCom` (`teste-rec-10x100`, `teste-rec-10x50`). A validação é rasa (`regras.js:117-120`, só o formato), e **não passa por `validate()`**;
  - séries sintéticas do próprio gerador (nado contínuo da série de teste, `generator.js:1138-1143`; séries do dia do teste, `generator.js:1420-1434`);
  - `server/especifico/series.json`, `server/saude/`, `server/tecnica/` (P2b).

## 3. Catálogo atual (inventário) 🟢

Contagem feita direto dos JSON:

| Parte | Séries | Só para quem nada pouco (`paraQuemNadaAte`) | Com `outrosNados` | Volume (m) | Observações |
|---|---|---|---|---|---|
| aquecimento | 12 (11 de treino + 1 de teste) | 4 (≤ 100 m) | 0 | 0–400 | `aq-ate-aquecer` é `porSensacao` (15 min) e `usos: ["teste"]`. Duas séries "indo crawl, voltando estilo" e duas "voltando medley" (ida e volta com `nado` em par). |
| velocidade | 10 | 0 | 4 | 60–400 | Todas `forte` (ou trechos 15 m forte + 10 m solto). Tiros de 15 m (`vel-4x15`, `vel-8x15`) funcionam em qualquer piscina. Medley em `8x25`, `(2x) 8x25`, `16x25`; medley **ou** estilo em `(4x) 4x25`. |
| solto | 4 | 2 | 0 | 100–200 | Todas com a observação "Pode ser feito com pull buoy". |
| principal | **44** = 34 gerais + 10 de condicionamento | 10 (≤ 200 m) | **1** (`pri-6x150`) | 200–2 800 | A intensidade fica em aberto em todas as gerais (sorteada, P1 §8.8). As de condicionamento `8x25`/`(2x) 8x25`/`16x25`/`(4x) 4x25` vêm em A1 fixo. Família `150-pe-palmar` (4, 5 e 6 x 150, peso 0,5). |
| perna | 6 | 0 | 1 (`perna-400`) | 400–800 | **Nenhuma** tem intensidade escrita. `perna-400` tem pé de pato fixo e as variações ida crawl/volta borboleta-costas ou melhor estilo. |
| soltura | 5 | 2 | 0 | 100–400 | `soltura-400`: `aulaAcimaDeMinutos: 90`, `peso: 0.25`. |
| **Total** | **81** (80 de treino) | 18 | 6 | | |

**Tipologia das 34 principais gerais** (🟡, classificação do Arqueólogo, não existe no código): repetições contínuas longas (`3x800`, `5x400`, `5x300`, `6x300`, `6x250`, `8x200`, `10x200`), repetidas com (Nx) (`(2x) 10x100`, `(3x) 10x50`, `(3x) 4x100`, `(4x) 4x100`, `(4x) 3x200`, `(4x) 4x50`, `(6x) 4x50`, `(4x) 4x75`, `(3x) 6x50`...), séries únicas (`16x100`, `20x50`, `6x150`), **pirâmides** de vários blocos sem `vezes` (`piramide-400-50`, `piramide-50-200-50`, `piramide-400-50-400`) e **grupos** de vários blocos com `vezes` (`(3x) 1x100, 2x75, 3x50, 4x25`, `(2x) 1x200, 4x50`...).

### 3.1 Eixos de classificação 🟢

A biblioteca classifica as séries **só** por:

| Eixo | Fonte | Efeito |
|---|---|---|
| Parte do treino | nome do arquivo | qual parte pode receber a série |
| Uso | `usos` (treino/teste) | `teste` só no aquecimento do dia do teste (`generator.js:1409`, o primeiro encontrado) |
| Público | `paraQuemNadaAte` | a série **só** vai para quem nada até X sem parar |
| Duração da aula | `aulaAcimaDeMinutos` | a série só entra acima desse tempo |
| Frequência | `peso` | peso no sorteio entre as 3 finalistas |
| Equivalência | `familia` | séries parecidas contam como a mesma para não repetir |
| Nados alternativos | `outrosNados` | abre as variações de estilo e medley |
| Calculados | `volume`, `maiorDistancia`, `exige`, `piscinas` | filtros de aptidão (§4) |

🟢 **Não há classificação por nível, fase ATR, intensidade, objetivo, estilo da prova nem foco do treino no JSON.** Tudo isso vem do `regras.json` e do gerador, na hora de montar o treino. A mesma série serve para o iniciante e para o avançado, e o que muda é o número de séries (`setOptions`), as intensidades, o material e os descansos.

## 4. Metadados calculados: `describe` (`index.js:110-127`) 🟢

```
usos           = serie.usos ?? ['treino']
peso           = serie.peso ?? 1
outrosNados    = serie.outrosNados ?? []
volume         = (serie.vezes ?? 1) × Σ blocos (bloco.vezes ?? 1) × repeticoes × distancia
maiorDistancia = max(bloco.distancia)                      // o que o atleta precisa aguentar sem parar
exige.estilos  = estilos nomeados nos blocos (medley ⇒ os 4; 'livre' e 'estilo' não contam)
exige.outroEstilo = algum bloco com 'estilo'               // precisa nadar ao menos um não-crawl
exige.material = união de bloco.material (na ordem de MATERIAIS)
piscinas       = porSensacao ? [25, 50] : poolsFor(blocos)
```

**`poolsFor`, ou seja, em que piscina a série fecha:**

| Caso | Regra | Exemplo |
|---|---|---|
| Tiro curto (5–20 m, múltiplo de 5) | qualquer piscina | `4 x 15 m` → 25 e 50 |
| Distância simples | `distancia % piscina === 0` | `8 x 25` → só 25 · `4 x 75` → só 25 |
| Ida e volta (`nado` em par) | nº de piscinas par | `100 indo crawl, voltando estilo` → 25 e 50 |
| Volta medley | voltas múltiplas de 4 | `200 indo crawl, voltando medley` → só 25 (na de 50 são 2 voltas) |

**Regras de provas de piscina** (`PROVAS`, `index.js:44-61`): borboleta, costas e peito até **200 m** por repetição. Medley individual em 200/400 m (**100 m só na piscina de 25 m**). Medley sem crawl em **150 m** (BO-CO-PE). Medley alternado só com repetições em **múltiplo de 4** e até 200 m. Crawl e livre sem limite.

## 5. Validação: `validate` (`index.js:133-339`) 🟢

Devolve uma lista de mensagens em português, uma por problema, com a série e o campo. As regras:

- **Série:** só os campos de `SERIE_KEYS`. O `id` em kebab-case e **único no arquivo** (não entre arquivos, 🟢). O `texto` obrigatório. `observacao` com até 200 caracteres. `aulaAcimaDeMinutos` de 1 a 240. `paraQuemNadaAte` de 25 a 2000. `peso` > 0 e ≤ 10. `usos` ⊂ {treino, teste}. `vezes` de 1 a 10, **só com 2 ou mais blocos**. O `materialPorSerie` precisa ter um item por série do `vezes` (da série ou do bloco único).
- **`outrosNados` × provas:** `medley`/`melhorEstiloEMedley` precisam de medley possível (alternado, individual ou sem crawl). `idaCrawlVolta*` precisa de distância múltipla de 50. `estilo`/`melhorEstiloEMedley` precisam de repetições ≤ 200 m.
- **`porSensacao`:** `blocos: []` e `duracaoMinutos` de 1 a 60. O `duracaoMinutos` é proibido nas outras séries.
- **Bloco:** só os campos de `BLOCO_KEYS`. `repeticoes` de 1 a 50. Distância múltipla de 25 (25–3000) ou tiro de 5–20 m. `nado` do enum ou um par ida/volta. **Estilo acima de 200 m é recusado.** Medley precisa estar em distância de prova. `intensidade` **ou** `trechos`, nunca os dois. Os trechos (≥ 2, múltiplos de 5) precisam **somar a distância**. `descanso` de 0 a 600 s. `material` do enum.
- **Piscina:** a série precisa fechar em ao menos uma piscina.

🟢 **O que a validação não confere:** se o `texto` bate com os `blocos` (o texto é livre), id repetido **entre** arquivos e as séries de `regras.json → diaDoTeste.completarCom`. Ver B-05 e B-06.

## 6. Seleção: da biblioteca à série escolhida

Ordem efetiva dentro de `pickAmong` (`generator.js:958-1033`), para cada série de `library[parte]` (🟢):

| # | Etapa | Função | Resultado |
|---|---|---|---|
| 1 | **Adaptar** a quem nada ≤ 100 m sem parar | `adaptToDistance` | série igual, adaptada ou `null` (descartada). Ver §8 |
| 2 | **Aptidão** | `seriesFits` | `usos` tem treino · `fitsSession` · piscina · `maiorDistancia` ≤ o que aguenta (ou `exigePe`) · `paraQuemNadaAte` · estilos exigidos · outro estilo |
| 3 | **Não repetir** | `evitar` (id, `familia:`) | só com `naoRepetirNoTreinoSeguinte` (aquecimento, velocidade, principal, perna) |
| 4 | 2ª principal ≠ 1ª | id e texto | |
| 5 | **Número de séries** | `setOptions` | variantes (Nx) e a que mais se aproxima do tempo (estimada **sem material**). As que ficam com o texto igual ao do treino anterior saem |
| 6 | **Variações** | `seriesVariations` = `strokeOptions` × `materialOptions` (§7) | filtradas por `variationFits` (material que o atleta tem, piscina) e por `exigePe` |
| 7 | Borboleta na principal | `butterflyRule` | sem borboleta inteira > 100 m. Peso × 0,4 (× 0,1 com palmar + pull buoy) |
| 8 | **Mistura de estilos** | `drawMixedStrokes` | uma variação `misto` a mais, se couber |
| 9 | **Foco do estilo da prova** | `variationsForFocus` | substitui as variações por crawl, prova ou outros (P1 §6) |
| 10 | Alternância da 2ª principal | `allowedAsSecondMain` | 1ª de estilo ⇒ 2ª de crawl, e vice-versa |
| 11 | **Pontuação e sorteio** | P1 §6.4 | até 3 finalistas, sorteio pelo `peso`. Mistura em 50% das vezes |

**Depois da escolha** (`buildTraining`, `generator.js:1206-1220`, 🟢): `withSpeedStroke` (velocidade: sorteia o estilo da série "livre"), `withCrawl` (principal "livre" vira **CR** no card), `withLegStroke` (perna: um estilo, dois alternando ou MD) e, por último, **`rotateSetMaterials`** (§7.3), que **reescreve o material** das séries (Nx) da principal e da velocidade.

**Fallback** (`pickForPart`, 🟢): com foco e sem repetir → (2ª principal) sem alternar → aceitando repetir → tudo de novo sem o foco. Se nada servir, a parte **sai do treino** (G-17).

**Atleta visto pela principal** (`athleteForMain`, `generator.js:759-772`, 🟢): com prova no crawl (triatlo, águas abertas, livre), a principal só enxerga `strokes = ['crawl']`. Com prova num estilo, enxerga `crawl` mais os estilos das provas, e o `bestStroke` vira o estilo da prova. A prova de medley não muda nada. Assim, **as variações possíveis dependem da prova**, não só da anamnese.

## 7. Combinação: nado × material

### 7.1 `strokeOptions` (`regras.js:580-652`): de `outrosNados` para as variações de nado 🟢

`livre` sempre entra. Depois, para cada item de `outrosNados`:

| `outrosNados` | Variações geradas | Condição (além dos estilos que o atleta nada) |
|---|---|---|
| `medley` | `medley` (alternado: "medley" em 25/50, "medley alternado (um estilo por repetição)" em 100/200) | os 4 estilos · repetições em múltiplo de 4, ≤ 200 m · borboleta dentro do limite do nível |
| | `medley_por_serie` (1ª BO, 2ª CO, 3ª PE, 4ª CR) | o mesmo, com nº de séries múltiplo de 4 |
| | `medley_individual` | os 4 estilos · 200/400 m (100 m só na piscina de 25 m) → restringe `piscinas` |
| | `medley_sem_crawl` | BO, CO e PE · repetições de 150 m |
| `estilo` | uma variação por estilo (borboleta/costas/peito) que o atleta pode nadar | repetições ≤ 200 m · `limitesPorNivel` (borboleta ≤ 100 m para iniciante e intermediário) |
| | `estilos_por_serie` (os estilos se alternam série a série) | > 1 série e > 1 estilo |
| `melhorEstiloEMedley` | `melhor_estilo_e_medley` | melhor estilo existente · ≤ 200 m · medley sem crawl **ou** individual |
| `idaCrawlVoltaBorboletaECostas` | `ida_crawl_volta_borboleta_e_costas` | BO e CO · nº de voltas par em cada piscina |
| `idaCrawlVoltaMelhorEstilo` | `ida_crawl_volta_melhor_estilo` | se o melhor estilo for **peito**, a volta é borboleta **ou** costas (perna com pé de pato não tem pernada de peito) |

**Melhor estilo** (`bestStrokeOf`, `regras.js:762-768`): o da anamnese, se couber na série. Se a anamnese tem um melhor estilo que não cabe na série, o resultado é `null` (para não chamar outro estilo de "ME"). Sem resposta na anamnese, vale o primeiro na ordem borboleta, costas, peito.

### 7.2 `materialOptions` (`regras.js:448-547`): árvore de decisão 🟢

1. **`materialPorSerie` no JSON**: se o atleta tem todos os itens, `por_serie` com o material escrito. Se não tem, **`sem_material`, com a série toda nadando** (ver B-04).
2. **Material escrito no bloco** (`exige.material`): `fixo`. O gerador não mexe, e quem não tem o material já foi barrado em `seriesFits`/`variationFits`.
3. **Material obrigatório** (`materialObrigatorio`: repetição > 400 m, ou ≥ 400 m em pirâmide) → **pé de pato + palmar**. Quem não tem os dois **perde a série** (`return []`). Se todos os blocos precisam, `obrigatorio`. Se só alguns, `obrigatorio_por_bloco` (o resto nadando).
4. **Intensidade com material próprio** (A3 escrito no bloco): as opções de `intensidades.A3.material`, mais `sem_material` só para o nível de `semMaterialSo`, com `pesoSemMaterial`.
5. **Regra da parte** (`rules.material[parte]`): `sem_material` (sempre, a não ser com `semMaterial: soQuemNadaPeito`, que hoje **não está configurado**), mais `serie_inteira` para cada opção que o atleta tem (com `pesoComMaterial`, que é 3 na perna), mais os modelos `porSerie` para o nº de séries (só a velocidade tem modelos "2" e "4").
6. **Pirâmide** (vários blocos e **sem** `vezes`) com `piramides: material_diferente_por_distancia` (só a principal): todas as **arrumações sem repetição** das opções, mais "nadando", por distância distinta (`arrangements`). O material obrigatório não se repete. "Tudo nadando" fica de fora porque já existe.

Partes **sem** regra de material (aquecimento, solto, soltura): só `sem_material`. 🟢

### 7.3 `rotateSetMaterials` (`generator.js:409-470`): material entre as séries (Nx) 🟢

Vale para a **principal e a velocidade** (`materialEntreAsSeries.partes`) com 2 ou mais séries. Fica de fora quando o material está no JSON (`exige.material`, `materialPorSerie`) ou quando o padrão é `fixo`/`obrigatorio`/`obrigatorio_por_bloco`.

```
opcoes      = [nadando] + opções da parte que o atleta tem          // < 2 opções: não mexe
permitidas  = série com A3 ou exigePe → só opções com pé de pato
preferência = embaralhada, depois ordenada por peso:
              1ª série nadando: −3 se comecaNadando (85% iniciante/intermediário, 30% avançado)
              séries seguintes nadando: +2 em 80% das vezes (empurra para material)
              foco "força" e só braços (palmar sem pé): −2 em 80%
              borboleta: pé de pato −2,5; palmar + pull buoy evitado em 90%
busca       = backtracking: nenhuma série com o mesmo material da anterior
              (exceto quando duas séries seguidas só têm uma opção cada)
sem solução = fica a 1ª preferência de cada série (pode repetir)
saída       = { padrao: 'por_serie', series: [...], material: união }
```

🟢 **Consequência:** a rotação **substitui** o material sorteado em `pickAmong` (`sem_material`, `serie_inteira`, os modelos `porSerie` da velocidade e os pesos de foco). Ver B-02.

### 7.4 Estilo escrito no card 🟢

- **Principal "livre"** → **CR** (`withCrawl`).
- **Velocidade "livre"** → estilo sorteado entre os que o atleta nada. O estilo da prova pesa 4 (`estiloDaProva.velocidade.pesoDaProva`), e o triatlo e a maratona aquática ficam só no crawl.
- **Perna** (`withLegStroke`): formato `um` 5 · `dois` 3 (só com mais de uma repetição) · `medley` 2 (só sem pé de pato, com os 4 estilos e repetição múltipla de 4 × piscina). Crawl pesa 2 e o estilo da prova pesa 4. **Com pé de pato, nada de peito nem medley.**

## 8. Adaptação

### 8.1 A quem nada pouco: `adaptToDistance` (`generator.js:711-745`) 🟢

Só vale quando a série tem `maiorDistancia` acima do que o atleta aguenta **e** ele aguenta ≤ `quemNadaPouco.paraQuemNadaAte` (**100 m**). Com `SEM_PARAR`, isso cobre "até 50" e "50 a 100" (→ 50 m) e "100 a 200" (→ 100 m). Para cada bloco:

1. distância ≤ o que aguenta → fica;
2. tem pé de pato e distância ≤ **75 m** → fica, e a série passa a **exigir pé de pato** (`exigePe: 75`);
3. distância > **200 m** (`maiorRepeticao`), ida e volta ou trechos → **a série é descartada**;
4. senão, divide no primeiro pedaço de `[aguenta, 50, 25]` que divide a distância: `repeticoes × (distancia / pedaço)`.

Depois, **funde blocos iguais vizinhos** ("2 x 100, 2 x 100" → "4 x 100"). Descarta a série se ela tinha vários blocos e virou um só (sem `vezes`), e também se a pirâmide ficou toda igual. **Reescreve o `texto`** por regex (`generator.js:739-743`), mantendo o que vem depois da estrutura numérica (ex.: "com pé de pato e palmar"). O `id`, a `familia` e o `peso` **continuam os mesmos**.

Exemplos (🟢, conta feita a partir do código):

| Atleta | Série | Resultado |
|---|---|---|
| aguenta 50 m | `10 x 200` | `40 x 50` |
| aguenta 50 m | `6 x 300` | descartada (300 > 200) |
| aguenta 100 m | `6 x 150` | `18 x 50` |
| aguenta 100 m | `8 x 50, 4 x 100, 2 x 200, 4 x 100, 8 x 50` | `8 x 50, 12 x 100, 8 x 50` (a pirâmide perde o formato) |
| aguenta 50 m, com pé de pato | `(3x) 1 x 100, 2 x 75, 3 x 50, 4 x 25` | `(3x) 2 x 50, 2 x 75, 3 x 50, 4 x 25`, só com pé de pato |
| qualquer um ≤ 100 m | `400 perna com pé de pato`, `1 x 400, 2 x 200...`, `3 x 800` | descartadas |

Quem aguenta **200 m** ("200 a 400") **não é adaptado**: as séries com repetições > 200 m simplesmente não passam em `seriesFits`. As séries de condicionamento (`paraQuemNadaAte: 200`) servem só para quem aguenta até 200 m. 🟢

### 8.2 Ao tempo da aula: `setOptions` (`generator.js:933-956`) 🟢

Precisa de **texto** começando com `(Nx) ` **e** de N igual ao `vezes` (da série ou do bloco único). Séries com `materialPorSerie` não são ajustadas. Opções: de `minimo` (2; iniciante 1; aula ≤ 30 min 1) até `N + aumentarAte` (iniciante 0, demais 1), com máximo 6. "(1x)" some do texto. Detalhes no P1 §6.2.

### 8.3 Às restrições do atleta 🟢

Estilos (`exige`, `strokeOptions`), material (`variationFits`, `materialOptions`), piscina (`piscinas`, também por variação), nível (borboleta ≤ 100 m), prova (`athleteForMain`, foco de estilo) e volta de parada do avançado (borboleta com peso 0,1 e ≤ 50 m, `regras.json → borboleta.voltandoDaParada`).

## 9. Achados do P2 para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**
> **Aprovado por Vinicius em 2026-11-27.** Os achados **B-01, B-02, B-03, B-04 e B-07** foram marcados como **importantes** e ficam para a etapa posterior de discussão e planejamento das melhorias. **Não se define agora o comportamento correto.** As lacunas L-06 a L-09 ficam abertas, aguardando validação humana.

| ID | Achado | Confiança |
|---|---|---|
| B-01 | **A documentação da mistura de estilos está desatualizada.** O LEIAME (linhas 144-169), o comentário solto de `regras.js:18-19` e o docstring de `drawMixedStrokes` (`regras.js:770-775`) descrevem formatos **igual / espelhado / diferentes**, dizem que "o crawl fica de fora" e falam em séries "(3x) ou (4x)". O código não tem formatos: nunca repete o estilo em seguida (então o "igual: costas, costas, costas" é impossível), **inclui o crawl** em cerca de `parteDeCrawl` das repetições e começa em (2x) (`minimoDeSeries: 2`). O `regras.json → misturaDeNados._comentario` descreve o comportamento atual. | 🟢 CONFIRMED (divergência) |
| B-02 | **O `rotateSetMaterials` sobrescreve o material sorteado** nas séries (Nx) da principal e da velocidade. Na prática: (a) os modelos `material.velocidade.porSerie` ("2" e "4") **não chegam ao card** quando o atleta tem ≥ 1 material, porque toda série com 2 ou 4 séries é rotacionada; o LEIAME (linha 242) diz que "O (4x) é sempre: 1ª c/PÉ, 2ª c/PÉ + PALM, 3ª c/PALM, 4ª c/PALM + BOIA"; (b) com ≥ 1 material, **uma série (Nx) nunca sai toda nadando nem com o mesmo material em todas as séries**, o que contradiz o LEIAME ("pode sair nadando ou com um material na série inteira"); (c) o peso ×4 do foco "força" em `pickAmong` é descartado e substituído pelo viés próprio da rotação. | 🟢 CONFIRMED (caminho do código) · 🟡 INFERRED (efeito no card; não executado) · 🔴 GAP: qual é a intenção |
| B-03 | **Pouca variedade de estilo na principal sem prova.** Só 1 das 44 principais tem `outrosNados` (`pri-6x150`). Sem prova num estilo, a principal só sai num estilo pela mistura (`misto`, 50% quando cabe, a partir de (2x) ou em pirâmides/grupos). Uma série inteira num estilo ("6 x 100 costas") só aparece com o foco de prova (`variationsForFocus` injeta `estilo`). | 🟢 CONFIRMED (catálogo) · 🟡 INFERRED (efeito) |
| B-04 | **Quem não tem o material de `materialPorSerie` faz a série toda nadando, e o card continua com a observação do material.** `pri-cond-2x-100-75-50-25` tem `observacao: "1ª série nadando..., 2ª com pé de pato."`. Sem pé de pato, `materialOptions` devolve `sem_material` (`regras.js:455`), mas `renderPart` mostra a observação (`generator.js:1311`). | 🟢 CONFIRMED (caminho) · 🟡 INFERRED (texto final) |
| B-05 | **O `texto` é livre e não é conferido contra os `blocos`.** O ajuste de séries (`setOptions`) depende do texto começar com `(Nx) `, e a adaptação (`adaptToDistance`) reescreve o texto por regex. Um texto que não segue o padrão "(Nx) R x D, ..." faz a série não ser ajustável, ou fica com a estrutura duplicada depois da adaptação. Hoje todos os textos seguem o padrão. | 🟢 CONFIRMED (dependência) · 🟡 INFERRED (risco) |
| B-06 | **Validação parcial:** o `id` só é único **dentro** de cada arquivo, e as séries de `diaDoTeste.completarCom` só passam por uma checagem de formato (`regras.js:117`). O "não repetir" e o histórico usam o `id` sem a parte (`serieId` no plano). | 🟢 CONFIRMED · 🟡 INFERRED (risco baixo: os prefixos `aq-`, `vel-`, `pri-`... são convenção) |
| B-07 | **A adaptação pode gerar séries longas em repetições** (`10 x 200` → `40 x 50`, acima do limite de 50 repetições que o `validate` impõe às séries escritas) e **desfaz o formato das pirâmides** (`8 x 50, 12 x 100, 8 x 50`). O tempo da parte acaba escolhendo outra, mas a série adaptada concorre normalmente. | 🟢 CONFIRMED (conta) · 🔴 GAP: se isso é aceitável para a metodologia |
| B-08 | **Mudar ou apagar um `id`** quebra o "não repetir" com o histórico (o `id` antigo deixa de bater). O reprocessamento não é afetado, porque o `plano` guarda uma cópia da série (`generator.js:1270-1274`). | 🟡 INFERRED |
| B-09 | `regras.json → material.perna.semMaterial: "soQuemNadaPeito"` é documentado no LEIAME e validado (`regras.js:314`), mas **não está ativo** no JSON: hoje qualquer atleta pode receber perna sem pé de pato. | 🟢 CONFIRMED |
| B-10 | **Perna sem intensidade escrita** em todas as 6 séries. A intensidade da perna fica a cargo do gerador (a analisar no P5). | 🟢 CONFIRMED · 🔴 GAP: P5 |
| B-11 | O LEIAME (linha 52) diz que a intensidade em aberto "é o caso da série principal, **por enquanto**" (o `index.js:283` só diz "definida na hora de gerar o treino"). O "por enquanto" indica uma decisão de design pendente. | 🟢 CONFIRMED (texto) · 🔴 GAP |
| B-12 | A biblioteca é carregada **duas vezes** ao subir (`server/index.js:20` e `app.js:383`). Sem efeito funcional, e não há recarga a quente. | 🟢 CONFIRMED (baixo impacto) |

### Lacunas que exigem validação humana (🔴)

- L-06: a intenção do material nas séries (Nx): rotação obrigatória (código) ou modelos fixos e série inteira (LEIAME e `porSerie`)? (B-02)
- L-07: se a adaptação a quem nada pouco deve preservar o formato das pirâmides e limitar o nº de repetições (B-07).
- L-08: se a principal deveria ter mais séries com `outrosNados` (estilo e medley) fora do foco de prova (B-03).
- L-09: a origem metodológica das 44 principais e dos pesos (0,25 e 0,5): o treinador validou o catálogo atual?

---

# P2b — Bibliotecas especializadas: Específico · Saúde · Técnica

> Arqueólogo · 2026-11-27 · nível **completo**. Fluxogramas em `flowcharts/especifico-saude-tecnica.md`. Estruturas em `data-dictionary.md` §7 a §10.
> Como nas seções anteriores, este texto descreve o que o código **faz**. Ele não valida a metodologia, mesmo quando o código atribui a regra ao "treinador".

## 1. Arquivos e responsabilidades 🟢

| Arquivo | Papel |
|---|---|
| `server/especifico/index.js` (487 linhas) | Elegibilidade e validação da prova; troca a principal pela "série da prova" na Transição e na Realização; limite de metragem; "Saídas e técnica". |
| `server/especifico/regras.json` | Fases, grupos de distância, ritmos, limite 15×/10×, volume máximo em RP, descanso proporcional, A3/A2/A1 da Transição, fracionadas, outras provas, versões curtas das partes. |
| `server/especifico/series.json` | **71 séries** por grupo de distância e fase. |
| `server/saude/index.js` (183 linhas) | Troca a principal pela série de saúde nos dias de saúde; tira a velocidade; 2ª série. |
| `server/saude/regras.json` + `LEIAME.md` | Chance de velocidade, 2ª série, volume progressivo, ritmos, nado contínuo, textos de explicação. |
| `server/saude/series.json` | **69 séries** (23 por nível). |
| `server/tecnica/index.js` (206 linhas) | Onde a técnica entra, qual educativo, "foco do dia" e o estado das sequências. |
| `server/tecnica/regras.json` | Partes e minutos mínimos, repetições por nível, foco do dia, chance por nível × fase, conteúdos fora. |
| `server/tecnica/educativos.json` + `treinador.json` | **234 + 13 itens** (educativos da planilha + técnicas e fundamentos do treinador). |

Os três módulos têm testes próprios: `especifico.test.js` (11), `saude.test.js` (9) e `tecnica.test.js` (9).

## 2. Carga e validação 🟢

Os três módulos são carregados **uma vez**, sob demanda (`generator.js:1053-1068`: `tecnicaDoApp`, `especificoDoApp`, `saudeDoApp`). A diferença em relação à biblioteca geral é que a validação acontece **na primeira geração**, não ao subir o servidor. Um JSON inválido só derruba a primeira chamada a `generateTrainings` que o usar (`throw`).

| Módulo | Validação |
|---|---|
| Específico (`validarEspecifico`, `index.js:105`) | `id` único; `grupos` ⊂ `regras.grupos`; `fases` ⊂ `regras.fases`; bloco com `rep ≥ 1`, `dist ≥ 10`, `descanso ≥ 0`, `ritmo ∈ {RP, max, A1, A2, A3}`. |
| Saúde (`validarSaude`, `index.js:13`) | `id` único; `niveis` ⊂ {iniciante, intermediario, avancado}; `tipo` ∈ 7 tipos; bloco com `rep ≥ 1`, `dist > 0` **ou** `tempo > 0`, ritmo ∈ 6 valores, `descanso ≥ 0`. |
| Técnica (`validarTecnica` + `loadTecnica`, `index.js:24-69`) | `id` único; `estilos` ⊂ 5 estilos; `niveis`/`soPara` ⊂ níveis; `texto` não vazio; passos de cada sequência = 1, 2, 3…; `porNivelEFase` com níveis e fases válidos e valor entre 0 e 1. Depois tira os `conteudosFora`. |

## 3. Precedência sobre o modelo Geral 🟢

Nenhum dos três monta um treino do zero. **O Geral monta sempre o treino inteiro** (`buildTraining`, com a técnica já dentro), e o módulo especializado **substitui a principal e mexe nas outras partes** depois (`generator.js:1958-1971`):

```
doGeral = dia de teste ? buildTestTraining : buildTraining(... tecnica ...)
partes  = especifico && !semMeta ? aplicarEspecifico(doGeral)
        : especifico             ? doGeral               (outra prova sem meta: Geral com o foco no estilo dela)
        : deSaude                ? aplicarSaude(doGeral)
        :                          doGeral
```

| Ordem | Condição de ativação | Onde |
|---|---|---|
| 1. Específico | `athlete.modelo === 'especifico'` (vem de `preparations.model`), prova com `distancia` e `metaCentesimos`, fase do dia ∈ {transicao, realizacao}, dia sem teste e com principal | `generator.js:1780`, `especifico/index.js:335-338` |
| 2. Saúde | `objetivo ∈ {saude, misto}` e `isHealthDay` (saúde: todo dia; misto: dias da semana ou sequência C/S pelo nº do treino); dia sem teste e com principal | `generator.js:1781, 1486-1494, 1891`; `saude/index.js:84-86` |
| 3. Técnica | Dentro do Geral; chance por nível × fase; aula ≥ 30 min (aquecimento) ou ≥ 45 min (solto depois da velocidade) | `generator.js:1107-1122`, `tecnica/index.js:86-104` |

- O Específico e a Saúde são **mutuamente exclusivos na prática**. `modelo` e `objetivo` vêm da mesma preparação (`athlete.js:508-510`), e `podeUsarEspecifico` exige `goal = 'competir'`. 🟢 (a exclusão depende da regra de escolha do modelo; ver E-07)
- Fora da Transição e da Realização (Acumulação, Recuperação), o atleta do Específico recebe o **Geral** sem mudança.
- Dia de saúde: a etapa vira `acumulacao2` e o `fatorPrincipal` do Geral é 1. O volume da saúde vem de `fatorDeSaude` (§5.4).

## 4. Específico da prova

### 4.1 Elegibilidade e dados da prova (`podeUsarEspecifico`, `validarProva(s)`) 🟢

- **Pode usar** se `goal = 'competir'`, a competição tem distância e meta, e o atleta nada sem parar pelo menos `min(distância, 2001 m)` (faixa `continuousDistance` da anamnese: `ate_50` = 50 … `mais_2000` = ∞). As mensagens são exibidas ao atleta.
- **Provas na piscina**: crawl 50–1500, costas/peito/borboleta 50–200, medley 100/200/400 (o 100 medley só em piscina de 25). **Águas abertas**: sempre crawl, de 250 m a 25 km, em múltiplos de 50.
- **Meta**: o ritmo a cada 100 m precisa ficar entre 40" e 6' (`por100 ∈ [4000, 36000]` centésimos).
- **Várias provas** por competição: até 6, sem repetir distância + estilo. A 1ª é a principal.

### 4.2 Catálogo (`series.json`, 71 séries) 🟢

Grupos por distância da prova (`grupoDaProva`): `50` ≤ 50 · `100` ≤ 100 · `200` ≤ 200 · `400` ≤ 400 · `fundo` ≤ 1500 · `aguas` ≤ 10 000 · `maratona` ≤ 25 000. Uma série pode servir a vários grupos.

Séries por grupo × fase × intensidade da série (a mais forte dos blocos; RP e máx contam como A3):

| Grupo | Transição A1 / A2 / A3 | Realização (só A3) |
|---|---|---|
| 50 | 1 / 2 / 5 | 4 |
| 100 | 2 / 3 / 6 | 5 |
| 200 | 2 / 4 / 9 | 5 |
| 400 | 2 / 4 / 6 | 4 |
| fundo | 2 / 3 / 6 | 4 |
| aguas | 1 / 4 / 2 | 3 |
| maratona | 1 / 2 / 2 | 3 |

Além das séries escritas, o app **gera séries fracionadas** em RP (`fractionedSeries`, `index.js:166`) para provas de 50 a 400 m. São repetições de `d ∈ {25, 50, 100, 200}` com `d ≥ max(25, D/8)` (≥ 50 em piscina de 50) e `d < D`. O nº de repetições é `D/d` (e `D/d − 1` quando `D/d ≤ 4`), mais a forma mista `2 × D/4 + 4 × D/8` (no 100: `1 × 50 + 2 × 25`, só em piscina de 25), cada uma em 1, 2 ou 3 séries com 2' de intervalo e 30" de descanso. Valem para a Transição e a Realização.

### 4.3 Pipeline de `aplicarEspecifico` (`index.js:332-444`) 🟢

1. **Filtra o catálogo + fracionadas**: grupo da prova, fase do dia, material (`paraquedas` só para quem tem).
2. **`adaptar`**: em piscina de 50, as repetições de 25 viram 50 com metade das repetições, e a série com 75 m ou "quebrado" é descartada. Na borboleta, nenhuma repetição acima de 100 m (`borboletaAte`).
3. **`ajustarRitmoDeProva`** (blocos RP ou máx):
   - **Descanso proporcional ao tiro**: `descanso = clamp(round5(tiro × fator × aumento), 15, 180 × aumento)`, com `fator` por distância da prova (50: 3 · 100: 1,5 · 200: 0,8 · 400: 0,5 · 1500: 0,25 · maior: 0,15) e `aumento = 1,5` no RP. No RP, o valor **substitui** o descanso escrito. No máx, fica o maior entre os dois.
   - **Cada série em RP vai até a distância da prova**: `rep ≤ floor(D/dist)`. Uma série única maior é dividida em (Nx), com intervalo de pelo menos 120".
   - **Intervalo entre as séries com RP**: `round5(max(intervalo, 120) × 1,5)`.
   - **Volume máximo em RP/máx no treino**: 50 → 200 m · 100 → 400 · 200 → 600 · 400 → 800 · 1500 → 1500 · maior → 3000. Para respeitar o limite, o código tira séries e depois repetições do maior bloco em RP.
   - `(Nx) 1 x D` vira `N x D` com o intervalo como descanso.
4. **Intensidade do treino na Transição** (`intensidadeDoTreino`, `index.js:307`): a proporção A3 0,5 / A2 0,4 / A1 0,1 é seguida de forma determinística, pela que está mais atrasada (`proporcao × feitos − contagem`). Um treino A2 ou A1 **nunca vem depois de outro A2 ou A1**: nesse caso o código força A3. Filtra as séries **exatamente** dessa intensidade; sem nenhuma, usa todas. Na Realização não há filtro (tudo é A3).
5. **Limite da prova** (metros do **treino inteiro**): `D × 15` para provas ≤ 100 m e `D × 10` para as outras. Se a menor candidata não cabe no que sobra: sai a **perna**, e depois **aquecimento, solto, soltura e velocidade viram versões curtas** (200 m / 100 m / 100 m / 6 × 25 forte), nessa ordem, até caber.
6. **Escolha**: as que cabem em metros e em tempo (≤ 1,1 × o tempo da principal do Geral), sem as mais repetidas (`recentes`, chave `esp:<id>`), com sorteio **ponderado pelo volume** (a maior sai mais vezes). Se nenhuma cabe, vale a de menor excesso, diminuída passo a passo (`diminuir`: −vezes, −repetições, −blocos, metade da distância ≥ 50).
7. **Tempo da aula**: se `outras partes + série > (aula − trocas) × 1,1`, o código encurta as partes. Se ainda não couber, diminui a série.
8. **Principal da prova**: título "Série principal da prova", texto por `textoDaSerie` (RP com o tempo pela meta; A1/A2/A3 com **a/c** pela tabela do teste de 400 m e `fatorDoEstilo`; sem tempo de 400 m, mostra o descanso), observação "RP = … a cada 25/50 m", `intensidades.tipo = 'especifico'`.
9. **"Saídas e técnica"** (`complementar`): se sobram ≥ 8 min, entram 6 × (saída + 15 m forte), um educativo no estilo da prova (`montarTecnica`, peso 3 para o estilo da prova) e 4 × virada forte (só na piscina). Essa parte fica **fora do limite** (`foraDoLimite`).

### 4.4 Tempo estimado (`segundosDaRep`) 🟢

RP = `meta × dist / D`; máx = RP × 0,95; A1/A2/A3 = `dist/100 × pace400 × {1,2 · 1,1 · 1,03}`. O RP é **linear pela meta**, sem diferença entre as passagens. A1/A2/A3 usam o pace do **crawl** (teste de 400 m) sem o fator do estilo (ver E-03).

### 4.5 Outras provas da competição (`otherRaces` + `escolherProva`, `generator.js:798-865`) 🟢

Só na **Transição** (`outrasProvas.fases`). A principal fica com 60% dos treinos e as outras dividem 40% (`parte: 0,4`), em ordem determinística, pela que está mais atrasada. As outras provas são as da competição alvo e as da prioridade **B** no período, sem repetir e só nos estilos que o atleta nada (medley: os quatro). Prova **sem meta**: a principal é a do **Geral** com foco no estilo dela. Na Realização, só a prova alvo.

## 5. Saúde / emagrecimento

### 5.1 Catálogo (`series.json`, 69 séries) 🟢

23 por nível, em 7 tipos: extensivo, intensivo, fartlek, tempo (por tempo, `tempo` em segundos), misto (nado + perna), perna, material. Os ritmos possíveis são A1, A2, A3, A1/A2, A1/A3 e progressivo. O iniciante não tem repetição acima de 200 m nem acima de 5' (há teste). Sempre crawl. Não existe série do tipo `perna` no catálogo atual (o tipo é aceito, mas não usado).

### 5.2 Pipeline de `aplicarSaude` (`saude/index.js:82-182`) 🟢

1. Candidatas: do nível do atleta, com todo o `material` dos blocos que ele tem.
2. **Velocidade em 5% dos treinos** (`random() ≥ 0,05` → sai). O **solto logo depois dela sai junto**. Também sai se a série mais curta não cabe com ela (`maisCurta > tempo + 60 s`).
3. **Tempo da série** = `min(o que sobra da aula, tempo das partes que saíram + trocas) × min(fator, 1)`.
4. **Escolha** (`escolher`): distância ao alvo com penalidade 1,5× por passar, +600 s para cada uso recente da série e +120 s para cada uso recente do tipo. Só as que cabem no alvo + 60 s. Se nenhuma cabe, vale a mais curta. Sorteio uniforme entre as até 4 melhores dentro de `max(60 s, 15%)`.
5. **Série com perna** (`temPerna`: `nado = perna` ou "perna" na nota): a **parte de perna do treino sai** e o tempo dela vai para a principal.
6. **2ª série** se sobram ≥ 300 s: de **outro tipo**, sem perna, e sem passar do alvo.
7. Se passou da aula: sai o **solto** do meio e depois a **perna**.

Na saída, a observação é a `explicacao[tipo]`, `intensidades.tipo = 'saude'` (a mais forte da série: A1/A2 → A2, A1/A3 e progressivo → A3) e a parte recebe a marca `saude: <tipo>`.

### 5.3 Tempo e metros (`segundosDaSerie`, `metrosDaSerie`) 🟢

- Por distância: `dist/100 × pace × ritmo`, com ritmo por `nado` (perna 1,6 · braço 1,2) ou pelo **último** ritmo do par (A1/A2 → A2: 1,15). Os outros valores: A1 1,25, A3 1,05, progressivo 1,15.
- Por tempo: o próprio tempo. Os metros são `tempo / (pace × 1,25) × 100`, arredondados de 25 em 25 (sempre pelo A1).
- O descanso depois do último bloco não conta.

### 5.4 Volume e nado contínuo (`generator.js:1808-1824, 1936`) 🟢

- `fatorDeSaude` continua do último `plan.fatorSaude` do histórico (sem histórico: 0,85 − 0,01) mais `carga × 0,1` do feedback. A cada dia de saúde, sobe 0,01, preso entre `feedback.fatorMinimo` (0,6) e 1.
- **Nado contínuo em todo dia de saúde**: `testSeriesDistance` com o alvo do nível (600 / 1500 / 2000 m). No iniciante é **fracionado** (N × 50 m com 20" de descanso). Entra no lugar da 2ª principal, como a série de teste do Geral.

## 6. Técnica (educativos)

### 6.1 Catálogo 🟢

- `educativos.json`: **234 itens**. Por conteúdo: braçada 47, pernada 41, coordenação 34, virada olímpica 21, rolamento 19, virada simples 16, virada do medley 14, saída 10, palmateio 9, ondulação 8, respiração 6, virada 5, filipina 4. Por estilo: crawl 84, costas 67, peito 35, borboleta 24, medley 14, crawl + borboleta 5, peito + borboleta 5.
- `treinador.json`: 13 itens (palmateio máximo ×3, menos braçadas, respiração ×3, apneia, ondulação submersa, mãos fechadas e 3 **fundamentos**: virada forte, virada com ondulação, saída). Todos com `soPara: [intermediario, avancado]`.
- **Sequências** (passo a passo): ficam 3 ativas, porque as viradas estão em `conteudosFora`: `crawl-borboleta-saida` (5 passos), `costas-saida` (5) e `peito-filipina` (4). As 8 sequências de virada (simples, olímpica, medley, peito/borboleta) são **carregadas e descartadas**.

### 6.2 Onde entra (`parteDaTecnica`) 🟢

1. `chanceNaFase(nivel, fase)`: iniciante 1/1/1/0, intermediário 1/0,5/1/0 e avançado 1/0/1/0, para Acumulação/Transição/Recuperação/Realização. Sem fase, conta como Acumulação.
2. **Aquecimento** se a aula tem ≥ 30 min; **solto depois da velocidade** se a aula tem ≥ 45 min e esse solto existe. Com os dois possíveis, a escolha é 50/50 (`chanceNoSolto`). **Nunca nos dois.**

### 6.3 O que entra (`montarTecnica`) 🟢

- **Filtro `serve`**: `paraONivel` (com `soPara`, a restrição é estrita; com `niveis` de 1 nível, só esse nível; **com 2 ou mais níveis ou nenhum, vale para todos**), material obrigatório, estilos que o atleta nada (medley só se nada os quatro).
- **Foco do dia** (só no solto, a cada 2 soltos com técnica, contados pelo histórico): o próximo passo de cada sequência (peso 2) ou um fundamento (peso 1).
- **Educativo**: entre os que não são passo nem fundamento, os menos usados recentemente (`tec:<id>`), sorteados pelo peso do estilo (estilo da prova 3 · crawl 2 · outros 1).
- **Formato**: `formato` do item, ou repetições por nível 4 / 6 / 8 (passo: 4) × 25 m com 20" de descanso. Em piscina de 50, 25 m viram 50 m com metade das repetições (mínimo 2). Tempo = `rep × (dist/100 × pace × 1,4 + descanso)`.
- **"se tiver"**: o material opcional aparece no texto, salvo se o atleta já tem (prancha, boia, paraquedas).
- **Registro** `{ parte, id, estilo, sequencia?, passo? }` vai para `plan.tecnica[]` e alimenta `estadoDaTecnica` na geração seguinte.

## 7. Achados do P2b para o Revisor (P7)

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação confirma o **registro das evidências do código**, não define quais comportamentos são corretos ou incorretos para a metodologia de treinamento. **Prioritários** para a futura discussão das melhorias: **S-01, S-02, E-01, E-02, E-03, E-09 e T-01**. Todos os demais achados (E-01 a E-12, S-01 a S-06, T-01 a T-04) permanecem documentados; nenhum é descartado. As lacunas L-10 a L-15 continuam pendentes de validação humana.
>
> Registro apenas. **Nenhuma correção será aplicada.** Complementam o **G-07** (o Específico e a Saúde não recebem as `proibidas`) e o **G-14** (estado da técnica pelos 10 últimos treinos).

### Específico

| ID | Achado | Confiança |
|---|---|---|
| E-01 | **A técnica do "Saídas e técnica" ignora a regra por fase.** `complementar` chama `montarTecnica` direto, sem `parteDaTecnica`/`chanceNaFase`. Por isso entra um educativo na **Realização** (chance 0 para todos os níveis) e na **Transição do avançado** (chance 0). | 🟢 CONFIRMED (caminho) · 🔴 GAP: intenção |
| E-02 | **A distribuição A3/A2/A1 da Transição recomeça a cada geração.** `estadoEspecifico = {}` é criado em toda chamada de `generateTrainings` e não é lido do histórico. Cada regeneração (feedback, faltas, tempo novo) conta de novo do zero, e a regra "A2/A1 sempre depois de um A3" não olha os treinos já feitos. O mesmo vale para o rodízio das outras provas (`contaDasProvas`). | 🟢 CONFIRMED · 🟡 INFERRED (efeito na proporção real) |
| E-03 | **O tempo estimado de A1/A2/A3 não usa o fator do estilo.** `segundosDaRep` usa o pace do crawl, mas o a/c do card usa `fatorDoEstilo`. Em provas de costas, peito, borboleta ou medley, o tempo previsto (que decide se a série cabe na aula) fica **abaixo** do real. | 🟢 CONFIRMED |
| E-04 | **O descanso do RP substitui o descanso escrito**, para mais ou para menos. Exemplo: `e50-r-3x50` (D3' escrito), prova de 50 m em 30": `30 × 3 × 1,5 = 135` → D2'15". | 🟢 CONFIRMED (conta) · 🔴 GAP: se o escrito deveria ser o mínimo |
| E-05 | **Medley em repetições de 75 m** é escrito "BO\|CO\|PE\|CR" (`estiloText`: medley com `dist < 100`), embora 75 m sejam 3 piscinas de 25 para 4 estilos. Afeta `e100-t-6x75`, `e100-t-4x4x75` e `e100-r-4x75` no 100 medley. O RP do medley também é linear (sem diferença entre os estilos). | 🟢 CONFIRMED (caminho) · 🟡 INFERRED (texto final) |
| E-06 | **Ao encurtar o aquecimento ou o solto, a técnica sai** (`curta` monta a parte do zero, sem `_tecnica`). O `estadoTecnica`, porém, já tinha avançado (passo da sequência, contagem de soltos), então a geração continua como se o atleta tivesse feito. | 🟢 CONFIRMED |
| E-07 | *(Corrigido no P3.)* A elegibilidade **é** conferida de novo a cada geração: `preparationResponse` chama `podeUsarEspecifico` e devolve `model: 'geral'` quando o atleta não pode mais usar o Específico (`athlete.js:594, 600`). O que fica é que as **outras provas** (inclusive as mais longas que a principal) não passam pelo critério "nada a distância sem parar": esse critério só olha a prova principal. | 🟢 CONFIRMED (a 1ª versão deste achado, "só na escolha do modelo", estava errada) |
| E-08 | As **outras provas importantes** (prioridade B) herdam a **modalidade da prova principal** quando não têm a própria (`generator.js:808`). Uma prova B em piscina de 50 com a alvo em piscina de 25 pode receber séries adaptadas à piscina errada. | 🟢 CONFIRMED (código) · 🟡 INFERRED (o dado da prova B pode não ter modalidade) |
| E-09 | **O limite da prova é extremo nas pontas.** Prova de 50 m: **750 m no treino inteiro**, com 550 m nas versões curtas (aquecimento 200, velocidade 150, solto 100, soltura 100). Águas abertas e maratona: 10× (ex.: 10 km → 100 km), sem efeito prático. | 🟢 CONFIRMED (números) · 🔴 GAP: amplia a L-05 |
| E-10 | `regras.json → esforco` (`{ transicao: A3, realizacao: A3 }`) **não é lido** por nenhum código. | 🟢 CONFIRMED |
| E-11 | **O módulo é validado na primeira geração, não ao subir o servidor**, ao contrário da biblioteca geral (fail fast). Um erro no JSON só aparece quando um atleta gera treinos. O mesmo vale para a Saúde e a Técnica. | 🟢 CONFIRMED |
| E-12 | O cabeçalho do `especifico/index.js` (linhas 4-6) diz que as séries, o ritmo de prova e o limite "vêm na próxima entrega". Eles já estão implementados. Comentário desatualizado. | 🟢 CONFIRMED |

### Saúde

| ID | Achado | Confiança |
|---|---|---|
| S-01 | **A técnica do solto se perde em quase todo dia de saúde.** Quando `parteDaTecnica` escolhe o **solto depois da velocidade** (50% quando os dois lugares valem), `aplicarSaude` tira a velocidade **e esse solto** em 95% dos treinos. O educativo some e o `estadoTecnica` (passo e contagem do foco do dia) já tinha avançado. | 🟢 CONFIRMED (caminho) · 🟡 INFERRED (frequência ≈ 47% dos dias com técnica, para intermediário/avançado em aula ≥ 45 min) |
| S-02 | **Dia de saúde com A3 na etapa "sem A3".** O dia de saúde fica na etapa `acumulacao2` (`semA3: true`), mas as séries de saúde intensivas (A3), A1/A3 e progressivas entram normalmente (é o G-07 aplicado à Saúde). O treino é gravado como intensidade A3 e **bloqueia o A3 do dia seguinte** pela regra de recuperação. | 🟢 CONFIRMED |
| S-03 | **Material citado só na nota, sem ser exigido**: `sa-misto-8x150` ("braçada com boia"), `si-misto-6x50` e `si-misto-10x25` ("perna com prancha"). Quem não tem o material recebe a série. | 🟢 CONFIRMED |
| S-04 | **Estimativas grosseiras**: (a) as séries por tempo calculam os metros sempre no ritmo A1, mesmo quando são A2 ou progressivas; (b) A1/A3 usa o tempo do A3 (último do par) para a série toda, e A1/A2 usa o A2. Isso influencia o tempo previsto, a escolha e os metros do card. | 🟢 CONFIRMED (baixo impacto) |
| S-05 | O tipo `perna` é aceito pela validação e tem texto de explicação, mas **não existe nenhuma série desse tipo** (o teste fala em "as séries de perna viraram nado + perna"). | 🟢 CONFIRMED |
| S-06 | O LEIAME mostra minutos e metros "para um atleta médio do nível" como texto fixo. Os números não são gerados do JSON e podem ficar desatualizados. | 🟡 INFERRED |

### Técnica

| ID | Achado | Confiança |
|---|---|---|
| T-01 | **Educativos de "Int/Avan" vão também para o iniciante.** `paraONivel`: com 2 ou mais níveis, vale para todos (regra explícita, com teste). Há 51 itens `intermediario + avancado` e 9 `iniciante + intermediario` que chegam a todos os níveis. Só `soPara` (treinador.json) restringe de verdade. | 🟢 CONFIRMED · 🔴 GAP: a regra é do treinador? |
| T-02 | **8 sequências de virada (66 passos) são carregadas e descartadas** (`conteudosFora`). No foco do dia ficam só as saídas (crawl/borboleta, costas) e a filipina. Depois que o atleta conclui as 3, o iniciante (sem acesso aos fundamentos, que são `soPara` int/avan) recebe só educativos comuns no lugar do foco do dia. | 🟢 CONFIRMED |
| T-03 | **O peso 3 do estilo da prova só vale no "Saídas e técnica" do Específico.** No Geral, `athlete.estiloDaProva` nunca é definido (só `estilosDaProva`, outro campo), e a técnica do atleta com prova num estilo não favorece esse estilo. | 🟢 CONFIRMED · 🟡 INFERRED (intenção) |
| T-04 | O tempo da técnica usa um fator fixo de 1,4 sobre o pace e não aplica o fator do estilo. | 🟢 CONFIRMED (baixo impacto) |

### Lacunas que exigem validação humana (🔴)

- L-10: a técnica deve aparecer no "Saídas e técnica" da Realização e da Transição do avançado? (E-01)
- L-11: no RP, o descanso escrito na série deve ser respeitado como mínimo? (E-04)
- L-12: um dia de saúde deve seguir as proibições de A3 (etapa e recuperação), ou "sem fases" quer dizer sem essas regras também? (S-02, G-07)
- L-13: a regra "mais de um nível = todos os níveis" dos educativos é do treinador? (T-01)
- L-14: as viradas passo a passo ficam fora de propósito e por tempo indeterminado? (T-02)
- L-15: a origem metodológica das 71 séries do Específico, das 69 da Saúde e dos fatores de descanso e volume em RP.

---

# P3 — Periodização ATR

> Arqueólogo · 2026-11-27 · nível **completo**. Complementa o **P1 §7** (resumo de `planStages`), sem repetir o que já está lá. Fluxograma em `flowcharts/periodizacao-atr.md`. Estruturas em `data-dictionary.md` §11.
> Os exemplos de divisão do período (§3) foram **calculados à mão a partir do código**, sem executar o app. Por isso valem como 🟢 (caminho do código), mas não como resultado observado.

## 1. Arquivos 🟢

| Arquivo | Papel |
|---|---|
| `server/generator.js:1595-1759` | `planStages`, `standardStages`, `periodPhases`, `addDays`, `daysBetween` |
| `server/generator.js:1770-1775, 1829-1883, 1886-1950` | `semanaDe`, uso da fase no laço (efeitos, volume, prova intermediária, teste) |
| `server/series/regras.json → periodizacao` (linhas 186-241) | Ciclo por nível, modelo sem prova, dias por etapa, efeitos, prova intermediária |
| `server/especifico/regras.json`, `server/tecnica/regras.json` | Fases em que o Específico, as outras provas e a técnica valem |
| `server/athlete.js:456-530, 589-610` | Âncora do período (`inicio`, `fim`, `semProva`, `numeroInicial`, `provas`) |
| `server/swimming.js:212-214, 315-334` | `GET` da periodização (o que vai para a tela) |
| `src/utils/periodization.js`, `src/components/Periodization`, `Intensity`, `CardsTraining`, `Pages/TrainingPage` | Exibição das fases |

## 2. Âncora do período: de onde vêm início e fim (`athlete.js:461-504`) 🟢

```
ativa   = preparação atual, se active  (sem prova: sempre; com prova: competição.date ≥ hoje)
inicio  = min(ativa.createdAt, hoje)              → sem preparação ativa: hoje
fim     = goal = competir e competição com data ? competição.date
        : inicio + 8 semanas − 1 dia              (semanasSemProva = 8)
semProva = !(goal = competir e competição)
numeroInicial = nº de treinos desde `inicio` até hoje + 1
provas  = datas das competições A/B entre hoje e o fim, menos a alvo
```

- O **plano ATR é recalculado do zero a cada geração**, sobre o período inteiro `[inicio, fim]` (não sobre o que falta). Como `inicio` é fixo enquanto a preparação vale, a etapa de cada data se mantém entre as regenerações.
- **Uma nova preparação reinicia o ATR**: `insertPreparation` grava um `created_at` novo (`athlete.js:938`). Pelo comentário da linha 934, "Tornar prova alvo" no calendário também cria uma preparação (ver P-09).
- `generateTrainings` gera de **hoje** até o fim, no máximo 366 dias (`maximoDeDias`). Os dias com treino concluído não são regravados (`buildPeriodization`).
- **Quem dispara a regeneração** (`buildPeriodization`): "Gerar treinos", tempo de 400 m removido, **feedback** com mudança de carga ou do nado contínuo (`athlete.js:857`) e troca de modelo (`athlete.js:871`).

## 3. Divisão do período: exemplos e casos de borda (`planStages`) 🟢

Calculado pelo código (`generator.js:1611-1713`), com `diasIdeais` A 21 · T 21 · R 7.

| Cenário | Resultado (ordem cronológica) | Observação |
|---|---|---|
| Iniciante, 4x/sem, 84 dias | A1 25 · A2 24 · T1 21 · Rec 7 · R 7 | Os 7 dias que sobram vão para as Acumulações, em rodízio |
| Iniciante, **3x/sem**, 84 dias | A1 14 · **A2 21 · A2 21** · T1 21 · R 7 | Sem recuperação antes da R (≤ 3x). Espaço para outra T de 14 dias, mas como ela ficaria no começo, vira Acumulação: **3 Acumulações seguidas, duas chamadas "Acumulação 2"** |
| Avançado, 5x/sem, 84 dias | A1 28 · A2 21 · T1 21 · Rec 7 · R 7 | O ciclo A,T daria T · Rec · A · T · Rec · R, mas o começo em T vira Acumulação |
| Qualquer nível, 30 dias | A1 23 · R 7 | A T de 16 dias não fica no começo; vira Acumulação |
| 13 a 20 dias | A1 (5 a 12) · R 8 | **Acumulação abaixo do mínimo de 14** |
| **6 a 12 dias** | **R com 6 a 12 dias** | A Realização passa do **máximo de 8** (os dias que sobram vão para a 1ª etapa) |
| Sem prova (56 dias) | A1 28 · T1 21 · R 7 | `standardStages`. Condicionamento sem prova: T e R viram A2 no dia |
| Sem prova, período < 34 dias | Tudo Realização | Só se `semanasSemProva` mudar (hoje sempre 56) |

Regras de nomeação (`generator.js:1684-1692`): a 1ª Acumulação de cada ciclo (depois de uma recuperação ou no começo) é **A1** (+10 s de descanso) e a seguinte é **A2**. No avançado, toda Acumulação depois da 1ª Transição é **A2**. Só a **primeira** Transição é T1; todas as outras são **T2** (foco força).

## 4. O que cada fase muda: matriz entre os módulos 🟢

| Efeito | A1 | A2 | T1 | T2 | Rec | R | Onde |
|---|---|---|---|---|---|---|---|
| Tipos da principal | 100% int. | 100% int. | int 50 · AC 20 · FF 15 · NEG 10 · POS 5 · sai/che 10 | idem | 100% int. | int 30 · AC 35 · FF 35 | `etapas.*.tipos` |
| A3 proibido | ✔ | ✔ | — | — | ✔ | — | `semA3` |
| A3 em 2 treinos seguidos | — | — | permitido* | permitido* | — | permitido* | `intensidades.A3.seguido.fases` |
| Volume da principal | 1 | 1 | 0,85 | 0,85 | 0,6 | 0,85 → 0,6 | `volume` |
| Descanso | +10 s | — | — | — | — | +35% | `descansoExtra`, `descansoMaior` |
| Só ritmo leve, sem velocidade | — | — | — | — | ✔ | — | `soRitmoLeve` |
| Foco força (palmar) | — | — | — | ✔ | — | — | `foco` |
| Velocidade 25 do avançado a cada 25" | — | — | ✔ | ✔ | — | — | `velocidadeAvancado25` (G-20) |
| Ritmo por repetição com material | ✔ | ✔ | — | — | — | — | `intensidades.ritmoPorRepeticao.fases` |
| Saída por intensidade (avançado, 40%) | — | — | ✔ | ✔ | — | ✔ | `saidas.saidaPorIntensidade` |
| Intervalo da velocidade 60" | — | — | — | — | — | ✔ | `intervalos.velocidade.excecoes` |
| Teste de 400 m (`testeNaTransicao`) | — | — | 1º dia | — | — | — | `generator.js:1947` |
| Específico (série da prova) | Geral | Geral | ✔ A3/A2/A1 | ✔ A3/A2/A1 | Geral | ✔ só RP | `especifico/regras.json → fases` |
| Outras provas (40%) | — | — | ✔ | ✔ | — | — (só a alvo) | `outrasProvas.fases` |
| Técnica: iniciante / intermediário / avançado | 1 / 1 / 1 | 1 / 1 / 1 | 1 / 0,5 / 0 | 1 / 0,5 / 0 | 1 / 1 / 1 | 0 / 0 / 0 | `tecnica/regras.json → porNivelEFase` |

\* Mesma semana, uma vez por semana, em até 35% das semanas desta geração, nunca 3 seguidos (P1 §4.2).

Sobreposições ao dia: **dia de saúde** → A2 com nome "Saúde / emagrecimento"; **condicionamento sem prova** → T e R viram A2; **prova intermediária A/B** → nos 7 dias antes, o fator cai linearmente até −12,5% no dia, sem mudar a fase.

## 5. Volume da Realização (`volumeDaEtapa`, `generator.js:1869-1875`) 🟢

`volume = 0,85 − 0,25 × posição / (n − 1)`, em que `n` são os treinos **desta geração** com a mesma etapa e a menos de 20 posições de distância. Com um treino só, vale 0,6. Como `datas` começa em **hoje**, uma regeneração no meio da Realização recomeça a queda em 0,85 para os treinos que faltam (P-02).

## 6. Duas noções de "semana" 🟢

- `semanaDaFase` (tela e plano): blocos de 7 dias contados do **início da etapa** (`periodPhases`).
- `semanaDe` (regra do A3 seguido): semana de **calendário**, de segunda a domingo.

## 7. Exibição no front-end 🟢

- `GET /api/periodization` (`swimming.js:212, 315`) devolve **todos os treinos do usuário** (`ORDER BY date, id LIMIT 500`) com `{ fase, etapa, nomeDaEtapa, intensidade, diaDeTeste }` do plano.
- A tela agrupa por **fase** (não por etapa: A1 e A2 aparecem juntas como "Acumulação"). A Recuperação só aparece se existir. "Você está aqui" é a fase do treino de hoje, ou do próximo, ou do último.
- O texto "Sobre" de cada fase está fixo em `src/utils/periodization.js` (não vem do `regras.json`).

## 8. Achados do P3 para o Revisor (P7)

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação se refere à documentação das evidências, não valida nem rejeita as regras de periodização. **Prioritários** para a futura discussão das melhorias: **P-01, P-02, P-03, P-04, P-06, P-07 e P-09**. Os demais (P-05, P-08, P-10 a P-13) permanecem registrados; nenhum é descartado. A correção do **E-07** (P2b) também foi aprovada. As lacunas L-16 a L-20 continuam pendentes de validação humana.
>
> Registro apenas. **Nenhuma correção será aplicada.** Complementam o **G-01** (fator acumulado entre gerações), o **G-08** (volume só na principal), o **G-15** e o **G-16** (contagens que recomeçam a cada geração) e o **E-02**.

| ID | Achado | Confiança |
|---|---|---|
| P-01 | **Regenerar durante a Transição pode remarcar o teste de 400 m.** `testeDaPeriodizacao` começa `false` em toda geração, e o teste vai para o **1º dia com fase transição desta geração**, sem olhar se o teste da preparação já foi feito. Uma regeneração por feedback no meio da T põe um teste novo no próximo treino da T. | 🟢 CONFIRMED (caminho) · 🟡 INFERRED (efeito; não executado) · 🔴 GAP |
| P-02 | **A queda de volume da Realização recomeça numa regeneração.** A interpolação 0,85 → 0,6 usa só os treinos **desta geração**: regenerar no meio da R devolve 0,85 ao próximo treino. | 🟢 CONFIRMED |
| P-03 | **Períodos curtos quebram os limites das etapas.** De 6 a 12 dias, a periodização é **só Realização, com até 12 dias** (máximo configurado: 8, e o JSON diz "com duas semanas, o atleta perde condicionamento"). De 13 a 20 dias, fica uma **Acumulação de 5 a 12 dias** (mínimo: 14) + R 8. | 🟢 CONFIRMED (conta pelo código) |
| P-04 | **A recuperação some sem aviso.** Antes da Realização, ela é omitida para quem treina ≤ 3x/semana (regra explícita). Em outros pontos, a semana é descartada quando não cabe (`extra = 0`, `generator.js:1635`). O iniciante 3x/semana em 84 dias fica sem nenhuma recuperação, com 3 Acumulações seguidas (A1, A2, **A2**). | 🟢 CONFIRMED (conta pelo código) |
| P-05 | **Nomeação das etapas.** Só a 1ª Transição é T1; todas as outras são T2 (foco força). Uma periodização com uma Transição só **nunca tem o foco força**. No avançado, toda Acumulação depois da 1ª T é A2 (sem os +10 s). Uma Acumulação convertida (antes era T + Rec) recebe o nome pelo vizinho, e pode sair "A2" depois de outra "A2". | 🟢 CONFIRMED · 🔴 GAP: intenção |
| P-06 | **Fim do período sem prova e depois da prova.** (a) Preparação sem prova: o fim é `created_at + 55 dias` e a preparação continua ativa. Depois disso, `fim < hoje` → `totalDeDias = 1` e a fase fica presa na última etapa (R). (b) Prova que já passou ou nenhuma preparação: `inicio = hoje` em toda geração, então **cada regeneração (inclusive por feedback) recomeça o ATR em A1** num período móvel de 8 semanas. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito; depende de o front pedir nova preparação, P6c) · 🔴 GAP |
| P-07 | **A tela da periodização mistura preparações e corta as mais recentes.** A consulta traz **todos os treinos do usuário**, do mais antigo ao mais novo, `LIMIT 500`. As contagens por fase somam preparações anteriores e, depois de 500 treinos, os **mais novos** deixam de aparecer. | 🟢 CONFIRMED (SQL) |
| P-08 | **Texto do front diverge das regras.** "Acumulação: mais volume e descanso um pouco maior": o volume da Acumulação é 1 (igual à base, e as outras etapas é que reduzem), e o descanso maior só existe na A1. A Transição não cita o foco força da T2 nem o sai/che. Os textos são fixos no front. | 🟢 CONFIRMED (baixo impacto) |
| P-09 | **Toda nova preparação reinicia o ATR em A1**, porque o período é ancorado no `created_at`. Trocar ou confirmar a prova alvo (inclusive "Tornar prova alvo" no calendário, segundo o comentário de `athlete.js:934`) recomeça a base. | 🟢 CONFIRMED (código) · 🔴 GAP: intenção e fluxo da tela (P6c) · **Atualização P6c:** fluxo da tela 🟢 CONFIRMED (U-01: "Gerar treinos" sempre cria preparação nova, inclusive em "Continuar com a prova atual"); a intenção segue 🔴 (L-19, L-38) |
| P-10 | **Duas noções de semana** (§6): `semanaDaFase` conta de 7 em 7 dias desde o início da etapa; o A3 seguido usa a semana de calendário. | 🟢 CONFIRMED (baixo impacto) |
| P-11 | **Prova a mais de 366 dias**: o plano ATR usa o período inteiro, mas só os primeiros 366 dias são gerados. A Transição final e a Realização só aparecem em regenerações posteriores. | 🟢 CONFIRMED (baixo impacto) |
| P-12 | A validação de `series/regras.js` (`FASES`, linha 22) não inclui `recuperacao`. Nenhuma regra por fase (A3 seguido, saída por intensidade, ritmo por repetição) pode ser configurada para a semana de recuperação, embora a técnica (`tecnica/index.js:14`) a reconheça. | 🟢 CONFIRMED (baixo impacto) |
| P-13 | `standardStages` com período menor que a soma dos mínimos (34 dias) devolve **tudo como Realização**. Hoje inalcançável (sem prova = sempre 56 dias). | 🟢 CONFIRMED (risco latente) |

### Lacunas que exigem validação humana (🔴)

- L-16: regenerar no meio da Transição deve repetir o teste de 400 m? (P-01)
- L-17: o que a periodização deve fazer com menos de 3 semanas até a prova? (P-03)
- L-18: o que acontece, para o atleta, ao fim das 8 semanas sem prova e depois da prova alvo? (P-06, conferir no front em P6c)
- L-19: uma nova preparação (ou trocar a prova alvo) deve recomeçar a base? (P-09)
- L-20: a origem metodológica dos ciclos por nível (A,A,T × A,T), dos dias ideais, mínimos e máximos, da recuperação só acima de 3x/semana e dos volumes por etapa.

---

# P4 — Perfil do atleta

> Arqueólogo · 2026-11-27 · nível **completo**. Complementa o **P1 §3** (entrada do gerador e `computeLevel`) e o `data-dictionary.md §1` (campos do `athlete`), sem repetir. Fluxograma em `flowcharts/perfil-atleta.md`. Estruturas da API em `data-dictionary.md` §12.

## 1. Arquivos 🟢

| Arquivo | Papel |
|---|---|
| `server/athlete.js:12-83` | `OPTIONS` (valores aceitos), `POINTS`, `computeLevel` |
| `server/athlete.js:87-265` | Validação: anamnese, melhor estilo, competição (com `validarProvas`), objetivo misto, datas |
| `server/athlete.js:398-423` | `time400Of`, `profileOf`, `profileResponse` (perfil + tempo + nível + tabela de tempos) |
| `server/athlete.js:589-610, 631-707, 860-946` | Preparação, rotas da anamnese, competições, modelo e preparação |
| `server/generator.js:23, 41-43, 313-328, 1040-1048, 1379-1389, 1541-1542` | Como o gerador lê o perfil: `DEFAULT_400`, `SEM_PARAR`, adaptação da borboleta, `trainingDates`, `prepareAthlete`, `inConditioning` |
| `server/especifico/index.js:25-41` | `NADA_SEM_PARAR_ATE` e `podeUsarEspecifico` |
| `src/utils/athlete.js`, `src/utils/race.js` | Rótulos, opções, distâncias de prova e validação da prova no front |

## 2. A anamnese: perguntas e efeitos 🟢

| Pergunta (campo) | Valores | Onde influencia |
|---|---|---|
| Há quanto tempo nada (`swimmingSince`) | menos_6m · 6m_2a · 2a_5a · mais_5a | **Só no nível** (0–3 pontos) |
| Parado recentemente (`recentBreak`) | nao · menos_1m · 1_3m · 4_6m · mais_6m (+ `1_6m` antigo, só leitura) | `mais_6m`: nível −1 ("em readaptação"). `1_3m`/`4_6m`/`1_6m`/`mais_6m`: adaptação da borboleta do avançado (30 ou 60 dias) |
| Quanto nada sem parar (`continuousDistance`) | ate_50 · 50_100 · 100_200 · 200_400 · 400_1000 · 1000_2000 · mais_2000 | Nível (0–6 pontos + travas), condicionamento, filtro de séries, adaptação a quem nada pouco, nado contínuo, Específico |
| Estilos (`strokes`) | crawl · costas · peito · borboleta (≥ 1). O front oferece "Medley", que marca os 4 | Variações, mistura, velocidade, perna, técnica, outras provas |
| Melhor estilo (`bestStroke`) | borboleta · costas · peito, entre os marcados; quem só nada crawl: `null` (crawl nunca é "melhor estilo") | "ME" no card, pesos da mistura, adaptação da borboleta |
| Dias de treino (`trainingDays`) | 0–6 (0 = domingo), ≥ 1 | Datas dos treinos; nº por semana (recuperação do A3 ≤ 2, recuperação antes da R > 3, faltas ≤ 3); dias do misto |
| Tempo por treino (`sessionMinutes`) | 30 · 40 · 45 · 60 · 75 · 90 · 120 | Estrutura e orçamento de tempo; iniciante limitado a 50 |
| Piscina (`poolLength`) | 25 · 50 | Séries compatíveis, técnica, Específico |
| Material (`equipment`) | pe_de_pato · palmar · prancha · pull_buoy · snorkel · paraquedas (`pe_de_pato_peito` antigo é descartado) | Variações e séries que exigem material |
| Lesões (`injuries`) | texto ≤ 500 | **Nenhum** (G-21) |
| Tempo nos 400 m (`reported400Hundredths`) | 3' a 30' | Nível (0–4 pontos), tabela de tempos, saídas, referência |

## 3. Nível (`computeLevel`): consequências do cálculo 🟢

A regra está no P1 §3.2. Consequências que saem das contas:

- **O nível não é guardado.** Ele é recalculado a cada leitura do perfil (`profileResponse`), então muda sozinho quando a anamnese ou o tempo de 400 m mudam.
- **Sem tempo de 400 m**, o máximo é 9 pontos e o avançado exige ≥ 6,3 (ou seja, 7 pontos). **Com tempo**, o máximo sobe para 13 e o avançado exige ≥ 9,1 (10 pontos). Por isso, **registrar um tempo pode baixar o nível**. Exemplo: `1000_2000` + `mais_5a` = 8/9 = 0,89 → avançado. Com 400 m em 8'00" (1 ponto): 9/13 = 0,69 → **intermediário** (A-04).
- **Sem tempo**, o ritmo usado nas contas vem de `DEFAULT_400` pelo nível calculado (iniciante 9'00", intermediário 7'00", avançado 5'30"; PROVISÓRIO).
- `recemIntermediario` usa a razão **antes** da descida por parada. Quem desce de avançado para intermediário por `mais_6m` costuma ter razão ≥ 0,525 e **não** é recém-intermediário.

## 4. Tempo nos 400 m (`time400Of`) 🟢

Prioridade: (1) o último teste real (`tests`, `origin` ≠ anamnese), (2) o último tempo informado na anamnese registrado em `tests` (`origin = 'anamnese'`), (3) o `reported_400_hundredths` do perfil (respostas antigas, `date: null`).

Ao salvar a anamnese com um tempo **diferente** do anterior: grava uma linha `tests` com `origin = 'anamnese'` e data de hoje, e chama `refreshTimesFor` (reescreve só os textos dos treinos já montados). Tirar o tempo da anamnese **não apaga** essa linha (A-06).

## 5. Duas leituras da faixa "nada sem parar" 🟢

| Tabela | Leitura | `100_200` vale | Usada em |
|---|---|---|---|
| `SEM_PARAR` (`generator.js:41`) | **início** da faixa | 100 | Condicionamento (< 400), séries que cabem, quem nada pouco, nado contínuo |
| `NADA_SEM_PARAR_ATE` (`especifico/index.js:25`) e `SWIMS_UP_TO` (`src/utils/athlete.js:109`) | **fim** da faixa | 200 | Elegibilidade do Específico |

Consequência: quem marcou `200_400` está em **condicionamento** para o gerador (200 < 400: sem teste, fator 0,7 crescente) e, ao mesmo tempo, pode usar o **Específico** para uma prova de 400 m (A-03).

## 6. Frequência e datas 🟢

- `trainingDates(hoje, dias, total)`: cada dia do período cujo dia da semana está em `trainingDays`. Não há limite de treinos por semana, nem descanso obrigatório entre dias seguidos.
- O **nº de dias marcados** serve como "treinos por semana" em três regras: recuperação do A3 dispensada (≤ 2 e aula < 60 min, G-06), recuperação antes da Realização (> 3) e regra de faltas (≤ 3).

## 7. Objetivo, competições e prova 🟢

- **Objetivos** (`goal`): competir · condicionamento · saude · misto. Sem `competir`, não se escolhe prova alvo. No misto, os dias de saúde ficam entre os dias de treino, deixando ≥ 1 dia de condicionamento; ou alternando 1–3 de cada.
- **Competições**: nome (2–100 caracteres); data de **2 dias atrás** até 2 anos à frente (o comentário diz "de ontem"); modalidade triatlo · maratona_aquatica · piscina_25 · piscina_50; até 6 provas (`validarProvas`, P2b §4.1); prioridade **B** (importante) ou **C** (participação, o padrão). A **A** (prova alvo) só vem pela preparação.
- **Ao escolher uma prova alvo**, as outras competições "A" viram **B** automaticamente (`demoteOtherTargets`). Uma prova B reduz o volume na semana dela e entra nos estilos e no revezamento do Específico (A-11).
- Front e servidor têm listas próprias. Distâncias de águas abertas no front: triatlo 750/1500/1900/3800, maratona 1000–25 000 (lista fechada). O servidor aceita qualquer múltiplo de 50 entre 250 e 25 000 (A-08).

## 8. O que muda quando o perfil muda 🟢

| Mudança | Efeito nos treinos já montados |
|---|---|
| Tempo de 400 m (anamnese ou teste) | `refreshTimesFor`: reescreve saídas, ritmos e velocidade; as séries continuam as mesmas. Sem tempo nenhum: regenera |
| Qualquer outra resposta (dias, minutos, piscina, material, estilos, faixa sem parar, parada) | **Nada** até a próxima regeneração (A-05) |
| Nível (consequência das respostas) | Idem. O `refreshTimes` já usa o nível novo sobre a estrutura antiga |
| Prova alvo / objetivo | Nova preparação: ATR recomeça (P-09) |

O comentário de `athlete.js:3` diz que "a prova alvo é escolhida a cada vez que ele gera treinos". Isso indica que todo "Gerar treinos" passa por uma nova preparação, o que reforça o **P-09** (a confirmar no front, P6c). 🟡

## 9. Achados do P4 para o Revisor (P7)

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação indica concordância com o **registro das evidências** encontradas no código. Ela **não valida** as regras de classificação e avaliação do atleta. **Prioritários** para a futura discussão das melhorias: **A-01, A-02, A-03, A-04, A-05, A-06 e A-07**. Os demais (A-08 a A-12) permanecem registrados; nenhum é descartado. As lacunas L-21 a L-24 continuam pendentes de validação humana. **Reforço ao P-09 mantido:** o P6c deve confirmar se "Gerar treinos" cria uma nova preparação e reinicia a periodização.

> Registro apenas. **Nenhuma correção será aplicada.** Complementam o **G-21** (lesões sem efeito) e as lacunas **L-04** (limiares do nível e `DEFAULT_400`).

| ID | Achado | Confiança |
|---|---|---|
| A-01 | **A readaptação é permanente.** `recentBreak` é uma resposta sem data. Enquanto o atleta não editar a anamnese, quem marcou "mais de 6 meses" fica **sempre um nível abaixo** ("em readaptação"), mesmo meses depois de voltar a treinar. | 🟢 CONFIRMED |
| A-02 | **A adaptação da borboleta conta desde o 1º treino do atleta no app** (`inicioDosTreinos = MIN(date)` de todos os treinos), não desde a volta. Quem já usava o app, parou e voltou recebe **nenhum dia** de adaptação. O mesmo ponto de partida serve ao "teste depois de 30 dias". | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| A-03 | **Duas leituras da mesma faixa** (§5). `200_400` = condicionamento (200 m) no gerador, mas apto ao Específico de 400 m (400 m). `100_200` é tratado como 100 m nas séries e como 200 m para o Específico de 200 m. | 🟢 CONFIRMED · 🔴 GAP: qual leitura vale |
| A-04 | **Registrar o tempo de 400 m pode baixar o nível**, porque o máximo de pontos sobe de 9 para 13 (§3). O teste de 400 m também passa a pesar até 4 de 13 pontos, mais que a experiência (3). | 🟢 CONFIRMED (conta) · 🔴 GAP: ver L-04 |
| A-05 | **Editar a anamnese não refaz os treinos.** Só o tempo de 400 m dispara uma atualização, e mesmo assim só dos textos. Dias da semana, tempo de aula, material, estilos e nível novos só valem na próxima regeneração. Até lá, os treinos ficam nos dias e na duração antigos. | 🟢 CONFIRMED |
| A-06 | **Tirar o tempo da anamnese não tira o tempo.** A linha `tests` com `origin = 'anamnese'` continua, e `time400Of` segue usando esse tempo (o nível, a tabela e a referência não mudam). E um tempo informado mais novo **perde** para um teste real mais antigo. | 🟢 CONFIRMED |
| A-07 | **O texto do front diverge do gerador.** "Ainda sem tempo (o primeiro treino pode ser o teste)" (`src/utils/athlete.js:208`), mas o teste de quem não tem tempo só entra **30 dias depois** do 1º treino (`diaDoTeste.semTemposAposDias`). | 🟢 CONFIRMED (divergência de texto) |
| A-08 | **Listas de opções duplicadas** entre front e servidor, mantidas por convenção ("as mesmas chaves estão em…"). A API aceita distâncias de águas abertas que a tela não oferece (ex.: 2 500 m), e qualquer mudança precisa ser feita nos dois lados. | 🟢 CONFIRMED (baixo impacto) |
| A-09 | **O nível só olha 2 ou 3 respostas** (sem parar, tempo de experiência, 400 m). Frequência, duração da aula, estilos, idade (não há campo) e lesões (G-21) não entram. `swimmingSince` não é usado em mais nada. | 🟢 CONFIRMED · 🔴 GAP |
| A-10 | `recentBreak` `1_3m` e `4_6m` não mudam o nível; só ativam a adaptação da borboleta, e **só para o avançado** (`voltandoDaParada.niveis`). Para iniciante e intermediário, parar 1 a 6 meses não tem efeito. | 🟢 CONFIRMED |
| A-11 | **Trocar a prova alvo promove a antiga a "importante" (B)**, sem perguntar. Ela passa a reduzir o volume na semana dela e a entrar nos estilos e no revezamento do Específico. | 🟢 CONFIRMED (código) · 🔴 GAP: intenção |
| A-12 | Data de competição aceita até **2 dias atrás**; o comentário diz "de ontem (folga de fuso)". | 🟢 CONFIRMED (baixo impacto) |

### Lacunas que exigem validação humana (🔴)

- L-21: por quanto tempo vale a readaptação de quem ficou parado, e a partir de quando se conta? (A-01, A-02)
- L-22: "nada sem parar" deve ser lido pelo início ou pelo fim da faixa? (A-03)
- L-23: mudar a anamnese deve refazer os treinos já montados? (A-05)
- L-24: o nível deveria considerar frequência, duração, lesões ou outras respostas? (A-09, G-21)

---

# P5 — Regras de montagem

> Arqueólogo · 2026-11-27 · nível **completo**. Escopo: `server/series/regras.js`, `server/series/regras.json`, `docs/tabela-de-percentuais.md` e as funções de `generator.js` que transformam as regras em **partes, tempos, metragens, descansos, saídas, intervalos e intensidades**. Complementa o **P1 §5 e §8** (fórmulas já descritas lá), sem repetir. Fluxogramas em `flowcharts/regras-montagem.md`. Mapa das 34 seções do `regras.json` em `data-dictionary.md` §13.
> **Aviso:** o que segue descreve o que o código **faz**. Os exemplos numéricos são **contas feitas à mão a partir do código** (nada foi executado). Nenhuma regra é tratada como correta ou incorreta.

## 1. Arquivos 🟢

| Arquivo | Papel na montagem |
|---|---|
| `server/series/regras.json` (364 linhas, 34 seções) | Parâmetros: estrutura por nível, material, intensidades, descansos, saídas, intervalos, tabela de tempos, periodização, feedback e outros |
| `server/series/regras.js` (1 204 linhas) | `validateRules`/`loadRules` (o servidor não sobe com regra inválida), `partsForLevel`, `materialOptions`, `strokeOptions`, mistura de estilos, `restFor`, `effortFor`, `timeTable`, `repSeconds`, `drawIntensities`, `ladder`, `intervalBetweenSets`, `hardestIntensity`, `recoveryWaived` |
| `server/generator.js` | Constantes que **não estão no JSON** (§2.3), `blockRest`, `saidaFor`, `saidaVelocidade`, `descansoFor`, `estimateSeconds`, `cardText`, `renderPart`, `buildTraining`, `buildTestTraining` |
| `docs/tabela-de-percentuais.md` | Tabela do treinador (melhor tempo × 100% a 60%). Declarada "ainda não usada pelo app" (ver M-06) |
| `server/series/LEIAME.md` | Manual das regras para quem edita o JSON (divergências em M-12) |

## 2. Onde mora cada regra 🟢

### 2.1 Validação ao subir o servidor (`index.js:25` → `loadRules`)

`validateRules` confere **17 das 34 seções** (algumas só em parte): `niveis`, `intensidades`, `diaDoTeste`, `seriesAjustaveis`, `naoRepetirNoTreinoSeguinte`, `saidas` (só `maximoAcimaDoA1` e `saidaPorIntensidade`), `tabelaDeTempos`, `recuperacaoDispensada`, `intensidadesNaPrincipal`, `misturaDeNados`, `segundaPrincipal`, `descansos`, `pausas`, `limitesPorNivel`, `materialObrigatorio`, `material` e `intervalos`.

**Não são validadas**: `periodizacao`, `feedback`, `condicionamento`, `serieDeTeste`, `tempoMorto`, `descansoMinimo`, `quemNadaPouco`, `borboleta`, `perna`, `estiloDaProva`, `faltas`, `testeNaPeriodizacao`, `semTempos`, `avisoComMaterial`, `materialEntreAsSeries`, `descansoPorIntensidadePara` e `descansosCrawl`. Nessas seções, um nome errado não gera erro: o código usa o valor padrão (`?? valor`) e não avisa ninguém (M-13).

### 2.2 Chaves do JSON que o código não lê

- `intensidades.*.recuperacaoHoras`: validado, mas não é usado (G-03).
- `testeNaPeriodizacao.quando` e `excecao.quando`: não são lidos (G-11).
- `etapas.*.intervaloExtra`: o código lê, mas nenhuma etapa define (G-04).
- `_comentario*`: são só documentação. Vários comentários divergem do código (G-20, M-12).

### 2.3 Regras que estão só no código (não dá para mudar pelo JSON)

| Constante | Valor | Onde | Efeito |
|---|---|---|---|
| `TEMPO_DAS_PARTES` | aquec 15 · vel 12 · solto 5 · principal 50 · perna 12 · soltura 6 | `generator.js:35` | Fatia do tempo de cada parte (PROVISÓRIO) |
| `ESFORCO_SOLTO` | 60% | `generator.js:28` | Ritmo do solto |
| `RITMO_PERNA` · `RITMO_PE_DE_PATO` | ×1,6 · ×0,9 | `generator.js:29-30` | Tempo da perna e do pé de pato |
| `DEFAULT_400` | 9'00" · 7'00" · 5'30" | `generator.js:23` | Ritmo de quem não tem tempo |
| `SEM_PARAR` | início da faixa | `generator.js:41` | Leitura da anamnese (P4 §5) |
| Tolerância de tempo | técnica sai acima de **115%** de min(aula, máx do nível); perna/solto/velocidade saem acima de **110%** da aula | `generator.js:1177, 1258` | Dois limites diferentes (M-11) |
| Pontuação da escolha | excesso × 1,5 · repetição 60 s por vez nos últimos 4 treinos · bônus 90 s · faixa max(60 s, 15%) · 3 finalistas · força × 4 | `generator.js:958-1035` | P1 §6.4 |
| Peso da série / variação | 1 (padrão) | JSON da série | P2 |

## 3. Partes da sessão e divisão do tempo 🟢

A regra de divisão está no P1 §5.2. Esta tabela aplica a fórmula em cada duração de aula (intermediário ou avançado, sem técnica nem nado contínuo; cálculo manual):

| Aula | Partes nadadas | Trocas (1' cada) | Pausa | Tempo livre | Σ pesos | Aquecimento | Velocidade | Solto | Perna | Soltura | Principal (antes do fator) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 45' | 5 | 4' | — | 41' | 88 | 6'59" | 5'35" | 2'20" | — | 2'48" | ≈ 23'18" |
| 60' | 6 | 5' | — | 55' | 100 | 8'15" | 6'36" | 2'45" | 6'36" | 3'18" | ≈ 27'30" |
| 75' | 6 | 5' | — | 70' | 100 | 10'30" | 8'24" | 3'30" | 8'24" | 4'12" | ≈ 35'00" |
| 90' | 7 (2 principais) | 6' | 5' | 79' | **150** | **7'54"** | 6'19" | 2'38" | 6'19" | 3'10" | 2 × ≈ 26'20" |
| 120' | 7 (2 principais) | 6' | 5' | 109' | 150 | 10'54" | 8'43" | 3'38" | 8'43" | 4'22" | 2 × ≈ 36'20" |

- **Com duas principais, o peso 50 entra duas vezes na soma (150).** Por isso as outras partes ficam com uma fatia menor: o aquecimento da aula de 90' (7'54") é **mais curto** que o da aula de 75' (10'30") e o da de 60' (8'15") (M-15).
- A principal não recebe a fatia de 50: ela fica com **o que sobrou de verdade** depois das outras partes (já escolhidas), dividido pelo nº de principais e multiplicado pelo `fatorPrincipal`.
- **Iniciante** (aula limitada a 50'): aquecimento, principal e solto, Σ = 70, 2 trocas. Na aula de 50': aquecimento ≈ 10'17", solto ≈ 3'26" e a principal com o restante (≈ 34').
- A **hidratação** (5') só existe na estrutura acima de 75'. Na aula de 90', trocas + hidratação = 11' (12% da aula) fora das séries.

## 4. Metragem 🟢

- **Não existe meta de metragem** em nenhuma regra (G-09). A metragem de uma parte é `serie.volume` (calculado por `describe`, depois do ajuste do nº de séries) mais os metros da técnica. A metragem do treino é a soma das partes. A hidratação vale 0 m.
- A metragem só limita alguma coisa no **Específico** (15× ou 10× a prova, P2b) e na **adaptação a quem nada pouco** (repetições divididas, P2 §8.1).
- Duas consequências que saem das contas: quem nada mais devagar faz **menos metros** na mesma aula, e o mesmo atleta faz **menos metros sem tempo de 400 m** do que com o tempo (M-02).

## 5. Tempos: os modelos de ritmo 🟢

O código converte uma intensidade em tempo de nado de **quatro formas diferentes**, conforme o caso:

| # | Modelo | Fórmula | Quando é usado |
|---|---|---|---|
| a | **Tabela de tempos** (`timeTable`/`repSeconds`) | 100 m: A1 = teste ÷ 4; A2 = A1 − 2"; A3 = A1 − 4" (P1 §8.2) | Com tempo de 400 m: tempo estimado das séries com A1/A2/A3 (ou sem intensidade = A2) e saída do card |
| b | **% de esforço** (`paceFactor`) | ritmo do teste × 100 ÷ esforço | **Sem tempo** de 400 m (ritmo de `DEFAULT_400`), e **sempre** para solto (60%), velocidade/forte (AA 97,5%) e trechos |
| c | **Melhor tempo estimado** (`bestTimeFor`) | A1 da tabela ÷ (1 + (100 − esforço do A1) ÷ 100), a fórmula da tabela de percentuais | AC fora dos 400 m e tempo da velocidade |
| d | **Nado contínuo** | ritmo do teste × 1,15 × fator do estilo | Série de teste e contínuo da saúde |

Exemplo (avançado, teste em 6'00" → ritmo 1'30"/100 m), tempo de nado de **100 m**:

| Intensidade | (a) tabela | (b) % de esforço | (c) / (d) |
|---|---|---|---|
| A1 | 90 s | 120 s (75%) | melhor estimado 72 s |
| A2 | 88 s | 112,5 s (80%) | — |
| A3 | 86 s | 105,9 s (85%) | — |
| AA (velocidade, forte) | não cobre | 92,3 s (97,5%) | — |
| solto | não cobre | 150 s (60%) | — |
| contínuo | — | — | 103,5 s |

- Na tabela (a), o **A1 de 100 m é o próprio ritmo do teste**, e o A2 e o A3 são **mais rápidos que o teste**. No modelo (b), o A1 é 33% mais lento que o teste. O LEIAME descreve os dois modelos em seções separadas ("avançado em A2 nada 1,25 vez mais devagar que no teste" × "A2 = teste ÷ 4 − 2"") (M-01).
- A velocidade é sempre estimada pelo modelo (b) e sai **mais lenta que o A3 da tabela** (92,3 s × 86 s) (M-03).
- **(b) e (c) usam fórmulas diferentes para o mesmo "% do máximo"**: em (b), 75% multiplica o tempo por 1,333; em (c), por 1,25 (M-05).

## 6. Descanso, saída e intervalo: complementos ao P1 🟢

### 6.1 Qual descanso vale em cada cálculo

| Cálculo | Intensidade usada no `blockRest` | Resultado para o iniciante |
|---|---|---|
| Tempo estimado (`estimateSeconds`) | A do **bloco no JSON** (na principal, quase sempre vazia) | Tabela por distância (ex.: 50 m → 32,5 s) |
| Saída do card (`saidaFor`) e descanso sem tempos (`descansoFor`) | A **sorteada** (A1/A2/A3) | Descanso por intensidade: A1 10 s · A2 15 s · A3 30 s, **sem olhar a distância** (com mínimo de 20/25/30 s para quem nada ≤ 400 m) |

Para o iniciante e o recém-intermediário, o tempo da série é calculado com um descanso e o card mostra outro (M-07). Quando o descanso mínimo não se aplica (nada ≥ 1 000 m sem parar), o recém-intermediário faz o A1 de 50 m com **10 s** de descanso, menos que os 22,5 s do avançado.

### 6.2 Faixa "até 400 m" do descanso mínimo

`descansoMinimo.paraQuemNadaAte = 400` com `SEM_PARAR ≤ 400` inclui a faixa **`400_1000`** (início 400). O condicionamento usa `< 400` e a deixa de fora. A mesma faixa fica fora do condicionamento e dentro do descanso mínimo (M-08, complementa A-03).

### 6.3 Intervalo entre as séries no card

`intervalText` só existe quando a parte tem `intervalos.<parte>.porNivel`, ou seja, **só na principal**. O intervalo da velocidade (1 saída, ou 60 s na Realização e em séries de 8 repetições) e o do aquecimento e da perna em (Nx) (1 saída) **entram no tempo estimado, mas não aparecem no card** (M-09).

### 6.4 AC nas distâncias curtas

Exemplo (avançado, 6'00"), saída sem o descanso:

| Distância | A1 (tabela) | Melhor estimado (c) | 20 AC | 15 AC | 10 AC | 5 AC |
|---|---|---|---|---|---|---|
| 50 m | 42,5 s | 34 s | **54 s** | **49 s** | **44 s** | 39 s |
| 100 m | 90 s | 72 s | **92 s** | 87 s | 82 s | 77 s |

Nos 50 m, três dos quatro degraus de AC saem **mais lentos que o A1**. Nos 100 m, o 20 AC também (M-04). A escada `acimaDoMelhor` usa os mesmos segundos (20/15/10/5) em qualquer distância.

## 7. Intensidades: complementos ao P1 §8.8 🟢

- **Escada (`ladder`)**: n = 1 → A2 · n = 2 → A1, A2 · n = 4 → A1, A2, A1, teto · outros n → distribuição por arredondamento entre A1, A2 e o teto (ex.: n = 6 → A1, A1, A2, A2, A3, A3). Os `padroes` do JSON só cobrem n = 3, 4, 5 e 7. Em n = 6, 8, 9 e 10, a escada é a única opção.
- **Sorteio do padrão**: os padrões do tamanho certo e a escada concorrem **com a mesma chance**.
- **Ritmo único**: o valor é sorteado com chance igual entre A1, A2 e A3 (sem A3: A1 e A2).
- **Recuperação**: `hardestIntensity` conta como A3 o A3 e o AC de 5 a 10; NEG, POS e final forte contam como A2 (PROVISÓRIO).
- **Sem tempos**: o card mostra "ritmo leve (60-70% do seu máximo)". `rhythmLabel` usa a faixa do **iniciante** para todos os níveis, menos o avançado. O intermediário vê 60-70%, mas as contas usam 70% (M-10).

## 8. Achados do P5 para o Revisor (P7)

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação indica concordância com o **registro do funcionamento encontrado no código**. Ela **não valida** as regras atuais. **Prioritários** para a futura discussão das melhorias: **M-01, M-02, M-03, M-04, M-06, M-07 e M-15**. Os demais (M-05, M-08 a M-14) permanecem registrados; nenhum é descartado. As lacunas L-25 a L-28 continuam pendentes de validação humana. **Não se define agora** qual fórmula, descanso ou distribuição de tempo deve ser adotada: a comparação com a metodologia do treinador fica para depois do fim da análise.

> Registro apenas. **Nenhuma correção será aplicada.** As contas são manuais, a partir do código.

| ID | Achado | Confiança |
|---|---|---|
| M-01 | **Quatro modelos de ritmo para a mesma intensidade** (§5). Com tempo de 400 m, o A1 de 100 m é o ritmo do teste, e o A2 e o A3 são mais rápidos que o teste (tabela). Sem tempo, o A1 é 33% (avançado) a 54% (iniciante) mais lento que o teste (% de esforço). O LEIAME descreve os dois modelos sem relacioná-los. | 🟢 CONFIRMED (fórmulas) · 🔴 GAP: qual modelo vale |
| M-02 | **Ter ou não ter o tempo muda o tamanho do treino.** Intermediário com 7'00": A2 de 100 m estimado em **103 s** com o tempo informado × **135,5 s** sem tempo (DEFAULT_400 7'00", 77,5%), cerca de 32% a mais. Na mesma aula, cabem menos repetições e menos metros sem o tempo. | 🟢 CONFIRMED (conta) · 🟡 INFERRED (efeito, não executado) |
| M-03 | **Velocidade e solto são estimados sempre pelo % de esforço**, mesmo com tempo. A velocidade (AA 97,5%) sai mais lenta que o A3 da tabela (100 m: 92,3 s × 86 s). | 🟢 CONFIRMED |
| M-04 | **AC nas distâncias curtas mais lento que o A1** (§6.4): nos 50 m, 20/15/10 AC = 54/49/44 s contra A1 de 42,5 s. Os segundos do AC não mudam com a distância. | 🟢 CONFIRMED (conta) · 🔴 GAP: intenção |
| M-05 | **Duas fórmulas para "% do máximo"**: `paceFactor` = 100 ÷ esforço (75% → ×1,333); `bestTimeFor` = 1 + (100 − esforço) ÷ 100 (75% → ×1,25). | 🟢 CONFIRMED |
| M-06 | **A tabela de percentuais é declarada "ainda não usada"** (`docs/tabela-de-percentuais.md`, README), mas a fórmula dela é usada em `bestTimeFor` (AC e velocidade). A tabela em si e as zonas das colunas (75% A1/A0, 80% A2/A1, 85% A3/A2, 90% VO2/A3) não são usadas. Os esforços do código (avançado A1 75, A2 80, A3 85) ficam para a comparação metodológica. | 🟢 CONFIRMED (divergência de documentação) · 🔴 GAP: comparação posterior |
| M-07 | **Iniciante e recém-intermediário: o tempo estimado usa um descanso e o card outro** (§6.1). O descanso por intensidade não olha a distância (A1 = 10 s em 50 m ou 400 m). | 🟢 CONFIRMED |
| M-08 | **A faixa `400_1000` está fora do condicionamento e dentro do descanso mínimo** ("até 400 m", `≤`). | 🟢 CONFIRMED · 🔴 GAP: ver L-22 |
| M-09 | **O intervalo da velocidade, do aquecimento e da perna em (Nx) não aparece no card**, embora entre no tempo estimado. Inclui o 1' da Realização e das séries de 8 repetições. | 🟢 CONFIRMED |
| M-10 | Sem tempos, o intermediário vê a faixa do iniciante ("60-70%") e as contas usam 70%. | 🟢 CONFIRMED (baixo impacto) |
| M-11 | **Duas tolerâncias de tempo**: a técnica sai acima de 115% de min(aula, máx do nível), e perna/solto/velocidade acima de 110% da aula. O LEIAME descreve uma ordem única. Os minutos de cada parte são arredondados antes da soma. | 🟢 CONFIRMED |
| M-12 | **LEIAME divergente do código/JSON**: (a) `tipos` sem `saiChe` (o JSON tem 10); (b) `misturaDeNados.formatos` documentado e inexistente no JSON (comentário órfão em `regras.js:18`); (c) "sem tempos, o intermediário fica com 1/1 na velocidade" × código (`D20" a 30" de descanso`) e JSON ("Nunca 1/1"); (d) exemplo "100 m A1 = 1'30" + 25" = a/c 1'55"" × tabela `descansosCrawl` do próprio LEIAME (20 s → 1'50"); (e) comentário de `strokeFactor` "costas 1,1" × JSON 1,35. | 🟢 CONFIRMED (documentação) |
| M-13 | **Validação parcial**: 17 das 34 seções do `regras.json` não são validadas (§2.1). Um nome errado vira o valor padrão do código, sem aviso, e alguns padrões divergem do JSON (G-12). | 🟢 CONFIRMED |
| M-14 | **Parâmetros centrais só no código** (§2.3): pesos das partes, esforço do solto, ritmo da perna e do pé de pato, DEFAULT_400, tolerâncias e pesos da pontuação. Para mudá-los, é preciso mexer no código, não no JSON. | 🟢 CONFIRMED · ver L-01 |
| M-15 | **Com duas principais, as outras partes encolhem** (§3): o peso 50 conta duas vezes (Σ 150). O aquecimento cai de 10'30" (aula de 75') para 7'54" (aula de 90'). | 🟢 CONFIRMED (conta) · 🔴 GAP: intenção |

### Lacunas que exigem validação humana (🔴)

- L-25: qual modelo de ritmo vale (tabela de tempos ou % de esforço), e como ele se relaciona com a tabela de percentuais e as zonas do treinador? (M-01, M-03, M-05, M-06)
- L-26: nas distâncias curtas, o AC deve partir de qual "melhor tempo" e com quantos segundos? (M-04)
- L-27: o descanso do iniciante deve ser por intensidade ou por distância? O tempo estimado deve usar o mesmo descanso do card? (M-07)
- L-28: na aula com duas principais, as outras partes devem manter a fatia da aula de 75'? (M-15, junto com L-01)

---

# P6a — Treinos e testes

> Arqueólogo · 2026-11-27 · nível **completo**. Escopo: `server/swimming.js` (rotas de testes e treinos), os ajustes do servidor que essas rotas disparam (`athlete.js`: `reformulateIfNeeded`, `applyAbsenceRule`, `refreshTimesFor`, `plannedTest`, `answerPlannedTest`, `rescheduleTest`), a ligação em `app.js:372-383` e as telas da conclusão, das faltas e dos relógios (`CompleteTraining`, `PendingTrainings`, `Carousel`, `Clock/*`, `src/utils/seriesClock.js`). As fórmulas do feedback, das faltas e do teste já estão no **P1 §8.1 e §10** e aqui só aparecem por referência. Fluxogramas em `flowcharts/treinos-e-testes.md`. Estruturas em `data-dictionary.md` §14.

## 1. Arquivos 🟢

| Arquivo | Papel |
|---|---|
| `server/swimming.js` | Rotas: testes (listar, criar, apagar), treinos (histórico, próximos, periodização, pendentes, resumo, concluir, falta, registro manual) |
| `server/athlete.js:532-858` | Ajustes disparados pelas rotas: regerar, reescrever tempos, faltas, teste planejado, remarcar teste, feedback |
| `server/app.js:372-433` | Liga as rotas aos ajustes (`onTrainingCompleted`, `onTimesChanged`, `plannedTest`, `onTrainingMissed`) e registra as rotas |
| `src/components/Carousel` · `CompleteTraining` · `PendingTrainings` | Concluir treino, perguntas do feedback, pergunta "você fez?" |
| `src/components/Clock/IntervalClock.jsx` + `src/utils/seriesClock.js` | Relógio de saída: lê o texto do card e marca as saídas |
| `src/components/Clock/Stopwatch.jsx` | Cronômetro do teste, com "Salvar como teste" |

## 2. Rotas 🟢

| Rota | O que faz | Efeito colateral |
|---|---|---|
| `GET /api/tests` | Testes do atleta, do mais antigo ao mais novo | — |
| `POST /api/tests` `{ distance, timeHundredths, date }` | Distâncias 25–1500; tempo até 2 h; data até amanhã | **Só no 400 m**: `refreshTimesFor` (reescreve os textos) e devolve o `testePlanejado` |
| `DELETE /api/tests/:id` | Apaga | Teste da anamnese apagado também sai do perfil. Sempre chama `refreshTimesFor` (sem tempo nenhum: **regenera**) |
| `GET /api/trainings?limit` | Histórico: concluídos e os que passaram da data (máx. 50) | — |
| `GET /api/trainings/upcoming` | Não concluídos de hoje em diante (máx. 50) | — |
| `GET /api/trainings/periodization` | Todos (máx. 500), com fase, metros e minutos (+ trocas) | — (P-07) |
| `GET /api/trainings/pending` | Passaram da data, sem conclusão nem falta, dos últimos **21 dias** (máx. 20) | — |
| `GET /api/trainings/summary` | Resumo do Desempenho (§6) | — |
| `GET /api/feedback/rules` | Números do feedback para a tela | — |
| `POST /api/trainings/:id/complete` `{ difficulty?, reason?, nonstop? }` | Grava `completed_at`, nota, motivo e "nadou sem parar" | Com nota ou `nonstop`: `reformulateIfNeeded` |
| `POST /api/trainings/:id/missed` | Marca falta (só com data < hoje, sem conclusão) | `applyAbsenceRule` |
| `POST /api/trainings` `{ date, planned?, ... }` | Treino de texto livre: realizado (data ≤ amanhã) ou agendado (≤ 366 dias) | — |
| `POST /api/trainings/generate` | `buildPeriodization` | Apaga os não concluídos de hoje em diante e grava os novos |
| `POST /api/preparations` | Cria a preparação (P4) | Ver nota abaixo |
| `POST /api/trainings/:id/planned-test` `{ fazer }` | Sim: confirma o teste. Não: troca por um treino normal da etapa | — |
| `POST /api/trainings/:id/reschedule-test` `{ date }` | Leva o teste para outro dia (troca com o treino daquele dia, se houver) | — |

> **Para o P6c (P-09):** `POST /api/trainings/generate` **só** chama `buildPeriodization`, que **não cria** uma preparação. Quem cria é `POST /api/preparations`. Se "Gerar treinos" reinicia o ATR, depende de a tela chamar as duas rotas. Isso precisa ser confirmado no front. 🟡

## 3. Ciclo de vida de um treino 🟢

| Estado | Condição no banco | Como entra | Como sai |
|---|---|---|---|
| **Agendado** | `completed_at` e `missed_at` nulos, data ≥ hoje | Geração, ou registro manual com `planned` | Concluído; **apagado** por qualquer regeneração (F-08) |
| **Sem resposta** | Os dois nulos, data < hoje | A data passa | Concluído ou falta. Depois de 21 dias, a pergunta não aparece mais (F-04) |
| **Falta** | `missed_at` preenchido | "Não fiz" | O servidor ainda aceita concluir (F-03) |
| **Concluído** | `completed_at` preenchido (com ou sem nota) | "Concluir treino", "Sim, fiz", "Fiz" em lote, ou registro manual realizado | Final: nenhuma regeneração apaga |

- **Concluir antes da data**: o botão "Concluir treino" fica no 1º card do carrossel, que pode ser o "Próximo treino" (futuro). O servidor não confere a data (F-02).
- O treino **concluído** bloqueia a data: na regeneração, um treino novo não entra num dia que já tem treino concluído (P1 §9).

## 4. Conclusão e feedback 🟢

- **Perguntas** (`CompleteTraining`): nota de 1 a 10 da série principal. A partir de 8, o motivo (respiração ou força). Com nado contínuo, se nadou sem parar (ou "todas as repetições" no fracionado). A explicação da nota abre sozinha na 1ª vez (guardado no aparelho) e usa os números do servidor (`/feedback/rules`).
- **Validação** (`readFeedback`): a nota é opcional; com nota ≥ 8, o motivo é obrigatório.
- **O limite "a partir de 8" está em três lugares**: `regras.json → feedback.perguntarMotivoAPartirDe`, `swimming.js:15 FEEDBACK` (validação) e `CompleteTraining:7` (tela). Mudar o JSON muda só a explicação (F-12).
- **Depois de concluir com nota ou `nonstop`**: `reformulateIfNeeded` calcula `feedbackAdjustment` (P1 §8.1) com os **10 últimos concluídos que têm plano**, em ordem de data. Se a carga mudou (3 seguidos pesados ou fáceis), ou se o nado contínuo subiu ou desceu um passo, **regenera a periodização inteira** (F-07). A tela mostra "ajustamos os próximos para você".
- **"Fiz" sem nota**: na lista de vários pendentes, "Fiz" conclui **sem nota** e não chama o ajuste. Como o ajuste exige nota nos 3 últimos, esses treinos **bloqueiam** o ajuste até haver 3 notas novas seguidas (F-01). Com um pendente só, "Sim, fiz" abre as perguntas normalmente.

## 5. Faltas 🟢

- **Pergunta** (`PendingTrainings`, ao abrir o app): treinos sem resposta dos últimos 21 dias (`faltas.perguntarDosUltimosDias`). Com vários, as respostas vão em ordem de data e a falta é avaliada a cada "Não fiz".
- **Regra** (`applyAbsenceRule`): só para quem marcou **≤ 3 dias** de treino por semana.
  - Iniciante e intermediário: **mais de 3** faltas seguidas (ou seja, 4).
  - Avançado: **≥ 3 dias** desde o último treino concluído, com pelo menos 1 falta marcada.
  - Efeito: os próximos 2 treinos (avançado: 1) ficam mais leves, só nas intensidades (`lightenTraining`, P1 §10), com `plano.maisLeve`. Se o próximo já está `maisLeve`, não aplica de novo.
- **Contagem**: anda pelos treinos passados, do mais recente para trás, e **para no primeiro que não é falta**. Um treino sem resposta, ou um concluído, interrompe a sequência (F-04).
- **O alívio fica no plano do treino.** `refreshTimes` mantém o alívio (usa a montagem guardada), mas qualquer regeneração o perde (F-06).

## 6. Resumo do Desempenho (`trainingSummary`) 🟢

| Bloco | Cálculo |
|---|---|
| Notas | Média das notas nas últimas 4 semanas e nas 4 anteriores (1 casa) |
| Motivos | Nos 10 últimos treinos com nota: quantas vezes respiração e força |
| Semana | Segunda a domingo: metros planejados (todos os treinos) e nadados (concluídos) |
| Frequência | Últimos 30 dias, até ontem (ou concluídos hoje): feitos e **faltas = os não concluídos**, inclusive os sem resposta |
| Estilos | % dos metros por estilo: nadado (4 semanas para trás) e planejado (4 para frente). Usa `p.estilos` ou estima pelo texto (`strokeMeters`) |

## 7. Testes de tempo 🟢

- **Distâncias aceitas**: 25, 50, 100, 200, 400, 800 e 1500 m. O cronômetro oferece 50 a 1500. Só o **400 m** entra nas contas: nível, tabela de tempos, saídas e treinos. As outras distâncias ficam só na evolução dos tempos (F-09, ligado a M-06).
- **Qual tempo vale** (`time400Of`, P4 §4): o teste mais recente **pela data do teste** (não pela data de registro), antes do tempo da anamnese.
- **Teste de quem não tem tempo** (`plano.tipoDeTeste = 'semTempo'`): ao registrar um tempo, o app pergunta "vai fazer o teste planejado?". Sim: `testeConfirmado`. Não: o dia vira um treino normal da etapa (`generateTrainings({ dias: 1, semTeste })`), evitando as séries dos treinos vizinhos. A pergunta só aparece na **Evolução dos tempos**. O cronômetro do card do teste salva o tempo, mas não pergunta nem conclui o treino (F-14).
- **Remarcar** (`rescheduleTest`): qualquer data futura, sem limite. Se o dia tem treino não concluído, os dois **trocam conteúdo e plano**, e o "Treino N" fica em cada dia. O treino trocado leva a etapa e a fase do dia original para a data nova (F-13).

## 8. Relógio de saída (`seriesClock` + `IntervalClock`) 🟢

- **Partes com relógio**: velocidade, principal, perna, complemento, recuperação e contínuo (`Training/index.jsx:30`), quando `planoDaSerie` encontra repetições e uma saída ou um descanso no texto.
- **Leitura do card por regex**: `(Nx)` → nº de séries; `N x D m` → repetições; `a/c` → modo **saída** (sai a cada X); `D…de descanso` → modo **descanso** (o atleta toca "Cheguei" e o relógio conta o descanso); `N x T'` → modo **tempo**; `c/…de intervalo` → intervalo entre as séries.
- **Fim de cada série**: modo descanso: espera = **intervalo + descanso** da última repetição. Modo saída: primeiro acaba o a/c da última, **depois** conta o intervalo.
- Contagem de 10 s antes da 1ª saída; bipes em 3, 2, 1 e longo na saída; tela sempre acesa; pausa.

## 9. Achados do P6a para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| F-01 | **"Fiz" em lote conclui sem nota** e trava o ajuste pelo feedback (que exige nota nos 3 últimos) até haver 3 notas novas seguidas. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| F-02 | **Dá para concluir um treino antes da data.** O botão fica no "Próximo treino", e o servidor não confere a data. O histórico do feedback ordena pela data do treino, não pela data da conclusão. | 🟢 CONFIRMED |
| F-03 | **Um treino marcado como falta ainda pode ser concluído** pela API (`completeTraining` não olha `missed_at`). Pela tela, é improvável (a falta é sempre de data passada). | 🟢 CONFIRMED (baixo impacto) |
| F-04 | **Sem resposta não é falta.** Um treino sem resposta interrompe a contagem de faltas seguidas e, depois de 21 dias, não é mais perguntado. O Resumo do Desempenho, porém, conta esse treino como falta. | 🟢 CONFIRMED · 🔴 GAP |
| F-05 | **A regra de faltas** vale só para ≤ 3 treinos por semana, pede **4** faltas seguidas no iniciante e no intermediário, e no avançado conta os dias desde o último concluído. Quem treina 4x ou mais não tem regra. | 🟢 CONFIRMED (registro) |
| F-06 | **O alívio por faltas some na regeneração.** Ele fica no plano dos 2 próximos treinos; "Gerar treinos", o feedback de 3 seguidos, a troca de modelo ou ficar sem tempo regeneram tudo e o apagam. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| F-07 | **O feedback regenera a periodização inteira**, sorteando de novo todas as séries futuras, não só o fator da principal. O mesmo vale quando o nado contínuo muda de passo. Liga ao G-01 (fator acumulado). | 🟢 CONFIRMED |
| F-08 | **Regenerar apaga os treinos agendados à mão** (`POST /api/trainings` com `planned`): `deleteUpcoming` apaga todo não concluído de hoje em diante, gerado ou não. | 🟢 CONFIRMED |
| F-09 | **Testes de 25 a 1500 m são guardados, mas só o de 400 m é usado.** | 🟢 CONFIRMED · ver M-06 |
| F-10 | **O relógio e o tempo estimado contam o fim da série de jeitos diferentes.** O relógio soma o intervalo ao descanso (ou ao a/c) da última repetição; o tempo estimado troca o descanso pelo intervalo (`max(0, intervalo − descanso)`, P1 §8.4). O relógio dá mais tempo que o estimado. | 🟢 CONFIRMED |
| F-11 | **Formatos do card que o relógio lê errado**: (a) ritmo por repetição ("1º: A1 · CR · a/c …"): o regex só conhece "1ª série:", então todas as repetições usam a 1ª saída; (b) grupos com saída por distância ("100 a/c 1'45" / 75 a/c 1'30""): cada série usa a 1ª saída da linha em todas as distâncias; (c) "c/2' a 3' de intervalo" vira 2'; (d) sem o intervalo no card (M-09), a velocidade em (Nx) fica sem intervalo no relógio. Os testes de `seriesClock.test.js` não cobrem esses formatos. | 🟡 INFERRED (leitura dos regex, não executado) |
| F-12 | **O limite da nota que pede o motivo está duplicado** em `regras.json`, `swimming.js` e `CompleteTraining`. Mudar o JSON não muda a validação nem a tela. | 🟢 CONFIRMED |
| F-13 | **Remarcar o teste** aceita qualquer data futura (até depois da prova) e troca conteúdo e plano com o treino do dia, que leva a etapa original para outra data. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| F-14 | **O cronômetro do card do teste** salva o tempo, mas não conclui o treino nem pergunta sobre o teste planejado. Isso só existe na Evolução dos tempos. | 🟢 CONFIRMED (baixo impacto) |
| F-15 | **"Hoje" vem do aparelho** (`?today=`); sem ele, vale a data UTC do servidor. Datas de testes e de treinos realizados aceitam até amanhã (folga de fuso). | 🟢 CONFIRMED (baixo impacto) |

### Lacunas que exigem validação humana (🔴)

- L-29: um treino concluído sem nota deve contar (ou travar) o ajuste pelo feedback? (F-01)
- L-30: um treino sem resposta deve contar como falta? Por quanto tempo o app deve perguntar? (F-04, F-05)
- L-31: o alívio por faltas deve sobreviver a uma regeneração? O feedback deve refazer tudo ou só ajustar o fator? (F-06, F-07, G-01)
- L-32: os testes de outras distâncias devem entrar nos ritmos? (F-09, M-06)

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação se refere à documentação das evidências encontradas, não define o comportamento correto. **Prioritários** para a futura discussão das melhorias: **F-01, F-04, F-06, F-07, F-08, F-09, F-10 e F-11**. Os demais (F-02, F-03, F-05, F-12, F-13, F-14 e F-15) permanecem registrados; nenhum é descartado. As lacunas L-29 a L-32 continuam pendentes de validação humana. O **F-11** continua 🟡 INFERRED: é uma inferência a partir da leitura do código (regex), ainda **não confirmada por execução**. O **P-09** segue em investigação até o P6c confirmar se a interface cria uma nova preparação quando o usuário gera treinos.

---

# P6b — Conta e autenticação

> Arqueólogo · 2026-11-27 · só leitura do código (nada foi executado).
> Arquivos: `server/app.js`, `server/account.js`, `server/security.js`, `server/google.js`, `server/mailer.js`, `server/http.js`, `server/index.js`. Também foram conferidos o esquema em `server/db.js` (tabelas da conta), `vite.config.js` (proxy) e os nomes dos testes (`app.test.js`, `account.test.js`, `google.test.js`).
> Fluxogramas: `flowcharts/conta-e-autenticacao.md` · Dados: `data-dictionary.md` §15

## 1. Arquivos e responsabilidades 🟢

| Arquivo | Papel |
|---|---|
| `server/index.js` | Ponto de entrada. Exige Node ≥ 22.13, valida a biblioteca e o `regras.json` (fail fast) e lê as variáveis de ambiente `PORT` (3001), `HOST` (127.0.0.1), `DATABASE_PATH`, `NODE_ENV`, `APP_URL`, `SUPPORT_EMAIL` e `GOOGLE_CLIENT_ID`. |
| `server/app.js` | `createApp`: abre o banco, monta todas as rotas (tabela de 38 rotas, com `:id` vindo de regex; 14 delas são da conta) e contém cadastro, login, sessão, logout, `/me`, tutorial, "esqueci a senha", redefinir a senha e login com o Google. Trata os erros: `HttpError` vira JSON `{ error, code }`; qualquer outro erro vira 500. |
| `server/account.js` | Perfil: dados pessoais (nome e nascimento), números (realizados e sequência), troca de senha, suporte e exclusão da conta. |
| `server/security.js` | `hashPassword`/`verifyPassword` (scrypt, salt de 16 bytes, chave de 64 bytes, formato `scrypt$salt$hash`), `spendVerificationTime` (gasta o mesmo tempo quando o email não existe), `generateToken` (32 bytes base64url), `hashToken` (SHA-256) e `createRateLimiter` (em memória). |
| `server/google.js` | Confere o ID token do Google (JWT RS256) sem bibliotecas: chaves públicas com cache pelo `max-age`, `iss`, `aud`, `exp`, `iat` (folga de 300 s) e `email_verified`. |
| `server/mailer.js` | Só existe o mailer de console. Em produção ele **não** envia e **não** imprime nada; em desenvolvimento, imprime o email no terminal. Também monta o texto do email de redefinição. |
| `server/http.js` | `HttpError`, `sendJson` (com `no-store` e `nosniff`), `readJson` (exige `application/json`, limite de 10 000 bytes, só objeto), `parseCookies` e `clientIp` (`req.socket.remoteAddress`). |

## 2. Rotas da conta 🟢

| Rota | Autenticação | O que faz |
|---|---|---|
| `POST /api/auth/register` | não | Valida nome (2–100), email (regex, ≤ 254) e senha (8–128); normaliza o email (trim + minúsculas); responde 201 com o usuário. **Não abre sessão.** 409 se o email já existe (inclusive em corrida, pelo `UNIQUE`). |
| `POST /api/auth/login` | não | `{ email, password, remember }`. Mesma mensagem para email inexistente e senha errada, com tempo igualado. Abre a sessão. |
| `POST /api/auth/logout` | cookie | Apaga a sessão atual no banco e zera o cookie (204). |
| `GET /api/auth/me` | sim | Usuário da sessão `{ id, name, email, createdAt, tutorialSeen }`. |
| `POST /api/account/tutorial` | sim | Grava `tutorial_seen_at`. |
| `POST /api/auth/forgot-password` | não | Sempre responde a mesma mensagem. Se a conta existe, apaga os links anteriores, cria um link de 1 hora e manda o email sem esperar. |
| `POST /api/auth/reset-password` | não | `{ token, password }`. Numa transação: gasta o link, troca a senha, apaga os outros links e derruba **todas** as sessões. |
| `GET /api/auth/config` | não | `{ googleClientId }` (null se o Google não estiver configurado). |
| `POST /api/auth/google` | não | `{ credential, remember }`. Ver §4. 404 sem client ID; 502 se não conseguir falar com o Google. |
| `GET /api/account` | sim | `{ account, stats: { realizados, sequencia }, support: { emailConfigured } }`. |
| `PATCH /api/account` | sim | `{ name?, birthDate? }`. O email não pode ser trocado; o telefone saiu. |
| `POST /api/account/password` | sim | `{ currentPassword, newPassword }`. Conta só do Google cria a senha sem a atual. Derruba as **outras** sessões. |
| `POST /api/support` | sim | `{ message }` (5–2000). Grava em `support_messages` e manda para `SUPPORT_EMAIL` se configurado. |
| `DELETE /api/account` | sim | `{ password }` ou, na conta só do Google, `{ confirm: "EXCLUIR" }`. Apaga o usuário; o banco apaga o resto em cascata. |

## 3. Sessão 🟢

- **Token**: 32 bytes aleatórios no cookie `newave_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, e `Secure` só com `NODE_ENV=production`). No banco fica só o SHA-256 dele (`sessions.token_hash`).
- **Validade**: sem "Lembrar-me", 1 dia no servidor e cookie de sessão (some ao fechar o navegador); com "Lembrar-me", 30 dias e `Max-Age`. A validade é **fixa**: não renova com o uso.
- **Conferência**: toda rota protegida chama `requireUser`, que procura o hash do cookie com `expires_at > agora` (401 se não achar).
- **Limpeza**: sessões e links vencidos são apagados ao subir o servidor; sessões também a cada login.
- **Quando as sessões caem**: logout (só a atual), troca de senha (todas menos a atual), redefinição pelo link (todas), exclusão da conta (todas, por cascata).

## 4. Entrar com o Google 🟢

1. O front pede `GET /api/auth/config`; sem `GOOGLE_CLIENT_ID`, o botão não aparece e a rota responde 404.
2. `verifyGoogle(credential)` confere o JWT: 3 partes, `alg = RS256` com `kid`, assinatura pela chave pública do Google (busca de novo se o `kid` é desconhecido ou o cache venceu), `iss` do Google, `aud` igual ao client ID, `exp` no futuro, `iat` até 300 s no futuro, `email_verified` verdadeiro e `sub` presente. Devolve `{ sub, email (minúsculas), name }`.
3. Procura a conta pelo `google_sub`. Se não achar, procura **pelo email**: se existe, **liga** a conta ao Google (grava `google_sub`); se não existe, cria uma conta nova com senha aleatória e `password_set = 0`. O nome vem do Google (ou da parte do email antes do `@`), cortado em 100.
4. Abre a sessão. Aqui o "Lembrar-me" é **verdadeiro por padrão** (`remember !== false`).

## 5. Senha 🟢

- Regra única: 8 a 128 caracteres (cadastro, redefinição e troca). Não há outra exigência.
- Hash com scrypt (parâmetros padrão do Node), conferência com `timingSafeEqual`.
- Conta só do Google (`password_set = 0`): o Perfil mostra "criar senha" (`hasPassword: false`), a troca não pede a atual e a exclusão pede "EXCLUIR". "Esqueci a senha" também funciona para ela e passa `password_set` para 1.
- Link de redefinição: `APP_URL/auth/reset-password?token=…`, vale 1 hora, uma vez só; pedir outro invalida o anterior; senha fraca não gasta o link; dois pedidos ao mesmo tempo com o mesmo link: só um vale.

## 6. Limites de tentativas 🟢

Todos em memória (`createRateLimiter`): zeram quando o servidor reinicia. A chave usa `clientIp` = `req.socket.remoteAddress`.

| Limite | Máximo | Janela | Chave | Quando conta |
|---|---|---|---|---|
| Cadastro | 10 | 1 h | IP | Todo cadastro, mesmo o que deu certo |
| Login | 10 | 15 min | IP + email | Senha errada (zera ao acertar) |
| Login por IP | 100 | 15 min | IP | Senha errada (não zera ao acertar) |
| Esqueci a senha | 3 | 1 h | IP + email | Todo pedido, com conta ou sem |
| Esqueci a senha por IP | 10 | 1 h | IP | Todo pedido |
| Link de redefinição | 10 | 15 min | IP | Link inválido ou já gasto |
| Google | 30 | 15 min | IP | Token recusado |
| Senha atual (troca e exclusão) | 10 | 15 min | usuário (`senha:` / `excluir:`) | Senha atual errada |
| Suporte | 5 | 1 h | usuário | Toda mensagem válida |

Bloqueado responde 429 com `Retry-After`. No login, o bloqueio vale até para a senha certa (há teste para isso).

## 7. Perfil: números e dados pessoais 🟢

- **Treinos realizados**: total com `completed_at`.
- **Sequência sem falhar** (`trainingStats`): do treino mais recente para trás, conta os concluídos e para na primeira falta **ou** no primeiro treino de data passada sem resposta. O treino de hoje ainda não feito, e os futuros, não quebram a sequência. O "hoje" vem do aparelho (`?today=`).
- **Nascimento**: data real entre 1900-01-01 e 3 anos antes de "hoje"; vazio apaga. É só guardada: nenhum arquivo do servidor fora de `account.js` e `db.js` lê `birth_date`.
- **Exclusão**: `DELETE FROM users` com `PRAGMA foreign_keys = ON` apaga sessões, links, testes, treinos, perfil, provas e preparações (`ON DELETE CASCADE`). As mensagens de suporte ficam (`ON DELETE SET NULL`).

## 8. Email 🟢

- Só existe o mailer de console. Em produção (`NODE_ENV=production`), o servidor avisa ao subir que "Esqueci a senha" não envia mensagens; o mailer só escreve "um email NÃO foi enviado".
- Em desenvolvimento, o email inteiro, com o link e o token, aparece no terminal do servidor.
- O suporte só tenta mandar email com `SUPPORT_EMAIL`, e mesmo assim passa pelo mesmo mailer de console.

## 9. Achados do P6b para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.** Os achados de segurança descrevem o que o código permite, sem testar nada.

| ID | Achado | Confiança |
|---|---|---|
| C-01 | **O cadastro não confirma o email, e o Google liga a conta pelo email.** Qualquer pessoa pode criar uma conta com o email de outra. Se a dona do email depois entrar com o Google, ela cai nessa conta já existente (ligada automaticamente), cuja senha quem cadastrou conhece. | 🟢 CONFIRMED (código) · 🟡 INFERRED (cenário, não testado) |
| C-02 | **Em produção, nenhum email é enviado.** "Esqueci a senha" responde que mandou o link, mas não manda; o suporte só fica guardado no banco. | 🟢 CONFIRMED |
| C-03 | **Os limites por IP usam o endereço da conexão.** Pelo proxy do Vite (`vite.config.js`, dev e preview), todo pedido chega de 127.0.0.1, e o servidor só escuta em 127.0.0.1 por padrão, o que sugere um proxy também em produção. Nesse caso, todos os usuários dividem o mesmo IP: 10 cadastros por hora no total, e 100 senhas erradas de qualquer pessoa bloqueiam o login de todos por 15 min. | 🟢 CONFIRMED (proxy) · 🟡 INFERRED (efeito em produção) |
| C-04 | **Os limites ficam em memória**: zeram quando o servidor reinicia e não são compartilhados se houver mais de uma instância. | 🟢 CONFIRMED |
| C-05 | **A sessão tem validade fixa.** Sem "Lembrar-me", ela cai 24 h depois do login, mesmo com o atleta usando o app. Não existe renovação. | 🟢 CONFIRMED |
| C-06 | **"Lembrar-me" tem padrões diferentes**: no login por senha é falso se não vier; no Google é verdadeiro se não vier. O que a tela manda será visto no P6c. | 🟢 CONFIRMED · 🟡 tela no P6c |
| C-07 | **Excluir a conta não apaga as mensagens de suporte** (nome, email e texto ficam, com `user_id` nulo). A coluna antiga `phone` continua guardando o que foi digitado antes, até a conta ser excluída. | 🟢 CONFIRMED (suporte) · 🟡 INFERRED (existência de telefones antigos no banco) |
| C-08 | **A "sequência sem falhar" é uma terceira definição de falta.** Nela, o treino sem resposta quebra a sequência como uma falta. Na regra de faltas ele não conta como falta (F-04), e no Resumo conta. Treinos concluídos antes da data também entram (F-02). | 🟢 CONFIRMED · ver L-30 |
| C-09 | **Algumas rotas que mudam dados não leem corpo JSON** (logout, tutorial, `generate`, falta, concluir sem corpo, apagar teste). A proteção contra pedidos forjados de outro site fica só no `SameSite=Lax` do cookie. A mais sensível é `generate`, que apaga os treinos agendados (F-08). | 🟢 CONFIRMED (rotas) · 🟡 INFERRED (risco baixo, não testado) |
| C-10 | **A data de nascimento é só guardada.** O gerador e o nível não usam a idade. | 🟢 CONFIRMED |
| C-11 | **O email não pode ser trocado** pelo Perfil, e o email da conta não acompanha uma mudança no Google (a busca é pelo `google_sub`). | 🟢 CONFIRMED |
| C-12 | **A senha só tem regra de tamanho** (8–128), sem outra exigência nem conferência de senhas vazadas. | 🟢 CONFIRMED (registro) |
| C-13 | **O cookie só é `Secure` com `NODE_ENV=production`.** Em desenvolvimento, o link de redefinição (com o token) aparece no terminal do servidor, como o próprio código explica. | 🟢 CONFIRMED (registro) |
| C-14 | **Conta só do Google pode criar senha de dois jeitos**: pelo Perfil, sem a atual, ou por "Esqueci a senha". | 🟢 CONFIRMED (registro) |

Cobertura de testes (pelos nomes): cadastro, login, "Lembrar-me" de 30 dias, mensagens iguais, logout, limites de login e de "esqueci a senha", links (uso único, expirado, inválido, corrida), conta, suporte, exclusão, tutorial e Google (token, conta nova, ligação por email, sem client ID). Não aparecem testes para C-01, C-03, C-05 e C-09. 🟡

### Lacunas que exigem validação humana (🔴)

- L-33: o cadastro deve confirmar o email? A ligação automática com o Google pelo email deve continuar? (C-01)
- L-34: qual será o provedor de email em produção? Até lá, "Esqueci a senha" deve ficar visível? (C-02)
- L-35: como o app vai ser publicado (proxy, domínio, HTTPS)? Isso decide se os limites por IP funcionam. (C-03, C-04, C-13)
- L-36: o que deve ser apagado ao excluir a conta (mensagens de suporte, telefone antigo)? (C-07)
- L-37: a idade deve influenciar o treino? Se não, por que guardar o nascimento? (C-10)

> **P-09:** nada no P6b muda a investigação. Ela continua aberta para o P6c.

> **Aprovado por Vinicius em 2026-11-27 como etapa de análise e documentação.** A aprovação se refere ao registro das evidências encontradas, não é validação definitiva das regras atuais. **Prioritários** para a futura discussão das melhorias: **C-01, C-02, C-03, C-05, C-07, C-08, C-09 e C-10**. Os demais (C-04, C-06, C-11, C-12, C-13 e C-14) permanecem registrados; nenhum é descartado. As lacunas L-33 a L-37 continuam pendentes de validação humana. Em **C-01** e **C-03**, fica mantida a distinção: o comportamento do código é 🟢 CONFIRMED; o cenário (a apropriação da conta em C-01, o bloqueio coletivo em produção em C-03) é 🟡 INFERRED, **ainda não testado**. O **P-09** segue aberto para o P6c.

---

# P6c — Front-end

> Arqueólogo · 2026-11-27 · só leitura do código (nada foi executado, nenhuma tela foi aberta).
> Foco: a ligação entre as telas e o gerador, e a confirmação do **P-09**. Componentes já descritos no P3 (`Periodization`, `utils/periodization.js`), no P4 (`AnamnesisForm`, `utils/athlete.js`, `utils/race.js`) e no P6a (`Carousel`, `CompleteTraining`, `PendingTrainings`, `Clock`, `seriesClock`) não foram reanalisados; só os trechos que chamam o gerador foram relidos.
> Fluxogramas: `flowcharts/frontend.md`

## 1. Estrutura 🟢

| Item | Detalhe |
|---|---|
| Stack | React (com `babel-plugin-react-compiler`), `react-router-dom`, Vite, CSS Modules. Sem biblioteca de estado: `AuthContext` + eventos de janela |
| Entrada | `main.jsx` (StrictMode; registra `public/sw.js` só no build de produção) → `App.jsx` (rotas) |
| Rotas protegidas (`ProtectedRoute`) | `/page/home`, `/page/profile`, `/page/training`, `/page/performance`, `/page/glossario` |
| Rotas abertas | `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password`, `/` (= login) |
| `src/router/index.jsx` | Arquivo vazio (as rotas estão em `App.jsx`) |
| API | `services/api.js`: `fetch('/api' + caminho)` com `credentials: 'same-origin'`; `Content-Type: application/json` só quando há corpo; erro vira `ApiError(message, status, code)` |
| Atualização entre telas | Eventos `newave:trainings-changed`, `newave:athlete-changed` e `newave:account-changed` |
| "Hoje" | `todayIso()` = data local do aparelho, mandada em `?today=` na maioria das chamadas |
| PWA | `sw.js` (cache `newave-v0.6.5`): `/api/` nunca passa pelo cache; telas pela rede, com a última guardada quando não há internet; arquivos de `/assets/` ficam guardados |

## 2. Telas e o que cada uma chama 🟢

| Tela | Componentes | Rotas da API |
|---|---|---|
| Início (`/page/home`) | `Aside` (logo, **Gerar treinos**, menu), `Carousel`, `Dashboard` (tempos, histórico, resumo), `PendingTrainings` | upcoming, complete, pending, missed, tests, planned-test, summary, trainings |
| Treinos (`/page/training`) | `Periodization`, `CardsTraining` (status Realizado/Falta/Sem resposta/Hoje/Agendado), `Volume`, `Intensity`, `Times` | `GET /trainings/periodization`, `GET /athlete-profile` |
| Desempenho (`/page/performance`) | Resumo e feedback | `GET /trainings?limit=…`, summary |
| Perfil (`/page/profile`) | `Profile` (realizados, sequência, próxima prova), `AthleteSummary` (preparação, nível, modelo, **Editar respostas**), `CompetitionCalendar` (**Tornar prova alvo**), `PersonalData`, `Payments` (texto fixo: plano gratuito), `Support` | account, competitions, preparations/current (GET e PATCH), athlete-profile (PUT), generate, preparations (POST), support, account/password, DELETE account |
| Glossário | `GlossaryPage` | — |
| Conta | Login (checkbox "Lembrar-me"), Cadastro (vai para o login com "Conta criada! Agora é só entrar."), Esqueci, Nova senha (confere a repetição; link inválido mostra "Pedir um novo link"), Logout (página que sai e volta ao login) | auth/* |

Rota da API **sem uso no front**: `POST /api/trainings` (registro manual de treino agendado). Pela busca das chamadas `api(...)` em `src/`, nenhuma tela a usa. 🟢 (busca no código)

## 3. Os quatro caminhos que chegam ao gerador 🟢

| # | Onde | Chamadas, na ordem | Cria preparação? | Início do ATR |
|---|---|---|---|---|
| 1 | **Gerar treinos** → "Confirmar e gerar" (`GenerateTrainings`, `:176-196`) | `POST /preparations` → `POST /trainings/generate` | **Sempre**, inclusive em "Continuar com a prova atual" | **Recomeça hoje** |
| 2 | Perfil → Minhas provas → **Tornar prova alvo** (`CompetitionCalendar`, `:50-68`) | `POST /preparations { goal: 'competir', competitionId }` → `POST /trainings/generate` | Sim | Recomeça hoje |
| 3 | Perfil → **Editar respostas**, confirmando o aviso (`AnamnesisForm`, `:222-261`) | `PUT /athlete-profile` → `POST /trainings/generate` | Não | Mantido (`created_at` da preparação ativa) |
| 4 | Perfil → **Modelo de treino** Geral/Específico (`AthleteSummary`, `:22-37`) | `PATCH /preparations/current` (o servidor regenera se há treinos gerados futuros) | Não | Mantido |

Além desses, o servidor regenera sozinho no feedback de 3 seguidos, no nado contínuo que muda de passo e ao apagar o último tempo (P6a, F-06/F-07).

## 4. P-09: confirmação 🟢

**Pergunta (P3/P4):** "Gerar treinos" cria uma nova preparação e reinicia a periodização?

**Resposta, pelo código: sim, sempre.**

1. `confirm()` (`GenerateTrainings/index.jsx:181-186`) chama `POST /api/preparations` e, em seguida, `POST /api/trainings/generate`. Não existe caminho em "Gerar treinos" que pule a criação da preparação.
2. Em "Continuar com a prova atual", `targetPayload()` (`:106-109`) manda a mesma prova (`competitionId`) ou o mesmo objetivo. Mesmo assim, `createPreparation` (`server/athlete.js:938`) **insere uma linha nova** com `created_at = agora`. Ele não reaproveita a preparação ativa.
3. `periodizationInput` (`server/athlete.js:464`) usa como início `min(created_at da preparação ativa, hoje)`. Com a preparação recém-criada, o início é **hoje**, e `planStages` monta as etapas de hoje até a prova. A primeira etapa volta a ser Acumulação (P3, "nunca começa por T").
4. Cada geração também aumenta `countPreparations`, que o servidor usa para decidir a partir de qual geração entra o teste de 400 m na Transição (`athlete.js:473-474`).

**Consequência registrada (sem juízo metodológico):** um atleta que já está na Transição ou na Realização e toca "Gerar treinos" → "Continuar com a prova atual" volta para a Acumulação com o período encurtado até a prova. Os textos da tela não avisam isso: o aviso do botão fala em perder os treinos agendados, e o resumo diz "Vamos montar todos os treinos da sua preparação… Os treinos agendados que você ainda não fez serão substituídos". Só o calendário de provas diz que trocar a prova alvo "refaz a periodização para o tempo que falta". O código está 🟢; o efeito no plano do atleta é 🟡 INFERRED, porque não foi executado.

> O P-09 passa de "🔴 GAP: intenção e fluxo da tela" para **🟢 CONFIRMED (fluxo da tela e do servidor)**. Continua 🔴 se esse é o comportamento desejado (L-19).

## 5. Fluxo "Gerar treinos" 🟢

1. **Botão** (`TrainingButton`): se há treinos agendados, abre o aviso "vai perder esses treinos". A opção "Não avisar novamente" fica guardada **no aparelho** (`localStorage`, `newave:nao-avisar-gerar`).
2. **Carregar**: perfil, preparação atual e provas. Sem anamnese → anamnese primeiro.
3. **Prova alvo**: "Continuar com a prova atual" (só se a preparação está ativa; já vem marcada), "Escolher do calendário", "Cadastrar uma prova nova" ou "Não vou competir agora" (condicionamento, saúde ou misto, com dias de saúde ou sequência).
4. **Resumo**: prova, nível, respostas da anamnese ("Atualizar meus dados"), modelo (só com prova; Específico bloqueado com motivo), importância das outras provas (muda na hora, por `PATCH /competitions/:id`), e a pergunta do teste de 400 m.
5. **A pergunta do teste** só aparece para quem já tem tempo de 400 m, não tem prova alvo de 400 m em piscina e não está só em saúde.
6. **Confirmar**: cria a preparação e gera. A tela final lista os treinos gerados, quantos foram substituídos, e avisa que "o tempo de cada série ainda é uma estimativa".

## 6. Achados do P6c para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| U-01 | **"Gerar treinos" sempre cria uma preparação nova e reinicia o ATR hoje**, mesmo em "Continuar com a prova atual". Confirma o P-09. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito no plano, não executado) |
| U-02 | **A tela não avisa que a periodização recomeça.** O aviso e o resumo falam só em substituir os treinos agendados. Só o calendário fala em refazer a periodização. | 🟢 CONFIRMED (textos) |
| U-03 | **"Tornar prova alvo" não manda o modelo**, e o servidor usa `model ?? 'geral'`. Quem estava no Específico volta ao Geral sem a tela perguntar. O teste de 400 m herda a resposta da preparação anterior. | 🟢 CONFIRMED |
| U-04 | **Os caminhos que regeneram tratam o ATR de jeitos diferentes**: "Gerar treinos" e "Tornar prova alvo" recomeçam; "Editar respostas" e "Modelo de treino" mantêm o início. | 🟢 CONFIRMED · liga P-09, L-19 |
| U-05 | **"Confirmar e gerar" faz duas chamadas separadas.** Se a segunda falhar, a preparação nova fica gravada e os treinos antigos ficam como estavam, já com o início do período movido para hoje. | 🟢 CONFIRMED (código) · 🟡 INFERRED (efeito) |
| U-06 | **O login com o Google não manda o "Lembrar-me"**, então toda sessão do Google vale 30 dias (confirma o C-06). O "Lembrar-me" só existe no login por senha. | 🟢 CONFIRMED |
| U-07 | **Sem tratamento de sessão vencida.** `ProtectedRoute` confere a sessão só ao abrir o app. Quando ela vence no meio do uso (C-05), as telas mostram o erro "Não autenticado." e o atleta só volta ao login ao recarregar. | 🟢 CONFIRMED (código) · 🟡 INFERRED (o que o atleta vê) |
| U-08 | **"Não avisar novamente" esconde de vez, naquele aparelho, o aviso de que os treinos agendados serão perdidos** (F-08). O resumo ainda tem o texto, menor. | 🟢 CONFIRMED |
| U-09 | **Algumas chamadas não mandam `?today=`** (ex.: `GET /trainings/periodization`, concluir treino, `POST /tests`, `PUT /athlete-profile`). Nelas, o servidor usa a data UTC. Perto da meia-noite, a data pode diferir da do aparelho. Amplia o F-15. | 🟢 CONFIRMED (chamadas) · 🟡 INFERRED (efeito em cada rota, não conferido uma a uma) |
| U-10 | **`POST /api/trainings` (treino agendado à mão) não é usado por nenhuma tela.** Os treinos manuais que o F-08 apaga só podem vir direto da API ou de versões antigas. | 🟢 CONFIRMED (busca no código) |
| U-11 | **Editar respostas só regenera se houver treinos agendados e se mudar um dos 9 campos** da lista `MUDAM_O_TREINO`. Lesões e tempo de 400 m não estão na lista (o tempo é tratado no servidor, P4). Sem treinos agendados, salva sem regenerar. | 🟢 CONFIRMED |
| U-12 | **`src/router/index.jsx` está vazio**, e as rotas ficam em `App.jsx`. | 🟢 CONFIRMED (registro) |
| U-13 | **A tela "Pagamentos" é só texto** (plano gratuito); não há rota nem lógica de pagamento. | 🟢 CONFIRMED (registro) |

### Lacunas que exigem validação humana (🔴)

- L-38: "Continuar com a prova atual" deve manter a periodização em andamento em vez de recomeçar? (U-01, U-04, P-09, L-19)
- L-39: ao trocar a prova alvo pelo calendário, o modelo (Geral/Específico) e o teste de 400 m devem ser perguntados de novo? (U-03)
- L-40: o que o app deve fazer quando a sessão vence no meio do uso? (U-07, C-05)

> **Aprovado por Vinicius em 2026-11-27 como documentação.** Fica mantida a distinção: 🟢 comportamento confirmado pela leitura do código · 🟡 efeito ainda não testado na execução do aplicativo · 🔴 regra de negócio que depende da validação do usuário. **Prioritários:** U-01, U-02, U-03, U-04 e U-05. **Prioridade secundária:** U-06, U-07, U-09, U-10 e U-11. **Registrados, sem prioridade por enquanto:** U-08, U-12 e U-13. **P-09:** considerado confirmado que a geração cria uma preparação nova e reinicia o ATR; o comportamento **não** está validado como correto. As lacunas L-19, L-38, L-39 e L-40 continuam abertas; nenhuma decisão sobre essas regras foi tomada.
