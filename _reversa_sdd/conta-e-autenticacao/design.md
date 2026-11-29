# Conta e autenticação, Design Técnico

> Redator (Reversa) · 2026-11-27 · comportamento atual · fonte: `code-analysis.md` P6b; `data-dictionary.md` §15; `flowcharts/conta-e-autenticacao.md`; `permissions.md`

## Interface

**Rotas:** 14 da conta, com autenticação e corpo em P6b §2; permissões em `permissions.md` §3. Contrato central em `openapi/newave-api.yaml`. 🟢
Erros: `HttpError` → JSON `{ error, code }`; outro erro → 500; bloqueio → 429 com `Retry-After`; sem sessão → 401. 🟢
Objetos e tabelas (`users`, `sessions`, `password_resets`, `support_messages`) e variáveis de ambiente: `data-dictionary.md` §15. 🟢

## Fluxo Principal

1. **Login:** limites → `verifyPassword` (ou `spendVerificationTime`) → sessão (token no cookie, hash no banco) → validade 1 ou 30 dias. 🟢
2. **Rota protegida:** `requireUser` acha o hash com `expires_at > agora` (401 se não). 🟢
3. **Google:** `GET /api/auth/config` → `verifyGoogle` → busca por `google_sub`, senão por email (liga), senão cria (P6b §4). 🟢
4. **Redefinição:** link de 1 h, uso único, transação que troca a senha e derruba todas as sessões (P6b §5). 🟢

## Fluxos Alternativos

- Sem `GOOGLE_CLIENT_ID`: botão some, rota 404; Google fora do ar: 502. 🟢
- Conta só do Google: exclusão com "EXCLUIR"; troca de senha sem a atual. 🟢
- Sessão vencida no meio do uso: erro na tela até recarregar (U-07). 🟢

## Dependências

| De → Para | Tipo | Evidência |
|---|---|---|
| Google Identity | [HTTP] externo | `c4-context.md` |
| Mailer (sem provedor) | [FUN] | C-02; ADR-011 |
| `users` → todas as tabelas do atleta (CASCADE) | [DADO] | `database/relationships.md` |
| Sequência sem falhar ↔ estados do treino | [FUN] | C-08; `execucao-feedback-e-testes/` |

## Decisões de Design Identificadas

| Decisão | Evidência no código | Confiança |
|---------|---------------------|-----------|
| Sessão opaca, não revelar contas | ADR-003 | 🟢 |
| Email adiado | ADR-011 | 🟢 (motivo: ver ADR-011) |
| Google ligado por email | ADR-012 | 🟢 · 🔴 L-33 |
| Backend sem dependências | ADR-001 | 🟢 |

## Estado Interno

Limites de tentativas e cache das chaves do Google em memória (C-04, AR-05). Sessões e links no banco, limpos no boot e no login. 🟢

## Observabilidade

Aviso no boot em produção de que o email não é enviado; em desenvolvimento, o email vai ao terminal (C-13). 🟢

## Riscos e Lacunas

- 🔴 L-33, L-34, L-35, L-36, L-40 (`questions.md`); L-37 (`perfil-e-capacidade-do-nadador/`); L-30 (`execucao-feedback-e-testes/`).
- 🟡 C-01, C-03, C-09 (cenários não testados); U-07 (o que o atleta vê).
