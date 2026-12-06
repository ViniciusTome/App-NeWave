# Pendências do treinador (anotadas em 26/11/2026)

> ## ✅ FEITO (v0.7.4, 2026-12-06): as séries da biblioteca nova têm o tipo, e as de velocidade usam o teste da distância
> (ver `_reversa_sdd/forward/testes-nos-ritmos.md`, Etapa 2b). O texto original fica abaixo.
>
> **Marcar o tipo de cada série** da biblioteca (principal e as outras partes): aeróbica, resistência,
> velocidade, muscular/força etc. (pedido do treinador em 30/11/2026).
>
> - **Por quê:** sem essa marcação, o app não sabe se uma série é aeróbica (longa) ou de AC/velocidade.
>   As DEC-L32 e DEC-L25 dependem disso para escolher o ritmo:
>   - **séries aeróbicas:** o 400 m (A1 = 400 ÷ 4);
>   - **séries com AC:** o teste de 50, 100 ou 200 m da distância do tiro, com a tabela de degraus.
> - **Hoje:** o app só diferencia pelo jeito de nadar sorteado no treino (intensidades × AC × final forte
>   × NEG/POS), não pela série.
> - **Depois de marcar:** aplicar a L25/L32 por tipo de série
>   (`_reversa_sdd/forward/testes-nos-ritmos.md`, Etapa 2b).

Lista do que o treinador pediu para fazer depois, em ordem de prioridade. Os números e as
regras são os do treinador. Onde o texto gerado pelo ChatGPT trocou nomes, vale o do
treinador.

**Nomenclatura (o ChatGPT confundiu):** ME = melhor estilo; MD = medley; 2º = segundo
melhor estilo. No exemplo "(3x) 3 x 200 · 1ª série BO | CR | MD; 2ª série CO | ME | MD;
3ª série PE | CR | MD", o "Me" é o **melhor estilo**, não o medley.

**Regra geral:** as séries de crawl não mudam.

## Prioridade 1: erros

> **Conferência dos itens 1 a 15 no código (2026-12-06):** 1 ✅; 2 ✅ no gerador novo (o nado vem de cada bloco;
> o antigo, desligado, ainda sorteia por repetição); 3 ✅ em parte (trocar a meta, trocar a prova alvo e treinar
> sem prova pelo "Gerar treinos"; excluir direto a prova alvo não); 6 ✅ feedback rápido (v0.7.11); 7 ✅ pé de pato na
> volta (v0.7.11); 8 ✅ (v0.7.10); 9 e 10 ➖ no
> gerador novo dependem das séries cadastradas; 11 ✅ em parte (Virada é modo e está no glossário; intercalar
> depende das séries); 12 ✅ ("continuar a preparação"); 13 ✅ (v0.7.10, só pelo nado contínuo); 14 ✅ (v0.7.11); 15 ✅
> (v0.7.11).

1. **Numeração dos treinos.** Depois de concluir treinos e gerar de novo, saíram só os
   ímpares (1, 3, 5, 7...). Gerando de novo para competir, saiu 1, 1, 3, 2, 5, 3...
   - Achar a causa, não só a tela.
   - Suspeita: `numeroInicial` (`countSince`) somado aos treinos concluídos que ficam.
   - A numeração tem que ser única e em ordem; o número não é o id.
2. **Estilos por bloco, não por repetição.** Na série "1 x 100, 2 x 50, 1 x 100, 2 x 50" saem
   6 estilos; o certo são 4 (um por bloco: os 2 x 50 do mesmo bloco no mesmo estilo).
   - Causa provável: `drawMixedStrokesInGroup` (server/series/regras.js) sorteia por repetição.
3. **Excluir e editar a prova alvo.**
   - Hoje só dá para colocar.
   - Precisa dar para desistir e voltar para condicionamento, e para trocar de competição.

## Prioridade 2: ajustes rápidos

4. **Triatlo:** colocar o **Super Sprint** nas distâncias. — ✅ feito (v0.7.8): 400 m, e as distâncias do triatlo
   aparecem com o nome (Super Sprint, Sprint, Olímpico, 70.3, Ironman).
5. **Anamnese:** colocar **50 min** nos tempos de treino. — ✅ feito (v0.7.8).

> **Viabilidade da meta pela evolução** (usuário, 2026-12-06, v0.7.9): a maior melhora por semana que o atleta já
> mostrou nos testes (mesmo estilo e distância, últimas 26 semanas, ≥3 semanas entre o 1º e o último, sem a
> anamnese, teto 1,5%) x 0,7 (a melhora cai conforme ele fica mais rápido) vira o limite do compatível se for maior que o do subnível.
> Faixas por subnível (`regras.json viabilidadeDaMeta.porSubnivel`, compatível/desafiadora em %/semana): Iniciante 1
> 0,8/1,2; Iniciante 2 0,6/1; Intermediário 1 0,45/0,8; Int. 2 0,35/0,65; Int. 3 0,3/0,55; Avançado 1 0,25/0,5;
> Avançado 2 0,2/0,4; Elite 0,15/0,3 (números iniciais). Metas
> batidas em prova não entram (o app não guarda o resultado da prova).

> **Sem semana de recuperação entre periodizações** (usuário, 2026-12-06, v0.7.8): se a nova começa no dia seguinte
> ao fim da anterior (sem dia de treino no meio; depois da prova alvo, menos no descanso completo; a cada bloco
> novo do misto), os primeiros treinos ficam como a semana de recuperação (só ritmo leve, volume 60%): 1 treino
> para quem treina até 3x por semana, 2 para 4x ou mais (`regras.json periodizacao.emendada`). Misto: A1 14 +
> A2 21 + T 21. As semanas de recuperação de dentro da periodização continuam.

## Prioridade 3: regras novas do treino

