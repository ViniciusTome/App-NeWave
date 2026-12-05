# Decisões do usuário: registro oficial

> Reversa · criado em 2026-11-28 · fonte: `REGISTRO_MESTRE_DECISOES_NEWAVE_REVERSA_RECUPERACAO.md` (registro de recuperação de 2026-11-28, lido integralmente e comparado com `_reversa_sdd/` e com o código em `App-NeWave-main/server/`).
> Fonte única das decisões metodológicas e de produto aprovadas. Os `questions.md` das features apontam para cá; as perguntas originais ficam preservadas.
> Nenhum código foi alterado. Os documentos de feature (`requirements.md`, `design.md`, `tasks.md`) **não** foram reescritos: continuam descrevendo o comportamento atual. Este registro diz o que o usuário decidiu; as divergências com o código ficam listadas na §5, para o ciclo forward.

## 1. Convenções

| Status | Significado |
|---|---|
| **Aprovada** | Decisão expressamente confirmada pelo usuário. |
| **Parcialmente resolvida** | Há decisões aprovadas, mas parte da lacuna segue aberta (listada). |
| **Pendente** | Sem decisão final. Continua 🔴 no `questions.md` da feature. |

Decisão posterior do usuário prevalece sobre formulação anterior. Comentários do tipo "Regra do treinador" no código **não** comprovam autoria metodológica.

## 2. Índice

| ID | Tema | Feature dona | Status | Afeta |
|---|---|---|---|---|
| DEC-L01 | Pesos de tempo por parte do treino | `gerador-de-treinos/` | Aprovada | todos os modelos, inclusive o Geral |
| DEC-L02 | Fator de volume da etapa: treino todo | `gerador-de-treinos/` | Aprovada | `periodizacao-atr/`; interação com L15.6 a confirmar |
| DEC-L11 | Descanso escrito × calculado no RP | `modelo-especifico/` | Aprovada | depende de DEC-L15 (L15.5) |
| DEC-C01 a DEC-C116 | Decisões das conversas com o ChatGPT (partes 5–29): ATR, evolução, nível, testes, tempos, prescrição, Realização, saúde, readaptação, revisões, competição, gerador, perfil, biblioteca, card, técnica, RP | várias (ver §3B) | Aprovadas (salvo as marcadas como abertas/provisórias) | resolvem L-01, L-02, L-03, L-06, L-07, L-08, L-09, L-10, L-12, L-13, L-14, L-19, L-22, L-23, L-24, L-38; parciais em L-04, L-05, L-11 (conflito), L-15, L-16, L-17, L-18, L-20, L-21, L-27, L-28, L-29, L-30, L-31, L-32, L-39, L-42. **Prevalecem** sobre decisões desta sessão em caso de conflito (ordem do usuário, 2026-11-28). |
| DEC-L25 | Modelo de ritmo (400 ÷ 4, tabela de percentuais, escada de degraus) | `regras-de-montagem/` | Aprovada (tempo > 3:00 em aberto) | `gerador-de-treinos/`, `execucao-feedback-e-testes/` (L-32) |
| DEC-L26 | AC por distância, base, AC como A3, recuperação | `regras-de-montagem/` | Aprovada (números do intermediário experiente em aberto) | `biblioteca-de-series/`, `treino-de-saude/` (DEC-L12) |
| DEC-L33 | Confirmação de email (desligada por ora) e ligação com o Google | `conta-e-autenticacao/` | Aprovada | `conta-e-autenticacao/` (L-34) |
| DEC-L34 | Provedor de email (Resend), tudo desativado até o app ficar pronto | `conta-e-autenticacao/` | Aprovada | `conta-e-autenticacao/` (L-33, L-35) |
| DEC-L35 | Publicação (HTTPS, proxy) e limites no banco | `conta-e-autenticacao/` | Aprovada (cookie × token em aberto) | `conta-e-autenticacao/` (L-34), `app-e-navegacao/` |
| DEC-L36 | Exclusão apaga suporte; telefone antigo sai de todos | `conta-e-autenticacao/` | Aprovada | `competicoes-e-preparacoes/` (L-43, banco) |
| DEC-L37 | Sem data de nascimento; só maiores de 18; PAR-Q anual para competição | `perfil-e-capacidade-do-nadador/` | Aprovada | `conta-e-autenticacao/`, `periodizacao-atr/` |
| DEC-L40 | Sessão renovada com o uso (30 dias), retorno após expirar, sem "Lembrar-me" | `conta-e-autenticacao/` | Aprovada | `app-e-navegacao/` (front) |
| DEC-L41 | Treino guarda a preparação; preparação com situação; uma ativa | `competicoes-e-preparacoes/` | Aprovada | `periodizacao-atr/`, `execucao-feedback-e-testes/` |
| DEC-L43 | Travas no banco: um alvo por periodização, situação única, um treino/dia, valores válidos | `competicoes-e-preparacoes/` | Aprovada (dobra em espera) | `execucao-feedback-e-testes/`, `perfil-e-capacidade-do-nadador/` |
| DEC-L44 | Só contas de teste; produção limpa; migração antiga sai | `execucao-feedback-e-testes/` | Aprovada | `app-e-navegacao/` (L-46) |
| DEC-L45 | Atleta + administrador enxuto na 1ª versão; treinador fora | `app-e-navegacao/` | Aprovada (edição de séries depois) | `conta-e-autenticacao/`, `biblioteca-de-series/` |
| DEC-L46 | Scripts são ferramentas de desenvolvimento; `seed` travado em produção; `stress` acompanha as regras | `app-e-navegacao/` | Aprovada | todas as features (regras conferidas pelo `stress`) |
| DEC-L04 | Oito subníveis (até Elite), pontos com tempo 0–8, tabelas por estilo e piscina | `perfil-e-capacidade-do-nadador/` | Aprovada (números de evolução em aberto) | `gerador-de-treinos/`, `regras-de-montagem/` (DEC-L25), `execucao-feedback-e-testes/` (L-32) |
| DEC-L05 | Transição 40/50/10 (RP só 50/100 m) e limite do treino por fator da prova | `modelo-especifico/` | Aprovada (critério da folga em aberto) | `gerador-de-treinos/` (DEC-L01) |
| DEC-L16 | Um teste por preparação; refazer treinos não remarca teste feito | `periodizacao-atr/` | Aprovada | `execucao-feedback-e-testes/`, `competicoes-e-preparacoes/` (DEC-L41) |
| DEC-L17 | Menos de 21 dias até a prova: R inteira (6–12), A curta + R 8 (13–20), R de polimento (< 6), aviso | `periodizacao-atr/` | Aprovada | `competicoes-e-preparacoes/` (DEC-C03) |
| DEC-L18 | Fim da periodização por objetivo; blocos de 8 semanas (misto A-T-recuperação, saúde sem fases); saúde e emagrecimento a separar no futuro | `periodizacao-atr/` | Aprovada | `treino-de-saude/`, `competicoes-e-preparacoes/` |
| DEC-L20 | Montagem do ATR: R 8, A até 45 (A1+A2, máx. 2 seguidas, 1ª ≥ 21), T 21/21/14/14/7 pela distância da prova, recuperação, sobras, preparações curtas, bagagem, +10 s só no 1º A1 | `periodizacao-atr/` | Aprovada | `gerador-de-treinos/`, `perfil-e-capacidade-do-nadador/` (DEC-L04, L37) |
| DEC-L21 | Readaptação: faixas de parada (−1/−2 subníveis, piso Iniciante 1), início na volta, fim conferido por feedback, progressão de estilos, +10 s | `perfil-e-capacidade-do-nadador/` | Aprovada | `periodizacao-atr/` (L20.8), `gerador-de-treinos/`, `biblioteca-de-series/` |
| DEC-L27 | Descanso do iniciante (distância + intensidade) e do Intermediário 1 (distância); tempo estimado = card | `regras-de-montagem/` | Aprovada | `gerador-de-treinos/` |
| DEC-L28 | Duas principais (int./av., > 75 min): mesma prioridade, outras partes pela aula real, P1 50–70% (padrão 2/3), P2 ≥ 400 m | `regras-de-montagem/` | Aprovada | `gerador-de-treinos/` (DEC-L01, C22) |
| DEC-L29 | "Fiz" em lote pede nota opcional; sem nota é pulado (3 últimas notas em 21 dias) | `execucao-feedback-e-testes/` | Aprovada | `app-e-navegacao/` |
| DEC-L30 | Sem resposta = falta provisória (21 dias, depois definitiva), definição única; faltas também para 4x+/semana | `execucao-feedback-e-testes/` | Aprovada | `app-e-navegacao/` (Resumo, sequência) |
| DEC-L31 | Alívio por faltas sobrevive; feedback só ajusta carga; carga guardada sem etapa/prova; agendamento à mão sai, seed pelo gerador | `execucao-feedback-e-testes/` | Aprovada | `gerador-de-treinos/`, `app-e-navegacao/` (DEC-L46) |
| DEC-L32 | Testes 50/100/200/400 nos ritmos (real primeiro; estimativa por escada; só 4 distâncias; discrepância 3,3% / 5%, revisão progressiva) | `execucao-feedback-e-testes/` | Aprovada | `regras-de-montagem/` (DEC-L25, L26), `perfil-e-capacidade-do-nadador/` (DEC-L04) |
| DEC-L39 | "Tornar prova alvo" pergunta continuar/nova preparação; mantém o modelo; teste pela DEC-L16 | `competicoes-e-preparacoes/` | Aprovada | `periodizacao-atr/`, `modelo-especifico/` |
| DEC-L42 | Histórico: original da periodização + registro de alterações; concluídos nunca apagados; atleta vê | `execucao-feedback-e-testes/` | Aprovada | `competicoes-e-preparacoes/` (DEC-L41), `app-e-navegacao/` |
| DEC-L12 | Dia de saúde e proibições de A3 | `treino-de-saude/` | Aprovada | `gerador-de-treinos/` (L-03), `modelo-especifico/` (L-15) |
| DEC-L14 | Viradas passo a passo | `tecnica-e-educativos/` | Aprovada | — |
| DEC-L15 | Séries do Específico/Saúde e regras de RP | `modelo-especifico/` | Aprovada em 2026-11-29 (L15.10; resistência de velocidade 100–1.500 m e consolidação em aberto) | `treino-de-saude/`, `periodizacao-atr/`; sobrepõe L-05, L-16, L-32, L-39 (que continuam abertas) |

## 3. Decisões

### DEC-L01 · Pesos de tempo por parte do treino · `gerador-de-treinos/`

**Pergunta original (L-01):** qual é a origem metodológica dos pesos de tempo por parte (15/12/5/50/12/6)? Achados: M-14, ADR-005.

**Decisão (aprovada em 2026-11-28):** os pesos atuais não são do usuário e passam a ser:

| Parte | Antes (código) | Decisão |
|---|---:|---:|
| Aquecimento | 15 | **10** |
| Velocidade | 12 | **10** |
| Solto | 5 | **5** |
| Principal | 50 | **60** |
| Perna | 12 | **10** |
| Soltura | 6 | **5** |
| Total | 100 | 100 |

**Trocas de atividade (aprovada em 2026-11-28):** manter o desconto de ~1 min por troca de uma parte para outra (`tempoMorto`). Esse tempo sai **da série principal**, não do tempo total antes da divisão. Ou seja, as outras partes recebem a sua porcentagem do tempo da aula sem esse desconto, e a principal absorve as trocas. (Hoje o código desconta as trocas do total antes de repartir, reduzindo todas as partes.)

**Escopo (confirmado em 2026-11-28):** vale para todos os modelos, **inclusive o Geral**. O usuário esclareceu que o "Geral permanece como está" da DEC-L15 se refere às mudanças da L-15, não a todo o Geral.

**Não definido:** variação por nível ou fase. Por ora, valores únicos.

> **Corrigida pela DEC-C83 (ChatGPT, prevalece):** os percentuais distribuem o **volume total em metros**, não o tempo.
>
> **Encaixe no tempo de aula (aprovado em 2026-11-28):**
> 1. Tempo de nado = tempo de aula − **1 min 30 s por troca** de parte (substitui o ~1 min).
> 2. Metros totais = tempo de nado ÷ ritmo médio do aluno (com descansos), a partir dos tempos e do histórico.
> 3. Os metros são divididos em 10/10/5/60/10/5, em múltiplos de 50 m; sobra ou falta é ajustada na principal.
>
> 4. Sem velocidade (ex.: iniciante na Acumulação), os 10% da velocidade vão para a principal (10/0/5/70/10/5).
>
> Exemplo: aula de 87 min 30 s − 5 trocas (7 min 30 s) = 80 min de nado; a 2:00/100 m → 4.000 m → 400/400/200/2.400/400/200.

**Relação com o código atual:** `TEMPO_DAS_PARTES` em `generator.js:35` (DV-08).

---

### DEC-L02 · Fator de volume da etapa · `gerador-de-treinos/`

**Pergunta original (L-02):** o fator de volume da etapa deveria valer para o treino todo ou só para a principal? Achado: G-08.

**Decisão (aprovada em 2026-11-28):**
1. O fator de volume da etapa vale para o **volume total do treino**, não só para a série principal.
2. Os valores atuais ficam **por enquanto**: Acumulação 1 e 2 = 1; Transição 1 e 2 = 0,85; Semana de recuperação = 0,6 (`series/regras.json`). **Realização:** substituída pela DEC-C23 (até 50–60% do volume da Transição), por ordem do usuário de priorizar as decisões do ChatGPT.
3. Fundamento do usuário: na Acumulação o volume é cheio; na Transição a intensidade sobe e o volume cai um pouco; na Realização, para entregar o atleta no melhor nível, o volume cai mais e a intensidade sobe mais.

> **Substituída em parte pela DEC-C84/C85 (ChatGPT, prevalece):** a redução não é proporcional; distribui 50/25/12,5/12,5 entre principal, perna, velocidade e aquecimento ou soltura, em múltiplos de 50 m, com pilha reversível.

**Resolvido em 2026-11-28:** na Realização, o volume de RP da principal é fixo pela prova e fica dentro dos 50–60%; o restante vai para as outras partes. (Texto original da pendência:) na Realização, o volume da principal em RP é definido pela distância da prova (DEC-L15, L15.6). Falta dizer se o fator 0,85 → 0,6 também reduz esse volume ou só as outras partes.

**Relação com o código atual:** o fator atua só na principal (G-08; DV-10).

---

### DEC-L11 · Descanso escrito × calculado no RP · `modelo-especifico/`

**Pergunta original (L-11):** no RP, o descanso escrito na série deve ser respeitado como mínimo? Achado: E-04.

**Decisão (aprovada em 2026-11-28):**
1. Nos tiros em RP, o descanso é o calculado pelas razões da DEC-L15 (L15.5), conforme prova, distância do tiro e nível.
2. O descanso escrito na série **não** é mínimo e não prevalece sobre esse cálculo.
3. Substitui a regra recuperada do histórico ("usar o maior entre o calculado e o original"), que foi descartada pelo usuário: os descansos escritos vêm de séries não aprovadas e anulariam as razões da L-15.

> **Escopo definido em 2026-11-28 (resolve o conflito com DEC-C99):** esta regra vale para a **periodização Específica**. Na **periodização Geral**, vale **o maior entre o descanso escrito e o calculado** (DEC-C99).

**Não decidido:** tiros de máximo (máx). Hoje o código usa o maior entre o calculado e o escrito para máx (`especifico/index.js:218-219`); o usuário não se pronunciou.

**Relação com o código atual:** o código já substitui o escrito pelo calculado no RP, mas com a fórmula antiga (DV-05). Nenhuma divergência nova.

---

### DEC-L25 · Modelo de ritmo · `regras-de-montagem/`

**Pergunta original (L-25):** qual modelo de ritmo vale (tabela de tempos ou % de esforço), e como ele se relaciona com a tabela de percentuais e as zonas do treinador? Achados: M-01, M-03, M-05, M-06.

**Decisão (aprovada em 2026-11-28):**
1. **Solto e velocidade:** mantêm 60% (solto) e 97,5% (velocidade, meio do AA 95–100%), só para estimar o tempo da parte e quantas repetições cabem na aula.
2. **Sem nenhum teste:** estimativa pelas faixas de esforço por nível (`series/regras.json → intensidades`) sobre o 400 m padrão, mantido: iniciante 9:00, intermediário 7:00, avançado 5:30 (`DEFAULT_400`, `generator.js:23`).
3. **Com teste de 400 m (sem testes de 50/100/200 m):** A1 = tempo do teste ÷ 4; A2 = A1 − 2"; A3 = A1 − 4" (por 100 m). Regra original do usuário.
4. **Com testes de 50, 100 ou 200 m, quando o melhor tempo cabe na tabela de percentuais (até 3:00):** os ritmos de A1/A2/A3 saem da tabela, **substituindo** o 400 ÷ 4. Fórmula da tabela: tempo = melhor tempo × (1 + (100 − %) ÷ 100).
5. **Escada de degraus** (A1/A2/A3 sempre 5% entre si):

| Degrau | A1 | A2 | A3 | Uso |
|---|---|---|---|---|
| 0 | 60% | 65% | 70% | piso |
| 1 | 65% | 70% | 75% | início do iniciante |
| 2 | 70% | 75% | 80% | início do intermediário e do avançado |
| 3 | 75% | 80% | 85% | **teto fixo** (não sobe mais) |

6. **Mudança de degrau:** um por vez, só quando o conjunto de indicadores confirma, em vários treinos (relato leve/pesado, PSE planejada × realizada, conclusão, ritmo mantido, recuperação). Relato isolado não muda (DEC-C71, DEC-C81).
7. **Novo teste:** o atleta **volta ao degrau de início do nível** (o novo tempo já traz a evolução); se ficar fraco, sobe pelos indicadores. Se mudou de nível, recomeça no início do nível novo.
8. **Arredondamento:** tempos de saída em múltiplos de 5 s, para todos (DEC-C14).

Exemplo: iniciante, 100 m em 1:20, degrau 1 → A1 1:48 · A2 1:44 · A3 1:40.

**Em aberto:** melhor tempo acima de 3:00 (fora da tabela). O usuário vai montar depois.

**Relação com o código atual:** a tabela de percentuais não é usada para A1/A2/A3 e não existe escada de degraus (DV-16); hoje há duas fórmulas de "% do máximo" (M-05).

---

### DEC-L26 · AC nas distâncias · `regras-de-montagem/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-26 (achado M-04).

1. **Base:** melhor tempo do teste da própria distância (50/100/200 m); sem esse teste, o tempo estimado a partir do teste de 400 m.
2. **Escada por distância:**

| Distância | AC |
|---|---|
| 50 m | 5 |
| 100 m | 10 e 5 (15 só na progressão por material) |
| 200 m | 20, 15, 10 e 5 |
| 400 m | 30, 20 e 10, só avançados, normalmente com pé de pato + palmar |

