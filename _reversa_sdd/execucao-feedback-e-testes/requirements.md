# Execução, feedback e testes

> Redator (Reversa) · 2026-11-27 · feature 9 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P6a §1-9 (aprovado), P1 §8.1 e §10; `data-dictionary.md` §14; `flowcharts/treinos-e-testes.md`; `state-machines.md` (ciclo do treino); `database/` (D-05, D-08, D-12, D-13); RN-21 a RN-26; ADR-008, ADR-010. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P6a):** prioritários **F-01, F-04, F-06, F-07, F-08, F-09, F-10, F-11**; F-02, F-03, F-05, F-12 a F-15 mantidos. **F-11 segue 🟡** (leitura de regex, não executado). De outras etapas: D-05 prioritário; D-12, D-13 secundários; D-08 sem prioridade; C-08 prioritário (P6b).

## Visão Geral

Cobre o que acontece depois da geração: listar treinos, concluir com nota, marcar falta, o ajuste pelo feedback e pelas faltas, os testes de tempo, o teste planejado, o Resumo do Desempenho e o relógio de saída. 🟢

## Responsabilidades

- Listar treinos (histórico, próximos, pendentes) e o Resumo. 🟢
- Concluir treino com nota/motivo/"nadou sem parar" e reformular quando a carga muda. 🟢
- Marcar falta e aplicar o alívio por faltas. 🟢
- Registrar e apagar testes; reescrever os tempos quando o 400 m muda. 🟢
- Confirmar, recusar ou remarcar o teste planejado. 🟢
- Registrar treino manual (`POST /api/trainings`, sem uso pela tela, U-10). 🟢
- Ler o card e conduzir o relógio de saída. 🟢

## Regras de Negócio

- Ciclo do treino (Agendado, Sem resposta, Falta, Concluído): P6a §3. 🟢 (DT-04)
- Nota opcional 1–10; motivo obrigatório a partir de 8; limite em três lugares. 🟢 (RN-21, F-12)
- Pode concluir antes da data; falta ainda pode ser concluída pela API. 🟢 (F-02, F-03, D-13)
- Feedback: 3 seguidos pesados (≥ 8; avançado ≥ 9) → −0,1; fáceis → +0,1 (P1 §8.1), com os 10 últimos concluídos com plano. 🟢 (RN-22)
- **O feedback regenera a periodização inteira** (todas as séries futuras), como o nado contínuo que muda de passo. 🟢 (**F-07**) · 🔴 L-31
- **"Fiz" em lote conclui sem nota** e trava o ajuste até 3 notas novas seguidas. 🟢 código · 🟡 efeito (**F-01**) · 🔴 L-29
- **Sem resposta não é falta** na regra de faltas, mas é no Resumo e na sequência do Perfil. 🟢 (**F-04**, C-08) · 🔴 L-30
- Regra de faltas (≤ 3 dias/semana; 4 seguidas; avançado ≥ 3 dias sem concluir) e alívio de 2 (avançado 1) treinos. 🟢 (F-05, RN-23) · 🔴 L-30
- **O alívio some em qualquer regeneração.** 🟢 código · 🟡 efeito (**F-06**) · 🔴 L-31
- **Regenerar apaga todo não concluído de hoje em diante**, inclusive os manuais, de vez. 🟢 (**F-08**, D-05, RN-25) · 🔴 L-42
- "Você fez?" só nos últimos 21 dias. 🟢 (RN-24) · 🔴 L-30
- Testes de 25 a 1500 m; **só o 400 m entra nas contas**. 🟢 (**F-09**) · 🔴 L-32
- 400 m registrado → `refreshTimesFor` (só textos); apagar teste → `refreshTimesFor` (sem tempo nenhum: regenera). 🟢
- Teste planejado: Sim confirma; Não troca por treino normal da etapa; pergunta só na Evolução dos tempos. 🟢 (F-14)
- Remarcar: qualquer data futura; troca conteúdo e plano com o treino do dia. 🟢 código · 🟡 efeito (F-13)
- **Relógio e tempo estimado contam o fim da série de jeitos diferentes.** 🟢 (**F-10**)
- **Formatos do card que o relógio lê errado.** 🟡 (**F-11**, não executado)
- "Hoje" do aparelho (`?today=`); sem ele, UTC; datas até amanhã. 🟢 (F-15, U-09)
- Resumo do Desempenho: P6a §6. 🟢
- Dois treinos no mesmo dia são possíveis no banco. 🟢 (D-12)
- A migração antiga de `completed_at` marcou todo treino antigo como concluído. 🟢 código · 🔴 L-44 (D-08)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Listar histórico, próximos, pendentes | Must | Rotas de P6a §2 🟢 |
| RF-02 | Concluir com feedback e reformular | Must | P6a §4 🟢 · ver F-01, F-07 |
| RF-03 | Marcar falta e aplicar alívio | Should | P6a §5 🟢 · ver F-04, F-06 |
| RF-04 | Registrar/apagar testes e reescrever tempos | Must | P6a §7 🟢 · ver F-09 |
| RF-05 | Teste planejado e remarcação | Should | P6a §7 🟢 · ver F-13 |
| RF-06 | Resumo do Desempenho | Should | P6a §6 🟢 |
| RF-07 | Relógio de saída | Could | P6a §8 🟢 · ver F-10, F-11 |
| RF-08 | Treino manual | Could | P6a §2 🟢 · sem uso na tela (U-10) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Limite | Histórico e próximos até 50; pendentes até 20; periodização até 500 | P6a §2; D-11 | 🟢 |
| Data | "Hoje" do aparelho | ADR-010 | 🟢 |
| Teste | `seriesClock.test.js` não cobre F-11 | P6a §9 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado três treinos seguidos concluídos com nota 9 por um intermediário
Quando o terceiro é concluído
Então a periodização é regenerada com fator −0,1 e a tela diz "ajustamos os próximos para você"

