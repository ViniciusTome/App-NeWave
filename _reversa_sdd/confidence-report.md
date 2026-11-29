# Relatório de Confiança — App-NeWave-Reserva

> Gerado pelo Revisor em 2026-11-27 · nível **completo** · revisão cruzada externa: não (Codex indisponível na sessão)
> **Como ler:** contagem automática dos símbolos 🟢/🟡/🔴 nos arquivos de cada spec (inclui a linha de legenda de cada arquivo). Aqui o 🔴 marca, na maioria dos casos, **uma regra que depende da sua validação**, e não falta de evidência no código. Por isso o percentual subestima o quanto do comportamento atual está confirmado. O cálculo é `(🟢 + 🟡 × 0,5) / total`.

---

## Resumo Geral

| Nível | Quantidade | Percentual |
|-------|-----------|------------|
| 🟢 CONFIRMADO | 847 | 70,6% |
| 🟡 INFERIDO   | 154 | 12,8% |
| 🔴 LACUNA     | 199 | 16,6% |
| **Total**     | 1 200 | 100% |

**Confiança geral:** 77,0%

---

## Por Spec

| Spec | 🟢 | 🟡 | 🔴 | Confiança | Estado |
|------|----|----|-----|-----------|--------|
| `gerador-de-treinos/` | 78 | 8 | 13 | 82,8% | aprovada |
| `biblioteca-de-series/` | 71 | 7 | 9 | 85,6% | aprovada |
| `periodizacao-atr/` | 75 | 9 | 16 | 79,5% | aprovada |
| `perfil-e-capacidade-do-nadador/` | 91 | 19 | 25 | 74,4% | aguardando avaliação |
| `regras-de-montagem/` | 66 | 7 | 19 | 75,5% | aguardando avaliação |
| `modelo-especifico/` | 61 | 8 | 13 | 79,3% | aguardando avaliação |
| `treino-de-saude/` | 47 | 5 | 7 | 83,9% | aguardando avaliação |
| `tecnica-e-educativos/` | 39 | 4 | 10 | 77,4% | aguardando avaliação |
| `execucao-feedback-e-testes/` | 69 | 12 | 17 | 76,5% | aguardando avaliação |
| `conta-e-autenticacao/` | 72 | 10 | 16 | 78,6% | aguardando avaliação |
| `competicoes-e-preparacoes/` | 56 | 12 | 12 | 77,5% | aguardando avaliação |
| `app-e-navegacao/` | 54 | 8 | 7 | 84,1% | aguardando avaliação |
| `openapi/newave-api.yaml` | 39 | 9 | 13 | 71,3% | global |
| `traceability/code-spec-matrix.md` | 25 | 8 | 0 | 87,9% | global |
| `user-stories/` (4 arquivos) | 4 | 28 | 22 | 33,3% | global: o "para…" de cada história é 🟡 por definição |

---

## Lacunas Pendentes 🔴

As 46 lacunas abertas estão em `questions.md` (índice por bloco temático) e no `questions.md` de cada feature dona. Os problemas entre documentos estão em `gaps.md` (RV-01 a RV-15).

Mais concentradas em:
- **`perfil-e-capacidade-do-nadador/`**: L-04, L-21 a L-24, L-37 (classificação do nadador).
- **`regras-de-montagem/`**: L-25 a L-28 (ritmo, descanso, divisão do tempo).
- **`execucao-feedback-e-testes/`**: L-29 a L-32, L-42, L-44.

---

## Recomendações

- [ ] Avaliar e aprovar as features 4 a 12 (geradas em fluxo contínuo) — RV-08.
- [ ] Decidir as lacunas do Bloco 3 (L-19, L-38: reinício do ATR); elas atravessam quatro features (RV-06).
- [ ] Decidir as prioridades de negócio (MoSCoW provisório e G-xx sem prioridade) — RV-07.
- [ ] Autorizar, se quiser, uma conferência **só de leitura** no código para os códigos de status 🟡 do OpenAPI (RV-04) e para os 🟡 das specs. Sem ela, nenhuma reclassificação é possível.
- [ ] A comparação com a metodologia (Bloco 1) segue para a etapa posterior que você definiu.

---

## Histórico de Reclassificações

| De | Para | Afirmação | Evidência |
|----|------|-----------|-----------|
| — | — | Nenhuma reclassificação: as regras desta análise proíbem reler o código, e nenhuma lacuna foi respondida | — |

## Checkpoint do Revisor

- Specs revisadas: 12 units + 3 globais.
- Revisão cruzada externa: não.
- Reclassificações: 0.
- Perguntas: 46 lacunas indexadas; 0 respondidas (`answer_mode: chat`, aguardando você).
- Confiança geral: 77,0% (com a ressalva de leitura acima).
