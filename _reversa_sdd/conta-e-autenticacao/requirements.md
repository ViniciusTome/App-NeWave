# Conta e autenticação

> Redator (Reversa) · 2026-11-27 · feature 10 de 12
> **Comportamento atual**, não o comportamento desejado. Fonte: `code-analysis.md` P6b §1-9 (aprovado) e P6c U-06, U-07; `data-dictionary.md` §15; `flowcharts/conta-e-autenticacao.md`; `permissions.md`; RN-27 a RN-29; ADR-003, ADR-011, ADR-012. Nenhum código foi relido.
> Escala: 🟢 confirmado pelo código · 🟡 inferido, não testado · 🔴 depende de validação humana
> **Prioridade dos achados (dada pelo usuário no P6b):** prioritários **C-01, C-02, C-03, C-05, C-07, C-08, C-09, C-10**; C-04, C-06, C-11 a C-14 mantidos. **C-01 e C-03:** código 🟢, cenário 🟡 não testado. De P6c: U-06, U-07 secundários. Os achados de segurança descrevem o que o código permite, sem testar nada.

## Visão Geral

Cadastro, login por senha e pelo Google, sessão por cookie, "esqueci a senha", dados pessoais, números do Perfil, troca de senha, suporte e exclusão da conta. Único papel autenticado: atleta (`permissions.md`). 🟢

## Responsabilidades

- Cadastrar, autenticar e encerrar sessões. 🟢
- Ligar ou criar a conta pelo Google. 🟢
- Redefinir a senha por link de 1 hora. 🟢
- Ler/alterar nome e nascimento; mostrar realizados e sequência. 🟢
- Receber mensagens de suporte. 🟢
- Excluir a conta em cascata. 🟢
- Limitar tentativas (em memória). 🟢

## Regras de Negócio

- Rotas e validações da conta: P6b §2. 🟢
- **Cadastro sem confirmação de email; o Google liga a conta existente pelo email.** 🟢 código · 🟡 cenário (**C-01**, RN-27) · 🔴 L-33
- **Em produção nenhum email é enviado** (só mailer de console). 🟢 (**C-02**, ADR-011) · 🔴 L-34
- **Limites por IP usam o endereço da conexão** (atrás de proxy, todos dividem o IP). 🟢 proxy · 🟡 efeito (**C-03**) · 🔴 L-35
- Limites em memória, zeram ao reiniciar (tabela em P6b §6). 🟢 (C-04)
- **Sessão com validade fixa**: 1 dia sem "Lembrar-me", 30 com; sem renovação; Google sempre 30 (o front não manda `remember`). 🟢 (**C-05**, C-06, U-06, RN-28) · 🔴 L-40
- Sessão vencida no meio do uso: as telas mostram "Não autenticado." até recarregar. 🟢 código · 🟡 o que o atleta vê (U-07) · 🔴 L-40
- **Exclusão apaga tudo menos as mensagens de suporte** (e o `phone` antigo até a exclusão). 🟢 (**C-07**, RN-29) · 🔴 L-36
- **"Sequência sem falhar" é uma terceira definição de falta** (sem resposta quebra a sequência). 🟢 (**C-08**) · 🔴 L-30 (`execucao-feedback-e-testes/`)
- **Rotas que mudam dados sem corpo JSON** dependem só do `SameSite=Lax`; a mais sensível é `generate`. 🟢 rotas · 🟡 risco (**C-09**)
- **Nascimento só guardado**, sem uso no nível ou no gerador. 🟢 (**C-10**) · 🔴 L-37 (dona: `perfil-e-capacidade-do-nadador/`)
- Email não pode ser trocado e não acompanha o Google. 🟢 (C-11)
- Senha só com regra de tamanho (8–128). 🟢 (C-12)
- Cookie `Secure` só em produção; em desenvolvimento o link de redefinição vai ao terminal. 🟢 (C-13)
- Conta só do Google cria senha pelo Perfil (sem a atual) ou por "Esqueci a senha". 🟢 (C-14)
- Mensagens iguais para email inexistente e senha errada, com tempo igualado. 🟢 (ADR-003)

## Requisitos Funcionais

> **MoSCoW provisório**, inferido do código. **Não** é prioridade de negócio aprovada pelo usuário.

