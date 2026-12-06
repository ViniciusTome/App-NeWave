# Forward · Biblioteca nova de séries (usuário, 2026-12-01)

> O treinador cadastra as séries completas no painel do administrador e o app passa a usar só elas.
> A biblioteca atual continua valendo até o treinador dizer que a nova terminou.

## Cadastro (painel do administrador → aba "Séries")

- **Para quem** (usuário, 2026-12-01): treinamento e condicionamento, saúde e emagrecimento, **ou os dois** (a mesma série serve para os dois, sem repetir o cadastro). A série aparece na aba de cada grupo marcado; o aviso de série igual compara com as que têm algum grupo em comum.
- **Rótulo:** a parte do treino onde a série entra (aquecimento, velocidade, solto, principal, perna, soltura); uma ou mais (ex.: solto e soltura).
- **Fases** (usuário, 2026-12-01): Acumulação, Transição e/ou Realização em que a série é usada **com prioridade** (uma ou mais; nenhuma marcada = qualquer fase).
- **Para provas de** (usuário, 2026-12-01): 50, 100, 200, 400 ou mais (uma ou mais; nenhuma = qualquer). Ex.: séries de velocidade para 50 e 100.
- **Níveis** (usuário, 2026-12-01): Iniciante 1 e 2, Intermediário 1, 2 e 3, Avançado 1 e 2, Elite (um ou mais; nenhum = todos). Na Etapa 2, o atleta só recebe séries do subnível dele (ou sem nível marcado).
- **Tipo:** aeróbica, resistência, velocidade, muscular, técnica, recuperação.
- **Nº de séries** e **intervalo entre as séries** (opcional).
- **Blocos ou degraus:** repetições, metragem (múltiplos de 25), modo, nado e **descanso entre as repetições** (opcional: preenchido, o app usa; vazio, o app calcula pelos tempos do atleta).
- **Por tempo** (usuário, 2026-12-01): o bloco pode ser por tempo em vez de metragem (ex.: 3 x 5' · A1 · D30"); a pirâmide compara repetições × tempo. Troca de nado só com metragem. A lista mostra metros e minutos.
- **Metragem livre, de 5 em 5 m** (usuário, 2026-12-01): em série para provas de 50 ou 100 m, ou de velocidade (tipo ou rótulo); ex.: 25, 30, 35, 40, 45; também 12,5 m, 37,5 m… (meia piscina; usuário, 2026-12-04). Nas outras, múltiplos de 25.
- **Pirâmide:** degraus na ordem, no mínimo 2, todos com a mesma metragem (repetições × metragem).
- **Intervalo entre os blocos de repetições** (opcional, usuário 2026-12-01): um para cada troca de bloco ("Intervalo até o bloco N"); vazio = sem intervalo. Ex.: 1×400 → 2×200 sem intervalo; 2×200 → 4×100 com 1'.
- **Série fixa:** o app nunca diminui; entra inteira ou ele escolhe outra (ex.: 1×200 · 2×100 · 1×200 · 2×100). **Parâmetro de evolução:** pode repetir na periodização.
- **🔒 Travada** (usuário, 2026-12-01): repetições e metragem travadas; o gerador só pode mudar o **número de séries** (Etapa 2).
- **Variações de equipamento:** na mesma série, cada variação com o material de cada bloco.
- **Como** (usuário, 2026-12-05): no bloco (e em cada item do alternar), nadando (padrão), perna, braço ou ondulação submersa. Ex.: 2 x 12,5 m · Forte · perna · crawl; 4 x 15 m · Forte · ondulação submersa (o nado não aparece no texto da ondulação).
- **Saída do meio da piscina** (usuário, 2026-12-05): marcação no bloco, para treinar viradas ("8 x 25 m do meio").
- **Trechos dentro da repetição** (usuário, 2026-12-05): a repetição dividida em 2 a 6 trechos, cada um com metros e modo, somando a metragem. Pode ser no bloco todo ou em cada item do alternar. Ex.: 4 x 75 · 1ª 50 nadando + 25 Forte / 2ª 25 nadando + 25 Forte + 25 nadando / 3ª 25 Forte + 50 nadando / 4ª Forte.
- **Alternar em grupos** (usuário, 2026-12-05): cada item da sequência vale para N repetições seguidas (de 2 a 20 itens). Ex.: 16 x 100 · 1ª–4ª A1 / 5ª–8ª A2 / 9ª–12ª A1 / 13ª–16ª A3. Se a soma for menor que as repetições, a sequência se repete; se der exatamente as repetições, o texto mostra cada uma (1ª, 2ª...).
- **Nado de cada série alternando** (usuário, 2026-12-05): no "Nado diferente em cada série", cada série pode alternar o nado a cada repetição (botão "Alternar"). Ex.: 1ª série 75 alternando crawl / melhor estilo; 2ª série medley / melhor estilo. Também dá para **alternar modo e nado a cada repetição só naquela série** (botão "Alternar modo e nado"), com o mesmo editor do bloco (repetições, modo, como, nado, troca e trechos). Ex.: (2x) 4 x 50 · 1ª série: 50 alternando Forte crawl / melhor estilo; 2ª série: 50 costas. O modo do bloco não aparece na linha do bloco quando alguma série tem a própria alternância.
- **Salvar e fazer outra versão** (usuário, 2026-12-05): botão no formulário que salva a série e deixa o formulário preenchido como série nova, para trocar só o nado (crawl / estilo / misto) ou outro detalhe e salvar de novo, sem abrir outra aba. Se nada mudar, o botão fica travado (seria série repetida).
- **Nado e "como" em cada trecho** (usuário, 2026-12-05): no "Dividir a repetição em trechos", cada trecho pode ter o próprio nado e o próprio "como" (nadando, perna, braço, ondulação); em branco, vale o da repetição. Ex.: 4 x 75 · 1ª 50 borboleta + 25 costas / 2ª 50 costas + 25 peito / 3ª 50 peito + 25 crawl / 4ª 50 crawl + 25 borboleta; 8 x 50 · 25 Forte crawl + 25 perna de costas. Não dá para usar junto com a troca de nado. Séries assim só para quem nada medley / 4 estilos (pendência 34, Etapa 2).
- **Modos Ritmo de prova (RP) e Virada** (usuário, 2026-12-05): no Modo do criador. Virada (pendência 11): nada normal; nos últimos 5 m (bandeirinha) acelera, faz a virada e o submerso em velocidade (passando da bandeirinha) e volta ao ritmo normal. Está no glossário. Ritmo de prova: o da meta (como no modelo Específico), na Etapa 2.
- **Outros públicos** (usuário, 2026-12-05): a MESMA série, idêntica, para outro grupo de atletas. Cada público tem as próprias fases, níveis e provas; o 1º são os campos de sempre, e os outros entram com "+ Outro público" (até 5 no total). Na Etapa 2 a série serve a quem servir a **qualquer** público. Ex.: 10 x 50 A2: Iniciante 1 e 2 em qualquer fase, ou provas de 50/100 só na Acumulação. Público repetido dá erro. Se muda qualquer coisa da série (modo, metragem, nado, equipamento), é outra série, e não outro público.
- **Complemento** (usuário, 2026-12-05): parte nova, entre a técnica e a principal, para séries curtas de estímulo (ondulação submersa 4 x 15 / 4 x 25, pernada máxima 4 x 15 c/ pé de pato e paraquedas). Treino do velocista: aquecimento → técnica (na maioria dos dias) → complemento (de vez em quando) → principal (às vezes principal 1 e 2). Já dá para cadastrar; o gerador usa na Etapa 2. A decidir antes da Etapa 2: com que frequência entra, se só para quem nada 50/100, e a principal 1 e 2.
- **Paraquedas em 3 tamanhos** (usuário, 2026-12-05): pequeno (PqP), médio (PqM) e grande (PqG) no equipamento da série. Com PqG ou PqM, o texto da série (e o card no treino) leva o aviso "Se não conseguir sair do lugar com o PqG, use o PqM até ganhar força." (um tamanho abaixo; PqP não tem aviso). Na anamnese o atleta continua marcando só "Paraquedas": na Etapa 2, quem tem paraquedas recebe as séries de qualquer tamanho (confirmar com o usuário se ele quer o atleta marcando os tamanhos).
- Saída do meio, perna, braço e ondulação contam na comparação de série igual (8 x 25 do meio não é igual a 8 x 25).
- **Nado** (usuário, 2026-12-01): além de crawl, costas, peito, borboleta, medley, livre, melhor estilo e estilo da prova, também **2º estilo** e **pior estilo** (o app troca pelo estilo do atleta).
- **Troca de nado na repetição** (usuário, 2026-12-01): a cada 25 m (ida e volta), 50 m ou 100 m, com 2 a 4 nados na ordem. Ex.: 4 x 50 ida borboleta, volta crawl; 2 x 200 medley (borboleta/costas/peito/crawl) trocando a cada 50 m. A metragem tem que ser maior e múltipla da troca.
- **Alternando a cada repetição** (usuário, 2026-12-01): no bloco, uma sequência de 2 a 6 repetições, cada uma com modo e nado; ela se repete até fechar o bloco. Ex.: (3x) 6 x 50 alternando 5 AC / NEG · crawl; 6 x 50 alternando borboleta / 5 AC crawl. Cada repetição da sequência também pode ter troca de nado (ex.: 4 x 50 alternando A1 ida borboleta, volta crawl / NEG crawl).
- **Material diferente em cada repetição** (usuário, 2026-12-01): num bloco com 2 repetições ou mais, o material de cada repetição, sem pirâmide. Ex.: 2 x 800 → 1º c/PÉ, 2º c/PÉ + PALM.
- **Nado diferente em cada série** (usuário, 2026-12-04): com 2 séries ou mais, o nado de cada bloco em cada série, junto com o equipamento por série. Ex.: (2x) 1×200 · 2×100 · 1×200 · 4×50 → 1ª: crawl · medley · crawl · medley, nadando; 2ª: crawl · borboleta · crawl · costas, c/PÉ.
- **Intervalo entre as séries igual ao a cada** (usuário, 2026-12-04): em vez dos segundos, o intervalo é a saída do atleta (ex.: velocidade 3 × 4 × 25 a/c 30" → 30" entre as séries).
- **Medley na troca de nado** (usuário, 2026-12-04): ex.: ida crawl, volta medley. **Tipo Aquecimento** também.
- **Achar as séries:** a lista é separada pela parte do treino e tem filtros de parte, nível (iniciante, intermediário, avançado, elite, sem nível) e tipo.
- **Equipamento diferente em cada série** (usuário, 2026-12-01): com 2 séries ou mais, o material de cada bloco em cada série. Ex.: (3x) 1×200 · 2×100 · 4×50 → 1ª: 200 c/PÉ · 100 c/PALM · 50 nadando; 2ª: 200 nadando · 100 c/PÉ · 50 c/PALM; 3ª: 200 c/PALM · 100 nadando · 50 c/PÉ.
- **Aviso de série igual, em 3 etapas** (usuário, 2026-12-01): compara primeiro a série (nº de séries e, em cada bloco, repetições, metragem ou tempo e nado), depois o modo, depois o equipamento.
  1. Mesma série, modo diferente → "Parecida" (só avisa).
  2. Mesma série e mesmo modo, equipamento diferente → "Igual, só muda o equipamento" (só avisa). Botão **"Adicionar este equipamento como variação da série nº X"**: as variações que faltam entram na série que já existe, sem criar outra.
  3. Tudo igual → "Idêntica": **só esta impede salvar**.
- Ativar/desativar sem apagar; editar; apagar.

## Onde as séries ficam

- No banco do computador onde o painel está aberto (`server/data/newave.db`, que não vai para o GitHub) **e** no arquivo do projeto **`server/series/biblioteca-nova.json`**, atualizado a cada mudança.
- O treinador sobe para o GitHub só esse arquivo. Com o banco vazio (outro computador), o app carrega as séries dele.
- Administrador: a conta cujo e-mail está em `ADMIN_EMAILS` na configuração do servidor (ex.: `ADMIN_EMAILS=seu-email npm run server`).
  - **Conta do admin pronta** (usuário, 2026-12-04): com `ADMIN_PASSWORD`, o servidor cria a conta do 1º e-mail de `ADMIN_EMAILS` ao iniciar, se ainda não existir. A conta já sai com o e-mail confirmado e o tutorial visto; o nome vem de `ADMIN_NAME`. Se a conta já existe, nada muda, nem a senha.
  - O servidor lê `.env.local` na pasta do projeto, se existir; o modelo é `.env.local.example`. Esse arquivo fica só no computador, porque o `.gitignore` não deixa ele subir. O que vier do terminal vale mais que o arquivo.
  - Na conta de admin, o tutorial não abre sozinho; continua disponível pelo "Ver o tutorial".

## Regras do gerador (Etapa 2, ainda não feita)

- **Volume:** o que o treinador escreve é o máximo; o app só diminui, nunca aumenta.
- **Tempos:** o app calcula a saída/descanso pelos tempos do atleta (ou usa o descanso escrito).
- **Bloco sem modo** (usuário, 2026-12-01): vale como **A1** para o tempo: a saída é a do A1 do atleta naquela distância (com descanso escrito, vale o descanso; atleta sem tempos: só o descanso, o escrito ou o padrão do nível e da distância). O card **não mostra o modo**: só aparece o modo que foi cadastrado na série (ex.: "4 x 100 m · CR · a/c 1'50"").
- **Série comum:** pode diminuir o número de séries e as repetições.
- **Pirâmide:** tira degraus inteiros do fim, até o meio (ou até 2 degraus); último recurso: volta à original e corta pela metade (repetições, se todas pares; senão, a metragem, nunca abaixo de 25 m); depois, tira do fim de novo até o meio.
- **Série fixa:** inteira ou nenhuma. Nada cabe: outra série; caso raro, o treino fica um pouco mais curto (as séries têm pelo menos 1.600 m).
- **Variações:** sorteia entre as que o atleta pode fazer (material que ele tem); série + variação não se repete na mesma periodização até acabarem as outras (a de parâmetro de evolução pode repetir).
- **Versões de nado** (usuário, 2026-12-04; Etapa 2, jeito 1): a mesma série pode ter várias versões de nado, criadas no mesmo formulário com "+ Versão". Exemplos: só crawl, só estilo, alternando crawl / estilo ou crawl / estilo / 2º estilo, a cada repetição ou a cada série. Fica um número só na lista, e editar a metragem ou o modo muda todas as versões. O gerador escolhe uma versão que o atleta consegue nadar (só crawl → versão de crawl; sem 2º estilo → sem as versões que usam o 2º estilo). As séries de hoje viram séries com uma versão (a atual).
  - Na biblioteca de hoje: 9 séries são iguais em tudo menos no nado (70/71/72, 52/53, 92/93, 102/107) e virariam 4. Se cada versão puder ter o próprio equipamento, fase e nível, 27 séries virariam 11 (ex.: 69–74, 39/58/59).
  - O que não se repete passa a ser **série + versão + equipamento**; depois de usar uma versão, o gerador prefere outras séries antes de outra versão da mesma.
- **Tempo de espera** (usuário, 2026-12-04; Etapa 2): uma série usada volta ao sorteio depois de um tempo, mesmo que ainda existam séries que nunca foram usadas. Isso evita que uma série boa fique meses parada numa biblioteca grande.
  - Mesma série e mesma versão: espera **4 semanas**. Mesma série com outra versão de nado: **2 semanas**.
  - Passada a espera: peso **1**, contra **3** das nunca usadas na periodização; se for a que melhor cabe (tempo, volume, material), fica com o peso normal.
  - Nunca a mesma série duas vezes na mesma semana. O parâmetro de evolução segue a regra dele, sem espera.
  - A confirmar na Etapa 2: contar em semanas ou em treinos (quem treina 5×/semana gasta séries mais rápido); prazo menor para o iniciante (3 semanas?); se vale para aquecimento e velocidade (poucas séries: sem opção, usa a que esperou mais) ou só para a principal.
- **Parâmetro de evolução** (usuário, 2026-12-01): o treinador marca quantas séries quiser. Na 1ª vez da periodização, o gerador escolhe uma das marcadas que sirva ao atleta (material e volume; se precisar, diminui); nas vezes seguintes (a cada 4 semanas; 3 no iniciante), o atleta repete exatamente a mesma série, do mesmo tamanho, para a comparação valer (DEC-C51). Na próxima periodização, pode ser outra.
- **Fases no sorteio** (usuário, 2026-12-01; pesos iniciais, podem mudar): quanto maior o peso, mais chance.

  | Série | Transição, dia leve (depois de treino forte) | Transição, outros dias | Acumulação | Realização |
  |---|---|---|---|---|
  | Marcada para a fase | 3 | 3 | 3 | 3 |
  | Sem fase marcada | 2 | 2 | 2 | 2 |
  | Só Acumulação, aeróbica | **3** | 1 | — | não entra |
  | Só Acumulação, outros tipos | ⚠️ perguntar ao usuário | ⚠️ perguntar | — | não entra |
  | Marcada para outra fase (demais casos) | não entra | não entra | não entra | não entra |

  - Séries sem A1/A2/A3 o treinador marca como aeróbicas (ritmo base A1).
  - **Realização fica só com as dela** (é uma semana só; não compensa gastar um dia com série de outra fase).
  - ⚠️ **Antes de fazer a Etapa 2, perguntar ao usuário** se as séries só de Acumulação que não são aeróbicas entram na Transição (com chance pequena) ou nunca.
- **Para provas de** (usuário, 2026-12-01; campo já no cadastro): 50, 100, 200, 400 ou mais, qualquer. Quem compete recebe só as séries da distância da prova-alvo (ou "qualquer"); no **condicionamento (sem competição), todas valem**. Ex.: séries de velocidade para 50 e 100.
- **Séries por tempo** (usuário, 2026-12-01): valem também para **quem compete**, principalmente na **iniciação** (não só saúde e condicionamento).
- **Material:** o app só tira por segurança (ex.: lesão no ombro → sem palmar; peito com palmar + boia no máximo 25 m); nunca acrescenta.

## Etapas

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1 | Cadastro no painel do administrador (este documento) | feita |
| 2 | Gerador com a biblioteca nova e as regras acima, desligado | a fazer |
| 3 | Troca para a biblioteca nova, quando o treinador disser que terminou | a fazer |

## Segundo e pior estilo na anamnese (usuário, 2026-12-04)

Para os nados "segundo estilo" e "pior estilo" das séries, entre borboleta, costas e peito (o crawl não conta):
- **Nada 2 deles:** o que não é o melhor é o segundo, sem pergunta nova. Não tem pior.
- **Nada os 3 (medley):** a anamnese pergunta também o segundo estilo, e o que sobra é o pior.
- **Nada 1 ou nenhum:** não tem segundo nem pior.

Ficam no perfil como `secondStroke` (coluna `second_stroke`) e `worstStroke` (calculado). Quem marcou medley antes dessa pergunta escolhe o segundo estilo na próxima vez que editar as respostas. O gerador passa a usar esses estilos na Etapa 2.

## Exibição da série principal (decidido, 2026-12-05)

O formato do caderno do treinador (pendência 36 em `docs/PENDENCIAS.md`) é o modo oficial de mostrar a série principal, no card do carrossel e no treino em tela cheia. Na tela cheia, ele substitui a tabela Metragem/Modo/Estilo/Material/Saída só na série principal; as outras partes seguem com a tabela. O resumo:
- Vezes, bloco (ex.: "3 x 8 x 50"), nado e intervalo à esquerda de uma barra vertical; dentro dela, uma linha por série ou bloco.
- Em cada linha: modo, o tempo do atleta entre parênteses, "·", o material e o a/c.
- Material variando por série com os blocos iguais: colunas 1ª, 2ª... lado a lado, até 4; o a/c fica embaixo do bloco.
- Na 1ª preparação, uma frase por extenso embaixo de cada série.

Implementação na Etapa 2.

## Tempo em faixa no criador (v0.6.91, 2026-12-05)

Pendência 37. Em blocos de 150 m ou mais, o criador tem a marcação "Tempo em faixa" e o campo "Descanso mínimo (seg)". Fica no campo `faixa` do bloco (segundos, de 5 a 600; `null` = sem faixa). A validação recusa a faixa abaixo de 150 m e em blocos por tempo. O texto da série mostra "tempo em faixa (descanso mín. 40")". Na Etapa 2, o gerador calcula a faixa: o tempo de cima é a saída do atleta menos o descanso mínimo, e o de baixo é 10" a menos.

## Solto, soltura e saúde (2026-12-05)

A biblioteca vai a 381 séries: as 317 enviadas pelo usuário (74 novas, nº 244 a 317), mais o solto e a soltura da biblioteca antiga (nº 318 a 322) e 59 séries principais de saúde sem nível (nº 323 a 381; fica de fora o misto). As regras antigas que não cabem nos campos da biblioteca nova estão na pendência 38: o 4x25 e o 2x50 só para quem nada até 100 m sem parar, o 400 só em treino acima de 1h30, e a metragem que sobra vira mais uma série. O gerador as aplica na Etapa 2.

## Etapa 2.1: aba Buscar séries (v0.6.92, 2026-12-05)

Pendência 22. É uma aba nova no admin, ao lado de "Séries", que continua só para criar. A aba tem:
- **Busca por texto:** olha o texto da série, a observação, as marcas (pirâmide, fixa, parâmetro), o tipo e a parte. Ignora acento e maiúsculas. "6 de 150", "6 x 150" e "6x150" são iguais, e um número não acha pedaço de outro ("4x50" não acha "14x50").
- **Volume:** mínimo e máximo, digitando ou com duas barrinhas, de 25 em 25 m. As séries por tempo ficam de fora quando o volume está filtrado.
- **Filtros:** fase (ou sem fase), prova (ou sem prova), modo, nado (inclui a troca, a alternância e o nado de cada série) e equipamento (ou "Sem material").
- **Lista:** cada série tem Editar, Desativar e Apagar, como na aba Séries.

## Etapa 2.2: escolha das séries (v0.6.93, 2026-12-05)

`server/geradorNovo/escolha.js` está desligado: nenhum treino usa este módulo até a Etapa 3. A escolha de uma série para uma parte do treino tem quatro passos.

**1. Filtros (a série precisa passar em todos):**
- ativa;
- para quem (treino ou saúde) e parte do treino;
- AC só depois da 1ª Transição. Iniciante 1 e 2 e Intermediário 1 só com prova de 50 ou 100;
- nados que o atleta nada (pendência 34): dois ou mais estilos escritos, ou medley, só para quem nada os 4; um estilo, só para quem nada esse estilo; melhor, 2º e pior estilo e estilo da prova só para quem os tem;
- pelo menos uma variação com material que o atleta tem (o kit de paraquedas tem os 3 tamanhos; o elástico não está na anamnese);
- público: nível do subnível do atleta ou sem nível; prova da distância dele ou sem prova (no condicionamento sem prova, todas); fase.

**2. Pesos (os valores marcados "inicial" se ajustam nos testes):**

| Situação | Peso |
|---|---|
| Marcada para a fase | 3 |
| Sem fase (também na Realização) | 2 |
| Marcada para outra fase | não entra |
| Na Transição, aeróbica só da Acumulação | 3 no dia leve, 1 nos outros |
| Na Transição, resistência só da Acumulação | 1 |
| Do subnível do atleta | ×2 |
| Resistência na Transição, para quem compete | ×1,5 (inicial) |
| Aeróbica na 1ª Acumulação | ×1,5 (inicial) |

**3. Espera:**
- nunca na mesma semana (a série nem a gêmea);
- a mesma série espera 4 semanas e depois entra com peso 1;
- a gêmea (igual menos o nado e o material, achada sozinha) tem peso 1 nas 2 semanas depois do uso;
- o aquecimento não tem espera;
- se tudo está na espera, entra a que esperou mais.

**4. Variação:** só as cadastradas que o atleta pode fazer. A já usada na periodização perde a vez para as outras. A variação sem material tem peso ×1,25 na Acumulação, ×1,75 na Transição e ×3 na Realização.

**Gerador atual:** desde a v0.6.93, Iniciante 1 e 2 e Intermediário 1 não recebem AC, a não ser que competam em 50 ou 100 (`semACPeloNivel`).

## Etapa 2.3 — ajustar ao tempo e tempos do atleta (v0.6.94, desligado)

`server/geradorNovo/tempo.js` e `server/geradorNovo/montagem.js`.

- **Saídas** pelos tempos do atleta (as funções do gerador atual): sem modo = A1; NEG, POS, saída e chegada e
  Virada = ritmo livre; N AC; Forte = saída da velocidade; RP = ritmo da meta da prova (sem meta: A3);
  descanso escrito somado ao tempo de nado; fator do estilo pelo nado mais lento do bloco. Sem teste de 400 m:
  o descanso no lugar da saída. **Tempo em faixa:** de cima = saída − descanso mínimo; de baixo = 10" a menos.
- **Cortes (só diminui):** comum — número de séries e repetições na mesma proporção; travada — só o número de
  séries; fixa — inteira ou nenhuma; pirâmide — degraus do fim até o meio (mínimo 2), depois a metade e de novo
  do fim. Blocos por tempo contam pela metragem equivalente do atleta.
- **Pendência 23:** cortada abaixo de uma completa que cabe → a completa (do nível ou sem nível). A escolhida
  preenche pelo menos **75%** da metragem da parte quando houver alguma (valor inicial).
- **Sobra:** iniciante ≥ 30% → mais uma principal alternando crawl / estilo; saúde ≥ 300 m → mais uma série;
  só 50/100 → velocidade um nível abaixo (Forte → A3 → A2 → A1; a partir de 100 m; não no dia com principal 2).
- **Principal 2:** 35% dos treinos, 60/40 sorteando a maior, Acumulação e Transição, quem compete só 50/100.
- **Complemento** (só 50/100): Transição 70%; Acumulação 10% → 40% do começo ao fim; Realização fora
  (valores iniciais).
- **Dia de volume:** Acumulação, intermediário para cima, prova de 200 / 400+ ou sem prova; 1x/semana → a cada 3
  semanas, 2–3x → a cada 2, 4x+ → toda semana; ≥ 1h30 igual à principal única e longa; > 1h: aquecimento 10%,
  perna 15%, principal 75% + 100 m de soltura; ≤ 1h: aquecimento 10%, principal 90% + 100 m (30 min sem
  soltura); velocidade no máximo 4 x 25 forte se sobrar tempo.

## Etapa 2.4 — card no formato do caderno (v0.6.95)

`server/geradorNovo/caderno.js` → `cadernoDaSerie(rules, athlete, serie, variacao)` devolve o modelo
`{ esquerda: { quantidade, nado, modo, material, intervalo }, marca, saida, colunas, linhas, frase }`; o treino guarda
em `parte.caderno` e `src/components/Training/SerieCaderno.jsx` desenha no card e na tela cheia (no lugar do
texto/tabela só na série principal). Regras do usuário (2026-12-05):
- **Dois desenhos:** a **chave `{`** — cada linha é uma **série inteira** ("1ª série: NAD", "2ª série: c/PÉ"...);
  a **seta para baixo** (linha reta com a ponta embaixo) — cada linha é **uma repetição**, na ordem (1º A1, 2º A2...;
  ou o material de cada repetição); num bloco, a seta fica na frente dele, com o bloco no meio da seta (ex.: 4 x 12,5
  A3 ↓ 2x c/PÉ + PALM, 2x c/PALM: repetições iguais seguidas juntam em "Nx", e aí o desenho é a chave; alternadas, não).
- Letra do caderno: 11 px; as descrições um pouco menores. Pirâmide e volume crescente ou decrescente: também a chave, um bloco por linha.
- **O a/c sempre no fim da linha**; igual em todas as linhas do desenho: uma vez só, no fim.
- Mesmo estilo e só o material mudando: "3 x 10 x 50 CR A1 (43")" e "c/2'" à esquerda, a chave com uma série por
  linha e o a/c no fim. **Colunas 1ª, 2ª...** só na pirâmide ou com tiros de volumes diferentes e o material
  mudando por série (até 4), com o a/c no fim de cada linha.
