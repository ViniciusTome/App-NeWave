# Execução, feedback e testes, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-29 | Um treino concluído sem nota deve contar (ou travar) o ajuste pelo feedback? | F-01 (prioritário) | P6a |
| L-30 | Um treino sem resposta deve contar como falta? Por quanto tempo o app deve perguntar? | F-04 (prioritário), F-05, C-08 | P6a |
| L-31 | O alívio por faltas deve sobreviver a uma regeneração? O feedback deve refazer tudo ou só ajustar o fator? | F-06, F-07 (prioritários), G-01 | P6a |
| L-32 | Os testes de outras distâncias devem entrar nos ritmos? | F-09 (prioritário), M-06 | P6a |
| L-42 | Os treinos substituídos numa regeneração devem ser guardados em algum histórico? | D-05 (prioritário), F-08 (prioritário) | Data Master |
| L-44 | Existem bancos antigos em uso com treinos marcados como concluídos pela migração? Só se confirma com dados reais, mediante autorização. | D-08 | Data Master |

## Decisões do usuário

> Acrescentado em 2026-11-29. As perguntas acima ficam preservadas como registro histórico. L-29 a L-32 e L-42: ver `decisions.md` e o índice em `../questions.md`.

| ID | Status | Decisão |
|---|---|---|
| L-29 | ✅ Aprovada | "Fiz" em lote pede nota (1–10) opcional, com um toque; treino sem nota é pulado e o ajuste usa as 3 últimas notas dos últimos 21 dias; menos de 3 → carga não muda. Ver [`decisions.md` DEC-L29](../decisions.md). |
| L-30 | ✅ Aprovada | Sem resposta = falta provisória, igual na regra de faltas, no Resumo e na sequência; "Fiz" em 21 dias desfaz; depois vira definitiva; até 3x/semana regra atual; 4x+: iniciante/intermediário mais de 4 faltas seguidas → 2 treinos mais leves, avançado pelos dias sem treinar; > 2 semanas → avaliação de readaptação (DEC-C36). Ver [`decisions.md` DEC-L30](../decisions.md). |
| L-31 | ✅ Aprovada | Alívio por faltas vira adaptação temporária (2 próximos treinos feitos) e sobrevive à regeneração; feedback só ajusta volume/carga, mantendo as séries; carga guardada sem etapa nem prova secundária (corrige o acúmulo); agendamento à mão sai do servidor e o seed usa o gerador. Ver [`decisions.md` DEC-L31](../decisions.md). |
| L-32 | ✅ Aprovada | Teste real primeiro (aeróbicas pelo 400 m; AC pelo teste da distância do tiro); distâncias sem teste estimadas por escada (+5/10/20" avançado e Elite; +10/20/40" iniciante e intermediário; para baixo só a partir do 200); registro só de 50/100/200/400 m; discrepância 3,3% (competição) / 5% (demais), revisão progressiva. Ver [`decisions.md` DEC-L32](../decisions.md). |
| L-42 | ✅ Aprovada | Guarda o planejamento original de cada periodização + registro de alterações (data, motivo, mudança); concluídos nunca apagados; histórico por periodização; o atleta vê numa tela "o que mudou", o admin no suporte. Ver [`decisions.md` DEC-L42](../decisions.md). |
| L-44 | ✅ Aprovada | Banco só com contas de teste (informação do usuário; banco não aberto); nenhuma correção; produção começa limpa; migração antiga de `completed_at` sai do código. Ver [`decisions.md` DEC-L44](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

Nenhum. F-11 é 🟡 (não executado).

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-16 (novo teste de 400 m ao regenerar) | `periodizacao-atr/` |
| L-23 (anamnese refaz treinos) | `perfil-e-capacidade-do-nadador/` |
| L-43 (regras de estado no banco; D-12, D-13) | `competicoes-e-preparacoes/` |
