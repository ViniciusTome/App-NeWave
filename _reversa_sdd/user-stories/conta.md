# User stories · Conta

> Redator (Reversa) · 2026-11-27 · **comportamento atual**. Persona: o próprio nadador.
> O "para…" é 🟡 (intenção inferida); comportamento 🟢; critérios remetem às features. Achados de segurança não foram testados.

## US-18 · Criar conta e entrar
**Como** nadador, **quero** criar conta com email e senha ou entrar com o Google, **para** guardar meus treinos. 🟡
- Critérios: `conta-e-autenticacao/` RF-01 a RF-03 · sem confirmação de email e ligação pelo email (C-01, cenário 🟡 · 🔴 L-33); sessão fixa de 1 ou 30 dias (C-05 · 🔴 L-40).

## US-19 · Recuperar a senha
**Como** nadador, **quero** pedir um link para nova senha, **para** voltar a entrar. 🟡
- Critérios: `conta-e-autenticacao/` RF-04 · em produção nenhum email sai (C-02 · 🔴 L-34).

## US-20 · Gerenciar meus dados
**Como** nadador, **quero** ver meus números, mudar nome, nascimento e senha, e falar com o suporte, **para** manter a conta em dia. 🟡
- Critérios: `conta-e-autenticacao/` RF-05 a RF-07 · sequência com 3ª definição de falta (C-08 · 🔴 L-30); nascimento sem uso (C-10 · 🔴 L-37).

## US-21 · Excluir a conta
**Como** nadador, **quero** excluir minha conta, **para** apagar meus dados. 🟡
- Critérios: `conta-e-autenticacao/` RF-08 · mensagens de suporte ficam (C-07 · 🔴 L-36).

## US-22 · Usar o app instalado
**Como** nadador, **quero** instalar o app e abrir as telas mesmo sem internet, **para** consultar na piscina. 🟡
- Critérios: `app-e-navegacao/` RF-05 · a API não funciona offline (ADR-013).
