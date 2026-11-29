# ADR-003: Sessão por cookie opaco com hash; não revelar quem tem conta

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:**
1. A sessão é um token aleatório num cookie `HttpOnly` e `SameSite=Lax`; o banco guarda só o SHA-256 (não há JWT de sessão).
2. O link de "esqueci a senha" segue o mesmo padrão (hash no banco, 1 h, uso único).
3. Login, "esqueci a senha" e o tempo de resposta não revelam se um email tem conta.

**Motivo declarado 🟢 (citações):**
- `db.js:24-25`: "Guardamos só o hash do token da sessão: se o banco vazar, ninguém consegue usar esses valores para entrar na conta."
- README: cookie "que o JavaScript do navegador não consegue ler".
- `security.js:23-24`: "Quando o email não existe, ainda gastamos o mesmo tempo de uma verificação real. Assim ninguém descobre quais emails têm conta medindo a resposta."
- `app.js:289-290`: o limite de "esqueci a senha" "vale para qualquer email […]. Assim ele não revela nada, e ninguém consegue usar o app para lotar a caixa de alguém."
- `app.js:308, 314`: "Sem await de propósito: a resposta demora igual com ou sem conta"; "Mesma resposta nos dois casos, para não revelar quem tem conta."

**Consequências registradas:** validade fixa sem renovação (C-05, U-07); "Lembrar-me" diferente no Google (C-06, U-06); proteção contra pedido forjado só pelo `SameSite` (C-09).

**Confiança:** decisão 🟢 · motivo 🟢 (declarado)