3. **Uso:** desce a escada quando as repetições cabem nela (ex.: 4×200 a 20/15/10/5). **Nunca repetir degrau.** Série toda num AC só é permitida (ex.: 6×200 a 15 AC), verificando se entra no A3. O AC é raro; preferir intercalar com outros estímulos.
4. **Modelos de série:**
   - Mista descendente: 1×100 a 10 AC · 2×75 (50 nadando + 25 forte) · 3×50 NEG · 4×25 forte.
   - Blocos intercalados: 3 × 6×50, alternando 1× 5 AC com 1× outro estímulo (bloco 1 NEG; bloco 2 POS; bloco 3 saída e chegada).
   - Progressão por material: 3 × 4×100 (nadando a 15 AC · c/PÉ a 10 AC · c/PÉ + PALM a 5 AC).
5. **AC como A3:** conta quando o tempo do AC é igual ou mais rápido que o A3 do atleta naquela distância. Em série mista, só o estímulo de AC conta, não a série toda. Com equipamento, até 25% da metragem da série não conta como A3; acima, conta.
6. **Dia de recuperação (exceção à DEC-L12):** avançado e intermediário experiente (DEC-C16: tempo no nível **e** evolução demonstrada; números em aberto) podem ter até 25% da metragem da série em A3; acima, a série não entra. Iniciante e recém-intermediário: nenhum A3 depois de treino com A3.

Exemplo (degrau 2, A3 80%): 100 m, melhor 1:10 → A3 1:24; 10 AC = 1:20 (A3); 15 AC = 1:25 (não A3).

**Em aberto:** números do intermediário experiente (tempo no nível e evolução).

**Relação com o código atual:** DV-17.

---

### DEC-L33 · Confirmação de email e ligação com o Google · `conta-e-autenticacao/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-33 (achado C-01).

1. **Confirmação de email no cadastro:** construída, mas **desligada por enquanto** (testes). Liga por chave na configuração do servidor quando houver publicação com provedor de email (L-34).
2. **Cadastro e login pelo Google:** continuam ligados.
3. **Sem ligação automática:** o Google não liga sozinho a conta criada por senha com email não confirmado; o app avisa que já existe conta com esse email.
4. **Ligar o Google só por dentro da conta:** logado com email e senha, "Conectar Google" no perfil.
5. **Conta criada pelo Google** conta como email confirmado.
6. **Dona do email:** quem entra pelo Google e encontra conta não confirmada com o mesmo email escolhe **assumir a conta** (senha antiga apagada, todas as sessões encerradas) ou **começar do zero** (a conta não confirmada é apagada).

**Relação com o código atual:** DV-18.

---

### DEC-L34 · Provedor de email · `conta-e-autenticacao/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-34 (achado C-02).

1. **Provedor:** Resend, contratado junto com o domínio e a publicação (L-35).
2. **Tudo desativado por enquanto**, ativado quando o app estiver pronto: envio pelo Resend, confirmação de email (DEC-L33) e deep link.
3. **Até lá:** "Esqueci a senha" fica como está (link no terminal).
4. **Chave na configuração do servidor:** desativado → terminal; ativado → Resend.
5. **Links dos emails no celular:** abrem o app (deep link: Universal Links / App Links, exigem domínio próprio) ou uma página web simples; escolha na publicação.
6. **App de celular:** o servidor envia o email, o provedor não muda; login com o Google no celular usa a configuração nativa, regras da DEC-L33 mantidas.

**Relação com o código atual:** DV-19.

---

### DEC-L35 · Publicação, proxy, HTTPS e limites · `conta-e-autenticacao/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-35 (achados C-03, C-04, C-13).

1. **Hospedagem:** escolhida depois, junto com domínio, Resend (DEC-L34) e lojas; exige **HTTPS** e domínio próprio.
2. **Proxy:** ao escolher a hospedagem, configurar o servidor para ler o IP real atrás do proxy, para o bloqueio pegar só quem errou.
3. **Limites de tentativas guardados no banco de dados** (sobrevivem a reinício e funcionam com mais de um servidor), em vez da memória.
4. **Pendência:** avaliar cookie × token na autenticação do app de celular.

**Relação com o código atual:** DV-20.

---

### DEC-L36 · O que apagar ao excluir a conta · `conta-e-autenticacao/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-36 (achado C-07).

1. **Mensagens de suporte:** apagadas junto com a conta (nome, email e texto).
2. **Telefone antigo:** apagado de todos os atletas agora; a coluna sai do banco (o app não usa mais).
3. **Demais dados:** continuam apagados em cascata (conta, sessões, perfil, anamnese, treinos, testes, provas, preparações).

**Fora do app:** a cópia da mensagem enviada por email ao suporte fica na caixa de entrada; a exclusão dela, se pedida, é manual.

**Relação com o código atual:** DV-21.

---

### DEC-L37 · Idade, maioridade e questionário de prontidão · `perfil-e-capacidade-do-nadador/`

> Aprovada pelo usuário em 2026-11-28. Fecha a L-37 (achado C-10).

1. **Idade:** não influencia o treino. A data de nascimento sai do Perfil; as datas já guardadas são apagadas.
2. **Maioridade:** primeira versão só para maiores de 18, com caixa "Declaro ter 18 anos ou mais" no cadastro. Menores (consentimento do responsável) podem ser reavaliados depois.
3. **Sugestão de campeonatos por faixa etária:** excluída.
4. **Questionário de prontidão (PAR-Q):**
   - só para objetivo **competição** (não saúde, emagrecimento, condicionamento);
   - respondido de novo **a cada ano**, com **lembrete anual** de avaliação médica, contado da última resposta;
   - qualquer "sim" → recomendação de procurar o médico (iniciante e intermediário: só isso);
   - **avançado começando agora** com algum "sim" → sem velocidade no início da primeira periodização, liberada aos poucos pelos indicadores de evolução (DEC-C15).
5. **Dado sensível (LGPD):** guardar só se houve algum "sim" e a data da resposta, não cada resposta; aviso de consentimento na tela.

**Relação com o código atual:** DV-22.

---

### DEC-L40 · Sessão · `conta-e-autenticacao/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-40 (achados C-05, C-06, U-07).

1. **Renova com o uso:** cada uso recomeça o prazo; a sessão vence após **30 dias sem usar**.
2. **Sessão vencida no meio do uso:** leva ao login com o aviso "Sua sessão expirou, entre de novo"; após o login, volta à tela onde a pessoa estava, sem perder o que estava preenchendo (ex.: feedback do treino).
3. **"Lembrar-me" sai:** mesma regra para senha e Google (acaba com os padrões diferentes, C-06).

**Relação com o código atual:** DV-23.

---

### DEC-L41 · Treino ligado à preparação · `competicoes-e-preparacoes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-41 (achados D-03, D-04).

1. Todo treino guarda de qual preparação veio (os treinos continuam gravados individualmente, como hoje).
2. Cada preparação tem situação: **ativa**, **encerrada** (a prova passou) ou **substituída** ("Iniciar nova preparação").
3. Só uma preparação ativa por vez; a "atual" deixa de ser a de maior `id`.
4. Serve ao histórico por campeonato, à comparação entre preparações, ao questionário pós-competição (DEC-C111) e ao histórico de alterações (DEC-C70).

**Espaço (estimativa):** a ligação é um número por treino (< 10 MB para ~900 mil treinos); o volume vem dos próprios treinos (~4 KB cada, a medir com dados reais).

**Relação com o código atual:** DV-24.

---

### DEC-L43 · Regras garantidas também no banco · `competicoes-e-preparacoes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-43 (achados D-01, D-02, D-12, D-13).

O servidor continua conferindo tudo; o banco ganha uma segunda trava:

1. **Um campeonato alvo (A) por periodização.** O atleta cadastra e compete em quantos campeonatos quiser; o alvo pode ter várias provas prioritárias (DEC-C29).
2. **Treino com uma situação só:** pendente, concluído ou falta (nunca concluído e falta juntos).
3. **Um treino por dia.**
4. **Valores válidos:** prioridade A/B/C; objetivo, modelo, modalidade e estilos só os existentes; dificuldade do feedback 1 a 10. Opção nova exige atualizar a trava na mesma mudança.

**Em espera:** dois treinos no mesmo dia (dobra). Se ativado, retira-se a trava do item 3 e mudam tela e gerador.

**Relação com o código atual:** DV-25.

---

### DEC-L44 · Bancos antigos e a migração de "concluído" · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-44 (achado D-08). Banco não aberto: decisão pela informação do usuário.

1. Hoje o banco só tem **contas de teste**, sem atleta real; os treinos marcados como concluídos pela migração antiga não precisam de correção.
2. **Produção começa com banco limpo**; as contas de teste ficam só no ambiente de desenvolvimento.
3. **A migração antiga de `completed_at` sai do código** na versão nova. Efeito: banco de teste muito antigo pode dar erro; solução é recriar as contas de teste.

**Relação com o código atual:** DV-26.

---

### DEC-L45 · Papéis · `app-e-navegacao/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-45.

1. **Atleta:** como hoje.
2. **Administrador na primeira versão:** papel definido só no servidor (nunca pelo cadastro); ver mensagens de suporte; ver contagens (atletas, treinos); excluir conta a pedido do atleta (DEC-L36).
3. **Edição de séries pela tela:** depois; até lá, pelos arquivos.
4. **Privacidade (LGPD):** painel mostra só nome, email, contagens e suporte; sem anamnese, lesões e PAR-Q.
5. **Treinador:** fora por enquanto, reavaliar no futuro.

**Relação com o código atual:** DV-27.

---

### DEC-L46 · Scripts `seed`, `stress` e `stress:api` · `app-e-navegacao/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-46 (achado AR-06). Arquivos lidos com autorização, **sem executar**.

**O que cada um faz (lido no código):**
- `npm run seed -- email` (`server/seed.js`): preenche uma conta existente no banco local (`server/data/newave.db` ou `DATABASE_PATH`) com anamnese (substitui a da conta), 2 campeonatos (A e C) + preparação, 14 testes (50/100/400 m), 8 treinos concluídos e 6 agendados (1 vencido). **Único que grava no banco real.**
- `npm run stress` (`scripts/stress.mjs`): sem banco; gera na memória a periodização de centenas de perfis (padrão 600, semente 7) e confere ~60 regras do treinador, mais Específico, Saúde/misto e feedback.
- `npm run stress:api` (`scripts/stress-api.mjs`): 60 atletas simultâneos pela API (cadastro a troca de prova alvo), num banco temporário apagado no fim; emails `@example.com`.

**Decisões:**
1. Os três são **ferramentas de desenvolvimento**; não rodam na produção.
2. O `seed` **recusa rodar na produção** (trava no script).
3. O `stress` é **atualizado junto com cada regra nova** no `/reversa-forward` (hoje confere regras antigas: Transição 85%, Realização 85→60%, Específico 15×/10× e 50/40/10, escada única de AC).
4. O `seed` acompanha as mudanças do banco (DEC-L41, L43, L44) e serve para recriar as contas de teste.

**Relação com o código atual:** DV-28.

---

### DEC-L04 · Nível, subníveis e tabelas de tempo · `perfil-e-capacidade-do-nadador/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-04 (achado A-04). Complementa DEC-C44 e DEC-L25; avança a L-32.

1. **400 m padrão:** 9:00 / 7:00 / 5:30 (DEC-L25).
2. **Oito subníveis dentro dos três níveis:** Iniciante 1–2, Intermediário 1–3, Avançado 1–2 e **Elite**. Regras gerais por nível; o subnível ajusta só o necessário. Intermediário 1 substitui o recém-intermediário (0,525); Intermediário 3 = intermediário experiente (DEC-C16).
3. **Pontos:** sem parar 0–6; há quanto tempo nada 0–3; **tempo 0–8** pelo **melhor** teste (50/100/200/400 m, qualquer estilo da tabela). Total 9 sem tempo, 17 com tempo.
4. **Subnível pelos pontos:** I1 < 20% · I2 20–35% · Int1 35–47% · Int2 47–59% · Int3 59–70% · Av1 70–85% · Av2 ≥ 85%. **Elite:** Avançado 2 + tempo de elite em alguma distância.
5. **Requisitos:**
   - Iniciante 2: nadar mais de 100 m sem parar.
   - Intermediário: nadar mais de 400 m sem parar; sem nenhum tempo, teto no Intermediário 3.
   - *(Alterado pelo usuário em 2026-12-05: teto pela distância sem parar — até 50 m → Iniciante 1; de 50 a 200 m
     → até Iniciante 2; de 200 a 400 m → até Intermediário 1; mais de 400 m → sem teto. O velocista sem teste segue
     a mesma tabela. O condicionamento continua por distância: quem não nada 400 m sem parar não faz o teste de 400 m.)*
   - Avançado: capacidade do intermediário + **teste**.
   - **Velocista (50 e 100 m):** com teste de 50 ou 100 m, chega a intermediário/avançado sem mínimo sem parar; sem teste, Iniciante 2 (salvo se nadar mais de 400 m sem parar). 200 m é meio-fundo (regra normal).
6. **Parado há mais de 6 meses:** desce **um subnível**. *(Ampliado pela DEC-L21: 6 meses a 1 ano −1; mais de 1 ano −2; piso no Iniciante 1.)*
7. **Subir de subnível:** indicadores de evolução (DEC-C15) ou teste novo; Avançado exige teste.
8. **Testes de 50/100/200 m** informados na anamnese e no registro de teste, ao lado do 400 m; o velocista é reconhecido pelo tempo ou pela prova-alvo (sem campo novo de "provas que nada").
9. **Piscina:** tabelas em piscina de 25 m. Para **classificar**, tempo de piscina de 50 m tem desconto de **2,5%**. Para **treinar** (ritmos, AC, saídas, tabela de percentuais) vale a piscina em que treina: teste 25 m → treino 50 m soma 2,5%; teste 50 m → treino 25 m desconta 2,5%.

**Tabelas de pontos (piscina de 25 m).** Fatores dos estilos estimados pela razão dos recordes da elite (de memória, não conferidos): borboleta 1,06 · costas 1,10 · peito 1,21 · medley 1,11. Revisar com dados reais.

| Estilo · distância | 0 pts | 2 pts | 4 pts | 6 pts | 8 pts | Elite |
|---|---|---|---|---|---|---|
| Crawl 50 m | ≥ 55" | 46"–55" | 37"–46" | 30"–37" | < 30" | < 26" |
| Crawl 100 m | ≥ 2:00 | 1:40–2:00 | 1:20–1:40 | 1:06–1:20 | < 1:06 | < 58" |
| Crawl 200 m | ≥ 4:15 | 3:35–4:15 | 2:50–3:35 | 2:20–2:50 | < 2:20 | < 2:05 |
| Crawl 400 m | ≥ 9:00 | 7:30–9:00 | 6:00–7:30 | 5:00–6:00 | < 5:00 | < 4:30 |
| Borboleta 50 m | ≥ 58" | 49"–58" | 39"–49" | 32"–39" | < 32" | < 28" |
| Borboleta 100 m | ≥ 2:07 | 1:46–2:07 | 1:25–1:46 | 1:10–1:25 | < 1:10 | < 1:01 |
| Borboleta 200 m | ≥ 4:30 | 3:48–4:30 | 3:00–3:48 | 2:28–3:00 | < 2:28 | < 2:12 |
| Costas 50 m | ≥ 1:01 | 51"–1:01 | 41"–51" | 33"–41" | < 33" | < 29" |
| Costas 100 m | ≥ 2:12 | 1:50–2:12 | 1:28–1:50 | 1:13–1:28 | < 1:13 | < 1:04 |
| Costas 200 m | ≥ 4:41 | 3:57–4:41 | 3:07–3:57 | 2:34–3:07 | < 2:34 | < 2:18 |
| Peito 50 m | ≥ 1:07 | 56"–1:07 | 45"–56" | 36"–45" | < 36" | < 31" |
| Peito 100 m | ≥ 2:25 | 2:01–2:25 | 1:37–2:01 | 1:20–1:37 | < 1:20 | < 1:10 |
| Peito 200 m | ≥ 5:09 | 4:20–5:09 | 3:26–4:20 | 2:49–3:26 | < 2:49 | < 2:31 |
| Medley 100 m (só 25 m) | ≥ 2:13 | 1:51–2:13 | 1:29–1:51 | 1:13–1:29 | < 1:13 | < 1:04 |
| Medley 200 m | ≥ 4:43 | 3:59–4:43 | 3:09–3:59 | 2:35–3:09 | < 2:35 | < 2:19 |
| Medley 400 m | ≥ 9:59 | 8:20–9:59 | 6:40–8:20 | 5:33–6:40 | < 5:33 | < 5:00 |

Borboleta, costas e peito não têm 400 m. Limites: o tempo exato do limite pertence à faixa de baixo (ex.: 1:06 crawl = 6 pts).

**Em aberto:** números de tempo no nível (DEC-C16); números dos indicadores de evolução (DEC-C15/C44); o que o Elite e cada subnível mudam no treino.

**Relação com o código atual:** DV-29.

---

### DEC-L05 · Proporção da Transição e limite do treino no Específico · `modelo-especifico/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-05 (achado E-09). Vale para a periodização Específica (DEC-C114).

1. **Transição do Específico:** 40% dos treinos em A3, 50% em A2, 10% em A1; nunca dois A3 seguidos (A2/A1 sempre depois de um A3).
2. **RP na Transição:** provas de 50 e 100 m → o A3 pode ter RP (exceção à L-15 "RP só na Realização"); acima de 100 m → A3 de verdade, sem RP.
3. **Limite do treino inteiro** (Transição e Realização):

| Prova | Fator | Limite | Folga de 25% |
|---|---|---|---|
| 50 m | 15× | 750 m | — |
| 100 m | 15× | 1.500 m | — |
| 200 m | 10× | 2.000 m | até 2.500 m |
| 400 m | 8× | 3.200 m | até 4.000 m |
| 750 m | 6× | 4.500 m | até 5.625 m |
| 800 m | 6× | 4.800 m | até 6.000 m |
| 1.500 m e acima de 1 km (águas abertas, triatlo) | 4× | 6.000 m (1.500) · 12.000 m (3 km)… | +25% |

4. **Folga de 25%** (provas a partir de 200 m): só quando a aula tem tempo sobrando **e** o atleta aguenta mais.
5. **Duas ou mais provas:** vale o limite da prova mais longa.
6. **Tempo que sobra** (50 e 100 m): um pouco de educativo, saída e virada; o treino pode terminar mais cedo.
7. **Teto:** o tempo de aula (DEC-L01) continua mandando; o limite é só o máximo. Na prática, a maioria dos atletas não chega a ele.

**Em aberto:** critério de "atleta que aguenta mais" (proposta: indicadores de evolução, DEC-C15); critérios de A1/A2/A3 do Específico (DEC-C116).

