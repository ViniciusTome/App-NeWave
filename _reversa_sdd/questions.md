# Questões abertas: índice consolidado

> Revisor (Reversa) · 2026-11-27 · `answer_mode: chat`
> Índice das **46 lacunas** abertas. O texto completo de cada pergunta fica no `questions.md` da feature dona; aqui só o tema, para você decidir por blocos. **Nenhuma resposta foi sugerida nem assumida.**
> Nenhuma lacuna foi respondida nesta revisão; todas continuam 🔴.
> **Atualização 2026-11-28:** decisões do usuário registradas em [`decisions.md`](decisions.md). L-12 e L-14 ✅ aprovadas; L-15 🟡 parcialmente resolvida; L-11 ✅ aprovada. As demais continuam 🔴.
> **Atualização 2026-11-28 (conversas ChatGPT, partes 5–29, DEC-C01..C116, prevalecem):** ✅ L-01, L-02, L-03, L-06, L-07, L-08, L-09, L-10, L-12, L-13, L-14, L-19, L-22, L-23, L-24, L-38. 🟡 parciais: L-04, L-05, L-15, L-16, L-17, L-18, L-20, L-21, L-27, L-28, L-29, L-30, L-31, L-32, L-39, L-42. ✅ **L-11** resolvida por estilo: Geral = maior entre escrito e calculado; Específico = razões da L-15. ✅ **L-25** (DEC-L25, tempo > 3:00 em aberto). ✅ **L-26** (DEC-L26, números do intermediário experiente em aberto). ✅ **L-33** (DEC-L33). ✅ **L-34** (DEC-L34). ✅ **L-35** (DEC-L35). ✅ **L-36** (DEC-L36). ✅ **L-37** (DEC-L37). ✅ **L-40** (DEC-L40). ✅ **L-41** (DEC-L41). ✅ **L-43** (DEC-L43, dobra em espera). ✅ **L-44** (DEC-L44). ✅ **L-45** (DEC-L45). ✅ **L-46** (DEC-L46). 🔴 sem decisão: nenhuma; restam as 🟡 parciais. ✅ **L-04** (DEC-L04, 2026-11-29). ✅ **L-05** (DEC-L05). ✅ **L-15** (DEC-L15 · L15.10; resistência de velocidade 100–1.500 m em aberto). ✅ **L-16** (DEC-L16). L15.10 item 8: 72 h após RP longo. ✅ **L-17** (DEC-L17). ✅ **L-18** (DEC-L18; saúde e emagrecimento a separar no futuro). ✅ **L-20** (DEC-L20). ✅ **L-21** (DEC-L21; amplia DEC-L04 e mescla DEC-C98 na L20.8). ✅ **L-27** (DEC-L27). ✅ **L-28** (DEC-L28; reformula DEC-C22). ✅ **L-29** (DEC-L29). ✅ **L-30** (DEC-L30). ✅ **L-31** (DEC-L31). ✅ **L-32** (DEC-L32). ✅ **L-39** (DEC-L39). ✅ **L-42** (DEC-L42). **Todas as 46 lacunas têm decisão (2026-11-29).** Pontos em aberto dentro das aprovadas: tempo > 3:00 (L-25), números do intermediário experiente (L-26), descanso do máx (L-11), cookie × token (L-35), números de evolução por subnível (L-04), critério da folga (L-05), resistência de velocidade 100–1.500 m (L-15). Os rótulos por linha abaixo não foram reescritos; vale este resumo e o `decisions.md`.

## Bloco 1 · Metodologia de treino (comparação com a metodologia, prevista para depois da análise)

| ID | Tema | Feature dona |
|---|---|---|
| L-01 | Origem dos pesos de tempo por parte (15/12/5/50/12/6) · ✅ aprovada (DEC-L01) | `gerador-de-treinos/` |
| L-02 | Fator de volume da etapa só na principal ou no treino todo · ✅ aprovada (DEC-L02) | `gerador-de-treinos/` |
| L-03 | Recuperação do A3 por horas ou por treino | `gerador-de-treinos/` |
| L-04 | Limiares do nível e `DEFAULT_400` | `perfil-e-capacidade-do-nadador/` |
| L-05 | Proporção A3/A2/A1 e limite 15×/10× do Específico | `modelo-especifico/` |
| L-09 | Origem das 44 principais e dos pesos | `biblioteca-de-series/` |
| L-15 | Origem das séries do Específico e da Saúde e dos fatores de RP · 🟡 parcial (DEC-L15) | `modelo-especifico/` |
| L-20 | Origem dos ciclos ATR por nível, dias e volumes | `periodizacao-atr/` |
| L-25 | Qual modelo de ritmo vale | `regras-de-montagem/` |
| L-26 | AC nas distâncias curtas | `regras-de-montagem/` |
| L-27 | Descanso do iniciante por intensidade ou distância | `regras-de-montagem/` |
| L-28 | Fatias da aula com duas principais | `regras-de-montagem/` |

