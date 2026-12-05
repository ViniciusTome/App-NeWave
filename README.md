# NeWave

Aplicativo web para acompanhamento de treinos de natação. Reúne o planejamento dos treinos, o registro de tempos e o desempenho do atleta em um só lugar.

## Funcionalidades

- Cadastro, login, logout e "esqueci a senha" com backend próprio (senha com hash, sessão por cookie)
- Treinos organizados por etapa: aquecimento, série principal, velocidade e soltura
- Periodização, volume e intensidade
- Carrossel na Home só com os próximos treinos: o treino de hoje (ou o próximo) fica em destaque, com o botão "Concluir treino"
- Dashboard com gráfico da evolução dos tempos (a partir dos testes registrados) e histórico de treinos (os concluídos e os que passaram da data), que abrem numa janela flutuante
- Feedback com os mesmos treinos do histórico, com busca pelo título ou pela data
- Botão "Gerar treinos": na primeira vez faz a anamnese do atleta (experiência, rotina, piscina, material, lesões e tempo nos 400 m), que fica guardada; toda vez pergunta a prova alvo da preparação (continuar a atual, escolher do calendário, cadastrar uma nova ou treinar sem prova) e mostra um resumo para conferir. Ao confirmar, monta a preparação (gerador em `server/generator.js`)
- Nível do atleta calculado a partir das respostas (não é perguntado)
- Desempenho: "Resumo dos treinos" (nota média da série principal nas últimas 4 semanas e nas 4 antes, o que mais pesou nos últimos 10 treinos, metragem da semana e frequência dos últimos 30 dias)
- "Como foi o treino?": na 1ª vez, explica a nota e quando ela muda os treinos (3 treinos seguidos pesados ou fáceis, com os números do nível); depois, pelo link "Como funciona a nota?"
- Treino de saúde / emagrecimento (objetivo "Saúde / emagrecimento" ou "Condicionamento + Saúde", escolhendo os dias de saúde ou alternando os treinos): intervalado extensivo e intensivo, fartlek e séries por tempo por nível, sem fases, velocidade em 5% dos treinos e o nado contínuo crescendo aos poucos (no iniciante, em partes). Séries e regras em `server/saude/` (veja `server/saude/LEIAME.md`)
- Perfil: ao editar a anamnese mudando algo que muda o treino (tempo por treino, dias, estilos, material, piscina...), o app mostra o que mudou e avisa antes de salvar que os treinos ainda não feitos serão refeitos; confirmando, salva e refaz
- Aviso ao clicar em "Gerar treinos" quando ainda há treinos para fazer: eles serão trocados pelos novos (com "Não avisar novamente", guardado no aparelho)
- Perfil com o bloco "Meu treino" (preparação atual, nível e respostas, com edição), próxima competição, dados pessoais, pagamentos e suporte
- Periodização da preparação inteira (Acumulação, Transição e Realização), nos modelos **Geral** e **Específico**, com o plano de cada treino; semana da prova (véspera, ativação e o aquecimento no dia da prova)
- Ajuste automático pela nota dos treinos (3 seguidos pesados ou fáceis), microtestes, série balizadora e avaliação no fim de cada bloco
- Biblioteca de técnica (educativos) no aquecimento e no solto; notação do treinador (a/c, D de descanso) e glossário
- Relógios: cronômetro do teste e relógio de saída das séries
- Tutorial no estilo dos jogos na 1ª entrada (não abre para o administrador)
- **Painel do administrador** (`/page/admin`): resumo, atletas, mensagens do suporte e a aba **Séries**, o criador da biblioteca nova (veja abaixo)

## Tecnologias

- React 19
- Vite
- React Router
- CSS Modules
- Backend em Node.js puro (`http`, `crypto` e `sqlite` nativos, sem dependências extras)

## Como rodar

Pré-requisito: Node.js **22.13 ou mais novo** (confira com `node -v`).

```bash
npm install
```

O app precisa de dois processos rodando ao mesmo tempo, cada um em um terminal:

```bash
npm run server   # backend (API) em http://127.0.0.1:3001
npm run dev      # front-end em http://localhost:5173
```

Abra `http://localhost:5173`. O Vite repassa as chamadas `/api` para o backend automaticamente.

