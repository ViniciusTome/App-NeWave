# Perfil e capacidade do nadador

> Redator (Reversa) · 2026-11-27 · feature 4 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P4 §1-9 (aprovado) e P1 §3, P6b §7 (C-10), P6c §3 e U-11, `data-dictionary.md` §1, §12.1, §12.2 e §16, `flowcharts/perfil-atleta.md`, `database/` (`athlete_profiles`, `tests`, L-R8, D-06), `domain.md` RN-01 a RN-05, ADR-005. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário):** P4: prioritários **A-01 a A-07**; A-08 a A-12 mantidos, sem nova classificação. Ligados de outras etapas, com a prioridade já aprovada: **C-10** prioritário (P6b) · U-11 secundário (P6c) · D-06 secundário (Data Master) · G-21 sem prioridade definida (P1).
> **Aviso:** as regras de classificação e avaliação do atleta descritas aqui são as que o código aplica. A aprovação do P4 **não** as valida (L-04, L-21 a L-24, L-37 abertas).

## Visão Geral

Guarda a anamnese do atleta, calcula o nível a partir dela e do tempo de 400 m, e entrega ao gerador o perfil que define capacidade (nível, quanto nada sem parar, ritmo de referência), disponibilidade (dias e tempo da aula) e condições (piscina, material, estilos). O nível **não é gravado**: é recalculado a cada leitura do perfil. 🟢

**Fora desta feature:** competições, prova alvo, objetivo e preparação (`competicoes-e-preparacoes/`); registro e exclusão de testes de tempo (`execucao-feedback-e-testes/`); dados da conta, inclusive a gravação do nascimento (`conta-e-autenticacao/`).

## Responsabilidades

- Validar e gravar a anamnese (`PUT /api/athlete-profile`), uma por usuário. 🟢
- Devolver perfil, tempo de 400 m, nível e tabela de tempos (`GET /api/athlete-profile`). 🟢
- Calcular o nível por pontos, com travas, readaptação e "recém-intermediário" (`computeLevel`). 🟢
- Escolher o tempo de 400 m que vale (`time400Of`) e, sem tempo, usar o `DEFAULT_400` do nível nas contas. 🟢
- Gravar o tempo informado como teste "anamnese" e reescrever os textos dos treinos montados quando ele muda. 🟢
- Expor a faixa "nada sem parar" às duas leituras que o código usa (início e fim da faixa). 🟢
- Fornecer os dias e o tempo da aula que definem datas, treinos por semana e estrutura. 🟢

## Regras de Negócio

