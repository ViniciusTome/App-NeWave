# Forward · Específico e ritmo de prova (DEC-L15, DEC-L05, DEC-L12; DV-01 a DV-06, DV-14, DV-30, DV-31)

> Requisitos e plano para o usuário aprovar. Conferido no código em 2026-11-30 (`server/especifico/`).

## Como está hoje (conferido)

- **Biblioteca do Específico:** 71 séries (47 da Transição, 22 da Realização, 2 das duas). A DEC-L15 aprovou só 6 delas (todas A2 da Transição) e 9 da Saúde.
- **RP:**
  - aparece também na Transição;
  - há tiros iguais à prova;
  - o volume vai até 4× a prova;
  - o descanso é um fator genérico.
- **Transição do Específico:** A3 50% · A2 40% · A1 10%. Limite do treino: 15× (até 100 m) ou 10×.
- **Específico, outros pontos:**
  - A1/A2/A3 pelos fatores 1,20/1,10/1,03 do teste;
  - intervalo entre blocos de 120 s +50%;
  - revezamento das provas: 60/40;
  - sem viabilidade da meta e sem resistência de velocidade.
- **Dia de saúde (DV-01):** recebe A3 em `acumulacao2` e bloqueia o A3 do dia seguinte.

## Requisitos (o que o Reversa decidiu)

- **R1 (L15.4, L05.2):** RP só na Realização. Exceção: provas de 50 e 100 m podem ter RP na Transição.
- **R2 (L15.1-3):** cada tiro em RP é menor que a prova.
- **R3 (L15.6):** volume de RP na Realização:
  - até 2× a prova;
  - 50 e 100 m: até 3×, como exceção;
  - 200 e 400 m: 2× no início e 75% depois de 2–3 dias.
- **R4 (L15.5, L15.10.1):** descanso entre tiros pela razão esforço:descanso (tabelas por nível e prova). Intervalo entre blocos pela distância do tiro (25 m → 3 min … 200 m → 10 min).
- **R5 (L05):** Transição do Específico:
  - A3 40% · A2 50% · A1 10%, nunca dois A3 seguidos;
  - limite do treino: 50/100 m 15× · 200 m 10× · 400 m 8× · 750/800 m 6× · 1.500 m 4×, com folga de 25% a partir de 200 m.
- **R6 (L15.10.2):** A1/A2/A3 do Específico pela regra do Geral (DEC-L25); máx = RP × 0,95.
- **R7 (L15.10.3):** viabilidade da meta pela melhora necessária por semana:
  - até 0,25% → compatível;
  - 0,25 a 0,5% → desafiadora;
  - acima de 0,5% → pouco compatível; o app recomenda ajustar.
- **R8 (L15.10.4):** resistência de velocidade na Transição nas provas de 50 m (35 m A3 + 25 m forte etc.).
- **R9 (L15.10.6):** revezamento das provas na Transição: 65/35.
- **R10 (L15.10.8):** RP acima da metade do volume → 72 h sem RP, máx ou A3.
- **R11 (L12, DV-01):** o dia de saúde não recebe A3 que atrapalhe a recuperação.

## Plano (um PR por etapa; todas mudam o treino)

| Etapa | Conteúdo |
|---|---|
| 1 | RP: só na Realização (exceto 50/100 m), tiro menor que a prova, volume 2× (3×), descansos pela razão e intervalo entre blocos (R1 a R4, R10) |
| 2 | Transição do Específico 40/50/10 e limite do treino pela prova (R5); revezamento 65/35 (R9) |
| 3 | A1/A2/A3 do Específico pela DEC-L25 (R6) e viabilidade da meta (R7) |
| 4 | Resistência de velocidade nos 50 m (R8) e dia de saúde sem A3 (R11) |
| 5 | Fechamento |

## Pergunta ao usuário

1. **Biblioteca (DV-06):** a DEC-L15 aprovou só 15 séries, e nenhuma é de RP nem da Realização. Se o app usar só elas, o Específico fica sem séries de RP. Proposta:
   - por enquanto, as séries de RP e da Realização continuam;
   - o app passa a ajustar cada série às regras novas (tiro menor que a prova, volume, descansos);
   - a auditoria das séries (DEC-C103) fica como pendência, junto da marcação do tipo de cada série.
- **Biblioteca (DV-06, 2026-11-30):** as séries de RP e da Realização continuam, ajustadas às regras novas; a auditoria (DEC-C103) é pendência obrigatória em `docs/PENDENCIAS.md`.
- **Volume de RP (usuário, 2026-11-30):**
  - acima de 400 m continua dobrando (800 → 1.600, 1.500 → 3.000); acima de 1.500 m, 1× a prova;
  - provas acima de 400 m (750, 800, 1.500 e mais): descanso fixo da tabela de 800/1.500, qualquer nível;
  - 50 e 100 m: sorteio entre 2× e 3×. Na Realização, a chance de 3× cai conforme a prova chega; o último treino antes da prova é sempre 2×.
- **Etapa 2 (2026-11-30):** Transição 40/50/10 sem dois A3 seguidos; limite 15/10/8/6/4×, prova mais longa; revezamento 65/35. Folga de 25% com a "bagagem" (ver abaixo).
- **Folga de 25% (2026-11-30):** quem aguenta mais = a "bagagem" (2 periodizações completas, a última com média até 8, sem parada longa).
- **Etapa 3 (2026-11-30):** A1/A2/A3 do Específico pela regra do Geral (sem os fatores 1,20/1,10/1,03); viabilidade da meta no Perfil (compatível ≤ 0,25%/semana; desafiadora ≤ 0,5%; pouco compatível acima, com recomendação de rever).
- **A decidir (2026-11-30):** faixas da viabilidade ajustadas pela evolução do atleta (`docs/PENDENCIAS.md`).
- **Trocar a meta (pedido do usuário, 2026-11-30):** no Perfil, "Alterar a meta" (PATCH /api/competitions/:id/goal); no Específico, os treinos que faltam são remontados com o RP novo; o histórico de alterações registra.
- **Etapa 4 (2026-11-30):** dia de saúde sem A3 (etapa, recuperação ou treino no dia seguinte); resistência de velocidade nos 50 m como o treinador escreveu (35 m A3 + 25 m forte; 2 x 15 m A3, com ou sem paraquedas, + 25 m forte), na Transição, contando como A3, com as repetições pelo volume e tempo da principal (4 a 10).
- **Outras provas na Acumulação (usuário, 2026-11-30):** também revezam com a alvo. Quanto mais provas, menor a parte da alvo: 65% com 1 outra, 55% com 2, 45% com 3, nunca abaixo de 40%. A série é a do Geral no estilo da prova da vez, sem RP. A mesma divisão vale para a Transição (usuário, 2026-11-30). Na Realização, por enquanto, só a prova alvo.

## Fechamento (2026-11-30)

Etapas 1 a 4 feitas (PRs #61 a #64). Em aberto: auditoria das séries (DV-06), faixas da viabilidade pela evolução do atleta (a decidir) e séries de resistência de 100 a 1.500 m (o treinador monta).
