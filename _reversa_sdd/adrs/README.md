# ADRs retroativos

> Detetive (Reversa) · 2026-11-27 · nível **completo**
>
> **Sem Git:** o projeto não tem histórico de commits. Estes ADRs foram reconstruídos **só** pelo código, pelos comentários, pelo `README.md` e pelos `LEIAME.md`.
>
> **Regras deste registro (orientação do usuário):**
> - A **decisão** é o que o código faz (🟢 quando confirmada pela leitura).
> - O **motivo** só aparece quando está **escrito** no código ou na documentação, com a citação. Quando não há texto, o motivo fica 🔴 **"não declarado"**. Nenhuma justificativa foi inventada.
> - As **consequências** apenas apontam para os achados já registrados. Não há juízo sobre a decisão ter sido boa ou ruim.
> - Status de todos: **em vigor no código** (retroativo). Nenhum ADR propõe mudança.

| # | Decisão observada | Motivo declarado? |
|---|---|---|
| [001](001-backend-node-sem-dependencias.md) | Backend em Node puro, sem dependências | 🔴 não declarado |
| [002](002-sqlite-nativo-e-migracoes-no-boot.md) | SQLite nativo e migrações a cada subida | 🔴 não declarado |
| [003](003-sessao-opaca-e-nao-revelar-contas.md) | Sessão por cookie opaco com hash; não revelar quem tem conta | 🟢 declarado |
| [004](004-regras-e-catalogos-em-json-validados.md) | Regras e catálogos em JSON, validados ao subir | 🟢 declarado (parcial) |
| [005](005-valores-provisorios-do-gerador.md) | Valores provisórios do autor, a trocar pelos do treinador | 🟢 declarado |
| [006](006-tempo-da-aula-como-unidade-de-volume.md) | O tempo da aula controla o volume | 🔴 não declarado |
| [007](007-periodizacao-ancorada-na-preparacao.md) | Periodização ancorada na preparação; uma preparação por geração | 🟡 parcial (o quê, não o porquê) |
| [008](008-regenerar-em-vez-de-ajustar.md) | Regenerar tudo em vez de ajustar só o necessário | 🔴 não declarado |
| [009](009-plano-interno-escondido.md) | Plano interno no banco, escondido do atleta | 🔴 não declarado |
| [010](010-hoje-vem-do-aparelho.md) | O "hoje" vem do aparelho | 🟢 declarado |
| [011](011-email-adiado.md) | Email adiado: só o mailer de console | 🟢 declarado (como pendência) |
| [012](012-login-google-e-ligacao-por-email.md) | Google verificado à mão; ligação por email | 🟡 parcial |
| [013](013-pwa-sem-cache-da-api.md) | PWA com a API fora do cache | 🟢 declarado |
| [014](014-sorteio-aleatorio.md) | Sorteio com `Math.random`, injetável nos testes | 🔴 não declarado |
| [015](015-bibliotecas-especializadas-sobre-o-geral.md) | Específico, Saúde e Técnica aplicados sobre o Geral | 🔴 não declarado |
