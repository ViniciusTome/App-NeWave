# Forward · DEC-C que faltavam (conferência de 2026-11-30)

> O usuário pediu para aplicar todas ("pode começar aplicando tudo; se precisar de mim, pergunta").
> Das 116 DEC-C: 58 feitas, 20 em parte, 33 não feitas, 3 a conferir; C103 e C113 são a DV-06.

## Tema 1 · Semana da prova (C24 a C27, C30 a C32) · feito

- **Véspera (C25):** só soltura leve (400/600/800 m por nível, no máximo 1/3 do treino normal), sem velocidade nem principal.
- **2 dias antes (C26, C24):** ativação: aquecimento, (2x) 2 x tiro em ritmo de prova com 5' entre os blocos, soltura.
  - Tiro = 1/4 da prova, entre 25 e 100 m (200 m → 50 m); saída ≈ 2,8 × o tempo do tiro (32" → 1'30").
  - Aula curta: um bloco só. Sem tempos: descanso e ritmo pelo % do máximo. Quem nada até 200 m sem parar: ritmo leve.
- **Estrutura da semana (C27):** início e meio já vinham da Realização (volume caindo e RP); com a ativação e a véspera, fica completa.
- **Dia da prova (C30, C31):** sem treino. No Início, de 2 dias antes até o dia, o card "Aquecimento da prova" (pela distância, modalidade, nível e meta); com várias provas, o que fazer entre elas. Águas abertas e triatlo: aquecimento próprio.
- **Simulação (C32):** botão no Perfil ("Pedir uma simulação"): 1 x distância da prova, ritmo confortável, não é teste. No máximo 2 por preparação; só para quem nada a distância sem parar; entra no próximo treino da Transição ou da Realização até 3 dias antes da prova, no lugar da principal, sem somar metros.
- Código: `server/semanaDaProva.js`; `generator.js` (dia da prova fora das datas); `POST /api/preparations/current/simulation`.

## Tema 2 · Saúde, doença e dor (C34, C64 a C66) · feito

- **Relato:** no Início, "Não está bem? Conte aqui": o que sente (resfriado sem febre, dor leve, outro leve; febre, dor forte, suspeita de lesão, outro preocupante), onde (opcional) e observação.
- **Leve (C64):** os 2 próximos treinos um degrau mais leves. Perto da prova (até 7 dias): treino normal, com aviso.
- **Importante (C34, C64):** card vermelho: melhor não treinar e procurar avaliação profissional; os treinos dos próximos 14 dias ficam só A1 e sem velocidade.
  - "Quero treinar mesmo assim": fica registrado, o alerta não se repete e o treino continua leve (a recusa não é sinal de que está apto).
  - O app nunca cancela a prova: "competir é decisão sua".
- **Volta (C66):** "Já estou bem" → os 3 próximos treinos um degrau mais leves; sintoma de novo até 14 dias depois volta como importante, com aviso.
- **Histórico (C65):** os relatos ficam guardados; o mesmo tipo (ou o mesmo local) 2 vezes em 90 dias é recorrente e o app recomenda investigar.
- Configuração: `series/regras.json → saudeDoAtleta`. Código: `athlete.js` (healthState, applyHealthRestrictions), `/api/health`.

## Tema 3 · Reclassificação de nível (C42 a C45, C56, C57) · feito

- **O app sugere, o atleta decide (C42):** o subnível calculado pelos pontos da DEC-L04 é a evidência; subir só com o aceite. O confirmado é o teto do calculado.
  - A 1ª classificação (anamnese) já vale. A anamnese editada pelo atleta recalcula na hora (C89).
  - Descer pela parada continua automático (DEC-L21); a volta até o subnível de antes da parada não precisa de aceite.
- **Quando sugere (C45, C56, C57):** a evolução se mantém por 28 dias (melhora que se repete) ou um teste novo mostra o nível acima. Competição: na Realização espera e sugere depois. O card explica os motivos (pontos e o que mudou).
- **Recusa (C43):** mantém o nível; só sugere de novo com evidência nova ou depois de 8 semanas. Com 2 recusas, pergunta "evoluir ou manter?"; "manter" vale por 12 semanas (C47).
- **Estabilização (C57):** 14 dias depois do aceite; 3 treinos seguidos pesados nesse período voltam ao subnível anterior, com aviso.
- **C44:** os critérios principais (sem parar e tempos) e o tempo nadando já estão nos pontos; técnica, frequência e regularidade ficam como complementares (não entram no cálculo).
- **Descer pelo feedback (pendência 17, 2026-12-06):** depois do degrau 0, Alívio 1 (mais descanso) e Alívio 2 (modo um abaixo); ainda pesado, o app sugere descer 1 subnível e o atleta decide (`ritmos.alivio`). Pedido "os treinos estão pesados" desce um passo na hora.
- Configuração: `series/regras.json → reclassificacao`. Código: `athlete.js` (level_state, levelSuggestion), `/api/level-suggestion`.

