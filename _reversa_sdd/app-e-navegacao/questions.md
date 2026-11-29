# App e navegação, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-45 | O app deve ter outros papéis (treinador, administrador) para validar regras, ver o suporte ou acompanhar atletas? | DT-03 | Detetive |
| L-46 | Os scripts `seed`, `stress` e `stress:api` fazem parte do produto e devem ser documentados? Analisá-los exige autorização, porque eles escrevem no banco quando executados. | AR-06 | Arquiteto |

> Contexto informado pelo usuário (não responde a L-45): o público-alvo são os próprios nadadores, do iniciante ao avançado, não treinadores.

## Decisões do usuário

> Acrescentado em 2026-11-29. As perguntas acima ficam preservadas como registro histórico.

| ID | Status | Decisão |
|---|---|---|
| L-45 | ✅ Aprovada | Atleta como hoje; administrador enxuto na 1ª versão (papel só no servidor; suporte, contagens, exclusão a pedido; sem dados de saúde); edição de séries pela tela depois; treinador fora por enquanto. Ver [`decisions.md` DEC-L45](../decisions.md). |
| L-46 | ✅ Aprovada | Os três scripts são ferramentas de desenvolvimento (lidos, não executados; só o `seed` grava no banco real); `seed` recusa rodar em produção; `stress` atualizado com cada regra nova; `seed` acompanha o banco. Ver [`decisions.md` DEC-L46](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

Nenhum.

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-40 (sessão vencida no meio do uso) | `conta-e-autenticacao/` |
| L-35 (publicação, proxy, HTTPS) | `conta-e-autenticacao/` |
