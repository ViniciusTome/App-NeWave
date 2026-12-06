# Forward · Testes de 50/100/200/400 m nos ritmos (DEC-L32 + pré-requisitos DEC-L25 e DEC-L26)

> Requisitos e plano para o usuário aprovar. Fonte: `decisions.md` (DEC-L32, DEC-L25, DEC-L26; DV-59, DV-60, DV-16, DV-17).
> Conferido no código atual em 2026-11-30 (`swimming.js → TEST_DISTANCES`, `generator.js → bestTimeFor, timeTable`).

## Como está hoje (conferido)

- **Testes aceitos:** 25, 50, 100, 200, 400, 800 e 1.500 m. Só o de 400 m entra nos ritmos.
- **A1/A2/A3:** sempre pela tabela do 400 (A1 = 400 ÷ 4; A2 −2"; A3 −4").
  - A tabela de percentuais só estima o melhor tempo (AC e velocidade).
  - Não existe escada de degraus.
- **AC:** uma escada única para todas as distâncias.
- **Teste novo:** não é comparado com o esperado.

## Requisitos

- **R1 (L32.3):** só 50, 100, 200 e 400 m no registro (saem 25, 800 e 1.500).
- **R2 (L25.4, L25.5, L25.7, L32.1):** com teste de 50, 100 ou 200 m (melhor tempo até 3:00), A1/A2/A3 saem da tabela de percentuais:
  - fórmula: tempo = melhor × (1 + (100 − %) ÷ 100);
  - degraus (A1/A2/A3):
    - 0: 60/65/70;
    - 1: 65/70/75;
    - 2: 70/75/80;
    - 3: 75/80/85;
  - degrau inicial: 1 no iniciante e 2 no intermediário e no avançado;
  - teste novo ou nível novo: volta ao degrau inicial;
  - séries aeróbicas: usam o 400 m (400 ÷ 4) quando houver.
- **R3 (L32.2):** distâncias sem teste estimadas pelo teste real mais próximo (tabela da decisão, avançado × iniciante/intermediário). Do 400 não se estima para baixo.
- **R4 (L26):** AC pela distância:
  - base no teste da distância (ou estimado);
  - escada: 50 → 5 · 100 → 10, 5 · 200 → 20, 15, 10, 5 · 400 → 30, 20, 10 (só avançado);
  - sem repetir degrau.
- **R5 (L25.6):** mudança de degrau, um por vez, pelos indicadores em vários treinos.
- **R6 (L32.4):** discrepância do teste em relação ao esperado:
  - competição: 3,3%;
  - outros objetivos: 5%;
  - acima do limite: revisão progressiva da carga.

## Plano (um PR por etapa)

