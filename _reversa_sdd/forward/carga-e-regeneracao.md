# Forward · Carga e regeneração (L-29, L-30, L-31, L-42)

> Requisitos e plano aprovados pelo usuário em 2026-11-29. Fonte: `decisions.md` (DEC-L29, DEC-L30,
> DEC-L31, DEC-L42; DV-53 a DV-58, DV-62). Reversa não instalado neste repositório: plano escrito à mão.
> Um PR por etapa.

## Respostas do usuário (2026-11-29)

1. **Gatilho de readaptação (R7):** só guardar a **data** do gatilho; a readaptação (DEC-L21) usa depois.
2. **DEC-L41:** nesta rodada, só a **ligação do treino com a preparação** (item 1). As situações
   (ativa/encerrada/substituída) ficam para o tema de competições.
3. **Ajuste de carga sem novo sorteio (R9):** escolher a mudança que chegar **mais perto do volume alvo
   (±10%)**, mexendo **primeiro nas repetições** e só depois no número de blocos, nunca abaixo de 1.
   - Ex.: (3x) 4 × 100 com −10% vira algo como (3x) 4 × 100 com **uma repetição a menos no último bloco**,
     e não (2x), que corta 33%.
   - A subida (feedback fácil) segue a mesma regra.
   - Só a série principal muda.
4. **Tela do atleta (R13):** no Perfil, perto de "Meu treino". A tela do admin fica para depois.
5. **PRs:** um por etapa.

## Faltou ar / faltou força (aprovado pelo usuário em 2026-11-29, junto da Etapa 2)

Com o feedback sem novo sorteio, o motivo passa a mexer na série principal **já montada**, sem trocar a série:
- **Quando ativa:** junto com o ajuste dos 3 treinos seguidos pesados; vale o motivo que mais apareceu.
- **Faltou ar:** repetições de 100 m ou mais divididas em duas da metade (200 → 2 x 100, 4 x 100 → 8 x 50),
  com os mesmos metros e a saída recalculada.
- **Faltou força:** o pé de pato **perde a preferência** (pedido do usuário): cada série com pé de pato vira
  palmar (ou palmar + pull buoy) em ~70% das vezes para quem treina até 2x por semana, ~60% para 3x e ~50% para 4x ou mais (`feedback.focoTemporario.chanceDeTirarOPe`); com mais de
  uma série com pé de pato, pelo menos uma troca. Sem material e com (2x) ou mais, a última série vai com palmar
  (sempre fica uma nadando). O A3 continua com pé de pato.
- **Duração (só temporária, pedido do usuário):** adaptação temporária (`temporary_adaptations`, tipo
  `foco_respiracao` ou `foco_forca`) nos treinos das **próximas 2 semanas** a partir do dia em que é ativada
  (`feedback.focoTemporario.semanas`; `dados.ate` guarda o fim). A mais nova substitui a anterior. Continua
  valendo se os treinos forem gerados de novo. O motivo **não** muda mais a escolha das séries quando a
  periodização é gerada (o efeito é só o temporário).
- **Onde:** só na série principal do Geral (Específico e saúde ficam como estão).

## Requisitos

- **R1 (L-29):** "Fiz" em lote com nota 1–10 opcional, com um toque. O motivo só aparece com nota alta.
- **R2 (L-29):** o ajuste pula os treinos sem nota. Usa os 3 últimos com nota dos últimos 21 dias;
  com menos de 3, a carga não muda.
- **R3 (L-30):** sem resposta = falta provisória, com a mesma definição na regra de faltas, no Resumo e na
  sequência do Perfil. "Fiz" dentro do prazo desfaz.
- **R4 (L-30):** depois de 21 dias, a falta provisória vira definitiva.
- **R5 (L-30):** até 3x por semana, a regra atual continua.
- **R6 (L-30):** 4x ou mais por semana:
  - iniciante e intermediário: mais de 4 faltas seguidas → 2 próximos treinos mais leves;
  - avançado: a mesma regra de dias sem treinar.