- **Descrições com letra um pouco menor**, sem parênteses: A1/A2/A3 com o tempo, AC, NEG, POS, sai/che, Virada,
  Forte, "75 NAD + 25 Forte".
- Série igual de um bloco: tudo numa linha ("10 x 200 CR A1 (3'05") c/PÉ   a/c 3'45"").
- Tempo do atleta no A1/A2/A3, AC e RP; tempo em faixa "A2 (2'20" a 2'30")"; sem teste de 400 m, o descanso no
  lugar do a/c. Ícone do glossário na quantidade e nos termos; frase por extenso só na 1ª preparação.

## Etapa 2.5 — solto, soltura e saúde (v0.6.96, desligado)

- `escolha.js → pesoDoSolto`: no solto e na soltura, pelo formato da série — fracionado (até 100 m em repetições,
  ex.: 4 x 25, 2 x 50) só para quem nada até 100 m sem parar; 400 m ou mais só em treino de mais de 1h30, com peso 0,25. O contexto leva `semPararAte` e `minutos`.
- **Repetição × distância sem parar (todas as partes, usuário):** no máximo o dobro do que o atleta nada sem parar
  (menor valor da faixa da anamnese), para evoluir a metragem aos poucos; passando do que ele nada, de preferência
  com material (variação com material nesses blocos ×3; série sem essa opção ÷3). Substitui a divisão das
  repetições do gerador antigo.
