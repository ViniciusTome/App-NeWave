# Biblioteca de séries, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P2 e do `modules.json`; quando a faixa só tem o início da função, o fim é aproximado (🟡).
> **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Os 6 arquivos JSON do catálogo e o `regras.json` (parâmetros listados em `data-dictionary.md` §2.1)
- [ ] Constantes do domínio (`PARTS`, `NADOS`, `INTENSIDADES`, `USOS`, `MATERIAIS`, `PISCINAS`, `OUTROS_NADOS`, `PROVAS`)

## Tarefas

- [ ] T-01, Carregar cada parte (arquivo ausente = lista vazia) e encerrar a subida com erro
  - Origem no legado: `server/series/index.js:347-369`; `server/index.js:17-29`
  - Critério de pronto: série inválida impede a subida e mostra série e campo
  - Confiança: 🟢

- [ ] T-02, Validar série e bloco (todas as regras de P2 §5), sem conferir texto × blocos nem `id` entre arquivos · manter como está · ver B-05, B-06
  - Origem no legado: `server/series/index.js:133-339`
  - Critério de pronto: cada regra de P2 §5 com uma mensagem própria
  - Confiança: 🟢

- [ ] T-03, Calcular metadados (`describe`) e piscinas (`poolsFor`)
  - Origem no legado: `server/series/index.js:79-127`
  - Critério de pronto: exemplos da tabela de `poolsFor` (P2 §4)
  - Confiança: 🟢

- [ ] T-04, Regras de provas de piscina (`canSwimInStroke`, medley individual, medley sem crawl, medley alternado)
  - Origem no legado: `server/series/index.js:44-61`
  - Critério de pronto: estilo > 200 m recusado; medley 100 m só na de 25
  - Confiança: 🟢

- [ ] T-05, Variações de nado (`strokeOptions`) e melhor estilo (`bestStrokeOf`)
  - Origem no legado: `server/series/regras.js:580-652, 762-768`
  - Critério de pronto: tabela de P2 §7.1
  - Confiança: 🟢

- [ ] T-06, Variações de material (`materialOptions`): `materialPorSerie` → fixo → obrigatório → A3 → regra da parte → pirâmide · sem material de `materialPorSerie`, nadando com a observação · ver B-04
  - Origem no legado: `server/series/regras.js:448-547`
  - Critério de pronto: ordem de P2 §7.2
  - Confiança: 🟢

- [ ] T-07, Mistura de estilos (`drawMixedStrokes`, `drawMixedStrokesInGroup`), seguindo o código e não o LEIAME · ver B-01
  - Origem no legado: `server/series/regras.js:777, 873`
  - Critério de pronto: nunca o mesmo estilo em seguida; crawl em cerca de `parteDeCrawl`; a partir de (2x)
  - Confiança: 🟢

- [ ] T-08, Rotação de material entre séries (Nx), sobrescrevendo o sorteado · manter como está · ver B-02
  - Origem no legado: `server/generator.js:409-470`
  - Critério de pronto: pseudocódigo de P2 §7.3
  - Confiança: 🟢 (caminho) · 🟡 (efeito no card)

- [ ] T-09, Adaptação a quem nada ≤ 100 m (dividir, fundir vizinhos, descartar, reescrever o texto por regex) · manter como está · ver B-07
  - Origem no legado: `server/generator.js:711-745`
  - Critério de pronto: os 6 exemplos de P2 §8.1
  - Confiança: 🟢

- [ ] T-10, Estilo no card (principal livre → CR; velocidade sorteada; perna um/dois/medley, sem peito nem medley com pé de pato)
  - Origem no legado: `server/generator.js:366-399` e `withSpeedStroke`, `withCrawl`
  - Critério de pronto: P2 §7.4
  - Confiança: 🟢

- [ ] T-11, Atleta visto pela principal (`athleteForMain`)
  - Origem no legado: `server/generator.js:759-772`
  - Critério de pronto: prova no crawl → só crawl; prova num estilo → crawl + estilos das provas
  - Confiança: 🟢

- [ ] T-12, Copiar o catálogo atual (81 séries) sem alteração
  - Origem no legado: `server/series/*.json`
  - Critério de pronto: contagem por parte igual à de P2 §3
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Carga válida e contagem por parte
- [ ] TT-02, Série inválida impede a subida
- [ ] TT-03, Piscinas: `4 x 75` só na de 25; tiro de 15 m nas duas
- [ ] TT-04, Material obrigatório acima de 400 m
- [ ] TT-05, Adaptação: os exemplos de P2 §8.1 (inclui o comportamento atual de B-07)
- [ ] TT-06, Rotação: séries seguidas com materiais diferentes

## Ordem Sugerida

1. T-12, T-01 a T-04 (catálogo, carga, validação e metadados).
2. T-05 a T-07 (variações).
3. T-09, T-11 (adaptação e atleta visto pela principal), antes da seleção do gerador.
4. T-08, T-10 (pós-escolha), depois da seleção (`gerador-de-treinos/`).

## Lacunas Pendentes (🔴)

L-06, L-07, L-08, L-09 (ver `questions.md`) · B-10, B-11.
