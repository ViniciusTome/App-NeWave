# Forward · Avaliação do bloco e da periodização (DEC-L18 item 6, DEC-C07, C08, C71, C111; DV-40)

> Aprovado pelo usuário em 2026-11-30 (as três etapas).

## Como estava (conferido em 2026-11-30)

- A carga do atleta já passava de um bloco para o outro sem zerar.
- Não havia avaliação no fim do bloco, nem o questionário de fim de periodização (C71), nem o pós-competição (C111).

## Etapa 1 · Avaliação automática no fim do bloco (feita)

- **Quando:** a prova alvo passou, o condicionamento concluiu as 8 semanas ou o bloco do misto/saúde acabou.
- **Indicadores (DEC-C08):**
  - todos: presença, notas × esforço esperado, treinos pesados;
  - iniciante e intermediário: ritmo médio (fim × início do bloco) e testes;
  - avançado: testes e notas (manter também é bom).
- **Situação:**
  - **sobrecarga:** média das notas 1,5 ou mais acima do esperado, 30% ou mais dos treinos pesados, ou presença abaixo de 60%;
  - **evoluiu:** teste mais rápido, ou ritmo 2% mais rápido (iniciante e intermediário);
  - **sem dados:** menos de 6 treinos com nota (DEC-C07: não presume evolução);
  - **manteve:** o resto.
- **Ajuste do próximo bloco:** evoluiu +10% na carga; sobrecarga −10%; manteve ou sem dados, igual. A carga continua de onde parou. Na saúde, o mesmo passo no volume da saúde.
- **Tela:** card "Resumo do bloco" no Início, com o que foi feito e o que muda.
- **Configuração:** `series/regras.json → avaliacaoDoBloco`.

## Etapa 2 · Avaliação opcional do bloco pelo atleta, DEC-C71 (feita)

- No card "Resumo do bloco", o botão "Avaliar o bloco (opcional)"; nunca bloqueia nada.
- Perguntas só dos estímulos que o bloco teve (velocidade, série principal, pernada, fôlego, força), com 4 opções: melhorei, igual, ficou difícil, não sei; e uma observação opcional.
- As respostas complementam os indicadores e **não mudam o treino sozinhas**.
- No Desempenho, "Avaliações dos blocos": cada bloco com a situação e as respostas (dá para avaliar depois ou editar).
- Comparação entre blocos: o mesmo estímulo "ficou difícil" em 2 blocos seguidos vira um ponto de atenção ("vale conversar com o treinador ou reavaliar").

## Etapa 3 · Avaliação pós-competição, DEC-C111 (feita)

- Quando a prova alvo passa, o app cria uma avaliação por **prova e estilo** da competição (as respostas não se misturam entre provas).
- **Perguntas por toque:**
  - resistência de velocidade no final;
  - fôlego;
  - distribuição do ritmo;
  - técnica no cansaço;
  - trecho em que começou a dificuldade, adaptado à distância (50 m: 1ª ou 2ª metade; as outras: início, meio e final em metros);
  - observação opcional.
- **Resultado:** o tempo da prova é pedido quando falta. "Não nadei esta prova" descarta a avaliação.
- **Onde:** botão "Avaliar a prova" no aviso do Início depois da prova; dá para responder depois.
- **Obrigatória antes de gerar a próxima periodização**, mas só das provas que entram nela (mesma distância e estilo). No "Gerar treinos", o app mostra a avaliação e volta ao resumo.
- **As outras provas** ficam pendentes por uma periodização e depois são descartadas.

## Fechamento

DV-40 resolvida (DEC-L18 item 6, DEC-C71, DEC-C111).