**Relação com o código atual:** DV-30.

---

### DEC-L16 · Teste ao refazer os treinos · `periodizacao-atr/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-16 (achado P-01). Aplica DEC-C01, C53, C54, C69 e DEC-L41.

1. **Um teste por preparação**, na passagem Acumulação → Transição (DEC-C53).
2. **Refazer os treinos** ("Continuar preparação atual", feedback, faltas) **nunca marca teste novo** se o teste daquela preparação já foi feito.
3. **Teste pendente** (falta ou inválido) continua pendente ao refazer, dentro das 2 tentativas em até 7 dias (DEC-C54).
4. **"Iniciar nova preparação"** traz um teste novo na próxima passagem Acumulação → Transição.

**Relação com o código atual:** DV-32.

---

### DEC-L17 · Menos de 3 semanas até a prova · `periodizacao-atr/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-17 (achado P-03). Vale para quem começa do zero ou abre uma preparação nova; quem já vem treinando segue a DEC-C03 (aproveita o histórico).

1. **6 a 12 dias:** o período inteiro em **Realização**, como hoje (ex.: 12 dias = R 12). Exceção ao máximo de 8 dias da R.
2. **13 a 20 dias:** **Acumulação curta + R 8**, como hoje (ex.: 18 dias = A 10 + R 8). Exceção ao mínimo de 14 dias da A.
3. **Menos de 6 dias:** só uma **Realização curta, de polimento** (ex.: 4 dias = R 4).
4. **Aviso:** sempre que faltarem **menos de 21 dias**, mostrar ao atleta "Tempo curto: a preparação será reduzida."

**Relação com o código atual:** itens 1 e 2 já são o comportamento atual (P-03). DV-34 (aviso) e DV-35 (menos de 6 dias, comportamento atual não documentado).

---

### DEC-L18 · Fim da periodização, por objetivo · `periodizacao-atr/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-18 (achado P-06). Aplica DEC-C71, C76, C77, C78; complementa DEC-L12 (saúde sem fases).

1. **Competição sem data:** DEC-C76 (Acumulação predominante com estímulos de Transição; nunca Realização). Com a data, monta o ATR normal.
2. **Competição, depois da prova alvo:** semana de recuperação (DEC-C77). Depois, o app pergunta: nova competição ou treinar sem prova. Até a resposta, segue em Acumulação. Refazer os treinos não recomeça o ATR (DEC-C01, DEC-L16).
3. **Condicionamento:** como hoje, 8 semanas A-T-R (quem nada < 400 m sem parar fica na Acumulação). No fim, aviso "periodização concluída"; **sem treinos novos até o atleta confirmar** o próximo bloco.
4. **Misto (condicionamento + saúde):** blocos de 8 semanas **A 28 + T 21 + recuperação 7**, sem Realização; volta à Acumulação, sem fim. Dias de saúde seguem normais, inclusive na semana de recuperação. Próximo bloco gerado sozinho.
5. **Saúde / emagrecimento:** sem fases (DEC-L12), em blocos de 8 semanas gerados sozinhos, sem fim.
6. **Cada bloco de 8 semanas conta como periodização:** no fim, o app avalia a evolução pelos indicadores (DEC-C07, C08) e ajusta os estímulos do próximo bloco (DEC-C78), sem zerar a progressão. A avaliação opcional da DEC-C71 continua; o questionário pós-competição (DEC-C111) só para quem competiu.

> ⚠️ **Futuro:** saúde e emagrecimento serão separados em objetivos distintos (com treino e regras próprias). Por enquanto, continuam juntos.

**Relação com o código atual:** DV-36 a DV-40.

---

### DEC-L20 · Montagem do ATR: etapas, dias e volumes · `periodizacao-atr/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-20. Aplica DEC-C04 (ajustada), C05 (com exceção), C23, DEC-L04 (subníveis), DEC-L17 (menos de 21 dias). Montagem continua de trás para frente, a partir da prova.

**L20.1 · Realização:** uma só, colada na prova, **8 dias** (ajusta a DEC-C04). Volume da principal termina em **~50% da Acumulação** (DEC-C23; hoje 85% → 60%).

**L20.2 · Acumulação:**
1. Até **45 dias por ciclo**, dividida em **A1 + A2** em todos os níveis (ex.: 45 = A1 23 + A2 22). **Nunca mais de 2 etapas iguais seguidas.**
2. **Prioridade:** na dúvida, a Transição encolhe e a Acumulação fica cheia.
3. **Primeira Acumulação do atleta ≥ 21 dias.** Se ficar menor, recebe dias das outras Acumulações, tirados **em partes iguais** de todas. Ex. (52 semanas): A 19 · T 7 · A 45 … → A 21 · T 7 · A 43 …

**L20.3 · Transição, pela distância da prova** (contando a partir da Realização):

| Transição | Dias | Recuperação depois |
|---|---|---|
| 1ª e 2ª | 21 | 7 dias |
| 3ª e 4ª | 14 | 7 dias |
| 5ª em diante | 7 | nenhuma (emenda) |

A Transição de 30 dias sai. Exemplos (4x/sem): avançado 20 semanas = A 31 · T 21 · Rec 7 · A 45 · T 21 · Rec 7 · R 8; 52 semanas = A 21 · T 7 · A 43 · T 7 · A 45 · T 14 · Rec 7 · A 45 · T 14 · Rec 7 · A 45 · T 21 · Rec 7 · A 45 · T 21 · Rec 7 · R 8 (com o ajuste da L20.2.3).

**L20.4 · Semana de recuperação:**
1. 7 dias depois de cada Transição de 14 ou 21.
2. **Antes da Realização, só para quem treina > 3x por semana** (mantida; exceção à DEC-C05).
3. Até o **Intermediário 2**: como hoje (só ritmo leve, sem velocidade, 60% do volume).
4. **Intermediário 3, Avançado 1–2 e Elite:** acrescenta velocidade curta (4–6 × 12,5 ou 25 m, descanso completo), que **não conta como A3**; a proibição de A3 da semana continua.

**L20.5 · Sobra que não fecha um ciclo completo:**
1. **Iniciante:** tudo vai para a Acumulação (ex.: 121 dias = A1 43 · A2 42 · T 21 · Rec 7 · R 8).
2. **Intermediário e avançado:** a Transição do novo ciclo encolhe (21 → 14 → 7) até caber, com Acumulação ≥ 21 (ex.: 121 dias = A 21 · T 14 · Rec 7 · A 43 · T 21 · Rec 7 · R 8).
3. Sobra **menor que 28 dias** (não cabe T 7 + A 21): vai inteira para a primeira Acumulação.

> ⚠️ **Aviso:** nesses casos a Acumulação pode passar de 45 dias (ex.: ciclo fechado e sobra de 10 a 15 dias → A 55 a 60). É intencional.

**L20.6 · Preparações curtas (padrões):**

| Dias até a prova | Nível | Modelo |
|---|---|---|
| < 21 | todos | DEC-L17 |
| 21 a 42 | com bagagem (L20.7) | T + R 8 (ex.: 30 dias = T 22 · R 8) |
| 21 a 42 | sem bagagem | A + R 8 (ex.: 30 dias = A 22 · R 8) |
| 43 a 44 | todos | A 21 · T 14 · R 8 (sem recuperação) |
| 45 a 59 | Intermediário 3, Avançado, Elite | A 21 · T 21 · Rec 7 · R 8 (57) |
| 45 a 59 | Iniciante, Intermediário 1 e 2 | A 28 · T 14 · Rec 7 · R 8 (57) |

1. **Excedente** vai para a Acumulação (ex.: avançado 59 dias = A 23 · T 21 · Rec 7 · R 8).
2. **Falta de dias (45 a 56):** a recuperação encolhe primeiro; abaixo de 3 dias, sai (ex.: 53 = Rec 3; 50 = sem recuperação).
3. **Ainda falta (45 a 49):**
   - **Iniciante, Intermediário 1 e 2:** a Transição encolhe, a Acumulação fica (ex.: iniciante 45 = A 28 · T 9 · R 8).
   - **Intermediário 3:** divide a redução entre A e T, com a Acumulação parando em 21 (ex.: 45 = A 21 · T 16 · R 8).
   - **Avançado:** divide a redução entre A e T; aqui a Acumulação pode ficar abaixo de 21 (ex.: 45 = A 19 · T 18 · R 8). Exceção à L20.2.3, só para o avançado.
4. O modelo T1 15 · Rec · T2 15 · R, discutido, **foi descartado**.

**L20.7 · Bagagem:** pelo menos **2 periodizações completas no app** (A, T e R), com indicadores bons e sem parada longa desde então.

**L20.8 · Descanso extra (+10 s) do A1:**
1. Só no **primeiro A1 da periodização**, e só quando: primeira periodização do atleta; volta depois de **mais de 6 meses** parado (DEC-L04); ou **problema de saúde** (lesão ou doença na anamnese, ou "sim" no PAR-Q, DEC-L37).
2. Os demais A1 ficam iguais ao A2; só muda o nome.
3. **Ampliado pela DEC-L21 (mescla com a DEC-C98):** também ganham os +10 s: **Iniciante 1 e 2** no primeiro A1 de **toda** periodização; **Intermediário 1 recém-promovido** no primeiro A1 da primeira periodização depois da promoção; **atleta em readaptação** (qualquer nível) em **toda etapa de Acumulação** enquanto ela durar.

**Relação com o código atual:** DV-41 a DV-46.

---

### DEC-L21 · Readaptação de quem ficou parado · `perfil-e-capacidade-do-nadador/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-21 (achados A-01, A-02). Aplica DEC-C35, C36, C63, C66, C67; amplia DEC-L04 item 6; mescla DEC-C98 com DEC-L20 L20.8.

1. **Tempo parado (anamnese, com novas opções):**

| Parado há | Efeito |
|---|---|
| menos de 1 mês | nenhum |
| 1 a 3 meses / 4 a 6 meses | readaptação |
| 6 meses a 1 ano | readaptação + **−1 subnível** |
| 1 a 2 anos / mais de 2 anos | readaptação + **−2 subníveis** |

   **Piso:** a descida para no **Iniciante 1**. Ex.: Avançado 2 parado 18 meses → Intermediário 3; Iniciante 2 parado 18 meses → Iniciante 1.
2. **Início:** conta do **primeiro treino depois da volta**; o app guarda a **data** da resposta (hoje a resposta não tem data, A-01).
3. **Fim:** o app confere **a cada treino concluído com feedback** se a readaptação terminou (DEC-C67: sustenta a carga do nível em vários treinos seguidos). Terminou → os +10 s saem a partir do treino seguinte e a carga volta ao normal de forma gradual (DEC-C63). Pelas faltas, o gatilho continua o da DEC-C36 (mais de 2 semanas).
4. **Subnível perdido:** volta pelos indicadores ou por teste (DEC-L04), **sem prazo automático**; conferido à parte da readaptação.
5. **Estilos na volta:** quem volta de **1 mês ou mais** recebe a progressão gradual da DEC-L15 · L15.10 item 5 (borboleta, costas e peito começando em 25/50 m, subindo pelos indicadores da DEC-C15), contada da volta, em todos os níveis. **Substitui** a adaptação atual da borboleta do avançado (30/60 dias).
6. **+10 s na Acumulação:** ver DEC-L20 L20.8 item 3 (readaptação: toda Acumulação enquanto durar).

**Relação com o código atual:** DV-47 a DV-50.

---

### DEC-L27 · Descanso entre repetições do iniciante e do Intermediário 1 · `regras-de-montagem/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-27 (achado M-07). Aplica DEC-C21; soma com DEC-L20 L20.8 e DEC-L21.

1. **Base por distância** (tabela `descansos.iniciante`, meio da faixa): 50 m 32 s · 100 m 35 s · 200 m 50 s · 400 m 60 s · 800 m 120 s (distâncias fora da tabela ficam entre as vizinhas).
2. **Iniciante 1 e 2:** base + acréscimo por intensidade: **A1 +0 · A2 +5 s · A3 +10 s**. Ex.: 8 × 50 A3 = 42 s; 2 × 200 A3 = 60 s.
3. **Intermediário 1:** só a base por distância, **sem acréscimo** por intensidade. Ex.: 8 × 50 A3 = 32 s.
4. Os **+10 s** da L20.8 / L21, quando valem, somam por cima (ex.: iniciante, 4 × 100 A1 no 1º A1 = 45 s).
5. **Tempo estimado e card usam o mesmo descanso:** vale a conta do app; o card mostra o descanso usado no cálculo.
6. Mantidos como hoje: descanso mínimo de 20/25/30 s para quem nada até 400 m sem parar; Realização ×1,35; demais níveis pela tabela por distância.

**Relação com o código atual:** DV-51.

---

### DEC-L28 · Aula com duas séries principais · `regras-de-montagem/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-28 (achados M-15, DT-02). Reformula a DEC-C22; aplica DEC-L01 (10/10/5/60/10/5, em metros) e DEC-C50.

1. **Quando:** só **intermediário e avançado**, em aulas **acima de 75 min** (na prática, 90 e 120 min). Iniciante: sempre uma principal.
2. **Prioridade:** a **principal 2 tem a mesma prioridade da principal 1** (reformula a DEC-C22, que a deixava "se houver tempo").
3. **Outras partes:** recebem a sua % **da aula real** (DEC-L01), sem encolher por haver duas principais.
4. **Principais dividem os 60%:** padrão **2/3 e 1/3**; a principal 1 fica entre **50% e 70%** do volume das principais, variando entre os treinos (DEC-C50); a principal 2 tem **mínimo de 400 m** (abaixo disso, uma principal só com todo o volume); múltiplos de 50 m, sobra ou falta na principal 1.
5. **Exemplo** (aula de 90 min, 4.500 m, principais 2.700 m): aquecimento 450 · velocidade 450 · solto 250 · **P1 1.800** · perna 450 · **P2 900** · soltura 250. Variações: 50/50 = 1.350 + 1.350; 70/30 = 1.900 + 800.
6. **Sorteio da maior** *(acrescentado em 2026-11-29)*: a cada treino, o app sorteia (50% cada) **qual principal fica com a fatia maior** (50–70%); a outra fica com o resto, respeitando o mínimo de 400 m. Ex.: P1 900 · P2 1.800. A sobra ou falta do arredondamento vai para a principal sorteada como maior.

**Relação com o código atual:** DV-52.

---

### DEC-L29 · Treino concluído sem nota · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-29 (achado F-01). Aplica DEC-C40, C71.

1. **Lista de vários treinos sem resposta** (`PendingTrainings`, ao abrir o app): cada "Fiz" pede a **nota de dificuldade (1–10) com um toque, opcional**; o motivo só aparece se a nota for alta, como no "Concluir treino". (O caso de um treino só já abre as perguntas de "Concluir treino" e não muda.)
2. **Treino concluído sem nota não trava o ajuste:** o app o **pula** e usa os **3 últimos treinos com nota dos últimos 21 dias** (mesmo prazo de `faltas.perguntarDosUltimosDias`).
3. **Menos de 3 notas em 21 dias:** a carga não muda; espera novas notas.

**Relação com o código atual:** DV-53.

---

### DEC-L30 · Treino sem resposta e regra de faltas · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-30 (achados F-04, F-05, C-08). Aplica DEC-C36; liga à DEC-L29.

1. **Sem resposta = falta provisória**, com a **mesma definição** na regra de faltas, no Resumo do Desempenho e na "sequência sem falhar". Se o atleta marcar "Fiz" dentro do prazo, deixa de ser falta.
2. **Prazo:** o app pergunta por **21 dias** (como hoje e como na DEC-L29); depois, a falta provisória vira **definitiva**.
3. **Até 3 treinos por semana:** regra atual mantida (iniciante e intermediário: mais de 3 faltas seguidas → 2 próximos treinos mais leves, um degrau; avançado: 3+ dias sem treinar → 1º treino da volta sem A3).
4. **4 ou mais treinos por semana:** iniciante e intermediário: **mais de 4 faltas seguidas** → 2 próximos treinos mais leves; avançado: a mesma regra dos dias sem treinar.
5. **Todos:** mais de **2 semanas sem continuidade** disparam a avaliação de readaptação (DEC-C36, DEC-L21).

**Relação com o código atual:** DV-54.

---

### DEC-L31 · O que sobrevive quando o app refaz os treinos · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-31 (achados F-06, F-07, G-01, F-08). Aplica DEC-C01, C61, C62; complementa DEC-L46.

1. **Alívio por faltas** vira **adaptação temporária** (DEC-C61), válida para os **2 próximos treinos feitos**, e **sobrevive** a qualquer regeneração ("Gerar treinos", feedback, troca de modelo, nado contínuo).
2. **Feedback** muda só o **volume/carga dos treinos futuros**, mantendo as mesmas séries já sorteadas (ex.: 8 × 100 → 7 × 100). Não sorteia tudo de novo.
3. **Carga guardada = só a carga do atleta.** O volume da etapa e a redução da prova secundária (A/B, 7 dias antes, até −12,5%) são aplicados **uma vez**, em cada treino, na hora de montar. Corrige: (a) o encolhimento a cada regeneração (ex.: Transição 0,85 → 0,72 → 0,61); (b) a redução da prova secundária que ficava "grudada" depois da prova.
4. **Agendamento à mão sai do servidor** (`planned: true` em `POST /api/trainings`, sobra da primeira versão, sem tela). O **`seed`** passa a criar os treinos de exemplo **pelo próprio gerador**.

**Relação com o código atual:** DV-55 a DV-58.

---

### DEC-L32 · Testes de 50, 100, 200 e 400 m nos ritmos · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-32 (achados F-09, M-06). Aplica DEC-C09, C49, C52, C53, C54, C63, C85; complementa DEC-L04, DEC-L25, DEC-L26.

1. **Teste real sempre primeiro:** havendo ritmo pela DEC-L25, ele vale. **Séries aeróbicas** usam o **400 m** (A1 = 400 ÷ 4, DEC-L25 item 3). **Séries com AC** usam o teste **da mesma distância do tiro** (DEC-L25 item 4, DEC-L26).
2. **Estimativa das distâncias sem teste**, a partir do teste real mais próximo:

| Estimar | Avançado e Elite | Iniciante e intermediário |
|---|---|---|
| 100 m ← 50 m | 50 × 2 + 5" | 50 × 2 + 10" |
| 200 m ← 100 m | 100 × 2 + 10" | 100 × 2 + 20" |
| 400 m ← 200 m | 200 × 2 + 20" | 200 × 2 + 40" |
| 100 m ← 200 m | (200 − 10") ÷ 2 | (200 − 20") ÷ 2 |
| 50 m ← 100 m | (100 − 5") ÷ 2 | (100 − 10") ÷ 2 |

   - Do 400 m **não se estima para baixo** (já tem regra própria: DEC-L25 item 3 e DEC-L26).
   - Teste novo → estimativa nova a partir dele. Ex.: avançado só com 200 m em 2:20 → 100 = 1:05, 50 = 30", 400 = 5:00 (A1 1:15/100); iniciante só com 50 m em 45" → 100 = 1:40, 200 = 3:40, 400 = 8:00.
   - A estimativa é **ponto de partida**: PSE planejada × realizada e feedback ajustam os ritmos (DEC-C40, DEC-L25 item 6).
