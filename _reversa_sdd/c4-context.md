# C4 nível 1: Contexto

> Arquiteto (Reversa) · 2026-11-27 · fontes: P6b, P6c, `permissions.md`, ADR-011, ADR-012, ADR-013
> Contexto do projeto (informado pelo usuário): o público-alvo são os próprios nadadores, do iniciante ao avançado, e não treinadores.

```mermaid
flowchart TB
    A["👤 Atleta (nadador)<br/>iniciante, intermediário ou avançado<br/>único papel autenticado"]
    V["👤 Visitante<br/>cadastro, login, esqueci a senha"]
    N["🟦 NeWave<br/>gera e acompanha treinos de natação<br/>(SPA + API + SQLite)"]
    G["⬜ Google Identity<br/>login com o Google"]
    E["⬜ Provedor de email<br/>NÃO EXISTE hoje"]
    O["⬜ Operador do servidor<br/>(lê suporte no banco, edita JSON)"]

    A -- "HTTPS (navegador ou PWA)" --> N
    V -- "HTTPS" --> N
    N -- "script GSI no navegador · chaves JWKS no servidor" --> G
    N -. "interface mailer: só console" .-> E
    O -. "acesso direto ao banco e aos arquivos" .-> N
```

| Elemento | Relação com o NeWave | Tipo | Confiança |
|---|---|---|---|
| Atleta | usa todas as telas `/page/*` pela API | [HTTP] | 🟢 |
| Visitante | telas `/auth/*` e rotas abertas | [HTTP] | 🟢 |
| Google Identity | o navegador carrega `accounts.google.com/gsi/client` (`GoogleButton:7`); o servidor busca `googleapis.com/oauth2/v3/certs` (`google.js:7`) | [HTTP] | 🟢 · só com `GOOGLE_CLIENT_ID` |
| Provedor de email | existe só a interface `send({ to, subject, text })`; nenhum provedor | — | 🟢 (C-02, ADR-011) |
| Operador do servidor | não é um papel do app; é quem tem acesso à máquina (suporte, JSON, banco) | [FUN] | 🟢 (DT-03, `permissions.md` §5) · 🔴 L-45 |

Não há outras integrações no código: nenhum pagamento (U-13), nenhuma análise de uso, nenhum envio de notificação. 🟢
