# Domínio: glossário e regras de negócio

> Detetive (Reversa) · 2026-11-27 · nível **completo**
> Fontes: os artefatos já aprovados (`code-analysis.md` P1 a P6c, `data-dictionary.md`, `database/`, `flowcharts/`, `.reversa/context/`), o `README.md`, os dois `LEIAME.md`, `docs/tabela-de-percentuais.md` e trechos do código só para conferir evidências. Nada foi executado; o banco não foi aberto; não há Git.
> Escala: 🟢 confirmado pelo código · 🟡 efeito ou intenção deduzidos, não testados · 🔴 regra que depende da validação do usuário
>
> **Aviso metodológico:** este documento descreve as regras que o programa **aplica hoje**. Ele **não** afirma que estão corretas do ponto de vista do treinamento. Onde o código cita o "treinador", isso foi registrado como texto do código, não como validação da metodologia. A comparação com a metodologia é uma etapa posterior.

## 1. Glossário

| Termo | Significado no app | Onde |
|---|---|---|
| **Atleta** | Único tipo de usuário. Tem conta, anamnese, provas, preparações, testes e treinos | `users` |
| **Anamnese** | Questionário respondido na 1ª vez de "Gerar treinos" e editável no Perfil: há quanto tempo nada, parada recente, quanto nada sem parar, estilos, melhor estilo, dias, tempo da aula, piscina, material, lesões e tempo de 400 m | `athlete_profiles` · P4 |
| **Nível** | Iniciante, intermediário ou avançado. **Calculado**, nunca perguntado, por pontos (sem parar, experiência, 400 m), com travas | `computeLevel` · P4 |
| **Readaptação** | Quem ficou parado mais de 6 meses fica um nível abaixo | P4 · A-01 |
| **Recém-intermediário** | Intermediário que usa o descanso por intensidade do iniciante | P5 · M-07 |
| **Condicionamento** | Quem nada sem parar menos de 400 m: sem teste, fator crescente na principal | P1 · P4 |
| **Tempo de 400 m** | Referência de ritmo. Teste registrado vale mais que o informado | `time400Of` · P4 |
| **Teste** | Tempo registrado (25 a 1500 m). Só o de 400 m entra nas contas | `tests` · F-09 |
| **Teste "anamnese"** | Tempo informado na anamnese, gravado também como teste | `tests.origin` · L-R8 |
| **Competição / prova** | Evento no calendário, com uma ou mais provas (distância, estilo, meta) | `competitions` |
| **Prioridade A / B / C** | A = prova alvo · B = importante (reduz o volume na semana) · C = participação (não muda nada) | P4 |
| **Preparação** | Escolha de objetivo e prova alvo feita a cada "Gerar treinos". A de maior `id` é a atual | `preparations` · D-04 |
| **Objetivo** | `competir`, `condicionamento`, `saude` ou `misto` (condicionamento + saúde) | P4 |
| **Modelo de treino** | Geral ou Específico da prova | P2b |
| **Periodização ATR** | Divisão do período em Acumulação, Transição e Realização (com Recuperação), montada de trás para frente a partir da prova | P3 |
| **Etapa** | Acumulação 1/2, Transição 1/2, Recuperação, Realização | P3 |
| **Fase** | Agrupamento das etapas: acumulação, transição, recuperação, realização | P3 |
| **Treino / sessão** | Um dia de treino, dividido em partes | `trainings` |
| **Parte** | Aquecimento, velocidade, solto, principal (1 ou 2), perna, hidratação, soltura | P1 · P5 |
| **Tempo da aula** | Duração escolhida na anamnese; é a unidade que controla o volume | G-09 |
| **Série** | Item do catálogo (`server/series/*.json` e bibliotecas especializadas) | P2 |
| **Variação** | Série combinada com nado e material | P2 |
| **Intensidade** | A1, A2, A3 (e tipos como AC, final forte, NEG, POS, sai/che, RP) | P5 |
| **Saída (a/c)** | "Sai a cada" X segundos | P5 |
| **Descanso (D)** | Pausa depois de uma repetição | P5 |
| **Intervalo** | Pausa entre as séries (Nx) | P5 |
| **Específico** | Modelo que troca a principal pela série da prova na Transição e na Realização | P2b |
| **Saúde** | Dias ou objetivo de emagrecimento: troca a principal, tira a velocidade, sem fases | P2b |
| **Técnica / educativo** | Exercício técnico colocado no aquecimento ou no solto; "foco do dia" a cada 2 soltos | P2b |
| **Nado contínuo** | Série de teste do condicionamento; avança por passos | P1 · P6a |
| **Nota / feedback** | Nota de 1 a 10 da série principal; com ≥ 8, o motivo (respiração ou força) | P6a |
| **Fator da principal** | Multiplicador do tempo da principal, ajustado pelo feedback (0,6 a 1,1) | P1 · G-01 |
| **Falta** | "Não fiz" num treino passado | P6a |
| **Sem resposta** | Treino de data passada nem concluído nem marcado como falta | P6a · F-04 |
| **Alívio por faltas** | Treinos seguintes mais leves nas intensidades depois de faltas seguidas | P6a · F-06 |
| **Regeneração** | Apagar os não concluídos de hoje em diante e gerar de novo | F-08 · D-05 |
| **Plano interno** | JSON gravado em cada treino gerado, escondido do atleta (etapa, esforço esperado, montagem) | `trainings.plan` |
| **Sequência sem falhar** | Contagem do Perfil de treinos concluídos seguidos | C-08 |

