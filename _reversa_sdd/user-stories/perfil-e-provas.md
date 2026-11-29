# User stories · Perfil e provas

> Redator (Reversa) · 2026-11-27 · **comportamento atual**. Persona: o próprio nadador.
> O "para…" é 🟡 (intenção inferida); comportamento 🟢; critérios remetem às features.

## US-13 · Editar as respostas
**Como** nadador, **quero** mudar minhas respostas da anamnese, **para** que os treinos reflitam minha rotina atual. 🟡
- Critérios: `perfil-e-capacidade-do-nadador/` RF-01, RF-11 · regenera só se mudar 1 dos 9 campos com treinos agendados (U-11); o ATR se mantém (U-04) · 🔴 L-23; readaptação sem prazo (A-01 · 🔴 L-21).

## US-14 · Ver meu nível e minha tabela de tempos
**Como** nadador, **quero** ver o nível calculado e os tempos de referência, **para** entender a intensidade dos treinos. 🟡
- Critérios: `perfil-e-capacidade-do-nadador/` RF-10 · tempo antigo de teste vence o informado novo (A-06).

## US-15 · Cadastrar competições
**Como** nadador, **quero** cadastrar competições com provas, metas e importância, **para** que o plano considere todas. 🟡
- Critérios: `competicoes-e-preparacoes/` RF-01 · B reduz o volume da semana; listas do front e do servidor diferem (A-08).

## US-16 · Tornar uma prova alvo
**Como** nadador, **quero** trocar a prova alvo pelo calendário, **para** mudar o foco da preparação. 🟡
- Critérios: `competicoes-e-preparacoes/` RF-02, RF-06 · antiga A vira B sem perguntar (A-11); volta ao modelo Geral (U-03 · 🔴 L-39); ATR recomeça (U-01 · 🔴 L-38).

## US-17 · Trocar o modelo de treino
**Como** nadador, **quero** alternar entre Geral e Específico, **para** escolher como treino para a prova. 🟡
- Critérios: `competicoes-e-preparacoes/` RF-04 · exige preparação ativa (409); o ATR se mantém (U-04).
