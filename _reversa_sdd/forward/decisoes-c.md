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
