# User stories · Gerar treinos

> Redator (Reversa) · 2026-11-27 · **comportamento atual**. Persona: o próprio nadador, do iniciante ao avançado (contexto dado pelo usuário).
> O "para…" de cada história é 🟡 (intenção inferida); o comportamento é 🟢 e os critérios remetem às features. Nenhuma história valida a regra metodológica.

## US-01 · Responder a anamnese
**Como** nadador, **quero** informar experiência, quanto nado sem parar, estilos, dias, tempo de aula, piscina, material, lesões e tempo de 400 m, **para** receber treinos do meu nível. 🟡
- Critérios: `perfil-e-capacidade-do-nadador/` RF-01, RF-02, RF-05 · lesões e idade não entram (G-21, C-10 · 🔴 L-24, L-37).

## US-02 · Escolher a prova alvo ou o objetivo
**Como** nadador, **quero** continuar com a prova atual, escolher do calendário, cadastrar uma nova ou dizer que não vou competir, **para** que os treinos sigam meu objetivo. 🟡
- Critérios: `competicoes-e-preparacoes/` RF-05 · "Continuar com a prova atual" cria preparação nova e recomeça o ATR (U-01, P-09 · 🔴 L-19, L-38); a tela não avisa (U-02).

## US-03 · Revisar e confirmar
**Como** nadador, **quero** ver o resumo (prova, nível, respostas, modelo, outras provas, teste de 400 m) e confirmar, **para** gerar todos os treinos da preparação. 🟡
- Critérios: `competicoes-e-preparacoes/` RF-05; `gerador-de-treinos/`; `periodizacao-atr/` RF-01 a RF-04 · apaga os agendados não feitos (F-08 · 🔴 L-42); duas chamadas separadas (U-05).

## US-04 · Escolher o modelo Específico
**Como** nadador que compete, **quero** treinar com a série da minha prova na Transição e na Realização, **para** me preparar para ela. 🟡
- Critérios: `modelo-especifico/` RF-01 a RF-06 · elegibilidade pelo fim da faixa (A-03 · 🔴 L-22); limites 15×/10× (E-09 · 🔴 L-05).

## US-05 · Treinar para saúde ou misto
**Como** nadador sem prova, **quero** dias de saúde (todos ou alternados com condicionamento), **para** treinar pela saúde. 🟡
- Critérios: `treino-de-saude/` RF-01 a RF-06 · A3 em dia "sem fases" (S-02 · 🔴 L-12).

## US-06 · Ver a periodização
**Como** nadador, **quero** ver as fases da minha preparação e onde estou, **para** entender o plano. 🟡
- Critérios: `periodizacao-atr/` RF-09 · mistura preparações e corta acima de 500 (P-07, D-11).
