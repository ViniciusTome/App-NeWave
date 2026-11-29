# Dicionário de dados — App-NeWave

> Arqueólogo · 2026-11-27 · Escala: 🟢 CONFIRMED · 🟡 INFERRED · 🔴 GAP
> Esta versão cobre as **estruturas em memória do gerador** (P1). As tabelas do banco entram com o Data Master, e os JSON da biblioteca entram no P2.

## 1. `athlete`: entrada do gerador (`athlete.js:505-528` + `prepareAthlete`)

| Campo | Tipo | Origem | Uso no gerador |
|---|---|---|---|
| `swimmingSince` | enum `menos_6m`·`6m_2a`·`2a_5a`·`mais_5a` | anamnese | Só no nível |
| `recentBreak` | enum `nao`·`menos_1m`·`1_3m`·`4_6m`·`mais_6m`·`1_6m` (legado) | anamnese | Nível (`mais_6m` desce um) e adaptação da borboleta (30 ou 60 dias) |
| `continuousDistance` | enum `ate_50`…`mais_2000` | anamnese | `SEM_PARAR` (início da faixa) → filtro de séries, quem nada pouco, condicionamento, descanso mínimo, nado contínuo |
| `strokes` | `string[]` (crawl, costas, peito, borboleta) | anamnese | Variações, mistura, estilo da velocidade e da perna, técnica |
| `bestStroke` | string \| null | anamnese | "ME" (melhor estilo), pesos da mistura |
| `trainingDays` | `int[]` (0 = domingo) | anamnese | Datas; recuperação dispensada (≤ 2); recuperação antes da R (> 3); regra de faltas (≤ 3) |
| `sessionMinutes` | 30·40·45·60·75·90·120 | anamnese | Estrutura, orçamento de tempo. O iniciante é limitado a 50 (`aulaMinutos` guarda o original) |
| `poolLength` | 25·50 | anamnese | Filtro de piscina, medley 100 m, técnica |
| `equipment` | `string[]` (pe_de_pato, palmar, prancha, pull_buoy, snorkel, paraquedas) | anamnese | Variações de material; o material obrigatório elimina séries |
| `injuries` | texto livre ≤ 500 car. | anamnese | 🟢 **Guardado, mas nunca lido pelo gerador** (só aparece em validação, persistência e `athlete.js:652`). 🔴 GAP: lesões não influenciam a montagem |
| `level` | iniciante·intermediario·avancado | `computeLevel` | Quase tudo |
| `recemIntermediario` | bool | `computeLevel` | Descanso por intensidade |
| `nivelAntesDaParada` | nível | `computeLevel` | Adaptação da borboleta (avançado) |
| `time400` | `{ hundredths, source: teste\|informado, date }` \| null | `tests` / anamnese | Tabela de tempos, pace, referência |
| `modalidade` | triatlo·maratona_aquatica·piscina_25·piscina_50 \| null | competição alvo | Só crawl (triatlo/maratona), recuperação não dispensada no triatlo |
| `modelo` | geral·especifico | preparação | Ativa o Específico |
| `objetivo` | competir·condicionamento·saude·misto \| null | preparação | Saúde |
| `mistura` | `{ modo: 'dias', dias[] }` \| `{ modo: 'alternar', condicionamento, saude }` | preparação | Dias de saúde no objetivo misto |
| `prova` | `{ distancia, estilo, metaCentesimos, modalidade }` \| null | competição alvo | Específico, contínuo, foco de estilo |
| `provas` | `[{ distancia, estilo, metaCentesimos }]` | eventos da competição alvo | Alvo do contínuo, estilos da principal |
| `estilosImportantes` | `string[]` | competições B no período | `raceStrokes` |
| `provasImportantes` | `[{ distancia, estilo, metaCentesimos }]` | competições B | Revezamento do Específico na Transição |

**Derivados em `prepareAthlete` / `generateTrainings`:**

| Campo | Tipo | Regra |
|---|---|---|
| `tabela` | `{50:{A1,A2,A3}, 100:{…}, 200:{…}, 400:{AC}}` (faixas `[de, até]` em s) \| null | `timeTable(T400)` |
| `teste400` | s \| null | `time400 / 100` |
| `aulaMinutos` | int | Duração original quando o nível limita |
| `foco` | `respiracao`·`forca` \| null | Feedback (prioridade) ou etapa (T2 = força) |
| `estilosDaProva` | `string[]` | `raceStrokes` |

**Do dia (`doDia`, `generator.js:1896-1910`):** `fase`, `etapa`, `descansoExtra` (s), `descansoMaior` (`[0,3, 0,4]` \| null), `intervaloExtra` (sempre 0, ver G-04), `tiposDaEtapa`, `velocidade25`, `soLeve`, `serieDeTeste` (`{ distancia, alvo, fracionado? }`).

## 2. Série descrita (`describe`, `series/index.js:110`)

