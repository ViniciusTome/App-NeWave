# Conta e autenticação, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P6b e do Detetive. **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] Tabelas `users`, `sessions`, `password_resets`, `support_messages` (`database/`)
- [ ] Variáveis de ambiente (`data-dictionary.md` §15.5)

## Tarefas

- [ ] T-01, `http.js` (erros, JSON, cookies, `clientIp`) e `security.js` (scrypt, tokens, limites em memória) · ver C-03, C-04
  - Origem no legado: `server/http.js`, `server/security.js`
  - Critério de pronto: P6b §1, §6
  - Confiança: 🟢

- [ ] T-02, Cadastro sem sessão e sem confirmação de email · manter como está · ver C-01
  - Origem no legado: `server/app.js:142-175`
  - Critério de pronto: P6b §2
  - Confiança: 🟢

- [ ] T-03, Login, sessão de validade fixa, logout, `/me`, `requireUser` · ver C-05, C-06
  - Origem no legado: `server/app.js:29-30, 211-219`
  - Critério de pronto: P6b §3
  - Confiança: 🟢

- [ ] T-04, Google (`verifyGoogle`, ligação por email, "Lembrar-me" padrão verdadeiro) · ver C-01, U-06
  - Origem no legado: `server/google.js`; `server/app.js:246-258`
  - Critério de pronto: P6b §4
  - Confiança: 🟢

- [ ] T-05, Esqueci/redefinir com mailer de console · nenhum email em produção: manter · ver C-02, C-13
  - Origem no legado: `server/app.js`; `server/mailer.js`
  - Critério de pronto: P6b §5, §8
  - Confiança: 🟢

- [ ] T-06, Conta: dados pessoais, números, senha, suporte · ver C-08, C-10, C-11, C-12, C-14
  - Origem no legado: `server/account.js`
  - Critério de pronto: P6b §2, §7
  - Confiança: 🟢

- [ ] T-07, Exclusão em cascata · suporte fica: manter · ver C-07
  - Origem no legado: `server/account.js:137-148`; `server/db.js:194`
  - Critério de pronto: P6b §7
  - Confiança: 🟢

- [ ] T-08, Front: `AuthProvider`, Login ("Lembrar-me"), Cadastro, Esqueci, Nova senha, Logout · sessão vencida sem tratamento: manter · ver U-07
  - Origem no legado: `src/contexts/AuthProvider.jsx:53-61`; `src/Pages/Login`, `RegisterPage`
  - Critério de pronto: P6c §2 (linha Conta)
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Mensagem igual para email inexistente e senha errada (ADR-003)
- [ ] TT-02, Limites: 429 com `Retry-After`; bloqueio vale para a senha certa
- [ ] TT-03, Ligação Google por email (comportamento atual, C-01; hoje sem teste do cenário)
- [ ] TT-04, Exclusão mantém suporte (comportamento atual, C-07)

## Ordem Sugerida

1. T-01 → T-02, T-03 (base de todas as rotas protegidas).
2. T-04, T-05.
3. T-06, T-07, T-08.

## Lacunas Pendentes (🔴)

L-33, L-34, L-35, L-36, L-40 (ver `questions.md`) · L-37 (`perfil-e-capacidade-do-nadador/`).
