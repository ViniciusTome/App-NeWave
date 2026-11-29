# Máquinas de estado

> Detetive (Reversa) · 2026-11-27 · fontes: artefatos aprovados (P1 a P6c, `database/`) e conferência pontual no código; nada foi executado.
>
> **Como ler (orientação do usuário):** cada estado e cada transição é marcado como
> - **[IMPL]** implementado: existe no código como valor gravado, condição testada ou rota que muda o dado;
> - **[DERIV]** implementado, mas **derivado**: não há coluna; o código calcula na hora a partir de outras colunas;
> - **[CONC]** **conceitual**: nome usado só para explicar o funcionamento. O código não tem esse estado.
>
> Escala: 🟢 confirmado pelo código · 🟡 efeito não testado · 🔴 depende de validação humana. Nenhuma transição foi decidida aqui.

## 1. Treino (`trainings`)

| Estado | Tipo | Condição | Evidência |
|---|---|---|---|
| Agendado | [DERIV] | `completed_at` e `missed_at` nulos, `date ≥ hoje` | `swimming.js:205-209` 🟢 |
| Sem resposta | [DERIV] | os dois nulos, `date < hoje` | `swimming.js:216-220` 🟢 |
| Concluído | [IMPL] | `completed_at` preenchido | `swimming.js:235-238` 🟢 |
| Falta | [IMPL] | `missed_at` preenchido | `swimming.js:221-223` 🟢 |
| Fora da pergunta | [CONC] | sem resposta há mais de 21 dias: só deixa de aparecer na lista de pendentes | `swimming.js:218` (janela da consulta) 🟢 |
| Apagado | [CONC] | não é estado: a linha é removida na regeneração | `athlete.js:326-328` 🟢 |

| Transição | Tipo | Gatilho | Guarda no código | Evidência |
|---|---|---|---|---|
| (início) → Agendado | [IMPL] | geração (`insertGenerated`) ou `POST /api/trainings` com `planned` (sem uso na tela, U-10) | — | 🟢 |
| (início) → Concluído | [IMPL] | `POST /api/trainings` sem `planned` (registro realizado) | — | 🟢 |
| Agendado → Sem resposta | [DERIV] | a data passa | nenhuma ação | 🟢 |
| Agendado → Concluído | [IMPL] | "Concluir treino" | `completed_at IS NULL`; **sem conferir a data** (F-02) | 🟢 |
| Sem resposta → Concluído | [IMPL] | "Sim, fiz" (com nota) ou "Fiz" em lote (sem nota, F-01) | `completed_at IS NULL` | 🟢 |
| Sem resposta → Falta | [IMPL] | "Não fiz" | `completed_at IS NULL AND missed_at IS NULL AND date < hoje` | 🟢 |
| Falta → Concluído | [IMPL] | só pela API | `completeTraining` não olha `missed_at` (F-03, D-13) | 🟢 · 🟡 pela tela |
| Agendado → Apagado | [IMPL] | qualquer regeneração | `completed_at IS NULL AND date ≥ hoje` | 🟢 (F-08, D-05) |
| Sem resposta → Fora da pergunta | [CONC] | 21 dias | — | 🟢 (F-04) |
| Concluído → (qualquer) | — | nenhuma | é final | 🟢 |

```mermaid
stateDiagram-v2
    [*] --> Agendado: geração [IMPL]
    [*] --> Concluido: registro realizado [IMPL]
    Agendado --> SemResposta: a data passa [DERIV]
    Agendado --> Concluido: Concluir treino, até antes da data [IMPL]
    Agendado --> Apagado: regeneração [IMPL]
    SemResposta --> Concluido: Sim, fiz / Fiz em lote [IMPL]
    SemResposta --> Falta: Não fiz [IMPL]
    SemResposta --> ForaDaPergunta: mais de 21 dias [CONC]
    Falta --> Concluido: só pela API [IMPL]
    Concluido --> [*]
    Apagado --> [*]
    note right of SemResposta: derivado (sem coluna)
    note right of Apagado: conceitual: a linha some
```

