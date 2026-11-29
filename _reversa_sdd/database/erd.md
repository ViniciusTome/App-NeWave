# Banco de dados: ERD

> Data Master (Reversa) · 2026-11-27 · fonte: `server/db.js` (o banco não foi aberto)

## 1. ERD formal (só chaves estrangeiras declaradas) 🟢

Cada linha deste diagrama é uma `REFERENCES` que existe no DDL. Nenhuma relação lógica entra aqui.

```mermaid
erDiagram
    users ||--o{ sessions : "user_id · CASCADE"
    users ||--o{ password_resets : "user_id · CASCADE"
    users ||--o{ tests : "user_id · CASCADE"
    users ||--o{ trainings : "user_id · CASCADE"
    users ||--o| athlete_profiles : "user_id (PK) · CASCADE"
    users ||--o{ competitions : "user_id · CASCADE"
    users ||--o{ preparations : "user_id · CASCADE"
    users |o--o{ support_messages : "user_id · SET NULL"
    competitions |o--o{ preparations : "competition_id · SET NULL"

    users {
        INTEGER id PK
        TEXT name
        TEXT email UK
        TEXT password_hash
        TEXT created_at
        TEXT phone "sem uso"
        TEXT birth_date
        TEXT google_sub UK "parcial"
        TEXT tutorial_seen_at
        INTEGER password_set "padrão 1"
    }
    sessions {
        TEXT token_hash PK
        INTEGER user_id FK
        INTEGER expires_at
    }
    password_resets {
        TEXT token_hash PK
        INTEGER user_id FK
        INTEGER expires_at
    }
    tests {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER distance
        INTEGER time_hundredths
        TEXT date
        TEXT created_at
        TEXT origin
    }
    trainings {
        INTEGER id PK
        INTEGER user_id FK
        TEXT date
        TEXT title
        TEXT parts "JSON"
        TEXT plan "JSON interno"
        TEXT completed_at
        TEXT missed_at
        INTEGER difficulty
        TEXT difficulty_reason
        INTEGER nonstop_ok
    }
    athlete_profiles {
        INTEGER user_id PK
        TEXT continuous_distance
        TEXT strokes "JSON"
        TEXT training_days "JSON"
        TEXT equipment "JSON"
        INTEGER session_minutes
        INTEGER pool_length
        INTEGER reported_400_hundredths
        TEXT best_stroke
    }
    competitions {
        INTEGER id PK
        INTEGER user_id FK
        TEXT name
        TEXT date
        TEXT modality
        TEXT priority "A B C"
        INTEGER distance
        TEXT stroke
        INTEGER goal_hundredths
        TEXT events "JSON"
    }
    preparations {
        INTEGER id PK
        INTEGER user_id FK
        TEXT goal
        INTEGER competition_id FK
        TEXT model "padrão geral"
        INTEGER with_test
        TEXT mix "JSON"
        TEXT created_at
    }
    support_messages {
        INTEGER id PK
        INTEGER user_id FK
        TEXT name
        TEXT email
        TEXT message
        TEXT created_at
    }
```

## 2. Relações lógicas (no código, sem restrição no banco) 🟡

Estas ligações existem só nas consultas e nas regras do app. **O SQLite não as conhece nem as garante.** Ficam separadas de propósito; o detalhe está em `relationships.md` §2.

```mermaid
flowchart LR
    P[preparations<br/>maior id = atual] -. "período: created_at até a prova<br/>(sem coluna em trainings)" .-> T[trainings]
    C[competitions<br/>priority = A] -. "prova alvo: deve bater com<br/>preparations.competition_id" .-> P
    C -. "provas no período<br/>reduzem o volume" .-> T
    TS[tests<br/>400 m] -. "tempo do atleta<br/>→ ritmos nos textos" .-> T
    T -. "plan.diaDeTeste<br/>↔ teste registrado" .-> TS
    AP[athlete_profiles<br/>reported_400] -. "vira teste 'anamnese'" .-> TS
```
