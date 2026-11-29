# Gerador de treinos, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-01 | Qual é a origem metodológica dos pesos de tempo por parte (15/12/5/50/12/6)? | M-14, ADR-005 | P1 |
| L-02 | O fator de volume da etapa deveria valer para o treino todo ou só para a principal? | G-08 | P1 |
| L-03 | A recuperação do A3 deveria ser por horas (o JSON tem `recuperacaoHoras`) ou por treino? | G-03 | P1 |

## Decisões do usuário

> Acrescentado em 2026-11-28. As perguntas acima ficam preservadas como registro histórico.

| ID | Status | Decisão |
|---|---|---|
| L-01 | ✅ Aprovada | Pesos 10/10/5/60/10/5 (aquec./vel./solto/principal/perna/soltura); ~1 min por troca mantido, descontado da principal. Vale para todos os modelos, inclusive o Geral. Variação por nível/fase não definida. Ver [`decisions.md` DEC-L01](../decisions.md#dec-l01--pesos-de-tempo-por-parte-do-treino--gerador-de-treinos). |
| L-02 | ✅ Aprovada | O fator da etapa vale para o treino todo; valores atuais mantidos por enquanto. Interação com o RP da Realização a confirmar. Ver [`decisions.md` DEC-L02](../decisions.md#dec-l02--fator-de-volume-da-etapa--gerador-de-treinos). |

## Pontos marcados 🔴 nos achados do P1, sem lacuna própria

| Achado | O que precisa de validação |
|---|---|
| G-01 | Se o fator de volume se acumula entre gerações (lido no código, não executado) |
| G-20 | Se a velocidade de 25 m a cada 25" do avançado é da Transição (código) ou da Realização (comentários) |
| G-21 | A intenção do campo lesões (ver L-24) |

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-24 | `perfil-e-capacidade-do-nadador/` |
| L-25 a L-28 | `regras-de-montagem/` |
| L-31 | `execucao-feedback-e-testes/` |
| L-19, L-38 | `periodizacao-atr/`, `competicoes-e-preparacoes/` |
