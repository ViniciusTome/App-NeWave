# Forward · Competições e preparações (DEC-L41, DEC-L43, DEC-L18, DEC-C02, DEC-C03, DEC-C76, DEC-C77)

> Requisitos e plano para o usuário aprovar. Fonte: `decisions.md` (DV-24, DV-25, DV-36 a DV-40).
> Conferido no código em 2026-11-30.

## Como está hoje (conferido)

- **Ligação treino × preparação:** o treino já guarda `preparation_id`.
  - A preparação não tem situação (ativa, encerrada ou substituída); a "atual" é a de maior `id`.
- **Travas no banco:** não há.
  - Aceita duas provas A, treino concluído e em falta ao mesmo tempo, dois treinos no mesmo dia e valores fora das opções.
- **Competir sem data:** 8 semanas A-T-R normais.
- **Depois da prova alvo:** a fase fica presa na Realização. Condicionamento e saúde não têm o próximo bloco automático.
- **Prova adiada ou antecipada:** remonta as etapas do início até a nova data (Etapa 4 da periodização), sem a regra fina.

## Requisitos

- **R1 (L41):**
  - preparação com situação: **ativa**, **encerrada** (a prova passou) ou **substituída** ("Iniciar nova preparação");
  - só uma ativa por vez.
- **R2 (L43):** travas no banco:
  - um campeonato alvo (A) por periodização;
  - treino pendente, concluído ou falta (nunca dois juntos);
  - um treino por dia;
  - valores válidos (prioridade A/B/C, objetivo, modelo, modalidade, estilos, dificuldade de 1 a 10).
- **R3 (L18.1 + C76):** competir sem data:
  - Acumulação predominante com pequenos estímulos de Transição, nunca Realização;
  - ao informar a data, usa o que já fez de Acumulação.
- **R4 (L18.2 + C77):** depois da prova alvo:
  - semana de recuperação;
  - depois, o app pergunta "nova competição ou treinar sem prova";
  - até a resposta, segue em Acumulação.
- **R5 (L18.3 a L18.5):** fim do bloco:
  - **condicionamento:** aviso "periodização concluída" e nada novo até o atleta confirmar;
  - **misto:** blocos A 28 + T 21 + recuperação 7, gerados sozinhos;
  - **saúde:** blocos de 8 semanas sem fases, gerados sozinhos.
- **R6 (C02, C03):** prova adiada ou antecipada:
  - **adiada:** acrescenta Acumulação;
  - **antecipada:** considera o que já fez; a Acumulação feita pode sair; o iniciante e o intermediário mantêm A > T.

## Plano (um PR por etapa)

| Etapa | Conteúdo | Muda treino/tela? |
|---|---|---|
| 1 | Situação da preparação (R1) | não (base de dados) · feita (PR #55) |
| 2 | Travas no banco (R2), sem a de um treino por dia | não · feita (PR #56) |
| 3 | Competir sem data (R3) e depois da prova (R4) | treino e tela · feita (PR #57) |
| 4 | Fim do bloco por objetivo (R5) | treino e tela · feita (PR #58; a avaliação por bloco, L18.6, fica para depois) |
| 5 | Prova adiada ou antecipada (R6) | treino · feita (PR aguardando teste do usuário) |
| 6 | Fechamento | — |

## Perguntas ao usuário

1. **Travas (R2), dados antigos que já quebram a regra** (ex.: dois treinos no mesmo dia):
   - proposta: na migração, o app corrige sozinho;
   - fica o treino concluído (ou o mais recente) e o outro é apagado.
2. **Competir sem data (R3):** quanto de Transição? Proposta: 1 treino de Transição a cada 2 semanas, o resto Acumulação.
3. **Depois da prova (R4), onde fica a pergunta "nova competição ou treinar sem prova"?** Proposta: um aviso no Início, que leva ao "Gerar treinos".

## Respostas do usuário (2026-11-30)

- **Competir sem data (R3):** 1 treino de Transição a cada **3 semanas**; o resto, Acumulação.
- **Um treino por dia:** a dobra (2 treinos no dia) vai ser implementada mais para frente (DEC-L43, em espera).
- **Trava "um treino por dia":** não será criada, para não atrapalhar a dobra. O servidor e o estresse já conferem.
- **Depois da prova (R4):** aviso no Início que leva ao "Gerar treinos" (aprovado).