**Leituras diferentes de "falta" (DT-04)** 🟢: a regra de faltas conta só `missed_at` e para no primeiro sem resposta (F-04); o Resumo do Desempenho conta o sem resposta como falta; a sequência do Perfil para no sem resposta como se fosse falta (C-08). 🔴 L-30

## 2. Preparação (`preparations`)

| Estado | Tipo | Condição | Evidência |
|---|---|---|---|
| Atual | [DERIV] | maior `id` do usuário | `athlete.js:390-392` 🟢 |
| Ativa | [DERIV] | atual **e** (`goal ≠ competir` **ou** prova com `date ≥ hoje`) | `athlete.js:608` 🟢 |
| Vencida | [DERIV] | atual, `competir`, prova passou (ou prova apagada: `competition_id` nulo) | `athlete.js:608`; R-08 🟢 |
| Substituída | [CONC] | qualquer preparação que não é a de maior `id`; o código não a marca | — 🟢 |

| Transição | Tipo | Gatilho | Evidência |
|---|---|---|---|
| (início) → Atual/Ativa | [IMPL] | `POST /api/preparations` ("Confirmar e gerar" ou "Tornar prova alvo") | U-01 🟢 |
| Atual → Substituída | [IMPL] (efeito) | outra preparação é inserida | `insertPreparation` 🟢 |
| Ativa → Vencida | [DERIV] | a data da prova passa | 🟢 |
| Ativa → Ativa (modelo) | [IMPL] | `PATCH /api/preparations/current` | `setModel` 🟢 |
| Vencida → Ativa | — | não existe: só criando outra preparação | `changeModel` recusa (409) 🟢 |

```mermaid
stateDiagram-v2
    [*] --> Ativa: POST /preparations [IMPL]
    Ativa --> Ativa: trocar modelo [IMPL]
    Ativa --> Vencida: a prova passa [DERIV]
    Ativa --> Substituida: nova preparação [CONC]
    Vencida --> Substituida: nova preparação [CONC]
    note right of Substituida: conceitual: só "não é a de maior id"
```

O que acontece com o atleta depois do fim das 8 semanas sem prova ou depois da prova alvo: 🔴 L-18.

## 3. Etapa da periodização (por data)

A etapa **não é gravada como estado da preparação**. Ela é calculada a cada geração (`periodPhases`) e copiada no `plan` de cada treino (`plan.etapa`, `plan.fase`). [DERIV] 🟢

| Etapa | Tipo | Condição |
|---|---|---|
| Acumulação 1 / 2 | [DERIV] | posição da data no plano de etapas |
| Transição 1 / 2 | [DERIV] | idem |
| Recuperação | [DERIV] | idem (7 dias depois de cada T; antes da R só acima de 3x/semana) |
| Realização | [DERIV] | idem (6–8 dias até a prova) |

| Transição | Tipo | Gatilho | Evidência |
|---|---|---|---|
| A → T → Rec → … → R | [CONC] | passagem do tempo | o código não "transita": cada data recebe a etapa do plano 🟢 |
| qualquer → A1 | [IMPL] (efeito) | nova preparação: o plano é refeito a partir de hoje | P-09, U-01 🟢 · 🔴 L-19, L-38 |
| Realização (no meio) → volume 0,85 | [IMPL] (efeito) | regeneração recomeça a queda | P-02 🟢 |

```mermaid
stateDiagram-v2
    direction LR
    A1: Acumulação 1
    A2: Acumulação 2
    T1: Transição 1
    T2: Transição 2
    REC: Recuperação
    R: Realização
    [*] --> A1: início do período [DERIV]
    A1 --> A2: [CONC] passagem do tempo
    A2 --> T1: [CONC]
    T1 --> REC: [CONC]
    REC --> A2: [CONC] novo ciclo
    A2 --> T2: [CONC] ciclo seguinte
    T2 --> REC: [CONC]
    REC --> R: [CONC] só acima de 3x/semana
    T1 --> R: [CONC]
    T2 --> R: [CONC]
    R --> [*]: prova
    note right of A1: nova preparação volta aqui [IMPL, efeito]
```

