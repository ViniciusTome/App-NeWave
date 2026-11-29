# Competições e preparações

> Redator (Reversa) · 2026-11-27 · feature 11 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P4 §7-8, P6c §3-5 (P-09/U-01), P2b §4.1; `data-dictionary.md` §12.3-12.4, §16; `state-machines.md` §2; `flowcharts/frontend.md`; `database/` (D-02, D-03, D-04, D-14, L-R3, L-R4); RN-06 a RN-09, RN-14; ADR-007, ADR-008. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (já aprovada):** U-01 a U-05 prioritários (P6c); D-02, D-03 prioritários; D-01, D-04, D-12, D-13 secundários; D-14 sem prioridade; A-08, A-11, A-12 mantidos (P4). **P-09** confirmado tecnicamente (U-01), adequação metodológica **não** validada.

## Visão Geral

Calendário de competições (provas, prioridade A/B/C) e preparação: a escolha de objetivo, prova alvo, modelo, mistura e teste feita a cada "Gerar treinos" ou "Tornar prova alvo". A preparação atual é a de maior `id`; ela ancora o período do ATR (`periodizacao-atr/`). 🟢

## Responsabilidades

- CRUD de competições (`GET/POST /api/competitions`, `PATCH/DELETE /api/competitions/:id`). 🟢
- Criar preparação (`POST /api/preparations`) e ler/trocar o modelo da atual (`GET/PATCH /api/preparations/current`). 🟢
- Manter uma só prova A (rebaixar as outras para B). 🟢
- Conduzir o fluxo "Gerar treinos" e "Tornar prova alvo" no front. 🟢

## Regras de Negócio

- Competição: nome 2–100; data de 2 dias atrás até 2 anos à frente; 4 modalidades; 1–6 provas; prioridade B ou C pela rota (a A só pela preparação). 🟢 (`data-dictionary.md` §12.3; A-12)
- Provas e metas aceitas: P2b §4.1. Front e servidor têm listas próprias (a API aceita distâncias que a tela não oferece). 🟢 (A-08)
- **Escolher a alvo rebaixa as outras A para B**, sem perguntar; a B reduz o volume da semana e entra no Específico. 🟢 (A-11, RN-08) · 🔴 intenção (A-11)
- "Uma só A" é regra lógica, não do banco; nada liga a A à `competition_id` da preparação. 🟢 (D-02) · 🔴 L-43
- B reduz o volume da semana dela; C não muda nada. 🟢 (RN-09)
- Prova A não pode ser removida. 🟢 (`permissions.md`)
- **Toda confirmação de "Gerar treinos" e todo "Tornar prova alvo" cria uma preparação nova** (mesmo "Continuar com a prova atual") e o ATR recomeça hoje. 🟢 (**U-01**, P-09, RN-06) · 🟡 efeito no plano · 🔴 L-19, L-38
- A tela não avisa que a periodização recomeça. 🟢 (**U-02**)
- "Tornar prova alvo" não manda o modelo (volta ao Geral) e herda a resposta do teste. 🟢 (**U-03**, RN-14) · 🔴 L-39
- Os quatro caminhos até o gerador tratam o ATR de jeitos diferentes (P6c §3). 🟢 (**U-04**)
- "Confirmar e gerar" faz duas chamadas; se a 2ª falha, a preparação nova fica. 🟢 código · 🟡 efeito (**U-05**)
- Estados da preparação (Atual, Ativa, Vencida, Substituída): `state-machines.md` §2. `active` = sem prova ou prova com data ≥ hoje; `PATCH` exige ativa (409 se não). 🟢
- A tabela só cresce; `countPreparations` decide quando entra o teste na Transição. 🟢 (D-04)
- Treinos não apontam para a preparação; o histórico mistura preparações. 🟢 esquema · 🟡 efeito (D-03) · 🔴 L-41
- `events` repete a 1ª prova nas colunas. 🟢 esquema · 🟡 divergência (D-14)
- Objetivos e mistura (dias de saúde ou alternância 1–3): P4 §7; `data-dictionary.md` §12.4. 🟢
- A pergunta do teste só aparece para quem tem tempo de 400 m, não tem alvo de 400 m em piscina e não está só em saúde. 🟢 (P6c §5)
- "Não avisar novamente" esconde o aviso de perda dos treinos naquele aparelho. 🟢 (U-08)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | CRUD de competições com validação | Must | `data-dictionary.md` §12.3 🟢 · ver A-08, A-12 |
| RF-02 | Uma só prova A | Must | `demoteOtherTargets` 🟢 · ver A-11, D-02 |
| RF-03 | Criar preparação | Must | Linha nova a cada chamada 🟢 · ver U-01 |
| RF-04 | Ler a preparação atual e trocar o modelo | Must | §12.4; regenera se há treinos futuros 🟢 |
| RF-05 | Fluxo "Gerar treinos" (5 passos) | Must | P6c §5 🟢 · ver U-02, U-05 |
| RF-06 | "Tornar prova alvo" | Should | P6c §3, caminho 2 🟢 · ver U-03 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Isolamento | Competição filtrada pelo usuário | `athlete.js:910` (`permissions.md` §2) | 🟢 |
| Limite | Até 100 provas lidas | D-11 | 🟢 |
| Integridade | Regras de domínio só no servidor | D-01 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um atleta sem prova alvo
Quando ele escolhe uma competição em "Gerar treinos" e confirma
Então a competição vira A e uma preparação é criada com ela

# Comportamento atual · ver U-01 / P-09 (🔴 L-19, L-38)
Dado um atleta na Realização de uma preparação ativa
Quando ele confirma "Continuar com a prova atual"
Então uma nova preparação é criada e o ATR recomeça hoje na Acumulação

# Comportamento atual · ver A-11
Dado uma prova A e outra competição C
Quando a competição C vira prova alvo
Então a antiga A passa a B

# Comportamento atual · ver U-03 (🔴 L-39)
Dado um atleta no modelo Específico
Quando ele usa "Tornar prova alvo"
Então a nova preparação fica no modelo Geral
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-05 | Must | Toda geração passa pela preparação |
| RF-06 | Should | Caminho alternativo |

## Achados relacionados

- **Prioritários:** U-01, U-02, U-03, U-04, U-05 (P6c); D-02, D-03 (Data Master).
- **Secundários:** D-01, D-04, D-12, D-13. **Sem prioridade:** U-08, D-14.
- **Mantidos (P4):** A-08, A-11, A-12.
- Ligações: P-09, P-07 (`periodizacao-atr/`), E-07 (`modelo-especifico/`), F-08 (`execucao-feedback-e-testes/`); ADR-007, ADR-008.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/athlete.js:87-265` | validação da competição e do objetivo misto | 🟢 |
| `server/athlete.js:322, 326-328, 390-392, 589-610, 860-946` | `demoteOtherTargets`, `deleteUpcoming`, preparação atual, `preparationResponse`, rotas de competições e preparação, `createPreparation` (`:938`) | 🟢 |
| `src/components/GenerateTrainings/index.jsx` (`:105-114`, `:176-196`) | fluxo "Gerar treinos" | 🟢 |
| `src/components/CompetitionCalendar` (`:50-68`) | "Tornar prova alvo" | 🟢 |
| `src/components/AthleteSummary` (`:22-37`) | modelo de treino | 🟢 |
| `src/components/TrainingButton` | aviso e `localStorage` | 🟢 |
| `src/utils/race.js` | provas no front | 🟢 |