Outros comandos:

```bash
npm run build    # gera a versão de produção
npm run preview  # testa a versão de produção localmente
npm run lint     # verifica o código com o ESLint
npm run test:server  # roda os testes do backend
npm run seed -- seu@email.com  # coloca testes e treinos de exemplo nessa conta
```

## Entrar como administrador

O administrador é escolhido pelo email, na variável `ADMIN_EMAILS` (mais de um: separados por vírgula, sem espaço). Rode o servidor assim:

```powershell
# Windows (PowerShell)
$env:ADMIN_EMAILS="seu@email.com"; npm run server
```

```bash
# Linux / macOS
ADMIN_EMAILS=seu@email.com npm run server
```

Entre no app com a conta desse email: o menu ganha o **Painel** (`/page/admin`). Opcional: `ADMIN_PASSWORD` (e `ADMIN_NAME`) cria a conta do administrador ao iniciar o servidor, se ela ainda não existir; dá para deixar tudo num arquivo `.env.local` (modelo em `.env.local.example`, que fica só no seu computador).

## Biblioteca nova de séries (aba Séries do Painel)

O treinador cadastra as séries pela tela, e o app confere enquanto ele escreve (erros e séries iguais a outras). Elas ficam em `server/series/biblioteca-nova.json` (243 séries hoje) e entram no banco ao iniciar o servidor. O gerador ainda usa a biblioteca antiga: a troca é a **Etapa 2** (regras anotadas em `docs/PENDENCIAS.md`).

O que dá para montar numa série:
- partes (aquecimento, complemento, principal, velocidade, solto), fases, provas, níveis e **outros públicos** para a mesma série;
- blocos com repetições, metragem (múltiplos de 25, ou livre com 12,5 / 15... no complemento e na velocidade) ou tempo, modo (A1, A2, A3, Forte, AC, NEG, POS...), nado e "como" (nadando, perna, braço, ondulação submersa);
- saída do meio da piscina, **trechos** dentro da repetição (ex.: 50 nadando + 25 forte, ou 50 borboleta + 25 costas, cada trecho com nado e "como" próprios), troca de nado (ida borboleta, volta crawl);
- **alternar modo e nado** a cada repetição ou em grupos (1ª–4ª A1 / 5ª–8ª A2), nado diferente em cada série (também alternando dentro dela);
- variações de equipamento (pé de pato, palmar, boia, prancha, paraquedas P/M/G com aviso, elástico, snorkel), por série ou por repetição;
- **"Salvar e fazer outra versão"**: salva e deixa o formulário preenchido, para trocar só o nado e salvar a próxima.

Regras completas: `_reversa_sdd/forward/biblioteca-nova.md`.

## Versões

O número aparece no Perfil, em Suporte (hoje, **0.6.x**). Para lançar uma versão nova: mude `version` no `package.json` e o `CACHE` em `public/sw.js` (ex.: `newave-v0.6.90`) e rode `npm install --package-lock-only`. Quem já instalou recebe a versão nova ao abrir o app com internet.

- **0.6:** treino de saúde/emagrecimento e objetivo misto; depois, carga e regeneração (semana da prova, microtestes, avaliação do bloco), painel do administrador e biblioteca nova de séries (criador na tela), anamnese com segundo e pior estilo.
- **0.5:** relógios (cronômetro do teste e relógio de saída) e o tempo entre as partes do treino.
- **0.4:** nomes por extenso na 1ª preparação, ícone do glossário e saída e chegada (sai/che).
- **0.3:** modelo Específico da prova (séries da prova e ritmo de prova pela meta).
- **0.2:** entrar com o Google; Perfil funcional; biblioteca de técnica; notação do treinador (a/c, D de descanso); logo nova.
- **0.1:** telas para celular e app instalável (PWA).

## App no celular


O NeWave funciona no celular de dois jeitos:

