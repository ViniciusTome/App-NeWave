# ADR-012: Login com o Google verificado à mão; ligação por email

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** o botão do Google entrega um ID token; o servidor confere assinatura, emissor, público, validade e `email_verified`. Conta nova é criada sem senha; se já existe conta com o mesmo email, ela é **ligada** ao Google. Sem `GOOGLE_CLIENT_ID`, o botão não aparece.

**Texto do código e do README sobre o "o quê" 🟢:** `google.js:1-4`; `app.js:226-228`, "se já existe uma conta com o mesmo email (verificado pelo Google), ela é ligada à conta Google"; README, seção "Entrar com o Google".

**Motivo declarado:** 🟡 parcial. O "(verificado pelo Google)" mostra que o código confia na verificação do email feita pelo Google. 🔴 Não há texto sobre o caso de a conta existente ter sido criada sem confirmar o email.

**Consequências registradas:** C-01, C-06, C-11, C-14, U-06 · L-33.

**Confiança:** decisão 🟢 · motivo 🟡/🔴