## 2. Regras de negócio implementadas

> Cada regra aponta para a evidência e para os achados já registrados. Nenhuma regra nova foi decidida aqui.

### 2.1 Atleta e nível

| ID | Regra (como o código faz) | Evidência | Achados / lacunas | Confiança |
|---|---|---|---|---|
| RN-01 | O nível vem de pontos: sem parar (0–6), experiência (0–3), 400 m (0–4), com cortes 0,35 e 0,70 | `athlete.js:36-83` | A-04, A-09 · L-04, L-24 | 🟢 · 🔴 validade |
| RN-02 | Até 100 m sem parar = iniciante; até 400 m = no máximo intermediário; parado > 6 meses = −1 nível | `athlete.js:56-83` | A-01, A-10 · L-21 | 🟢 · 🔴 |
| RN-03 | Tempo de 400 m: teste real > teste "anamnese" > perfil | `athlete.js:399-409` | A-06 · L-32 | 🟢 |
| RN-04 | Lesões e idade são guardadas, mas não entram no nível nem no treino | G-21, C-10 | L-24, L-37 | 🟢 · 🔴 intenção |
| RN-05 | Editar a anamnese só refaz os treinos se mudar um dos 9 campos e houver treinos agendados (com aviso); o tempo de 400 m só reescreve os textos | `AnamnesisForm:30-40`; `athlete.js:637-664` | A-05, U-11 · L-23 | 🟢 |

### 2.2 Preparação, provas e periodização

| ID | Regra | Evidência | Achados / lacunas | Confiança |
|---|---|---|---|---|
| RN-06 | Toda confirmação de "Gerar treinos" e todo "Tornar prova alvo" cria uma preparação nova; a atual é a de maior `id` | `GenerateTrainings:176-196`; `athlete.js:938, 391` | U-01, D-04 | 🟢 |
| RN-07 | O período vai do `created_at` da preparação ativa até a prova; sem prova, 8 semanas; o início, portanto, recomeça hoje a cada geração | `athlete.js:464-468` | P-09, U-04, D-10 · L-19, L-38 | 🟢 · 🔴 se é o desejado |
| RN-08 | Só uma prova é A: escolher a alvo rebaixa as outras A para B | `athlete.js:322, 906, 916` | A-11, D-02 · L-39 | 🟢 (regra lógica, não do banco) |
| RN-09 | B reduz o volume da semana dela; C não muda nada | P4 | — | 🟢 |
| RN-10 | ATR de trás para frente: R (6–8), T + 7 dias de recuperação, A(s), pelo ciclo do nível; nunca começa por T; recuperação antes da R só acima de 3x/semana | `generator.js:1611-1711` | P-03, P-04, P-05 · L-17, L-20 | 🟢 · 🔴 metodologia |
| RN-11 | O volume da etapa reduz só a principal (T 0,85; Rec 0,6; R 0,85 → 0,6) | `generator.js:1869-1883, 1934-1941` | G-08, P-02 · L-02 | 🟢 |
| RN-12 | O teste de 400 m entra no 1º dia de Transição da geração (se `testeNaTransicao`); sem tempo, depois de 30 dias | `generator.js:1944-1950` | P-01, A-07, G-11 · L-16 | 🟢 |
| RN-13 | O Específico só vale para quem nada sem parar min(prova, 2001 m), com meta; a elegibilidade é conferida a cada geração | `especifico/index.js:32-41`; `athlete.js:594-600` | E-07 · L-05 | 🟢 |
| RN-14 | "Tornar prova alvo" volta o modelo para Geral (não manda o modelo) | `CompetitionCalendar:59`; `athlete.js:925` | U-03 · L-39 | 🟢 |

