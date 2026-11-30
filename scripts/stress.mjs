// Teste de estresse do gerador de treinos.
// Cria centenas de perfis de atleta (iniciante, intermediário e avançado, com e sem
// tempo, com e sem prova, piscinas, materiais, estilos, dias e tempos de aula
// diferentes), gera a periodização inteira de cada um e confere as regras do
// treinador treino a treino.
//
// Uso:  node scripts/stress.mjs [quantidade de perfis] [semente]
//       ex.: node scripts/stress.mjs 600 7
import { computeLevel } from '../server/athlete.js'
import { feedbackAdjustment, generateTrainings, planStages, prepareAthlete, refreshTimes, testSeriesDistance, trainingDates } from '../server/generator.js'
import { loadLibrary } from '../server/series/index.js'
import { loadRules } from '../server/series/regras.js'
import { chanceNaFase, loadTecnica } from '../server/tecnica/index.js'
import { loadSaude } from '../server/saude/index.js'
import { DISTANCIAS_NA_PISCINA, limiteDaProva, volumeMaximoEmRP, loadEspecifico, podeUsarEspecifico, ritmoDeProva, tempoText } from '../server/especifico/index.js'

const rules = loadRules()
const library = loadLibrary()
const serieById = new Map(Object.values(library).flat().map((s) => [s.id, s]))
const QUANTOS = Number(process.argv[2] ?? 600)
let semente = Number(process.argv[3] ?? 7)

