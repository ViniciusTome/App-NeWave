# Técnica e educativos

> Redator (Reversa) · 2026-11-27 · feature 8 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P2b §1-3, §6 e §7 (aprovado), P1 G-14; `data-dictionary.md` §9-10; `flowcharts/especifico-saude-tecnica.md`. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P2b):** prioritário **T-01**; T-02 a T-04 mantidos. Ligados: E-01, E-06 (`modelo-especifico/`), S-01 (`treino-de-saude/`).

## Visão Geral

Coloca um exercício técnico (educativo, passo de sequência ou fundamento) no aquecimento ou no solto do treino Geral, com chance por nível × fase, e acompanha o avanço das sequências pelo histórico. 🟢

## Responsabilidades

- Decidir se e onde entra a técnica (`parteDaTecnica`). 🟢
- Escolher o item (`montarTecnica`): foco do dia ou educativo. 🟢
- Montar o formato e o tempo do item. 🟢
- Registrar o item em `plan.tecnica[]` para a geração seguinte. 🟢

## Regras de Negócio

- Catálogo: 234 educativos + 13 do `treinador.json` (todos `soPara` int/avan); 3 sequências ativas; 8 de virada carregadas e descartadas (`conteudosFora`). 🟢 (T-02) · 🔴 L-14
- Chance por fase (A/T/Rec/R): iniciante 1/1/1/0 · intermediário 1/0,5/1/0 · avançado 1/0/1/0; sem fase = Acumulação. 🟢
- Aquecimento com aula ≥ 30 min; solto depois da velocidade com aula ≥ 45 min; 50/50 quando os dois valem; nunca nos dois. 🟢
- **Itens com 2 ou mais níveis valem para todos** (só `soPara` restringe). 🟢 (**T-01**) · 🔴 L-13
- Foco do dia a cada 2 soltos com técnica: próximo passo (peso 2) ou fundamento (peso 1). 🟢
- Educativo: menos usados recentemente, sorteio por peso do estilo (prova 3 · crawl 2 · outros 1). O peso 3 só vale no Específico. 🟢 (T-03) · 🟡 intenção
- Formato: 4/6/8 (passo: 4) × 25 m, 20"; piscina de 50 ajusta; tempo com fator fixo 1,4 sem fator do estilo. 🟢 (T-04)
- Estado da técnica pelos 10 últimos treinos (G-14); pode avançar sem o atleta fazer o item (E-06, S-01). 🟢
- No Específico, "Saídas e técnica" chama `montarTecnica` sem a regra por fase (E-01, `modelo-especifico/`). 🟢 · 🔴 L-10

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Carregar e validar o catálogo | Must | P2b §2 🟢 |
| RF-02 | Decidir parte e chance por nível × fase | Must | P2b §6.2 🟢 |
| RF-03 | Escolher foco do dia ou educativo | Must | P2b §6.3 🟢 · ver T-01 |
| RF-04 | Montar formato e tempo | Should | P2b §6.3 🟢 |
| RF-05 | Registrar e ler o estado da técnica | Should | `plan.tecnica[]`, `estadoDaTecnica` 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Configuração | Catálogo e regras em JSON | `tecnica/*.json` | 🟢 |
| Teste | `tecnica.test.js` (9 testes) | P2b §1 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um intermediário na Acumulação com aula de 30 min
Quando o treino é gerado
Então a técnica entra no aquecimento

# Comportamento atual · ver T-01 (🔴 L-13)
Dado um educativo marcado para intermediário e avançado
Quando um treino de iniciante é gerado
Então esse educativo pode ser escolhido

# Comportamento atual
Dado um avançado na Transição do modelo Geral
Então nenhuma técnica entra no aquecimento nem no solto
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-03 | Must | Entram em todo Geral com técnica |
| RF-04, RF-05 | Should | Apoio |

## Achados relacionados

- **Prioritário (usuário, P2b):** T-01.
- **Mantidos (P2b):** T-02, T-03, T-04.
- Ligações: E-01, E-06, S-01, G-14.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/tecnica/index.js` | `validarTecnica`/`loadTecnica` (`:24-69`), `parteDaTecnica` (`:86-104`), `chanceNaFase`, `montarTecnica`, `paraONivel`, `estadoDaTecnica` | 🟢 |
| `server/tecnica/regras.json`, `educativos.json`, `treinador.json` | regras e 247 itens | 🟢 |
| `server/generator.js:1107-1122` | onde a técnica entra no `buildTraining` | 🟢 |