# Comportamento atual · ver F-01 (🔴 L-29)
Dado dois pendentes respondidos com "Fiz" em lote
Então eles ficam sem nota e o ajuste não acontece até 3 notas novas seguidas

# Comportamento atual · ver F-04 (🔴 L-30)
Dado um treino sem resposta entre duas faltas
Então a contagem de faltas seguidas para nele
E o Resumo conta esse treino como falta

# Comportamento atual · ver F-08 (🔴 L-42)
Dado um treino agendado à mão para a semana que vem
Quando os treinos são regenerados
Então esse treino é apagado
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01, RF-02, RF-04 | Must | Uso diário |
| RF-03, RF-05, RF-06 | Should | Condicionais |
| RF-07, RF-08 | Could | Apoio; RF-08 sem tela |

## Achados relacionados

- **Prioritários (usuário, P6a):** F-01, F-04, F-06, F-07, F-08, F-09, F-10, F-11.
- **Mantidos (P6a):** F-02, F-03, F-05, F-12, F-13, F-14, F-15.
- **De outras etapas:** D-05 (prioritário), D-12, D-13 (secundários), D-08 (sem prioridade); C-08 (prioritário); U-09, U-10 (secundários); G-01 (sem prioridade definida).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/swimming.js` | rotas de testes e treinos (`:15`, `:36-40`, `:54`, `:74-90`, `:212-214`, `:315-334`, `:349-354`) | 🟢 |
| `server/athlete.js:532-858` | `reformulateIfNeeded`, `applyAbsenceRule` (`:730-765`), `refreshTimesFor`, `plannedTest`, `answerPlannedTest`, `rescheduleTest`, feedback (`:842-858`) | 🟢 |
| `server/app.js:372-433` | ligação das rotas aos ajustes ([INJ]) | 🟢 |
| `server/generator.js:1562-1590` | `feedbackAdjustment` | 🟢 |
| `src/components/Carousel`, `CompleteTraining`, `PendingTrainings` | conclusão e faltas | 🟢 |
| `src/components/Clock/*`, `src/utils/seriesClock.js` | relógio e cronômetro | 🟢 |