### 2.3 Montagem do treino

| ID | Regra | Evidência | Achados / lacunas | Confiança |
|---|---|---|---|---|
| RN-15 | O tempo da aula controla o volume: pesos 15/12/5/50/12/6 e a principal fica com o resto × fator | `generator.js:35, 1078-1150` | G-09, M-15 · L-01, L-28 | 🟢 · 🔴 metodologia |
| RN-16 | Estrutura por nível e por duração (iniciante sem velocidade e sem soltura; perna acima de 50 min; 2ª principal e hidratação acima de 75 min) | `series/regras.json:2-24` | G-10 | 🟢 |
| RN-17 | Ritmos: com tempo de 400 m, tabela de tempos; sem tempo (e sempre no solto e na velocidade), % de esforço | `generator.js:53-57, 494-528` | M-01, M-02, M-03 · L-25 | 🟢 · 🔴 qual modelo vale |
| RN-18 | Acumulação sem A3; A3 sempre com material; A3 em dois seguidos só em T/R com limites | `regras.json:209-240`; `generator.js:1916-1929` | G-03, G-07, G-16 · L-03, L-12 | 🟢 |
| RN-19 | Específico e Saúde substituem a principal do Geral (precedência) sem receber as proibições de A3 | `generator.js:1958-1971` | G-07, S-02 | 🟢 |
| RN-20 | Sorteio com `Math.random`: a mesma entrada gera treinos diferentes | `generator.js` | G-18 | 🟢 |

### 2.4 Treinos, feedback e faltas

| ID | Regra | Evidência | Achados / lacunas | Confiança |
|---|---|---|---|---|
| RN-21 | Nota opcional de 1 a 10; motivo obrigatório a partir de 8 | `swimming.js:74-90` | F-12 | 🟢 |
| RN-22 | 3 treinos seguidos pesados (≥ 8; avançado ≥ 9) → fator −0,1; fáceis → +0,1; isso regenera a periodização inteira | `generator.js:1562-1590`; `athlete.js:842-858` | F-01, F-07, G-01 · L-29, L-31 | 🟢 |
| RN-23 | Faltas: só para ≤ 3 dias/semana; iniciante e intermediário com 4 seguidas; avançado ≥ 3 dias sem treino concluído; alivia 2 (ou 1) treinos | `athlete.js:730-765` | F-04, F-05, F-06 · L-30, L-31 | 🟢 |
| RN-24 | Pergunta "você fez?" só nos últimos 21 dias | `swimming.js:349-354` | F-04 · L-30 | 🟢 |
| RN-25 | Regenerar apaga todo não concluído de hoje em diante (gerado ou manual) | `athlete.js:326-328` | F-08, D-05, U-08 · L-42 | 🟢 |
| RN-26 | "Hoje" vem do aparelho (`?today=`); sem ele, a data UTC do servidor | `swimming.js:36-40`; README | F-15, U-09, D-10 | 🟢 |

### 2.5 Conta