> O diagrama mostra a ordem **conceitual** das etapas. A ordem real depende do ciclo do nível e dos dias disponíveis (P3 §3); exemplos de períodos curtos em P-03 e P-04.

## 4. Teste de 400 m planejado

| Estado | Tipo | Condição | Evidência |
|---|---|---|---|
| Planejado | [IMPL] | treino com `plan.diaDeTeste` (e `tipoDeTeste`) | `athlete.js:769-780` 🟢 |
| Confirmado | [IMPL] | `plan.testeConfirmado` | `athlete.js:783-805` 🟢 |
| Trocado por treino normal | [IMPL] | resposta "não" de quem não tinha tempo | `answerPlannedTest` 🟢 |
| Remarcado | [IMPL] | `reschedule-test`: troca conteúdo e plano com o treino da data | F-13 🟢 |
| Feito | [CONC] | o código não liga o teste registrado ao treino do teste; ele só conclui o treino como qualquer outro | L-R7 🟢 |

```mermaid
stateDiagram-v2
    [*] --> Planejado: geração [IMPL]
    Planejado --> Confirmado: sim [IMPL]
    Planejado --> TreinoNormal: não [IMPL]
    Planejado --> Planejado: remarcar (outra data) [IMPL]
    Confirmado --> Planejado: regeneração na Transição pode criar outro [IMPL, efeito] (P-01)
    Confirmado --> Feito: [CONC]
```

## 5. Sessão de login (`sessions`)

| Estado | Tipo | Condição |
|---|---|---|
| Válida | [IMPL] | linha existe e `expires_at > agora` |
| Vencida | [DERIV] | `expires_at ≤ agora` (a linha ainda existe até a limpeza) |
| Encerrada | [IMPL] | linha apagada (logout, troca/redefinição de senha, exclusão da conta) |

Transições 🟢: login/Google → Válida · tempo → Vencida (sem renovação, C-05) · logout → Encerrada (só a atual) · trocar senha → Encerrada (as outras) · redefinir senha → Encerrada (todas) · excluir conta → Encerrada (cascata) · Vencida → removida no próximo login ou ao subir o servidor. No front, a sessão vencida não leva ao login até recarregar (U-07). 🔴 L-40

## 6. Link de "esqueci a senha" (`password_resets`)

Pedido → **Válido** [IMPL] (1 h) → **Gasto** [IMPL] (linha apagada na transação) · **Vencido** [DERIV] (`expires_at ≤ agora`) · **Invalidado** [IMPL] (novo pedido apaga os anteriores). Senha fraca não muda o estado. 🟢 Em produção, o link não chega ao atleta (C-02).

## 7. Conta (`users.password_set`, `google_sub`)

| Estado | Tipo | Condição |
|---|---|---|
| Com senha | [IMPL] | `password_set = 1` |
| Só Google | [IMPL] | `password_set = 0` |
| Ligada ao Google | [IMPL] | `google_sub` preenchido (com ou sem senha) |

Transições 🟢: cadastro → Com senha · Google novo → Só Google · Google com email existente → Ligada (C-01) · criar senha (Perfil ou "Esqueci a senha") → Só Google vira Com senha (C-14) · exclusão → linha removida.

## 8. Prova no calendário (`competitions.priority`)

A (alvo) · B (importante) · C (participação) são valores **gravados** [IMPL]. Transições 🟢: escolher como alvo → A, e as outras A → B (A-11) · tela muda B ↔ C · uma prova A não pode ser removida (`athlete.js:704`) · prova de data passada some do calendário (consulta `date ≥ hoje`) [DERIV]. A unicidade da A é só lógica (D-02).
