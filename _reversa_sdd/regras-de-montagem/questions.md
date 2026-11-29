# Regras de montagem, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide. A comparação com a metodologia fica para depois da análise (aprovação do P5).

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-25 | Qual modelo de ritmo vale (tabela de tempos ou % de esforço), e como ele se relaciona com a tabela de percentuais e as zonas do treinador? | M-01, M-03 (prioritários), M-05, M-06 (prioritário) | P5 |
| L-26 | Nas distâncias curtas, o AC deve partir de qual "melhor tempo" e com quantos segundos? | M-04 (prioritário) | P5 |
| L-27 | O descanso do iniciante deve ser por intensidade ou por distância? O tempo estimado deve usar o mesmo descanso do card? | M-07 (prioritário) | P5 |
| L-28 | Na aula com duas principais, as outras partes devem manter a fatia da aula de 75'? | M-15 (prioritário), DT-02 | P5 |

## Decisões do usuário

> Acrescentado em 2026-11-28. As perguntas acima ficam preservadas como registro histórico.

| ID | Status | Decisão |
|---|---|---|
| L-25 | ✅ Aprovada | Solto 60% e velocidade 97,5% só para estimar tempo; sem teste, faixas por nível sobre o 400 m padrão (9:00/7:00/5:30); com teste de 400 m, A1 = 400 ÷ 4, A2 −2", A3 −4"; com testes de 50/100/200 m (até 3:00), tabela de percentuais em escada de degraus 0–3 (iniciante começa no 1; intermediário e avançado no 2; teto 75/80/85), mudando um degrau por vez pelo conjunto de indicadores e voltando ao degrau inicial a cada teste novo. Em aberto: tempo acima de 3:00. Ver [`decisions.md` DEC-L25](../decisions.md). |
| L-26 | ✅ Aprovada | Base no teste da distância (sem ele, estimado do 400 m); escada 50 m = 5 · 100 m = 10/5 (15 só na progressão por material) · 200 m = 20/15/10/5 · 400 m = 30/20/10 só avançados; nunca repetir degrau; AC conta como A3 quando ≤ tempo do A3 do atleta; com equipamento até 25% não conta; na recuperação, avançado e intermediário experiente até 25% de A3. Ver [`decisions.md` DEC-L26](../decisions.md). |
| L-27 | ✅ Aprovada (2026-11-29) | Base pela tabela de distância do iniciante (50 m 32 · 100 m 35 · 200 m 50 · 400 m 60 · 800 m 120 s); iniciante soma A2 +5 / A3 +10 s; Intermediário 1 só a base; +10 s da L20.8/L21 por cima; tempo estimado e card com o mesmo descanso (vale a conta do app). Ver [`decisions.md` DEC-L27](../decisions.md). Texto anterior: +10 s da Acumulação (DEC-C98). |
| L-28 | ✅ Aprovada | Duas principais só no intermediário/avançado acima de 75 min (90 e 120); principal 2 com a mesma prioridade (reformula DEC-C22); outras partes pela % da aula real; principais dividem os 60% (maior 50–70%, padrão 2/3; menor ≥ 400 m), com sorteio de qual principal fica maior. Ver [`decisions.md` DEC-L28](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

Nenhum além dos cobertos acima. M-02 é 🟡 (efeito não executado).

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-01 (pesos das partes), L-03 (recuperação do A3) | `gerador-de-treinos/` |
| L-22 (leitura da faixa sem parar; M-08) | `perfil-e-capacidade-do-nadador/` |
| L-32 (testes de outras distâncias; M-06) | `execucao-feedback-e-testes/` |
