# Competições e preparações, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.
> **P-09:** confirmado tecnicamente (U-01). Isso **não** responde a L-19 nem a L-38.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-38 | "Continuar com a prova atual" deve manter a periodização em andamento em vez de recomeçar? | U-01, U-04 (prioritários), P-09, L-19 | P6c |
| L-39 | Ao trocar a prova alvo pelo calendário, o modelo (Geral/Específico) e o teste de 400 m devem ser perguntados de novo? | U-03 (prioritário) | P6c |
| L-41 | O treino deve guardar de qual preparação veio (para histórico e relatórios)? | D-03 (prioritário), D-04 | Data Master |
| L-43 | As regras de domínio devem ser garantidas também no banco (prova alvo única, estados do treino)? | D-01, D-02, D-12, D-13 | Data Master |

## Decisões do usuário

> Acrescentado em 2026-11-29. As perguntas acima ficam preservadas como registro histórico. L-38 e L-39: ver `decisions.md` e o índice em `../questions.md`.

| ID | Status | Decisão |
|---|---|---|
| L-39 | ✅ Aprovada | "Tornar prova alvo" abre a escolha da DEC-C01 (continuar: mantém o ATR e recalcula os futuros; nova: recomeça o ATR com teste novo); modelo mantido, mostrado na tela, com opção de trocar; teste pela DEC-L16. Ver [`decisions.md` DEC-L39](../decisions.md). |
| L-41 | ✅ Aprovada | Todo treino guarda a preparação de origem; preparação com situação ativa/encerrada/substituída; só uma ativa. Ver [`decisions.md` DEC-L41](../decisions.md). |
| L-43 | ✅ Aprovada | Segunda trava no banco: um campeonato alvo por periodização (várias provas prioritárias dentro dele); treino com situação única; um treino por dia (dobra em espera); valores só das opções existentes. Ver [`decisions.md` DEC-L43](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

| Achado | O que precisa de validação |
|---|---|
| A-11 | A intenção de promover a antiga prova alvo a B sem perguntar |

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-19 (nova preparação recomeça a base) | `periodizacao-atr/` |
| L-18 (fim das 8 semanas e depois da prova) | `periodizacao-atr/` |
| L-05 (limites do Específico) | `modelo-especifico/` |