6. ✅ **Feedback rápido feito (v0.7.11, `regras.json feedback.rapido`):** quem nada até 50 m e marca 9 ou 10 tem o
   próximo treino com pé de pato na principal (a variação da série); sem ela, os modos descem um degrau. Subir
   continua pedindo 4 treinos leves. A metragem e a progressão das séries fracionadas dependem das séries
   cadastradas. **Iniciante que nada até 50 m sem parar.** Hoje recebe a mesma metragem de quem nada
   50 a 100 m.
   - Para ele, 50 m é um esforço perto do máximo (90 a 95%).
   - Começar com menos metragem e séries fracionadas (ex.: 3x4x50, depois 2x6x50, depois
     8x50 ou 10x50 com pé de pato, depois as mesmas nadando).
   - Mais equipamento: pé de pato, palmar e pé de pato + palmar, mas com nadando também.
   - **Feedback rápido:** se marcou muito difícil, já no próximo treino volta à série anterior
     ou coloca equipamento. Não esperar 3 treinos.
   - Fácil não obriga a subir: pode manter a carga até consolidar.
   - Progressão válida: 3x4x50 difícil → 3x3x50 → 3x3x50 fácil → 3x4x50.
7. ✅ **Feito (v0.7.11, `regras.json readaptacao.peDePato`):** pé de pato na principal (a variação da série com
   pé de pato) nos 3 primeiros treinos (1 a 6 meses parado ou pelas faltas), 2 semanas (mais de 6 meses) ou 1
   semana (quem treina 5x ou mais). **Readaptação depois de parada (todos os níveis), no começo da periodização.**
   - Parado de 1 a 6 meses: os 2 a 3 primeiros treinos (ou a 1ª semana, para quem nada todo
     dia) com mais material, principalmente pé de pato.
   - Mais de 6 meses: umas 2 semanas (menos para quem nada todo dia, que volta à forma em
     1 semana).
8. ✅ **Feito (v0.7.10):** "Como foi o nado contínuo?" (fácil, mediano, difícil) depois do "sem parar";
   `regras.json serieDeTeste.subirCom`, `falhasParaDescer`, `sugerirTeste` (card no Início; o sim troca o próximo
   treino pelo teste de 400 m; uma vez por preparação). **Nado contínuo** (o que já existe ficou bom). Perguntar também se foi fácil:
   - fácil → sobe já;
   - mediano → sobe depois de 2 vezes;
   - difícil → sobe depois de 3 vezes.
   - Só volta um passo com no mínimo 2 vezes "não, precisei parar".
   - Se nadar 400 m com facilidade, ou 450 m no mediano (ou mais), e ainda estiver na
     Acumulação ou no começo da Transição: sugerir um treino para pegar o tempo dos 400 m.
9. **Material com nadando (avançado: muitas séries com material e sem nadando).**
   - Séries com 3 ou mais séries: em 70% das que usam material, pelo menos 1 série nadando.
   - Dentro desses 70%: 1 série nadando sempre; 2 séries nadando em ~30%; nunca 3 ou mais.
     O treinador escreveu "dentro desses 60%"; confirmar se é 70%.
   - Séries com só 2 séries: em 50%, 1 série nadando.
   - Não tirar material obrigatório da série.
10. **Estilos na Acumulação (séries de estilo).** 80% das séries de estilo não podem ter um
    estilo só, principalmente as longas (3x3x200, 3x2x200, 20x50, 2x10x50...). Usar os
    estilos que o atleta nada.
    - Formas, com a mesma chance de aparecer cada uma (ver como está hoje e ajustar):
      - um estilo em cada série;
      - repetir o ME ou o estilo da prova alvo em séries alternadas;
      - indo um estilo, voltando outro (de preferência na ordem do medley, se ele nada);
      - 2 ou mais estilos por série.
    - Ex.: "(3x) 3 x 200 · 1ª BO | CR | MD; 2ª CO | ME | MD; 3ª PE | CR | MD".
11. **POS, NEG, Sai/Che e a nova "Virada".**
    - **Virada:** nada normal; nos últimos 5 m (bandeirinha) acelera, faz a virada e o submerso
      em velocidade (tentando passar da bandeirinha) e depois volta ao ritmo normal. Entra no
      glossário.
    - Intercalar, ex.: 4x4x50 com uma série de cada (POS | NEG | Sai/Che | Virada), de crawl ou
      com uma série inteira num estilo.
    - Intercalar POS com NEG; nunca uma série inteira só de POS ou só de NEG.
    - Mais em 50 m, mas POS e NEG também em 100 (50/50) e 200 (100/100) nos treinos de prova.
    - No condicionamento e na saúde: 100 em 25/25 ou 50/50; 200 em 25/25, 50/50 ou 100/100.
    - Séries que misturam modos (10 AC, 50 NAD x 25 fo, NEG, forte), ex.:
      1x100, 1x75, 1x50, 1x25 ou 1x100, 2x75, 3x50, 4x25, com um modo por bloco.
    - Estilos por tiro nessas séries: BO | CO | PE | CR (para o medley); ME | CR | ME | CR e o
      inverso CR | ME | CR | ME; ME | 2º | ME | 2º; ou a série toda num estilo. Vale para as
      outras séries também.
    - Manter a distribuição de estilos do condicionamento, que ficou boa.
12. **Trocar de competição sem reiniciar a periodização.** Ex.: no fim da Acumulação, troca
    para outra prova com data próxima.
    - Manter a fase em que está e a base feita.
    - Ajustar a duração, acrescentando 1 ou 2 semanas se precisar.
    - Não voltar ao começo da Acumulação.
    - Sem prova nenhuma: continuar com treinos de condicionamento.

## Prioridade 4: acompanhamento automático

13. ✅ **Feito (v0.7.10)** pelo nado contínuo (`serieDeTeste.atualizarFicha`): a ficha sobe e os próximos treinos
    são refeitos. Nas séries da principal o app não sabe se o atleta parou, então elas não contam.
    **Atualizar sozinho a distância que nada sem parar** (principalmente o iniciante).
    - Ex.: disse 50 m e, num treino com 75 ou 100 m sem parar, conseguiu e deu nota 7 ou menos.
    - Com 3 vezes assim, atualiza a ficha. Não precisa ser em treinos seguidos.
    - Não atualizar com uma vez só.