// ---------- Sorteio que se repete ----------
const random = () => {
    semente = (semente + 0x6d2b79f5) | 0
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const um = (lista) => lista[Math.floor(random() * lista.length)]
const alguns = (lista, min = 0) => {
    const escolhidos = lista.filter(() => random() < 0.5)
    return escolhidos.length >= min ? escolhidos : lista.slice(0, min)
}

// ---------- Perfis ----------
const SEM_PARAR = { ate_50: 50, '50_100': 50, '100_200': 100, '200_400': 200, '400_1000': 400, '1000_2000': 1000, mais_2000: 2000 }
const HOJE = '2026-11-23'
const addDays = (iso, n) => {
    const d = new Date(`${iso}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return d.toISOString().slice(0, 10)
}
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

function perfil(i) {
    const continuousDistance = um(Object.keys(SEM_PARAR))
    const strokes = ['crawl', ...alguns(['costas', 'peito', 'borboleta'])]
    const time400 = random() < 0.65 ? { hundredths: Math.round((4.5 + random() * 6) * 6000), source: um(['teste', 'informado']) } : null
    const anamnese = {
        swimmingSince: um(['menos_6m', '6m_2a', '2a_5a', 'mais_5a']),
        recentBreak: um(['nao', 'nao', 'menos_1m', '1_3m', '4_6m', 'mais_6m']),
        continuousDistance,
        strokes,
        bestStroke: strokes.length > 1 ? um(strokes) : null,
        trainingDays: um([[1, 4], [1, 3, 5], [1, 2, 4, 5], [1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]]),
        sessionMinutes: um([30, 40, 45, 60, 75, 90, 120]),
        poolLength: um([25, 25, 50]),
        equipment: alguns(['pe_de_pato', 'palmar', 'prancha', 'pull_buoy', 'snorkel', 'paraquedas']),
    }
    const { level, recemIntermediario } = computeLevel(anamnese, time400)
    // Preparação: sem prova (8 semanas, A-T-R) ou com prova a 20 dias até 8 meses
    const comProva = random() < 0.7
    const dias = um([20, 30, 45, 60, 84, 100, 120, 150, 180, 240])
    const fim = comProva ? addDays(HOJE, dias) : addDays(HOJE, rules.periodizacao.semanasSemProva * 7 - 1)
    const provas = comProva && random() < 0.4 ? [addDays(HOJE, Math.floor(dias / 2))] : []
    const evento = comProva ? um(['200 m livre', '400 m livre', '1,5 km', '100 m peito']) : ''
    // Provas da competição alvo (metade das vezes cadastradas com a distância)
    const provasDaCompeticao = comProva && random() < 0.5 ? [{ distancia: um([100, 200, 400, 750, 1500, 3000]), estilo: 'crawl' }] : []
    return {
        nome: `atleta ${i + 1}`,
        athlete: { ...anamnese, level, recemIntermediario, time400, provas: provasDaCompeticao, modalidade: comProva ? um(['triatlo', 'piscina_25', 'piscina_50', 'maratona_aquatica']) : null },
        periodizacao: {
            inicio: HOJE, fim, provas, semProva: !comProva,
            testeNaTransicao: Boolean(time400) && random() < 0.6, evento,
        },
        inicioDosTreinos: um([HOJE, addDays(HOJE, -40)]),
    }
}

// ---------- Regras conferidas ----------
const contaTecnica = { treino: { com: 0, total: 0 }, metade: { com: 0, total: 0 } }
const tecnicaDoStress = loadTecnica()
const tecnicaPorId = new Map(tecnicaDoStress.itens.map((i) => [i.id, i]))
const regras = new Map() // nome -> { conferidas, falhas: [] }
const contaBorboleta = { linhas: 0, palmarBoia: 0 }
function confere(nome, ok, exemplo) {
    if (!regras.has(nome)) regras.set(nome, { conferidas: 0, falhas: [] })
    const r = regras.get(nome)
    r.conferidas++
    if (!ok && r.falhas.length < 5) r.falhas.push(exemplo())
    if (!ok) r.total = (r.total ?? 0) + 1
}

const etapas = rules.periodizacao.etapas
const ehLeve = (a) => SEM_PARAR[a.continuousDistance] <= rules.quemNadaPouco.paraQuemNadaAte
const noCondicionamento = (a) => SEM_PARAR[a.continuousDistance] < rules.condicionamento.paraQuemNadaMenosDe
const maiorRepeticao = (p) => {
    const reps = [...(p.serieTexto ?? '').matchAll(/x (\d+)/g)].map((m) => Number(m[1]))
    return reps.length ? Math.max(...reps) : serieById.get(p.serieId)?.maiorDistancia ?? 0
}
// Ordem de cada linha da principal: como nada · intensidade · estilo · tempo
const ordemDaLinha = (l) => {
    const pos = (re) => { const m = re.exec(l); return m ? m.index : -1 }
    const posicoes = [
        pos(/(?:^|: | · )(NAD|c\/(?:PÉ|PALM|BOIA|SNK|PARA)[^·]*)(?= ·|$)/),
        pos(/ · (A[123]|\([^)]*\)|ritmo (leve|moderado|forte)[^·]*)(?= ·|$)/),
        pos(/ · (CR|CO|PE|BO|MD|ME)\b/),
        pos(/ · (\d+ )?(a\/c \d|D\d+"( a \d+")? de descanso)/),
    ].filter((p) => p >= 0)
    return posicoes.every((p, i) => i === 0 || p > posicoes[i - 1])
}
const linhasDeSerie = (texto) => texto.split('\n').filter((l) => /^\d+ª série:/.test(l))
const materialDaLinha = (l) => (l.match(/(NAD|c\/[A-ZÉ+ ]+?)(?= ·|$)/) ?? [''])[0].trim()

function confereAtleta({ nome, athlete, periodizacao, inicioDosTreinos }) {
    const t0 = performance.now()
    const treinos = generateTrainings({ rules, library, athlete, today: HOJE, random, periodizacao, inicioDosTreinos })
    const ms = performance.now() - t0
    const a = athlete
    const quem = `${nome} (${a.level}, nada ${a.continuousDistance}, ${a.trainingDays.length}x/sem, ${a.sessionMinutes} min, ${a.time400 ? 'com tempo' : 'sem tempo'})`
    const minutosDoTreino = Math.min(a.sessionMinutes, rules.niveis[a.level].maxMinutosDeTreino ?? Infinity)

    // Datas: todos os dias de treino até o fim, só nos dias da anamnese
    // (com prova alvo, o dia da prova não tem treino: o app mostra o aquecimento da prova, DEC-C30)
    const comProvaAlvo = !periodizacao.semProva && !periodizacao.semData && !periodizacao.posProva && !periodizacao.misto
    const esperadas = trainingDates(HOJE, a.trainingDays, daysBetween(HOJE, periodizacao.fim) + 1).filter((d) => !comProvaAlvo || d !== periodizacao.fim)
    confere('Gera todos os treinos da periodização (até a prova / 8 semanas)', treinos.length === esperadas.length,
        () => `${quem}: ${treinos.length} de ${esperadas.length}`)
    confere('Gera rápido (menos de 1,5 s por atleta)', ms < 1500, () => `${quem}: ${Math.round(ms)} ms`)

    // Séries de teste (o atleta vê "Nado contínuo"): prova mais longa do que nada sem parar ->
    // em todo treino (menos o dia do teste), antes da principal, um passo acima do que nada hoje
    const alvo = Math.max(0, ...(a.provas ?? []).map((p) => p.distancia))
    const ritmo = (a.time400?.hundredths ?? { iniciante: 54000, intermediario: 42000, avancado: 33000 }[a.level]) / 400
    const precisa = !periodizacao.semProva && a.level === 'iniciante' && Boolean(testSeriesDistance(rules, prepareAthlete(rules, a), [], ritmo))
    for (const t of treinos.filter((x) => !x.plano.diaDeTeste)) {
        // Semana da prova (DEC-C25, C26): véspera e ativação não têm nado contínuo nem série normal
        if (t.plano.diaDaProva) {
            confere('Semana da prova: véspera e ativação só 1 e 2 dias antes da prova', daysBetween(t.date, periodizacao.fim) === (t.plano.diaDaProva === 'vespera' ? 1 : 2), () => `${quem}: ${t.date}`)
            if (t.plano.diaDaProva === 'vespera') {
                confere('Véspera: só soltura (sem velocidade e sem principal)', !t.partes.some((p) => ['velocidade', 'principal'].includes(p.parte)), () => `${quem}: ${t.partes.map((p) => p.parte)}`)
            }
            continue
        }
        const i = t.partes.findIndex((p) => p.parte === 'continuo')
        // Peito com pé de pato (nadando): o card diz para fazer a pernada de borboleta ou de crawl;
        // e o pé de pato de peito não existe mais
        for (const p of t.partes) {
            confere('Sem "pé de pato de peito" nos treinos', !/PÉ de peito|pé de pato de peito/.test(p.texto), () => `${quem}: ${p.texto}`)
            if (p.parte === 'perna' || p.parte === 'teste') continue
            const comPePeito = p.texto.split('\n').some((l) => l.includes('c/PÉ') && /\bPE\b/.test(l))
            if (comPePeito) {
                confere('Peito com pé de pato: aviso da pernada de borboleta ou de crawl', p.texto.includes('pernada de borboleta ou de crawl'), () => `${quem}: ${p.texto}`)
            }
        }
        // Triatlo e maratona aquática: aquecimento, velocidade e principal só de crawl
        if (['triatlo', 'maratona_aquatica'].includes(a.modalidade)) {
            for (const p of t.partes.filter((x) => ['aquecimento', 'velocidade', 'principal'].includes(x.parte))) {
                confere('Triatlo e maratona: aquecimento, velocidade e série principal só de crawl',
                    !/\b(CO|PE|BO|MD|ME)\b|estilo|medley|costas|peito|borboleta/.test(p.texto.split('\n').filter((l) => !/^Técnica|^Foco/.test(l)).join(' ').replace(/\d+ x \d+ m · CR: .*/, '')),
                    () => `${quem}: [${p.parte}] ${p.texto}`)
            }
        }
        confere('Nado contínuo só para o iniciante com prova mais longa do que nada sem parar', (i >= 0) === precisa, () => `${quem}: alvo ${alvo} ${t.date}`)
        if (i < 0) continue
        confere('Nado contínuo antes da série principal, até a distância da prova (e o que cabe na aula)', t.partes[i + 1]?.parte === 'principal' &&
            t.partes[i].metros <= alvo && t.plano.serieDeTeste?.distancia === t.partes[i].metros && t.partes[i].minutos <= minutosDoTreino * 0.45 + 1,
        () => `${quem}: ${t.partes.map((p) => `${p.parte}:${p.metros}`).join(' ')}`)
    }

    // Técnica: aquecimento (a partir de 30 min) e solto depois da velocidade (a partir de 45 min);
    // só educativos do nível, com o material e nos estilos do atleta
    for (const t of treinos.filter((x) => !x.plano.diaDeTeste)) {
        // Num lugar só (aquecimento OU solto depois da velocidade); só sai quando o
        // treino passaria do tempo (a série principal tem prioridade)
        const com = (p) => Boolean(p) && /\n(Técnica|Foco do dia)/.test(p.texto)
        const aq = t.partes.find((p) => p.parte === 'aquecimento')
        const solto = t.partes.find((p) => p.parte === 'solto')
        confere('Técnica num lugar só (aquecimento ou solto, nunca nos dois)', !(com(aq) && com(solto)), () => `${quem}: ${aq?.texto}\n${solto?.texto}`)
        // Fase (regra do treinador): iniciante nunca na Realização; intermediário na
        // Acumulação e em metade da Transição; avançado só na Acumulação
        const chance = chanceNaFase(tecnicaDoStress.regras, a.level, t.plano.fase)
        if (chance === 0) {
            confere('Técnica só nas fases do nível (iniciante: fora da Realização; intermediário: Acumulação e metade da Transição; avançado: só Acumulação; recuperação: todos)',
                !com(aq) && !com(solto), () => `${quem}: ${t.date} ${t.plano.fase}`)
        } else if (aq && a.sessionMinutes >= 30) {
            const conta = chance === 1 ? contaTecnica.treino : contaTecnica.metade
            conta.total++
            if (com(aq) || com(solto)) conta.com++
        }
        for (const r of t.plano.tecnica) {
            const item = tecnicaPorId.get(r.id)
            confere('Técnica do nível do atleta (um nível só: só para ele; mais de um ou nenhum: todos)', (item.soPara ? item.soPara.includes(a.level) : !item.niveis || item.niveis.length > 1 || item.niveis[0] === a.level),
                () => `${quem}: ${item.id}`)
            confere('Técnica só com o material que o atleta tem', (item.material ?? []).every((m) => a.equipment.includes(m)), () => `${quem}: ${item.id}`)
            confere('Técnica num estilo que o atleta nada', r.estilo === 'medley' ? ['crawl', 'costas', 'peito', 'borboleta'].every((e) => a.strokes.includes(e)) : a.strokes.includes(r.estilo),
                () => `${quem}: ${item.id} ${r.estilo}`)
        }
    }

    // A3 seguido (regra do treinador): 2 treinos seguidos com A3 só na mesma semana, uma vez
    // por semana, em até 35% das semanas; nunca 3 seguidos (fora quem treina pouco)
    {
        const dispensada = a.trainingDays.length <= rules.recuperacaoDispensada.maxTreinosPorSemana &&
            a.sessionMinutes < rules.recuperacaoDispensada.aulaAbaixoDeMinutos && a.modalidade !== 'triatlo'
        const semanaDe = (iso) => { const ms = Date.parse(`${iso}T12:00:00Z`); return new Date(ms - ((new Date(ms).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10) }
        const a3 = (t) => t.plano.intensidade === 'A3' && !t.plano.diaDeTeste
        const semanas = new Map()
        if (!dispensada) {
            treinos.forEach((t, k) => {
                if (k === 0 || !a3(t) || !a3(treinos[k - 1])) return
                confere('A3 seguido: nunca 3 treinos seguidos', !(k > 1 && a3(treinos[k - 2])), () => `${quem}: ${treinos[k - 2].date}, ${treinos[k - 1].date}, ${t.date}`)
                confere('A3 seguido: só na Transição e na Realização (nunca na Acumulação)', ['transicao', 'realizacao'].includes(t.plano.fase),
                    () => `${quem}: ${t.date} ${t.plano.fase}`)
                confere('A3 seguido: só na mesma semana', semanaDe(treinos[k - 1].date) === semanaDe(t.date), () => `${quem}: ${treinos[k - 1].date} -> ${t.date}`)
                semanas.set(semanaDe(t.date), (semanas.get(semanaDe(t.date)) ?? 0) + 1)
            })
            const total = new Set(treinos.map((t) => semanaDe(t.date))).size
            confere('A3 seguido: no máximo uma vez por semana', [...semanas.values()].every((n) => n <= 1), () => `${quem}: ${JSON.stringify([...semanas])}`)
            confere('A3 seguido: em até 35% das semanas', semanas.size <= Math.floor(0.35 * total), () => `${quem}: ${semanas.size} de ${total} semanas`)
        }
    }

    // Etapas: começa na Acumulação, termina na Realização (6 a 8 dias), recuperação depois da Transição
    const plano = planStages(rules, daysBetween(periodizacao.inicio, periodizacao.fim) + 1, a.level, a.trainingDays.length, periodizacao.semProva, { subnivel: a.subnivel ?? null })
    const nomes = plano.map((p) => p.etapa)
    const total = daysBetween(periodizacao.inicio, periodizacao.fim) + 1
    if (total >= 28) {
        confere('Periodização começa pela Acumulação', etapas[nomes[0]].fase === 'acumulacao', () => `${quem}: ${nomes.join(' ')}`)
        confere('Periodização termina na Realização de 6 a 8 dias', nomes.at(-1) === 'realizacao' && plano.at(-1).dias >= 6 && plano.at(-1).dias <= 8,
            () => `${quem}: ${JSON.stringify(plano.at(-1))}`)
        // DEC-L20: Transição até 21, recuperação até 7, Realização 8 (a Acumulação pode passar de 45 com a sobra, L20.5)
        confere('Etapas dentro dos limites da DEC-L20 (T até 21, Rec até 7, R 8)', plano.every((p) =>
            (etapas[p.etapa].fase !== 'transicao' || p.dias <= 21) && (p.etapa !== 'recuperacao' || p.dias <= 7) && (p.etapa !== 'realizacao' || p.dias === 8)),
            () => `${quem}: ${JSON.stringify(plano)}`)
    }
    if (periodizacao.semProva) {
        confere('Sem prova: periodização padrão A-T-R', nomes.join(' ') === 'acumulacao1 transicao1 realizacao', () => `${quem}: ${nomes.join(' ')}`)
    } else {
        plano.forEach((p, k) => {
            if (etapas[p.etapa].fase !== 'transicao') return
            const antesDaR = plano[k + 1]?.etapa === 'realizacao'
            // (DEC-L20: só depois da Transição de 14 ou 21 dias; nas curtas de 45 a 59 dias, a recuperação pode encolher ou sair)
            const curta = total <= rules.periodizacao.montagem.curtas.padraoAte
            const deveTer = p.dias >= 14 && (!antesDaR || a.trainingDays.length > rules.periodizacao.recuperacaoAntesDaRealizacaoAcimaDe)
            if (curta) return
            confere('Semana de recuperação depois da Transição de 14 ou 21 dias (antes da Realização só acima de 3x/semana)',
                (plano[k + 1]?.etapa === 'recuperacao') === deveTer, () => `${quem}: ${nomes.join(' ')}`)
        })
        // Ciclo do nível: iniciante e intermediário com 2 Acumulações antes de cada Transição (se coube)
        if (a.level !== 'avancado' && nomes.filter((e) => etapas[e].fase === 'transicao').length > 1) {
            const ts = nomes.map((e, k) => (etapas[e].fase === 'transicao' ? k : -1)).filter((k) => k >= 0)
            confere('Iniciante/intermediário: duas Acumulações antes de cada Transição (ciclos completos)',
                ts.every((k) => etapas[nomes[k - 1]]?.fase === 'acumulacao' && etapas[nomes[k - 2]]?.fase === 'acumulacao'),
                () => `${quem}: ${nomes.join(' ')}`)
        }
    }

    let anterior = null
    let testes = 0
    const fatoresR = []
    treinos.forEach((t, i) => {
        const etapa = t.plano.etapa
        const fase = t.plano.fase
        const partes = t.partes
        const ordem = partes.map((p) => p.parte)
        const principais = partes.filter((p) => p.parte === 'principal')
        const ehTeste = ordem.includes('teste')
        if (ehTeste) testes++

        // Plano interno completo
        confere('Plano interno completo (fase, etapa, esforço, volume, material...)',
            ['numero', 'fase', 'etapa', 'intensidade', 'esforcoEsperado', 'metrosPrincipal', 'tipoPrincipal', 'diaDeTeste', 'recuperacao', 'material', 'fatorPrincipal']
                .every((k) => t.plano[k] !== undefined), () => `${quem} ${t.date}: ${JSON.stringify(t.plano)}`)

        // Tempo do treino
        confere('Treino cabe na aula (até 20% a mais; iniciante até 50 min)', t.minutos <= minutosDoTreino * 1.2 + 1,
            () => `${quem} ${t.date}: ${t.minutos} min para ${minutosDoTreino} ${t.partes.map((p) => `${p.parte}:${p.minutos}`).join(" ")}`)
        confere('Treino tem aquecimento e série principal (ou teste)', ordem.includes('aquecimento') && (principais.length > 0 || ehTeste || t.plano.diaDaProva === 'vespera'),
            () => `${quem} ${t.date}: ${ordem.join(', ')}`)

        // Velocidade: com o estilo escrito e nunca 1/1
        for (const v of partes.filter((x) => x.parte === 'velocidade')) {
            confere('Velocidade com o estilo escrito (CR, CO, PE, BO, MD...)', /\b(CR|CO|PE|BO|MD|ME)\b|estilo/.test(v.texto), () => `${quem}: ${v.texto}`)
            confere('Velocidade nunca com 1/1 (descanso de 20" a 30")', !/1\/1/.test(v.texto), () => `${quem}: ${v.texto}`)
        }
        if (a.level === 'iniciante') confere('Iniciante sem velocidade', !ordem.includes('velocidade'), () => `${quem} ${t.date}`)
        if (ehLeve(a)) confere('Quem nada até 100 m: sem velocidade', !ordem.includes('velocidade'), () => `${quem} ${t.date}`)
        if (etapa === 'recuperacao') confere('Semana de recuperação: sem velocidade', !ordem.includes('velocidade'), () => `${quem} ${t.date}`)

        // Teste
        if (ehTeste) {
            confere('Condicionamento (não nada 400 m) nunca faz teste', !noCondicionamento(a), () => `${quem} ${t.date}`)
            if (!a.time400) confere('Sem tempo: teste só depois de 1 mês de treino', daysBetween(inicioDosTreinos, t.date) >= 30, () => `${quem} ${t.date}`)
            else confere('Teste da periodização no começo da Transição', fase === 'transicao', () => `${quem} ${t.date}: ${fase}`)
        }

        for (const p of partes.filter((x) => x.serieId)) {
            const serie = serieById.get(p.serieId)
            // Distância sem parar (com pé de pato, até 75 m)
            const limite = p.material?.includes('pe_de_pato') ? Math.max(SEM_PARAR[a.continuousDistance], 75) : SEM_PARAR[a.continuousDistance]
            confere('Repetições dentro do que o atleta nada sem parar', maiorRepeticao(p) <= limite,
                () => `${quem} ${t.date}: ${p.serieTexto} (aguenta ${limite})`)
            confere('Só material que o atleta tem', (p.material ?? []).every((m) => a.equipment.includes(m)),
                () => `${quem} ${t.date}: ${p.texto.split('\n')[0]}`)
            if (serie) {
                confere('Série fecha na piscina do atleta', serie.piscinas.includes(a.poolLength), () => `${quem}: ${p.serieId}`)
                confere('Estilos exigidos pela série o atleta nada', serie.exige.estilos.every((s) => a.strokes.includes(s)),
                    () => `${quem}: ${p.serieId} ${serie.exige.estilos}`)
            }
        }

        for (const p of t.partes.filter((x) => x.parte === 'perna')) {
            confere('Perna com o estilo escrito (CR, CO, PE, BO, MD)', /\b(CR|CO|PE|BO|MD)\b/.test(p.texto), () => `${quem}: ${p.texto}`)
            const semTroca = p.texto.replace(/\(no lugar do PE[^)]*\)/, '')
            confere('Perna com pé de pato: sem peito nem medley', !/c\/PÉ(?! de)/.test(p.texto) || !/\b(PE|MD)\b/.test(semTroca),
                () => `${quem}: ${p.texto}`)
        }
        for (const p of principais) {
            for (const l of p.texto.split('\n')) {
                confere('Linha da principal na ordem: como nada · intensidade · estilo · tempo', ordemDaLinha(l), () => `${quem}: ${l}`)
                const nados = l.split(' · ').find((x) => x.includes(' | '))?.split(' | ') ?? []
                confere('Troca de estilo dentro da série com "|" (nunca "/" entre estilos)', !/\b(CR|CO|PE|BO|MD|ME) \/ (CR|CO|PE|BO|MD|ME)\b/.test(l),
                    () => `${quem}: ${l}`)
                confere('Estilos misturados: nunca o mesmo estilo seguido (nem duas com borboleta)',
                    nados.every((n, i) => i === 0 || (n !== nados[i - 1] && !(/^BO\b/.test(n) && /^BO\b/.test(nados[i - 1])))),
                    () => `${quem}: ${l}`)
                if (/\bBO\b(?!\/)/.test(l)) {
                    contaBorboleta.linhas++
                    if (/c\/PALM \+ BOIA/.test(l)) contaBorboleta.palmarBoia++
                }
            }
            // Quanto mais perto do 100%, maior o descanso: o AC mais forte nunca tem cd menor
            {
                const comAC = p.texto.split('\n').filter((l) => /^\dª série:.*\((\d+) AC\) · CR · a\/c /.test(l))
                const cdDe = (l) => { const m = /a\/c (?:(\d+)')?(\d+)"/.exec(l); return Number(m[1] ?? 0) * 60 + Number(m[2]) }
                const acDe = (l) => Number(/\((\d+) AC\)/.exec(l)[1])
                const ok = comAC.every((a) => comAC.every((b) => !(acDe(b) < acDe(a)) || cdDe(b) >= cdDe(a)))
                if (comAC.length > 1) confere('AC mais forte nunca com cd menor (descansa mais perto do 100%)', ok, () => `${quem}: ${p.texto}`)
            }
            // O medley sem crawl ("MD (BO, CO, PE)") tem só um trecho de borboleta: não conta
            if (/\bBO\b(?!\/)/.test(p.texto.replace(/\((?:BO|CO|PE)(?:, (?:BO|CO|PE))*\)/g, ''))) {
                const maior = Math.max(...[...(p.serieTexto ?? '').matchAll(/x (\d+)/g)].map((m) => Number(m[1])))
                // Avançado: até 200 m, com pé de pato em toda linha com borboleta (sem prova de borboleta,
                // antes de liberar; regras do usuário). Os outros: até 100 m.
                const linhasComBO = p.texto.split('\n').filter((l) => /\bBO\b(?!\/)/.test(l))
                // (pé de pato na série toda: o "c/PÉ" fica na 1ª linha)
                const peNaSerie = /c\/PÉ/.test(p.texto.split('\n')[0])
                const longaOk = a.level === 'avancado' && maior <= 200 && (peNaSerie || linhasComBO.every((l) => /c\/PÉ/.test(l)))
                confere('Borboleta na principal: até 100 m (avançado até 200 m, com pé de pato)', maior <= 100 || longaOk, () => `${quem}: ${p.texto}`)
            }
            confere('Série principal com o estilo escrito (CR, CO, PE, BO, MD, ME)', /\b(CR|CO|PE|BO|MD|ME)\b|estilo/.test(p.texto),
                () => `${quem} ${t.date}: ${p.texto}`)
            const linhas = linhasDeSerie(p.texto)
            // Material diferente em cada série
            if (linhas.length >= 2 && !serieById.get(p.serieId)?.exige.material.length && !serieById.get(p.serieId)?.materialPorSerie) {
                const mats = linhas.map(materialDaLinha)
                // Exceções sem saída: só um tipo de pé de pato e duas séries seguidas que
                // precisam dele (A3), ou a série de 75 m de quem nada pouco (toda com pé de pato)
                const opcoesComPe = rules.materialEntreAsSeries && a.equipment.includes('pe_de_pato')
                    ? rules.material.principal.opcoes.filter((m) => m.includes('pe_de_pato') && m.every((x) => a.equipment.includes(x))).length : 0
                const forte = (l) => /\bA3\b|ritmo forte/.test(l)
                // (a borboleta longa do avançado também precisa de pé de pato: BO, ou ME quando o melhor estilo é a borboleta)
                const borboletaLonga = (l) => maiorRepeticao(p) > 100 && (/\bBO\b(?!\/)/.test(l) || (a.bestStroke === 'borboleta' && /\bME\b/.test(l)))
                const precisaPe = (l) => forte(l) || borboletaLonga(l)
                const semSaida = (k) => (opcoesComPe <= 1 && precisaPe(linhas[k]) && precisaPe(linhas[k + 1])) ||
                    maiorRepeticao(p) > SEM_PARAR[a.continuousDistance]
                if (mats.every(Boolean)) {
                    confere('(2x), (3x)...: material diferente da série anterior', mats.slice(1).every((m, k) => m !== mats[k] || semSaida(k)),
                        () => `${quem} ${t.date}:\n${p.texto}`)
                }
            }
            // A3 com pé de pato
            if (a.equipment.includes('pe_de_pato')) {
                for (const l of p.texto.split('\n').filter((x) => /\bA3\b|ritmo forte/.test(x))) {
                    const temPe = /PÉ/.test(l) || /PÉ/.test(p.texto.split('\n')[0])
                    confere('A3 sempre com pé de pato', temPe, () => `${quem} ${t.date}:\n${p.texto}`)
                }
            }
            // Quem nada até 100 m: só ritmo leve
            if (ehLeve(a)) {
                confere('Quem nada até 100 m: só ritmo leve', p.intensidades?.valores?.every((v) => v === 'A1'),
                    () => `${quem} ${t.date}: ${p.texto}`)
            }
            // Acumulação: só A1/A2 (o 400 com 30 AC pode)
            if (fase === 'acumulacao' || etapa === 'recuperacao') {
                confere('Acumulação e recuperação: só A1/A2 (sem A3, AC, NEG, POS, final forte)',
                    !/\bA3\b|ritmo forte|(?<!30 )AC\)|\(NEG\)|\(POS\)|NAD x 25 fo/.test(p.texto), () => `${quem} ${t.date} ${etapa}: ${p.texto}`)
            }
            if (etapa === 'recuperacao') {
                confere('Semana de recuperação: só ritmo leve', p.intensidades?.valores?.every((v) => v === 'A1'), () => `${quem} ${t.date}: ${p.texto}`)
            }
            // Sem tempo: nada de cd, A1/A2/A3 ou AC; ritmo com %
            if (!a.time400) {
                confere('Sem tempo: sem cd na principal (descanso no lugar)', !/a\/c \d/.test(p.texto), () => `${quem} ${t.date}: ${p.texto}`)
                confere('Sem tempo: sem A1/A2/A3 escritos (ritmo leve/moderado/forte)', !/\bA[123]\b/.test(p.texto), () => `${quem} ${t.date}: ${p.texto}`)
                confere('Sem tempo: sem AC', !/AC\)/.test(p.texto), () => `${quem} ${t.date}: ${p.texto}`)
                if (/ritmo /.test(p.texto)) confere('Sem tempo: ritmo com o % do máximo', /% do seu máximo/.test(p.texto), () => p.texto)
            }
            // Descanso mínimo para quem nada até 400 m
            if (SEM_PARAR[a.continuousDistance] <= rules.descansoMinimo.paraQuemNadaAte) {
                for (const m of p.texto.matchAll(/D(\d+)" de descanso/g)) {
                    confere('Quem nada até 400 m: descanso de pelo menos 20"', Number(m[1]) >= 20, () => `${quem}: ${p.texto}`)
                }
            }
        }

        // Não repetir a série no treino seguinte (id, como saiu e família)
        if (anterior) {
            const partesSemRepetir = rules.naoRepetirNoTreinoSeguinte.partes
            for (const p of partes.filter((x) => partesSemRepetir.includes(x.parte) && x.serieId)) {
                const antes = anterior.partes.filter((x) => partesSemRepetir.includes(x.parte))
                const repetiu = antes.some((x) => x.serieId === p.serieId || x.serieTexto === p.serieTexto ||
                    (p.serieFamilia && x.serieFamilia === p.serieFamilia))
                confere('Mesma série nunca em treinos seguidos', !repetiu, () => `${quem} ${anterior.date} e ${t.date}: ${p.serieTexto}`)
            }
        }

        // Volumes
        if (fase === 'transicao' && !t.plano.condicionamento) {
            const semProva = !(periodizacao.provas ?? []).some((d) => daysBetween(t.date, d) >= 0 && daysBetween(t.date, d) < 7)
            if (semProva) confere('Transição com 85% do volume da principal', Math.abs(t.plano.fatorPrincipal - 0.85) < 0.011, () => `${quem} ${t.date}: ${t.plano.fatorPrincipal}`)
        }
        if (etapa === 'realizacao' && !t.plano.condicionamento) fatoresR.push(t.plano.fatorPrincipal)

        anterior = t
        void i
    })
    if (fatoresR.length >= 2) {
        confere('Realização: volume caindo treino a treino (85% até 60%)',
            fatoresR.every((f, k) => k === 0 || f <= fatoresR[k - 1]) && fatoresR.at(-1) <= 0.61 && fatoresR[0] <= 0.86,
            () => `${quem}: ${fatoresR.join(', ')}`)
    }
    // Tempo novo (teste de 400 m): os treinos não feitos ganham os tempos sem mudar as séries
    if (!a.time400) {
        const comTempo = { ...a, time400: { hundredths: 36000 } }
        const amostra = treinos.slice(0, 6)
        for (const t of amostra) {
            const novas = refreshTimes(rules, comTempo, t)
            confere('Tempo novo: as mesmas séries, agora com o cd', novas.every((p, k) => p.serieId === t.partes[k].serieId) &&
                novas.filter((p) => p.parte === 'principal').every((p) => !/ritmo (leve|moderado|forte)/.test(p.texto)),
            () => `${quem} ${t.date}`)
        }
    }
    confere('No máximo um teste na periodização (o de quem não tem tempo, ou o da Transição)', testes <= 1, () => `${quem}: ${testes} testes`)
    return { ms, treinos: treinos.length, level: a.level }
}

// ---------- Feedback ----------
function confereFeedback() {
    const base = { level: 'intermediario', continuousDistance: '1000_2000' }
    const plano = { esforcoEsperado: 6, fatorPrincipal: 1 }
    const notas = (...ns) => ns.map((difficulty) => ({ difficulty, reason: 'respiracao', plan: plano }))
    confere('Feedback: 1 ou 2 treinos pesados não mudam nada', feedbackAdjustment(rules, base, notas(9, 9)).carga === 0, () => '9, 9')
    confere('Feedback: 3 seguidos com 8+ diminuem a principal', feedbackAdjustment(rules, base, notas(8, 9, 8)).carga === -1, () => '8, 9, 8')
    confere('Feedback: avançado só conta 9 e 10', feedbackAdjustment(rules, { ...base, level: 'avancado' }, notas(8, 8, 8)).carga === 0, () => 'avançado 8, 8, 8')
    confere('Feedback: avançado com 9, 10, 9 diminui', feedbackAdjustment(rules, { ...base, level: 'avancado' }, notas(9, 10, 9)).carga === -1, () => 'avançado 9, 10, 9')
    confere('Feedback: não ajusta duas vezes pelos mesmos treinos', feedbackAdjustment(rules, base, notas(9, 9, 9), 0.9).carga === 0, () => 'já ajustado')
    confere('Feedback: 3 seguidos fáceis aumentam', feedbackAdjustment(rules, base, notas(2, 3, 4)).carga === 1, () => '2, 3, 4')
}

// ---------- Modelo Específico da prova ----------
// Atletas com prova (piscina e águas abertas, todos os estilos) no modelo Específico:
// na Transição e na Realização, a série da prova, no estilo da prova, com o RP da meta e
// o treino inteiro dentro de 15x (50 e 100 m) ou 10x (as outras) a distância da prova
const especifico = loadEspecifico()
const ABREV_ESP = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD' }
function confereEspecifico(i) {
    const base = perfil(i)
    const modalidade = um(['piscina_25', 'piscina_50', 'piscina_25', 'triatlo', 'maratona_aquatica'])
    const piscina = modalidade.startsWith('piscina')
    const estilo = piscina ? um(Object.keys(DISTANCIAS_NA_PISCINA)) : 'crawl'
    let distancia = piscina ? um(DISTANCIAS_NA_PISCINA[estilo]) : um(modalidade === 'triatlo' ? [750, 1500, 1900, 3800] : [1000, 3000, 5000, 10000, 25000])
    if (estilo === 'medley' && distancia === 100 && modalidade !== 'piscina_25') distancia = 200
    // Meta: de 1'05" a 2'10" a cada 100 m
    const prova = { distancia, estilo, metaCentesimos: Math.round((distancia / 100) * (6500 + random() * 6500)), modalidade }
    const continuousDistance = um(['400_1000', '1000_2000', 'mais_2000'])
    const anamnese = { ...base.athlete, continuousDistance, poolLength: modalidade === 'piscina_50' ? 50 : base.athlete.poolLength }
    if (!podeUsarEspecifico({ goal: 'competir', competition: { distance: distancia, goalHundredths: prova.metaCentesimos }, profile: anamnese }).ok) return 0
    const { level, recemIntermediario } = computeLevel(anamnese, base.athlete.time400)
    const athlete = { ...anamnese, level, recemIntermediario, modalidade, modelo: 'especifico', prova, provas: [prova] }
    const fim = addDays(HOJE, um([45, 60, 84, 120]))
    const treinos = generateTrainings({ rules, library, athlete, today: HOJE, random, periodizacao: { inicio: HOJE, fim, provas: [], semProva: false, testeNaTransicao: Boolean(athlete.time400) } })
    const quem = `${base.nome} (${level}, ${distancia} m ${estilo}, ${modalidade}, ${athlete.sessionMinutes} min)`
    const limite = limiteDaProva(especifico.regras, distancia)
    // Transição: 40% dos treinos em A3, 50% em A2 e 10% em A1; nunca dois A3 seguidos (DEC-L05)
    const naTransicao = treinos.filter((t) => t.plano.fase === 'transicao' && t.partes.some((p) => p.especifico)).map((t) => t.partes.find((p) => p.especifico).intensidades.valores[0])
    if (naTransicao.length >= 5) {
        const parte = (i) => naTransicao.filter((x) => x === i).length / naTransicao.length
        const perto = (i, alvo) => Math.abs(parte(i) * naTransicao.length - alvo * naTransicao.length) < 1
        confere('Específico na Transição: 40% A3, 50% A2 e 10% A1 (diferença de menos de 1 treino), nunca dois A3 seguidos',
            perto('A3', 0.4) && perto('A2', 0.5) && perto('A1', 0.1) &&
            naTransicao.every((x, i) => x !== 'A3' || i === 0 || naTransicao[i - 1] !== 'A3'), () => `${base.nome}: ${naTransicao.join(' ')}`)
    }
    for (const t of treinos) {
        const esp = t.partes.filter((p) => p.especifico)
        // (a véspera e a ativação da semana da prova têm a montagem própria: DEC-C25, C26)
        const vale = ['transicao', 'realizacao'].includes(t.plano.fase) && !t.plano.diaDeTeste && !t.plano.condicionamento && !t.plano.diaDaProva
        confere('Específico: série da prova só na Transição e na Realização (Acumulação igual ao Geral)', vale || esp.length === 0, () => `${quem}: ${t.date} ${t.plano.fase}`)
        if (!vale || !t.partes.some((p) => p.parte === 'principal')) continue
        confere('Específico: uma série principal, a da prova', esp.length === 1 && t.partes.filter((p) => p.parte === 'principal').length === 1, () => `${quem}: ${t.date}`)
        if (esp.length !== 1) continue
        const metrosDaProva = t.partes.filter((p) => !p.foraDoLimite).reduce((m, p) => m + p.metros, 0)
        confere('Específico: treino inteiro até o limite da prova (15x, 10x, 8x, 6x, 4x) (saídas e técnica do tempo que sobra não contam)', metrosDaProva <= limite, () => `${quem}: ${t.date} ${metrosDaProva} m (limite ${limite}) ${t.partes.map((p) => `${p.parte}:${p.metros}`).join(" ")}`)
        const linhas = esp[0].texto.split('\n').filter((l) => / x \d+ m/.test(l))
        confere('Específico: no estilo da prova (medley curto: estilo a estilo)', linhas.every((l) => l.includes(`· ${ABREV_ESP[estilo]} ·`) || (estilo === 'medley' && l.includes('BO|CO|PE|CR'))),
            () => `${quem}: ${esp[0].texto}`)
        const emRP = [...esp[0].texto.matchAll(/^(?:\((\d+)x\) )?(\d+) x (\d+) m[^·\n]*· (?:RP|máx) /gm)]
        const vezesDaSerie = Number(/^\((\d+)x\)/.exec(esp[0].texto)?.[1] ?? 1)
        const metrosEmRP = emRP.reduce((t, [, , rep, dist]) => t + Number(rep) * Number(dist), 0) * vezesDaSerie
        confere('Específico: pouco volume em ritmo de prova (ex.: 200 m -> até 600 m em RP/máx)', metrosEmRP <= volumeMaximoEmRP(especifico.regras, distancia, { vezesRP: 3 }),
            () => `${quem}: ${metrosEmRP} m em RP\n${esp[0].texto}`)
        confere('Específico: RP saindo da meta', [...esp[0].texto.matchAll(/(\d+) m[^·]*· RP ([^ ]+) ·/g)].every(([, d, rp]) => rp === tempoText(ritmoDeProva(prova, Number(d)))),
            () => `${quem}: ${esp[0].texto}`)
        confere('Específico: borboleta até 100 m; piscina de 50 sem 25 e 75 m', ![...esp[0].texto.matchAll(/x (\d+) m/g)].some(([, d]) =>
            (estilo === 'borboleta' && Number(d) > 100) || (modalidade === 'piscina_50' && ['25', '75'].includes(d))), () => `${quem}: ${esp[0].texto}`)
        confere('Específico: cabe no tempo da aula', t.minutos <= Math.max(athlete.sessionMinutes, 30) * 1.15, () => `${quem}: ${t.date} ${t.minutos} min ${t.partes.map((p) => `${p.parte}:${p.minutos}`).join(" ")}`)
    }
    return treinos.length
}

// Saúde/emagrecimento (objetivo saúde ou misto, sem prova): a série de saúde do nível nos
// dias de saúde, sem fases, a velocidade em poucos treinos, o nado contínuo (em partes no
// iniciante) e, no misto, a sequência escolhida; condicionamento igual ao de sempre
const saude = loadSaude()
const saudePorId = new Map(saude.series.map((x) => [x.id, x]))
const contaVelocidade = { com: 0, total: 0 }
function confereSaude(i) {
    const base = perfil(i)
    const a = { ...base.athlete, provas: [], modalidade: null }
    const objetivo = random() < 0.5 ? 'saude' : 'misto'
    const dias = a.trainingDays
    const mistura = random() < 0.5
        ? { modo: 'dias', dias: alguns(dias, 1).slice(0, Math.max(1, dias.length - 1)) }
        : { modo: 'alternar', condicionamento: 1 + Math.floor(random() * 3), saude: 1 + Math.floor(random() * 3) }
    const athlete = { ...a, objetivo, ...(objetivo === 'misto' && { mistura }) }
    const periodizacao = { inicio: HOJE, fim: addDays(HOJE, rules.periodizacao.semanasSemProva * 7 - 1), provas: [], semProva: true, testeNaTransicao: false }
    const treinos = generateTrainings({ rules, library, athlete, today: HOJE, random, periodizacao, inicioDosTreinos: base.inicioDosTreinos })
    const quem = `${base.nome} (${a.level}, ${objetivo}${objetivo === 'misto' ? ` ${JSON.stringify(mistura)}` : ''}, ${a.sessionMinutes} min, nada ${a.continuousDistance})`
    const minutosDoTreino = Math.min(a.sessionMinutes, rules.niveis[a.level].maxMinutosDeTreino ?? Infinity)
    treinos.forEach((t, k) => {
        const esperado = objetivo === 'saude' || (mistura.modo === 'dias'
            ? mistura.dias.includes(new Date(`${t.date}T12:00:00Z`).getUTCDay())
            : k % (mistura.condicionamento + mistura.saude) >= mistura.condicionamento)
        confere('Saúde: o dia de saúde segue o objetivo (saúde: todos; misto: os dias ou a sequência escolhida)', Boolean(t.plano.saude) === esperado, () => `${quem}: ${t.title} ${t.date}`)
        if (!t.plano.saude) {
            confere('Misto: o dia de condicionamento continua com as séries do Geral', t.partes.every((p) => !p.saude), () => `${quem}: ${t.date}`)
            return
        }
        if (t.plano.diaDeTeste) return
        contaVelocidade.total++
        if (t.partes.some((p) => p.parte === 'velocidade')) contaVelocidade.com++
        confere('Saúde: sem fases (fica na Acumulação)', t.plano.fase === 'acumulacao', () => `${quem}: ${t.date} ${t.plano.fase}`)
        const principais = t.partes.filter((p) => p.parte === 'principal')
        if (principais.length === 0) return
        confere('Saúde: série principal da biblioteca de saúde do nível (1 ou 2 séries de tipos diferentes)',
            principais.length <= 2 && principais.every((p) => saudePorId.get(p.serieId)?.niveis.includes(a.level)) &&
            new Set(principais.map((p) => p.saude)).size === principais.length, () => `${quem}: ${principais.map((p) => p.serieId).join(', ')}`)
        confere('Saúde: série principal com perna -> sem a parte de perna depois', !principais.some((p) => /perna/.test(p.texto)) || !t.partes.some((p) => p.parte === 'perna'),
            () => `${quem}: ${t.partes.map((p) => `[${p.parte}] ${p.texto.split('\n')[0]}`).join(' / ')}`)
        confere('Saúde: material da série só se o atleta tem', principais.every((p) => p.material.every((m) => a.equipment.includes(m))), () => `${quem}: ${principais.map((p) => p.serieId)}`)
        confere('Saúde: cabe no tempo da aula (a mesma folga do Geral: até 20% a mais)', t.minutos <= minutosDoTreino * 1.2 + 1, () => `${quem}: ${t.date} ${t.minutos} min ${t.partes.map((p) => `${p.parte}:${p.minutos}`).join(' ')}`)
        const c = t.partes.find((p) => p.parte === 'continuo')
        if (c) {
            confere('Saúde: nado contínuo até o alvo do nível; no iniciante em partes',
                Boolean(c.fracionado) === (a.level === 'iniciante') && c.metros <= saude.regras.nadoContinuo.alvo[a.level] &&
                SEM_PARAR[a.continuousDistance] < saude.regras.nadoContinuo.alvo[a.level], () => `${quem}: ${c.texto}`)
        }
    })
    return treinos.length
}

// ---------- Roda ----------
const inicio = performance.now()
const porNivel = { iniciante: 0, intermediario: 0, avancado: 0 }
let treinosGerados = 0
let maisLento = 0
for (let i = 0; i < QUANTOS; i++) {
    const r = confereAtleta(perfil(i))
    porNivel[r.level]++
    treinosGerados += r.treinos
    maisLento = Math.max(maisLento, r.ms)
}
confereFeedback()
let treinosEspecificos = 0
for (let i = 0; i < Math.ceil(QUANTOS / 3); i++) treinosEspecificos += confereEspecifico(QUANTOS + i)
treinosGerados += treinosEspecificos
let treinosDeSaude = 0
for (let i = 0; i < Math.ceil(QUANTOS / 3); i++) treinosDeSaude += confereSaude(QUANTOS * 2 + i)
treinosGerados += treinosDeSaude
confere('Saúde: velocidade em poucos treinos (5%; até 8% no sorteio)', contaVelocidade.com <= contaVelocidade.total * 0.08, () => `${contaVelocidade.com} de ${contaVelocidade.total}`)
const segundos = (performance.now() - inicio) / 1000

console.log(`\nTeste de estresse: ${QUANTOS} atletas (iniciante ${porNivel.iniciante}, intermediário ${porNivel.intermediario}, avançado ${porNivel.avancado})`)
console.log(`Modelo Específico: ${treinosEspecificos} treinos de atletas com prova`)
console.log(`Saúde e misto: ${treinosDeSaude} treinos (${contaVelocidade.total} de saúde, ${contaVelocidade.com} com velocidade)`)
console.log(`${treinosGerados} treinos gerados em ${segundos.toFixed(1)} s (o atleta mais lento: ${Math.round(maisLento)} ms)\n`)
let falhou = 0
for (const [nome, r] of regras) {
    const ok = !r.total
    if (!ok) falhou++
    console.log(`${ok ? 'OK   ' : 'FALHA'} ${nome}  (${r.conferidas} conferências${ok ? '' : `, ${r.total} falhas`})`)
    for (const f of r.falhas) console.log(`        - ${f.replace(/\n/g, '\n          ')}`)
}
confere('Treino com técnica nas fases em que ela entra (95% ou mais; sai só quando falta tempo)', contaTecnica.treino.com >= contaTecnica.treino.total * 0.95,
    () => `${contaTecnica.treino.com} de ${contaTecnica.treino.total}`)
confere('Intermediário na Transição: técnica em metade dos treinos (35% a 65%)',
    contaTecnica.metade.total > 0 && Math.abs(contaTecnica.metade.com / contaTecnica.metade.total - 0.5) <= 0.15,
    () => `${contaTecnica.metade.com} de ${contaTecnica.metade.total}`)
confere('Borboleta com palmar + boia é rara (menos de 10%)', contaBorboleta.palmarBoia <= contaBorboleta.linhas * 0.1, () => `${contaBorboleta.palmarBoia} de ${contaBorboleta.linhas}`)
console.log(`\n${regras.size - falhou} de ${regras.size} regras sem falhas.`)
process.exitCode = falhou ? 1 : 0