| ID | Requisito (comportamento atual) | MoSCoW provisório | Critério de Aceite |
|----|-----------|-----------|-------------------|
| RF-01 | Cadastro | Must | `POST /api/auth/register` (P6b §2) 🟢 · ver C-01 |
| RF-02 | Login, logout, `/me` | Must | P6b §2-3 🟢 · ver C-05 |
| RF-03 | Login com o Google | Should | P6b §4 🟢 · ver C-01 |
| RF-04 | Esqueci/redefinir a senha | Should | P6b §5 🟢 · ver C-02 |
| RF-05 | Dados pessoais e números | Should | P6b §7 🟢 · ver C-08, C-10 |
| RF-06 | Trocar senha | Should | P6b §2, §5 🟢 |
| RF-07 | Suporte | Could | P6b §2 🟢 |
| RF-08 | Excluir a conta | Must | P6b §7 🟢 · ver C-07 |
| RF-09 | Limites de tentativas | Must | P6b §6 🟢 · ver C-03, C-04 |
| RF-10 | Tutorial visto | Could | `POST /api/account/tutorial` 🟢 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência no código | Confiança |
|------|--------------------|---------------------|-----------|
| Segurança | scrypt, token de sessão de 32 bytes com SHA-256 no banco, `HttpOnly`, `SameSite=Lax` | P6b §1, §3 | 🟢 |
| Segurança | Não revelar se a conta existe | ADR-003 | 🟢 |
| Dependências | Google verificado sem bibliotecas | ADR-001; P6b §4 | 🟢 |
| Disponibilidade | Limites e cache só no processo | AR-05 (🟡 várias instâncias) | 🟢 |

## Critérios de Aceitação

```gherkin
# Feliz
Dado um visitante com email novo
Quando ele se cadastra
Então recebe 201, sem sessão aberta, e vai para o login

# Comportamento atual · ver C-01 (cenário 🟡, 🔴 L-33)
Dado uma conta cadastrada com o email de outra pessoa
Quando a dona do email entra com o Google
Então ela é ligada a essa conta existente

# Comportamento atual · ver C-05 (🔴 L-40)
Dado um login sem "Lembrar-me"
Quando passam 24 horas, mesmo com uso contínuo
Então a sessão vence

# Comportamento atual · ver C-07 (🔴 L-36)
Dado um atleta que mandou mensagens de suporte
Quando ele exclui a conta
Então as mensagens ficam com user_id nulo
```

## Prioridade (MoSCoW)

> **Provisório**, inferido do código. Não representa prioridade de negócio aprovada.

| Requisito | MoSCoW provisório | Justificativa (código) |
|-----------|--------|---------------|
| RF-01, RF-02, RF-08, RF-09 | Must | Acesso e dados |
| RF-03 a RF-06 | Should | Complementares |
| RF-07, RF-10 | Could | Apoio |

## Achados relacionados

- **Prioritários (usuário, P6b):** C-01, C-02, C-03, C-05, C-07, C-08, C-09, C-10.
- **Mantidos (P6b):** C-04, C-06, C-11, C-12, C-13, C-14.
- **De outras etapas:** U-06, U-07 (secundários); AR-05 (secundário); DT-01 (secundário: README cita C-01 a C-03 como pendentes).

## Rastreabilidade de Código

| Arquivo | Função / Classe | Cobertura |
|---------|-----------------|-----------|
| `server/app.js` | cadastro, login, sessão, logout, `/me`, tutorial, esqueci/redefinir, Google (`:29-30`, `:142-175`, `:211-219`, `:246-258`) | 🟢 |
| `server/account.js` | dados pessoais, números, senha, suporte, exclusão (`:137-148`) | 🟢 |
| `server/security.js` | hash, tokens, `createRateLimiter` | 🟢 |
| `server/google.js` | `verifyGoogle` | 🟢 |
| `server/mailer.js` | mailer de console | 🟢 |
| `server/http.js` | `HttpError`, `sendJson`, `readJson`, `clientIp` | 🟢 |
| `server/index.js` | ponto de entrada e variáveis de ambiente | 🟢 |
| `src/contexts/AuthProvider.jsx` (`:53-61`), `src/Pages/Login`, `RegisterPage` | front da conta | 🟢 |