- `saude.js`: contexto do dia de saúde (objetivo saúde, sem fase e sem prova; as séries de saúde são sem nível),
  volume da principal de 85% + 1% por treino até 100%, velocidade em 5% dos dias e a sobra ≥ 300 m virando mais uma
  série (montagem.js). Usa server/saude/regras.json, as mesmas regras do módulo de saúde de hoje.

## Etapa 3 — o treino sai da biblioteca nova (v0.7.0, chave desligada)

Plano aprovado pelo usuário em 2026-12-06 (3.1 a 3.5). Feito nesta parte (3.1 + 3.2):

- **Chave:** `geradorNovo.ligado` em `server/series/regras.json` (padrão `false`); `GERADOR_NOVO=1/0` no servidor manda
  mais. Só as preparações geradas depois de ligar usam o gerador novo; desligar volta ao gerador atual.
- **Montagem** (`server/geradorNovo/treino.js`): a conta do tempo e dos metros de cada parte é a mesma de hoje (tempo
  da aula, fase, feedback, redução da etapa, duas principais, nado contínuo da série de teste). As séries de
  aquecimento, velocidade, solto, perna, soltura e principal vêm da biblioteca nova (tabela do admin), com corte ou
  troca por uma completa e a sobra (iniciante, saúde, 50/100). O card é o do caderno; a montagem fica no plano
  (`novo`, série, variação, original) para refazer com tempo novo ou outra carga.