| Etapa | Conteúdo | DV |
|---|---|---|
| 1 | Registro só com 50/100/200/400 (R1) | DV-59 (parte) · feita |
| 2 | Estimativa entre distâncias (R3) e ritmos pela tabela de percentuais com o degrau inicial (R2) | DV-59, DV-16 |
| 3 | AC pela distância (R4) | DV-17 · feita (PR #52; o "AC como A3" pelo tempo do A3 do atleta espera a Etapa 2b) |
| 4 | Mudança de degrau (R5) e discrepância do teste (R6) | DV-16 (parte), DV-60 · feita (PR #53) |
| 5 | Fechamento | feita (2026-11-30); a Etapa 2b fica pendente |

## Perguntas ao usuário

1. **Testes antigos de 25, 800 e 1.500 m já registrados:** proposta: continuam aparecendo no histórico, mas não entram nos ritmos; só não dá mais para registrar novos.
2. **Teste em outro estilo (costas, peito...):** proposta: os ritmos só usam testes de crawl; os outros estilos continuam usando o fator do estilo (+35%).
3. **Mudança de degrau (R5):** proposta:
   - sobe 1 degrau com **6 treinos seguidos com nota até 5** (leve) e sem falta;
   - desce 1 com **3 treinos seguidos pesados** (a mesma regra de hoje, que já reduz a carga).
4. **Discrepância (R6):** o que é o "esperado"? Proposta:
   - é o tempo estimado do teste a partir do teste anterior;
   - fora do limite, o app mostra um aviso ao atleta;
   - se o teste veio **mais lento**, a carga da principal cai 5% por treino até a nota voltar ao normal;
   - se veio **mais rápido**, só os ritmos se atualizam (já acontece pelo teste novo).

## Respostas do usuário (2026-11-30)

- **Estilos:**
  - com teste do próprio estilo, os ritmos saem da mesma tabela de percentuais e do mesmo degrau, com o tempo do estilo;
  - sem teste do estilo: crawl **+30%** (antes +35%).
- **Degrau sobe:** com **4 treinos seguidos com nota 6 ou abaixo**.
- **Degrau desce:** com 3 treinos seguidos pesados (a regra de hoje).
- **Acima de 3:00:** a mesma fórmula da tabela, com os mesmos degraus.
- **Testes de 800 e 1.500 m:** saem do registro por enquanto.
- **Teste fora do esperado:** um teste sozinho não muda a carga (pode ter sido um dia ruim, um mal-estar, uma largada forte demais). Só pesa quando confirma o que as notas (PSE) já vinham mostrando: treinos pesados.
- **Teste de 25 m:** também sai do registro.
- **Teste fora do esperado (aprovado):**
  - teste mais lento que o limite (3,3% ou 5%) **e** pelo menos 2 dos últimos 4 treinos com nota pesada: a carga cai 5% por treino até as notas voltarem ao normal;
  - teste mais lento com notas normais: só fica registrado (os ritmos se atualizam pelo teste novo).
- **Ajustes do feedback (2026-11-30):**
  - o motivo é perguntado a partir da nota 8; no avançado, a partir da 9;
  - nota 10 num treino forte ou de teste não conta como falha.

## ⚠️ Pendência obrigatória (2026-11-30)

As DEC-L32 e DEC-L25 se completam:
- **séries aeróbicas:** usam o 400 m;
- **séries com AC:** usam o teste da distância do tiro, pela tabela de degraus.

Para aplicar isso, cada série da biblioteca precisa ter o seu **tipo** marcado (aeróbica, resistência, velocidade, muscular...). O treinador pediu para deixar para depois, **mas obrigatoriamente antes de terminar o app**. Ver o aviso no topo de `docs/PENDENCIAS.md`.

- **Etapa 2a:** estimativa entre distâncias para quem não tem o 400 (o 400 estimado a partir do 200, do 100 ou do 50); testes dos estilos; crawl +30%. · feita
- **Etapa 2b (depois da marcação):** tabela de degraus nas séries de AC/velocidade. · feita (v0.7.4, usuário, 2026-12-06):
  - só as séries do **tipo velocidade** (as de resistência e as aeróbicas continuam pelo 400);
  - só as repetições de **50, 100 e 200 m** (25, 75, 150, 300... continuam pela tabela do 400);
  - A1/A2/A3 (e NEG/POS, que saem do A2) = melhor tempo da distância × (1 + (100 − %) ÷ 100), no degrau atual;
  - melhor tempo: o teste de crawl da distância (na piscina do treino); sem ele, estimado pelo teste curto mais
    próximo (do 400 não se estima para baixo); sem nenhum teste curto, fica a tabela do 400;
  - o AC não muda (já era pela distância, R4).
- **AC nos 100 m:** 15, 10 e 5 (o 15 liberado pelo usuário; antes só na progressão por material).
- **Degrau** (2026-11-30): recomeça no inicial também na mudança de nível e na volta de uma parada.
- **Volta ao subnível de antes da parada** (pedido do usuário, 2026-11-30; complementa a DEC-L21 item 4): quem caiu por parada volta pelos treinos.
  - Período bom (sem nota pesada e sem falta): +1 subnível.
  - Período com todas as notas fáceis (até 3): +2 subníveis.
  - Período: 1 semana para quem treina 4x ou mais; 2 semanas com 3x; 3 semanas com 1 a 2x.
  - O limite é o subnível de antes da parada.

- **Estimativa entre distâncias por nível (usuário, 2026-12-01):** subir = tempo × 2 + acréscimo.
  - Elite: +5 (100), +10 (200), +20 (400) (a tabela que era do avançado).
  - Avançado: +10, +10, +20.
  - Intermediário 3: +10, +20, +30.
  - Os outros: +10, +20, +40.
  - Ex.: 50 em 28" → Elite 1'01", 2'12", 4'44"; avançado 1'06", 2'22", 5'04".
  - Achado do teste: a tabela de tempos só tem o AC para os 400 m (400 + 30"); A1, A2 e A3 de 400 saem iguais. A decidir com o usuário.
