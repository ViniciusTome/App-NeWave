# Gerador de treinos

> Redator (Reversa) · 2026-11-27 · feature 1 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P1 (aprovado) e documentos derivados; nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados G-xx:** o P1 foi aprovado **sem** prioridades definidas para os achados. Eles aparecem aqui como "registrados", sem prioridade.

## Visão Geral

Monta automaticamente **todos os treinos da preparação**, de hoje até a prova alvo (ou 8 semanas sem prova, até 366 dias), compondo cada sessão parte a parte a partir da anamnese, do nível, do tempo de 400 m, da etapa ATR do dia e do histórico recente. A unidade que controla o tamanho do treino é o **tempo da aula**. 🟢

## Responsabilidades

- Receber a entrada pronta de `athlete.js` (`periodizationInput`) e devolver a lista de treinos `{ date, title, partes, metros, minutos, plano }`. 🟢
- Listar as datas de treino e atribuir a etapa ATR de cada uma (o algoritmo das etapas é da feature `periodizacao-atr/`). 🟢
- Montar cada sessão: estrutura do nível → divisão do tempo → escolha da série de cada parte → intensidades → estilos e materiais → saídas e descansos → texto do card (os parâmetros são da feature `regras-de-montagem/`). 🟢
- Aplicar o ajuste pelo feedback (`feedbackAdjustment`) e as proibições de A3. 🟢
- Deixar o Específico, a Saúde e a Técnica atuarem sobre o treino Geral (features 6, 7 e 8). 🟢
- Gravar um **plano interno** em cada treino para reprocessar depois (ADR-009). 🟢
- Oferecer funções de reprocessamento reaproveitadas por `athlete.js` (alívio, tempos novos, metros por estilo). 🟢

## Regras de Negócio

- Toda geração vai de hoje até o fim da preparação (até 366 dias); o padrão de 14 dias não é usado pela rota. 🟢 (G-19)
- O tempo da aula, menos pausas e trocas, é dividido pelos pesos 15/12/5/50/12/6; a principal fica com o tempo **real** que sobra × fator da principal. 🟢 (RN-15, ADR-006 · L-01)
- O volume da etapa e a redução da semana de prova intermediária multiplicam **só** o tempo da principal. 🟢 (G-08 · L-02)
- Sem tempo de 400 m, o ritmo vem de `DEFAULT_400` por nível (PROVISÓRIO) e o card mostra o descanso em vez da saída; o tipo AC fica proibido. 🟢 (ADR-005)
- Acumulação e Recuperação sem A3; carga pesada (3 notas altas) tira o A3 dos 2 primeiros treinos; A3 em dois treinos seguidos só nas condições da regra (T/R, mesma semana, uma vez por semana, ≤ 35% das semanas da geração, nunca 3 seguidos). 🟢 (RN-18 · G-03, G-16 · L-03)
- A recuperação do A3 é decidida pelo **treino anterior**, não pelas horas passadas. 🟢 (G-03 · L-03)
- Feedback: os 3 últimos treinos com nota decidem a carga (−0,1 ou +0,1 no fator, limites 0,6–1,1; condicionamento até 1,0). 🟢 (RN-22 · G-01 · L-31, em `execucao-feedback-e-testes/`)
- Condicionamento (sem parar < 400 m): fator 0,7 + 0,02 por treino até 1,0, contado pelo índice **desta geração**. 🟢 (G-15)
- Uma parte sem série possível some do treino sem aviso. 🟢 (G-17)
- O sorteio usa `Math.random`: a mesma entrada gera treinos diferentes. 🟢 (G-18, ADR-014)
- O tempo da principal (e o `minutos` do card) é estimado com A2 e sem material, antes do sorteio de intensidades, e não é recalculado. 🟢 (G-02)
- O gerador não acessa o banco; quem lê e grava é `athlete.js`. 🟢 (AR-02)
- Lesões não influenciam a geração. 🟢 · 🔴 intenção (G-21 · L-24, em `perfil-e-capacidade-do-nadador/`)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código (caminho crítico, uso e testes). **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Gerar um treino por data de treino, de hoje até o fim da preparação | Must | Cada data de `trainingDates` até `periodizacao.fim` (≤ 366 dias) tem um treino, exceto as que já têm treino concluído 🟢 |
| RF-02 | Montar a estrutura de partes pelo nível e pela duração da aula | Must | Iniciante: aquecimento, principal, solto; demais: conforme `regras.json → niveis` 🟢 |
| RF-03 | Dividir o tempo da aula entre as partes e dar à principal o resto × fator | Must | Soma das partes + trocas ≈ aula; passando de 110%, corta perna, depois solto 🟢 |
| RF-04 | Escolher, para cada parte, a série que mais se aproxima do tempo reservado, com os filtros eliminatórios | Must | A série escolhida passa nos 10 filtros de P1 §6.1 e está entre as 3 melhores 🟢 |
| RF-05 | Sortear as intensidades da principal respeitando as proibições do dia | Must | Nenhuma principal tem A3 em dia com A3 proibido (fora Específico/Saúde, G-07) 🟢 |
| RF-06 | Calcular saídas, descansos, intervalos e escrever o texto do card | Must | Card no formato do P1 §8.6 e P5; sem tempos, "D{descanso} de descanso" 🟢 |
| RF-07 | Aplicar o ajuste pelo feedback dos 3 últimos treinos | Should | Com 3 notas pesadas, o fator cai 0,1 (mín. 0,6) 🟢 |
| RF-08 | Marcar o dia de teste de 400 m (sem tempo, ou na Transição) | Should | Regra em `periodizacao-atr/` (RN-12) 🟢 |
| RF-09 | Permitir que Específico e Saúde substituam a principal | Should | Ver features 6 e 7 🟢 |
| RF-10 | Gravar o plano interno de cada treino | Must | Todo treino gerado tem `plano` com etapa, intensidade, esforço esperado, fator e montagem 🟢 |
| RF-11 | Evitar repetir séries dos últimos treinos | Could | Penalidade de 60 por aparição nos últimos 4; não repetir o treino anterior em 4 partes 🟢 |
| RF-12 | Oferecer `lightenTraining`, `refreshTimes` e `strokeMeters` para reprocessamento | Should | Usadas por `athlete.js` e `swimming.js` 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Integridade | A troca dos treinos futuros é feita numa transação | `athlete.js:534-556` (P1 §9) | 🟢 |
| Determinismo | Não determinístico em produção; determinístico nos testes (`random` injetável) | G-18, ADR-014 | 🟢 |
| Isolamento | O gerador é uma função pura de entrada → treinos, sem banco | `generator.js:1777` + `athlete.js` (AR-02) | 🟢 |
| Disponibilidade | Erro no JSON de uma biblioteca especializada só aparece na 1ª geração | E-11 | 🟢 |