- **No navegador do celular:** as telas se ajustam à largura (até 768 px). Em cima fica um cabeçalho com a logo e o "Gerar treinos"; embaixo, um menu fixo (Início, Perfil, Treinos, Desempenho, Glossário, Sair), e as janelas abrem em tela cheia.
- **Instalado como aplicativo (PWA):** depois de publicado o site (com HTTPS), o atleta abre o endereço no celular e instala:
  - **Android (Chrome):** menu ⋮ → "Instalar app" (ou "Adicionar à tela inicial").
  - **iPhone (Safari):** botão Compartilhar → "Adicionar à Tela de Início".

  O NeWave ganha o ícone do nadador na tela inicial e abre em tela cheia, sem a barra do navegador. Sem internet, ele abre a última versão guardada; os treinos e tempos sempre vêm do servidor.

Arquivos: `public/manifest.webmanifest` (nome, cores e ícones), `public/sw.js` (service worker, só na versão publicada) e `public/icons/`. Para testar a versão publicada localmente: `npm run build && npm run preview` (com o backend rodando).

## Documentos de referência

- [`docs/tabela-de-percentuais.md`](docs/tabela-de-percentuais.md): tabela do treinador com os tempos de treino em cada porcentagem (100% a 60%) a partir do melhor tempo. Guardada para usar quando o atleta registrar testes de 50, 100 ou 200 m.
- [`server/series/LEIAME.md`](server/series/LEIAME.md): como cadastrar séries e as regras de montagem dos treinos (biblioteca antiga, a que o gerador usa hoje).
- [`docs/PENDENCIAS.md`](docs/PENDENCIAS.md): o que falta fazer e as decisões já tomadas para a Etapa 2.
- [`_reversa_sdd/`](_reversa_sdd/): especificação do sistema (arquitetura, regras, decisões, histórias); as funções novas ficam em `_reversa_sdd/forward/`.

## Estrutura

```
src/
├── Pages/        # telas (Login, Home, Training, Performance, Profile...)
├── components/   # componentes reutilizáveis
├── hooks/        # hooks, como o useAuth
├── contexts/     # AuthProvider (usuário logado compartilhado pelo app)
├── services/     # api.js, que conversa com o backend
├── utils/        # formatação de datas e tempos
├── router/       # configuração de rotas
└── assets/       # imagens e ícones

server/
├── index.js      # inicia o servidor
├── app.js        # rotas de autenticação e roteador
├── http.js       # funções HTTP comuns (JSON, cookies, erros)
├── swimming.js   # rotas de testes e treinos (agendados e realizados)
├── athlete.js    # anamnese, nível, calendário de competições e prova alvo
├── account.js    # conta: dados pessoais, senha, suporte, excluir
├── google.js     # entrar com o Google
├── admin.js      # rotas do painel do administrador (/api/admin/...)
├── generator.js  # gerador de treinos (periodização e montagem)
├── semanaDaProva.js, microtestes.js, avaliacoes.js, avaliacaoDoBloco.js  # regras do acompanhamento
├── bibliotecaNova.js  # biblioteca nova: validação, texto e séries iguais
├── series/       # biblioteca de séries (um JSON por parte do treino) e biblioteca-nova.json; guia em series/LEIAME.md
├── especifico/   # modelo Específico
├── saude/        # treino de saúde / emagrecimento
├── tecnica/      # educativos
├── seed.js       # dados de exemplo (npm run seed)
├── db.js         # banco SQLite e tabelas
├── security.js   # hash de senha, tokens e limite de tentativas
├── mailer.js     # envio de email (por enquanto só imprime no terminal)
├── app.test.js   # testes de autenticação
├── swimming.test.js  # testes de testes/treinos
├── athlete.test.js   # testes da anamnese, competições e preparação
├── series.test.js    # conferência da biblioteca de séries
├── regras.test.js    # regras de montagem
└── generator.test.js # gerador de treinos
```

## Entrar com o Google

O login e o cadastro têm o botão oficial **"Continuar com o Google"**. Ele só aparece quando o servidor tem a variável `GOOGLE_CLIENT_ID`. Para criar (grátis, uma vez só):

