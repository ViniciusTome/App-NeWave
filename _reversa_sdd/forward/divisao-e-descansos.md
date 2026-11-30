# Forward · Divisão do treino e descansos (DEC-L01 + DEC-C83, DEC-L28, DEC-L27)

> Requisitos e plano para o usuário aprovar. Fonte: `decisions.md` (DEC-L01, DEC-C83 e a resolução
> "DEC-C83 × DEC-L01", DEC-L28, DEC-L27, DEC-C21; DV-08, DV-09, DV-51, DV-52).
> Conferido no código atual em 2026-11-30 (`server/generator.js → buildTraining`, `regras.json → tempoMorto, descansos`).

## Como está hoje (conferido)

- **Pesos por parte:** 15/12/5/50/12/6, aplicados sobre o **tempo** da aula (`TEMPO_DAS_PARTES`).
- **Trocas:** 1 min por troca, descontado do tempo total antes de repartir.
- **Duas principais:**
  - o peso da principal entra duas vezes, então todas as outras partes encolhem;
  - as duas principais ficam com o mesmo tempo.
- **Descanso do iniciante e do Intermediário 1:** só por intensidade (A1 10, A2 15, A3 30 s), sem olhar a distância.
  - O tempo estimado usa a tabela por distância e o card mostra o descanso por intensidade, então os dois não batem.

## Requisitos

- **R1 (L01 + C83):** pesos **10/10/5/60/10/5**, aplicados sobre os **metros** do treino:
  - tempo de nado = aula − **1 min 30 s por troca**;
  - metros totais = tempo de nado ÷ ritmo médio do aluno (com descansos);
  - cada parte recebe a sua % dos metros, em múltiplos de 50 m;
  - a sobra ou a falta vai para a principal.
- **R2 (L01 item 4):** sem velocidade, os 10% dela vão para a principal (10/0/5/70/10/5).
- **R3 (L28):** duas principais só no intermediário e no avançado, em aulas acima de 75 min.
  - As outras partes recebem a sua % da aula real.
  - As principais dividem os 60%: a maior fica com 50–70% (padrão 2/3) e muda de treino para treino.
  - O app sorteia qual das duas é a maior.
  - A menor tem no mínimo 400 m; abaixo disso, fica uma principal só.
- **R4 (L27):** descanso do iniciante e do Intermediário 1:
  - base pela distância (50 m 32 s · 100 m 35 s · 200 m 50 s · 400 m 60 s · 800 m 120 s);
  - Iniciante 1 e 2 somam A2 +5 s e A3 +10 s;
  - os +10 s da L20.8/L21 somam por cima;
  - tempo estimado e card usam o mesmo descanso.

## Plano (um PR por etapa; todas mudam o treino)

| Etapa | Conteúdo | DV |
|---|---|---|
| 1 | Pesos novos, troca de 1'30", divisão por metros e principal absorvendo a sobra (R1, R2) | DV-08, DV-09 · feita (PR #45) |
| 2 | Duas principais (R3) | DV-52 · feita (PR #46) |
| 3 | Descanso do iniciante e do Intermediário 1; tempo estimado igual ao card (R4) | DV-51 · feita (PR aguardando teste do usuário) |
| 4 | Fechamento: estresse e DV marcadas | — |

## Respostas do usuário (2026-11-30)

- **Ritmo médio do aluno (R1):** o ritmo médio dos últimos 5 treinos concluídos (metros ÷ tempo estimado de cada parte).
  - Sem histórico: o ritmo de 100 m do teste de 400 + uma folga para descansos, perna, solto e outros estilos.
  - Proposta aprovada: +15%. Na implementação, os treinos que o app monta mostraram **~55%** (1,4 a 1,7 vez o ritmo do 400).
  - Com 15%, a meta de metros das outras partes ficaria alta e apertaria a principal; ficou **55%** (`regras.json → divisao.descansoSemHistorico`).

- **Uma principal só (pedido do usuário, 2026-11-30, fora do Reversa):** nas aulas de duas principais (intermediário e avançado, Elite incluído), um treino com **uma principal só**, com o tempo das duas, para séries mais longas.
  - Só na **Acumulação**.
  - A cada **2 semanas**; **3 semanas** para quem treina 1x por semana; **toda semana** para quem treina 4x ou mais.
  - Configuração em `regras.json → divisao.duasPrincipais.umaSo` (PR #47).
