import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

// Abre (ou cria) o banco SQLite e garante que as tabelas existam.
// Opções válidas para as travas do banco (DEC-L43): as mesmas do app
const TRAVAS = {
  priority: ['A', 'B', 'C'],
  modality: ['triatlo', 'maratona_aquatica', 'piscina_25', 'piscina_50'],
  goal: ['competir', 'condicionamento', 'saude', 'misto'],
  model: ['geral', 'especifico'],
  stroke: ['crawl', 'costas', 'peito', 'borboleta', 'medley'],
}

export function openDatabase(path) {
  if (path !== ':memory:') {
    mkdirSync(dirname(path), { recursive: true })
  }

  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      name          TEXT    NOT NULL,
      email         TEXT    NOT NULL UNIQUE,
      password_hash TEXT    NOT NULL,
      created_at    TEXT    NOT NULL
    );

    -- Guardamos só o hash do token da sessão: se o banco vazar,
    -- ninguém consegue usar esses valores para entrar na conta.
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT    PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    -- Links de "esqueci a senha". Também guardamos só o hash do token.
    CREATE TABLE IF NOT EXISTS password_resets (
      token_hash TEXT    PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_resets_user ON password_resets(user_id);

    -- Testes de tempo que o atleta faz (ex.: 400 m em 5'32"45).
    -- O tempo fica em centésimos de segundo, como número inteiro, para não
    -- ter erro de arredondamento.
    CREATE TABLE IF NOT EXISTS tests (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      distance         INTEGER NOT NULL,
      time_hundredths  INTEGER NOT NULL,
      date             TEXT    NOT NULL,
      created_at       TEXT    NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_tests_user ON tests(user_id, distance, date);

    -- Treinos do atleta, com as quatro partes do treino.
    -- completed_at vazio (NULL) = treino agendado, ainda não realizado.
    CREATE TABLE IF NOT EXISTS trainings (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date         TEXT    NOT NULL,
      title        TEXT    NOT NULL DEFAULT '',
      warm_up      TEXT    NOT NULL DEFAULT '',
      speed        TEXT    NOT NULL DEFAULT '',
      main_series  TEXT    NOT NULL DEFAULT '',
      release      TEXT    NOT NULL DEFAULT '',
      notes        TEXT    NOT NULL DEFAULT '',
      created_at   TEXT    NOT NULL,
      completed_at TEXT,
      parts        TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_trainings_user ON trainings(user_id, date);

    -- Anamnese do atleta: respondida uma vez e editável depois.
    -- Listas (estilos, dias, material) ficam em JSON.
    CREATE TABLE IF NOT EXISTS athlete_profiles (
      user_id             INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      swimming_since      TEXT    NOT NULL,
      recent_break        TEXT    NOT NULL,
      continuous_distance TEXT    NOT NULL,
      strokes             TEXT    NOT NULL,
      training_days       TEXT    NOT NULL,
      session_minutes     INTEGER NOT NULL,
      pool_length         INTEGER NOT NULL,
      equipment           TEXT    NOT NULL,
      injuries            TEXT    NOT NULL DEFAULT '',
      reported_400_hundredths INTEGER,
      best_stroke         TEXT,
      created_at          TEXT    NOT NULL,
      updated_at          TEXT    NOT NULL
    );

    -- Calendário de competições. Prioridade: A = prova alvo, B = importante,
    -- C = teste ou "bate-pronto".
    CREATE TABLE IF NOT EXISTS competitions (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name       TEXT    NOT NULL,
      date       TEXT    NOT NULL,
      modality   TEXT    NOT NULL,
      event      TEXT    NOT NULL DEFAULT '',
      priority   TEXT    NOT NULL,
      created_at TEXT    NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_competitions_user ON competitions(user_id, date);

    -- Cada vez que o atleta gera treinos, ele escolhe o objetivo e a prova alvo
    -- (ou nenhuma prova). A mais recente é a preparação atual.
    CREATE TABLE IF NOT EXISTS preparations (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal           TEXT    NOT NULL,
      competition_id INTEGER REFERENCES competitions(id) ON DELETE SET NULL,
      created_at     TEXT    NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_preparations_user ON preparations(user_id, id);
  `)

  // (a migração antiga de "concluído", que marcava todo treino antigo como feito, saiu: DEC-L44 item 3.
  // Banco de teste muito antigo pode dar erro: recrie as contas de teste)

  // Treinos gerados guardam as partes (JSON); bancos antigos não têm a coluna
  const trainingCols = db.prepare('PRAGMA table_info(trainings)').all().map((col) => col.name)
  if (!trainingCols.includes('parts')) db.exec('ALTER TABLE trainings ADD COLUMN parts TEXT')
  // Feedback ao concluir (dificuldade 1 a 10 e o motivo) e o plano interno do treino
  // gerado (esforço esperado, fase...), que o atleta não vê
  if (!trainingCols.includes('difficulty')) db.exec('ALTER TABLE trainings ADD COLUMN difficulty INTEGER')
  if (!trainingCols.includes('difficulty_reason')) db.exec('ALTER TABLE trainings ADD COLUMN difficulty_reason TEXT')
  if (!trainingCols.includes('plan')) db.exec('ALTER TABLE trainings ADD COLUMN plan TEXT')
  // Tempo informado na anamnese também vira um registro na evolução dos tempos
  // ("anamnese"); os outros vêm do "+ Teste"
  const testColumns = db.prepare('PRAGMA table_info(tests)').all().map((col) => col.name)
  if (!testColumns.includes('origin')) db.exec('ALTER TABLE tests ADD COLUMN origin TEXT')
  // Estilo e piscina do teste (DEC-L04 itens 3, 8 e 9). Os antigos eram de crawl; piscina desconhecida = NULL
  if (!testColumns.includes('stroke')) db.exec("ALTER TABLE tests ADD COLUMN stroke TEXT NOT NULL DEFAULT 'crawl'")
  if (!testColumns.includes('pool_length')) db.exec('ALTER TABLE tests ADD COLUMN pool_length INTEGER')
  // Quem já tinha informado o tempo na anamnese (antes disso existir): o tempo entra na
  // evolução, com a data da última vez que salvou a anamnese. Uma vez só.
  db.exec(`
    INSERT INTO tests (user_id, distance, time_hundredths, date, created_at, origin)
    SELECT p.user_id, 400, p.reported_400_hundredths, substr(p.updated_at, 1, 10), p.updated_at, 'anamnese'
    FROM athlete_profiles p
    WHERE p.reported_400_hundredths IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM tests t WHERE t.user_id = p.user_id AND t.distance = 400)
  `)
  // Falta: o atleta disse que não fez o treino (a pergunta aparece quando ele abre o app)
  if (!trainingCols.includes('missed_at')) db.exec('ALTER TABLE trainings ADD COLUMN missed_at TEXT')
  // Nado contínuo (série de teste): 1 = nadou sem parar; 0 = precisou parar; null = não tinha
  if (!trainingCols.includes('nonstop_ok')) db.exec('ALTER TABLE trainings ADD COLUMN nonstop_ok INTEGER')
  // Nado contínuo sem parar: foi fácil, mediano ou difícil? (pendência 8)
  if (!trainingCols.includes('continuo_facilidade')) db.exec('ALTER TABLE trainings ADD COLUMN continuo_facilidade TEXT')

  // Pergunta "Qual é o seu melhor estilo?" chegou depois: bancos antigos não têm a coluna
  const profileColumns = db.prepare('PRAGMA table_info(athlete_profiles)').all().map((col) => col.name)
  if (!profileColumns.includes('best_stroke')) {
    db.exec('ALTER TABLE athlete_profiles ADD COLUMN best_stroke TEXT')
  }
  // Segundo estilo (usuário, 2026-12-04): quem nada medley escolhe; quem nada 2 dos 3 estilos, é o que não é o melhor
  if (!profileColumns.includes('second_stroke')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN second_stroke TEXT')

  // Dados pessoais (Perfil): data de nascimento (o telefone chegou a existir e saiu; a coluna fica sem uso)
  const userColumns = db.prepare('PRAGMA table_info(users)').all().map((col) => col.name)
  // Telefone (DEC-L36 item 2): o app não usa mais; a coluna sai do banco, com o que tinha
  if (userColumns.includes('phone')) db.exec('ALTER TABLE users DROP COLUMN phone')
  if (!userColumns.includes('birth_date')) db.exec('ALTER TABLE users ADD COLUMN birth_date TEXT')
  // A idade não influencia o treino (DEC-L37 item 1): a data de nascimento saiu do app e as
  // que já estavam guardadas são apagadas
  db.exec('UPDATE users SET birth_date = NULL WHERE birth_date IS NOT NULL')
  // Declaração "tenho 18 anos ou mais" no cadastro (DEC-L37 item 2): a data em que declarou
  if (!userColumns.includes('adult_declared_at')) db.exec('ALTER TABLE users ADD COLUMN adult_declared_at TEXT')
  // Entrar com o Google: o id da conta Google e se a pessoa já criou uma senha no app
  if (!userColumns.includes('google_sub')) db.exec('ALTER TABLE users ADD COLUMN google_sub TEXT')
  // Tutorial do app: quando a pessoa viu (ou pulou); null = ainda não viu
  if (!userColumns.includes('tutorial_seen_at')) db.exec('ALTER TABLE users ADD COLUMN tutorial_seen_at TEXT')
  if (!userColumns.includes('password_set')) db.exec('ALTER TABLE users ADD COLUMN password_set INTEGER NOT NULL DEFAULT 1')
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_google ON users(google_sub) WHERE google_sub IS NOT NULL')
  // Email confirmado (DEC-L33): a conta do Google conta como confirmada
  if (!userColumns.includes('email_confirmed_at')) {
    db.exec('ALTER TABLE users ADD COLUMN email_confirmed_at TEXT')
    db.exec('UPDATE users SET email_confirmed_at = created_at WHERE google_sub IS NOT NULL')
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_confirmations (
      token_hash TEXT PRIMARY KEY,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    )
  `)

  // Prova com distância, estilo e meta (modelo Específico); a preparação guarda o modelo
  const competitionColumns = db.prepare('PRAGMA table_info(competitions)').all().map((col) => col.name)
  if (!competitionColumns.includes('distance')) db.exec('ALTER TABLE competitions ADD COLUMN distance INTEGER')
  if (!competitionColumns.includes('stroke')) db.exec('ALTER TABLE competitions ADD COLUMN stroke TEXT')
  if (!competitionColumns.includes('goal_hundredths')) db.exec('ALTER TABLE competitions ADD COLUMN goal_hundredths INTEGER')
  // Várias provas na mesma competição (JSON); a 1ª é a principal (fica também nas colunas acima)
  if (!competitionColumns.includes('events')) db.exec('ALTER TABLE competitions ADD COLUMN events TEXT')
  const preparationColumns = db.prepare('PRAGMA table_info(preparations)').all().map((col) => col.name)
  if (!preparationColumns.includes('model')) db.exec("ALTER TABLE preparations ADD COLUMN model TEXT NOT NULL DEFAULT 'geral'")
  // Teste de 400 m na periodização: 1 = o atleta quer, 0 = não quer, null = não perguntado (regra antiga)
  if (!preparationColumns.includes('with_test')) db.exec('ALTER TABLE preparations ADD COLUMN with_test INTEGER')
  // Objetivo misto (condicionamento + saúde): como o atleta mistura (JSON)
  if (!preparationColumns.includes('mix')) db.exec('ALTER TABLE preparations ADD COLUMN mix TEXT')
  // Sugestão do teste de 400 m pelo nado contínuo (pendência 8): 'aceita' | 'recusada' | null
  if (!preparationColumns.includes('teste400_sugerido')) db.exec('ALTER TABLE preparations ADD COLUMN teste400_sugerido TEXT')
  // Subnível do atleta quando a preparação começou (histórico do nível: o Intermediário 1
  // recém-promovido, DEC-L20 L20.8 item 3)
  if (!preparationColumns.includes('subnivel')) db.exec('ALTER TABLE preparations ADD COLUMN subnivel TEXT')
  // Prova adiada ou antecipada (DEC-C02, C03): o dia em que a periodização foi remontada para a nova data
  if (!preparationColumns.includes('replan_from')) db.exec('ALTER TABLE preparations ADD COLUMN replan_from TEXT')
  // Situação da preparação (DEC-L41 item 2): ativa, encerrada (a prova passou) ou substituída ("Iniciar
  // nova preparação"). Só uma ativa por usuário (DEC-L41 item 3, travado no banco: DEC-L43)
  if (!preparationColumns.includes('status')) {
    db.exec("ALTER TABLE preparations ADD COLUMN status TEXT NOT NULL DEFAULT 'ativa' CHECK (status IN ('ativa', 'encerrada', 'substituida'))")
    db.exec(`
      UPDATE preparations SET status = 'substituida'
      WHERE id NOT IN (SELECT MAX(id) FROM preparations GROUP BY user_id)
    `)
    db.exec(`
      UPDATE preparations SET status = 'encerrada'
      WHERE status = 'ativa' AND goal = 'competir' AND competition_id IN (SELECT id FROM competitions WHERE date < date('now'))
    `)
  }
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_preparations_uma_ativa ON preparations(user_id) WHERE status = 'ativa'")

  // ---------- Carga e regeneração (DEC-L41 item 1, DEC-L30, DEC-L31, DEC-L42) ----------

  // Treino ligado à preparação de onde veio (DEC-L41 item 1). Treinos antigos: a preparação
  // que valia quando o treino foi criado (a mais recente criada até ele); sem nenhuma, fica null.
  const trainingColsAgora = db.prepare('PRAGMA table_info(trainings)').all().map((col) => col.name)
  if (!trainingColsAgora.includes('preparation_id')) {
    db.exec('ALTER TABLE trainings ADD COLUMN preparation_id INTEGER REFERENCES preparations(id) ON DELETE SET NULL')
    db.exec(`
      UPDATE trainings SET preparation_id = (
        SELECT p.id FROM preparations p
        WHERE p.user_id = trainings.user_id AND p.created_at <= trainings.created_at
        ORDER BY p.created_at DESC, p.id DESC LIMIT 1
      )
    `)
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_trainings_preparation ON trainings(preparation_id)')

  // Gatilho da readaptação (DEC-L30 item 5): a data em que o atleta passou de 2 semanas sem
  // continuidade. A readaptação em si (DEC-L21) usa depois.
  const profileColsAgora = db.prepare('PRAGMA table_info(athlete_profiles)').all().map((col) => col.name)
  if (!profileColsAgora.includes('readaptation_trigger_date')) {
    db.exec('ALTER TABLE athlete_profiles ADD COLUMN readaptation_trigger_date TEXT')
  }
  // Data da resposta "ficou parado" (DEC-L21 item 2): a readaptação conta a partir dela
  if (!profileColsAgora.includes('recent_break_date')) {
    db.exec('ALTER TABLE athlete_profiles ADD COLUMN recent_break_date TEXT')
  }
  // PAR-Q (DEC-L37 itens 4 e 5): só se houve algum "sim" e a data da resposta (nunca cada resposta)
  if (!profileColsAgora.includes('parq_yes')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN parq_yes INTEGER')
  if (!profileColsAgora.includes('parq_date')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN parq_date TEXT')
  // Fim da readaptação (DEC-L21 item 3): a data em que o app viu que ela terminou
  if (!profileColsAgora.includes('readaptation_end_date')) {
    db.exec('ALTER TABLE athlete_profiles ADD COLUMN readaptation_end_date TEXT')
  }
  // Teste fora do esperado (DEC-L32 item 4): { testId, ativo } enquanto a carga cai pelas notas pesadas
  if (!profileColsAgora.includes('test_alert')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN test_alert TEXT')

  db.exec(`
    -- Adaptações temporárias (DEC-C61, DEC-L31 item 1): ex.: o alívio por faltas, que vale
    -- para os próximos treinos feitos e sobrevive quando o app refaz os treinos.
    -- tipo: 'alivio_faltas'; dados: JSON (ex.: { "comoDiminuir": "degrau" });
    -- treinos_restantes: quantos treinos feitos ainda recebem a adaptação; ended_at: quando acabou.
    CREATE TABLE IF NOT EXISTS temporary_adaptations (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id           INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tipo              TEXT    NOT NULL,
      dados             TEXT    NOT NULL DEFAULT '{}',
      treinos_restantes INTEGER NOT NULL,
      origem            TEXT    NOT NULL DEFAULT '',
      created_at        TEXT    NOT NULL,
      ended_at          TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_adaptations_user ON temporary_adaptations(user_id, ended_at);

    -- Planejamento original de cada periodização (DEC-L42 item 1): os treinos como foram
    -- gerados no 1º dia (JSON), um por preparação.
    CREATE TABLE IF NOT EXISTS plan_originals (
      preparation_id INTEGER PRIMARY KEY REFERENCES preparations(id) ON DELETE CASCADE,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      trainings      TEXT    NOT NULL,
      created_at     TEXT    NOT NULL
    );

    -- Registro de alterações do planejamento (DEC-L42 item 1, DEC-C70): data, motivo e o que
    -- mudou (texto para o atleta + detalhes em JSON).
    CREATE TABLE IF NOT EXISTS plan_changes (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      preparation_id INTEGER REFERENCES preparations(id) ON DELETE CASCADE,
      date           TEXT    NOT NULL,
      motivo         TEXT    NOT NULL,
      mudanca        TEXT    NOT NULL,
      detalhes       TEXT    NOT NULL DEFAULT '{}',
      created_at     TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_plan_changes_user ON plan_changes(user_id, preparation_id, id);
  `)

  // Mensagens para o suporte (Perfil -> Suporte -> Entre em contato)
  db.exec(`
    CREATE TABLE IF NOT EXISTS support_messages (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
      name       TEXT    NOT NULL,
      email      TEXT    NOT NULL,
      message    TEXT    NOT NULL,
      created_at TEXT    NOT NULL
    );
  `)

  // Mensagens de suporte de contas já excluídas (DEC-L36 item 1): apagadas (antes ficavam sem dono)
  db.exec('DELETE FROM support_messages WHERE user_id IS NULL')

  // Faixas antigas de "quanto nada sem parar" -> nomes atuais
  // ('ate_100' era "50 a 100 m"; '100_400' virou duas faixas e fica na de 200 a 400 m)
  db.exec(`
    UPDATE athlete_profiles SET continuous_distance = '50_100' WHERE continuous_distance = 'ate_100';
    UPDATE athlete_profiles SET continuous_distance = '200_400' WHERE continuous_distance = '100_400';
  `)

  // Avaliação do bloco (DEC-L18 item 6): uma por bloco que terminou. 'ajuste' entra na carga do
  // próximo bloco ('aplicada_em' quando entrou); 'vista_em' quando o atleta fechou o resumo.
  db.exec(`
    CREATE TABLE IF NOT EXISTS block_reviews (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      preparation_id INTEGER REFERENCES preparations(id) ON DELETE SET NULL,
      inicio         TEXT    NOT NULL,
      fim            TEXT    NOT NULL,
      situacao       TEXT    NOT NULL,
      ajuste         REAL    NOT NULL DEFAULT 0,
      dados          TEXT    NOT NULL,
      created_at     TEXT    NOT NULL,
      aplicada_em    TEXT,
      vista_em       TEXT,
      UNIQUE (user_id, fim)
    )
  `)

  // Avaliação opcional do bloco pelo atleta (DEC-C71): respostas por estímulo (JSON) e observação
  db.exec(`
    CREATE TABLE IF NOT EXISTS period_evaluations (
      review_id  INTEGER PRIMARY KEY REFERENCES block_reviews(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      respostas  TEXT    NOT NULL,
      observacao TEXT    NOT NULL DEFAULT '',
      created_at TEXT    NOT NULL
    )
  `)

  // Avaliação pós-competição (DEC-C111): uma por prova e estilo da competição alvo que passou.
  // pendente -> respondida (ou descartada: "não nadei" ou ficou pendente por uma periodização)
  db.exec(`
    CREATE TABLE IF NOT EXISTS race_evaluations (
      id                   INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id              INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      competition_id       INTEGER REFERENCES competitions(id) ON DELETE CASCADE,
      preparation_id       INTEGER,
      distance             INTEGER NOT NULL,
      stroke               TEXT    NOT NULL,
      status               TEXT    NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'respondida', 'descartada')),
      respostas            TEXT,
      observacao           TEXT    NOT NULL DEFAULT '',
      resultado_centesimos INTEGER,
      created_at           TEXT    NOT NULL,
      answered_at          TEXT,
      UNIQUE (competition_id, distance, stroke)
    )
  `)

  // Saúde do atleta (DEC-C34, C64 a C66): sintomas e dores relatados. 'gravidade' leve (adapta) ou
  // importante (recomenda não treinar e procurar avaliação); 'insistiu_em' quando ele quis treinar mesmo
  // assim (fica registrado, o alerta não se repete); 'resolvido_em' quando ele confirmou que está bem.
  db.exec(`
    CREATE TABLE IF NOT EXISTS health_reports (
      id           INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tipo         TEXT    NOT NULL,
      gravidade    TEXT    NOT NULL CHECK (gravidade IN ('leve', 'importante')),
      local        TEXT    NOT NULL DEFAULT '',
      observacao   TEXT    NOT NULL DEFAULT '',
      recorrente   INTEGER NOT NULL DEFAULT 0,
      voltou       INTEGER NOT NULL DEFAULT 0,
      created_at   TEXT    NOT NULL,
      data         TEXT    NOT NULL,
      insistiu_em  TEXT,
      resolvido_em TEXT
    )
  `)

  // Reclassificação de nível (DEC-C42 a C45, C56, C57): o subnível confirmado (teto do calculado), desde
  // quando há evidência de subir, recusas, preferência (evoluir/manter) e a estabilização depois do aceite
  db.exec(`
    CREATE TABLE IF NOT EXISTS level_state (
      user_id          INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      confirmado       TEXT,
      evidencia_desde  TEXT,
      recusas          INTEGER NOT NULL DEFAULT 0,
      recusado         TEXT,
      recusado_em      TEXT,
      preferencia      TEXT,
      preferencia_em   TEXT,
      anterior         TEXT,
      aceito_em        TEXT,
      estabiliza_ate   TEXT,
      revertido_em     TEXT,
      updated_at       TEXT NOT NULL
    )
  `)
  // Descer de nível pelo feedback (pendência 17): quando aceitou descer e quando recusou
  const levelStateCols = db.prepare('PRAGMA table_info(level_state)').all().map((c) => c.name)
  if (!levelStateCols.includes('descido_em')) db.exec('ALTER TABLE level_state ADD COLUMN descido_em TEXT')
  if (!levelStateCols.includes('descida_recusada_em')) db.exec('ALTER TABLE level_state ADD COLUMN descida_recusada_em TEXT')

  // Aviso "você evoluiu" do nado contínuo (pendência 15): { de, para, em, fracionado }; apagado quando o atleta vê
  db.exec(`
    CREATE TABLE IF NOT EXISTS continuo_avisos (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      dados   TEXT NOT NULL
    )
  `)

  // Prioridades do atleta (DEC-C58, C72): o que ele quer priorizar (fôlego, velocidade, técnica, força),
  // guardado separado da dificuldade. Estilos desta preparação (DEC-C95), na preparação.
  const profileColsC = db.prepare('PRAGMA table_info(athlete_profiles)').all().map((c) => c.name)
  if (!profileColsC.includes('prioridades')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN prioridades TEXT')
  if (!profileColsC.includes('prioridades_em')) db.exec('ALTER TABLE athlete_profiles ADD COLUMN prioridades_em TEXT')
  const prepColsC = db.prepare('PRAGMA table_info(preparations)').all().map((c) => c.name)
  if (!prepColsC.includes('estilos_treino')) db.exec('ALTER TABLE preparations ADD COLUMN estilos_treino TEXT')
  // Depois da prova alvo (DEC-C77): descanso completo na semana de recuperação (1) ou treinos leves (padrão)
  if (!prepColsC.includes('descanso_pos_prova')) db.exec('ALTER TABLE preparations ADD COLUMN descanso_pos_prova INTEGER')

  // Revisão da programação (DEC-C62, C67, C68, C75): sugerida pelo app com os motivos; o atleta aceita ou
  // recusa (só volta a sugerir com evidência nova: outra 'chave')
  db.exec(`
    CREATE TABLE IF NOT EXISTS plan_reviews (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chave       TEXT    NOT NULL,
      motivo      TEXT    NOT NULL,
      indicadores TEXT    NOT NULL DEFAULT '[]',
      status      TEXT    NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente', 'aceita', 'recusada')),
      resumo      TEXT,
      created_at  TEXT    NOT NULL,
      resposta_em TEXT,
      UNIQUE (user_id, chave)
    )
  `)
  // Reduções de carga empilhadas (DEC-C85): cada redução é uma camada; a recuperação desfaz a última primeiro
  db.exec(`
    CREATE TABLE IF NOT EXISTS load_layers (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      motivo     TEXT    NOT NULL,
      passo      REAL    NOT NULL,
      created_at TEXT    NOT NULL,
      removed_at TEXT
    )
  `)

  // Biblioteca nova de séries (usuário, 2026-12-01): cadastrada pelo treinador no painel do administrador.
  // 'dados' = a série completa (JSON); 'assinatura' = a estrutura, para avisar de série igual.
  db.exec(`
    CREATE TABLE IF NOT EXISTS series_library (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      parte      TEXT    NOT NULL,
      tipo       TEXT    NOT NULL,
      dados      TEXT    NOT NULL,
      assinatura TEXT    NOT NULL,
      ativa      INTEGER NOT NULL DEFAULT 1,
      created_at TEXT    NOT NULL,
      updated_at TEXT    NOT NULL
    )
  `)

  // Acertos de dados feitos uma vez só (ex.: marcar séries da biblioteca nova); o nome fica gravado
  db.exec('CREATE TABLE IF NOT EXISTS acertos_feitos (nome TEXT PRIMARY KEY, feito_em TEXT NOT NULL)')

  // Limites de tentativas (DEC-L35 item 3): no banco, sobrevivem a reinício
  db.exec(`
    CREATE TABLE IF NOT EXISTS rate_limits (
      name     TEXT    NOT NULL,
      key      TEXT    NOT NULL,
      count    INTEGER NOT NULL,
      reset_at INTEGER NOT NULL,
      PRIMARY KEY (name, key)
    )
  `)

  // ---------- Travas no banco (DEC-L43) ----------
  // O servidor continua conferindo tudo; o banco é a segunda trava. "Um treino por dia" fica de fora
  // (a dobra vai ser implementada; resposta do usuário, 2026-11-30). As listas são as opções do app
  // (`athlete.js → OPTIONS`, `especifico → MODELOS`): opção nova exige atualizar aqui na mesma mudança.
  // (os gatilhos são recriados a cada abertura, com as listas atuais)
  // Dados antigos que quebram as travas: um campeonato alvo (A) só (o da preparação mais recente; os
  // outros viram B) e treino concluído não fica também como falta
  db.exec(`
    UPDATE competitions SET priority = 'B'
    WHERE priority = 'A' AND id NOT IN (
      SELECT COALESCE(
        (SELECT p.competition_id FROM preparations p
          JOIN competitions c2 ON c2.id = p.competition_id AND c2.priority = 'A'
          WHERE p.user_id = c.user_id ORDER BY p.id DESC LIMIT 1),
        (SELECT MAX(c3.id) FROM competitions c3 WHERE c3.user_id = c.user_id AND c3.priority = 'A'))
      FROM competitions c WHERE c.priority = 'A' GROUP BY c.user_id
    )
  `)
  db.exec('UPDATE trainings SET missed_at = NULL WHERE completed_at IS NOT NULL AND missed_at IS NOT NULL')
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS idx_competitions_um_alvo ON competitions(user_id) WHERE priority = 'A'")
  const lista = (valores) => valores.map((v) => `'${v}'`).join(', ')
  const trava = (nome, tabela, condicao, mensagem) => {
    for (const quando of ['INSERT', 'UPDATE']) {
      db.exec(`DROP TRIGGER IF EXISTS trava_${nome}_${quando.toLowerCase()}`)
      db.exec(`
        CREATE TRIGGER trava_${nome}_${quando.toLowerCase()} BEFORE ${quando} ON ${tabela}
        FOR EACH ROW WHEN ${condicao}
        BEGIN SELECT RAISE(ABORT, '${mensagem}'); END
      `)
    }
  }
  trava('treino_situacao', 'trainings', 'NEW.completed_at IS NOT NULL AND NEW.missed_at IS NOT NULL', 'treino concluído e falta ao mesmo tempo')
  trava('treino_nota', 'trainings', 'NEW.difficulty IS NOT NULL AND NEW.difficulty NOT BETWEEN 1 AND 10', 'nota fora de 1 a 10')
  trava('prova_prioridade', 'competitions', `NEW.priority NOT IN (${lista(TRAVAS.priority)})`, 'prioridade inválida')
  trava('prova_modalidade', 'competitions', `NEW.modality NOT IN (${lista(TRAVAS.modality)})`, 'modalidade inválida')
  trava('preparacao_objetivo', 'preparations', `NEW.goal NOT IN (${lista(TRAVAS.goal)})`, 'objetivo inválido')
  trava('preparacao_modelo', 'preparations', `NEW.model IS NOT NULL AND NEW.model NOT IN (${lista(TRAVAS.model)})`, 'modelo inválido')
  trava('teste_estilo', 'tests', `NEW.stroke IS NOT NULL AND NEW.stroke NOT IN (${lista(TRAVAS.stroke)})`, 'estilo inválido')

  return db
}
