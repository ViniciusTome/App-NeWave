# Forward · Readaptação (DEC-L21)

> Pré-requisito da Periodização A-T-R (o +10" do A1 vale em toda Acumulação de quem está em readaptação,
> DEC-L20 L20.8 item 3). Fonte: `decisions.md` (DEC-L21; DEC-C35, C36, C63, C66, C67; DEC-L15 · L15.10 item 5;
> DV-47 a DV-49). Conferido no código em 2026-11-29.

## Como está hoje (conferido)

- Anamnese "Ficou parado recentemente?": não, menos de 1 mês, 1 a 3 meses, 4 a 6 meses, mais de 6 meses (e a antiga "1 a 6 meses").
- Só "mais de 6 meses" muda algo: desce um subnível e marca "em readaptação". Isso **não acaba sozinho**: só termina se o atleta editar a anamnese.
- A resposta **não tem data**.
- Avançado voltando de parada: a borboleta da principal fica rara por 30 ou 60 dias contados do 1º treino no app (`regras.borboleta.voltandoDaParada`).
- Faltas: mais de 14 dias sem treinar guardam `athlete_profiles.readaptation_trigger_date` (Carga e regeneração, Etapa 3), sem efeito ainda.

## Requisitos

- **RA1 · Faixas (item 1):** a anamnese pergunta:

  | Parado há | Efeito |
  |---|---|
  | não parei / menos de 1 mês | nenhum |
  | 1 a 3 meses / 4 a 6 meses | readaptação |
  | 6 meses a 1 ano | readaptação + **−1 subnível** |
  | 1 a 2 anos / mais de 2 anos | readaptação + **−2 subníveis** |

  Piso no Iniciante 1. Ex.: Avançado 2 parado 18 meses → Intermediário 3. A resposta antiga "mais de 6 meses" vale como "6 meses a 1 ano" e "1 a 6 meses" como "1 a 3 meses".
- **RA2 · Data (item 2):** o app guarda a **data da resposta**. A readaptação conta do **primeiro treino depois da volta**.
- **RA3 · Fim (item 3, DEC-C67):** a cada treino concluído com nota, o app confere se a readaptação terminou: o atleta "sustenta a carga do nível em vários treinos seguidos".
  - Terminou: os +10" saem a partir do treino seguinte (quando a periodização os tiver).
  - O atleta deixa de aparecer "em readaptação".
  - O subnível perdido **não** volta sozinho (item 4: volta por teste; pelos indicadores, quando tiverem números).
- **RA4 · Pelas faltas (item 3, DEC-C36):** mais de 2 semanas sem continuidade também colocam o atleta em readaptação, sem descer subnível.
- **RA5 · Estilos na volta (item 5, L15.10 item 5):** quem volta de **1 mês ou mais** tem borboleta, costas e peito começando em 25 m (iniciante) ou 50 m (intermediário/avançado), subindo aos poucos até a distância da série.
  - Teto da borboleta: 50 m (iniciante), 100 m (intermediário), 200 m (avançado e Elite).
  - Substitui a regra atual da borboleta do avançado (30/60 dias).

## Respostas do usuário (2026-11-29)

1. **Fim da readaptação (RA3):** **3 treinos seguidos** concluídos com nota abaixo do "pesado" do nível (8; avançado 9), sem falta entre eles.
2. **Subida dos estilos na volta (RA5):** um passo **a cada 2 semanas** de treino sem nota pesada. Ajustado pelo usuário:
   - **Intermediário e avançado:** semanas 1–2 até 50 m, 3–4 até 75 m, 5–6 até 100 m, 7–8 até 200 m, depois livre (borboleta no teto: 100 m intermediário, 200 m avançado).
   - **Borboleta acima de 100 m só para quem tem prova de borboleta** (usuário, 2026-11-29; anotado também na DEC-L15 · L15.10 item 5).
   - **Iniciante:** borboleta 25 m nas 4 primeiras semanas e 50 m nas 4 seguintes (o teto); costas e peito 25, 50, 75, 100 e 200 m.

## Plano (um PR por etapa)

| Etapa | Conteúdo | Muda treino/tela? |
|---|---|---|
| 1 | Faixas novas na anamnese, −1/−2 subníveis, data da resposta (RA1, RA2) | treino e tela · feita |
| 2 | Estado da readaptação: início no 1º treino depois da volta, fim conferido pelos treinos, gatilho pelas faltas (RA2 a RA4) | tela · feita |
| 3 | Estilos na volta (RA5) | treino · feita (PR aguardando teste do usuário) |