- **Quem compete só 50/100** (pendências 40 e 42): aquecimento (até 20% do teto), técnica, complemento (sorteado),
  **Série principal 1** e **Série principal 2** (sorteada), sem perna; teto de 1.000 m (só 50) e 1.500 m (com 100);
  +5" no descanso de cada repetição e +30" entre as séries. Títulos "Série principal 1/2" (usuário, 2026-12-06).
- **Recuperação e semana leve:** sem A3 (forte, RP, A3, AC até 10) nas séries quando o dia proíbe A3; só ritmo leve
  para quem nada pouco ou na semana de recuperação (se houver série que sirva).
- **Técnica:** continua da biblioteca de técnica, agora como parte própria ("Técnica") depois do aquecimento ou do solto.
- **Saúde:** as séries de saúde da biblioteca nova, volume da saúde, velocidade em 5%.
- **Reserva:** parte (não a principal) sem série que sirva na biblioteca nova → a da biblioteca antiga, e o plano anota
  `faltouNaBiblioteca`. Sem principal que sirva → o dia sai pelo gerador atual.
- **Já adaptado:** tempo novo refaz o card do caderno; mudança de carga corta (ou volta) a série principal.
- **3.3 (v0.7.1):** os ajustes depois da montagem no formato novo. Treino mais leve pelo feedback e os 3 pesados
  (os modos descem um degrau: A3→A2, A2→A1, forte→A3, RP/AC→A2; "tirar A3" põe os fortes em A2; desfazer volta a
  série guardada em `antesDoAlivio`); foco de respiração/força; microtestes de saída e com pé de pato (`bloco.menosSaida`
  baixa a saída dos blocos A1/A2); velocidade "Forte, sem ir ao máximo." do recém-promovido; regras de peito (palmar +
  pull buoy só até 25 m), borboleta acima de 100 m na principal só no avançado e com pé de pato, e limites da volta da
  parada, aplicadas na escolha da variação. "Trocar série no admin" não existe para treinos — nada a adaptar.