14. ✅ **Feito (v0.7.11):** já existia nos microtestes (saída 5" mais rápida a cada 4 treinos, com aviso; e o do
    pé de pato). Faltava o iniciante sem tempos: o microteste dele é no descanso, 5" a menos nadando ou com palmar
    e 10" com pé de pato, nunca abaixo de 10" (`regras.json microtestes.semTempos`).
    **Intensidade diminuindo o intervalo.** Tirar cerca de 5" (nadando, com palmar) ou 10"
    (com pé de pato) do intervalo. Serve de teste interno para ver como o iniciante está.
15. ✅ **Feito (v0.7.11, usuário, 2026-12-06):** o nado contínuo (ou em partes) mudou de passo: só ele muda nos
    treinos já montados, o resto fica como está; se o treino ficar mais de 3 min mais longo, a principal diminui
    o que passou (no máximo 30%) (`serieDeTeste.trocaNoTreino`). Subiu: card "Você evoluiu!" no Início, com
    "Combinado" ou "Refazer os próximos treinos". Antes, o app refazia a periodização inteira.
    **Aviso "você evoluiu".**
    - Quando o nado contínuo ou o nado em partes subir, avisar que ele evoluiu e que os
      treinos serão ajustados.
    - Opção de atualizar só essas partes, sem mexer no resto dos treinos.
    - Depois: a mesma mecânica para todos os níveis e todas as partes do treino.

## Para discutir antes de mexer (não implementar sem aprovação)

16. **Como as séries são montadas.** — explicado ao usuário em 2026-12-06 (ordem: fase e dia → partes pelo nível e
    minutos → série de cada parte por filtros, pesos, espera e corte → modos e estilos da própria série → ajustes do
    feedback → tempos pelos testes). **Fica como está até os testes com usuários**; mudanças só depois do feedback deles.
    - Explicar a ordem em que o gerador decide: série da biblioteca, modos (A1, A2, A3, NEG,
      POS...), estilos e tempos; e onde usa fase, objetivo, histórico, testes e feedback.
    - **Sem competição:** o treinador pensa primeiro no objetivo e no estímulo, depois nos
      modos, estilos e tempos.
    - **Com competição:** pensa primeiro nos estilos e nas provas que o atleta vai nadar.
18. **Distribuição do aeróbico (A1/A2/A3).** — ✅ feito no gerador novo (v0.7.7). O esboço do início do projeto dizia "aeróbico 50%
    (A1 60%, A2 30%, A3 20%; não são usados todos no mesmo dia)" e nunca entrou numa decisão.
    - Hoje: Acumulação só A1/A2 sorteados por padrões (sem proporção alvo); Transição metade
      "por intensidade" (padrões A1-A2-A3) e metade AC/final forte/NEG/POS/sai-che; Realização
      30/35/35; só o Específico tem proporção (Transição A3 40 · A2 50 · A1 10, DEC-L05).
    - O usuário vai pensar em outro jeito de distribuir (2026-12-01). Até lá, fica como está.
    - ✅ **Feito no gerador novo (v0.7.7, usuário, 2026-12-06):** proporção alvo dos metros da principal por fase e
      subnível (`regras.json → geradorNovo.distribuicaoDosModos`): Acumulação do Intermediário 3: A1 82 · A2 18;
      Transição: Intermediário 2 A1 75 · A2 11 · A3 14; Intermediário 3 A1 55 · A2 21 · A3 14; Avançado 1 e 2
      A1 30 · A2 43 · A3 21. Os outros (forte, AC, RP, NEG, POS) ficam livres; sem alvo, como antes.
      - **Sorteio:** as séries que aproximam a fase do alvo ganham peso (até 4x); as que afastam perdem (até 1/4).
      - **Ajuste do modo:** na série escolhida, blocos simples sobem ou descem um degrau (A1 ↔ A2 ↔ A3) quando isso
        aproxima a fase do alvo; nunca A3 em dia sem A3, nem no dia leve. O usuário vai cadastrar mais séries de A2 e
        A3 (Intermediário 3 e quem nada 50/100), e o ajuste vai precisar mexer menos.
      - A distância ao alvo é ao quadrado (o modo mais longe pesa mais) e os dias que podem ter A3 compensam os que
        não podem (sem A3 seguido, recuperação), até o dobro do alvo do A3 nesses dias.
      - Simulação (8 sorteios): Int 2 Transição A1 75 · A2 11 · A3 12; Int 3 Acumulação A1 83 · A2 17, Transição
        A1 54 · A2 18 · A3 15; Avançado 1 A1 24 · A2 34 · A3 20 (forte 22); Avançado 2 A1 29 · A2 38 · A3 23.
      - **Espera corrigida:** com todas as séries na espera, volta a que está há mais tempo sem sair (antes olhava o
        primeiro uso e a mesma série saía vários treinos seguidos); e uma fora da espera que encha metade da parte
        vem antes de repetir.
19. **Biblioteca nova, Etapa 2: séries só de Acumulação que não são aeróbicas.** — ✅ feito (v0.7.8, usuário,
    2026-12-06): entram na Transição com pouca chance (peso 1, contra 3 das marcadas para a fase). Ver
    `_reversa_sdd/forward/biblioteca-nova.md`, "Fases no sorteio".

20. **Biblioteca nova: séries para provas de 50 e 100** (usuário, 2026-12-01). Campo **"Para provas de"** já no
    cadastro (2026-12-01); falta o gerador usar (Etapa 2) (50, 100, 200, 400 ou mais, qualquer). Quem compete recebe só as séries da
    distância da prova-alvo (ou "qualquer"). **Condicionamento (sem competição): todas as séries valem.**
    Até lá, cadastrar com fase, tipo velocidade e rótulo principal.

21. **Velocidade para quem nada 50 e 100** (usuário, 2026-12-01; **ainda não feito**, conferido no gerador).
    - Atleta que compete **só** em provas de 50 e/ou 100 m: **sem a parte de velocidade**, só a principal (as
      provas já são velocidade). O tempo da velocidade vai para a principal.
    - Atleta que nada 50 ou 100 **e** uma prova mais longa: a velocidade continua e é usada para treinar as
      provas de 50 e 100 (estilo e distância dessas provas).
    - Hoje o gerador só tira a velocidade no treino leve e no intermediário recém-promovido na Acumulação.