| Campo | Tipo | Obrigatório | Padrão | Significado |
|---|---|---|---|---|
| `id` | kebab-case | ✔ | — | Identificador único no arquivo |
| `texto` | string | ✔ | — | Como aparece no treino ("(3x) 4 x 100") |
| `blocos` | `Bloco[]` | ✔ (exceto `porSensacao`) | — | Ver a tabela abaixo |
| `vezes` | 1–10 | — | 1 | Repete o **grupo** de blocos (só com ≥ 2 blocos) |
| `usos` | `['treino'\|'teste']` | — | `['treino']` | `teste` = aquecimento do dia do teste |
| `outrosNados` | subconjunto de medley, estilo, melhorEstiloEMedley, idaCrawlVolta… | — | `[]` | Nados alternativos permitidos |
| `peso` | 0 < x ≤ 10 | — | 1 | Peso no sorteio |
| `familia` | string | — | — | Séries parecidas contam como a mesma para não repetir |
| `paraQuemNadaAte` | 25–2000 | — | — | Série só para quem nada até X sem parar |
| `aulaAcimaDeMinutos` | 1–240 | — | — | Só em aulas mais longas que isso |
| `materialPorSerie` | `string[][]` | — | — | Material fixo de cada série do (Nx) |
| `porSensacao` + `duracaoMinutos` | true + 1–60 | — | — | Série por tempo, sem blocos |
| `observacao` | ≤ 200 car. | — | — | Nota no card |
| *calculados*: `volume` (m), `maiorDistancia` (m), `exige { estilos[], outroEstilo, material[] }`, `piscinas` ([25, 50]) | | | | |
| *adaptação*: `exigePe` (75) | | | | Série adaptada que só serve com pé de pato |

**Bloco:** `repeticoes` (1–50) ✔ · `distancia` (múltiplo de 25, de 25 a 3000, ou 5–20 em tiros) ✔ · `nado` (livre, crawl, costas, peito, borboleta, estilo, medley, ou um par ida/volta) ✔ · `vezes` (1–10) · `intensidade` (solto, A1, A2, A3, AA, forte; **em aberto = sorteada** na principal) · `trechos` (`[{metros, intensidade}]`, ≥ 2, somando a distância) · `descanso` (0–600 s) · `material`.

### 2.1 Enums e constantes da biblioteca (`series/index.js`, P2) 🟢

| Constante | Valores | Uso |
|---|---|---|
| `PARTS` | aquecimento, velocidade, solto, principal, perna, soltura | nome do arquivo = parte |
| `NADOS` | livre, crawl, costas, peito, borboleta, estilo, medley (+ par `[ida, volta]`) | `bloco.nado` |
| `INTENSIDADES` | solto, A1, A2, A3, AA, forte (`forte` = AA) | `bloco.intensidade` e `trechos[].intensidade` |
| `USOS` | treino, teste | `serie.usos` |
| `MATERIAIS` | pe_de_pato, palmar, prancha, pull_buoy, snorkel, paraquedas | `bloco.material`, `materialPorSerie` |
| `PISCINAS` | 25, 50 | `piscinas` calculado |
| `OUTROS_NADOS` | medley, estilo, melhorEstiloEMedley, idaCrawlVoltaBorboletaECostas, idaCrawlVoltaMelhorEstilo | `serie.outrosNados` (de → para as variações: `code-analysis.md` P2 §7.1) |
| `PROVAS` | `estiloAte: 200` · `medley: {25: [100, 200, 400], 50: [200, 400]}` · `medleySemCrawl: [150]` | limites por repetição |
| `SEM_PARAR` (`generator.js:41`) | ate_50 → 50 · 50_100 → 50 · 100_200 → 100 · 200_400 → 200 · 400_1000 → 400 · 1000_2000 → 1000 · mais_2000 → 2000 | quanto o atleta aguenta (início da faixa da anamnese) |

**Trecho:** `{ metros (múltiplo de 5, 5–3000), intensidade (INTENSIDADES) }`, com ≥ 2 trechos somando a `distancia` do bloco.

**Parâmetros do `regras.json` lidos pela biblioteca:** `quemNadaPouco { paraQuemNadaAte: 100, maiorRepeticao: 200, comPeDePato: 75, soRitmoLeve: true }` · `materialObrigatorio [{ distanciaAcimaDe: 400, emPiramidesAPartirDe: 400, material: [pe_de_pato, palmar] }]` · `material.{perna, principal, velocidade}` (opções, `pesoComMaterial`, `porSerie`, `piramides`) · `materialEntreAsSeries { partes: [principal, velocidade], comecarNadando: {85, 85, 30} }` · `seriesAjustaveis` · `naoRepetirNoTreinoSeguinte` · `misturaDeNados` · `borboleta` · `limitesPorNivel` · `perna.estilos` · `estiloDaProva` · `segundaPrincipal`.

## 3. Variação (`seriesVariations` / `drawMixedStrokes`)