- **Card (v0.7.2, usuário, 2026-12-06):** velocista — a velocidade da sobra vira "Série principal 2"; material igual
  em todos os blocos de cada série → 2ª chave depois da metragem ("1ª série: NAD", "2ª série: c/PÉ"...); alternando
  nados com o mesmo modo → o modo fica no bloco e a seta só com os nados ("6 x 25 A2 PR { 1x CR, 1x CO"); a seta (com "1x" em cada linha) só quando cada repetição é diferente de todas (ex.: 4 x 75 com trechos diferentes, 3 x 25 A1/A2/A3); repetindo algo, as repetições em ordem vão numa chave com "1x", "2x"; o corte de
  repetições mantém o ciclo da alternância (uma repetição só não abre a seta); aquecimento, solto e soltura sem o
  tempo do nado e sem o a/c.
- **Sem balizadora para quem compete só 50/100 (usuário, 2026-12-06):** o balizamento são os testes de 50 e de 100 e a
  competição; a série balizadora (4 x 100 A2) continua para quem tem prova de 200 m ou mais.
- **Chave ligada (v0.7.2, usuário, 2026-12-06):** `rules.geradorNovo.ligado = true` — os treinos saem da biblioteca
  nova. Para voltar ao gerador antigo sem mexer no código: `GERADOR_NOVO=0` no servidor. Ainda usam a reserva da
  biblioteca antiga: a soltura na Realização e a velocidade nos dias de saúde (faltam séries).
