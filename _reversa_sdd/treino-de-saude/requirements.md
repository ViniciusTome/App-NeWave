# Treino de saúde

> Redator (Reversa) · 2026-11-27 · feature 7 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P2b §1-3, §5 e §7 (aprovado); `data-dictionary.md` §8; `flowcharts/especifico-saude-tecnica.md`; RN-19; ADR-015. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P2b):** prioritários **S-01, S-02**; S-03 a S-06 mantidos.

## Visão Geral

Nos dias de saúde (objetivo `saude`, ou dias de saúde do objetivo `misto`), troca a principal do Geral por série(s) da biblioteca de saúde, tira a velocidade na maior parte dos treinos e põe nado contínuo. Sem fases: o dia de saúde fica na etapa `acumulacao2`. 🟢

## Responsabilidades

- Decidir o dia de saúde (`isHealthDay`). 🟢
- Escolher 1 ou 2 séries do catálogo (69 séries, 23 por nível). 🟢
- Tirar a velocidade (95%) e o solto seguinte; tirar a perna quando a série tem perna. 🟢
- Calcular tempo e metros das séries de saúde. 🟢
- Manter o fator de volume da saúde (`fatorDeSaude`). 🟢
- Pôr o nado contínuo do nível em todo dia de saúde. 🟢

## Regras de Negócio

- Dia de saúde: `saude` = todo dia; `misto` = dias da semana escolhidos ou sequência C/S pelo nº do treino (regras do misto em P4 §7). 🟢
- Dia de saúde: etapa `acumulacao2`, `fatorPrincipal` do Geral = 1. 🟢
- Pipeline de `aplicarSaude` em 7 passos: P2b §5.2. 🟢
- **A técnica do solto se perde em quase todo dia de saúde** (o solto sai junto com a velocidade; o estado da técnica já avançou). 🟢 caminho · 🟡 frequência ≈ 47% (**S-01**)
- **Dia de saúde com A3 na etapa "sem A3"**: séries intensivas/A1-A3/progressivas entram e bloqueiam o A3 do dia seguinte. 🟢 (**S-02**, G-07) · 🔴 L-12
- Material citado só na nota, sem ser exigido. 🟢 (S-03)
- Estimativas grosseiras de tempo e metros (P2b §5.3). 🟢 (S-04)
- Tipo `perna` aceito e sem série. 🟢 (S-05)
- Números fixos no LEIAME. 🟡 (S-06)
- `fatorDeSaude`: continua do último `plan.fatorSaude` (sem histórico: 0,85 − 0,01) + `carga × 0,1`; +0,01 por dia de saúde, entre 0,6 e 1. 🟢
- Nado contínuo: alvo 600 / 1500 / 2000 m por nível; iniciante fracionado (N × 50 m, 20"). 🟢
- Sempre crawl; iniciante sem repetição > 200 m nem > 5'. 🟢

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Identificar o dia de saúde | Must | P2b §3 (ordem 2) 🟢 |
| RF-02 | Escolher a série de saúde e a 2ª série | Must | Passos 1, 4 e 6 de P2b §5.2 🟢 |
| RF-03 | Tirar velocidade, solto e perna | Should | Passos 2, 5 e 7 🟢 · ver S-01 |
| RF-04 | Calcular tempo e metros | Must | P2b §5.3 🟢 · ver S-04 |
| RF-05 | Manter o fator de volume da saúde | Should | P2b §5.4 🟢 |
| RF-06 | Pôr o nado contínuo do nível | Should | P2b §5.4 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Configuração | Regras e catálogo em JSON | `saude/regras.json`, `series.json` | 🟢 |
| Validação | Na 1ª geração (como E-11) | P2b §2 | 🟢 |
| Teste | `saude.test.js` (9 testes) | P2b §1 | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um atleta com objetivo saúde
Quando um treino é gerado
Então a principal vem da biblioteca de saúde e há nado contínuo do nível

# Comportamento atual · ver S-02 (🔴 L-12)
Dado um dia de saúde com série intensiva (A3)
Quando o treino do dia seguinte é gerado
Então o A3 é bloqueado pela regra de recuperação

# Comportamento atual · ver S-01
Dado um intermediário com aula de 60 min e técnica no solto depois da velocidade
Quando o dia de saúde tira a velocidade
Então o solto e o educativo saem juntos
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01, RF-02, RF-04 | Must | Núcleo do dia de saúde |
| RF-03, RF-05, RF-06 | Should | Ajustes |

## Achados relacionados

- **Prioritários (usuário, P2b):** S-01, S-02.
- **Mantidos (P2b):** S-03, S-04, S-05, S-06.
- Ligações: G-07, achados T-01 a T-04 (`tecnica-e-educativos/`); ADR-015.

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/saude/index.js` | `validarSaude` (`:13`), `aplicarSaude` (`:82-182`), `escolher`, `segundosDaSerie`, `metrosDaSerie` | 🟢 |
| `server/saude/regras.json`, `series.json`, `LEIAME.md` | regras, 69 séries | 🟢 |
| `server/generator.js:1486-1494, 1781, 1808-1824, 1891, 1936` | `isHealthDay`, `fatorDeSaude`, nado contínuo | 🟢 |