## Bloco 2 · Regras de montagem e bibliotecas

| ID | Tema | Feature dona |
|---|---|---|
| L-06 | Material nas séries (Nx) | `biblioteca-de-series/` |
| L-07 | Adaptação a quem nada pouco | `biblioteca-de-series/` |
| L-08 | Mais séries com `outrosNados` na principal | `biblioteca-de-series/` |
| L-10 | Técnica no "Saídas e técnica" | `modelo-especifico/` |
| L-11 | Descanso escrito como mínimo no RP · ✅ aprovada (DEC-L11) | `modelo-especifico/` |
| L-12 | Dia de saúde e proibições de A3 · ✅ aprovada (DEC-L12) | `treino-de-saude/` |
| L-13 | "2+ níveis = todos" nos educativos | `tecnica-e-educativos/` |
| L-14 | Viradas passo a passo fora · ✅ aprovada (DEC-L14) | `tecnica-e-educativos/` |

## Bloco 3 · Periodização e preparação

| ID | Tema | Feature dona |
|---|---|---|
| L-16 | Novo teste de 400 m ao regenerar na Transição | `periodizacao-atr/` |
| L-17 | Menos de 3 semanas até a prova | `periodizacao-atr/` |
| L-18 | Fim das 8 semanas sem prova e depois da prova | `periodizacao-atr/` |
| L-19 | Nova preparação recomeça a base | `periodizacao-atr/` |
| L-38 | "Continuar com a prova atual" deve manter o ATR | `competicoes-e-preparacoes/` |
| L-39 | Modelo e teste ao trocar a prova alvo | `competicoes-e-preparacoes/` |
| L-41 | Treino guardar a preparação de origem | `competicoes-e-preparacoes/` |

## Bloco 4 · Perfil do nadador

| ID | Tema | Feature dona |
|---|---|---|
| L-21 | Duração e início da readaptação | `perfil-e-capacidade-do-nadador/` |
| L-22 | Leitura da faixa "nada sem parar" | `perfil-e-capacidade-do-nadador/` |
| L-23 | Anamnese refaz os treinos montados | `perfil-e-capacidade-do-nadador/` |
| L-24 | Nível considerar outras respostas e lesões | `perfil-e-capacidade-do-nadador/` |
| L-37 | Idade no treino; por que guardar o nascimento | `perfil-e-capacidade-do-nadador/` |

## Bloco 5 · Execução e feedback

| ID | Tema | Feature dona |
|---|---|---|
| L-29 | Concluído sem nota no ajuste | `execucao-feedback-e-testes/` |
| L-30 | Sem resposta como falta; por quanto tempo perguntar | `execucao-feedback-e-testes/` |
| L-31 | Alívio e feedback na regeneração | `execucao-feedback-e-testes/` |
| L-32 | Testes de outras distâncias nos ritmos | `execucao-feedback-e-testes/` |
| L-42 | Histórico dos treinos substituídos | `execucao-feedback-e-testes/` |

## Bloco 6 · Conta, publicação e produto

| ID | Tema | Feature dona |
|---|---|---|
| L-33 | Confirmação de email e ligação com o Google | `conta-e-autenticacao/` |
| L-34 | Provedor de email em produção | `conta-e-autenticacao/` |
| L-35 | Forma de publicação (proxy, domínio, HTTPS) | `conta-e-autenticacao/` |
| L-36 | O que apagar ao excluir a conta | `conta-e-autenticacao/` |
| L-40 | Sessão que vence no meio do uso | `conta-e-autenticacao/` |
| L-45 | Outros papéis (treinador, administrador) | `app-e-navegacao/` |
| L-46 | Documentar os scripts `seed` e `stress` (exige autorização) | `app-e-navegacao/` |

## Bloco 7 · Banco de dados

| ID | Tema | Feature dona |
|---|---|---|
| L-43 | Regras de domínio garantidas no banco | `competicoes-e-preparacoes/` |
| L-44 | Bancos antigos com concluídos pela migração (exige dados reais, com autorização) | `execucao-feedback-e-testes/` |

## Pontos 🔴 sem lacuna própria (registrados nas features)

P-05 (`periodizacao-atr/`), G-01, G-20, G-21 (`gerador-de-treinos/`), B-10, B-11 (`biblioteca-de-series/`), A-11 (`perfil-e-capacidade-do-nadador/`, `competicoes-e-preparacoes/`), recém-intermediário 0,525 (`perfil-e-capacidade-do-nadador/`).