## Tema 4 · Microtestes, progressão e testes (C11, C13, C38, C47, C49, C51, C54) · feito

- **Microteste (C11, C49):** a cada 4 treinos (Acumulação e Transição, com tempos), a saída de uma série A1/A2 fica 5" mais rápida, com o aviso "Desafio… se não der, volte para a saída de sempre". Nunca em A3, AC ou RP.
  - Resultado pela nota × esperado: fácil (possível evolução) conta em dobro para subir o degrau; difícil mantém; adequado conta normal. Uma resposta sozinha não muda nada (a regra do degrau continua pedindo vários treinos).
- **Pé de pato (C13):** no iniciante e no intermediário com pé de pato, os microtestes alternam com o do pé. 2 fáceis seguidos tiram mais 5" da saída com pé (até 15"); 2 difíceis devolvem 5".
- **Estagnação × manutenção (C38, C47):** 2 avaliações de bloco seguidas "manteve" e o atleta quer evoluir: microteste a cada 2 treinos. Quem escolheu "manter o nível": sem microteste (não força progressão).
- **Série balizadora (C51):** competição, a cada 4 semanas (3 no iniciante): 4 x 100 m A2 de crawl; ao concluir, o atleta anota o tempo médio. Comparada com a anterior: 3% mais rápida = melhor; 5% mais lenta = a carga cai um passo; o resto só acompanha.
- **Tentativas do teste (C54):** ao concluir o teste, "Completou?". Incompleto não vale: a 2ª tentativa vai para o próximo treino em até 7 dias; com as duas incompletas, a 3ª e última numa distância menor (400 → 200 → 100 → 50). Só na competição.
- Configuração: `series/regras.json → microtestes`. Código: `server/microtestes.js`, `generator.js`, `athlete.js` (microtestesDo, compararBalizadora, tentativaDoTeste).
- Limite: com tempo novo (refazer os cd), o texto do desafio do microteste pode ser recalculado sem ele; o próximo microteste vem no ciclo seguinte.

## Tema 5 · Pedidos, preferências e revisões (C58 a C60, C62, C68, C72, C75, C85, C95) · feito

- **Tempo incoerente (C59):** ao registrar um teste, se o tempo for 15% mais rápido ou 25% mais lento que o melhor na distância, ou o ritmo de uma distância maior for mais rápido que o de uma menor, o app pede confirmação ("Salvar mesmo assim?"). O cronômetro do app não pergunta.
- **Treino mais leve ou mais forte (C60):** no treino aberto, "Quer este treino mais leve ou mais forte?" → motivo → o app mostra o que muda → confirma.
  - Cansado: um degrau mais leve. Pouco tempo: principal 25% menor. Dor: leva ao "Não está bem?".
  - Mais forte: principal 10% maior, só com recuperação em dia (sem sintoma, readaptação, nota pesada ou semana da prova); volume e intensidade nunca juntos (C81). Um pedido por treino.
- **Prioridades (C58, C72):** no Perfil, "O que você quer priorizar?" (fôlego, velocidade, técnica, força), guardado separado da dificuldade, com compatível / parcial / incompatível pelo nível e a explicação. Técnica: entra mais vezes onde a fase já tem técnica; fôlego: a principal longa da Acumulação com o dobro da frequência. Nunca tira estímulo importante; só os treinos futuros mudam.
- **Estilos desta preparação (C95):** no Perfil, cada estilo além do crawl com "é da sua prova" ou "contribui pouco para a sua prova na Transição e na Realização", e Manter/Retirar. O histórico fica; só os futuros mudam.
- **Revisão da programação (C62, C67, C68, C75):** o app sugere quando as adaptações se repetem (3 em 60 dias), a prova alvo muda 3 vezes ou mais, a readaptação passa de 6 semanas ou 2 blocos seguidos dão sobrecarga. Card com os motivos; aceitar = os próximos treinos um passo mais leves, com o resumo (o que mudou, por quê, efeito); recusar = fica como está e só volta com evidência nova. Nunca reinicia o A-T-R (C69).
- **Reduções empilhadas (C85):** cada redução de carga vira uma camada com o motivo; a volta (notas fáceis) desfaz a última primeiro, e fica no histórico de alterações. A redução continua em múltiplos de 50 m (DEC-C84).

## Tema 6 · As feitas em parte e as 3 a conferir

**Conferidas:** C97 (técnica no Específico pela mesma chance por nível × fase) e C99 (o maior entre o descanso escrito e o calculado, no Geral) já estavam no código.

