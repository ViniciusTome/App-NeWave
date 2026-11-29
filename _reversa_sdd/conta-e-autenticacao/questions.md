# Conta e autenticação, Questões abertas

> Redator (Reversa) · 2026-11-27
> Lacunas **abertas**, sem resposta sugerida. Só o usuário decide.

## Lacunas desta feature

| ID | Pergunta | Achados | Origem |
|---|---|---|---|
| L-33 | O cadastro deve confirmar o email? A ligação automática com o Google pelo email deve continuar? | C-01 (prioritário) | P6b |
| L-34 | Qual será o provedor de email em produção? Até lá, "Esqueci a senha" deve ficar visível? | C-02 (prioritário) | P6b |
| L-35 | Como o app vai ser publicado (proxy, domínio, HTTPS)? Isso decide se os limites por IP funcionam. | C-03 (prioritário), C-04, C-13 | P6b |
| L-36 | O que deve ser apagado ao excluir a conta (mensagens de suporte, telefone antigo)? | C-07 (prioritário) | P6b |
| L-40 | O que o app deve fazer quando a sessão vence no meio do uso? | U-07, C-05 (prioritário) | P6c |

## Decisões do usuário

> Acrescentado em 2026-11-28. As perguntas acima ficam preservadas como registro histórico.

| ID | Status | Decisão |
|---|---|---|
| L-33 | ✅ Aprovada | Confirmação de email construída e desligada por enquanto (chave na configuração); cadastro/login pelo Google ligados; Google não liga sozinho a conta por senha não confirmada; "Conectar Google" só por dentro da conta; conta do Google conta como confirmada; dona do email escolhe assumir a conta ou começar do zero. Ver [`decisions.md` DEC-L33](../decisions.md). |
| L-34 | ✅ Aprovada | Provedor Resend, contratado com o domínio (L-35); tudo desativado até o app ficar pronto (envio, confirmação, deep link); "Esqueci a senha" segue no terminal; chave na configuração; links abrem o app ou página web simples. Ver [`decisions.md` DEC-L34](../decisions.md). |
| L-35 | ✅ Aprovada | Hospedagem escolhida depois (com domínio, Resend e lojas), exige HTTPS e domínio próprio; servidor lê o IP real atrás do proxy; limites de tentativas no banco de dados. Pendência: cookie × token no app de celular. Ver [`decisions.md` DEC-L35](../decisions.md). |
| L-36 | ✅ Aprovada | Mensagens de suporte apagadas junto com a conta; telefone antigo apagado de todos (coluna sai do banco); demais dados seguem em cascata. Cópia por email ao suporte: exclusão manual. Ver [`decisions.md` DEC-L36](../decisions.md). |
| L-40 | ✅ Aprovada | Sessão renovada com o uso, vence após 30 dias sem usar; expirada no meio do uso → login com aviso e volta à mesma tela sem perder o preenchido; "Lembrar-me" sai (mesma regra para senha e Google). Ver [`decisions.md` DEC-L40](../decisions.md). |

## Pontos marcados 🔴 nos achados, sem lacuna própria

Nenhum. C-09 tem risco 🟡 (não testado).

## Lacunas de outras features que afetam esta

| ID | Feature dona |
|---|---|
| L-37 (idade e nascimento; C-10) | `perfil-e-capacidade-do-nadador/` |
| L-30 (sem resposta como falta; C-08) | `execucao-feedback-e-testes/` |
| L-45 (outros papéis) | `app-e-navegacao/` |
