# Biblioteca de séries

> Redator (Reversa) · 2026-11-27 · feature 2 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P2 (aprovado), `data-dictionary.md` §2, §2.1 e §3, `flowcharts/biblioteca-series.md`; nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P2):** importantes **B-01, B-02, B-03, B-04, B-07**; os demais registrados.

## Visão Geral

Catálogo de séries de natação, guardado em 6 arquivos JSON (um por parte do treino), validado quando o servidor sobe e enriquecido com metadados calculados. O gerador seleciona, combina (nado × material) e adapta essas séries ao atleta. Não há tela nem banco para séries: editar o catálogo é editar o JSON e reiniciar o servidor. 🟢

## Responsabilidades

- Guardar o catálogo: 81 séries (80 de treino), em `aquecimento`, `velocidade`, `solto`, `principal` (44), `perna`, `soltura`. 🟢
- Validar cada série e cada bloco ao subir; com erro, o servidor não sobe. 🟢 (ADR-004)
- Calcular metadados: `volume`, `maiorDistancia`, `exige` (estilos, outro estilo, material) e `piscinas`. 🟢
- Gerar as variações de nado (`strokeOptions`) e de material (`materialOptions`). 🟢
- Adaptar séries a quem nada ≤ 100 m sem parar (`adaptToDistance`). 🟢
- Aplicar as regras de provas de piscina (estilo até 200 m, medley por piscina). 🟢

## Regras de Negócio

- Um arquivo por parte; arquivo ausente vira lista vazia sem erro. 🟢
- A biblioteca é carregada ao subir (duas vezes, B-12) e fica em memória; mudar um JSON exige reiniciar. 🟢
- A série **não** tem nível, fase, intensidade, objetivo nem foco no JSON; isso vem das regras e do gerador. A mesma série serve a todos os níveis. 🟢
- A série só serve nas piscinas em que a distância fecha (`poolsFor`). 🟢
- Borboleta, costas e peito até 200 m por repetição; medley individual 200/400 (100 só em piscina de 25); medley sem crawl 150; medley alternado em múltiplos de 4 até 200. 🟢
- Repetição > 400 m (ou ≥ 400 m em pirâmide) exige pé de pato + palmar; sem os dois, a série é descartada. 🟢
- Quem não tem o material de `materialPorSerie` faz a série toda nadando, e o card mantém a observação do material. 🟢 · comportamento atual · ver **B-04**
- Nas séries (Nx) da principal e da velocidade, `rotateSetMaterials` reescreve o material sorteado. 🟢 · comportamento atual · ver **B-02** · 🔴 L-06
- A documentação da mistura de estilos (LEIAME, comentários) descreve formatos que o código não tem. 🟢 · ver **B-01**
- Só 1 das 44 principais tem `outrosNados`; sem prova num estilo, a principal só sai num estilo pela mistura. 🟢 · ver **B-03** · 🔴 L-08
- A adaptação pode gerar mais de 50 repetições e desfazer pirâmides. 🟢 · ver **B-07** · 🔴 L-07
- O `texto` é livre e não é conferido contra os `blocos`. 🟢 · ver B-05
- O `id` é único só dentro do arquivo. 🟢 · ver B-06
- `semMaterial: soQuemNadaPeito` está documentado, mas não está ativo. 🟢 · ver B-09

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Carregar as 6 partes ao subir e encerrar o servidor se houver erro | Must | Série inválida → mensagem com série e campo, e `process.exit(1)` 🟢 |
| RF-02 | Validar série e bloco pelas regras de P2 §5 | Must | Cada regra de P2 §5 gera uma mensagem própria quando violada 🟢 |
| RF-03 | Calcular os metadados de cada série (`describe`) | Must | Fórmulas de P2 §4 🟢 |
| RF-04 | Calcular as piscinas em que a série fecha | Must | Casos da tabela de `poolsFor` (P2 §4) 🟢 |
| RF-05 | Gerar as variações de nado a partir de `outrosNados` e dos estilos do atleta | Must | Tabela de P2 §7.1 🟢 |
| RF-06 | Gerar as variações de material pela árvore de decisão | Must | Ordem de P2 §7.2 🟢 |
| RF-07 | Rotacionar o material entre as séries (Nx) da principal e da velocidade | Should | Duas séries seguidas nunca com o mesmo material, salvo opção única (P2 §7.3) 🟢 · ver B-02 |
| RF-08 | Adaptar séries a quem nada ≤ 100 m sem parar | Should | Exemplos de P2 §8.1 reproduzidos 🟢 · ver B-07 |
| RF-09 | Escrever o estilo no card (principal livre → CR; velocidade e perna sorteadas) | Should | P2 §7.4 🟢 |
| RF-10 | Distinguir séries de teste (`usos: teste`) | Could | O aquecimento do dia do teste usa a 1ª série com `teste` 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Disponibilidade | Falha rápida: catálogo inválido impede a subida | `server/index.js:17-29`; `series/index.js:347-364` | 🟢 |
| Imutabilidade | Catálogo só de leitura em execução; variações são objetos novos | P2 §2 | 🟢 |
| Manutenção | Catálogo editado à mão, com guia em `LEIAME.md` (o código não o lê) | P2 §1 | 🟢 |