| ID | Regra | Evidência | Achados / lacunas | Confiança |
|---|---|---|---|---|
| RN-27 | Cadastro sem confirmação de email; o login com o Google liga a conta existente pelo email | `app.js:142-175, 246-258`; README | C-01 · L-33 | 🟢 código · 🟡 cenário |
| RN-28 | Sessão de 1 dia (sem "Lembrar-me") ou 30 dias, sem renovação; Google sempre 30 dias | `app.js:29-30, 211-219`; `AuthProvider:53-61` | C-05, C-06, U-06, U-07 · L-40 | 🟢 |
| RN-29 | Excluir a conta apaga tudo em cascata, menos as mensagens de suporte | `account.js:137-148`; `db.js:194` | C-07 · L-36 | 🟢 |

## 3. Constantes de domínio declaradas provisórias pelo próprio código 🟢

O cabeçalho de `server/generator.js` (linhas 1-11) diz: *"Tudo que está marcado com PROVISÓRIO é estimativa minha, para o gerador já funcionar, e vai ser trocado pelos critérios do treinador"*. Os itens marcados como PROVISÓRIO no código são:

| Item | Onde |
|---|---|
| Tempo de 400 m padrão por nível (`DEFAULT_400`) | `generator.js:22-23` |
| Ritmo da principal sem intensidade (como A2) e do solto (60%) | `generator.js:25-28` |
| Fatia do tempo da aula por parte (`TEMPO_DAS_PARTES`) | `generator.js:32-35` |
| `DIAS_PADRAO = 14` | `generator.js:37` |
| O meio da faixa de descanso | `generator.js:61`; `regras.js:965` |
| Intervalo fixo por nível na principal (o meio da faixa) | `regras.js:713` |
| Ritmo sem intensidade (A2) na tabela | `regras.js:1009` |
| A3 e AC até 10 contam como A3; NEG, POS e final forte como A2 | `regras.js:1188` |
| Recém-intermediário com o descanso do iniciante | `athlete.js:79` |

## 4. Achados do Detetive para o Revisor (P7)

> Registro apenas. **Nenhuma correção será aplicada.**

| ID | Achado | Confiança |
|---|---|---|
| DT-01 | **O README está desatualizado em vários pontos de regra**: diz que o gerador faz "as próximas duas semanas" (faz o período inteiro, G-19), que a intensidade e as fases "ainda não entram" (entram, G-05) e lista `POST /api/trainings/generate` como "duas semanas". A seção "Antes de publicar" registra como pendentes o proxy (C-03), o email (C-02) e a confirmação de email (C-01). | 🟢 CONFIRMED |
| DT-02 | **O comentário de `TEMPO_DAS_PARTES` diz "com duas séries principais, cada uma fica com metade"**, mas o código conta o peso 50 duas vezes (Σ 150) e as outras partes encolhem (M-15). | 🟢 CONFIRMED (divergência) · 🔴 qual é a intenção (L-28) |
| DT-03 | **Não existe papel de treinador nem de administrador.** As regras atribuídas ao "treinador" estão só em comentários e JSON; ninguém valida ou edita regras pelo app; as mensagens de suporte só podem ser lidas direto no banco. | 🟢 CONFIRMED · 🔴 L-45 |
| DT-04 | **Vários estados são derivados, sem coluna própria** (sem resposta, preparação ativa, etapa do dia), e cada lugar calcula do seu jeito. A "falta" tem três leituras (regra de faltas, Resumo, sequência do Perfil). | 🟢 CONFIRMED · liga F-04, C-08 · ver `state-machines.md` |

### Lacuna nova (🔴)

- L-45: o app deve ter outros papéis (treinador, administrador) para validar regras, ver o suporte ou acompanhar atletas? (DT-03)

> **Aprovado por Vinicius em 2026-11-27 como documentação.** **Prioritários:** DT-02 e DT-04. **Prioridade secundária:** DT-01. **Registrado sem prioridade:** DT-03. A lacuna L-45 continua aberta; nenhuma decisão sobre papéis de treinador ou administrador foi tomada.
>
> **Contexto do projeto (informado pelo usuário, não altera as conclusões técnicas):** o público-alvo pretendido do NeWave são os próprios nadadores, do iniciante ao avançado, e não treinadores.
