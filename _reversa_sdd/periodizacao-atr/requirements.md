# Periodização ATR

> Redator (Reversa) · 2026-11-27 · feature 3 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P3 (aprovado) e P1 §7, `data-dictionary.md` §11, `flowcharts/periodizacao-atr.md`, `flowcharts/gerador-planStages.md`, `state-machines.md` §3, ADR-007, U-01/U-04 (P6c), D-10; nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P3):** prioritários **P-01, P-02, P-03, P-04, P-06, P-07, P-09**; registrados P-05, P-08, P-10 a P-13.
> **P-09** está confirmado tecnicamente (P6c, U-01). Isso **não** valida a regra: a intenção continua 🔴 (L-19 aqui; L-38 em `competicoes-e-preparacoes/`).

## Visão Geral

Divide o período da preparação em etapas de Acumulação, Transição, Recuperação e Realização (ATR), montadas **de trás para frente** a partir da prova, e aplica os efeitos de cada etapa no gerador e nas bibliotecas. A etapa de cada dia não é gravada como estado: é calculada a cada geração e copiada no plano do treino. 🟢

## Responsabilidades

- Calcular o período: início = `min(created_at da preparação ativa, hoje)`; fim = data da prova ou início + 8 semanas − 1 dia. 🟢
- Dividir o período em etapas pelo ciclo do nível, com dias mínimos, ideais e máximos (`planStages`; sem prova, `standardStages`). 🟢
- Dar a cada data a etapa, o nome, a fase e a semana da fase (`periodPhases`). 🟢
- Definir os efeitos de cada etapa (tipos da principal, A3, volume, descanso, foco, ritmo leve). 🟢
- Reduzir o volume nos 7 dias antes de uma prova intermediária A ou B. 🟢
- Marcar o teste de 400 m no 1º dia de Transição da geração. 🟢
- Expor as fases para a tela da periodização. 🟢

## Regras de Negócio

- **Toda nova preparação reinicia o ATR**, porque o início é o `created_at` dela; cada "Gerar treinos" e cada "Tornar prova alvo" cria uma preparação. 🟢 (**P-09**, U-01, U-04, ADR-007) · 🔴 intenção (L-19, L-38)
- O plano ATR é recalculado do zero a cada geração, sobre o período inteiro; enquanto a preparação vale, a etapa de cada data se mantém. 🟢
- Ciclo: iniciante e intermediário [A, A, T]; avançado [A, T]; 7 dias de recuperação depois de cada T; recuperação antes da R só acima de 3x/semana; dias ideais A 21 · T 21 · R 7. 🟢 · 🔴 L-20
- A periodização nunca começa por T nem por Recuperação: o início vira Acumulação. 🟢
- Só a 1ª Transição é T1; as outras são T2 (foco força). No avançado, toda Acumulação depois da 1ª T é A2. 🟢 (P-05 · 🔴 intenção)
- Sem prova: A1 → T1 → R (56 dias); condicionamento sem prova fica em A2 nos dias de T e R. 🟢
- Volume da principal: A 1 · T 0,85 · Rec 0,6 · R de 0,85 a 0,6 em linha pelos treinos **desta geração**. 🟢 (**P-02**)
- Prova intermediária A/B: nos 7 dias antes, o fator cai em linha até −12,5% no dia, sem mudar a fase. 🟢
- Períodos curtos: 6 a 12 dias viram só Realização (máximo configurado: 8); 13 a 20 dias, Acumulação de 5 a 12 (mínimo: 14) + R 8. 🟢 (**P-03**) · 🔴 L-17
- A recuperação pode sumir sem aviso (≤ 3x/semana antes da R; semana que não cabe). 🟢 (**P-04**)
- Fim do período sem prova: depois de `created_at + 55 dias`, a fase fica presa na R; sem preparação ativa, cada regeneração recomeça em A1 num período móvel. 🟢 (**P-06**) · 🟡 efeito · 🔴 L-18
- Regenerar no meio da Transição pode marcar um novo teste de 400 m. 🟢 caminho · 🟡 efeito (**P-01**) · 🔴 L-16
- A tela mostra todos os treinos do usuário, do mais antigo para o mais novo, até 500; mistura preparações e corta os mais novos. 🟢 (**P-07**, D-11)
- Há duas noções de semana: blocos de 7 dias desde o início da etapa e semana de calendário (regra do A3 seguido). 🟢 (P-10)
- Prova a mais de 366 dias: só os primeiros 366 dias são gerados. 🟢 (P-11)
- O início do ATR compara a data UTC do `created_at` com o "hoje" do aparelho. 🟢 · 🟡 efeito (D-10)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Calcular início e fim do período pela preparação ativa | Must | Fórmulas de P3 §2 🟢 |
| RF-02 | Dividir o período em etapas de trás para frente pelo ciclo do nível | Must | Os 8 cenários da tabela de P3 §3 reproduzidos 🟢 |
| RF-03 | Atribuir etapa, nome, fase e semana da fase a cada data | Must | `periodPhases(date)` conforme `data-dictionary.md` §11.2 🟢 |
| RF-04 | Aplicar os efeitos de cada etapa | Must | Matriz de P3 §4 🟢 |
| RF-05 | Interpolar o volume da Realização pelos treinos da geração | Should | 0,85 → 0,6; um treino só: 0,6 🟢 · ver P-02 |
| RF-06 | Reduzir o volume antes de prova intermediária A/B | Should | −12,5% no dia da prova, em linha nos 7 dias 🟢 |
| RF-07 | Marcar o teste de 400 m no 1º dia de Transição da geração | Should | Só com `testeNaTransicao` 🟢 · ver P-01 |
| RF-08 | Usar o modelo sem prova (A1, T1, R) | Should | 56 dias = 28 + 21 + 7 🟢 |
| RF-09 | Expor as fases para a tela (`GET /api/trainings/periodization`) | Should | Por treino: `{ fase, etapa, nomeDaEtapa, intensidade, diaDeTeste }` 🟢 · ver P-07 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Configuração | Ciclos, dias, efeitos e volumes no `regras.json → periodizacao` | `regras.json:186-241` (P3 §1) | 🟢 |
| Limite | Geração de no máximo 366 dias | `maximoDeDias` | 🟢 |
| Limite | Tela com no máximo 500 treinos | `swimming.js:212-214` | 🟢 |