3. **Testes aceitos no registro:** só **50, 100, 200 e 400 m** (saem 25, 800 e 1.500 m; DEC-C53).
4. **Discrepância do teste em relação ao esperado** (DEC-C52):

| Objetivo | Limite | Acima dele |
|---|---|---|
| Competição | **3,3%** (ex.: 400 m esperado 6:00 → fora de 5:48–6:12) | revê a carga e reavalia a meta da prova |
| Condicionamento, saúde e emagrecimento | **5%** (ex.: 8:00 → fora de 7:36–8:24) | revê a carga e ajusta as velocidades de nado |

   A revisão é **progressiva**, em passos pequenos, conferindo a PSE a cada treino (DEC-C49, C63, C85), em todos os objetivos; nunca muda o nível sozinha. Os ritmos sempre se atualizam pelo teste novo (DEC-L25 item 7).
5. **Mantidos:** progressão de volume do atleta em condicionamento (principal de 70% a 100%, +2% por treino, sem teste) e da saúde (nado contínuo crescendo até o alvo do nível).

**Relação com o código atual:** DV-59, DV-60.

---

### DEC-L39 · Trocar a prova alvo pelo calendário · `competicoes-e-preparacoes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-39 (achado U-03). Aplica DEC-C01, C02, C03, C69, C74, DEC-L16, DEC-L43.

1. **"Tornar prova alvo"** abre a mesma escolha da DEC-C01:
   - **Continuar preparação atual:** mantém o ATR e só recalcula os treinos futuros para a nova data (DEC-C02, C03, C74), sem reiniciar.
   - **Iniciar nova preparação:** recomeça o ATR, com teste novo.
2. **Modelo (Geral/Específico):** mantém o atual; a tela mostra qual é e permite trocar. Nunca volta ao Geral sem aviso.
3. **Teste:** segue a DEC-L16 (mesma preparação → mantém o teste feito ou pendente; nova preparação → teste novo).

**Relação com o código atual:** DV-61.

---

### DEC-L42 · Histórico dos treinos substituídos · `execucao-feedback-e-testes/`

> Aprovada pelo usuário em 2026-11-29. Fecha a L-42 (achados D-05, F-08). Aplica DEC-C70, C71; liga à DEC-L31 e DEC-L41.

1. **Ao refazer os treinos**, guarda o **planejamento original** de cada periodização (como gerado no 1º dia) + o **registro de alterações** (data, motivo, o que mudou; ex.: "12/03 · feedback pesado em 3 treinos · principal −10%"). As versões intermediárias não são guardadas (pela DEC-L31 elas só diferem em parâmetros, que o registro já cobre).
2. **Treinos concluídos** (com nota e feedback) nunca são apagados.
3. **Por periodização:** a atual e todas as anteriores (situação ativa/encerrada/substituída, DEC-L41); alimenta a avaliação de fim de periodização e a comparação entre periodizações (DEC-C71).
4. **Quem vê:** o **atleta**, numa tela simples "o que mudou no seu planejamento" (lista de alterações + original × atual), para acompanhar a evolução; o **admin** no suporte (DEC-L45).
5. **Reverter** usa os parâmetros anteriores, sem copiar treinos antigos (DEC-C70).
6. **Armazenamento:** cerca de 2× o tamanho de uma preparação (original + atual), em vez de uma cópia a cada regeneração.

**Relação com o código atual:** DV-62.

---

### DEC-L12 · Dia de saúde e proibições de A3 · `treino-de-saude/`

**Pergunta original (L-12):** um dia de saúde deve seguir as proibições de A3 (etapa e recuperação), ou "sem fases" quer dizer sem essas regras também? Achados: S-02, G-07.

**Decisão (aprovada):**
1. Treinos de Saúde não possuem fases ATR próprias.
2. Mesmo sem fases próprias, respeitam as restrições e a recuperação do planejamento geral.
3. Os estímulos de Saúde são classificados como A1, A2 ou A3, para que sua carga/intensidade entre na recuperação.
4. Não gerar A3 em treino de Saúde quando isso comprometer um treino A3 planejado para o dia seguinte ou contrariar a restrição do estágio do planejamento geral.
5. O treino de Saúde pode substituir a série principal do planejamento geral por uma ou duas séries da biblioteca de Saúde; a integração respeita a carga e a recuperação do planejamento geral.

**Relação com o código atual:** S-02 registra o oposto (dia de saúde na etapa `acumulacao2`, `semA3: true`, recebe séries A3 e bloqueia o A3 do dia seguinte). Ver divergência DV-01.

---

### DEC-L14 · Viradas passo a passo · `tecnica-e-educativos/`

**Pergunta original (L-14):** as viradas passo a passo ficam fora de propósito e por tempo indeterminado? Achado: T-02.

**Decisão (aprovada):**
1. As sequências de virada permanecem cadastradas, mas desativadas no aplicativo.
2. **Pré-requisito para ativar:** gravar vídeos demonstrativos dos passos.
3. Depois de ativadas, podem ser oferecidas a alunos de condicionamento, saúde e emagrecimento, e a atletas iniciantes/intermediários quando necessário.
4. Não são obrigatórias para todos: quem já domina a habilidade pode não precisar delas.

**Relação com o código atual:** coerente. As 8 sequências (66 passos) são carregadas e descartadas (`conteudosFora`, achado T-02). Nenhuma mudança enquanto os vídeos não existirem. A consequência do T-02 para o iniciante (após as 3 saídas, só educativos comuns no foco do dia) **não** foi decidida aqui.

---

### DEC-L15 · Séries do Específico/Saúde e regras de RP · `modelo-especifico/`

**Pergunta original (L-15):** a origem metodológica das 71 séries do Específico, das 69 da Saúde e dos fatores de descanso e volume em RP.

**Status:** aprovada em 2026-11-29 (L15.10), com dois pontos em aberto: séries de resistência de velocidade de 100 a 1.500 m e consolidação final de coerência.

#### L15.1 · Escopo
1. A periodização **Geral permanece exatamente como está** em relação às mudanças desta lacuna (L-15): regras, fatores, séries e funcionamento. (Corrige e substitui decisão anterior de aplicar a nova metodologia ao Geral.) Esclarecido em 2026-11-28: **não** impede mudanças no Geral vindas de outras lacunas (ex.: DEC-L01).
2. As mudanças valem para a periodização **Específica**.
3. Fracionamento do RP: cada tiro individual em RP tem distância **menor** que a distância total da prova; nenhum tiro pode igualar ou superar a distância da prova.
4. O fracionamento não implica compartilhar com o Geral a estrutura de volume, descanso, intervalo ou progressão.

#### L15.2 · Origem das séries existentes
1. As 71 séries do Específico e as 69 da Saúde foram criadas pelo Claude tendo a biblioteca original do usuário como referência. **Não são metodologia aprovada** por si só; várias não correspondem ao método pretendido.
2. Séries com `?m` são séries por tempo, não distâncias incompletas.
3. A2 com 10–15 s de descanso só serve para atletas avançados em contexto Específico; não generalizar.
4. Na Saúde, séries A2 têm descanso de 20–30 s.
5. Séries A2 da biblioteca de Saúde não geram A3; A3 só pode aparecer em bloco de velocidade previsto e respeitando a recuperação (ver DEC-L12).
6. O RP deve ser compatível com a prova-alvo (ex.: 800 m em RP não é prescrição genérica para provas curtas; pode servir a 1500 m ou águas abertas, conforme o objetivo).

#### L15.3 · Séries mantidas (15)
Ficam selecionadas; as demais séries criadas pelo Claude ficam fora da seleção aprovada. Novas séries podem ser criadas (pelo usuário ou com auxílio do Claude) desde que respeitem os parâmetros e sejam validadas. Não reabrir a seleção sem motivo novo.

| Biblioteca | ID | Série | Descanso |
|---|---|---|---|
| Específico | `e50-t-a2-8x50` | 8×50 m A2 | 20 s |
| Específico | `e50-t-a2-3x100` | 3×100 m A2 | 20 s |
| Específico | `e100-t-a2-6x100` | 6×100 m A2 | 20 s |
| Específico | `e200-t-a2-4x200` | 4×200 m A2 | 20 s |
| Específico | `e200-t-a2-3x300` | 3×300 m A2 | 30 s |
| Específico | `e400-t-a2-4x300` | 4×300 m A2 | 30 s |
| Saúde | `si-int-2x3x25` | 2×(3×25 m) | 30 s |
| Saúde | `sm-fart-3x200` | 3×200 m A1/A2 | 30 s |
| Saúde | `sm-fart-400` | 400 m A1/A2 | 30 s |
| Saúde | `sm-tempo-3x3` | 3×3 min A2 | 30 s |
| Saúde | `sm-mat-6x75pe` | 6×75 m A2 | 20 s |
| Saúde | `sm-piramide` | 50+100+150+100+50 m A2 | 20 s |
| Saúde | `sa-ext-6x200pe` | 6×200 m A2 | 20 s |
| Saúde | `sa-tempo-3x3` | 3×3 min A2 | 30 s |
| Saúde | `sa-piramide` | 100+200+300+200+100 m A1/A2 | 20 s |

Conferência em 2026-11-28 (só leitura): os 15 IDs existem em `server/especifico/series.json` e `server/saude/series.json`, com os descansos acima. Contagens 71/69 conferem.

#### L15.4 · Definição e uso do RP
1. RP é calculado diretamente do tempo-meta do atleta (ex.: meta de 1:00 nos 100 m crawl → 30 s/50 m).
2. RP é usado **somente na Realização**, nunca na Transição. *(Exceção aprovada em 2026-11-29, DEC-L05: provas de 50 e 100 m podem ter RP na Transição.)*
3. Sem progressão automática de RP ao longo da Realização.
4. Na passagem da Acumulação para a Transição, o atleta faz o teste planejado. Se o resultado estiver muito distante da meta, o NeWave **recomenda** reconsiderar a meta; não a altera automaticamente.
5. A viabilidade considera em conjunto: resultado atual do teste, histórico, taxa demonstrada de evolução, nível atual (peso maior em provas longas), regularidade, resposta aos estímulos e tempo até a competição.
6. Classificação da meta: compatível, desafiadora ou pouco compatível. Se pouco compatível, recomendar ajuste; a decisão final é do atleta.
7. Após a avaliação, o RP da Realização sai direto da meta escolhida; sem ritmo intermediário automático.
8. RP = 100% do esforço/ritmo necessário para a meta. Descansos preservam a qualidade dos tiros.

> Não definido aqui: **qual** é o "teste planejado" (ver L-16 e L-32, abertas).

#### L15.5 · Descanso entre tiros em RP
Razão esforço:descanso. Ex.: avançado, prova de 200 m, tiro de 100 m em 2 min → 6 min de descanso. Parâmetros iniciais, ajustáveis. Referem-se ao descanso **entre tiros**, não ao intervalo entre blocos.

**Provas de 50, 100 e 200 m**

| Tiro | Iniciante/intermediário | Avançado |
|---|---:|---:|
| 50 m | 3:1 | 2:1 |
| 100 m | 4:1 | 3:1 |
| 150 m | 5:1 a 6:1 | 4:1 |

**Provas de 400 m** (distâncias dobradas, mesmas razões; só para 400 m, não estender a 800/1500 m)

| Tiro | Iniciante/intermediário | Avançado |
|---|---:|---:|
| 100 m | 3:1 | 2:1 |
| 200 m | 4:1 | 3:1 |
| 300 m | 5:1 a 6:1 | 4:1 |

**Provas de 800 e 1500 m** (qualquer nível)

| Tiro | Descanso |
|---|---:|
| até 100 m | 1 min |
| > 100 até 200 m | 2 min |
| > 200 até 400 m | 3 min |
| > 400 m | 4 min |

#### L15.6 · Volume da série principal em RP na Realização
1. Referência geral: até 2× a distância da prova.
2. 50 e 100 m: usar o limite superior em cada treino de Realização, exceto reduções planejadas 1–2 dias antes da competição (taper).
3. 50 e 100 m: exceção (não padrão) de até 50% acima de 2×, ou seja, até 3× (150 m na prova de 50; 300 m na de 100).
4. 200 e 400 m: até 2× no início da Realização; depois de 2–3 dias, 75% (300 m na de 200; 600 m na de 400).
5. 800 e 1500 m: lógica equivalente, se houver tempo suficiente na Realização.
6. O volume é definido pela distância da prova, não reduzido automaticamente pelo nível. A capacidade individual influencia execução, qualidade e descanso.
7. O volume total pode superar a distância da prova; cada tiro, não (L15.1-3).
8. Exemplos (não prescrições universais), prova de 100 m: 2×75 m RP com mais de 5 min entre tiros; 3×50 m com cerca de 2 min ou um pouco mais; 2 blocos de (2×50 m), cerca de 2 min entre tiros e 5 min entre blocos.

> Não confundir com o `limiteDaProva` (15×/10× o treino inteiro), que é tema da **L-05**, aberta.

#### L15.7 · Velocidade complementar
1. 50/100 m: a velocidade normalmente já está na série principal de RP; não criar bloco separado automaticamente.
2. 200/400/800/1500 m e outras: pode haver velocidade complementar, se o atleta precisar.
3. A decisão considera necessidades, provas e estilos do atleta (ex.: 50 m crawl + 400 m crawl → velocidade voltada aos 50 m na Acumulação/Transição, enquanto a principal trabalha 400 m; 50 m borboleta + 400 m crawl → considerar borboleta na velocidade).
4. Essa lógica de estímulo complementar na Acumulação e na Transição é distinta da lógica da Realização.
5. Distinguir resistência de velocidade (Transição) de tiros curtos de velocidade.
6. Tiros de 35 m são possibilidades, não regra: prova de 50 m, 1–2×35 m (ex.: 2×35 m com 3 min); prova de 100 m, 2×35 m com 20 s.

> Não é decisão sobre a regra `outrasProvas` (40% na Transição) nem sobre a **L-39**.

#### L15.8 · Parâmetros antigos do código: referência, não aprovação
`server/especifico/regras.json` (cópia local, modificada em 2026-11-24, igual ao snapshot ZIP de 2026-11-26 descrito no registro) contém: `volumeMaximo` por prova; fatores genéricos de descanso (3; 1,5; 0,8; 0,5; 0,25; 0,15); descanso mínimo 15 s e máximo 180 s; aumento de 50% no descanso e no intervalo em RP; intervalo mínimo de 120 s entre blocos; fracionadas até 400 m, em 1–3 blocos, tiro mínimo de 1/8 da prova e 25 m; RP na Transição. **São retrato do código, não metodologia do usuário.** A cópia local não prova o estado do GitHub.

#### L15.9 · Ainda aberto na L-15
- Intervalo entre blocos de RP: separar do descanso entre tiros e fechar o critério de cálculo.
- Parâmetros A1/A2/A3, volumes, descansos e organização dos estímulos Específicos fora das regras de RP (sobrepõe a **L-05**).
- Quais fatores antigos não relacionados ao RP continuam válidos. Não substituir A1/A2/A3 nem regras da Transição por inferência.
- Validação documental de coerência das novas regras antes de implementar.

> **Atualização 2026-11-29:** os três primeiros itens foram fechados na L15.10 e na DEC-L05.

#### L15.10 · Fechamento (aprovado pelo usuário em 2026-11-29)
1. **Intervalo entre blocos de RP**, pela distância do tiro: 25 m → 3 min · 50 m → 5 min · 75 m → 5 min · 100 m → 6 min · 150 m → 7 min · 200 m ou mais → 10 min. Blocos com tiros de 200 m ou mais só em provas de 800 m ou mais; até 400 m, esses tiros ficam em bloco único.
2. **A1/A2/A3 do Específico:** mesma regra do Geral (DEC-L25); RP e máx continuam pela meta (máx = RP × 0,95). Saem os fatores 1,20 / 1,10 / 1,03 sobre o teste (sem origem documentada). Conferir com o `stress` na implementação (DEC-L46).
3. **Viabilidade da meta (1ª versão):** melhora necessária por semana (teste atual × meta × semanas até a prova): até 0,25% compatível · 0,25–0,5% desafiadora · acima de 0,5% pouco compatível. Os outros parâmetros da DEC-C105 entram depois como ajustes. Números estimados, a revisar.
4. **Resistência de velocidade** (Transição, conta como A3): 50 m → 35 m A3 + 25 m forte, ou 2×15 m A3 (com ou sem paraquedas) + 25 m forte sem material. Acima de 100 m, A3 de verdade (sem RP). Séries de 100 a 1.500 m: o usuário monta depois.
5. **Estilos (borboleta, costas e peito):** sem histórico de periodizações e sem teste do estilo, começam em 25 m (iniciante) ou 50 m (intermediário/avançado) e sobem aos poucos pelos indicadores (DEC-C15) até a distância da série; com histórico ou teste, começam na distância compatível. **Teto da borboleta:** 50 m (iniciante), 100 m (intermediário), 200 m (avançado e Elite). Costas e peito sem teto próprio (valem a série e o que nada sem parar). Crawl fora (estilo-base). Tiros em RP sempre menores que a prova. *(Corrigido pelo usuário em 2026-11-29.)* **Acrescentado pelo usuário em 2026-11-29:** borboleta acima de 100 m (os 200 m do avançado) **só para quem tem prova de borboleta** (prova alvo ou outra prova importante); sem prova, a borboleta fica em até 100 m, **exceto no avançado com pé de pato**: 150 e 200 m de borboleta com pé de pato; depois de **nota até 6 em 2 treinos seguidos** desse estímulo, pode vir sem pé de pato; se a análise do feedback (3 seguidos pesados) pegar esse estímulo sem pé de pato, volta o pé de pato.
6. **Revezamento na Transição:** prova principal 65%, outras provas 35% (antes 60/40); Realização só a prova alvo.
7. **L15.4.2** ganha a exceção da DEC-L05: RP na Transição para provas de 50 e 100 m.
8. **Recuperação do RP:** RP **acima da metade** do volume de RP da prova (DEC-C107) → **72 h** sem RP, máx ou A3 (treinos em A1/A2). RP até a metade e máx → como o A3, 24–48 h (DEC-C86). Ex.: prova de 100 m (RP até 200 m): 4×25 RP → 24–48 h; 6×25 RP → 72 h. Na Realização (6–8 dias) cabem 2–3 treinos com RP longo. *(Acrescentado em 2026-11-29.)*