22. **Biblioteca nova, Etapa 2: editar e achar séries** (usuário, 2026-12-01). Abrir uma série já cadastrada e
    alterar o que quiser, se for melhor numa aba própria. Ter jeitos de achar a série rápido (busca, filtros;
    o usuário ainda vai pensar quais). Hoje já existe o botão "Editar" na lista e o filtro por rótulo.
    - ✅ **Decidido (usuário, 2026-12-05):** uma **aba nova ao lado de "Séries"** só para buscar (a aba Séries fica
      como está, para criar, mais minimalista). Filtros: **volume da série** sem faixas fixas (digitar ou barrinha
      de arrastar, mínimo e máximo), **fase**, **prova**, **modo**, **nado** e **equipamento**.
      **Busca por texto** (sem busca por número): ex.: "6 x 150", "6 de 150", "6x150" acham a mesma série;
      "pirâmide" acha as séries marcadas como pirâmide; vale o texto da série e a observação, sem acento e sem
      maiúscula/minúscula.
    - ✅ **Feito (v0.6.92, 2026-12-05):** aba "Buscar séries" no admin (`src/Pages/AdminPage/BuscaSeries.jsx`,
      lógica em `src/utils/buscaSeries.js`). Volume: séries por tempo (sem metragem) ficam de fora quando o volume
      está filtrado. Fase e prova têm "sem marcação"; equipamento tem "Sem material". Botões Todas / Treinamento e condicionamento / Saúde e emagrecimento (usuário, 2026-12-05). Editar abre o mesmo formulário.

23. **Decidido (usuário, 2026-12-05), Etapa 2: série reduzida abaixo de uma série completa** (usuário, 2026-12-04; mais para
    os níveis mais à frente). Se o gerador diminuir uma série de avançado até ficar menor que uma série que já é
    completa para outro nível (ex.: 4 × 4 × 50 da iniciação), usar a série completa (de iniciação) no lugar da
    cortada, no condicionamento. Discutir antes de implementar (Etapa 2).
    - **Decidido, do jeito conciliado com a pendência 39:** a série completa que entra no lugar da cortada é do
      nível do atleta ou sem nível; nunca de outro nível. Há opção de sobra: 81 aeróbicas sem nível, de 400 a
      2.800 m (contagem de 2026-12-05).

    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** série cortada abaixo de uma completa que cabe → a completa (do nível ou sem nível); a escolhida preenche pelo menos 75% da metragem da parte quando houver (valor inicial, ajustável).
24. **Biblioteca nova, Etapa 2: versões de nado e tempo de espera** (usuário, 2026-12-04; aprovado, fazer na
    Etapa 2). Detalhes em `_reversa_sdd/forward/biblioteca-nova.md` ("Versões de nado" e "Tempo de espera").
    Perguntar ao usuário antes de fazer:
    - ✅ **Versões sem juntar no cadastro** (usuário, 2026-12-05): o gerador acha sozinho as séries iguais menos o
      nado (a comparação de "série parecida") e as trata como versões. A mesma série no mesmo nado: espera 4
      semanas. **A gêmea em outro nado pode aparecer já na semana seguinte, com chance menor** (ex.: 6 x 150 crawl
      numa semana, 6 x 150 estilo na outra pode). **Decidido:** peso 1 (contra 2/3 das outras) nas 2 semanas
      depois do uso; nunca na mesma semana; depois, peso normal. Nos testes, se ficar discrepante, subir para 2.
      Não precisa do botão "+ Versão".
    - ✅ a espera conta em **semanas** (usuário, 2026-12-05);
    - ✅ o iniciante **não** tem prazo menor: 4 semanas para todos (raro iniciante treinar 5x; intermediário e
      avançado têm séries de sobra);
    - ✅ **Aquecimento: sem espera**, pode repetir (fica mais fácil cadenciar os 10% do aquecimento).
      **Velocidade: com espera e pesos**, como a principal; se ficar ruim nos testes, o usuário tira
      (usuário, 2026-12-05). Pendência 24 toda decidida.

17. **Mudar o nível pelo feedback.** Ex.: alguém que acha que nada muito, mas não consegue
    fazer os treinos. — ✅ **Feito (v0.7.6, usuário, 2026-12-06):** antes de mexer no nível, o app alivia.
    - Os degraus descem como antes (3 pesados seguidos cada). No **degrau 0**, mais 3 pesados = **Alívio 1** (mais
      descanso por repetição: até 50 m +5", até 100 m +10", até 200 m +15", acima +20"); mais 2 = **Alívio 2** (o modo
      um abaixo: A3 vira A2, A2 vira A1; o descanso a mais continua); mais 2 (ou no Alívio 2 com a série já em A1) =
      o app **sugere descer 1 subnível** e o atleta decide. Velocidade, forte, RP e AC não mudam.
    - Sai do alívio um passo por vez com os treinos leves seguidos (4 + 2, como depois de uma descida).
    - Recusou descer: o app sugere de novo depois de 28 dias; enquanto isso, se ainda estiver no alívio, o Início mostra
      "Quero descer para ..." para o atleta pedir quando quiser. Aceitou: degrau inicial do subnível novo, sem alívio, e só
      sugere subir com evidência nova ou depois de 6 semanas. Competição: na Realização espera.
    - Pedido de treino mais leve com o motivo novo **"Os treinos estão pesados"**: desce um passo na hora (degrau ou
      alívio). "Estou cansado" continua só naquele treino.
    - O alívio vale no gerador novo (biblioteca nova). Configuração: `series/regras.json → ritmos.alivio`.

> ## ⚠️ OBRIGATÓRIO ANTES DE TERMINAR O APLICATIVO: revisar as séries do Específico e da Saúde (DEC-C103)
>
> A DEC-L15 aprovou só 15 séries, e nenhuma é de RP nem da Realização. Por isso, por decisão do treinador
> (2026-11-30), as outras continuam valendo: o app ajusta cada uma às regras novas (tiro menor que a prova,
> volume de RP, descansos pela razão). Falta a auditoria das 140 séries (prova alvo, intensidades, descansos,
> volume, nível), junto com a marcação do tipo de cada série.

