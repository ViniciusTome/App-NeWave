# ERD completo (consolidado)

> Arquiteto (Reversa) · 2026-11-27 · **reaproveitado** do Data Master (aprovado). A análise do banco não foi refeita.
> Detalhes de colunas: `database/data-dictionary.md` · relações formais e lógicas: `database/relationships.md` · regras: `database/business-rules.md`

## 1. Relações formais (chaves estrangeiras declaradas no SQLite) 🟢

```mermaid
erDiagram
    users ||--o{ sessions : "CASCADE"
    users ||--o{ password_resets : "CASCADE"
    users ||--o{ tests : "CASCADE"
    users ||--o{ trainings : "CASCADE"
    users ||--o| athlete_profiles : "PK = FK, CASCADE"
    users ||--o{ competitions : "CASCADE"
    users ||--o{ preparations : "CASCADE"
    users |o--o{ support_messages : "SET NULL"
    competitions |o--o{ preparations : "SET NULL"

    users {
        INTEGER id PK
        TEXT email UK
        TEXT google_sub UK
    }
    sessions {
        TEXT token_hash PK
        INTEGER user_id FK
    }
    password_resets {
        TEXT token_hash PK
        INTEGER user_id FK
    }
    tests {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER distance
    }
    trainings {
        INTEGER id PK
        INTEGER user_id FK
        TEXT date
        TEXT plan "JSON"
    }
    athlete_profiles {
        INTEGER user_id PK
    }
    competitions {
        INTEGER id PK
        INTEGER user_id FK
        TEXT priority "A B C"
    }
    preparations {
        INTEGER id PK
        INTEGER user_id FK
        INTEGER competition_id FK
    }
    support_messages {
        INTEGER id PK
        INTEGER user_id FK
    }
```

| Cardinalidade | Relações |
|---|---|
| 1:N | `users` → `sessions`, `password_resets`, `tests`, `trainings`, `competitions`, `preparations` |
| 1:0..1 | `users` → `athlete_profiles` |
| 0..1:N | `users` → `support_messages`; `competitions` → `preparations` |
| N:M | nenhuma |

## 2. Relações lógicas (só no código; o banco não garante) 🟡

| # | Relação | Resumo |
|---|---|---|
| L-R1 | preparação → treinos | pelo período, sem coluna (D-03) |
| L-R2 | preparação atual | maior `id` (D-04) |
| L-R3 | prova alvo única | `priority = 'A'`, mantida pelo código (D-02) |
| L-R4 | prova alvo ↔ preparação | sem ligação no banco |
| L-R5 | provas no período → volume | por data |
| L-R6 | teste de 400 m → ritmos dos treinos | por `user_id` e distância |
| L-R7 | dia de teste ↔ teste registrado | dentro do `plan` |
| L-R8 | anamnese → teste "anamnese" | pelo valor do tempo |
| L-R9 | histórico do feedback | só treinos com `plan` |
| L-R10 | `events` ↔ colunas da prova | duplicação (D-14) |
| L-R11 | conta ↔ Google | índice único; vínculo externo |

O detalhe, com a evidência e o que o banco não garante em cada uma, está em `database/relationships.md` §2.
