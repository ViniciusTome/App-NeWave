# Periodização ATR, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.
> **P-09:** confirmado tecnicamente no P6c (cada "Gerar treinos" cria uma preparação nova e reinicia o ATR). Isso **não** responde a L-19.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-16 | Regenerar no meio da Transição deve repetir o teste de 400 m? | P-01 (prioritário) | P3 |
| L-17 | O que a periodização deve fazer com menos de 3 semanas até a prova? | P-03 (prioritário) | P3 |
| L-18 | O que acontece, para o atleta, ao fim das 8 semanas sem prova e depois da prova alvo? | P-06 (prioritário) | P3 |
| L-19 | Uma nova preparação (ou trocar a prova alvo) deve recomeçar a base? | P-09 (prioritário), U-01, U-04 | P3 |
| L-20 | Qual é a origem metodológica dos ciclos por nível (A,A,T × A,T), dos dias ideais, mínimos e máximos, da recuperação só acima de 3x/semana e dos volumes por etapa? | — (no P3 a lacuna não aponta achado; o tema da recuperação toca o P-04) | P3 |

## Decisões do usuário

> Acrescentado em 2026-11-29. As perguntas acima ficam preservadas como registro histórico. Demais lacunas desta feature: ver `decisions.md` e o índice em `../questions.md`.

| ID | Status | Decisão |
|---|---|---|
| L-16 | ✅ Aprovada | Um teste por preparação, na passagem Acumulação → Transição; refazer os treinos nunca remarca o teste já feito; teste pendente segue as 2 tentativas em 7 dias; nova preparação traz teste novo. Ver [`decisions.md` DEC-L16](../decisions.md). |
| L-17 | ✅ Aprovada | Do zero ou nova preparação: 6–12 dias = só Realização; 13–20 = Acumulação curta + R 8; menos de 6 = R curta de polimento; aviso "tempo curto" abaixo de 21 dias. Com histórico, vale a DEC-C03. Ver [`decisions.md` DEC-L17](../decisions.md). |
| L-18 | ✅ Aprovada | Por objetivo: competição sem data = DEC-C76; após a prova, recuperação e pergunta (nova prova ou sem prova); condicionamento 8 semanas A-T-R, aguarda confirmação sem treinos; misto em blocos A 28 + T 21 + recuperação 7, automáticos; saúde sem fases em blocos automáticos; cada bloco avaliado como periodização (DEC-C71 mantida). Saúde e emagrecimento serão separados no futuro. Ver [`decisions.md` DEC-L18](../decisions.md). |
| L-20 | ✅ Aprovada | R 8 (até ~50% do volume); A até 45 em A1+A2, nunca 3 seguidas, 1ª ≥ 21 (empréstimo igual das outras), prioridade sobre a T; T 21/21/14/14/7 pela distância da prova (T 7 sem recuperação; T 30 sai); recuperação antes da R só > 3x/sem; velocidade curta na recuperação do Int3+; sobras por nível (iniciante → A; demais → T encolhe; < 28 dias → 1ª A, pode passar de 45); padrões para 21–59 dias; bagagem = 2 periodizações completas; +10 s só no 1º A1 (1ª periodização, > 6 meses parado ou saúde). Ver [`decisions.md` DEC-L20](../decisions.md). |

## Pontos marcados 🔴 nos achados do P3, sem lacuna própria

| Achado | O que precisa de validação |
|---|---|
| P-05 | A intenção da nomeação das etapas (só a 1ª T é T1; A2 depois da 1ª T no avançado) |

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-38 ("Continuar com a prova atual" deve recomeçar?) | `competicoes-e-preparacoes/` |
| L-39 (modelo e teste ao trocar a prova pelo calendário) | `competicoes-e-preparacoes/` |
| L-41 (treino guardar de qual preparação veio) | `competicoes-e-preparacoes/` |
| L-02 (volume da etapa só na principal) | `gerador-de-treinos/` |
| L-31 (regeneração e feedback) | `execucao-feedback-e-testes/` |
