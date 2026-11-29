# Lacunas e problemas da documentação

> Revisor (Reversa) · 2026-11-27 · nível **completo**
> Revisão **da documentação**, não do produto. Nada foi corrigido no app; nenhum código foi relido; nada foi executado; o banco não foi aberto. Os achados RV-xx são problemas **entre documentos**; os achados do código (G, B, S, E, T, P, A, M, F, C, U, D, DT, AR) continuam como foram aprovados.
> Severidade: **crítico** (pode levar a uma reimplementação errada) · **moderado** (exige atenção ou decisão) · **cosmético** (forma).

## 1. Problemas encontrados pelo Revisor

| ID | Problema | Onde | Severidade | Tratamento |
|---|---|---|---|---|
| RV-01 | **Rota da periodização divergente.** P3 §7 e `data-dictionary.md` §11.4 escrevem `GET /api/periodization`; a rota real é `GET /api/trainings/periodization` (`app.js:415`). | `code-analysis.md` P3 §7; `data-dictionary.md` §11.4 | moderado | Registrado. Documentos aprovados **não alterados**, conforme sua decisão. Feature 3 e OpenAPI usam a rota real. |
| RV-02 | **A-05 lido sozinho contradiz o U-11.** O A-05 diz que editar a anamnese não refaz os treinos (verdade no `PUT`); o U-11 e a RN-05 mostram que a tela "Editar respostas" chama a geração em seguida. | P4 A-05 × P6c U-11 | moderado | Conciliado em `perfil-e-capacidade-do-nadador/` (camada servidor × tela), sem reescrever o A-05. |
| RV-03 | **Ambiguidade de IDs `T-xx`.** "T-01…T-04" são achados da Técnica (P2b) e também IDs de tarefa em todo `tasks.md`. | `tasks.md` de todas as features | moderado | Nos arquivos novos, o achado passou a ser escrito "achado T-0x" em `tecnica-e-educativos/` e `treino-de-saude/`. Features 1 a 3 não foram tocadas. |
| RV-04 | **Códigos de status não registrados** para várias rotas (sucesso de `POST /competitions` e `/preparations`, erro de validação do `PUT /athlete-profile`, `forgot`/`reset-password`, recusa ao apagar a prova A, sem anamnese no `generate`). | `openapi/newave-api.yaml` (`x-*: 🟡`) | moderado | Marcados 🟡. Confirmar exige ler o código (só leitura), com sua autorização. |
| RV-05 | **Três definições de "falta"** (regra de faltas, Resumo, sequência do Perfil). É divergência do próprio código, distribuída em três features. | `execucao-feedback-e-testes/`, `conta-e-autenticacao/` | moderado | Já coberto por F-04, C-08, DT-04 e L-30. Referências cruzadas conferidas. |
| RV-06 | **Os quatro caminhos até o gerador tratam o ATR de jeitos diferentes** e aparecem em quatro features (periodização, perfil, competições, app). | U-04 | moderado | Fonte única: P6c §3; as features apontam para ela, sem cópia. Decisão em L-19 e L-38. |
| RV-07 | **Prioridades não definidas** para os G-xx (feature 1) e para MoSCoW de todas as features (provisório). | features 1 a 12 | moderado | Pendência sua; nada foi decidido. |
| RV-08 | **Features 4 a 12 sem aprovação individual.** Geradas no fluxo contínuo autorizado em 2026-11-27. | `.reversa/state.json` | moderado | Status "aguardando avaliação". |
| RV-09 | **Terminologia de prioridade na feature 3.** O arquivo diz "registrados P-05, P-08, P-10 a P-13"; sua aprovação classifica esses achados como "sem prioridade". | `periodizacao-atr/requirements.md` §Achados | cosmético | Classificação correta gravada no `state.json`; o arquivo aprovado não foi alterado. |
| RV-10 | **RN-03 aponta para a L-32**, que trata dos testes de outras distâncias, e não da ordem do tempo de 400 m. Ligação fraca. | `domain.md` RN-03 | cosmético | Registrado; documento aprovado não alterado. |
| RV-11 | **`surface.json` lista 11 features**; o plano tem 12 (`app-e-navegacao` foi acrescentada). | `.reversa/context/surface.json` | cosmético | Registrado; sem efeito nas specs. |
| RV-12 | **L-15 aparecia como lacuna "desta feature" em duas units.** | `treino-de-saude/questions.md` | cosmético | Corrigido no arquivo novo: dona `modelo-especifico/`. |
| RV-13 | **Front-end coberto por grupo**: cerca de 45 componentes, 10 páginas e 54 CSS não estão enumerados um a um. | `traceability/code-spec-matrix.md` | moderado | 🟡/n/a. Enumerar exige nova leitura de estrutura (sem ler regras). |
| RV-14 | **Escopo "Glossário" só citado**: `glossario.json`, `terms.js`, `glossary.js` não têm descrição própria. | `app-e-navegacao/` | cosmético | 🟡 na matriz. |
| RV-15 | **Scripts que escrevem no banco não analisados** (`seed`, `stress`, `stress:api`). | AR-06 | moderado | n/a; L-46 aberta. |

Nenhum problema **crítico** foi encontrado: não há requisito que contradiga a evidência aprovada, nem lacuna perdida (as 46 têm feature dona), nem ID de achado citado que não exista nos artefatos de análise (conferência automática por texto).

## 2. Verificações executadas

| Verificação | Resultado |
|---|---|
| 12 units com `requirements.md`, `design.md`, `tasks.md` e `questions.md` | ✅ todas |
| L-01 a L-46 com feature dona | ✅ 46/46 (L-15 duplicada, corrigida: RV-12) |
| IDs de achados citados nas units × artefatos de análise | ✅ nenhum ausente |
| Pastas de feature citadas existem | ✅ (as únicas "ausentes" são pastas do código: `especifico/`, `saude/`, `tecnica/`) |
| OpenAPI × inventário (38 rotas) | ✅ 38 operações |
| Prioridades nas features × aprovações registradas | ✅ conferidas manualmente com P2b, P4, P5, P6a-c, Data Master, Detetive, Arquiteto |
| Requisitos duplicados entre features | ✅ só por referência (fonte única citada); nenhuma cópia divergente encontrada |
| Afirmações 🟡 conferidas no código | ⛔ não feito: as regras desta análise proíbem reler o código; nenhuma reclassificação |

## 3. Lacunas que continuam sem resposta

As 46 lacunas (L-01 a L-46) e os pontos 🔴 sem lacuna própria: ver `questions.md` (índice por bloco) e o `questions.md` de cada feature.