- **Sem a reserva antiga (v0.7.3, usuário, 2026-12-06):** solto e soltura repetem à vontade, como o aquecimento (sem
  espera); com menos de 100 m, a menor série (100 m). 15 séries de velocidade servem também para o dia de saúde
  (ids 109–116, 119, 121, 127, 129, 134–136; acerto único no banco de quem já tinha as séries: `acertos_feitos`).
- **Específico na biblioteca nova (v0.7.5, usuário, 2026-12-06):** as 74 séries do modelo Específico
  (`server/especifico/series.json`) entraram na biblioteca nova (ids 1001–1074), marcadas no campo **"Modelo da preparação"**
  só como **Específico** (o Geral não sorteia). O campo vale para toda série: Geral, Específico ou os dois (nenhum
  marcado nas séries antigas = Geral). Conversão: ritmo RP/A1/A2/A3 = modo; "máximo" = Forte; nado = estilo da
  prova; descanso = D; notas, "quebrado" e "ajustável" viram observação; 4 x 55/60 viram trechos (A3 + forte);
  paraquedas = paraquedas médio; tipo: com máximo = velocidade, com RP/A3 = resistência, senão aeróbica.
  "Para provas de" ganhou **Fundo (800/1.500 m)**, **Águas abertas** e **Maratona aquática**; quem compete nelas
  recebe também as de "400 m ou mais". **Falta:** o modelo Específico passar a ler estas séries (hoje ainda usa a
  lista antiga) — depois da revisão do usuário no admin.
