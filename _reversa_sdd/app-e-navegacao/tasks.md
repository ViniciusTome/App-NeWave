# App e navegação, Tarefas de Implementação

> Redator (Reversa) · 2026-11-27
> Linhas tiradas do P6c e do Arquiteto. **Estas tarefas reproduzem o comportamento ATUAL do legado.** Não são melhorias. Onde o comportamento atual tem achado, a tarefa diz "manter como está · ver X".

## Pré-requisitos

- [ ] API do servidor (todas as features)

## Tarefas

- [ ] T-01, Entrada, rotas e `ProtectedRoute` (sessão conferida só ao abrir) · `router/index.jsx` vazio: manter · ver U-12
  - Origem no legado: `src/main.jsx`, `src/App.jsx`
  - Critério de pronto: P6c §1
  - Confiança: 🟢

- [ ] T-02, `services/api.js`, `ApiError` e eventos
  - Origem no legado: `src/services/api.js:1, 39-47`
  - Critério de pronto: `data-dictionary.md` §16
  - Confiança: 🟢

- [ ] T-03, `todayIso()` em `?today=` · chamadas sem `?today=`: manter · ver U-09
  - Origem no legado: `src/services/api.js` 🟡 (local exato não registrado)
  - Critério de pronto: P6c §1; U-09
  - Confiança: 🟢

- [ ] T-04, Service worker e manifesto · versões divergentes: manter · ver AR-08
  - Origem no legado: `public/sw.js`
  - Critério de pronto: ADR-013; `data-dictionary.md` §16
  - Confiança: 🟢

- [ ] T-05, Telas Início, Treinos, Desempenho, Perfil, Glossário, Pagamentos (texto fixo) · ver U-13
  - Origem no legado: `src/Pages/*` e componentes de P6c §2
  - Critério de pronto: tabela de P6c §2
  - Confiança: 🟢

- [ ] T-06, Recalcular no front fase atual, volume, intensidades, bloqueio do Específico · manter · ver AR-04
  - Origem no legado: `src/utils/periodization.js:66`, `Volume`, `Intensity`, `specificBlocker`, `src/utils/race.js`
  - Critério de pronto: AR-04
  - Confiança: 🟢

## Tarefas de Teste

- [ ] TT-01, Rota protegida sem sessão redireciona ao login
- [ ] TT-02, Sem internet: tela do cache, API falha com status 0
- [ ] TT-03, Hoje não há teste de tela (AR-07); qualquer teste aqui é novo

## Ordem Sugerida

1. T-01, T-02, T-03 → T-05 → T-06; T-04 por último.

## Lacunas Pendentes (🔴)

L-45, L-46 (ver `questions.md`) · L-40 (`conta-e-autenticacao/`).