- **R7 (L-30):** mais de 2 semanas sem continuidade → guarda a data do gatilho
  (`athlete_profiles.readaptation_trigger_date`).
- **R8 (L-31.1):** alívio por faltas = adaptação temporária (`temporary_adaptations`) para os 2 próximos
  treinos feitos; sobrevive a qualquer nova geração dos treinos.
- **R9 (L-31.2):** feedback só ajusta a carga dos treinos futuros, mantendo as séries (regra do item 3).
- **R10 (L-31.3):** carga guardada = só a do atleta (`plano.cargaDoAtleta`). Etapa e redução da prova
  entram uma vez, ao montar.
- **R11 (L-31.4):** sem `planned: true` em `POST /api/trainings`; o seed usa o gerador.
- **R12 (L-42):** planejamento original por periodização (`plan_originals`) + registro de alterações
  (`plan_changes`). Concluídos nunca são apagados.
- **R13 (L-42):** tela do atleta "o que mudou no seu planejamento", no Perfil.

## Faltas (Etapa 3)

- **Falta** = treino que passou da data e não foi feito: marcado como falta ou **sem resposta** (falta provisória).
  A mesma definição vale na regra de faltas, no Resumo e na sequência do Perfil. O cartão mostra "Falta provisória".
- **Quando confere:** ao abrir o app (lista de sem resposta), ao marcar falta e ao concluir um treino.
- **Prazo:** sem resposta há mais de 21 dias vira falta definitiva (`missed_at`).
- **Regra:** iniciante e intermediário, mais de 3 faltas seguidas (mais de 4 para 4x ou mais por semana) → 2 próximos
  treinos mais leves; avançado, 3 dias ou mais sem treinar → 1º treino da volta mais leve (qualquer frequência).
- **Alívio:** adaptação temporária `alivio_faltas` (`dados.como`, `dados.total`), válida até fazer os treinos mais
  leves; continua quando o app refaz os treinos. Cada treino guarda as intensidades de antes (`plano.antesDoAlivio`).
- **"Fiz" desfaz:** se a regra deixa de valer antes de fazer um treino mais leve, o alívio sai e as intensidades voltam.
- **Readaptação:** mais de 14 dias desde o último treino feito (ou o primeiro treino, se nunca fez) guarda
  `athlete_profiles.readaptation_trigger_date`; um novo gatilho só depois de voltar a treinar.

## Etapas

| Etapa | Conteúdo | Situação |
|---|---|---|
| 1 | Base de dados: `trainings.preparation_id` (com migração), `temporary_adaptations`, `plan_originals`, `plan_changes`, `athlete_profiles.readaptation_trigger_date`, `plano.cargaDoAtleta` | feita |
| 2 | Carga sem acúmulo e feedback sem novo sorteio (R2, R9, R10) | feita |
| 3 | Faltas (R3 a R8) | feita |
| 4 | "Fiz" em lote com nota (R1) | feita |
| 5 | Agendamento à mão e seed (R11) | feita |
| 6 | Histórico e tela do atleta (R12, R13) | feita |
| 7 | Fechamento: estresse, DV marcadas em `decisions.md` | feita |

## Fica para depois (fora deste tema)

- **Readaptação (DEC-L21):** a data do gatilho já fica guardada (`readaptation_trigger_date`); a avaliação e a volta ficam para o tema da readaptação.
- **Situações da preparação (DEC-L41 itens 2 e 3):** ativa, encerrada e substituída ficam para o tema de competições.
- **Tela do admin (DEC-L42 item 4):** o histórico já está no banco; a tela fica para o tema do suporte (DEC-L45).
- **"Atual" no "O que mudou":** conta todos os treinos da preparação, inclusive os que passaram como falta. Se preferir só os feitos e os que ainda vão acontecer, é uma mudança simples.
