# Forward · Níveis e subníveis (DEC-L04)

> Pré-requisito da Periodização A-T-R (`forward/periodizacao-atr.md`), pela regra do usuário de 2026-11-29:
> o que um tema precisa e está na documentação do Reversa é implementado antes. Fonte: `decisions.md`
> (DEC-L04, DEC-C44, DEC-L21 item da parada; DV-29, DV-15). Conferido no código em 2026-11-29.

## Como está hoje (conferido)

- `server/athlete.js → computeLevel`: 3 níveis pela razão dos pontos.
  - Sem parar vale 0–6 pontos e há quanto tempo nada 0–3; o tempo de 400 m vale 0–4.
  - Travas: até 100 m sem parar = iniciante; até 400 m = no máximo intermediário.
  - Parado há mais de 6 meses desce um nível; recém-intermediário = razão < 0,525.
- Testes (`tests`) guardam só distância, tempo e data: sem estilo e sem piscina.
  - O nível usa só o 400 m (o teste registrado ou o da anamnese).
  - A anamnese pergunta só o tempo de 400 m.

## Requisitos (DEC-L04)

- **N1 · Testes com estilo e piscina (itens 3, 8, 9):**
  - o registro de teste pergunta o **estilo** (crawl, costas, peito, borboleta, medley) e a **piscina** (25 ou 50 m);
  - a anamnese aceita os tempos de **50, 100, 200 e 400 m**, cada um com o estilo.
  - Os tempos de treino continuam vindo do 400 m de crawl.
- **N2 · Pontos:** sem parar 0–6; há quanto tempo nada 0–3; **tempo 0–8** pelo **melhor** teste (50/100/200/400, qualquer estilo da tabela).
  - Pela tabela da decisão: 0, 2, 4, 6 ou 8 pontos; o tempo exato do limite fica na faixa de baixo.
  - Total: 9 sem tempo, 17 com tempo.
- **N3 · Piscina de 50 m:** para classificar, o tempo tem desconto de 2,5%.
- **N4 · Subnível pelos pontos:** I1 < 20% · I2 20–35% · Int1 35–47% · Int2 47–59% · Int3 59–70% · Av1 70–85% · Av2 ≥ 85%.
  **Elite** = Avançado 2 + tempo de elite em alguma distância.
- **N5 · Requisitos:**
  - **Teto pela distância sem parar (usuário, 2026-12-05; substitui as duas linhas abaixo):** até 50 m → Iniciante 1;
    de 50 a 200 m → até Iniciante 2; de 200 a 400 m → até Intermediário 1; mais de 400 m → sem teto. O velocista
    sem teste segue a mesma tabela; o condicionamento (sem teste de 400 m) continua para quem não nada 400 m sem parar.
  - Iniciante 2: mais de 100 m sem parar.
  - Intermediário: mais de 400 m sem parar; sem nenhum tempo, teto no Intermediário 3.
  - Avançado: o do intermediário + teste.
  - **Velocista** (prova alvo ou teste de 50/100 m): com teste de 50 ou 100 m, chega a intermediário ou avançado sem o mínimo sem parar. Sem teste, Iniciante 2, salvo se nadar mais de 400 m sem parar.
- **N6 · Parada:** mais de 6 meses parado desce **um subnível**, com piso no Iniciante 1. As faixas novas da DEC-L21 (−2 para mais de 1 ano) entram no tema da readaptação.
- **N7 · Regras de treino por nível continuam por nível** (iniciante / intermediário / avançado):
  - **Intermediário 1** substitui o "recém-intermediário" (razão < 0,525);
  - Elite treina como Avançado (o que o Elite muda está em aberto na decisão).
- **N8 · Treino pela piscina (item 9):** para ritmos, AC e saídas, vale a piscina em que o atleta treina.
  Teste em 25 m e treino em 50 m: +2,5%. Teste em 50 m e treino em 25 m: −2,5%.
- **N9 · Perfil** mostra o subnível (ex.: "Intermediário 2").

## Fora desta rodada (em aberto na decisão)

- Subir de subnível pelos indicadores de evolução: os números estão em aberto (DEC-C15/C44). Por enquanto, sobe por teste novo, que já recalcula o nível.
- O que cada subnível e o Elite mudam no treino: em aberto (fica nas regras por nível).

## Plano (um PR por etapa)

| Etapa | Conteúdo | Muda treino/tela? |
|---|---|---|
| 1 | Testes com estilo e piscina; anamnese com 50/100/200/400 m e estilo (N1) | tela · feita |
| 2 | Subníveis: pontos, tabela de tempos, piscina, requisitos, velocista, parada, Elite; Intermediário 1 no lugar do recém-intermediário; Perfil com o subnível (N2 a N7, N9) | treino e tela · feita |
| 3 | Treino pela piscina em que treina (N8) | treino · feita (PR aguardando teste do usuário) |