**Em aberto:** séries de resistência de velocidade de 100 a 1.500 m; consolidação final de coerência. **Relação com o código atual:** DV-31.

## 3B. Decisões recuperadas das conversas com o ChatGPT (partes 5 a 11)

> Fonte: conversas "Usar Reversa no projeto" (5) a (11), lidas por link de compartilhamento em 2026-11-28. Registradas por instrução expressa do usuário em 2026-11-28 ("tudo que eu falei para aprovar, concordo, sim… atualize no projeto"). Só entram aqui os pontos em que o usuário concordou; sugestões do ChatGPT sem concordância ficaram de fora. A numeração "Decisão 01…" do ChatGPT **não** corresponde a L-01…; o mapeamento para lacunas está na coluna "Lacuna".
> Status: **Aprovada** = concordância do usuário; **Aberta** = ponto que a própria conversa deixou sem resposta.

### Periodização ATR

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C01 | **Regerar treinos.** Ao gerar de novo durante uma preparação, o atleta escolhe: **Continuar preparação atual** (padrão: preserva preparação, datas, fase ATR, progressão e histórico; não reinicia a Acumulação; recalcula só os treinos futuros com os dados novos, redistribuindo volume e estímulos dentro da fase atual) ou **Iniciar nova preparação** (cria preparação nova e recalcula o ATR do início). | **L-19, L-38** (resolvidas); achados P-09, U-01, U-02, U-04, U-05, D-03, D-05 |
| DEC-C02 | **Competição adiada.** Preservar histórico e continuidade; recalcular o período futuro pela nova data; acrescentar novos ciclos de Acumulação quando o prazo justificar, respeitando a sequência ATR já existente no NeWave; posicionar Transição e Realização em relação à prova. Não apenas prolongar a fase atual nem reiniciar tudo. | sem L (`periodizacao-atr/`) |
| DEC-C03 | **Competição antecipada.** Considerar o treinamento já realizado, não só as semanas restantes. Acumulação concluída pode sair; em andamento é reduzida. Iniciante e intermediário: preservar Acumulação maior que a Transição; avançado pode reduzir mais. Reorganizar a Transição pelo tempo disponível. | L-17 (parcial) |
| DEC-C04 | **Realização = 1 semana completa**, em todos os níveis. Não aumentar para compensar antecipação. | L-20 (parcial) |
| DEC-C05 | **Duração das fases** depende de calendário, nível e evolução individual (DEC-C06). A frequência semanal **não** muda a duração; muda só a distribuição de sessões, volume e estímulos dentro das fases. | L-20 (parcial) |

### Evolução individual e avaliação

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C06 | A evolução individual conta, além da classificação: dois intermediários podem ter periodizações diferentes. Vale para antecipação e adiamento da prova. Evolução pode ser reconhecida **dentro do mesmo nível**, sem mudar a classificação. | L-24 (parcial), L-20 |
| DEC-C07 | Evolução avaliada por histórico de treinos + testes, **sem exigir teste**. Treinar mais (frequência, volume) **não** é sinônimo de evoluir; sem evidência suficiente, não presumir evolução. | L-24 (parcial) |
| DEC-C08 | Indicadores por nível: **Iniciante** — distância contínua, técnica, ritmo, PSE (avaliados separadamente). **Intermediário** — os mesmos + resistência à fadiga + testes. **Avançado** — principalmente testes de desempenho + PSE; manutenção do desempenho também é resultado positivo. | L-24 (parcial) |
| DEC-C09 | **Testes de 50, 100 e 200 m** (novos), além do de 400 m. O atleta faz o mais longo que consegue (400 > 200 > 100 > 50). Resultados de distâncias diferentes não são comparados diretamente; ao trocar de teste, nova referência. | **L-32** (parcial) |
| DEC-C10 | **PSE** é comparada com o esforço planejado do treino, olhando padrões ao longo de vários treinos; nunca a nota isolada. Usada nos três níveis. | `execucao-feedback-e-testes/` |
| DEC-C11 | **Microtestes** dentro dos treinos, sem questionário novo: pequenos desafios acima da capacidade demonstrada, validados pela PSE já existente. PSE menor que a esperada = possível evolução; próxima = adequado; maior = dificuldade/fadiga. Uma resposta isolada não muda nível, intensidade nem periodização; evolução exige múltiplos indicadores. Dois tipos distintos: microteste de **evolução física** e microteste de **resposta ao equipamento** (este para iniciantes e intermediários). | `regras-de-montagem/`, `execucao-feedback-e-testes/` |
| DEC-C12 | **Progressão autorregulada.** Avança se a resposta for boa; senão mantém o estímulo e reavalia depois. Tempo de manutenção individual (nível, resposta, fase ATR), sem intervalos fixos. Avançados: progressões menos frequentes e mais seletivas. Não evoluir num período não significa estagnação. | idem |

### Tempos e equipamentos

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C13 | **Tempo de saída** = tempo de nado + descanso, referência-base para ajustes com equipamento (ex.: A1 100 m 1:30 + 20 s = saída 1:50; com pé de pato, testar 1:40). Nada de redução arbitrária (a ordem de grandeza falada foi 10–20 s): calibrar por atleta com microteste de equipamento e PSE. Tempo de nado, descanso e tempo de saída são conceitos separados. O usuário acha que parte disso já existe no app: **verificar no código**. | L-06 / L-25 (a confirmar) |
| DEC-C14 | **Tempos em múltiplos de 5 s** em toda progressão ou redução (1:50 → 1:45, nunca 1:53). Motivo: o atleta sem relógio próprio acompanha pelo relógio da piscina. **Vale para todos os atletas**, com ou sem relógio (confirmado em 2026-11-28). | L-25 |

### Prescrição por fase

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C15 | **Hierarquia:** fase ATR dá a orientação; nível define o que é adequado; evolução individual ajusta. **Estabilidade:** feedback isolado não muda a programação; dia ruim não é regressão, dia bom não é prontidão; sem evidência, mantém a prescrição. Distinguir ajuste pontual de uma sessão × alteração da programação. | `regras-de-montagem/` |
| DEC-C16 | **Acumulação:** resistência aeróbica é o objetivo central. Não existe categoria "adaptação geral". **Técnica** presente sempre, maior no iniciante e menor a cada nível; a proporção só muda com a mudança oficial de nível (necessidade técnica individual permite ajuste pontual). **Resistência muscular** nos três níveis, exigência crescente com o nível, sem percentuais fixos por ora. **Velocidade:** iniciante não; intermediário recém-promovido não, inicialmente; intermediário experiente sim, liberado por tempo no nível **e** evolução demonstrada, juntos; avançado sim. | L-20, L-10 (parcial) |
| DEC-C17 | **Transição:** volume cai moderadamente; intensidade sobe gradualmente; aeróbico continua, com menos peso; resistência muscular sobe moderadamente em exigência e especificidade; velocidade ganha espaço aos poucos; técnica diminui em relação à Acumulação, mas fica. **Ritmos próximos ao de prova** (não RP; ver L15.4) conforme nível e distância: iniciante só se a prova for de 50/100 m; em 200 m ou mais, intensidade gradual sem ritmo específico. Aeróbico na Transição: provas longas mantêm, mesmo com 1–2 treinos/semana; 50/100 m podem reduzir bastante ou retirar como objetivo específico; provas intermediárias conforme o perfil. | L-20 |
| DEC-C18 | **Velocidade na Transição:** iniciante só estímulos leves, com cautela e recuperação adequada, sem velocidade máxima; intermediário recém-promovido sem velocidade máxima inicialmente; intermediário experiente e avançado podem fazer velocidade máxima e séries curtas intensas. Velocidade máxima exige recuperação suficiente (não virar resistência de velocidade). Aumento moderado da frequência de velocidade, sem prejudicar a principal em treinos curtos. | L-20 |
| DEC-C19 | **Intermediário recém-promovido na Transição:** progressão conservadora, perto da Acumulação (base aeróbica, intensidade gradual, descanso adequado, sem velocidade máxima). Subir de nível não libera de imediato toda a prescrição do nível. | L-24 (parcial) |
| DEC-C20 | **Técnica no lugar do solto:** na Transição, para intermediário experiente e avançado, depois da velocidade, o gerador pode usar exercícios técnicos leves (recuperação ativa) no lugar do solto. Não obrigatório; com fadiga excessiva, solto convencional. Iniciante: técnica não necessariamente após estímulos intensos. | L-10 (parcial) |
| DEC-C21 | **Descanso** definido pelo objetivo, pela intensidade da série e pela capacidade do atleta, **não pela fase**. Não há redução automática dos intervalos na Transição. Velocidade: intervalos maiores. Iniciantes: descanso preservado inicialmente. | **L-27** (parcial) |
| DEC-C22 | **Ordem de montagem (prioridade do gerador, não ordem de execução):** principal 1 → velocidade (se aplicável) → solto ou técnica → aquecimento → perna complementar (só se ainda não contemplada na principal ou na técnica) → principal 2 (se houver tempo) → soltura. O usuário diz que já existe no app: **requisito a verificar no código**; se correto, preservar; se não, corrigir. *Reformulada pela DEC-L28 (2026-11-29): principal 2 com a mesma prioridade da principal 1.* | L-28 |
| DEC-C23 | **Realização:** volume reduzido progressivamente ao longo da semana, até cerca de **50–60% do volume da Transição** (referência, não regra rígida); últimos treinos com o menor volume; intensidade alta, com predominância de ritmos específicos de prova; descansos maiores para executar o ritmo com qualidade. | L-20; **conflito com DEC-L02** (ver §3B.1) |
| DEC-C24 | **1–2 dias antes da competição:** volume ainda menor; se houver treino, estímulo curto e depois solto; nada pesado (séries longas, volume alto, esforço máximo repetido). A frequência habitual não obriga a manter o volume nesses dias. | L-20 |

