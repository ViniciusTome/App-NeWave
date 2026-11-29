# Fluxograma — `generateTrainings` (`server/generator.js:1777-2043`)

> 🟢 CONFIRMED pelo código. Os números entre colchetes são linhas do arquivo.

## 1. Preparação (uma vez por geração)

```mermaid
flowchart TD
    S(["generateTrainings(entrada)"]) --> P1["tempo400 = time400 ?? DEFAULT_400[nível]<br/>pace = tempo400/4/100 [1783-1784]"]
    P1 --> P2["semReferencia = sem time400 [1788]"]
    P2 --> P3["prepareAthlete: tabela, limite de minutos [1790]"]
    P3 --> P4["ajuste = feedbackAdjustment(histórico, fatorDoProximo) [1792]<br/>athlete.foco = ajuste.foco"]
    P4 --> P5["condicionamento = sem parar < 400 m [1794]"]
    P5 --> P6["estilosDaProva = raceStrokes [1797]<br/>recentes = janela de 4 treinos [1798]<br/>estadoTecnica [1800]"]
    P6 --> P7{"periodização com prova<br/>e Geral e iniciante?"}
    P7 -- sim --> P8["serieDeTeste = testSeriesDistance [1806]"]
    P7 -- não --> P9["serieDeTeste = null"]
    P8 --> P10
    P9 --> P10["Saúde: continuoDaSaude, fatorDeSaude [1811-1824]"]
    P10 --> P11["testeAPartirDe = início + 30 dias [1826]"]
    P11 --> P12["faseDe = periodPhases(início, fim, nível, treinos/semana, semProva) [1829]"]
    P12 --> P13["datas = trainingDates(hoje, dias da semana, até o fim ≤ 366) [1845]"]
    P13 --> P14["focoDe = styleFocusSchedule 40/40/20 [1847]<br/>escolherProva (Específico, 40% outras) [1853]"]
    P14 --> L(["Laço por data"])
```

## 2. Laço por data

```mermaid
flowchart TD
    L(["data i"]) --> E1["daData = faseDe(data)"]
    E1 --> E2{"dia de saúde?"}
    E2 -- sim --> E3["etapa = acumulacao2"]
    E2 -- não --> E4{"condicionamento E sem prova<br/>E fase T/R?"}
    E4 -- sim --> E3
    E4 -- não --> E5["etapa = daData.etapa"]
    E3 --> F
    E5 --> F["efeitos = etapas[etapa]<br/>doDia = atleta + fase, descansoExtra, descansoMaior,<br/>intervaloExtra, tipos, velocidade25, soLeve, foco, serieDeTeste"]
    F --> X1{"efeitos.semA3?"}
    X1 -- sim --> X1a["proibidas += A3"]
    X1 -- não --> X2
    X1a --> X2{"carga < 0 E i < 2?"}
    X2 -- sim --> X2a["proibidas += A3"]
    X2 -- não --> X3
    X2a --> X3{"anterior teve A3<br/>E recuperação não dispensada?"}
    X3 -- não --> V
    X3 -- sim --> X4{"fase T/R E antes do anterior ≠ A3<br/>E mesma semana E semana livre<br/>E semanas usadas < 35%?"}
    X4 -- sim --> X4a["permite A3 seguido<br/>(marca a semana se sair A3)"]
    X4 -- não --> X4b["proibidas += A3<br/>recuperacao = true"]
    X4a --> V
    X4b --> V["volume = volumeDaEtapa(etapa, i)<br/>fatorPrincipal = round2(base × volume × volumeDaProva)"]
    V --> T{"teste sem tempo (30 dias)<br/>ou 1º dia da Transição com testeNaTransicao?"}
    T -- sim --> T1["buildTestTraining"]
    T -- não --> T2["buildTraining(rulesVoltando, proibidas, bloqueadas,<br/>fatorPrincipal, técnica, foco de estilo)"]
    T1 --> O
    T2 --> O{"Específico com meta?"}
    O -- sim --> O1["aplicarEspecifico (só age em T/R)"]
    O -- não --> O2{"dia de saúde?"}
    O2 -- sim --> O3["aplicarSaude(fatorDeSaude)"]
    O2 -- não --> O4["partes do Geral"]
    O1 --> Z
    O3 --> Z
    O4 --> Z["Pós-processamento:<br/>título da outra prova · plano.montagem · plano.tecnica<br/>extenso (1ª preparação) · metros por estilo"]
    Z --> Z1["bloqueadas = séries deste treino<br/>recentes.fecharTreino()<br/>anterior = intensidade mais forte (teste conta como A3)"]
    Z1 --> R(["{ date, title, partes, metros, minutos, plano }"])
```

## 3. Tabela de decisão: qual montagem o dia recebe

| Condição (em ordem) | Montagem | Principal final |
|---|---|---|
| `!semTeste` ∧ sem referência ∧ ¬condicionamento ∧ teste ainda não marcado ∧ data ≥ início + 30 d | `buildTestTraining` (tipo `semTempo`) | Teste de 400 m + séries de recuperação |
| `!semTeste` ∧ `testeNaTransicao` ∧ com referência ∧ ¬condicionamento ∧ 1º dia da fase `transicao` | `buildTestTraining` (tipo `periodizacao`) | idem |
| `modelo = especifico` ∧ prova com meta ∧ fase ∈ {transição, realização} | `buildTraining` + `aplicarEspecifico` | Série da prova (RP, máx, A1–A3) |
| `modelo = especifico` ∧ outra prova **sem** meta | `buildTraining` com foco no estilo dela | Série do Geral |
| dia de saúde (`objetivo = saude`, ou `misto` conforme os dias ou a alternância) | `buildTraining` + `aplicarSaude` | Série(s) de saúde |
| demais | `buildTraining` | Série do Geral |