> Inferido a partir do código.

## Critérios de Aceitação

```gherkin
# Feliz: carga válida
Dado os 6 arquivos JSON válidos
Quando o servidor sobe
Então o terminal mostra a contagem por parte
E a biblioteca fica disponível para o gerador

# Falha: série inválida
Dado uma série com estilo "peito" em repetições de 400 m
Quando o servidor sobe
Então a validação aponta a série e o campo
E o servidor não sobe

# Regra: piscina
Dado a série "4 x 75"
Quando os metadados são calculados
Então ela só serve na piscina de 25 m

# Regra: material obrigatório
Dado uma série com repetições de 800 m
E um atleta sem palmar
Quando as variações de material são calculadas
Então a série não é oferecida a esse atleta

# Comportamento atual · ver B-07
Dado um atleta que aguenta 50 m sem parar
Quando a série "10 x 200" é adaptada
Então ela vira "40 x 50"

# Comportamento atual · ver B-04
Dado um atleta sem pé de pato
Quando ele recebe uma série com materialPorSerie que pede pé de pato
Então a série vai toda nadando
E o card mantém a observação do material
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01 a RF-06 | Must | Toda geração depende do catálogo e dos filtros; `series.test.js` cobre |
| RF-07 a RF-09 | Should | Afetam a forma do card; têm caminho alternativo |
| RF-10 | Could | Só no dia do teste |

## Achados relacionados

- **Importantes (prioridade do usuário):** B-01, B-02, B-03, B-04, B-07.
- **Registrados:** B-05, B-06, B-08 (🟡), B-09, B-10, B-11, B-12.
- Ligações: G-17 (parte some sem série), ADR-004, I-09, I-10 (🟡).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/series/index.js` | enums, `validate`, `describe`, `poolsFor`, `requiredStrokes`, `fitsSession`, `loadPart`, `loadLibrary` | 🟢 |
| `server/series/*.json` (6) | catálogo | 🟢 |
| `server/series/regras.js` | `strokeOptions`, `materialOptions`, `seriesVariations`, `drawMixedStrokes`, `drawMixedStrokesInGroup`, `allowedAsSecondMain` | 🟢 |
| `server/generator.js` | `adaptToDistance`, `seriesFits`, `setOptions`, `athleteForMain`, `rotateSetMaterials`, `withLegStroke` | 🟢 |
| `server/series/LEIAME.md` | guia de cadastro (documentação) | 🟢 |
| `server/series.test.js` | testes da biblioteca | 🟢 (nome) |
