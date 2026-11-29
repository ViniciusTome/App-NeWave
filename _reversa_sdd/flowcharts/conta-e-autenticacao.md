# Fluxograma: Conta e autenticação (P6b)

> Arqueólogo · 2026-11-27 · 🟢 CONFIRMED pelo código, salvo onde indicado
> Texto de apoio: `code-analysis.md`, seção **P6b**

## 1. Cadastro e login por senha

```mermaid
flowchart TD
    R[POST register] --> RL{limite de cadastro<br/>10/h por IP}
    RL -- estourou --> R429[429]
    RL -- ok --> RV{nome, email, senha válidos?}
    RV -- não --> R400[400]
    RV -- sim --> RE{email já existe?}
    RE -- sim --> R409[409]
    RE -- não --> RC[cria usuário com hash scrypt<br/>sem confirmar o email · C-01]
    RC --> R201[201: usuário, sem sessão]

    L[POST login] --> LV{email e senha informados?}
    LV -- não --> L400[400]
    LV -- sim --> LL{limite IP+email 10/15min<br/>ou IP 100/15min · C-03}
    LL -- estourou --> L429[429, mesmo com a senha certa]
    LL -- ok --> LU{conta existe?}
    LU -- sim --> LP[confere a senha]
    LU -- não --> LD[gasta o mesmo tempo]
    LP --> LOK{senha certa?}
    LD --> LF
    LOK -- não --> LF[conta falha · 401 mensagem única]
    LOK -- sim --> S[abre sessão]
```

## 2. Abrir sessão e conferir em cada pedido

```mermaid
flowchart TD
    S[abrirSessao] --> X[apaga sessões vencidas]
    X --> T[token de 32 bytes<br/>grava só o SHA-256]
    T --> M{Lembrar-me?}
    M -- sim --> L30[30 dias · cookie com Max-Age]
    M -- não --> L1[1 dia · cookie some ao fechar o navegador]
    L30 --> C[Set-Cookie newave_session<br/>HttpOnly · SameSite=Lax · Secure só em produção]
    L1 --> C

    P[pedido numa rota protegida] --> RU[requireUser]
    RU --> Q{hash do cookie existe<br/>e expires_at > agora?}
    Q -- não --> E401[401]
    Q -- sim --> OK[segue · sem renovar a validade · C-05]
```

## 3. Entrar com o Google

```mermaid
flowchart TD
    G[POST auth/google] --> CI{GOOGLE_CLIENT_ID configurado?}
    CI -- não --> G404[404]
    CI -- sim --> GL{limite 30/15min por IP}
    GL -- estourou --> G429[429]
    GL -- ok --> V[confere o JWT: RS256, assinatura,<br/>iss, aud, exp, iat, email_verified]
    V -- erro de rede --> G502[502]
    V -- inválido --> G401[401 · conta falha]
    V -- válido --> SUB{conta com este google_sub?}
    SUB -- sim --> S[abre sessão<br/>Lembrar-me verdadeiro por padrão · C-06]
    SUB -- não --> EM{conta com este email?}
    EM -- sim --> LK[liga a conta ao Google · C-01]
    EM -- não --> NV[cria conta sem senha<br/>password_set = 0]
    LK --> S
    NV --> S
```

## 4. Esqueci a senha e redefinição

```mermaid
flowchart TD
    F[POST forgot-password] --> FL{limite IP+email 3/h<br/>ou IP 10/h}
    FL -- estourou --> F429[429]
    FL -- ok --> FU{conta existe?}
    FU -- sim --> FT[apaga links anteriores<br/>cria link de 1 h, grava o hash]
    FT --> FM[mailer.send sem esperar]
    FM --> PR{produção?}
    PR -- sim --> NADA[nada é enviado · C-02]
    PR -- não --> TERM[email impresso no terminal · C-13]
    FU -- não --> FR
    FT --> FR[200: mesma mensagem nos dois casos]

    RS[POST reset-password] --> RL{limite de links inválidos<br/>10/15min por IP}
    RL -- estourou --> R429[429]
    RL -- ok --> RT{link válido e não vencido?}
    RT -- não --> R400[400 invalid_reset_link · conta falha]
    RT -- sim --> RP{senha de 8 a 128?}
    RP -- não --> RW[400 · o link continua valendo]
    RP -- sim --> TX[transação: gasta o link, troca a senha,<br/>apaga links e todas as sessões]
    TX --> R200[200]
```

## 5. Perfil: troca de senha e exclusão

```mermaid
flowchart TD
    CP[POST account/password] --> HP{a conta tem senha?}
    HP -- sim --> CK[confere a atual · limite 10/15min]
    HP -- não, só Google --> NP
    CK -- errada --> E400[400]
    CK -- certa --> NP{nova senha de 8 a 128?}
    NP -- não --> E400b[400]
    NP -- sim --> UP[grava · password_set = 1<br/>derruba as outras sessões]

    D[DELETE account] --> DH{a conta tem senha?}
    DH -- sim --> DP[confere a senha · limite 10/15min]
    DH -- não --> DX{escreveu EXCLUIR?}
    DP -- certa --> DEL
    DX -- sim --> DEL[DELETE users: cascata em sessões, links,<br/>testes, treinos, perfil, provas e preparações]
    DEL --> SUP[mensagens de suporte ficam, com user_id nulo · C-07]
    SUP --> D204[204 e cookie zerado]
```
