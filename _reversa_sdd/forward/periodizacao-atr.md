# Forward · Periodização A-T-R (DEC-L20, DEC-L02, DEC-C01, DEC-C04, DEC-L39)

> Requisitos e plano para o usuário aprovar. Fonte: `decisions.md` (DEC-L20, DEC-L02 + DEC-C84/C85,
> DEC-C01, DEC-C04, DEC-C23, DEC-L39, DEC-C98; DV-10, DV-11, DV-12, DV-41 a DV-46, DV-50, DV-61).
> Conferido no código atual em 2026-11-29 (`server/generator.js → planStages`, `regras.json → periodizacao`).

## Como está hoje (conferido)

- **Ciclo por nível:** iniciante e intermediário `[A, A, T]`, avançado `[A, T]`; cada etapa começa com 21 dias
  e o que sobra vai para a Acumulação até 45. Permite 3 Acumulações seguidas.
- **Realização:** 6 a 8 dias (ideal 7); volume 85% → 60%.
- **Transição:** 14 a 30 dias, sempre seguida de 7 dias de recuperação.
- **Período curto:** vira Acumulação + Realização; não há padrões por nível nem "bagagem".
- **+10" no A1:** em toda Acumulação 1, para todos.
- **Recuperação:** só ritmo leve para todos.
- **Volume da etapa:** só na série principal.
- **Gerar de novo / Tornar prova alvo:** sempre cria preparação nova e reinicia o A-T-R. "Tornar prova alvo" não manda o modelo e herda a resposta do teste.

## Requisitos

- **R1 (L20.1, C04):** Realização = **8 dias**, colada na prova. Volume da principal cai até **~50% da Acumulação**.
- **R2 (L20.2):** Acumulação de até **45 dias por ciclo**, dividida em **A1 + A2** em todos os níveis.
  - Nunca mais de 2 etapas iguais seguidas.
  - Na dúvida, a Transição encolhe e a Acumulação fica cheia.
  - A 1ª Acumulação tem **≥ 21 dias**: se ficar menor, recebe dias das outras, em partes iguais.
- **R3 (L20.3):** Transição pela posição, contando a partir da Realização:
  - 1ª e 2ª: 21 dias + 7 de recuperação;
  - 3ª e 4ª: 14 + 7;
  - 5ª em diante: 7, sem recuperação.
- **R4 (L20.4):** recuperação de 7 dias depois de T 14 ou T 21. Antes da Realização, só para quem treina mais de 3x por semana.
- **R5 (L20.4.4):** Intermediário 3, Avançado e Elite ganham velocidade curta na recuperação (4–6 × 12,5 ou 25 m, descanso completo), que não conta como A3.
- **R6 (L20.5):** sobra que não fecha um ciclo:
  - iniciante: tudo para a Acumulação;
  - intermediário e avançado: a Transição do novo ciclo encolhe (21 → 14 → 7), com A ≥ 21;
  - sobra menor que 28 dias: vai inteira para a 1ª Acumulação (pode passar de 45).
- **R7 (L20.6):** preparações curtas pelos padrões da tabela (21–42, 43–44, 45–59), com o excedente e as faltas de dias resolvidos como na decisão.
- **R8 (L20.7):** "bagagem" = pelo menos 2 periodizações completas no app (A, T e R), com indicadores bons e sem parada longa.
- **R9 (L20.8, C98):** +10" só no 1º A1 da periodização, e só para:
  - a 1ª periodização do atleta, a volta de mais de 6 meses parado ou um problema de saúde;
  - Iniciante 1 e 2 (todo 1º A1);
  - Intermediário 1 recém-promovido;
  - atleta em readaptação (toda Acumulação).
  Os outros A1 ficam iguais ao A2.
- **R10 (L02 + C84):** o volume da etapa vale para o **treino todo**. A redução sai 50% da principal, 25% da perna, 12,5% da velocidade e 12,5% do aquecimento ou da soltura, em múltiplos de 50 m arredondados para cima.
- **R11 (C01, L39):** "Gerar treinos" e "Tornar prova alvo" perguntam:
  - **Continuar preparação atual:** mantém o A-T-R e recalcula só os treinos futuros;
  - **Iniciar nova preparação:** recomeça, com teste novo.
  O modelo (Geral/Específico) é mantido, e o teste segue a DEC-L16.

## Plano (um PR por etapa)

| Etapa | Conteúdo | Muda treino/tela? |
|---|---|---|
| 1 | Nova montagem das etapas (R1 a R4, R6 a R8), com testes usando os exemplos da decisão (20 e 52 semanas; 121, 59, 57, 53, 50, 45, 30 dias) | treino · feita |
| 2 | Recuperação com velocidade curta (R5) e +10" do A1 só nos casos certos (R9) | treino · feita (mesmo PR da Etapa 1) |
| 3 | Volume da etapa no treino todo, pela divisão 50/25/12,5/12,5 (R10), e Realização até ~50% (R1); + Int 1 recém-promovido e fim do +10" da readaptação | treino · feita |
| 4 | Continuar × nova preparação no "Gerar treinos" e no "Tornar prova alvo" (R11) | treino e tela · feita |
| 5 | Fechamento: estresse e DV marcadas em `decisions.md` | — · feita (2026-11-30) |
| extra | Periodizações anteriores na aba Desempenho (PR #43) | tela · feita |

## Respostas do usuário (2026-11-29)

- **Subníveis, readaptação e PAR-Q:** implementados antes, como pré-requisitos (`forward/niveis-e-subniveis.md`, `readaptacao.md`, `par-q.md`).
- **Sobra que forma um ciclo novo (L20.5):** a Transição encolhe (21 → 14 → 7) até a Acumulação da frente ter pelo menos **14 dias**; o que faltar para 21 vem da Acumulação seguinte (a mais próxima), como nos exemplos de 121 dias e 52 semanas.
- **Bagagem (R8):** 2 periodizações completas no app; na última, **média das notas menor ou igual a 8**; e nenhuma parada de mais de 2 semanas desde então.

## Perguntas para o usuário (registro)

1. **Subníveis ainda não existem** (Iniciante 1/2, Intermediário 1/2/3, Avançado 1/2, Elite: DEC-L04, tema 4).
   Até lá, proposta: iniciante = Iniciante 1–2; intermediário = Intermediário 1–2; avançado = Avançado.
   O que é do Intermediário 3 entra quando os subníveis existirem.
2. **Bagagem (R8):** proposta de "indicadores bons" = média das notas da última periodização abaixo de 8
   e sem gatilho de readaptação desde então.
3. **Saúde no +10" (R9):** o PAR-Q ainda não existe (DEC-L37). Proposta: por enquanto, vale "lesões ou limitações" preenchido na anamnese.
4. **Continuar com a data da prova mudada (R11):** proposta: mantém o início da preparação e remonta as etapas
   do início até a nova data. Os treinos feitos ficam e os futuros ganham a etapa certa.
   A regra fina de prova adiada ou antecipada (DEC-C02, C03) fica para o tema de competições.
5. **Camadas reversíveis (DEC-C85):** nesta rodada, só a divisão da redução da etapa (R10). Desfazer em ordem inversa fica para quando houver redução por adaptação temporária que precise disso.
