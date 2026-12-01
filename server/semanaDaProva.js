// Semana da prova (DEC-C24 a C27, C30, C31). Usuário, 2026-11-30 ("pode aplicar tudo"):
// - véspera (1 dia antes): só soltura leve, volume mínimo, sem velocidade nem intensidade (C25);
// - 2 dias antes: ativação com poucas repetições em ritmo de prova e descanso amplo (C26), ex. da
//   decisão para 200 m: 2 x (2 x 50 m saindo a cada 1'30") com 5 a 6 min entre os blocos;
// - dia da prova: o app não monta treino; mostra o aquecimento da prova (C30) e, com várias
//   provas, o que fazer entre elas (C31).
// O início da semana (mais trabalho específico) e o meio (menos repetições) já vêm da Realização
// (volume caindo treino a treino e o RP do Específico): C27.

const ABREV = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD' }
const NOME = { crawl: 'crawl', costas: 'costas', peito: 'peito', borboleta: 'borboleta', medley: 'medley' }
const arred5 = (s) => Math.max(5, Math.round(s / 5) * 5)
const arred50 = (m) => Math.max(50, Math.round(m / 50) * 50)
// (como o saidaText do gerador: 1'30", 45")
const tempo = (seg) => {
    const s = Math.round(seg)
    return s >= 60 ? `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"` : `${s}"`
}

export const DIA_DA_PROVA = { vespera: 1, ativacao: 2 }

// Que dia especial é este (com prova alvo marcada): 'vespera', 'ativacao', 'prova' ou null
export function diaDaSemanaDaProva(periodizacao, date, daysBetween) {
    if (!periodizacao || periodizacao.semProva || periodizacao.semData || periodizacao.posProva || periodizacao.misto || !periodizacao.fim) return null
    const faltam = daysBetween(date, periodizacao.fim)
    if (faltam === 0) return 'prova'
    if (faltam === DIA_DA_PROVA.vespera) return 'vespera'
    if (faltam === DIA_DA_PROVA.ativacao) return 'ativacao'
    return null
}

// Distância do tiro da ativação: 1/4 da prova, entre 25 e 100 m (200 m -> 50 m, como na decisão)
export const tiroDaAtivacao = (distancia) => Math.min(100, Math.max(25, Math.round(distancia / 4 / 25) * 25))

// Segundos do tiro em ritmo de prova: pela meta; sem meta, pelo ritmo do 400 (um pouco mais forte)
function segundosDoTiro(prova, tiro, pace) {
    if (prova?.metaCentesimos) return (prova.metaCentesimos / 100) * (tiro / prova.distancia)
    return (pace / 100) * tiro * 0.9
}

const parte = (p, metros, minutos, extra = {}) => ({ material: [], nado: 'livre', ...p, metros, minutos: Math.max(1, Math.round(minutos)), ...extra })

// Véspera (C25): só soltura leve. Iniciante 400 m, intermediário 600 m, avançado 800 m (nunca mais
// do que um terço do treino normal)
const soCrawl = (athlete) => ['triatlo', 'maratona_aquatica'].includes(athlete.modalidade)
const variando = (athlete) => (soCrawl(athlete) ? 'de crawl' : 'variando os estilos')

export function treinoDaVespera({ athlete, pace, metrosNormais = Infinity }) {
    const total = Math.min({ iniciante: 400, intermediario: 600, avancado: 800 }[athlete.level] ?? 600, arred50(metrosNormais / 3))
    const porMetro = (pace / 100) * 1.35
    const aquec = arred50(total * 0.4)
    const educ = athlete.level === 'iniciante' ? 100 : 200
    const solto = Math.max(50, total - aquec - educ)
    return [
        parte({ parte: 'aquecimento', titulo: 'Soltura da véspera', texto: `${aquec} m solto, bem leve, ${variando(athlete)}` }, aquec, (aquec * porMetro) / 60),
        parte({ parte: 'solto', titulo: 'Técnica leve', texto: `${educ / (athlete.level === 'iniciante' ? 25 : 50)} x ${athlete.level === 'iniciante' ? 25 : 50} m educativo + nado, leve · D20" de descanso` }, educ, (educ * porMetro) / 60 + 1),
        parte({ parte: 'soltura', titulo: 'Soltura', texto: `${solto} m solto. Amanhã é dia de prova: nada de velocidade nem esforço hoje.`, intensidades: { tipo: 'leve', valores: ['A1'] } }, solto, (solto * porMetro) / 60),
    ]
}