> Inferido a partir do código. Não há metas de desempenho no código.

## Critérios de Aceitação

```gherkin
# Feliz: geração completa
Dado um atleta com anamnese, tempo de 400 m e preparação ativa com prova em 60 dias
Quando a rota POST /api/trainings/generate é chamada
Então são gravados treinos para cada dia de treino de hoje até a prova
E cada treino tem partes, metros, minutos e um plano interno
E os treinos não concluídos de hoje em diante que existiam são apagados antes

# Feliz: atleta sem tempo de 400 m
Dado um atleta sem teste e sem tempo informado
Quando os treinos são gerados
Então o ritmo vem do DEFAULT_400 do nível
E o card mostra "D{descanso} de descanso" no lugar da saída
E nenhuma principal usa o tipo AC

# Regra: Acumulação sem A3
Dado um dia na etapa Acumulação 1 do modelo Geral
Quando a principal é montada
Então nenhuma intensidade A3 é sorteada

# Comportamento atual · ver G-17
Dado uma parte para a qual nenhuma série passa nos filtros
Quando o treino é montado
Então a parte não aparece no treino e nenhum aviso é gerado

# Falha: sem anamnese
Dado um atleta sem anamnese
Quando a rota de geração é chamada
Então a resposta é 409 "Responda a anamnese antes de gerar treinos."
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-06, RF-10 | Must | Caminho crítico de toda geração; cobertos por `generator.test.js` |
| RF-07, RF-08, RF-09, RF-12 | Should | Condicionais (feedback, teste, modelo, objetivo) |
| RF-11 | Could | Qualidade da variedade; tem fallback (aceita repetir) |

## Achados relacionados (registrados, sem prioridade definida no P1)

G-01 (🟡/🔴), G-02, G-03, G-04, G-05, G-06, G-07, G-08, G-09, G-10, G-11, G-12, G-13, G-14 (🟡), G-15, G-16, G-17, G-18, G-19, G-20 (🔴), G-21 (🔴) · ver `code-analysis.md` P1 §13. Arquitetura: AR-02, AR-03 (prioritário e secundário, respectivamente, no Arquiteto).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/generator.js` | `generateTrainings`, `buildTraining`, `buildTestTraining`, `pickForPart`, `pickAmong`, `feedbackAdjustment`, `prepareAthlete`, `lightenTraining`, `refreshTimes`, `strokeMeters` | 🟢 |
| `server/athlete.js` | `periodizationInput`, `buildPeriodization`, `generate` | 🟢 |
| `server/series/regras.js` | funções de montagem (ver `regras-de-montagem/`) | 🟢 |
| `server/generator.test.js` | testes do gerador | 🟢 (nomes) |