> ## ⚠️ A DECIDIR: faixas da viabilidade da meta ajustadas pela evolução do atleta (treinador, 2026-11-30)
>
> Hoje as faixas são fixas para todos: até 0,25%/semana compatível, até 0,5% desafiadora, acima disso pouco
> compatível. Ideia do treinador: comparar com a evolução que o próprio atleta já mostrou. Se ele bate metas
> que o app chamou de "pouco compatíveis" (ex.: 100 m em 1'20" e meta 1'12", e ele faz), as faixas dele se
> reajustam para cima. Combina com a DEC-C105 (taxa demonstrada de evolução, histórico, regularidade).
> O treinador ainda vai pensar se implementa; não fazer sem a decisão dele.

> ## Ao publicar o app (DEC-L35)
>
> Configurar `TRUST_PROXY` com o número de proxies na frente do servidor (normalmente 1), para o limite de
> tentativas pegar o IP real de quem errou. Sem isso, atrás do proxy, todos dividem o mesmo IP.

> ## Ao publicar o app (DEC-L33, DEC-L34)
>
> - **Resend:** configurar `RESEND_API_KEY` e `EMAIL_FROM` (ex.: `NeWave <ola@seudominio.com>`, com o domínio verificado no Resend). Sem eles, os emails aparecem no terminal.
> - **Confirmação de email:** `EMAIL_CONFIRMATION=1` liga. Quem já tem conta com senha recebe o link no próximo login.
> - **Deep link** dos emails no celular (Universal Links / App Links): na publicação, com o domínio.

> ## Administrador (DEC-L45)
>
> O papel é definido só na configuração do servidor: `ADMIN_EMAILS=email1@...,email2@...`. Quem tem esse
> email vê "Administração" no Perfil. Edição de séries pela tela: depois (até lá, pelos arquivos).

25. ✅ **Feito em 2026-12-05.** **Nado diferente em cada série + alternar a cada repetição** (usuário, 2026-12-04; fazer amanhã). Hoje o
    "Nado diferente em cada série" dá um nado por série e bloco. Precisa permitir, em cada série, também
    alternar o nado a cada repetição. Ex.: 4 x 4 x 75, na 1ª série crawl / estilo / crawl / estilo; em outra,
    medley / estilo.

26. ✅ **Feito em 2026-12-05.** **Modo dividido dentro da repetição** (usuário, 2026-12-04; discutir e fazer amanhã). Ex.: dentro da MESMA
    série de 4 x 75, cada repetição dividida de um jeito: 1ª 50 nadando + 25 forte; 2ª 25 nadando + 25 forte + 25 nadando;
    3ª 25 forte + 50 nadando; 4ª 75 forte. (Repetindo nas 4 séries do 4 x 4 x 75; também deve dar para mudar por série.) Vale para qualquer nado e também para saúde e emagrecimento; o usuário quer liberdade na metragem.
    Ideia: cada repetição em trechos (metros + modo, e talvez nado), como a troca de nado, mas para o modo,
    combinando com o "alternar a cada repetição".

27. ✅ **Feito em 2026-12-05.** **Saída do meio da piscina** (usuário, 2026-12-04; fazer amanhã). Ex.: 8 x 25, 16 x 25, 10 x 50 do meio,
    para treinar viradas. Ideia: marcação no bloco "saída do meio da piscina" (aparece no texto).

28. ✅ **Feito em 2026-12-05.** **Alternar a cada repetição: todas e em grupos** (usuário, 2026-12-04; fazer amanhã). Poder definir cada
    repetição (ex.: 8 repetições, cada uma diferente) e agrupar repetições (ex.: 16 x 100: 1ª–4ª de um jeito,
    5ª–8ª de outro, 9ª–12ª, 13ª–16ª). Principalmente para iniciação e saúde/emagrecimento.

29. ✅ **Feito em 2026-12-05.** **Nadando / perna / braço / ondulação submersa no bloco** (usuário, 2026-12-05; proposta, aguardando ok).
    Campo novo no bloco, "Como": nadando (padrão), perna, braço, ondulação submersa. Permite na mesma série
    ex.: 2 x 12,5 perna crawl máximo + 4 x 12,5 nadando crawl máximo; 4 x 15 e 4 x 25 ondulação submersa.

30. ✅ **Feito em 2026-12-05 (cadastro; o gerador usa na Etapa 2: falta decidir frequência, só 50/100?, principal 1 e 2).** **Parte nova entre a técnica e a principal** (usuário, 2026-12-05; proposta, aguardando ok e nome).
    Para séries curtas de estímulo (ondulação submersa 4 x 15 / 4 x 25, pernada máxima 4 x 15 c/ pé de pato e
    paraquedas). Ordem do treino de velocista: aquecimento → técnica (na maioria dos dias) → esta parte (de vez
    em quando) → principal (às vezes principal 1 e 2). Nome sugerido: "Complemento" (ou "Reforço"/"Específico").
    A decidir: com que frequência entra, se só para provas de 50/100, e como fica a principal 1 e 2.
    - ✅ **Decidido (usuário, 2026-12-05):** só para quem nada **50 e 100**. **Transição:** chance alta.
      **Acumulação:** pouca, crescendo perto da troca para a Transição (no fim da Acumulação aparece mais que no
      começo). **Realização:** fica de fora por enquanto (se entrar um dia, com intervalo maior, para não exaurir
      o atleta; o usuário vai pensar).
    - ✅ **Principal 1 e 2** (usuário, 2026-12-05): para quem compete só 50 e 100, a ordem é aquecimento → técnica →
      complemento → principal → às vezes **principal 2**. Pode entrar na **Acumulação e na Transição**. O tempo da
      principal se divide entre as duas por sorteio (sorteia qual é a maior). **Decidido:** entra em **35%** dos
      treinos (o usuário ajusta depois se precisar), divisão **60/40**; no dia com principal 2, a velocidade da
      sobra (pendência 32) não entra (três séries fortes seguidas seria demais). Pendência 30 toda decidida.

    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** complemento: Transição 70%; Acumulação de 10% no começo a 40% no fim; Realização 0 (valores iniciais, ajustáveis). Principal 2: 35%, 60/40 sorteando a maior, só quem compete só 50/100, Acumulação e Transição.
31. ✅ **Feito em 2026-12-05 (na anamnese o atleta continua marcando só "Paraquedas"; confirmar).** **Paraquedas em 3 tamanhos e aviso** (usuário, 2026-12-05; proposta, aguardando ok). Pequeno (PqP), médio
    (PqM), grande (PqG). No treino, um aviso como o do solto: "Se não sair do lugar com o PqG, use o PqM até
    ganhar força" (um nível abaixo; PqM → PqP). ✅ Decidido (usuário, 2026-12-05): a anamnese continua só com
    "Paraquedas"; quem tem paraquedas tem os 3 tamanhos (o kit vem com pequeno, médio e grande).

32. **Provas de 50/100: principal primeiro, velocidade no que sobrar, um nível abaixo** (usuário, 2026-12-05;
    Etapa 2, complementa a 21). Para quem nada 50 e 100, escolher a série principal primeiro; a metragem que
    sobrar vai para uma série de velocidade, que cai um nível de intensidade (ex.: máximo → A3, A3 → A2).
    Decidido: o máximo é o Forte; Forte → A3 → A2 → A1 (o A1 fica como está). AC, NEG, POS e saída e chegada
    não entram em séries de velocidade (não mudam).

    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** velocidade da sobra um nível abaixo (a partir de 100 m de sobra); não entra no dia com principal 2.
33. **Iniciante: segunda série principal quando sobra muita metragem** (usuário, 2026-12-05; Etapa 2). Vale para
    o iniciante com qualquer número de provas. Se a principal escolhida for curta (ex.: 8 x 25) e sobrar muita
    metragem, entra mais uma série principal:
    - só nada crawl: a segunda também é de crawl;
    - nada outro estilo: se a primeira foi de crawl, a segunda é de estilo, e vice-versa.
    Decidido: "muita metragem" = sobrar 30% ou mais do volume da principal. Enquanto continuar sobrando 30% ou
    mais, vai entrando mais série, sempre alternando crawl / estilo (quem só nada crawl: todas de crawl).
    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** iniciante: sobra ≥ 30% → mais uma principal, alternando crawl / estilo.
34. **Séries com nados específicos só para quem nada medley / 4 estilos** (usuário, 2026-12-05) — Etapa 2 (gerador).
    Séries que trazem borboleta, costas ou peito escritos (ex.: 4 x 75 com 50 borboleta + 25 costas, 50 costas +
    25 peito...) só vão para quem nada medley ou os 4 estilos. Quem não nada não recebe.
35. **Dia de volume na Acumulação** (usuário, 2026-12-05): decidido; **entra junto com a Etapa 2** (usuário, 2026-12-05)
    (amplia a "principal única e longa" que já existe).
    - Só na Acumulação. Do intermediário para cima (iniciante não). Para prova de 200 / 400+ e para
      condicionamento sem prova.
    - Frequência (a mesma da principal longa): 1x por semana → um a cada 3 semanas; 2 ou 3x → a cada 2
      semanas; 4x ou mais → toda semana.
    - Pelo tempo do treino:
      - **mais de 1h30 (1h30 exato entra aqui):** igual à principal única e longa de hoje, sem mudar nada;
      - **mais de 1h até menos de 1h30:** aquecimento 10%, perna 15%, principal 75% e 100 m de soltura;
      - **até 1h (1h exato entra aqui):** aquecimento 10%, principal 90% e 100 m de soltura.
        Vale também para quem tem uma principal só no treino.
    - Treino de 30 min: sem a soltura (para não tirar metragem da principal).
    - Velocidade curta (no máximo 4 x 25 forte) só quando sobrar tempo, nos grupos de até 1h e de 1h a 1h30.
    - Sem técnica e sem solto. Principal aeróbica (A1/A2), podendo ter um pouco de A3 no fim (o usuário
      ainda vai criar uma regra própria para a 1ª Acumulação).
    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** dia de volume: quando entra (fase, nível, prova, frequência) e as partes pelo tempo do treino.
    - ✅ **Ligado na v0.7.14** (usuário, 2026-12-06: "ele não aparece"): faltava chamar no gerador. Aulas de uma principal (menos de 90 min), mesma frequência da principal única; quando a série não chega no tempo da aula, entra mais uma série principal (até 2). A velocidade opcional (4 x 25 forte) ficou de fora.
36. **Card mais limpo, no estilo do caderno do treinador** (usuário, 2026-12-05) — Etapa 2, junto com a biblioteca nova. **Decidido (usuário, 2026-12-05): este é o formato oficial de exibição da série principal, no card e na tela cheia.**
    - O que é igual em todas as séries vai uma vez só, na linha de cima (vezes x repetições x metragem, nado,
      intervalo entre as séries). O que muda vai embaixo, uma série (ou um bloco) por linha, uma abaixo da outra.
    - Em cada linha: **modo antes do material**, depois a saída à direita (a/c sempre escrito). Saída igual em
      todas: uma vez só, na linha de cima.
    - Pirâmide (blocos diferentes): uma linha por bloco. Nado diferente por série: "Nado:" com uma série por linha.
    - **Vezes à esquerda da barra** (usuário, 2026-12-05): a quantidade de vezes que a série se repete (até "1x")
      fica antes da barra vertical, com o intervalo entre as séries embaixo dele; a barra e os blocos vão para o lado.
      Ex.:        ┃ 1 x 400 · c/PÉ + PALM   a/c 5'40"
              1x  ┃ 2 x 200 · c/PÉ          a/c 2'55"
                  ┃ 4 x 100 · c/PÉ + PALM   a/c 1'25"
                  ┃ 8 x 50 · c/PÉ           a/c 45"
      Quando todas as séries têm o mesmo bloco, vezes e bloco juntos à esquerda (ex.: "3 x 8 x 50 CR" com
      "c/2'" embaixo) e, na barra, uma série por linha (1ª série: A1 (45") · NAD  a/c 1').
    - **Para quem vê pela 1ª vez** (usuário, 2026-12-05): na 1ª preparação, uma frase por extenso embaixo da série
      (ex.: "3 séries de 8 repetições de 50 m crawl, com 2' de descanso entre as séries."); depois some. E o ícone
      do glossário no "3 x 8 x 50" e no "a/c" (sempre).
    - Uma saída só (a do atleta), siglas com o glossário (por extenso na 1ª preparação).
    - Ex.: 3 x 8 x 50 CR · c/2' de intervalo entre as séries
           1ª série: A1 (45") · NAD          a/c 1'
           2ª série: A2 (42") · c/PÉ         a/c 55"
           3ª série: A3 (39") · c/PÉ + PALM  a/c 55"
    - **Tempo de nado junto do modo** (usuário, 2026-12-05): quem já tem tempos, mas não sabe o A1/A2/A3 dele, vê
      no card o tempo que deve nadar cada repetição, sem palavras (sem leve/moderado/forte): só o tempo, em
      segundos ou em minutos e segundos acima de 1 minuto. Sempre, para todos, tempo exato. Formato: modo, o tempo
      entre parênteses, ponto (·) e o material. Ex.: 1ª série: A1 (45") · NAD  a/c 1'; 2ª série: A2 (42") · c/PÉ
      a/c 55"; num 100: A2 (1'25") · ... Vale também para o AC (melhor tempo + os segundos).
      POS, NEG, sai/che e Virada: sem tempo. Repetições diferentes dentro da série: "Cada série:" e uma
      repetição por linha (ex.: 4 x 4 x 50 CR: 1º 50 POS / 2º NEG / 3º sai/che / 4º Virada).
    - **Material variando por série em colunas** (usuário, 2026-12-05): blocos iguais e só o material mudando de
      uma série para outra → colunas 1ª, 2ª, 3ª... lado a lado, a/c embaixo do bloco (testado no card com 4
      séries: cabe no celular; com mais de 4, voltar a "1ª série:", "2ª série:" uma embaixo da outra).
    - **Tela cheia** (usuário, 2026-12-05): a série principal aparece só no formato novo, igual ao card (sai a
      tabela Metragem/Modo/Estilo/Material/Saída dela); as outras partes seguem com a tabela atual. O "Relógio de
      saída" continua.
    - ✅ **Feito no gerador novo (v0.6.95, aparece quando a Etapa 3 ligar):** `server/geradorNovo/caderno.js` monta o
      modelo e o card desenha (`SerieCaderno`), no carrossel e na tela cheia; frase por extenso só na 1ª preparação;
      fotos em docs/fotos/caderno-*.png.
    - ✅ **Ajuste do usuário (2026-12-05):** chave `{` = cada linha é uma série inteira; seta para baixo = cada linha
      é uma repetição; a/c sempre no fim da linha (igual em todas: uma vez, no fim); colunas só na pirâmide ou com
      volumes diferentes e material mudando por série; descrições (A1 (43"), 10 AC, NEG, 75 NAD + 25 Forte) com a
      letra um pouco menor. Pirâmide e volume crescente/decrescente também em chave; a seta de um bloco fica na
      frente dele, com o bloco no meio da seta; repetições iguais seguidas juntam ("2x c/PÉ + PALM", "2x c/PALM"),
      alternadas não; agrupadas em "Nx", o desenho é a chave (não a seta); letra do caderno 11 px.
37. **Tempo em faixa** (usuário, 2026-12-05) — Etapa 2 (regra fechada no fim deste item).
    - Como ele faz hoje: parte da saída e do descanso que quer garantir. Ex.: 6 x 150 CR a/c 3', descanso mínimo
      de 30" → nadar entre 2'20" e 2'30" (no card: A2 (2'20" a 2'30") · NAD  a/c 3').
    - Quando sabe que o atleta não vai conseguir: aumenta o descanso (saída maior) ou muda a faixa. Não é fixo.
    - No criador: marcação "Tempo em faixa" no bloco (só nas séries que ele escolher). Falta decidir o cálculo.
    - **Regra proposta pelo usuário (2026-12-05):** tempo de cima da faixa = saída − descanso mínimo; tempo de baixo
      = o de cima − 10" (sempre 10", para testar se o atleta já melhorou). Ex.: a/c 3', descanso mínimo 30" →
      2'30" a 2'20".
    - Decidido: o **descanso mínimo é escolhido na série** (no criador). A **saída vem do cálculo do app** (pelo
      modo e pelo tempo do atleta) e a faixa sai dela. Ex.: 6 x 200, descanso 40", atleta a/c 4' → 3'20" a 3'10".
    - Os 10" são fixos: a faixa só é usada em repetições longas (150, 200, talvez 250 m). No criador, a marcação
      "Tempo em faixa" só aparece em blocos de 150 m ou mais. Regra fechada; implementar na Etapa 2.
    - **Feito no criador (v0.6.91, 2026-12-05):** marcação "Tempo em faixa" + "Descanso mínimo (seg)" no bloco
      (só de 150 m para cima; campo `faixa` do bloco, em segundos). Falta a Etapa 2: o gerador calcular a faixa
      pela saída do atleta e mostrar no card (ex.: A2 (3'10" a 3'20") · NAD  a/c 4').

38. **Solto, soltura e saúde na biblioteca nova** (usuário, 2026-12-05) — feito nos dados; regras para a Etapa 2.
    - Solto e soltura da biblioteca antiga entraram na nova (nº 318 a 322): 100, 200, 4 x 25 e 2 x 50 nas duas
      partes e 400 só na soltura, todos "Pode ser feito com pull buoy.". A biblioteca nova não tem os campos
      antigos; o gerador da Etapa 2 precisa manter as regras: **4 x 25 e 2 x 50 (nº 321, 322) só para quem nada até
      100 m sem parar**; **400 (nº 320) só em treino de mais de 1h30, e menos vezes (peso 0,25)**.
    - Séries principais de saúde da biblioteca de saúde (nº 323 a 381): todas menos o misto, **sem nível** (avulsas),
      e as repetidas entre os níveis uma vez só (3 x 3' A2 e 3 x 3' progressivo). Intensivo → tipo Resistência; os
      outros → Aeróbica. A nota de cada uma virou trechos (ex.: 25 A3 + 75 A1), alternando A1/A2 ou a observação.
    - **Metragem que sobra** (usuário, 2026-12-05): no treino de saúde, se sobra metragem depois da série
      principal, o gerador põe mais uma série, e assim por diante (como hoje no módulo de saúde).

    - ✅ **Feito no gerador novo (v0.6.94, desligado até a Etapa 3):** saúde: sobra ≥ 300 m → mais uma série (o mesmo limite do módulo de saúde de hoje).
    - ✅ **Feito no gerador novo (v0.6.96, desligado até a Etapa 3):** solto e soltura pelo formato da série (sem
      depender do número): fracionado (até 100 m em repetições) só para quem nada até 100 m sem parar; 400 m ou
      mais só em treino de mais de 1h30, com peso 0,25.
    - ✅ **Repetição e distância sem parar (usuário, 2026-12-05), em todas as partes:** a repetição pode ter no
      máximo o **dobro** do que o atleta nada sem parar (ex.: nada 50 m → até 100 m: 10 x 100, 1 x 75...), para ele
      evoluir em metragem aos poucos; e quando passa do que ele nada, **de preferência com material** (a variação com
      material nesses blocos vale 3x; a série sem essa opção vale 1/3). Vale o menor valor da faixa da anamnese
      (50–100 m → 50 m). No lugar da regra antiga de dividir as repetições (4 x 100 → 8 x 50). Dia de saúde: séries de saúde (sem nível, sem fase, sem
      prova), volume da principal de 85% subindo 1% por treino até 100% e velocidade em 5% dos dias (as regras de
      server/saude/regras.json).
39. **Regras do gerador com a biblioteca nova** (usuário, 2026-12-05) — Etapa 2.
    - **Prioridade do nível (decidido: por peso):** dentro do que o atleta pode receber (séries do subnível dele ou
      sem nível), as marcadas para o subnível dele têm o dobro de chance; soma-se aos pesos de fase ("Fases no
      sorteio" em `_reversa_sdd/forward/biblioteca-nova.md`).
    - **Série marcada para um nível nunca vai para outro** (já era regra). A pendência 23 fica conciliada: a série
      completa que entra no lugar da cortada é uma do nível do atleta ou sem nível, nunca de outro nível.
    - **AC para Iniciante 1 e 2 e Intermediário 1 (decidido):** só se competem em prova de 50 ou 100 m; fora
      isso, nenhuma série com AC para eles (nem as sem nível). Hoje o gerador antigo dá AC na Transição para
      qualquer iniciante com tempos: corrigir na Etapa 2 (usuário, 2026-12-05).
    - **AC só depois da 1ª Transição (decidido):** em cada periodização, nenhuma série com AC para ninguém até o
      atleta fazer a 1ª fase de Transição. Na 1ª Acumulação, preferência (peso maior) por séries aeróbicas.
    - **Resistência com prioridade na Transição** para quem compete (peso maior). Decidido: as resistências
      marcadas só para a Acumulação também entram na Transição, com menos chance que as marcadas para a Transição
      (responde a pendência 19 para o tipo resistência).
    - **Variação de equipamento:** o gerador escolhe entre as variações cadastradas que o atleta pode fazer;
      nunca inventa combinações (confirmado).
    - **Sem equipamento perto da prova (decidido):** preferência por variação sem material (nadando) pela fase:
      Acumulação pouca, Transição média, Realização alta.
    - **Card:** equipamento igual em todas as séries aparece uma vez só (formato da pendência 36).
    - ✅ **Feito (v0.6.93, 2026-12-05):** escolha das séries em `server/geradorNovo/escolha.js` (desligado) e o AC do
      gerador atual pelo nível. Detalhes em `_reversa_sdd/forward/biblioteca-nova.md` ("Etapa 2.2"). Buracos da
      biblioteca achados na simulação: Realização de 200/400/sem prova para Iniciante 1 e 2 (1 série principal só) e
      Intermediário 1 (2); perna para quem compete em 50/100 (1 série).

40. ✅ **Perna para quem compete em 50/100** (usuário, 2026-12-05) — resolvido pelo usuário. Para quem compete só
    em 50/100, **todos os treinos** (na grande maioria são de velocidade, com as séries misturadas) seguem a
    estrutura: aquecimento, técnica, complemento, **Série principal 1** e **Série principal 2** — **sem parte de perna** (nomes do usuário, 2026-12-06). É essa estrutura
    que baliza o cadastro das séries para esses atletas. A pernada vem dentro das
    séries de principal e de complemento que o usuário cadastra; o app só monta as partes, sem criar perna separada.
    (A Realização que falta na biblioteca — iniciante e 50/100 — o usuário cadastra depois, inclusive após a Etapa 3.)

41. ✅ **Nível pela distância sem parar** (usuário, 2026-12-05; feito em v0.6.97). Teto: até 50 m → Iniciante 1; de 50
    a 200 m → até Iniciante 2; de 200 a 400 m → até Intermediário 1; mais de 400 m → como estava (os pontos decidem).
    Antes (DEC-L04): até 100 m → Iniciante 1; até 400 m → até Iniciante 2; Intermediário só com mais de 400 m.
    - Escolhas do app (o usuário não respondeu; pode mudar): o velocista sem teste segue a mesma tabela (antes ia
      direto para Iniciante 2); o condicionamento continua por distância — o Intermediário 1 que nada de 200 a 400 m
      segue sem o teste de 400 m até nadar 400 m sem parar.
    - Quem já usa o app não muda sozinho: na próxima preparação recebe a sugestão de subir (reclassificação).

42. **Teto de metragem para quem compete só 50/100** (usuário, 2026-12-06) — para a Etapa 3. Teto por treino:
    1.000 m para quem compete só 50 m; 1.500 m com 100 m (ou 50 e 100). A conta da fase continua (Acumulação >
    Transição > Realização) e o teto vale por cima dela. O tempo da aula que sobra: **o treino fica mais curto**;
    pode aumentar um pouco o descanso entre as repetições e entre as séries, nada exagerado — valor inicial do app
    (o usuário ajusta): +5" no descanso de cada repetição e +30" no intervalo entre as séries.
    - Antes da Etapa 3 o usuário cadastra as séries de Realização de todas as metragens.
43. **Sem série balizadora para quem compete só 50/100** (usuário, 2026-12-06) — feito (v0.7.2). O balizamento
    são os testes de 50 e de 100 e a competição; a balizadora (4 x 100 A2) é difícil de medir para eles.
