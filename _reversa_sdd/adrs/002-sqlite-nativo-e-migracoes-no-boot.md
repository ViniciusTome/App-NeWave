# ADR-002: SQLite nativo e migrações a cada subida

> Retroativo · Detetive · 2026-11-27 · Status: em vigor no código

**Decisão observada 🟢:** um arquivo SQLite (`node:sqlite`), com WAL e chaves estrangeiras ligadas, uma conexão. O esquema é criado com `CREATE TABLE IF NOT EXISTS`, e as mudanças são feitas por `PRAGMA table_info` + `ALTER TABLE` a cada subida, sem tabela de versão (`database/business-rules.md` §3).

**Evidências 🟢:** `db.js:6-210`; README, "banco SQLite (`server/data/newave.db`, criado sozinho na primeira execução e ignorado pelo Git)".

**Motivo declarado:** 🔴 **não declarado** (nem para o SQLite, nem para as migrações sem versão). Os comentários explicam cada coluna nova ("bancos antigos não têm a coluna"), não a escolha do método.

**Consequências registradas:** D-01 (regras só no código), D-06 (migrações de dados a cada subida), D-07 (`phone` criada em banco novo), D-08 (migração de `completed_at`).

**Confiança:** decisão 🟢 · motivo 🔴
