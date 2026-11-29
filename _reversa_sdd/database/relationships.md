# Banco de dados: relacionamentos

> Data Master (Reversa) · 2026-11-27 · fonte: `server/db.js` e as consultas do servidor (o banco não foi aberto)
> **Regra deste documento:** a §1 lista só as chaves estrangeiras declaradas no SQLite. A §2 lista as relações que o código cria por consultas e regras, que **não** são restrições do banco. Uma relação da §2 nunca deve ser lida como garantida pelo banco.

## 1. Relações formais (chaves estrangeiras declaradas) 🟢

Todas valem porque `PRAGMA foreign_keys = ON` é executado ao abrir a conexão (`db.js:13`).

| # | Filha → mãe | Coluna | Cardinalidade | Ao apagar a mãe | Linha do DDL |
|---|---|---|---|---|---|
| R-01 | `sessions` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:28` |
| R-02 | `password_resets` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:37` |
| R-03 | `tests` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:48` |
| R-04 | `trainings` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:61` |
| R-05 | `athlete_profiles` → `users` | `user_id` (é a PK) | **1:0..1** | CASCADE | `db.js:79` |
| R-06 | `competitions` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:99` |
| R-07 | `preparations` → `users` | `user_id` NOT NULL | 1:N | CASCADE | `db.js:114` |
| R-08 | `preparations` → `competitions` | `competition_id` (nulo permitido) | 0..1:N | **SET NULL** | `db.js:116` |
| R-09 | `support_messages` → `users` | `user_id` (nulo permitido) | 0..1:N | **SET NULL** | `db.js:194` |

Não há tabelas de junção nem relações N:M ou polimórficas.

**Exclusão da conta** (`DELETE FROM users`): R-01 a R-07 apagam tudo do atleta; R-09 deixa a mensagem de suporte com `user_id` nulo (C-07). Como `preparations` some por R-07, o R-08 não chega a agir nesse caso.

**R-08 na prática:** a rota `DELETE /api/competitions/:id` recusa apagar uma prova com `priority = 'A'` (`athlete.js:704`). A trava é pela **prioridade**, não pela ligação com a preparação: a rota não confere `preparations.competition_id`. Uma prova B ou C pode ser apagada; se ela for a `competition_id` de uma preparação (antiga, ou a atual caso a prioridade dela tenha deixado de ser A, ver L-R4), o SET NULL deixa essa preparação com `goal = 'competir'` e sem prova, e ela passa a contar como não ativa. 🟢 (DDL e rota) · 🟡 (efeito, não testado)

## 2. Relações lógicas (só no código, sem restrição no banco) 🟡

> O código é 🟢 (as consultas existem). Ficam 🟡 como **relação** porque o banco não as declara nem as garante: um dado fora dessas regras seria aceito pelo SQLite.

| # | Relação | Como o código liga | Onde | O que o banco não garante |
|---|---|---|---|---|
| L-R1 | **Preparação → treinos** | Não existe coluna. A preparação atual (maior `id`) define o período `created_at → data da prova` (ou 8 semanas); os treinos são ligados só pela data e pelo `user_id` | `athlete.js:391, 464-468` | Não dá para saber, pelo banco, de qual preparação veio cada treino. Treinos de preparações antigas ficam misturados com os novos |
| L-R2 | **Preparação atual** | `ORDER BY id DESC LIMIT 1`; "ativa" se não é `competir` ou se a prova ainda não passou | `athlete.js:390-392, 608` | Nenhuma coluna de estado; nenhuma unicidade |
| L-R3 | **Prova alvo única** | `priority = 'A'`; ao escolher a alvo, as outras A viram B (`demoteOtherTargets`) | `athlete.js:320-322, 906, 915-916, 922` | Não há índice único parcial: duas provas A no mesmo usuário são aceitas pelo banco |
| L-R4 | **Prova alvo ↔ preparação** | A alvo deveria ser a `competition_id` da preparação atual | `athlete.js:900-917` | Nada liga `priority = 'A'` a `preparations.competition_id`; as duas informações podem divergir |
| L-R5 | **Provas no período → volume dos treinos** | `competitionsBetween` busca as provas entre o início e o fim; B reduz o volume da semana | `athlete.js:435-437` | Sem chave; ligação por data |
| L-R6 | **Teste de 400 m → treinos** | O último teste de 400 m (ou o informado) entra nos ritmos dos textos | `athlete.js:303-310, 399-409` | Sem chave; ligação por `user_id` e `distance = 400` |
| L-R7 | **Dia de teste ↔ teste registrado** | `plan.diaDeTeste` no JSON do treino; registrar um teste de 400 m confirma o teste planejado | P6a (`athlete.js:769-805`) | O vínculo está dentro do JSON `plan`, sem coluna |
| L-R8 | **Anamnese → teste "anamnese"** | Tempo informado vira linha em `tests` com `origin = 'anamnese'`; apagar esse teste limpa o `reported_400_hundredths` igual | `athlete.js:299-301`; `swimming.js:191-194`; `db.js:147-153` | Ligação pelo valor do tempo, não por chave |
| L-R9 | **Histórico do feedback** | Os 10 últimos treinos concluídos **com** `plan` | `athlete.js:333-339` | Treinos sem `plan` (antigos ou manuais) ficam fora sem aviso |
| L-R10 | **Provas de uma competição** | `events` (JSON) guarda todas; a 1ª repete `distance`, `stroke`, `goal_hundredths` | `db.js:181-182` | Duplicação sem garantia de consistência entre o JSON e as colunas |
| L-R11 | **Conta ↔ Google** | `google_sub` (índice único parcial) | `db.js:174` | 🟢 é restrição formal de unicidade, mas a ligação com a conta Google é externa |

## 3. Papel do banco no gerador 🟢

### Entrada (o que o gerador lê)

| Tabela | Consulta | Para quê |
|---|---|---|
| `athlete_profiles` | `findProfile` | Anamnese, nível, dias, tempo da aula, piscina, material |
| `tests` | `latest400Test`, `latest400Informed` | Tempo de 400 m (teste > informado) |
| `preparations` | `findCurrentPreparation`, `countPreparations` | Objetivo, prova, modelo, misto, teste; início do período; nº da geração |
| `competitions` | `findCompetition`, `competitionsBetween` | Prova alvo e provas intermediárias |
| `trainings` | `feedbackHistory`, `completedDates`, `lastPartsBefore`, `firstTrainingDate`, `countSince` | Feedback, dias já feitos, séries a não repetir, adaptação, numeração |

### Saída (o que o gerador grava)

| Ação | Consulta | Efeito |
|---|---|---|
| Apagar os não concluídos de hoje em diante | `deleteUpcoming` | Remove de vez as linhas (gerados e manuais) · F-08 |
| Inserir os treinos novos | `insertGenerated` | Uma linha por treino, com `parts` e `plan` |
| Reescrever textos sem mudar as séries | `replaceTraining`, `updateParts`, `setPlan` | Tempo novo, alívio por faltas, teste planejado |
| Trocar o teste de dia | `trainingOnDate`, `moveTraining`, `swapContent` | Remarcar o teste (F-13) |
| Nova preparação | `insertPreparation` | Uma linha a cada "Gerar treinos" (U-01) |