| Campo | Valores |
|---|---|
| `nado` | livre · medley · medley_por_serie · medley_individual · medley_sem_crawl · borboleta · costas · peito · estilos_por_serie · ida_crawl_volta_borboleta_e_costas · ida_crawl_volta_melhor_estilo · melhor_estilo_e_medley · **misto** |
| `nados` / `porSerie` | Estilo de cada série / de cada repetição em cada série (misto) |
| `padrao` | sem_material · serie_inteira · por_serie · fixo · obrigatorio · obrigatorio_por_bloco · piramide_alternada |
| `material` | União dos materiais usados |
| `series` / `porBloco` | Material por série / por bloco |
| `piscinas` | Restrição de piscina da variação (medley 100 m só na de 25 m) |
| `peso` | Peso no sorteio (material, borboleta) |
| `nadoAbrev` | "CR", "CO", "CR \| BO", "MD"… (velocidade e perna) |
| `melhorEstilo`, `trocaACada` | Mistura (ME e borboleta dividida "T/100") |
| `texto` | Texto da variação por extenso |

## 4. Intensidades da principal (`escolha.intensidades`)

`{ tipo: intensidades|AC|finalForte|NEG|POS|saiChe|especifico|saude, unidade: serie|bloco|repeticao|serie_toda, valores: string[] }`. Os valores podem ser "A1"…"A3", "20 AC", "175 NAD x 25 fo", "NEG", "POS", "sai/che".

## 5. Parte do treino (item de `partes[]`, gravado em `trainings.parts`)

