# ADR-011: Email adiado (só o mailer de console)

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código, **declarado como pendência**

**Decisão observada 🟢:** um "mailer" é qualquer objeto com `send({ to, subject, text })`. Só existe o de console: em desenvolvimento imprime o email; em produção não envia nem imprime.

**Motivo declarado 🟢 (citações):**
- `mailer.js:3-6`: "Por enquanto só existe o mailer de console, que NÃO envia nada […]. Para enviar de verdade, crie outro mailer com o mesmo formato (SMTP, Resend, SendGrid...)".
- `mailer.js:11`: "Em produção não imprimimos o conteúdo: o link seria uma senha nos logs."
- README, "Antes de publicar na internet": "Configurar um provedor de email de verdade" e "Ainda não existe confirmação de email no cadastro".

**Consequências registradas:** C-02 (nada é enviado em produção), C-01 (sem confirmação de email), C-13 · L-33, L-34.

**Confiança:** decisão 🟢 · motivo 🟢 (declarado como provisório)