- **Pontos do nível:** sem parar 0–6 + experiência 0–3 (+ 400 m 0–4, se houver tempo); máximo 9 ou 13; razão < 0,35 iniciante, < 0,70 intermediário, senão avançado. 🟢 (RN-01) · 🔴 validade (L-04, L-24)
- **Pontos do 400 m:** ≥ 9 min → 0 · ≥ 7,5 → 1 · ≥ 6 → 2 · ≥ 5 → 3 · < 5 → 4. 🟢 · 🔴 L-04
- **Travas, depois dos pontos:** `ate_50`/`50_100` → sempre iniciante; `100_200`/`200_400` → no máximo intermediário; `mais_6m` parado → desce um nível e guarda `nivelAntesDaParada`. 🟢 (RN-02) · 🔴 L-21
- **Recém-intermediário:** intermediário com razão < 0,525 (PROVISÓRIO no código), calculada **antes** da descida por parada; usa o descanso por intensidade do iniciante. 🟢 · 🔴 valor PROVISÓRIO, sem lacuna própria (ver `questions.md`; liga M-07)
- **Registrar um tempo de 400 m pode baixar o nível**, porque o máximo sobe de 9 para 13 (avançado: 7 de 9 sem tempo; 10 de 13 com tempo). 🟢 conta (**A-04**) · 🔴 L-04
- **A readaptação não tem prazo:** `recentBreak` é uma resposta sem data; quem marcou `mais_6m` fica um nível abaixo até editar a anamnese. 🟢 (**A-01**) · 🔴 L-21
- **Adaptação da borboleta** (só avançado, `1_3m`/`4_6m`/`1_6m`/`mais_6m`: 30 ou 60 dias) conta desde o **1º treino do atleta no app**, não desde a volta; o mesmo ponto serve ao "teste depois de 30 dias". 🟢 código · 🟡 efeito (**A-02**) · 🔴 L-21
- `1_3m` e `4_6m` não mudam o nível; para iniciante e intermediário, parar 1 a 6 meses não tem efeito. 🟢 (A-10)
- **Tempo de 400 m que vale:** último teste real > último teste "anamnese" > `reported_400_hundredths` do perfil (data nula). 🟢 (RN-03)
- Tirar o tempo da anamnese **não** apaga o teste "anamnese"; e um tempo informado mais novo perde para um teste real mais antigo. 🟢 (**A-06**)
- Sem tempo, as contas usam `DEFAULT_400` do nível: iniciante 9'00", intermediário 7'00", avançado 5'30" (PROVISÓRIO). 🟢 · 🔴 L-04
- **Duas leituras da faixa "nada sem parar":** o gerador lê o **início** (`SEM_PARAR`); o Específico e o front leem o **fim** (`NADA_SEM_PARAR_ATE`, `SWIMS_UP_TO`). `200_400` é condicionamento no gerador e apto ao Específico de 400 m. 🟢 (**A-03**) · 🔴 L-22
- **Condicionamento** = sem parar < 400 m pela leitura do início (sem teste, fator crescente na principal). 🟢
- **Frequência:** o nº de dias marcados é o "treinos por semana" em três regras (recuperação do A3 ≤ 2 com aula < 60 min, recuperação antes da R > 3, regra de faltas ≤ 3). Não há limite de treinos por semana nem descanso entre dias seguidos. 🟢
- O iniciante tem a aula limitada a 50 min; o valor original fica em `aulaMinutos`. 🟢
- **O nível só olha 2 ou 3 respostas**; frequência, duração, estilos, lesões e idade não entram; `swimmingSince` só serve ao nível. 🟢 (A-09) · 🔴 L-24
- **Lesões** (texto ≤ 500) são guardadas e nunca lidas pelo gerador. 🟢 (G-21, RN-04) · 🔴 L-24
- **Nascimento** é guardado na conta e não é lido pelo nível nem pelo gerador. 🟢 (**C-10**, RN-04) · 🔴 L-37
- **Editar a anamnese:** o `PUT` sozinho não refaz os treinos (**A-05**); só a mudança do tempo de 400 m dispara `refreshTimesFor`, que reescreve os textos. Na tela "Editar respostas", se mudar um dos 9 campos de `MUDAM_O_TREINO` e houver treinos agendados, o front avisa e, confirmando, chama `POST /api/trainings/generate` sem criar preparação (o início do ATR se mantém). Lesões e 400 m não estão na lista; sem treinos agendados, só salva. 🟢 (RN-05, U-11, U-04) · 🔴 L-23
- O texto "Ainda sem tempo (o primeiro treino pode ser o teste)" diverge do gerador, que só põe o teste de quem não tem tempo 30 dias depois do 1º treino. 🟢 divergência (**A-07**)
- Opções duplicadas entre front e servidor, por convenção. 🟢 (A-08)
- Valores antigos: `recentBreak = 1_6m` só é lido; `pe_de_pato_peito` é descartado; a migração de dados troca `ate_100` → `50_100` e `100_400` → `200_400` a cada subida. 🟢 (D-06)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Validar e gravar a anamnese | Must | Regras de `data-dictionary.md` §12.2 🟢 |
| RF-02 | Calcular o nível por pontos e cortes | Must | Fórmula de P1 §3.2 🟢 · ver A-04 |
| RF-03 | Aplicar as travas por faixa e a descida por parada | Must | `flowcharts/perfil-atleta.md` §1 🟢 · ver A-01 |
| RF-04 | Marcar o recém-intermediário | Should | Intermediário com razão < 0,525, antes da descida 🟢 |
| RF-05 | Escolher o tempo de 400 m que vale | Must | Ordem teste real > "anamnese" > perfil 🟢 · ver A-06 |
| RF-06 | Gravar o tempo informado como teste "anamnese" e reescrever os textos | Should | Só se o tempo mudou; data de hoje 🟢 |
| RF-07 | Usar o `DEFAULT_400` do nível sem tempo | Must | 9'00" / 7'00" / 5'30" 🟢 |
| RF-08 | Fornecer a faixa "nada sem parar" às duas leituras | Must | Tabela de `flowcharts/perfil-atleta.md` §3 🟢 · ver A-03 |
| RF-09 | Fornecer dias e tempo da aula ao gerador | Must | Datas por dia da semana; iniciante ≤ 50 min 🟢 |
| RF-10 | Devolver o perfil com nível e tabela de tempos | Must | Formato de `data-dictionary.md` §12.1 🟢 |
| RF-11 | Na edição pela tela, avisar e regenerar quando muda um dos 9 campos com treinos agendados | Should | Lista de `data-dictionary.md` §16 🟢 · ver U-11, A-05 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Integridade | Uma anamnese por usuário | `athlete_profiles.user_id` é PK (`db.js:79`) | 🟢 |
| Integridade | Anamnese apagada com a conta | `ON DELETE CASCADE` (R-05) | 🟢 |
| Consistência | Nível sempre atual, nunca gravado | `profileResponse` recalcula | 🟢 |
| Manutenção | Opções mantidas em dois lugares por convenção | A-08 | 🟢 |
| Limite | Lesões até 500 caracteres; 400 m entre 3' e 30' | §12.2 | 🟢 |