> Inferido a partir do código.

## Critérios de Aceitação

```gherkin
# Feliz: divisão com prova
Dado um atleta avançado que treina 5x por semana
E uma prova alvo daqui a 84 dias
Quando a periodização é calculada
Então as etapas são A1 28, A2 21, T1 21, Rec 7, R 7

# Feliz: sem prova
Dado um atleta com objetivo condicionamento, sem prova
Quando a periodização é calculada
Então as etapas são A1 28, T1 21, R 7

# Comportamento atual · ver P-09 (intenção 🔴 L-19, L-38)
Dado um atleta na Transição de uma preparação ativa
Quando ele toca "Gerar treinos" e confirma "Continuar com a prova atual"
Então uma nova preparação é criada com created_at = agora
E a periodização recomeça hoje, na Acumulação

# Comportamento atual · ver P-03
Dado uma prova daqui a 10 dias
Quando a periodização é calculada
Então todo o período é Realização, com 10 dias

# Comportamento atual · ver P-02
Dado um atleta no meio da Realização
Quando os treinos são regenerados
Então o próximo treino volta ao volume 0,85
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-04 | Must | Toda geração depende; `generator.test.js` cobre (ex.: `:1182`) |
| RF-05 a RF-09 | Should | Condicionais (etapa, provas, teste, objetivo, tela) |

## Achados relacionados

- **Prioritários (usuário):** P-01, P-02, P-03, P-04, P-06, P-07, P-09.
- **Registrados:** P-05, P-08, P-10, P-11, P-12, P-13.
- Ligações: G-01 (🟡), G-08, G-15, G-16, E-02, U-01, U-02, U-04, D-03, D-10, D-11, DT-04; ADR-007, ADR-008.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/generator.js:1595-1759` | `planStages`, `standardStages`, `periodPhases`, `addDays`, `daysBetween` | 🟢 |
| `server/generator.js:1770-1950` | `semanaDe`, `volumeDaEtapa`, `volumeDaProva`, uso da fase no laço | 🟢 |
| `server/series/regras.json:186-241` | `periodizacao` | 🟢 |
| `server/athlete.js:456-530, 589-610` | `periodizationInput`, `preparationResponse` | 🟢 |
| `server/swimming.js:212-214, 315-334` | `getPeriodization` | 🟢 |
| `src/utils/periodization.js`, `src/components/Periodization/` | exibição | 🟢 |
