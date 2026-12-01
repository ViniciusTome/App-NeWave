# Forward · DEC-C que faltavam (conferência de 2026-11-30)

> O usuário pediu para aplicar todas ("pode começar aplicando tudo; se precisar de mim, pergunta").
> Das 116 DEC-C: 58 feitas, 20 em parte, 33 não feitas, 3 a conferir; C103 e C113 são a DV-06.

## Tema 1 · Semana da prova (C24 a C27, C30 a C32) · feito

- **Véspera (C25):** só soltura leve (400/600/800 m por nível, no máximo 1/3 do treino normal), sem velocidade nem principal.
- **2 dias antes (C26, C24):** ativação: aquecimento, (2x) 2 x tiro em ritmo de prova com 5' entre os blocos, soltura.
  - Tiro = 1/4 da prova, entre 25 e 100 m (200 m → 50 m); saída ≈ 2,8 × o tempo do tiro (32" → 1'30").
  - Aula curta: um bloco só. Sem tempos: descanso e ritmo pelo % do máximo. Quem nada até 200 m sem parar: ritmo leve.
- **Estrutura da semana (C27):** início e meio já vinham da Realização (volume caindo e RP); com a ativação e a véspera, fica completa.
- **Dia da prova (C30, C31):** sem treino. No Início, de 2 dias antes até o dia, o card "Aquecimento da prova" (pela distância, modalidade, nível e meta); com várias provas, o que fazer entre elas. Águas abertas e triatlo: aquecimento próprio.
- **Simulação (C32):** botão no Perfil ("Pedir uma simulação"): 1 x distância da prova, ritmo confortável, não é teste. No máximo 2 por preparação; só para quem nada a distância sem parar; entra no próximo treino da Transição ou da Realização até 3 dias antes da prova, no lugar da principal, sem somar metros.
- Código: `server/semanaDaProva.js`; `generator.js` (dia da prova fora das datas); `POST /api/preparations/current/simulation`.

## Tema 2 · Saúde, doença e dor (C34, C64 a C66) · feito

- **Relato:** no Início, "Não está bem? Conte aqui": o que sente (resfriado sem febre, dor leve, outro leve; febre, dor forte, suspeita de lesão, outro preocupante), onde (opcional) e observação.
- **Leve (C64):** os 2 próximos treinos um degrau mais leves. Perto da prova (até 7 dias): treino normal, com aviso.
- **Importante (C34, C64):** card vermelho: melhor não treinar e procurar avaliação profissional; os treinos dos próximos 14 dias ficam só A1 e sem velocidade.
  - "Quero treinar mesmo assim": fica registrado, o alerta não se repete e o treino continua leve (a recusa não é sinal de que está apto).
  - O app nunca cancela a prova: "competir é decisão sua".
- **Volta (C66):** "Já estou bem" → os 3 próximos treinos um degrau mais leves; sintoma de novo até 14 dias depois volta como importante, com aviso.
- **Histórico (C65):** os relatos ficam guardados; o mesmo tipo (ou o mesmo local) 2 vezes em 90 dias é recorrente e o app recomenda investigar.
- Configuração: `series/regras.json → saudeDoAtleta`. Código: `athlete.js` (healthState, applyHealthRestrictions), `/api/health`.
