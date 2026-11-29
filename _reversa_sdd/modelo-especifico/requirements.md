# Modelo Específico da prova

> Redator (Reversa) · 2026-11-27 · feature 6 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P2b §1-4 e §7 (aprovado), P3 §4 (correção do E-07); `data-dictionary.md` §7; `flowcharts/especifico-saude-tecnica.md`; RN-13, RN-19; ADR-015. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P2b):** prioritários **E-01, E-02, E-03, E-09**; E-04 a E-08, E-10 a E-12 mantidos. O P2b não validou a metodologia, mesmo onde o código cita o "treinador".

## Visão Geral

Quando a preparação está no modelo Específico, troca a principal do treino Geral pela "série da prova" na Transição e na Realização, limita a metragem pela distância da prova e acrescenta "Saídas e técnica". O Geral sempre monta o treino inteiro antes (precedência, P2b §3). 🟢

## Responsabilidades

- Decidir a elegibilidade e validar as provas (`podeUsarEspecifico`, `validarProva(s)`). 🟢
- Escolher e adaptar a série da prova (catálogo de 71 + fracionadas em RP). 🟢
- Ajustar RP (descanso proporcional, limite por série, volume máximo). 🟢
- Seguir a proporção A3/A2/A1 na Transição. 🟢
- Aplicar o limite de metragem da prova e encurtar as outras partes. 🟢
- Alternar as outras provas da competição na Transição. 🟢

## Regras de Negócio

- **Elegível** com `goal = competir`, prova com distância e meta, e sem parar ≥ `min(distância, 2001 m)` pelo **fim** da faixa; conferido a cada geração (`preparationResponse` devolve `geral` se não pode mais). 🟢 (RN-13, E-07) · 🔴 L-22 (leitura da faixa)
- As **outras provas** não passam pelo critério "nada a distância sem parar". 🟢 (E-07)
- Provas aceitas, meta (40" a 6'/100 m) e até 6 provas por competição: P2b §4.1. 🟢
- Só entra em fase transição/realização, dia sem teste e com principal; em A e Recuperação o atleta recebe o Geral. 🟢
- Pipeline de `aplicarEspecifico` em 9 passos: P2b §4.3. 🟢
- Descanso do RP **substitui** o escrito (para mais ou para menos). 🟢 conta (E-04) · 🔴 L-11
- Proporção A3 0,5 / A2 0,4 / A1 0,1 determinística; A2/A1 nunca depois de A2/A1. 🟢 · 🔴 L-05
- **A proporção e o rodízio das provas recomeçam a cada geração** (`estadoEspecifico = {}`). 🟢 · 🟡 efeito (**E-02**)
- Tempo estimado de A1/A2/A3 sem o fator do estilo; o card usa o fator. 🟢 (**E-03**)
- **Limite da prova:** D × 15 (≤ 100 m) ou D × 10; extremo nas pontas (50 m → 750 m no treino; águas abertas sem efeito). 🟢 (**E-09**) · 🔴 L-05
- "Saídas e técnica" põe educativo sem a regra por fase (entra na Realização e na Transição do avançado). 🟢 caminho (**E-01**) · 🔴 L-10
- Medley em 75 m escrito em 4 estilos. 🟢 caminho · 🟡 texto (E-05)
- Encurtar aquecimento/solto tira a técnica, mas o estado da técnica já avançou. 🟢 (E-06)
- Provas B herdam a modalidade da alvo quando não têm a própria. 🟢 código · 🟡 dado (E-08)
- `regras.json → esforco` não é lido (E-10); validação só na 1ª geração (E-11); cabeçalho desatualizado (E-12). 🟢
- O Específico não recebe as proibições de A3 da etapa. 🟢 (RN-19, G-07)
- Outras provas só na Transição: principal 60%, outras 40%; prova sem meta usa o Geral com foco no estilo. 🟢 (P2b §4.5)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Conferir elegibilidade e validar provas | Must | P2b §4.1 🟢 |
| RF-02 | Selecionar e adaptar a série da prova | Must | Passos 1-2 e 6 de P2b §4.3 🟢 |
| RF-03 | Gerar fracionadas em RP (50–400 m) | Should | P2b §4.2 🟢 |
| RF-04 | Ajustar RP e volume máximo em RP | Must | Passo 3 de P2b §4.3 🟢 · ver E-04 |
| RF-05 | Seguir a proporção A3/A2/A1 na Transição | Should | Passo 4 🟢 · ver E-02 |
| RF-06 | Aplicar o limite de metragem e encurtar partes | Must | Passos 5 e 7 🟢 · ver E-09 |
| RF-07 | Acrescentar "Saídas e técnica" com ≥ 8 min | Could | Passo 9 🟢 · ver E-01 |
| RF-08 | Alternar as outras provas na Transição | Should | P2b §4.5 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Configuração | Catálogo e regras em JSON | `especifico/regras.json`, `series.json` | 🟢 |
| Validação | Na 1ª geração, não no boot | E-11 | 🟢 |
| Teste | `especifico.test.js` (11 testes) | P2b §1 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um atleta no modelo Específico com prova de 200 m livre e meta
Quando um treino da Transição é gerado
Então a principal é a "Série principal da prova", do grupo 200

# Comportamento atual · ver E-09 (🔴 L-05)
Dado uma prova alvo de 50 m
Quando um treino da Realização é gerado
Então o treino inteiro tem no máximo 750 m

# Comportamento atual · ver E-02
Dado um atleta na Transição do Específico
Quando os treinos são regenerados
Então a contagem A3/A2/A1 recomeça do zero

# Comportamento atual · ver E-01 (🔴 L-10)
Dado um treino da Realização com ≥ 8 min sobrando
Então "Saídas e técnica" inclui um educativo
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01, RF-02, RF-04, RF-06 | Must | Núcleo do modelo |
| RF-03, RF-05, RF-08 | Should | Condicionais |
| RF-07 | Could | Só com tempo sobrando |

## Achados relacionados

- **Prioritários (usuário, P2b):** E-01, E-02, E-03, E-09.
- **Mantidos (P2b):** E-04, E-05, E-06, E-07, E-08, E-10, E-11, E-12.
- Ligações: G-07, T-03 (`tecnica-e-educativos/`), A-03 (`perfil-e-capacidade-do-nadador/`), U-03 (`competicoes-e-preparacoes/`); ADR-015.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/especifico/index.js` | `podeUsarEspecifico` (`:32-41`), `validarEspecifico` (`:105`), `fractionedSeries` (`:166`), `intensidadeDoTreino` (`:307`), `aplicarEspecifico` (`:332-444`), `segundosDaRep`, `complementar` | 🟢 |
| `server/especifico/regras.json`, `series.json` | regras e 71 séries (`data-dictionary.md` §7.3) | 🟢 |
| `server/generator.js:798-865, 1780, 1958-1971` | `otherRaces`, `escolherProva`, precedência | 🟢 |
| `server/athlete.js:594-600` | elegibilidade em `preparationResponse` | 🟢 |
