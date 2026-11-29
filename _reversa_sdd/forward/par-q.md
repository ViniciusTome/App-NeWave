# Forward · Maioridade e PAR-Q (DEC-L37)

> Pré-requisito da Periodização A-T-R (o +10" do A1 vale para "sim" no PAR-Q, DEC-L20 L20.8 item 1).
> Fonte: `decisions.md` (DEC-L37; DV-22). Conferido no código em 2026-11-29.

## Como estava (conferido)

- `users.birth_date` guardado e editável no Perfil.
- Sem declaração de maioridade, sem PAR-Q, sem lembrete anual e sem o bloqueio de velocidade do avançado com "sim".

## Requisitos

- **P1 (item 1):** a idade não influencia o treino. A data de nascimento sai do Perfil, e as que já estavam guardadas são apagadas.
- **P2 (item 2):** só maiores de 18, com a caixa "Declaro ter 18 anos ou mais" no cadastro. Vale também para conta nova criada pelo Google.
- **P3 (item 4):** PAR-Q **só para o objetivo competição**.
  - É respondido de novo **a cada ano**, com **lembrete anual** de avaliação médica, contado da última resposta.
  - Qualquer "sim" leva à recomendação de procurar o médico (iniciante e intermediário: só isso).
- **P4 (item 4):** **avançado começando agora** com algum "sim" fica sem velocidade no início da 1ª periodização, liberada aos poucos.
- **P5 (item 5, LGPD):** o app guarda só **se houve algum "sim"** e a **data da resposta**, nunca cada resposta, e mostra um aviso de consentimento na tela.

## Respostas do usuário (2026-11-29)

1. **Perguntas:** o PAR-Q padrão, com 7 perguntas de sim/não.
2. **Velocidade do avançado com "sim" (P4):** semanas 1–2 sem velocidade, semanas 3–4 com metade da velocidade normal, depois normal. Só avança sem nota pesada.

## Plano (um PR por etapa)

| Etapa | Conteúdo | Muda treino/tela? |
|---|---|---|
| 1 | Sem data de nascimento; declaração de 18 anos ou mais no cadastro (senha e Google) (P1, P2) | tela · feita (PR aguardando teste do usuário) |
| 2 | PAR-Q no "Gerar treinos" (competição), anual, com consentimento e recomendação médica; lembrete anual (P3, P5) | tela · feita (mesmo PR) |
| 3 | Velocidade do avançado com "sim" liberada aos poucos (P4) | treino · feita (mesmo PR) |