1. Entre em [console.cloud.google.com](https://console.cloud.google.com/) com a conta Google do NeWave e crie um projeto (ex.: "NeWave").
2. **APIs e serviços → Tela de permissão OAuth**: tipo **Externo**, nome do app "NeWave", e-mail de suporte e logo (opcional). Salve e publique.
3. **APIs e serviços → Credenciais → Criar credenciais → ID do cliente OAuth**: tipo **Aplicativo da Web**.
4. Em **Origens JavaScript autorizadas**, coloque os endereços do app: `http://localhost:5173` (desenvolvimento) e o endereço publicado (ex.: `https://app.newave.com.br`). Não precisa de URI de redirecionamento.
5. Copie o **ID do cliente** (termina em `.apps.googleusercontent.com`) e coloque na variável `GOOGLE_CLIENT_ID` do servidor. Ele não é segredo, mas fica fora do código.

Como funciona: o botão do Google entrega ao navegador um token assinado; o servidor (`server/google.js`) confere a assinatura com as chaves públicas do Google, se o token é para o NeWave, a validade e se o e-mail foi verificado. Conta nova é criada na hora (sem senha: no Perfil dá para **criar uma senha** e entrar também com o e-mail). Se já existe uma conta com o mesmo e-mail, ela é ligada à conta Google. Quem não tem senha exclui a conta escrevendo **EXCLUIR**.

## Perfil (conta)

- **Treinos realizados e sequência sem falhar:** calculados pelos treinos do atleta. A sequência conta, do mais recente para trás, os treinos feitos; para na primeira falta ou no primeiro treino que passou da data sem resposta (o de hoje ainda não feito não quebra).
- **Dados pessoais:** nome e data de nascimento editáveis; o email é o do login. **Trocar senha** pede a senha atual e encerra as outras sessões abertas.
- **Suporte:** "Entre em contato" guarda a mensagem (e manda para `SUPPORT_EMAIL`, se configurado). **Excluir conta** pede a senha e apaga a conta e tudo dela (treinos, testes, provas, respostas).
- **Pagamentos:** por enquanto o app é gratuito; quando houver planos, a escolha e o pagamento entram aqui.
- Backend: `server/account.js` (rotas `GET/PATCH/DELETE /api/account`, `POST /api/account/password`, `POST /api/support`).

## Rotas

| Rota | Descrição |
| --- | --- |
| `/` e `/auth/login` | Login |
| `/auth/register` | Cadastro |
| `/auth/logout` | Saída |
| `/auth/forgot-password` | Pedir o link de nova senha |
| `/auth/reset-password?token=...` | Escolher a nova senha (link enviado por email) |
| `/page/home` | Início (protegida) |
| `/page/training` | Treinos (protegida) |
| `/page/performance` | Desempenho (protegida) |
| `/page/profile` | Perfil (protegida) |
| `/page/glossario` | Glossário (protegida) |
| `/page/admin` | Painel do administrador (só para os emails de `ADMIN_EMAILS`) |
| `/auth/confirm-email` | Confirmar o email (quando ligado) |

## Backend e autenticação

A API fica em `server/` e guarda os dados em um banco SQLite (`server/data/newave.db`, criado sozinho na primeira execução e ignorado pelo Git).

| Método e rota | O que faz |
| --- | --- |
| `POST /api/auth/register` | Cria a conta (`name`, `email`, `password` e `adult: true`, a declaração de 18 anos ou mais). Entrar com o Google pela primeira vez também pede `adult: true` |
| `POST /api/auth/login` | Entra (`email`, `password`, `remember` opcional) |
| `POST /api/auth/logout` | Encerra a sessão |
| `GET /api/auth/me` | Devolve o usuário logado (com `tutorialSeen`: já viu o tutorial), ou 401 |
| `POST /api/account/tutorial` | Marca o tutorial como visto (ele abre sozinho só na 1ª vez; depois, pelo Perfil → Suporte → "Ver o tutorial"). O tutorial é no estilo dos jogos: a tela escurece, cada coisa fica em destaque e um balão com uma setinha explica o que ela faz (os elementos apontados têm `data-tour`, e os passos ficam em `src/components/Tutorial`) |

**Relógios** (sem rota nova; usam `POST /api/tests` para salvar):
- **Cronômetro do teste** (Desempenho → "⏱ Cronômetro" e o dia do teste no treino): Iniciar/Parar, Parcial, Zerar e "Salvar como teste".
- **Relógio de saída** ("⏱ Relógio de saída" nas séries com a/c ou descanso): lê a série do card e avisa cada saída com bipe, vibração e contagem grande; com descanso, o atleta toca em "Cheguei". Mantém a tela acesa.
- Os dois têm tela escura (fundo preto, números vermelhos) e clara (fundo branco, números pretos, para piscina aberta); o app lembra a escolha no aparelho.
- Funcionam em pé e deitados (o app instalado gira com o celular: `orientation: any` no manifesto). Os números ocupam a largura da tela em pé e a altura deitado.
| `POST /api/auth/forgot-password` | Pede o link para criar nova senha (`email`) |
| `POST /api/auth/reset-password` | Troca a senha usando o link (`token`, `password`) |
| `GET /api/tests` | Testes de tempo do usuário logado |
| `POST /api/tests` | Registra um teste (`distance`, `timeHundredths`, `date`; opcionais `stroke`: crawl, costas, peito, borboleta ou medley, e `poolLength`: 25 ou 50). Os tempos de treino vêm do 400 m de crawl |
| `DELETE /api/tests/:id` | Apaga um teste |
| `GET /api/trainings?limit=10&today=AAAA-MM-DD` | Histórico: treinos concluídos e os que passaram da data (`completed: false`), do mais recente |
| `GET /api/trainings/upcoming?today=AAAA-MM-DD` | Próximos treinos (de hoje em diante, não concluídos), do mais próximo |
| `POST /api/trainings` | Registra um treino realizado (`date` até hoje, `title`, `warmUp`, `speed`, `mainSeries`, `release`, `notes`). Treino agendado só vem do gerador |
| `POST /api/trainings/:id/complete` | Marca um treino agendado como concluído (`difficulty` 1 a 10, `reason`, e `nonstop` true/false quando o treino tem o nado contínuo) |
| `GET /api/athlete-profile` | Anamnese do atleta (ou `null`), tempo nos 400 m e nível calculado |
| `PUT /api/athlete-profile` | Salva ou atualiza a anamnese (com `otherTimes`: outros tempos opcionais, cada um com a distância e o estilo; vários por distância, um por distância e estilo) |
| `POST /api/athlete-profile/parq` | PAR-Q (`respostas`: 7 x true/false). Guarda só se houve algum "sim" e a data; vale 1 ano. Preparação para competição sem o PAR-Q em dia: 409 `PARQ` |
| `GET /api/competitions?today=AAAA-MM-DD` | Calendário: competições de hoje em diante |
| `POST /api/competitions` | Cadastra competição (`name`, `date`, `modality`, `events` = `[{ distance, stroke, goalHundredths? }]` (a 1ª é a principal; ou uma só com `distance`, `stroke`, `goalHundredths`), `priority` A/B/C) |
| `GET /api/preparations/current?today=AAAA-MM-DD` | Preparação atual (objetivo, prova alvo, `model` e se o Específico pode: `especifico`) |
| `GET /api/plan-changes?today=AAAA-MM-DD` | O que mudou no planejamento da preparação atual: o original × o atual (feitos + os que vão acontecer; treinos e metros, no total e por fase) e as alterações (data, motivo, o que mudou) |
| `PATCH /api/preparations/current` | Troca o modelo de treino (`model`: `geral` ou `especifico`) e refaz os treinos que ainda não foram feitos |
| `POST /api/trainings/generate?today=AAAA-MM-DD` | Gera os treinos das próximas duas semanas e substitui os agendados que não foram feitos |
| `POST /api/preparations` | Nova preparação: `goal` e `competitionId` (prova do calendário) ou `competition` (prova nova), e `model` (`geral` ou `especifico`), e `withTest` (quer o teste de 400 m na periodização: true/false). Objetivo `misto` (condicionamento + saúde): `mix` = `{ modo: 'dias', dias: [1, 4] }` ou `{ modo: 'alternar', condicionamento: 2, saude: 1 }` |

As rotas de testes e treinos exigem login, e cada usuário só vê e altera os próprios dados. O tempo é guardado em centésimos de segundo (5'32"45 = `33245`). O `today` é a data de hoje no aparelho do atleta, para o "hoje" não mudar por causa do fuso; sem ele, vale a data do servidor (UTC).

Como a segurança funciona:

- A senha é guardada com hash `scrypt` e salt aleatório, nunca em texto puro.
- O login cria uma sessão e envia um cookie `HttpOnly` com `SameSite=Lax`, que o JavaScript do navegador não consegue ler. No banco fica só o hash do token.
- O logout apaga a sessão no servidor, então o cookie antigo deixa de valer.
- Sem "Lembrar-me", o cookie some quando o navegador fecha (e a sessão vale no máximo 1 dia). Com "Lembrar-me", vale 30 dias.
- Há limite de tentativas: 10 senhas erradas por email e IP a cada 15 minutos, e 10 cadastros por hora por IP.
- Email inexistente e senha errada dão a mesma mensagem, para não revelar quem tem conta.

"Esqueci a senha":

- O pedido responde sempre a mesma coisa, exista conta ou não, então ninguém descobre quem está cadastrado.
- O link vale por 1 hora, só funciona uma vez, e um pedido novo invalida o anterior. No banco fica só o hash do token.
- Ao trocar a senha, todas as sessões abertas da conta são derrubadas (se alguém tinha acesso, perde).
- Há limite de pedidos: 3 por email e 10 por IP a cada hora, e 10 links inválidos por IP a cada 15 minutos.
- Uma senha fraca não gasta o link; a pessoa corrige e tenta de novo.

Variáveis de ambiente (todas opcionais): `ADMIN_EMAILS`, `ADMIN_PASSWORD` e `ADMIN_NAME` (administrador, veja acima), `BIBLIOTECA_NOVA` (outro arquivo para a biblioteca nova, usado nos testes), `RESEND_API_KEY` e `EMAIL_FROM` (envio de emails pelo Resend; sem eles, o email aparece no terminal), `EMAIL_CONFIRMATION=1` (liga a confirmação de email no cadastro), `TRUST_PROXY` (quantos proxies na frente, para o limite de tentativas), `PORT` (padrão 3001), `HOST` (padrão 127.0.0.1), `DATABASE_PATH`, `APP_URL` (endereço do front-end usado no link do email, padrão `http://localhost:5173`), `SUPPORT_EMAIL` (para onde vão as mensagens do "Entre em contato" do Perfil; sem ele, elas ficam guardadas na tabela `support_messages`), `GOOGLE_CLIENT_ID` ("Entrar com o Google"; sem ele, o botão não aparece) e `NODE_ENV=production` (liga o cookie `Secure`, que exige HTTPS).

### Vendo o Dashboard com dados

Crie uma conta no app e rode `npm run seed -- seu@email.com` (com o email dessa conta). Isso coloca alguns testes, a anamnese, duas competições e os treinos montados pelo próprio gerador (a partir de 3 semanas atrás: os que passaram ficam feitos, com nota, e o último fica sem resposta), para ver o carrossel, o gráfico, o histórico e o Perfil preenchidos. Para testar a anamnese desde o início, use uma conta sem `seed`. Testes também podem ser registrados pelo próprio app, no botão "+ Teste".

O botão "Gerar treinos" faz a anamnese, salva a prova alvo e monta a preparação. Alguns números do gerador ainda são estimativas, marcadas como PROVISÓRIO em `server/generator.js`. Concluir um treino dá para fazer pelo carrossel da Home.

### Testando "esqueci a senha" na sua máquina

Sem `RESEND_API_KEY` e `EMAIL_FROM`, o app **não envia emails de verdade**. Em desenvolvimento, o "email" aparece no terminal onde o `npm run server` está rodando, com o link pronto para copiar e abrir no navegador. Para testar: clique em "Esqueci a senha" no login, informe o email de uma conta existente e procure o link no terminal do servidor.

### Antes de publicar na internet

- Sirva o front-end e a API no mesmo domínio e use HTTPS.
- O limite de tentativas usa o IP da conexão. Atrás de um proxy (Nginx, Vercel, etc.) todos pareceriam o mesmo IP: use `TRUST_PROXY`.
- Configurar o envio de emails: `RESEND_API_KEY` e `EMAIL_FROM` (Resend, em `server/mailer.js`).
- Ligar a confirmação de email no cadastro: `EMAIL_CONFIRMATION=1`.
- Atrás de um proxy, ajustar `TRUST_PROXY`.