### Realização e competição (parte 9)

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C25 | **Véspera da prova:** se o atleta treinar, só soltura leve, volume mínimo, sem velocidade nem intensidade. O app não gera treino normal de Realização nesse dia. (Fecha o ponto aberto da DEC-C24.) | L-20 |
| DEC-C26 | **Dois dias antes:** ativação com pouco volume, poucas repetições em ritmo de prova e descanso muito amplo. Exemplo aprovado (prova de 200 m, ritmo 32"/50 m): 2×(2×50 m saindo a cada 1:30), 5–6 min entre os blocos. O app adapta reps, distância e intervalos à prova e ao atleta. | L-20 |
| DEC-C27 | **Semana de Realização:** início com mais trabalho específico (mais repetições em ritmo de prova, recuperação adequada); meio com menos repetições e volume; 2 dias antes ativação; véspera soltura. Recuperação conforme distância, nível e resposta individual. | L-20 |
| DEC-C28 | **Uma estrutura de Realização para todas as provas e modalidades;** muda o conteúdo. Curtas: velocidade e intensidade; intermediárias: velocidade + ritmo de prova + resistência específica; longas e maratona aquática: aeróbico específico no ritmo competitivo (sem classificar automaticamente como A2); triatlo: conforme a etapa de natação. O NeWave atende maratona aquática e triatlo, **só a natação**. | L-20 |
| DEC-C29 | **Provas prioritárias:** o atleta cadastra as provas e escolhe uma ou várias como prioritárias (sem limite); o app distribui os estímulos específicos entre elas; as outras seguem com menor ênfase; o atleta pode mudar a prioridade. A prioridade pesa nas três fases: pouco na Acumulação, mais na Transição, predominante na Realização. Priorizar várias não aumenta o volume. (Fecha o ponto "várias provas".) | L-39 (parcial); regra `outrasProvas` |
| DEC-C30 | **Aquecimento do dia da prova** gerado pelo app (distância, modalidade, nível, provas prioritárias), para ativar sem fadiga. | — |
| DEC-C31 | **Várias provas no mesmo dia:** padrão = soltura após a prova + descanso; ativação opcional (elástico, exercícios leves) se o intervalo for longo. O app não pede horários. | — |
| DEC-C32 | **Simulação da distância da prova** a pedido do atleta: familiarização e confiança, ritmo confortável, não é teste. Uma por preparação, no máximo duas (Transição + Realização somadas); nunca nos 2 dias antes da prova; o app verifica se o atleta tem condições e reorganiza o treino sem somar a metragem ao volume previsto. | — |
| DEC-C33 | **Treino não concluído na Realização:** sem compensar volume nem intensidade; mantém a redução prevista; usa o feedback para ajustar o que resta. | L-29/L-31 (relacionadas) |
| DEC-C34 | **Doença ou dor:** reduzir ou suspender; com sintomas importantes (febre, dor aguda, suspeita de lesão), orientar parar e procurar avaliação profissional. A data da prova continua a referência. O app **nunca** cancela nem recomenda desistir da prova: pode alertar riscos, mas a decisão é do atleta (regra geral do NeWave). | — |
| DEC-C35 | **Afastamento em qualquer fase:** recalcular a preparação restante (tempo afastado, condição atual, nível/evolução, tempo até a prova); retomada gradual, sem recuperar o volume perdido nem subir a intensidade de uma vez; após doença, sempre avaliar retomada gradual; tempo de retomada individual. | **L-21** (parcial) |
| DEC-C36 | **Faltas:** gatilho de readaptação = **mais de 2 semanas sem continuidade**, somando quaisquer motivos. Até 2 semanas, intermediário e avançado seguem a programação (salvo doença); iniciante recebe atenção especial mesmo com menos; considerar a frequência semanal. É gatilho para avaliar, não redução obrigatória. | L-21, L-30 (relacionadas) |
| DEC-C37 | **Evolução dentro da fase:** pode aumentar um pouco a velocidade, reduzir moderadamente o descanso e a exigência dos estímulos da fase; **não** antecipar ritmo de prova nem objetivos da fase seguinte. | — |
| DEC-C38 | **Microestímulos** também quando o atleta parece estagnado: pequenos desafios; boa resposta → segue; resposta negativa → mantém por mais tempo; fadiga → reduz. Sempre dentro dos objetivos da fase. | — |
| DEC-C39 | **Dificuldade recorrente** (sequência de treinos, não um dia ruim): reduzir a exigência (velocidade, intervalos ou volume, conforme a causa), mantendo o objetivo da fase; retomar aos poucos. | — |
| DEC-C40 | **PSE alta recorrente:** sempre comparada à PSE planejada do treino (planejada alta + informada alta = esperado; planejada baixa + informada alta = atenção; planejada alta + informada baixa = possível adaptação). Isolada: só registra. Velocidade de reação pela frequência: 1–2 treinos/semana, observar 1–2 semanas; 3/semana, ajustar na semana seguinte; 4–5+/semana, já nos próximos treinos. Repetida, sempre leva a redução. Carga acumulada acompanhada mesmo quando a PSE bate com o plano. | L-29 (relacionada) |
| DEC-C41 | **Sono e recuperação:** sem questionário. Integração com relógios (sono, FC de repouso, HRV) é melhoria futura, complementar. Pergunta pontual só se houver divergência recorrente de PSE. | — |
| DEC-C42 | **Reclassificação de nível:** o app identifica e **sugere**, nunca muda sozinho; explica os motivos e as evidências; a decisão é do atleta. Competição: sugere na Acumulação e na Transição; na Realização só registra e avisa antes da próxima periodização. Condicionamento, saúde e emagrecimento: em qualquer fase. | **L-24** (parcial) |

### Nível, evolução, testes e carga (partes 10 e 11)

| ID | Decisão (aprovada) | Lacuna |
|---|---|---|
| DEC-C43 | **Recusa da reclassificação:** mantém o nível atual como referência, continua ajustando dentro dele e pode sugerir de novo com novas evidências. Após 2–3 recusas, pergunta se o atleta quer evoluir ou manter o nível; respeita a escolha e pergunta de novo periodicamente. Nunca por um único indicador. | L-24 |
| DEC-C44 | **Critérios de nível:** principais = distância contínua sem parar + tempo em metragens; complementar = técnica; auxiliares = frequência e regularidade (sozinhas não promovem nem impedem); + testes formais (mesma distância e condições). Referência = crawl por ora; os quatro estilos no futuro. **Sem limites rígidos agora**: definidos depois no algoritmo. | **L-04, L-24** (parciais) |
| DEC-C45 | A reclassificação **não** exige melhora simultânea em todos os indicadores (avalia o conjunto). Melhora isolada não é evolução: precisa se repetir. Mesmo tempo com PSE menor = adaptação (complementar). Mais distância contínua com os mesmos tempos = evolução de resistência. | L-24 |
| DEC-C46 | Dados de treinos **com equipamento** não entram na evolução geral nem na reclassificação; só na avaliação de resposta ao equipamento (DEC-C11). | — |
| DEC-C47 | **Estagnação × manutenção:** o objetivo do atleta decide. Quem quer evoluir: reavaliar estímulos, verificar fadiga, introduzir novos estímulos aos poucos (ex.: velocidade para intermediário recém-promovido), progressão gradual. Quem quer manter: não forçar progressão. | — |
| DEC-C48 | **Regressão consistente:** iniciante e intermediário recém-promovido → reduzir exigência (volume e/ou intensidade, na proporção da dificuldade) e retomar aos poucos; intermediário experiente e avançado → investigar causas antes (fadiga, recuperação, rotina, carga). Sinais de saúde seguem a DEC-C34. | — |
| DEC-C49 | **Microtestes** = pequenas alterações progressivas dentro dos treinos (um pouco mais de volume ou intensidade, alguns segundos a menos de descanso), usadas continuamente em evolução, readaptação e estagnação; principal ferramenta de readaptação; nunca prova máxima. | — |
| DEC-C50 | **Distribuição semanal:** variar os estímulos entre os treinos da semana, com o aeróbico como base. Iniciante: alternar sessões exigentes e leves; intermediário recém-promovido: perto do iniciante; intermediário experiente: mais flexível; avançado: pode ter exigentes consecutivos; tudo conforme a fase ATR. 2 treinos/semana: priorizar os estímulos fundamentais da fase; 3–4: distribuir principais e complementares; 5+: trabalhar mais aspectos sem deixar cada treino mais difícil. | L-28 (relacionada) |
| DEC-C51 | **Séries balizadoras** (competição): periódicas + estratégicas. Periódicas com intervalo mínimo de referência de 3 semanas (iniciante com boa evolução); demais, 4 semanas ou mais, a critério do app; estratégicas independentes do intervalo. Comparação só em condições semelhantes. Resultado dentro do esperado só acompanha; muito discrepante → reavaliar e ajustar. Condicionamento, saúde e emagrecimento: mais variedade, sem balizadoras fixas. | — |
| DEC-C52 | **Testes formais** (50/100/200/400 m): discrepância significativa em relação ao previsto → **ajustar a programação** (respeitando fase e nível, sem mudar o nível automaticamente). Valor numérico de "significativa": a definir. | L-32 |
| DEC-C53 | **Teste fixo na passagem Acumulação → Transição.** O atleta faz a maior distância que executa bem entre 50, 100, 200 e 400 m (nenhum teste acima de 400 m). Cada distância tem referências próprias; os ritmos saem da **tabela esforço × tempo que já existe no programa** (conferir no código, sem inventar valores). Sem teste, a passagem não é bloqueada: usa o histórico e pode reagendar. (Define o "teste planejado" da L15.4.) | **L-32, L-16** (parciais) |
| DEC-C54 | **Tentativas (competição):** até 2, em dias diferentes, a 2ª em até 7 dias (remarcação permitida se o atleta faltou); vale o **melhor resultado válido**. Teste incompleto = inválido, não usado. Se não completar nas duas, 3ª e última em distância menor. Condicionamento, saúde e emagrecimento: sem esse limite. | L-32 |
| DEC-C55 | **Condições do teste:** mesmo estilo (crawl), mesma distância, sem equipamento; comparar só resultados equivalentes. (O usuário observou que "sem equipamento" já é óbvio na prática, mas pediu que conste na regra.) | — |
| DEC-C56 | **Peso do teste na reclassificação (competição):** melhora significativa tem peso **grande** para sugerir mudança de nível; piora não pesa sozinha: considerar outros fatores. | L-24 |

### Reclassificação, preferências e adaptações temporárias (partes 12 e 13)

> Resumo; o texto integral está nas partes 12 e 13 da conversa "Usar Reversa no projeto".

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C57 | **Reclassificação de nível:** regras para descer e para subir; acompanhamento de 4 semanas e janela de estabilização de 2 semanas antes de consolidar a mudança. Condicionamento, saúde e emagrecimento seguem critérios diferentes dos da competição. | L-24 |
| DEC-C58 | **Preferências de capacidade** (o que o aluno quer priorizar) são registradas e reavaliadas a cada ciclo. | — |
| DEC-C59 | **Ritmo inconsistente:** aviso (pop-up) quando os tempos informados não forem coerentes; os registros exigem cronômetro. | L-29 |
| DEC-C60 | **Pedido de treino mais leve ou mais forte:** o app pergunta o motivo → camada de interpretação → confirmação com o aluno → motor de prescrição ajusta. | L-31 |
| DEC-C61 | **Adaptações temporárias** têm prazo de validade e podem ser prorrogadas. | L-31 |

### Retorno, saúde, revisões e competição (partes 14 e 15)

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C62 | **Prorrogações recorrentes** de adaptação temporária → sugerir revisão mais ampla da programação. **Na Realização**, estímulos não feitos ou reduzidos não são compensados depois. | L-31 |
| DEC-C63 | **Retorno à carga habitual** após adaptação: gradual (dispensável se a adaptação foi curta), individual, **sem prazo fixo**, guiado por PSE planejada × realizada, conclusão das séries, recuperação e dificuldades. Vale para todos os públicos. | L-21 |
| DEC-C64 | **Saúde:** sintomas leves sem alerta → pode adaptar. Dor importante, febre, suspeita de lesão ou sintoma preocupante → explicar riscos, recomendar não treinar e avaliação profissional; se o aluno insistir, registrar a decisão, **não gerar treino inseguro**, não repetir o alerta a cada interação e não tratar a recusa como aptidão. Competidor perto da prova: se a condição não contraindica, gera normalmente com avisos e orientação sobre o que fazer se sentir sintomas; se contraindica, prevalecem as regras de saúde. | — |
| DEC-C65 | **Histórico de saúde:** separa episódio passageiro de recorrente; relato isolado não vira condição permanente; recorrência → reavaliação e, se preciso, avaliação profissional. | — |
| DEC-C66 | **Retorno após doença/lesão/afastamento:** não retoma a programação anterior automaticamente; considera tempo afastado, condição atual, nível, histórico, primeiros treinos, PSE e recuperação; gradual, **sem compensar treinos perdidos**; competidor: considera o prazo até a prova sem sacrificar a saúde. Voltar a treinar não é confirmação de recuperação: pedir confirmação simples; sem ela, cautela. Sintomas que voltam → interromper se preocupantes, reavaliar, não retomar a carga anterior, recomendar avaliação, registrar. | L-21 |
| DEC-C67 | **Readaptação:** sem duração fixa; nova interrupção → reavaliar (não continuar de onde parou nem reiniciar tudo). Histórico das readaptações (motivo, duração, progressão, resposta, sintomas, resultado) serve para estimar a capacidade individual de readaptação. Termina quando o aluno sustenta com consistência (vários treinos) a carga do seu nível. Sem conseguir após várias tentativas → sugerir revisão ampla (não rebaixa o nível automaticamente). | L-21 |
| DEC-C68 | **Revisão da programação:** mostra motivos e indicadores; o aluno aceita ou recusa; se recusar, mantém o possível dentro da segurança e só volta a sugerir com evidência nova. Depois de cada revisão, resumo simples do que mudou, por quê e o efeito (sem cálculos técnicos). | — |
| DEC-C69 | **Regra firme — o ATR nunca reinicia** por revisão, afastamento, readaptação, mudança de prioridade ou intensidade. **Único motivo: pedido explícito do aluno/atleta.** A revisão preserva fase atual, treinos feitos, histórico e estrutura; só muda os treinos futuros. | L-19, L-38 (reforça DEC-C01) |
| DEC-C70 | **Histórico de alterações:** data, motivo e mudança; permite comparar programação original × atual e a evolução de volume, intensidade e distribuição. **Reverter** uma alteração não copia treinos antigos: usa os parâmetros anteriores como referência e valida se ainda servem. | L-42 |
| DEC-C71 | **Avaliação ao fim de cada periodização** (opcional, nunca bloqueia a próxima): perguntas por tipo de estímulo realmente feito (velocidade, principal, pernada, resistência aeróbica/muscular), personalizadas. Feedback é **indicador complementar**, cruzado com PSE, desempenho, conclusão e recuperação; nunca tem autoridade isolada para mudar a prescrição. Histórico comparado entre periodizações (considerando nível, fase e tipo de estímulo); padrões geram oportunidade de reavaliação, não mudança automática. Durante a periodização: feedback pontual (dificuldade, PSE, recuperação). | L-29, L-30 |
| DEC-C72 | **Dificuldade ≠ preferência:** registradas separadamente. Preferência pode mudar a qualquer momento e orienta a distribuição onde houver margem metodológica (compatível / parcialmente compatível / incompatível → explicar e oferecer alternativas); nunca elimina estímulo importante nem reinicia o ATR. | — |
| DEC-C73 | **Mudança de objetivo** (condicionamento, saúde, emagrecimento): pode trocar a capacidade prioritária no meio da periodização; redistribui gradualmente os treinos futuros, sem reiniciar o ATR e sem aumentar a carga total. | — |
| DEC-C74 | **Competidor muda provas prioritárias:** reavalia a periodização futura sem reiniciar o ATR. Mudança muito diferente (ex.: 50 → 1500 m) com pouco tempo → explicar limitações, sem prometer. Incluir prova → redistribuir (não somar estímulos). Retirar prova → redistribuir o que estava planejado, sem aumentar a carga total. Prova e data mudando juntas → tratar em conjunto. | L-39 |
| DEC-C75 | **Data da competição muda várias vezes:** registrar cada mudança, ajustar só o necessário; mudanças recorrentes → sugerir revisão ampla, sem reiniciar o ATR. | L-39 |
| DEC-C76 | **Competição sem data:** pode treinar; Acumulação predominante com pequenos estímulos de Transição para variar; **não inicia Realização sem data**. Ao informar a data, usa o histórico para saber quanto da Acumulação já foi feito e organiza as fases restantes (pode ir direto à Transição ou montar novos ciclos ATR se houver tempo). | L-18, L-17 |
| DEC-C77 | **Semana de recuperação entre ciclos ATR:** antes da prova-alvo, **recuperação ativa** (treinos mais leves) como padrão. Depois da prova-alvo, o atleta escolhe recuperação ativa ou descanso completo (sem perda automática de nível). Se não quiser a semana: explicar a importância; respeitar, mas não prescrever carga insegura diante de fadiga. | L-18 |
| DEC-C78 | **Depois da prova-alvo:** antes da nova periodização, avaliar desgaste, histórico, resultados, evolução e necessidade de recuperação; a nova Acumulação parte da condição atual, não repete a anterior. | L-18, L-19 |
| DEC-C79 | **Resultado da competição:** comparado com a meta e resultados anteriores; serve para avaliar o atleta **e a qualidade da metodologia**; é mais uma fonte, não o único critério. Comparar só o comparável (distância, estilo, piscina 25/50 m, contexto como doença ou interrupções). Abaixo da meta → investigar causas, não aumentar a carga automaticamente. Acima → registrar, ver se é consistente, sem aumentar tudo. Sem meta de tempo → usar melhor marca comparável, evolução e consistência. | — |
| DEC-C80 | **Não participou da prova:** desistência/decisão pessoal ou problema externo → oferecer **teste opcional** da distância; resultado registrado como teste, separado dos oficiais; se recusar, registrar "sem resultado", sem presumir piora. Doença/lesão → não oferecer automaticamente; seguir regras de saúde. Sempre preservar histórico, sem reiniciar o ATR. | — |
| DEC-C81 | **Motor de prescrição:** aprende com o histórico individual (distribuições que funcionaram, dificuldades recorrentes), mas reavalia a situação atual. Sem dados suficientes, não inventa nem faz mudanças grandes: mantém o que funciona e coleta mais. Recuperação prevalece sobre o desejo de aumentar a carga. Quer evoluir mais rápido → só se nível, recuperação e desempenho permitirem; nunca volume e intensidade juntos de forma indiscriminada. | — |
| DEC-C82 | **Transparência:** grandes revisões → explicar e registrar no histórico; pequenos ajustes (ex.: reduzir um pouco uma sessão) não geram explicação detalhada nem notificação. | — |

### Gerador, perfil e biblioteca (partes 16 e 17)

> Na parte 16 o ChatGPT refez L-01 a L-03 com o usuário. Por ordem do usuário ("priorize o que está no ChatGPT"), estas decisões **prevalecem** sobre DEC-L01/DEC-L02 onde divergem.

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C83 | **Pesos 10/10/5/60/10/5 distribuem o volume total em metros** do treino (aquec./vel./solto/principal/perna/soltura), não o tempo da aula. Ex.: 4.000 m → 400/400/200/2.400/400/200. São referências: não obrigam todas as partes em todo treino. **Corrige DEC-L01** (que falava em tempo). | L-01 |
| DEC-C84 | **Redução de volume da etapa** (substitui a proporcionalidade da DEC-L02): 50% da redução sai da principal, 25% da pernada, 12,5% da velocidade, 12,5% do aquecimento **ou** da soltura (alternando conforme a montagem); solto não reduz. Sem velocidade → os 12,5% vão para a principal. Sem pernada, com velocidade → 12,5% principal + 12,5% velocidade. Sem pernada e sem velocidade → 25% para a principal. Reduções **sempre em múltiplos de 50 m, arredondadas para cima**, em todas as partes; controlar a redução efetiva acumulada. Ex.: −800 m em 4.000 → principal −400, perna −200, vel −100, aquec./soltura −100. | L-02 |
| DEC-C85 | **Reduções empilhadas e reversíveis:** cada redução é registrada como camada; componente que zera não recebe mais redução (a parcela vai aos que ainda têm volume); na recuperação, desfaz as reduções em **ordem inversa** (última a entrar, primeira a sair), gradualmente, em passos de 50 m, conforme a resposta do atleta. Zerar por adaptação temporária não significa que o componente deixou de ser necessário. | L-02 |
| DEC-C86 | **Recuperação do A3 em horas** (`recuperacaoHoras`): referência 24–48 h para estímulos A3 (~80–85%). Não é dia sem treino: é evitar outro estímulo de alta exigência (treino seguinte A1/A2). Por frequência: 1–2×/sem sem intervalo extra; 3×/sem distribuir sem intervalo fixo; 4+×/sem aplicar o intervalo, permitindo dois A3 seguidos com treinos seguintes mais leves e controle da carga acumulada. Triatleta não extremamente avançado: no máximo 3 A3/semana, considerando a carga de bike e corrida. | L-03 |
| DEC-C87 | **A3 e equipamento (todos os atletas, provisória):** na Acumulação, A3 predominantemente **com pé de pato**; exceção: provas de 50 e 100 m, inclusive iniciante e intermediário, podem fazer A3 sem equipamento com intervalo grande. Na Transição, avançados podem fazer A3 sem equipamento mais amplamente. A3 com pé de pato continua sendo A3; registrar o equipamento e não misturar tempos com e sem equipamento na avaliação. | L-03 |
| DEC-C88 | **Faixa "nada sem parar"** (ex.: 200–400 m): entra na faixa ao nadar o limite inferior (200 m) sem parar; registrar também a distância contínua máxima demonstrada. Nos primeiros treinos, usar principais de ~800 m (o dobro do limite superior; ex.: 2×8×50) em combinações variadas para estimar a capacidade dentro da faixa por PSE (referência: 200 m → 8–9; 300 m → 6–7; 400 m → 5–7), conclusão, ritmo e pausas, em vários treinos, sem perguntas extras. Volume acumulado ≠ distância contínua. | L-22 |
| DEC-C89 | **Mudança na anamnese:** treinos feitos ficam intactos; futuros são recalculados; fase ATR preservada; resumo das mudanças e registro no histórico. | L-23 |
| DEC-C90 | **Frequência semanal e duração da sessão só organizam a programação**; não definem nível nem capacidade (ex.: 30 min com 2.000 m × 30 min com 1.000 m). | L-24 |
| DEC-C91 | **Material nas séries:** a biblioteca aceita séries com alternância de material e séries fixas; o gerador respeita a estrutura da série, sem impor alternância automática; novas séries podem ser incluídas. | L-06 |
| DEC-C92 | **Estrutura, variação, adaptação e geração de séries** (proposta completa apresentada para aprovação; o usuário disse "ficou legal" e perguntou sobre o card; aprovação final não visível nesta parte): (1) toda série guarda distância de cada etapa, repetições de cada etapa e repetições do bloco; (2) estilo por etapa: crawl, costas, peito, borboleta, medley, melhor, segundo melhor e pior estilo; (3) equipamento por etapa (sem, pé de pato, palmar, boia, outros), sem alternância obrigatória; (4) modos A1/A2/A3 podem variar entre etapas; (5) recuperação pelos intervalos, por pausas entre etapas ou ambos; pausa extra após A3 não é obrigatória; (6) adaptação de distâncias, repetições, blocos, estilos, equipamentos, intensidades e pausas; pirâmides preservam o formato crescente/decrescente; (7) a biblioteca é referência: o gerador cria variações sem alterar as séries originais, com rastreabilidade; (8) três formatos: nado + modo, só nado, nado + AC (tempo de saída, ex.: 4×100 AC 2'00"), sem inventar modo; (9) estrutura expansível. O card do treino é a apresentação (front-end) dessa estrutura, não parte da L-07. | L-07, L-08 (parcial) |

### Card, estilos, catálogo, técnica, saúde e RP (partes 18 a 24)

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C93 | **L-07 aprovada** (confirma a DEC-C92). | L-07 |
| DEC-C94 | **Layout da série no card (front-end, aprovado):** coluna esquerda com nº de blocos (ex.: 3×) e, abaixo, o intervalo entre blocos; à direita, etapas empilhadas em tabela com colunas alinhadas **Metragem · Modo · Estilo · Material · AC**. Última coluna mostra AC quando houver; sem AC, mostra o descanso entre repetições (identificando qual é). Campo ausente (modo, material) não é inventado. Espaçamento generoso. **Em aberto (depois):** tamanho em celular (Redmi Note 8, 393 px; testar 360 px); proposta de card fechado como prévia e aberto em tela cheia. Correção de front-end separada da metodologia (liga F-11). | — |
| DEC-C95 | **Outros estilos (L-08, aprovada):** anamnese separa estilos que **sabe nadar** de estilos que **quer treinar nesta preparação**, escolhidos **depois** das provas-alvo. O app compara com as provas e avisa quando um estilo pouco contribui (considerando a fase), com Manter/Retirar; o atleta decide. Acumulação: outros estilos como complemento; Transição: prioridade da prova-alvo; Realização: especificidade ainda maior. Mudança no meio preserva o histórico e recalcula só os futuros. Nada de estilo aleatório só porque sabe nadar. | L-08 |
| DEC-C96 | **Catálogo (L-09, aprovada):** as séries de treinamento são do usuário (validadas por ele); as séries técnicas vieram de outro treinador e devem ter a origem identificada. Técnica pode entrar no aquecimento e no solto; **técnica tem prioridade sobre o solto convencional** (pode ocupar e ultrapassar os 5%, mantendo o total). Arredondamento: técnica **para cima** e soltura **para baixo**, em múltiplos de 50 m; nada termina em 25 m. Percentuais são referência. | L-09 |
| DEC-C97 | **Técnica no Específico (L-10):** usar a mesma regra de chance por nível × fase do Geral (iniciante 100/100/100/0 %; intermediário 100/50/100/0; avançado 100/0/100/0 — A/T/Rec/R). (O ChatGPT tinha atribuído por engano à L-10 a regra de regeneração; corrigiu para L-19.) | L-10 |
| DEC-C98 | **`blockRest` (+10 s na Acumulação):** o acréscimo vale só para iniciantes, intermediários recém-promovidos e atletas em adaptação/readaptação (qualquer nível). Demais regras de descanso inalteradas (faixas, ×1,35 na Realização). *Detalhada pela DEC-L20 L20.8 (itens 1–3) e DEC-L21 (2026-11-29).* | L-27 (parcial) |
| DEC-C99 | **L-11 no ChatGPT:** "prevalece o maior entre o descanso escrito e o calculado pelo RP" ("por hora"). **Vale para a periodização Geral** (decisão do usuário, 2026-11-28); no Específico vale a DEC-L11. | L-11 |
| DEC-C100 | **Saúde e A3 (L-12):** sem fases ATR próprias, mas estímulos classificados A1/A2/A3 e carga contada no controle geral de recuperação; respeita proibições de A3 da etapa e da recuperação. **A3 só nas séries de velocidade**; principais de saúde não geram A3; sem velocidade, sem A3. Compatível com DEC-L12. | L-12 |
| DEC-C101 | **Educativos por nível (L-13):** o nível cadastrado define a faixa; marcar os extremos (iniciante + avançado) = todos; iniciante+intermediário e intermediário+avançado = esses dois. Acesso hierárquico: o atleta pode usar educativos de níveis anteriores, com preferência pelo nível atual (pesos propostos: atual 3, anterior 2, mais básico 1). Vale também no Específico. **Educativos "universais" (iniciante a avançado) contam como nível básico: peso 1** para qualquer atleta (decidido em 2026-11-28). | L-13 |
| DEC-C102 | **Viradas passo a passo (L-14):** ficam cadastradas e desativadas; habilitar quando houver **vídeos** de cada etapa; público futuro: condicionamento, saúde, emagrecimento e, se necessário, iniciante/intermediário; avançado em princípio não precisa. Compatível com DEC-L14. | L-14 |
| DEC-C103 | **Origem das 140 séries (L-15):** as 71 do Específico e 69 da Saúde foram criadas pelo Claude a partir da biblioteca do usuário; **não são referência aprovada** e precisam de auditoria metodológica (prova-alvo, intensidades, descansos, volume, nível, coerência com a biblioteca original), depois de fixar os critérios. Séries com "?m" são **por tempo**, intencionais. RP de 800 m não serve para prova curta (pode servir para 1500 m/maratona). **Descanso A2:** Específico avançado pode ter 10–15 s; Saúde/condicionamento/emagrecimento 20–30 s. | L-15 |
| DEC-C104 | **RP e viabilidade da meta:** o RP é calculado do **tempo-alvo** (ex.: 100 m em 1:00 → 30"/50 m) e usado só na Realização. Não se cria ritmo intermediário. No teste da passagem Acumulação → Transição, o app compara resultado × meta **e** o tempo até a prova (e ciclos ATR restantes), considerando histórico, ritmo de evolução, nível e regularidade; classifica a meta como compatível, desafiadora ou pouco compatível; se pouco compatível, recomenda ajustar (o atleta decide). Sem tabela fixa de segundos por mês. | L-15 (L15.4), L-32 |

### RP, velocidade e avaliação pós-competição (partes 25 e 26)

> Grande parte confirma a DEC-L15 (L15.4 a L15.7), que foi recuperada destas conversas. Abaixo, só o que acrescenta ou detalha.

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C105 | **Viabilidade da meta, 7 parâmetros** (complementa DEC-C104): teste atual, histórico, velocidade de evolução, **nível com influência proporcional à distância da prova** (50/100 m pouca; quanto maior a prova, maior), regularidade, resposta aos estímulos, tempo até a prova. Pesos e critérios numéricos: na implementação. | L-15, L-32 |
| DEC-C106 | **RP:** as séries e fatores de RP do código (37 séries com RP, `fractionedSeries()`, `regras.json`) foram criados pelo Claude; **não aproveitar** os fatores antigos. Volume original da série não é mantido ao virar RP; tiros sempre **menores que a prova**. Exemplos para 100 m (não fixos): 2×75 com ≥5 min; 3×50 com ~2 min; 2×(2×50) com ~2 min entre tiros e ~5 min entre blocos. | L-15 |
| DEC-C107 | **Volume da principal em RP** (confirma L15.6): até 2× a prova (50→100 … 1500→3.000 m); 50/100 m podem ir até **+50%** (150/300 m) com justificativa, nunca automático. 50/100 m: volume de referência mantido, com redução de polimento. 200/400 m (e 800/1500 com tempo): 100% nos primeiros ~2–3 dias, depois **75%**. Mesmo volume planejado para atletas da mesma prova, independentemente do nível; a capacidade ajusta descanso e execução. | L-15, L-02 (interação) |
| DEC-C108 | **Descanso em RP** (confirma L15.5): iniciante/intermediário 50 m 3:1, 100 m 4:1, 150 m 5–6:1; avançado 2:1, 3:1, 4:1. 400 m: mesmas razões com metragens dobradas (100/200/300 m). **800 e 1500 m: intervalo fixo de 3–4 min** (estímulo aeróbico); valor padrão (3 ou 4) não confirmado. Razões iniciais, podem ser revistas. Descanso entre tiros ≠ intervalo entre blocos. | L-15, L-11 |
| DEC-C109 | **Velocidade complementar** (confirma L15.7): em 50/100 m a principal em RP já trabalha velocidade, sem bloco automático; 200 m+ podem ter, sem prejudicar a principal; tiros ≤25 m (50 m→15; 100 m→25; 200/400 m→15–20), descanso ~1–1:30. Presença depende da **necessidade identificada**, não só da distância. Nas fases **Acumulação e Transição**, a velocidade pode mirar outra prova curta do atleta, no estilo dela (ex.: principal para 400 crawl, velocidade para 50 borboleta). | L-15 |
| DEC-C109a | **Provas de 50 e 100 m sem parte de velocidade (2026-11-28):** na **Transição e na Realização**, não há parte de velocidade, porque a principal já trabalha velocidade; na **Acumulação**, a velocidade fica normal. Os 10% vão para a principal (regra de DEC-L01, item 4). **Critério (confirmado):** a retirada vale quando a **série principal é de 50 ou 100 m**, ou seja, quando o atleta só nada provas de 50 e/ou 100 m. Se ele também nada uma prova longa (ex.: 50 + 400 m), a principal é da prova longa e, na Transição, a velocidade fica para atender os 50 m (DEC-C109). | L-01, L-15 |
| DEC-C110 | **Resistência de velocidade** pertence à **Transição**: o gerador deve entender a capacidade a desenvolver (ex.: 50 m: 35 m A3 + 25 m forte logo em seguida); estímulos para outras distâncias ainda a definir. | L-15 (aberto) |
| DEC-C111 | **Avaliação pós-competição (aprovada, requisito próprio):** ao fim de cada periodização, por **prova e estilo** (sem compartilhar respostas entre provas), respostas estruturadas por toque + observação opcional; investiga resistência de velocidade, fôlego/resistência aeróbica, distribuição de ritmo, técnica sob fadiga e em que trecho começou a dificuldade (opções adaptadas à distância). Percepção guardada separada do desempenho medido; cruzada com resultados e histórico. Meta de ~2:30–3 min. **Obrigatória antes de gerar a próxima periodização** (pode responder depois; o app cobra no momento de gerar, pedindo também o resultado se faltar). Só exige as provas que entram na próxima periodização; as outras ficam pendentes **por uma periodização** e depois são descartadas. | L-29, L-30 (relaciona) |

### Escopo da L-15 e fatores antigos (partes 27 a 29, última)

| ID | Decisão | Lacuna |
|---|---|---|
| DEC-C112 | **Descanso em RP para 800 e 1500 m** (substitui o "3–4 min" da DEC-C108), por distância de cada tiro, qualquer nível: até 100 m → 1 min; >100–200 m → 2 min; >200–400 m → 3 min; >400 m → 4 min. Parâmetros iniciais. Não define o intervalo entre blocos. | L-15 |
| DEC-C113 | **15 séries mantidas** (6 do Específico com A2 de 20–30 s: `e50-t-a2-8x50`, `e50-t-a2-3x100`, `e100-t-a2-6x100`, `e200-t-a2-4x200`, `e200-t-a2-3x300`, `e400-t-a2-4x300`; 9 da Saúde: `si-int-2x3x25`, `sm-fart-3x200`, `sm-fart-400`, `sm-tempo-3x3`, `sm-mat-6x75pe`, `sm-piramide`, `sa-ext-6x200pe`, `sa-tempo-3x3`, `sa-piramide`). Nenhuma série de RP existente aprovada. As demais ficam fora; novas séries depois, seguindo os parâmetros. Confirma L15.3. | L-15 |
| DEC-C114 | **Escopo (decisão final, parte 29):** a periodização **Geral fica intacta**; as novas regras da L-15 (RP, volume, descanso, intervalos, velocidade, viabilidade da meta) vão para a periodização **Específica**. Na parte 28 o ChatGPT chegou a registrar o inverso (novas regras no Geral, Específico preservado para comparação, só o fracionamento compartilhado); **o usuário inverteu essa decisão na parte 29**. Confirma L15.1. | L-15 |
| DEC-C115 | **Fatores antigos do Específico a substituir** (`especifico/regras.json`, conferidos no ZIP de 26/11): `volumeMaximo` (50→200 … 1500→1500, acima→3000); fatores de descanso 3/1,5/0,8/0,5/0,25/0,15 com mín. 15 s, máx. 180 s e +50% em RP; intervalo entre blocos ≥120 s +50%; `fractionedSeries` (até 400 m, 1–3 blocos, 120 s, tiro ≥ maior entre 1/8 da prova e 25 m, descanso inicial 30 s); RP também na Transição. **Não substituir sem avaliação própria:** fatores A1 1,20 / A2 1,10 / A3 1,03 / máx 0,95; distribuição da Transição A3 50 / A2 40 / A1 10; limite 15×/10× do treino (L-05); borboleta ≤100 m; `outrasProvas` 40%. | L-15, L-05 |
| DEC-C116 | **Ainda aberto na L-15:** intervalo entre blocos de RP; critérios de A1/A2/A3 do Específico; pesos numéricos da viabilidade da meta; estímulos de resistência de velocidade por distância; consolidação final de coerência. | L-15 |

> **Nota da parte 29:** o próprio ChatGPT admitiu que não registrou as decisões em `_reversa_sdd/` e que o "registro mestre" que gerou era recuperação parcial. Este `decisions.md` passa a ser o registro oficial.

### 3B.1 · Conflitos e pontos abertos destas conversas

| Ponto | Situação |
|---|---|
| DEC-C23 × DEC-L02 | **Resolvido em 2026-11-28:** o usuário mandou priorizar o que está no ChatGPT. Na Realização vale a DEC-C23 (redução progressiva até 50–60% do volume da Transição); o fator 0,85 → 0,6 da DEC-L02 fica substituído nessa fase. |
| DEC-C23 × DEC-L15 (L15.6) | **Resolvido em 2026-11-28:** o volume da principal em RP é sempre o definido pela prova (L15.6/DEC-C107) e **entra dentro** dos 50–60% do treino da Realização; o que sobra é distribuído entre as demais partes. |
| DEC-C14 | **Resolvido em 2026-11-28:** múltiplos de 5 s para todos os atletas. |
| DEC-C16 × DEC-L01 | Iniciante sem velocidade na Acumulação: para onde vai o tempo da parte de velocidade (10%)? Não decidido. |
| DEC-C29 × código | `especifico/regras.json → outrasProvas`: na Transição a principal reveza (40% para as outras provas); na Realização só a prova alvo. DEC-C29 pede prioridade escolhida pelo atleta, várias prioritárias e influência nas três fases (DV-14). |
| DEC-C26 × DEC-L15 (L15.5) | O exemplo da DEC-C26 (50 m em 32" saindo a cada 1:30 ≈ 58 s de descanso) fica perto, mas abaixo, da razão 2:1 do avançado (64 s). É exemplo, não regra; conferir na implementação. |
| **DEC-C99 × DEC-L11** | ChatGPT (parte 21): "vale o maior entre escrito e calculado". Nesta sessão o usuário descartou exatamente essa regra (os descansos escritos vêm de séries não aprovadas, DEC-C103). **Resolvido em 2026-11-28:** Geral → maior entre escrito e calculado (DEC-C99); Específico → razões da L-15 (DEC-L11). |
| DEC-C83 × DEC-L01 (trocas) | **Resolvido em 2026-11-28:** troca de 1 min 30 s descontada do tempo de aula; o tempo de nado vira metros pelo ritmo do aluno e os metros são divididos pelos pesos (ver DEC-L01). |
| DEC-C16 × DEC-L01 | Resolvido em parte pela DEC-C84: sem velocidade, a parcela de **redução** vai para a principal. **Resolvido em 2026-11-28:** sem velocidade, os 10% da velocidade vão para a principal (principal 70%). |
| Fechados nas partes 9–11 | Várias provas (DEC-C29); véspera (DEC-C25); teste planejado da L15.4 (DEC-C53). |
| Ainda abertos | Como o app reconhece que o atleta já tem base suficiente; critérios numéricos de evolução, de liberação de velocidade, de nível e de "discrepância significativa". Fim da parte 11: as respostas do ChatGPT às últimas falas do usuário não carregaram na página; registrado só o que as falas dizem (DEC-C55, DEC-C56). |

## 4. Associações confirmadas, decisão ainda não registrada

Nenhuma no momento. (L-11 foi decidida em 2026-11-28: DEC-L11.)

## 5. Divergências entre decisão aprovada e código atual

Registradas para o ciclo forward. **Nada foi alterado no código.** Conferência só de leitura em 2026-11-28.

> **Atualização 2026-11-29:** DV-53 a DV-58 e DV-62 resolvidas pelo tema Carga e regeneração (`forward/carga-e-regeneracao.md`, PRs #25 a #30). Marcadas na coluna Evidência.
>
> **Atualização 2026-11-30:** DV-10, DV-11, DV-12, DV-41 a DV-46, DV-50 e DV-61 resolvidas pelo tema Periodização A-T-R (`forward/periodizacao-atr.md`). Marcadas na coluna Evidência.
>
> **Atualização 2026-11-30:** DV-08, DV-09, DV-51 e DV-52 resolvidas pelo tema Divisão do treino e descansos (`forward/divisao-e-descansos.md`). Marcadas na coluna Evidência.
>
> **Atualização 2026-11-30:** tema Testes nos ritmos (`forward/testes-nos-ritmos.md`): DV-60 resolvida; DV-16, DV-17 e DV-59 resolvidas em parte. O resto espera a marcação do tipo de cada série (pendência obrigatória em `docs/PENDENCIAS.md`).
>
> **Atualização 2026-11-30:** tema Competições (`forward/competicoes.md`): DV-24, DV-25, DV-36, DV-37 e DV-38 resolvidas; DV-39 em parte; DV-40 (avaliação por bloco) fica para depois.
>
> **Atualização 2026-11-30:** tema Específico/RP (`forward/especifico-rp.md`): DV-01 a DV-05 e DV-30 resolvidas; DV-31 em parte; DV-06 em aberto (auditoria das séries, pendência obrigatória).
>
> **Atualização 2026-11-30:** tema Conta e segurança: DV-18 a DV-23, DV-26 e DV-28 resolvidas (o que depende da publicação está em `docs/PENDENCIAS.md`).
>
> **Atualização 2026-11-30:** tema Admin: DV-27 resolvida (PR #72).
>
> **Conferência das DEC-C (2026-11-30/12-01):** das 116, 33 não feitas e 20 em parte foram aplicadas no PR #79 (`forward/decisoes-c.md`): semana da prova, saúde, reclassificação, microtestes e testes, pedidos/preferências/revisões e 11 das feitas em parte. Ficam para decidir com o usuário: C06, C12, C16, C28, C50, C63, C67, C70, C105, C110; C103 e C113 seguem na DV-06.

> **Revisão geral 2026-11-30:** DV-13, DV-15, DV-29, DV-33, DV-35, DV-47, DV-48 e DV-49 conferidas e marcadas. Ainda aberta: DV-06 (auditoria das séries). DV-14, DV-32 e DV-34 resolvidas no PR #76; DV-40 no tema Avaliação do bloco.

| ID | Decisão | Código atual | Evidência |
|---|---|---|---|
| DV-01 | DEC-L12 (sem A3 que comprometa recuperação/etapa) | Dia de saúde em `acumulacao2` recebe séries A3 e bloqueia o A3 do dia seguinte | achado S-02, G-07 · **Resolvida em 2026-11-30** (PR #64, tema Específico/RP) |
| DV-02 | L15.4-2 (RP só na Realização) | RP também na Transição | `regras.json` `fases: [transicao, realizacao]`; séries `e50-t-4x50`, `e100-t-8x50`, `e100-t-3x4x50`, `e200-t-3x4x50`, `e200-r-2x4x50` (Transição) · **Resolvida em 2026-11-30** (PR #61, tema Específico/RP) |
| DV-03 | L15.1-3 (tiro em RP < prova) | Tiros iguais à prova | `e50-t-4x50` e `e50-r-3x50` (50 m na prova de 50); `e100-r-quebrado` (100 m na prova de 100) · **Resolvida em 2026-11-30** (PR #61: o app filtra tiro em RP menor que a prova; piscina de 50 m na prova de 50 fica) |
| DV-04 | L15.6 (até 2×; 3× excepcional em 50/100) | `volumeMaximo` 50→200 (4×), 100→400 (4×), 200→600 (3×), 400→800 (2×) | `regras.json → ritmoDeProva.volumeMaximo` · **Resolvida em 2026-11-30** (PR #61: 2x a prova; 50/100 m 2x ou 3x sorteado; acima de 1.500 m, 1x) |
| DV-05 | L15.5 (razões esforço:descanso por nível e distância) | Fator genérico por prova × 1,5, entre 15 e 180 s | `regras.json → ritmoDeProva.descanso` · **Resolvida em 2026-11-30** (PR #61) |
| DV-06 | L15.3 (só 15 séries aprovadas) | As 71 + 69 séries continuam ativas | `series.json` das duas bibliotecas · **Em aberto** (decisão de 2026-11-30: as outras séries continuam, ajustadas às regras; auditoria obrigatória em `docs/PENDENCIAS.md`) |
| DV-08 | DEC-L01 (10/10/5/60/10/5) | 15/12/5/50/12/6 | `generator.js:35` `TEMPO_DAS_PARTES` · **Resolvida em 2026-11-30** (PR #45, tema Divisão do treino e descansos) |
| DV-09 | DEC-L01 (trocas saem da principal) | Trocas descontadas do total antes de repartir | `code-analysis.md` P1 (`segundosLivres = (aula − pausas) × 60 − trocas`) · **Resolvida em 2026-11-30** (PR #45, tema Divisão do treino e descansos) |
| DV-10 | DEC-L02 (fator da etapa no treino todo) | Fator só na principal | achado G-08; `code-analysis.md` P1 (`fatorPrincipal`) · **Resolvida em 2026-11-30** (PR #41, tema Periodização A-T-R) |
| DV-11 | DEC-C01 (continuar preparação mantém o ATR) | Gerar de novo cria preparação nova e reinicia o ATR | achado P-09 (confirmado), U-04 · **Resolvida em 2026-11-30** (PR #42, tema Periodização A-T-R) |
| DV-12 | DEC-C04 (Realização = 1 semana completa) | Realização com `dias: [6, 8]` | `series/regras.json` → `realizacao` · **Resolvida em 2026-11-30** (PR #41, tema Periodização A-T-R) |
| DV-13 | DEC-C21 (descanso pelo objetivo/intensidade, não pela fase) | Acumulação 1 com `descansoExtra: 10`; Realização com `descansoMaior` | `series/regras.json` → etapas · **Resolvida em 2026-11-30** (superada por decisões posteriores do usuário: +10" no 1º A1 da DEC-L20 L20.8 e Realização ×1,35 mantida pela DEC-L27 item 6) |
| DV-14 | DEC-C29 (provas prioritárias escolhidas pelo atleta, nas três fases) | `outrasProvas`: 40% na Transição; Realização só a prova alvo | `especifico/regras.json` · **Resolvida em 2026-11-30** (PR #76, decisão do usuário: as outras provas revezam na Acumulação e na Transição; a alvo fica com 65% com 1 outra prova, −10% por prova a mais, mínimo 40%; Realização só a alvo por enquanto) |
| DV-15 | DEC-C53 (testes de 50/100/200 m) | Só existe o teste de 400 m | achado F-09 · **Resolvida em 2026-11-30** (PRs #50 a #53, tema Testes nos ritmos) |
| DV-16 | DEC-L25 (tabela de percentuais com escada de degraus 0–3 quando há testes de 50/100/200 m; volta ao degrau inicial a cada teste) | A1/A2/A3 só pela tabela 400 ÷ 4 ou por % de esforço (`paceFactor`, 100 ÷ esforço); tabela de percentuais só em `bestTimeFor` (AC e velocidade) | `generator.js:53-57, 494-528`; `docs/tabela-de-percentuais.md`; achados M-01, M-05, M-06 · **Resolvida em parte em 2026-11-30** (PRs #51, #53: degraus nos estilos, mudança de degrau; falta a tabela de degraus nas séries com AC, Etapa 2b) |
| DV-17 | DEC-L26 (escada por distância; base no teste da distância; AC como A3 por comparação com o A3 do atleta; equipamento até 25%; exceção de 25% na recuperação) | Escada única `acimaDoMelhor` [20,15,10,5] em todas as distâncias; AC ≤ 10" sempre conta como A3 e sai sem A3; equipamento só tira do A3 nos 400 m a 30 AC; base `bestTimeFor` sem testes de 50/100/200 m | `series/regras.json:158`; `series/regras.js:1136-1142`; achado M-04 · **Resolvida em parte em 2026-11-30** (PR #52: escada por distância; falta o "AC como A3" pelo A3 do atleta, junto da Etapa 2b) |
| DV-18 | DEC-L33 (confirmação de email com chave; sem ligação automática do Google a conta não confirmada; "Conectar Google" no perfil; assumir ou começar do zero) | Sem confirmação de email; Google liga automaticamente a qualquer conta com o mesmo email; sem "Conectar Google"; sem a escolha da dona do email | `server/app.js:142-175, 246-258`; `server/google.js`; achado C-01 · **Resolvida em 2026-11-30** (PR #69, tema Conta e segurança; confirmação construída e desligada) |
| DV-19 | DEC-L34 (Resend com chave de ativação; deep link) | Só mailer de console; sem chave para provedor real; sem deep link | `server/mailer.js`; ADR-011; achado C-02 · **Resolvida em 2026-11-30** (PR #69; Resend pela configuração; deep link na publicação) |
| DV-20 | DEC-L35 (IP real atrás do proxy; limites no banco) | Limites por IP da conexão (atrás de proxy, todos dividem o IP); limites em memória, zeram ao reiniciar | Achados C-03, C-04, C-13 (P6b §6) · **Resolvida em 2026-11-30** (PR #67; `TRUST_PROXY` na publicação) |
| DV-21 | DEC-L36 (suporte apagado com a conta; telefone removido de todos) | `support_messages.user_id ON DELETE SET NULL` mantém nome, email e texto; coluna `phone` mantida com dados antigos | `server/db.js:167, 192-199`; `server/account.js:137-148`; achado C-07 · **Resolvida em 2026-11-30** (PR #68) |
| DV-22 | DEC-L37 (sem nascimento; declaração 18+; PAR-Q anual; bloqueio de velocidade do avançado com "sim") | `users.birth_date` guardado e editável no Perfil; sem declaração de maioridade, PAR-Q, lembrete anual nem bloqueio | `server/db.js:168`; `server/account.js:9, 80-93`; achado C-10 · **Resolvida em 2026-11-30** (PR #38, tema Maioridade e PAR-Q) |
| DV-23 | DEC-L40 (renovação com o uso; volta à tela após login; sem "Lembrar-me") | Validade fixa 1 ou 30 dias sem renovação; Google sempre 30; sessão vencida mostra "Não autenticado." até recarregar (`ProtectedRoute` confere só ao abrir) | Achados C-05, C-06, U-07 · **Resolvida em 2026-11-30** (PR #66) |
| DV-24 | DEC-L41 (treino com a preparação; situação ativa/encerrada/substituída) | Treinos ligados à preparação só pelas datas; preparação atual = maior `id`; sem coluna de situação | Achados D-03, D-04; ADR-007 · **Resolvida em 2026-11-30** (PR #55, tema Competições) |
| DV-25 | DEC-L43 (travas no banco) | Nenhum CHECK nem unicidade: aceita duas provas A, `completed_at` e `missed_at` juntos, dois treinos no mesmo dia e valores fora das opções (só `athlete.js → OPTIONS` confere) | `server/db.js`; `server/athlete.js:13-24`; achados D-01, D-02, D-12, D-13 · **Resolvida em 2026-11-30** (PR #56, tema Competições; sem a trava de um treino por dia, para a futura dobra) |
| DV-26 | DEC-L44 (migração antiga sai; produção limpa) | Migração de `completed_at` marca todo treino antigo como concluído e roda a cada início do servidor | `server/db.js` (migrações); achado D-08 · **Resolvida em 2026-11-30** (PR #70) |
| DV-27 | DEC-L45 (papel de administrador e painel) | Único papel: atleta; sem campo de papel, rotas nem painel de administrador | `permissions.md`; `server/app.js` · **Resolvida em 2026-11-30** (PR #72, tema Admin; edição de séries pela tela fica para depois) |
| DV-28 | DEC-L46 (`seed` travado em produção; `stress` com as regras novas) | `seed` grava em qualquer banco apontado, sem trava; `stress` confere regras antigas (DEC-C23/L02, L-05/L-15, DEC-L26) | `server/seed.js:14-16`; `scripts/stress.mjs:363-410, 463-492`; achado AR-06 · **Resolvida em 2026-11-30** (PR #70; o stress acompanha cada tema) |
| DV-29 | DEC-L04 (subníveis, tempo 0–8 pelo melhor teste e estilo, requisitos, parada desce um subnível, piscina) | 3 níveis; `time400Points` 0–4 só para 400 m; travas "até 100 m = iniciante" e "até 400 m = no máx. intermediário"; parada desce um nível; recém-intermediário = razão < 0,525; sem conversão de piscina | `server/athlete.js:36-83`; achado A-04 · **Resolvida em 2026-11-29/30** (tema Níveis e subníveis; números de evolução em aberto) |
| DV-30 | DEC-L05 (40/50/10; RP na Transição só 50/100 m; fatores 15/10/8/6/4×; folga 25%; prova mais longa) | `especifico/regras.json`: Transição A3 0,5 / A2 0,4 / A1 0,1, com RP em qualquer prova; `limiteDaProva` 15× até 100 m e 10× nas outras; sem folga nem regra de duas provas | `server/especifico/regras.json:9, 51-52`; achado E-09 · **Resolvida em 2026-11-30** (PR #62; folga de 25% com a "bagagem") |
| DV-31 | DEC-L15 · L15.10 (intervalo entre blocos por tiro; A1/A2/A3 pela DEC-L25; viabilidade da meta; resistência de velocidade; borboleta por nível e progressão; revezamento 65/35) | Intervalo entre blocos ≥ 120 s +50% em RP; A1/A2/A3 = ritmo do teste × 1,20/1,10/1,03; borboleta ≤ 100 m para todos; sem progressão gradual de estilos sem histórico; `outrasProvas` 40%; sem cálculo de viabilidade nem séries de resistência de velocidade | `server/especifico/regras.json:5, 19-22`; `server/especifico/index.js:255-261` · **Resolvida em parte em 2026-11-30** (PRs #61 a #64: intervalo entre blocos, A1/A2/A3 pela DEC-L25, viabilidade, resistência de velocidade nos 50 m, revezamento 65/35, recuperação do RP; falta: séries de resistência de 100 a 1.500 m, borboleta/estilos do Específico) |
| DV-32 | DEC-L16 (teste da preparação não é remarcado) | `testeDaPeriodizacao` começa `false` em toda geração; o teste vai para o 1º dia de Transição da geração, sem olhar se o da preparação já foi feito | Achado P-01 (`generator.js`) · **Resolvida em 2026-11-30** (PR #76: teste feito não volta; teste novo só com prova diferente da preparação anterior e se o atleta quiser) |
| DV-33 | DEC-L15 · L15.10 item 8 (72 h após RP longo) | Recuperação só do A3 (`recuperacaoHoras`); sem regra própria para RP | `series/regras.json`; DEC-C86 · **Resolvida em 2026-11-30** (PR #61: RP longo = 3 dias sem RP, máx nem A3) |
| DV-34 | DEC-L17 item 4 (aviso de tempo curto) | Nenhum aviso quando faltam menos de 21 dias | Achado P-03 · **Resolvida em 2026-11-30** (PR #76: aviso "Tempo curto" no Perfil) |
| DV-35 | DEC-L17 item 3 (menos de 6 dias = R de polimento) | Comportamento abaixo de 6 dias não documentado na análise; confirmar no código no forward | P3 §3 (casos a partir de 6 dias) · **Resolvida em 2026-11-30** (conferido: menos de 6 dias = Realização curta do tamanho do período, ex.: 4 dias = R 4) |
| DV-36 | DEC-L18 item 1 / DEC-C76 (competição sem data, sem Realização) | Objetivo competir sem campeonato: 8 semanas A-T-R normais (`semProva`) | `athlete.js:468,499` · **Resolvida em 2026-11-30** (PR #57, tema Competições) |
| DV-37 | DEC-L18 itens 2 e 3 (pergunta pós-prova; condicionamento aguarda confirmação) | Depois do fim, fase presa na R; após a prova, cada regeneração recomeça em A1 | Achado P-06 · **Resolvida em 2026-11-30** (PRs #57 e #58, tema Competições) |
| DV-38 | DEC-L18 item 4 (misto A-T-recuperação, blocos automáticos) | Dias de condicionamento do misto seguem A-T-R de 8 semanas; não há geração automática do próximo bloco | `generator.js:1486-1494,1891-1893` · **Resolvida em 2026-11-30** (PR #58, tema Competições) |
| DV-39 | DEC-L18 item 5 (saúde sem fases, blocos automáticos) | ATR de 8 semanas calculado por baixo; dias de saúde forçados a `acumulacao2` (ver DV-01); sem geração automática do próximo bloco | `generator.js:1891-1892` · **Resolvida em parte em 2026-11-30** (PR #58: blocos automáticos; os dias de saúde continuam como `acumulacao2`, ver DV-01) |
| DV-40 | DEC-L18 item 6 (avaliação por bloco) | Não há avaliação de evolução ao fim do bloco nem ajuste de estímulo para o próximo | P3 / P6c · **Resolvida em 2026-11-30** (`forward/avaliacao-do-bloco.md`: avaliação automática do bloco, a opcional da DEC-C71 e a pós-competição da DEC-C111) |
| DV-41 | DEC-L20 L20.2 e L20.3 (A até 45 em A1+A2, máx. 2 seguidas; T pela distância da prova) | Ciclo por nível (`[A,A,T]` / `[A,T]`) com dias ideais 21; permite 3 Acumulações seguidas (ex.: A1 · A2 · A2) | `generator.js:1611-1713`; `regras.json → periodizacao.ciclo, diasIdeais` · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| DV-42 | DEC-L20 L20.1 (R 8 dias; volume até ~50%) | R ideal 7 (6–8); volume 0,85 → 0,6 | `regras.json → etapas.realizacao` · **Resolvida em 2026-11-30** (PR #41, tema Periodização A-T-R) |
| DV-43 | DEC-L20 L20.3 (T máx. 21; T de 7 sem recuperação) | T 14–30; recuperação depois de toda Transição | `regras.json → etapas.transicao1/2, recuperacaoDepoisDaTransicao` · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| DV-44 | DEC-L20 L20.8 (+10 s só no 1º A1, com condições) | `descansoExtra: 10` em toda `acumulacao1` | `regras.json → etapas.acumulacao1` · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| DV-45 | DEC-L20 L20.4.4 (velocidade curta na recuperação do Intermediário 3+) | `soRitmoLeve` para todos | `regras.json → etapas.recuperacao` · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| DV-46 | DEC-L20 L20.2.3, L20.5, L20.6, L20.7 (1ª A ≥ 21, sobras por nível, padrões curtos, bagagem) | Sobra distribuída até os máximos; período curto vira Acumulação + R; sem critério de bagagem | `generator.js:1643-1711`; achado P-03 · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| DV-47 | DEC-L21 itens 1 e 2 (faixas de parada, −1/−2 subníveis, data da resposta) | `recentBreak` sem data; opções até `mais_6m`; `mais_6m` = nível −1 permanente | Achado A-01 · **Resolvida em 2026-11-29** (tema Readaptação) |
| DV-48 | DEC-L21 itens 3 e 4 (fim conferido por feedback; subnível volta por indicadores/teste) | Readaptação só termina se o atleta editar a anamnese | Achado A-01 · **Resolvida em 2026-11-29/30** (tema Readaptação; volta ao subnível pelos treinos no PR #53) |
| DV-49 | DEC-L21 item 5 (progressão de estilos na volta, todos os níveis) | Só borboleta do avançado, 30/60 dias contados do 1º treino no app | Achado A-02; `generator.js:308-328`; `regras.json → borboleta.voltandoDaParada` · **Resolvida em 2026-11-29** (tema Readaptação: progressão de estilos na volta) |
| DV-51 | DEC-L27 (base por distância; acréscimo só no iniciante; tempo = card) | Iniciante e `intermediarioInicio`: descanso só por intensidade (A1 10 · A2 15 · A3 30 s), sem distância; tempo estimado usa a tabela por distância e o card o descanso por intensidade | Achado M-07; `generator.js:63-81`; `regras.json:342-347` · **Resolvida em 2026-11-30** (PR #47, tema Divisão do treino e descansos) |
| DV-52 | DEC-L28 (outras partes pela aula real; divisão 50–70% entre as principais) | Peso da principal entra duas vezes (Σ 150 hoje; 160 com a DEC-L01): todas as partes encolhem e as duas principais ficam iguais | Achado M-15; `generator.js:1081-1083` · **Resolvida em 2026-11-30** (PR #46, tema Divisão do treino e descansos) |
| DV-53 | DEC-L29 (nota no "Fiz" em lote; pular os sem nota, janela de 21 dias) | "Fiz" em lote conclui sem nota; o ajuste exige nota nos 3 últimos e trava | Achado F-01; `PendingTrainings/index.jsx:58-73`; `generator.js:1568-1570` · **Resolvida em 2026-11-29** (PRs #26 e #28, tema Carga e regeneração) |
| DV-54 | DEC-L30 (falta provisória, definição única, regra para 4x+) | Sem resposta não é falta na regra de faltas (e quebra a contagem), é falta no Resumo e quebra a sequência; depois de 21 dias fica "sem resposta"; regra de faltas só até 3x/semana (`ateTreinosPorSemana: 3`) | Achados F-04, F-05, C-08; `regras.json → faltas` · **Resolvida em 2026-11-29** (PR #27, tema Carga e regeneração) |
| DV-55 | DEC-L31 item 1 (alívio sobrevive) | Alívio fica no plano dos 2 próximos treinos e some na regeneração | Achado F-06 · **Resolvida em 2026-11-29** (PR #27, tema Carga e regeneração) |
| DV-56 | DEC-L31 item 2 (feedback só ajusta carga) | Feedback regenera a periodização inteira, sorteando todas as séries futuras | Achado F-07 · **Resolvida em 2026-11-29** (PR #26, tema Carga e regeneração) |
| DV-57 | DEC-L31 item 3 (carga sem etapa/prova) | `fatorPrincipal` gravado inclui volume da etapa e redução da prova e vira a base da geração seguinte (acúmulo, inferido) | Achado G-01; `generator.js:1565-1566, 1939-1941` · **Resolvida em 2026-11-29** (PR #26, tema Carga e regeneração) |
| DV-58 | DEC-L31 item 4 (sem agendamento à mão; seed pelo gerador) | `POST /api/trainings` com `planned: true`; `seed.js` grava treinos agendados à mão; regeneração os apaga | Achado F-08; `swimming.js:386-388`; `seed.js:47-115`; `athlete.js:326` · **Resolvida em 2026-11-29** (PR #29, tema Carga e regeneração) |
| DV-59 | DEC-L32 itens 1 a 3 (testes de 50/100/200 nos ritmos, estimativas, só 4 distâncias) | Testes de 25 a 1.500 m guardados; só o de 400 m é usado; sem estimativa entre distâncias | Achado F-09; `swimming.js` · **Resolvida em parte em 2026-11-30** (PRs #50, #51: só 50/100/200/400, estimativas, estilos; falta o item 1 nas séries com AC, que espera a marcação do tipo das séries: `docs/PENDENCIAS.md`) |
| DV-60 | DEC-L32 item 4 (discrepância 3,3% / 5%, revisão progressiva) | Não há comparação do teste com o esperado | DEC-C52 · **Resolvida em 2026-11-30** (PR #53, tema Testes nos ritmos) |
| DV-61 | DEC-L39 (escolha continuar/nova; modelo mantido; teste pela DEC-L16) | "Tornar prova alvo" cria preparação nova sem perguntar (reinicia o ATR), não manda o modelo (`model ?? 'geral'`) e herda a resposta do teste | Achados U-03, P-09; `CompetitionCalendar/index.jsx:50-130` · **Resolvida em 2026-11-30** (PR #42, tema Periodização A-T-R) |
| DV-62 | DEC-L42 (original + registro de alterações; tela do atleta) | Regenerar apaga as linhas de vez; sem histórico dos planos nem tela de alterações | Achados D-05, F-08; `athlete.js:326,542` · **Resolvida em 2026-11-29** (PR #30, tema Carga e regeneração) |
| DV-50 | DEC-L20 L20.8 item 3 (+10 s mesclado) | `descansoExtra` em toda `acumulacao1`, sem olhar nível, promoção nem readaptação | `regras.json → etapas.acumulacao1` (ver DV-44) · **Resolvida em 2026-11-30** (PR #40, tema Periodização A-T-R) |
| VR-03 | DEC-C53 (tabela esforço × tempo) | **Conferido em 2026-11-28:** é a tabela de percentuais (`docs/tabela-de-percentuais.md`); regra de uso na DEC-L25 | Localizar a tabela no código antes de implementar |
| VR-01 | DEC-C22 (ordem de montagem) | Não conferido | Verificar no código antes de implementar (só leitura) |
| VR-02 | DEC-C13 (tempo de saída) | Não conferido | Verificar no código antes de implementar (só leitura) |
| DV-07 | L15.1-1 (Geral intacto) | — | Restrição para a implementação: nenhuma mudança da L-15 pode tocar o Geral (mudanças de outras lacunas podem). |
