# Perfil e capacidade do nadador, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.
> As regras atuais de classificação e avaliação do atleta **não** estão validadas pela aprovação do P4.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-04 | Os limiares de `computeLevel` e o `DEFAULT_400` por nível: qual é a origem e se valem? | A-04 (prioritário); ADR-005 | P1 |
| L-21 | Por quanto tempo vale a readaptação de quem ficou parado, e a partir de quando se conta? | A-01, A-02 (prioritários) | P4 |
| L-22 | "Nada sem parar" deve ser lido pelo início ou pelo fim da faixa? | A-03 (prioritário); M-08 | P4 |
| L-23 | Mudar a anamnese deve refazer os treinos já montados? | A-05 (prioritário); U-11 | P4 |
| L-24 | O nível deveria considerar frequência, duração, lesões ou outras respostas? | A-09, G-21 | P4 |
| L-37 | A idade deve influenciar o treino? Se não, por que guardar o nascimento? | C-10 (prioritário) | P6b |

## Decisões do usuário

> Acrescentado em 2026-11-28. As perguntas acima ficam preservadas como registro histórico. Demais lacunas desta feature: ver `decisions.md` e o índice em `../questions.md`.

| ID | Status | Decisão |
|---|---|---|
| L-04 | ✅ Aprovada | Oito subníveis (Iniciante 1–2, Intermediário 1–3, Avançado 1–2, Elite); tempo 0–8 pelo melhor teste (50/100/200/400, crawl e estilos com fator); requisitos por distância sem parar, teste para Avançado, exceção do velocista; parada desce um subnível; piscina de 50 m com 2,5%. Ver [`decisions.md` DEC-L04](../decisions.md). |
| L-21 | ✅ Aprovada | Parada: < 1 mês nada; 1–6 meses readaptação; 6 meses–1 ano −1 subnível; > 1 ano −2 (piso Iniciante 1); conta da volta, com data; fim conferido a cada feedback (DEC-C67), subnível volta por indicadores/teste; progressão de estilos da L15.10 para quem volta de 1 mês+ (substitui os 30/60 dias da borboleta); +10 s em toda Acumulação enquanto durar. Ver [`decisions.md` DEC-L21](../decisions.md). |
| L-37 | ✅ Aprovada | Idade não influencia o treino; data de nascimento sai (datas apagadas); só maiores de 18 (declaração no cadastro); PAR-Q anual só para competição, com lembrete de avaliação médica; "sim" → recomendação médica; avançado começando agora com "sim" → sem velocidade no início da 1ª periodização, liberada pelos indicadores de evolução; guarda só se houve "sim" e a data. Ver [`decisions.md` DEC-L37](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

| Achado | O que precisa de validação |
|---|---|
| A-11 | A intenção de promover a antiga prova alvo a B sem perguntar (detalhe em `competicoes-e-preparacoes/`) |
| Recém-intermediário (razão < 0,525; liga M-07) | Valor marcado PROVISÓRIO no próprio código (`athlete.js:79`). Não há lacuna própria nos artefatos aprovados; fica registrado aqui, sem nova lacuna criada |

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-05 (elegibilidade do Específico) | `modelo-especifico/` |
| L-25 (qual modelo de ritmo vale) | `regras-de-montagem/` |
| L-32 (testes de outras distâncias nos ritmos) | `execucao-feedback-e-testes/` |
| L-19, L-38 (nova preparação recomeça o ATR) | `periodizacao-atr/`, `competicoes-e-preparacoes/` |