> Inferido a partir do código.

## Critérios de Aceitação

```gherkin
# Feliz: nível sem tempo
Dado um atleta que nada de 1000 a 2000 m sem parar e nada há mais de 5 anos
E sem tempo de 400 m
Quando o perfil é lido
Então o nível é avançado (8 de 9 pontos)

# Comportamento atual · ver A-04 (validade 🔴 L-04)
Dado o mesmo atleta
Quando ele informa 8'00" nos 400 m
Então o nível passa a intermediário (9 de 13 pontos)

# Comportamento atual · ver A-01 (🔴 L-21)
Dado um atleta avançado que marcou "parado há mais de 6 meses"
E que treina no app há 4 meses sem editar a anamnese
Quando o perfil é lido
Então o nível continua intermediário, "em readaptação"

# Comportamento atual · ver A-06
Dado um atleta com teste real de 400 m em 6'30" registrado há 2 meses
Quando ele informa 6'00" na anamnese
Então o tempo usado continua 6'30" (source teste)

# Comportamento atual · ver A-03 (🔴 L-22)
Dado um atleta que marcou "200 a 400 m" sem parar
Então o gerador o trata como condicionamento (200 m)
E o Específico o aceita para uma prova de 400 m (400 m)

# Comportamento atual · ver A-05, U-11 (🔴 L-23)
Dado um atleta com treinos agendados
Quando ele muda só o campo lesões em "Editar respostas"
Então a anamnese é salva e nenhum treino é refeito
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-03, RF-05, RF-07 a RF-10 | Must | Toda geração lê o perfil e o nível |
| RF-04, RF-06, RF-11 | Should | Condicionais (faixa de razão, mudança de tempo, edição pela tela) |

## Achados relacionados

- **Prioritários (usuário, P4):** A-01, A-02, A-03, A-04, A-05, A-06, A-07.
- **Mantidos (P4):** A-08, A-09, A-10, A-11, A-12. A-11 e A-12 tratam de competições e serão detalhados em `competicoes-e-preparacoes/`.
- **De outras etapas, com a prioridade já aprovada:** C-10 (prioritário, P6b) · U-11 (secundário, P6c) · D-06 (secundário, Data Master) · G-21 (sem prioridade definida, P1).
- Ligações: M-07 e M-08 (`regras-de-montagem/`), E-07 (`modelo-especifico/`), F-09 (`execucao-feedback-e-testes/`), P-09 e U-04 (início do ATR); ADR-005.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/athlete.js:12-83` | `OPTIONS`, `POINTS`, `computeLevel` | 🟢 |
| `server/athlete.js:87-265` | validação da anamnese e do melhor estilo | 🟢 |
| `server/athlete.js:398-423` | `time400Of`, `profileOf`, `profileResponse` | 🟢 |
| `server/athlete.js:631-707` | rotas da anamnese (gravação em `:637-664`) | 🟢 |
| `server/generator.js:23, 41-43, 313-328, 1040-1048, 1379-1389, 1541-1542` | `DEFAULT_400`, `SEM_PARAR`, adaptação da borboleta, `trainingDates`, `prepareAthlete`, `inConditioning` | 🟢 |
| `server/especifico/index.js:25-41` | `NADA_SEM_PARAR_ATE`, `podeUsarEspecifico` | 🟢 |
| `src/utils/athlete.js` (`:109`, `:208`) | `SWIMS_UP_TO`, rótulos e textos | 🟢 |
| `src/components/GenerateTrainings/AnamnesisForm.jsx` (`:30-40`, `:222-261`) | `MUDAM_O_TREINO`, salvar e regenerar | 🟢 |
| `server/db.js:79, 147-153` | `athlete_profiles`, migração do tempo informado | 🟢 |
