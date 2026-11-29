# Permissões e papéis

> Detetive (Reversa) · 2026-11-27 · fontes: `server/app.js` (tabela de rotas), `requireUser`, as consultas com `user_id` (P6a, P6b, Data Master) e `ProtectedRoute` (P6c). Nada foi executado nem testado.
> Escala: 🟢 confirmado pelo código · 🟡 efeito não testado · 🔴 depende de validação humana

## 1. Papéis 🟢

| Papel | Como o código reconhece | Observação |
|---|---|---|
| **Visitante** | sem cookie de sessão válido | |
| **Atleta** | `requireUser` acha a sessão válida | Único papel autenticado. Não há coluna de papel em `users` |
| Treinador, administrador | **não existem** | As regras atribuídas ao "treinador" estão em comentários e JSON (DT-03) · 🔴 L-45 |

## 2. Regra de acesso aos dados 🟢

- Toda rota protegida chama `requireUser` (401 sem sessão).
- Todo acesso a um registro usa `WHERE id = ? AND user_id = ?` (testes, treinos, provas, preparações). Um `id` de outro atleta dá 404, não o dado. Exemplo explícito: `athlete.js:910` ("Filtrar pelo usuário impede usar a competição de outra pessoa").
- Não há leitura entre atletas nem dados compartilhados.

## 3. Matriz (rotas da API)

Legenda: ✅ permitido · ❌ recusado (401) · — não se aplica

| Rota | Visitante | Atleta | Restrição extra |
|---|---|---|---|
| `POST /api/auth/register` | ✅ | ✅ | limite 10/h por IP |
| `POST /api/auth/login` | ✅ | ✅ | limites IP+email e IP |
| `POST /api/auth/logout` | ✅ (sem efeito) | ✅ | apaga só a sessão atual |
| `GET /api/auth/me` | ❌ | ✅ | |
| `POST /api/auth/forgot-password` | ✅ | ✅ | limites; resposta igual |
| `POST /api/auth/reset-password` | ✅ | ✅ | exige link válido |
| `GET /api/auth/config` | ✅ | ✅ | |
| `POST /api/auth/google` | ✅ | ✅ | só com `GOOGLE_CLIENT_ID` |
| `POST /api/account/tutorial` | ❌ | ✅ | |
| `GET/PATCH /api/account` | ❌ | ✅ | só a própria conta; email não muda |
| `DELETE /api/account` | ❌ | ✅ | senha atual ou "EXCLUIR" (só Google) |
| `POST /api/account/password` | ❌ | ✅ | senha atual (exceto só Google) |
| `POST /api/support` | ❌ | ✅ | 5/h por usuário |
| Testes (`GET/POST /api/tests`, `DELETE /api/tests/:id`) | ❌ | ✅ | só os próprios |
| Treinos (histórico, próximos, periodização, pendentes, resumo, concluir, falta, registro) | ❌ | ✅ | só os próprios; falta só em data passada |
| `GET /api/feedback/rules` | ❌ | ✅ | |
| `POST /api/trainings/generate` | ❌ | ✅ | exige anamnese |
| Anamnese (`GET/PUT /api/athlete-profile`) | ❌ | ✅ | |
| Provas (`GET/POST/PATCH/DELETE /api/competitions…`) | ❌ | ✅ | prova A não pode ser removida |
| Teste planejado e remarcar | ❌ | ✅ | só os próprios treinos |
| Preparação (`GET/PATCH /current`, `POST`) | ❌ | ✅ | PATCH exige preparação ativa; Específico exige elegibilidade |

## 4. Telas 🟢

| Tela | Visitante | Atleta |
|---|---|---|
| `/`, `/auth/*` | ✅ | ✅ (o login não redireciona quem já está logado) 🟡 |
| `/page/*` (Início, Treinos, Desempenho, Perfil, Glossário) | redireciona ao login | ✅ |

> `ProtectedRoute` confere a sessão só ao abrir o app (U-07).

## 5. O que fica fora do app 🟢

| Dado | Acesso hoje |
|---|---|
| Mensagens de suporte (`support_messages`) | só lendo o banco (ou o email, se `SUPPORT_EMAIL` e um mailer real existirem: C-02) |
| Regras e catálogos (`*.json`) | só editando os arquivos e reiniciando o servidor |
| Dados de todos os atletas | só lendo o banco |

## 6. Observações já registradas

As questões de segurança da conta estão em P6b (C-01, C-03, C-09) e não são repetidas aqui. Nenhuma permissão nova é proposta.