// 2 dias antes (C26): aquecimento, ativação curta em ritmo de prova e soltura. Cabe na aula: em aula
// curta, um bloco só (menos repetições). Sem tempos (sem o 400): descanso no lugar da saída e o ritmo
// pelo % do máximo; quem nada até 100 m sem parar: só ritmo leve (as regras de sempre)
export function treinoDeAtivacao({ athlete, prova, pace, minutosDaAula = Infinity, ritmoSemTempo = null }) {
    const tiro = tiroDaAtivacao(prova.distancia)
    const seg = segundosDoTiro(prova, tiro, pace)
    // saída de ~2,8 vezes o tempo do tiro (32" -> 1'30"), nunca menos de 45"
    const saida = Math.max(45, arred5(seg * 2.8))
    const estilo = ABREV[prova.estilo] ?? 'CR'
    const porMetro = (pace / 100) * 1.35
    const leve = ['ate_50', '50_100', '100_200'].includes(athlete.continuousDistance)
    const semTempo = !athlete.time400?.hundredths
    // (sem tempos: o ritmo por extenso, com o % do máximo, como no resto do app: `ritmoSemTempo`)
    const ritmo = semTempo ? ritmoSemTempo?.(leve ? 'A1' : 'A2') ?? (leve ? 'ritmo leve' : 'ritmo moderado')
        : leve ? 'ritmo leve, sentindo a prova'
        : prova.metaCentesimos ? `RP (~${tempo(seg)} cada ${tiro} m)` : 'ritmo de prova'
    const fim = semTempo ? `D${tempo(Math.max(30, arred5(saida - seg)))} de descanso` : `a/c ${tempo(saida)}`
    const solto = 200
    const minutos = (aq, reps, blocos) => (aq * porMetro) / 60 + (reps * blocos * saida + (blocos - 1) * 300) / 60 + (solto * porMetro) / 60 + 2
    let aquec = { iniciante: 300, intermediario: 400, avancado: 500 }[athlete.level] ?? 400
    let blocos = 2
    let reps = 2
    if (minutos(aquec, reps, blocos) > minutosDaAula) aquec = 200
    if (minutos(aquec, reps, blocos) > minutosDaAula) {
        blocos = 1
        reps = 3
    }
    if (minutos(aquec, reps, blocos) > minutosDaAula) reps = 2
    const serie = blocos > 1 ? `(2x) ${reps} x ${tiro} m · c/5' de intervalo\n${ritmo} · ${estilo} · ${fim}` : `${reps} x ${tiro} m · ${ritmo} · ${estilo} · ${fim}`
    return [
        parte({ parte: 'aquecimento', titulo: 'Aquecimento', texto: `${aquec} m solto, ${variando(athlete)}, com 4 x 25 m progressivo no final` }, aquec, (aquec * porMetro) / 60),
        parte({
            parte: 'principal', titulo: `Ativação da prova · ${prova.distancia} m ${NOME[prova.estilo] ?? 'crawl'}`,
            texto: `${serie}\nPoucas repetições, bem soltas: é só para acordar o ritmo da prova.`,
            intensidades: { tipo: 'RP', valores: [leve ? 'A1' : 'A2'] }, ativacao: true,
        }, reps * blocos * tiro, (reps * blocos * saida + (blocos - 1) * 300) / 60),
        parte({ parte: 'soltura', titulo: 'Soltura', texto: `${solto} m solto` }, solto, (solto * porMetro) / 60),
    ]
}

// Aquecimento do dia da prova (C30), pela distância, modalidade e nível; com várias provas, o que
// fazer entre elas (C31). O app não pede horários.
export function aquecimentoDaProva({ level, provas, modalidade, pace }) {
    const principal = provas[0]
    if (!principal) return null
    const aguas = ['maratona_aquatica', 'triatlo'].includes(modalidade)
    const nivel = level ?? 'intermediario'
    const solto = { iniciante: 200, intermediario: 300, avancado: 400 }[nivel] ?? 300
    const curta = principal.distancia <= 100
    const tiro = tiroDaAtivacao(principal.distancia)
    const seg = segundosDoTiro(principal, tiro, pace ?? 90)
    const estilo = NOME[principal.estilo] ?? 'crawl'
    const passos = aguas
        ? [
            '10 a 15 min de nado leve (na água da prova, se for liberado; se não, aquecimento fora da água: braços, ombros e elástico)',
            '3 a 4 acelerações de 15 a 20 braçadas, voltando leve',
            'Treine a saída e a olhada para a boia',
        ]
        : [
            `${solto} m solto, variando os estilos`,
            `4 x 25 m educativo + nado de ${estilo}`,
            `4 x 25 m progressivo (devagar → forte), descanso de 20"`,
            `${curta ? '2 x 25 m' : `2 x ${tiro} m`} no ritmo da prova${principal.metaCentesimos ? ` (~${tempo(curta ? seg * (25 / tiro) : seg)})` : ''}, descanso de 1'`,
            ...(curta ? ['2 saídas do bloco (ou da borda) com 10 a 15 m forte'] : []),
            '100 a 200 m bem solto',
        ]
    return {
        prova: `${principal.distancia} m ${estilo}`,
        passos,
        observacao: 'Termine o aquecimento de 15 a 30 minutos antes da prova e fique aquecido (agasalho). Nada de esforço máximo no aquecimento.',
        entreProvas: provas.length > 1
            ? 'Várias provas no dia: depois de cada uma, 200 a 400 m solto (se houver piscina de soltura) e descanso. Se o intervalo até a próxima for longo, faça uma ativação leve antes dela (elástico ou alguns tiros curtos).'
            : null,
    }
}