**Feitas agora:**
- **C101:** educativos com acesso hierárquico: nível atual peso 3, anterior 2, mais básico 1; universais peso 1; "Int/Avan" não vai mais para o iniciante (nunca de um nível acima).
- **C46:** treinos com material ficam fora do ritmo usado na avaliação da evolução.
- **C48:** Intermediário 3 e avançado com bloco pesado: o app não reduz sozinho; sugere uma revisão para investigar as causas (sono, rotina, recuperação).
- **C77:** depois da prova alvo, o atleta escolhe a semana de recuperação: treinos leves (recomendado) ou descanso completo (sem perder nível).
- **C79:** ao avaliar a prova, o resultado é comparado com a meta e com o melhor anterior da mesma prova; abaixo da meta, investiga, sem aumentar a carga.
- **C80:** "Não nadei esta prova" pergunta o motivo: desistência ou problema externo → sugere um teste opcional da distância (separado dos resultados oficiais); doença ou lesão → regras de saúde.
- **C86:** triatleta (não Elite): no máximo 3 A3 por semana.
- **C61:** a adaptação temporária é prorrogada quando o motivo continua (até 3 vezes); as prorrogações contam para a revisão (C62).
- **C74:** prova muito diferente (4 vezes a distância) com menos de 6 semanas: aviso dos limites, sem prometer.
- **C40:** quem treina 4x ou mais por semana: o ajuste vem com 2 treinos pesados (os outros, 3).
- **C109:** 50 e 100 m na Realização do Específico: sem o bloco automático de velocidade (o RP já trabalha a velocidade).

**Ficam para decidir com o usuário:** C06 (evolução individual na antecipação/adiamento), C12 (tempo de manutenção individual), C16 (velocidade do intermediário experiente: números), C28 (conteúdo da Realização por tipo de prova), C50 (alternância de treinos exigentes e leves por nível), C63 (volta gradual depois de adaptação), C67 (histórico e nova parada na readaptação), C70 (desfazer uma alteração), C105 (os outros 6 parâmetros da viabilidade), C110 (séries de resistência de velocidade de 100 a 1.500 m).

## C06 · Evolução individual na prova antecipada ou adiada · feito (usuário, 2026-12-01)

- **Evoluindo bem:** sem nota pesada nas últimas 4 semanas e (última avaliação do bloco "evoluiu", degrau acima do inicial ou Intermediário 3). **Sem evolução:** a última avaliação "manteve" ou pesada. Sem dados: a regra do nível de sempre.
- **Antecipada:** avançado como antes (DEC-C03); intermediário evoluindo bem, com 3 semanas ou mais de Acumulação feitas, pode ficar com Acumulação igual à Transição (até 42 dias: metade e metade; 45 a 59: A 21 · T 21); sem essa evolução, Acumulação maior que a Transição; iniciante sempre Acumulação maior.
- **Adiada:** intermediário e avançado evoluindo, como antes (ciclo novo); sem evolução, a sobra vai toda para a Acumulação (como no iniciante); iniciante como antes.
- O histórico de alterações diz qual evolução foi considerada.

## C12 · Tempo de manutenção individual (progressão autorregulada) · feito (usuário, 2026-12-01)

- O degrau sobe com treinos leves seguidos (nota até 6): iniciante e intermediário 4 na Acumulação, 5 na Transição; avançado 6 e 7, com pelo menos 1 microteste fácil entre eles (menos frequente e mais seletivo).
- Realização e recuperação: o estímulo se mantém (não sobe; continua descendo com 3 pesados seguidos).
- Subiu e depois teve de descer: a próxima subida pede 2 treinos leves a mais (fica mais tempo no estímulo).
- Estagnação continua só com 2 avaliações de bloco seguidas sem evoluir.
- Configuração: `series/regras.json → ritmos.mudancaDeDegrau`.

## C16 · Velocidade do intermediário recém-promovido × experiente · feito (usuário, 2026-12-01)

- **Experiente:** Intermediário 3, ou 12 semanas no nível intermediário com evolução demonstrada nesse tempo (degrau acima do inicial, avaliação de bloco "evoluiu" ou subiu de subnível dentro do intermediário). **Recém-promovido:** os outros intermediários.
- **Recém-promovido:** sem velocidade na Acumulação (os 10% vão para a principal); na Transição, velocidade "forte, sem ir ao máximo", com descanso de 30 a 40" (C18, C19).
- **Experiente:** velocidade como antes. Sem aviso ao atleta quando vira experiente (pedido do usuário).
- Configuração: `series/regras.json → saidas.velocidade.descansoDoRecemPromovido` e `saidas.intermediarioExperiente.semanasNoNivel`.
- **Dia de recuperação (DEC-L26 item 6, usuário 2026-12-01):** feito. No treino depois de um com A3 (quando o "A3 seguido" não vale), o avançado e o intermediário experiente podem ter A3 em até 25% da metragem da série (acima disso, o A3 que passa vira A2; nunca a série toda e nunca AC de 10" ou menos); esse pouco de A3 não pede outra recuperação. Iniciante e recém-promovido: nenhum A3. O dia de saúde continua sem A3.