| Campo | Tipo | Observação |
|---|---|---|
| `parte` | aquecimento·velocidade·solto·principal·perna·soltura·hidratacao·continuo·teste·recuperacao·complemento | |
| `titulo` | string | "Série principal", "2ª série principal", "Série principal da prova · 100 m costas"… |
| `serieId`, `serieTexto`, `serieFamilia` | | Usados para não repetir no treino seguinte |
| `texto` | string (multilinha) | O card, abreviado (NAD, c/PÉ, a/c 1'50", D20" de descanso) |
| `aviso` | string | Iniciante com material |
| `intensidades` | §4 | Só nas partes com intensidade sorteada |
| `intervalo` | string | "2' de intervalo entre as séries" |
| `nado`, `material` | | |
| `observacao` | string | Da série ou do módulo |
| `metros` | int | `volume` da série + técnica |
| `minutos` | int | Estimativa arredondada (ver G-02) |
| `estilos` | `{ crawl: m, costas: m, … }` | `strokeMeters` (resumo do Desempenho) |
| `extenso` | bool | 1ª preparação |
| `especifico` / `saude` / `fracionado` / `foraDoLimite` | | Marcas dos módulos |

## 6. Treino gerado e plano interno (`trainings.plan`, escondido do atleta)

| Campo do `plano` | Tipo | Uso posterior |
|---|---|---|
| `numero` | int | Numeração "Treino N" |
| `fase`, `etapa`, `nomeDaEtapa`, `semanaDaFase` | | Tela de periodização |
| `intensidade` | A1·A2·A3 | Recuperação do treino seguinte, `lightenTraining` |
| `esforcoEsperado` | 4·6·8·9 | **Comparado com a nota do atleta** (feedback) |
| `metrosPrincipal`, `minutosPrincipal`, `tipoPrincipal[]` | | Resumo |
| `diaDeTeste`, `tipoDeTeste` (semTempo·periodizacao), `testeConfirmado` | | Fluxo do teste |
| `recuperacao` | bool | Treino em que o A3 foi bloqueado pela recuperação |
| `material` | `string[]` | Materiais da principal |
| `fatorPrincipal` | 0,36–1,1 (🟡 piso real depende de G-01) | **Base do próximo ajuste de feedback** |
| `fatorSaude`, `saude`, `tipoSaude` | | Progressão da saúde |
| `carga` | −1·0·1 | |
| `foco` | respiracao·forca \| null | |
| `condicionamento` | bool | |
| `provaDoEspecifico` | `{ distancia, estilo }` | |
| `minutosDeTroca` | int | |
| `montagem[]` | `partMontage` por parte | `refreshTimes`, `lightenTraining` |
| `tecnica[]` | `{ parte, id, estilo, sequencia?, passo? }` | `estadoDaTecnica` |
| `serieDeTeste` | `{ distancia, alvo, fracionado? }` | Progressão do nado contínuo |
| `maisLeve` | bool | Treino já aliviado por faltas |

## 7. Específico: prova e série (`especifico/`, P2b) 🟢

### 7.1 `athlete.prova` / `provas[]` / `provasImportantes[]` (`athlete.js:512-527`)

| Campo | Tipo | Regra |
|---|---|---|
| `distancia` | int (m) | Piscina: crawl 50–1500; CO/PE/BO 50–200; MD 100 (só piscina 25)/200/400. Águas abertas: 250–25 000, múltiplo de 50 |
| `estilo` | crawl·costas·peito·borboleta·medley | Águas abertas: sempre crawl |
| `metaCentesimos` | int \| null | Ritmo por 100 m entre 40" e 6'. **Obrigatória** para o Específico (sem meta: Geral no estilo) |
| `modalidade` | piscina_25·piscina_50·águas… | Herdada da principal se ausente (E-08) |

Até 6 provas por competição (`MAXIMO_DE_PROVAS`), sem repetir distância + estilo.

### 7.2 Série do Específico (`series.json` + fracionadas geradas)

| Campo | Tipo | Obrig. | Observação |
|---|---|---|---|
| `id` | string | sim | Único. Fracionadas: `frac-<D>-<vezes>x-<RxD+…>` |
| `grupos` | string[] | sim | ⊂ {50, 100, 200, 400, fundo, aguas, maratona} |
| `fases` | string[] | sim | ⊂ {transicao, realizacao} |
| `vezes`, `intervalo` | int, s | não | (Nx) com intervalo entre as séries |
| `material` | string | não | Hoje só `paraquedas` |
| `nota` | string | não | Vai para a observação |
| `fracionada` | bool | — | Marca das séries geradas |
| `blocos[]` | — | sim | `rep ≥ 1`, `dist ≥ 10`, `ritmo ∈ {RP, max, A1, A2, A3}`, `descanso ≥ 0`, `nota?`, `quebrado?: int[]` + `pausa` (s) |

### 7.3 `especifico/regras.json`

| Chave | Valor atual |
|---|---|
| `fases` | transicao, realizacao |
| `outrasProvas` | `parte` 0,4 · `fases` [transicao] |
| `limiteDaProva` | `ate100` 15 · `outras` 10 (× distância, treino inteiro) |
| `ritmos` | max 0,95 (× RP) · A1 1,2 · A2 1,1 · A3 1,03 (× pace do 400) |
| `aquecimentoCurto` · `velocidadeCurta` · `soltoCurto` | 200 m · 6 × 25 forte (150 m) · 100 m |
| `complemento` | a partir de 8 min livres · saídas 6 × 15 m D60" · viradas 4 × 20 m D45" |
| `ritmoDeProva.volumeMaximo` | 50:200 · 100:400 · 200:600 · 400:800 · 1500:1500 · maior:3000 m |
| `ritmoDeProva.descanso` | fator 50:3 · 100:1,5 · 200:0,8 · 400:0,5 · 1500:0,25 · maior:0,15 · mín 15 s · máx 180 s · `aumentoNoRP` 1,5 |
| `ritmoDeProva.intervaloMinimo` · `aumentoDoIntervalo` | 120 s · 1,5 |
| `intensidadeNaTransicao` | A3 0,5 · A2 0,4 · A1 0,1 |
| `fracionadas` | até 400 m · vezes [1, 2, 3] · intervalo 120 s |
| `borboletaAte` | 100 m |
| `esforco` | **não lido** (E-10) |

### 7.4 Estado em memória (por chamada de `generateTrainings`, não persistido — E-02)

`estadoEspecifico = { contagem: { A3, A2, A1 }, anterior }` · `contaDasProvas = { principal, outras[] }`.

## 8. Saúde: série (`saude/`, P2b) 🟢

| Campo | Tipo | Obrig. | Observação |
|---|---|---|---|
| `id` | string | sim | Prefixo `si-`/`sm-`/`sa-` por nível (convenção) |
| `niveis` | string[] | sim | ⊂ {iniciante, intermediario, avancado} |
| `tipo` | enum | sim | extensivo·intensivo·fartlek·tempo·misto·perna·material |
| `vezes`, `intervalo` | int, s | não | Padrão do intervalo no texto: 60 s |
| `blocos[]` | — | sim | `rep ≥ 1`; `dist` (m) **ou** `tempo` (s); `ritmo ∈ {A1, A2, A3, A1/A2, A1/A3, progressivo}`; `descanso ≥ 0`; `nota?`; `material? ∈ {pe_de_pato, palmar, pull_buoy}` (exigido); `nado? ∈ {perna, braco}` |

`saude/regras.json`: `chanceDeVelocidade` 0,05 · `segundaSerieAPartirDe` 300 s · `volume` {inicial 0,85, +0,01/treino, máx 1} · `ritmo` {A1 1,25, A2 1,15, A3 1,05, progressivo 1,15, perna 1,6, braço 1,2} · `nadoContinuo` {alvo 600/1500/2000 m, fracionado só para o iniciante em 50 m com D20"} · `explicacao` por tipo.

Campos gravados no plano: `fatorSaude`, `saude: true`, `tipoSaude` (§6). Campo da parte: `saude: <tipo>`.

`athlete.mistura` (objetivo misto): `{ modo: 'dias', dias: int[] (0 = domingo) }` ou `{ modo: 'alternar', condicionamento: n, saude: m }` (padrão 1/1).

## 9. Técnica: item (`tecnica/educativos.json` + `treinador.json`, P2b) 🟢

| Campo | Tipo | Obrig. | Observação |
|---|---|---|---|
| `id` | string | sim | Único entre os dois arquivos |
| `estilos` | string[] | sim | ⊂ {crawl, costas, peito, borboleta, medley}; medley exige os 4 estilos |
| `conteudo` | string | não | palmateio·bracada(s)·pernada·rolamento·respiracao·coordenacao·ondulacao·saida·filipina·virada*·fundamento |
| `texto` | string | sim | |
| `niveis` | string[] | não | 1 nível = só ele; ≥ 2 ou ausente = **todos** (T-01) |
| `soPara` | string[] | não | Restrição estrita (só no treinador.json) |
| `material` | string[] | não | Obrigatório (`pe_de_pato`, `palmar`) |
| `seTiver` | string[] | não | Opcional, vai no texto "(se tiver …)" |
| `sequencia`, `passo`, `nomeDaSequencia` | string, int, string | não | Passos 1..N validados |
| `fundamento` | saida·virada | não | Com `conteudo = fundamento` |
| `formato` | `{ repeticoes?, distancia?, descanso? }` | não | Só no treinador.json |
| `observacao` | string | não | |

`tecnica/regras.json`: partes {aquecimento ≥ 30 min, soltoDepoisDaVelocidade ≥ 45 min} · repetições 4/6/8 · distância 25 · descanso 20 · `focoDoDia` {a cada 2, peso séries 1, passos 2} · `pesoDoCrawl` 2 · `chanceNoSolto` 0,5 · `conteudosFora` [viradas] · `porNivelEFase` (code-analysis P2b §6.2).

## 10. Técnica: estado e registro 🟢

- Registro por treino (`plan.tecnica[]`): `{ parte: aquecimento|solto, id, estilo, sequencia?, passo? }`.
- `estadoDaTecnica(historico)` → `{ passos: { [sequencia]: últimoPasso }, soltos: nº de técnicas no solto }`. É **mutado** por `montarTecnica` durante a geração (E-06, S-01).
- Retorno de `montarTecnica`: `{ texto (título + linha), metros, segundos, registro }`.

## 11. Periodização (P3) 🟢

### 11.1 Entrada `periodizacao` de `generateTrainings` (`athlete.js:494-504`)

| Campo | Tipo | Origem |
|---|---|---|
| `inicio` | ISO date | `min(preparação.created_at, hoje)`; sem preparação ativa: hoje |
| `fim` | ISO date | Data da competição alvo; sem prova: `inicio + 55 dias` |
| `semProva` | bool | `!(goal = competir e competição)` |
| `testeNaTransicao` | bool | Tem tempo de 400 m, não é prova de 400 m em piscina e (`with_test` ou geração ≥ 1 com teste / ≥ 2 com tempo informado) |
| `numeroInicial` | int | Treinos desde `inicio` + 1 |
| `primeira` | bool | 1ª preparação do atleta |
| `provas` | ISO date[] | Competições A/B entre hoje e o fim, menos a alvo |

### 11.2 Saídas

- `planStages` → `[{ etapa: acumulacao1|acumulacao2|transicao1|transicao2|recuperacao|realizacao, dias: int }]`, em ordem cronológica.
- `periodPhases` → `(date) => { etapa, nome, fase: acumulacao|transicao|recuperacao|realizacao, semanaDaFase: int ≥ 1 }`.

### 11.3 `regras.json → periodizacao`

| Chave | Valor atual |
|---|---|
| `semanasSemProva` · `maximoDeDias` | 8 · 366 |
| `ciclo` | iniciante/intermediário [A, A, T] · avançado [A, T] |
| `modeloSemProva` | [acumulacao1, transicao1, realizacao] |
| `recuperacaoDepoisDaTransicao` · `recuperacaoAntesDaRealizacaoAcimaDe` | 7 dias · 3 treinos/semana |
| `diasIdeais` | A 21 · T 21 · R 7 |
| `provaIntermediaria` | prioridades A, B · 7 dias antes · redução máxima 0,125 |
| `etapas.<etapa>` | `nome`, `fase`, `dias: [mín, máx]`, `objetivo`, `tipos`, `semA3?`, `descansoExtra?`, `descansoMaior?: [mín, máx]`, `soRitmoLeve?`, `foco?`, `velocidadeAvancado25?`, `volume: número | [início, fim]` |

### 11.4 Resposta de `GET /api/periodization` (`swimming.js:315-334`)

Por treino: campos públicos + `periodizacao: { fase, etapa, nomeDaEtapa, intensidade, diaDeTeste } | null`, `metros`, `minutos` (com `minutosDeTroca`). Todos os treinos do usuário, `LIMIT 500` (P-07).

## 12. Perfil, competição e preparação na API (P4) 🟢

### 12.1 `GET /api/athlete-profile` → `profileResponse`

`{ profile: Perfil | null, time400: { hundredths, source: teste|informado, date: ISO | null } | null, level: { level, returning, recemIntermediario, nivelAntesDaParada } | null, tempos: timeTable | null }`.

Perfil (`publicProfile`): `swimmingSince`, `recentBreak`, `continuousDistance`, `strokes[]`, `trainingDays[]`, `sessionMinutes`, `poolLength`, `equipment[]`, `injuries`, `reported400Hundredths`, `bestStroke`, `updatedAt` (valores no §1 e no `code-analysis.md` P4 §2).

### 12.2 `PUT /api/athlete-profile` (validação)

| Campo | Regra | Mensagem |
|---|---|---|
| `swimmingSince`, `recentBreak`, `continuousDistance`, `sessionMinutes`, `poolLength` | Um dos `OPTIONS` | "Diga…" / "Escolha…" |
| `strokes`, `trainingDays` | Lista sem repetidos, ≥ 1, na ordem das opções | "Escolha pelo menos um…" |
| `equipment` | Lista válida (pode ser vazia); `pe_de_pato_peito` é descartado | "Material inválido." |
| `injuries` | ≤ 500 caracteres (trim) | |
| `reported400Hundredths` | Inteiro entre 18 000 e 180 000 (3' a 30') ou nulo | |
| `bestStroke` | Obrigatório e entre os estilos marcados (BO/CO/PE) se nada algum deles; senão, nulo | |

### 12.3 Competição (`validateCompetition` / `publicCompetition`)

`{ id, name (2–100), date (−2 dias … +732 dias), modality: triatlo|maratona_aquatica|piscina_25|piscina_50, event (texto montado: "100 m livre, 200 m livre"), distance, stroke, goalHundredths (da 1ª prova), events: [{ distance, stroke, goalHundredths }] (1–6), priority: A|B|C }`. A **A** só pela preparação. Ao definir uma alvo, as outras A viram B.

### 12.4 Preparação (`preparationResponse`)

`{ id, goal: competir|condicionamento|saude|misto, competition | null, model: geral|especifico (geral se não pode mais), mix: { modo: dias, dias[] } | { modo: alternar, condicionamento 1–3, saude 1–3 } | null, withTest: bool | null, especifico: { ok, motivo }, createdAt, active }`. `active` = sem prova, ou prova com data ≥ hoje.

## 13. Regras de montagem: mapa do `regras.json` (P5) 🟢

As 34 seções de topo, quem lê cada uma e se `validateRules` confere (✔ sim · ◐ em parte · ✘ não). Os valores estão no próprio JSON e nas seções do `code-analysis.md` indicadas.

| Seção | Lida por | Valid. | Ref. |
|---|---|---|---|
| `niveis` | `partsForLevel`, `prepareAthlete`, corte da técnica | ✔ | P1 §5.1 |
| `perna` | `withLegStroke` | ✘ | P2 §7 |
| `misturaDeNados` | `drawMixedStrokes`, `pickAmong` | ✔ | P1 §6.3 |
| `borboleta` | `emAdaptacaoDaBorboleta`, `butterflyRule`, `rotateSetMaterials` | ✘ | P1 §6.3, P4 |
| `estiloDaProva` | `styleFocusSchedule`, velocidade, perna, pontuação | ✘ | P2 |
| `segundaPrincipal` | `allowedAsSecondMain` | ✔ | P1 §5.3 |
| `pausas` | `partsForLevel`/`pauseOf` | ✔ | P5 §3 |
| `limitesPorNivel` | `strokeOptions` | ✔ | P2 §7.1 |
| `materialObrigatorio` | `materialOptions` | ✔ | P2 §7.2 |
| `material` | `materialOptions`, `rotateSetMaterials` | ✔ | P2 §7 |
| `intensidades` | `effortFor`, `blockRest`, `materialOptions` (A3), `drawIntensities`, A3 seguido | ✔ (`recuperacaoHoras` não usado) | P1 §8.4, §8.8 |
| `recuperacaoDispensada` | `recoveryWaived` | ✔ | G-06 |
| `intensidadesNaPrincipal` | `drawIntensities` | ✔ | P1 §8.8, P5 §7 |
| `testeNaPeriodizacao` | `periodizationInput` (só `aPartirDaGeracao`) | ✘ | G-11 |
| `semTempos` | `rhythmLabel` | ✘ | P5 §7 |
| `quemNadaPouco` | `adaptToDistance`, `soRitmoLeve` | ✘ | P2 §8.1 |
| `periodizacao` | `planStages`, `periodPhases`, `generateTrainings`, `periodizationInput` | ✘ | P3 |
| `faltas` | `app.js:381`, `applyAbsenceRule` | ✘ | P1 §10 |
| `condicionamento` | `inConditioning`, fator da principal | ✘ | P1 §8.1 |
| `feedback` | `feedbackAdjustment`, `athlete.js:619` | ✘ | P1 §8.1 |
| `serieDeTeste` | `testSeriesDistance`, contínuo no `buildTraining` | ✘ | P1 §8.3 |
| `tempoMorto` | `tempoMorto`, `minutosDeTroca` | ✘ | P5 §3 |
| `avisoComMaterial` | `avisoComEquipamento` (só iniciante) | ✘ | P5 §6 |
| `descansoMinimo` | `blockRest` | ✘ | P5 §6.2 |
| `diaDoTeste` | `buildTestTraining`, dia do teste sem tempos | ✔ | P1 §4 |
| `materialEntreAsSeries` | `rotateSetMaterials` | ✘ | P2 §7.3 |
| `seriesAjustaveis` | `setOptions` | ✔ | P1 §6.2 |
| `naoRepetirNoTreinoSeguinte` | `pickForPart`/`pickAmong` | ✔ | P1 §6.1 |
| `saidas` | `saidaFor`, `saidaVelocidade`, `ajustarAoA1`, `acNoMesmoNivel`, `strokeFactor`, `sorteiaSaidaPorIntensidade` | ◐ | P1 §8.6 |
| `tabelaDeTempos` | `timeTable` | ✔ | P1 §8.2 |
| `descansoPorIntensidadePara` | `usesIntensityRest` (nível falso `intermediarioInicio` = recém-intermediário) | ✘ | P5 §6.1 |
| `descansos` | `restFor` | ✔ | P1 §8.5 |
| `descansosCrawl` | `restFor` (avançado, só crawl) | ✘ | P1 §8.5 |
| `intervalos` | `intervalBetweenSets`, `intervalRangeFor` (só `principal` e `velocidade`) | ✔ | P5 §6.3 |

### 13.1 Constantes de montagem fora do JSON

`TEMPO_DAS_PARTES`, `ESFORCO_SOLTO`, `RITMO_PERNA`, `RITMO_PE_DE_PATO`, `DEFAULT_400`, `SEM_PARAR`, as tolerâncias 1,10 e 1,15 e os pesos da pontuação: valores em `code-analysis.md` P5 §2.3.

## 14. Treinos e testes na API (P6a) 🟢

### 14.1 Treino público (`publicTraining`, `swimming.js:54`)

| Campo | Coluna | Observação |
|---|---|---|
| `id`, `date`, `title` | idem | |
| `warmUp`, `speed`, `mainSeries`, `release`, `notes` | `warm_up`, `speed`, `main_series`, `release`, `notes` | Campos legados (texto); nos gerados, preenchidos por `legacyFields` |
| `completed` | `completed_at IS NOT NULL` | |
| `partes` | `parts` (JSON) | Só nos gerados; ver §5 |
| `difficulty` | `difficulty` | 1–10 ou null |
| `difficultyReason` | `difficulty_reason` | `respiracao` · `forca` · null (obrigatório com nota ≥ 8) |
| `missed` | `missed_at IS NOT NULL` | Falta |
| — | `nonstop_ok` | 1/0/null: nadou o contínuo sem parar (não vai para a API pública; entra no histórico do feedback) |
| — | `plan` | Plano interno (§6); só no banco. A rota de periodização expõe `fase`, `etapa`, `nomeDaEtapa`, `intensidade` e `diaDeTeste` |

### 14.2 Teste público (`publicTest`)

`{ id, distance: 25|50|100|200|400|800|1500, timeHundredths (1 … 720 000), date (≤ amanhã), origin: 'teste' | 'anamnese' }`. O `POST` não grava `origin` (fica nulo e conta como "teste").

### 14.3 Plano interno: campos usados pelo P6a

| Campo | Uso |
|---|---|
| `fatorPrincipal` | Base do próximo ajuste (`nextFactor`) |
| `esforcoEsperado` | Comparação com a nota |
| `serieDeTeste.distancia` | Passo do nado contínuo |
| `diaDeTeste`, `tipoDeTeste` (`semTempo`), `testeConfirmado` | Teste planejado e remarcação |
| `maisLeve` | Já aliviado por faltas |
| `montagem[]` | Reescrever os textos (`refreshTimes`, `lightenTraining`) |
| `numero` | Numeração "Treino N" na troca do teste |
| `minutosDeTroca` | Soma do tempo na periodização |

### 14.4 Resumo do Desempenho (`GET /api/trainings/summary`)

`{ notas: { recentes, treinosRecentes, anteriores, treinosAnteriores }, motivos: { treinos, respiracao, forca }, semana: { inicio, fim, planejado, nadado, treinos, feitos }, frequencia: { dias: 30, treinos, feitos, faltas }, estilos: { nadado: { metros, porEstilo }, planejado: { metros, porEstilo }, daAnamnese: [] } }`.

## 15. Conta e autenticação (P6b) 🟢

> Esquema em `server/db.js`. O Data Master vai detalhar migrações e índices.

### 15.1 `users`

| Coluna | Tipo | Obrigatória | Observação |
|---|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | sim | |
| `name` | TEXT | sim | 2–100 caracteres (com trim); no Google, o nome do Google ou a parte do email antes do `@`, até 100 |
| `email` | TEXT UNIQUE | sim | trim + minúsculas, ≤ 254, regex simples; não pode ser trocado |
| `password_hash` | TEXT | sim | `scrypt$<salt hex>$<hash hex>`; na conta só do Google, hash de um token aleatório |
| `created_at` | TEXT (ISO) | sim | |
| `phone` | TEXT | não | Sem uso (o telefone saiu); a coluna continua |
| `birth_date` | TEXT (AAAA-MM-DD) | não | Entre 1900-01-01 e 3 anos antes de "hoje"; só guardada |
| `google_sub` | TEXT | não | Índice único parcial (`WHERE google_sub IS NOT NULL`) |
| `tutorial_seen_at` | TEXT (ISO) | não | null = tutorial ainda não visto |
| `password_set` | INTEGER | sim (padrão 1) | 0 = conta criada pelo Google, sem senha escolhida |

### 15.2 `sessions` e `password_resets`

| Tabela | Colunas | Observação |
|---|---|---|
| `sessions` | `token_hash` TEXT PK (SHA-256 do token), `user_id` → users ON DELETE CASCADE, `expires_at` INTEGER (ms) | Índice por `user_id`. Validade de 1 ou 30 dias, fixa |
| `password_resets` | `token_hash` TEXT PK, `user_id` → users ON DELETE CASCADE, `expires_at` INTEGER (ms) | 1 hora; no máximo um link válido por usuário |

### 15.3 `support_messages`

`id` PK · `user_id` → users **ON DELETE SET NULL** · `name`, `email`, `message` (5–2000), `created_at` (todos obrigatórios). O nome e o email são copiados no envio e ficam depois da exclusão da conta (C-07).

### 15.4 Objetos da API

| Objeto | Campos |
|---|---|
| Usuário (`publicUser`, `app.js:36`) | `{ id, name, email, createdAt, tutorialSeen }` |
| Conta (`publicAccount`, `account.js:46`) | `{ id, name, email, birthDate, createdAt, hasPassword (password_set ≠ 0), google (tem google_sub) }` |
| Números do Perfil (`trainingStats`) | `{ realizados, sequencia }` |
| Erro | `{ error: texto, code? }`. Código fixo só em `invalid_reset_link`; 429 com `Retry-After` |
| Configuração do login | `{ googleClientId \| null }` |
| Token do Google conferido | `{ sub, email (minúsculas), name }` |

### 15.5 Constantes e variáveis de ambiente

| Nome | Valor | Onde |
|---|---|---|
| `SESSION_COOKIE` | `newave_session` | `app.js:27` |
| Sessão curta / longa | 1 dia / 30 dias | `app.js:29-30` |
| `RESET_TTL_MS` | 1 hora | `app.js:31` |
| `MAX_BODY_BYTES` | 10 000 | `http.js:3` |
| scrypt | salt 16 bytes, chave 64 bytes | `security.js:5-11` |
| Token | 32 bytes base64url | `security.js:32` |
| `PORT` / `HOST` | 3001 / 127.0.0.1 | `index.js:31-32` |
| `DATABASE_PATH` | `server/data/newave.db` | `index.js:33-34` |
| `NODE_ENV=production` | cookie `Secure`; o mailer não mostra o conteúdo | `index.js:36-48` |
| `APP_URL` | `http://localhost:5173` | link do email |
| `SUPPORT_EMAIL` | null | destino do suporte |
| `GOOGLE_CLIENT_ID` | null | sem ele, não há login com o Google |

## 16. Front-end (P6c) 🟢

> O front não tem modelo de dados próprio: ele usa os objetos da API (§12, §14 e §15). Aqui ficam só o estado guardado no aparelho e os contratos entre telas.

| Item | Tipo | Valor / campos | Onde |
|---|---|---|---|
| `newave:nao-avisar-gerar` | `localStorage` | `'1'` = não mostrar o aviso de perda dos treinos agendados | `TrainingButton` |
| `newave:trainings-changed` | evento de janela | recarrega carrossel, histórico e periodização | `services/api.js:39` |
| `newave:athlete-changed` | evento de janela | recarrega perfil, calendário e preparação | `services/api.js:43` |
| `newave:account-changed` | evento de janela | recarrega os dados da conta | `services/api.js:47` |
| `ApiError` | classe | `{ message, status (0 = sem conexão), code }` | `services/api.js:1` |
| AuthContext | objeto | `{ user, isLoading, isAuthenticated, register, login, loginGoogle, logout, forgotPassword, resetPassword, updateUser }` | `contexts/AuthProvider.jsx` |
| Cache do PWA | Cache Storage | `newave-v0.6.5`: `/`, manifesto, ícone e `/assets/*`; `/api/*` fora do cache | `public/sw.js` |
| Corpo de "Confirmar e gerar" | JSON | `{ goal, competitionId? \| competition?, model?, mix?, withTest? }` | `GenerateTrainings:105-114` |
| Corpo de "Tornar prova alvo" | JSON | `{ goal: 'competir', competitionId }` (sem `model` e sem `withTest`) | `CompetitionCalendar:59` |
| Campos que pedem aviso ao editar a anamnese | lista | `sessionMinutes`, `trainingDays`, `strokes`, `bestStroke`, `continuousDistance`, `equipment`, `poolLength`, `recentBreak`, `swimmingSince` | `AnamnesisForm:30-40` |
