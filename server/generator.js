// Gerador de treinos — PRIMEIRA VERSÃO.
//
// Junta a anamnese, a biblioteca de séries (server/series/*.json) e as regras
// (server/series/regras.json) para montar os treinos dos próximos dias.
//
// Tudo que está marcado com PROVISÓRIO é estimativa minha, para o gerador já
// funcionar, e vai ser trocado pelos critérios do treinador:
// - o tempo de cada série (ritmo por intensidade);
// - quanto do tempo de aula vai para cada parte;
// - intensidade e fase da temporada das séries principais (ainda ignoradas);
// - o valor usado dentro das faixas de descanso (o meio da faixa).
import { canSwimInStroke, describe, fitsSession } from './series/index.js'
import {
    allowedAsSecondMain, drawMixedStrokes, effortFor, intensityName, intervalBetweenSets, intervalRangeFor,
    partsForLevel, pauseOf, repSeconds, restFor, seriesVariations, timeTable, usesIntensityRest,
    drawIntensities, hardestIntensity, recoveryWaived, borboletaLongaComPe, borboletaLongaPode, temProvaDeBorboleta,
} from './series/regras.js'
import { aplicarEspecifico, loadEspecifico, textoDaSerie } from './especifico/index.js'
import { diaDaSemanaDaProva, treinoDaVespera, treinoDeAtivacao } from './semanaDaProva.js'
import { aplicarAjusteDoPe, aplicarMicroteste, abrirEspacoParaBalizadora, serieBalizadora } from './microtestes.js'
import { aplicarSaude, loadSaude } from './saude/index.js'
import { estadoDaTecnica, loadTecnica, montarTecnica, parteDaTecnica } from './tecnica/index.js'
import { contextoDaEscolha } from './geradorNovo/escolha.js'
import {
    ajusteDoPeNaSerie, balizadoraDaBiblioteca, comPeDePatoNaPrincipal, desafioNaSerie, escritaDaMontagem, geradorNovoLigado, modosAbaixo, montarTreinoNovo, repeticoesDivididas, temBorboletaLongaNova, usosDoHistorico, variacaoDeForca,
} from './geradorNovo/treino.js'
import { ajustarAoVolume, metrosEquivalentes } from './geradorNovo/tempo.js'

// PROVISÓRIO: tempo nos 400 m de quem ainda não tem teste (centésimos)
export const DEFAULT_400 = { iniciante: 9 * 6000, intermediario: 7 * 6000, avancado: 5 * 6000 + 3000 }

// Ritmo de cada intensidade = tempo do teste de 400 m ÷ % do esforço máximo
// (regras.json, "intensidades"). Sem intensidade definida (série principal,
// por enquanto): PROVISÓRIO, como A2. "solto": PROVISÓRIO, 60% do esforço.
const ESFORCO_SOLTO = 60
const RITMO_PERNA = 1.6 // pernada é bem mais lenta que o nado
const RITMO_PE_DE_PATO = 0.9 // pé de pato deixa mais rápido

// Divisão do treino (DEC-L01 + DEC-C83): % dos METROS do treino de cada parte (`regras.json → divisao`).
// As partes que o treino não tem (ex.: sem velocidade) ficam com a principal, que absorve a sobra.
const PESOS_PADRAO = { aquecimento: 10, velocidade: 10, solto: 5, principal: 60, perna: 10, soltura: 5 }
export const pesosDasPartes = (rules) => rules.divisao?.pesos ?? PESOS_PADRAO
// Segundos por metro do atleta, com descansos: o ritmo médio dos últimos treinos concluídos
// (`athlete.ritmoMedio`) ou, sem histórico, o ritmo do teste de 400 m + 55% (descansos, perna, solto e estilos)
export const segundosPorMetro = (rules, athlete, pace) => athlete.ritmoMedio ?? (pace / 100) * (1 + (rules.divisao?.descansoSemHistorico ?? 0.55))

const DIAS_PADRAO = 14 // PROVISÓRIO: gera duas semanas de treinos

// Distância que o atleta aguenta sem parar, pela faixa da anamnese (o começo
// da faixa: quem marcou "100 a 200 m" tem garantidos 100 m)
export const SEM_PARAR = {
    ate_50: 50, '50_100': 50, '100_200': 100, '200_400': 200, '400_1000': 400, '1000_2000': 1000, mais_2000: 2000,
}

export const NOMES_DAS_PARTES = {
    aquecimento: 'Aquecimento', velocidade: 'Velocidade', solto: 'Solto', principal: 'Série principal',
    perna: 'Perna', soltura: 'Soltura', complemento: 'Saídas e técnica', continuo: 'Nado contínuo',
}

// ---------- Tempo estimado de uma série ----------

// Quanto mais lento que o ritmo do teste: 100 ÷ % do esforço (A2 avançado: 100/80 = 1,25)
function paceFactor(rules, intensidade, athlete) {
    if (intensidade === 'solto') return 100 / ESFORCO_SOLTO
    const esforco = effortFor(rules, intensidade ?? 'A2', athlete.level) ?? effortFor(rules, 'A2', athlete.level)
    return 100 / esforco
}

// Descanso de uma repetição: o escrito no bloco; senão, para iniciante e recém
// intermediário, a base pela distância (+ a intensidade no iniciante); para os outros, a tabela por distância.
// Dentro da faixa, o meio (PROVISÓRIO).
// `soCrawl`: série só de crawl (o avançado tem a tabela de descanso do crawl)
function blockRest(rules, bloco, athlete, soCrawl = false) {
    if (bloco.descanso !== undefined) return bloco.descanso
    const intensidade = intensityName(rules, bloco.trechos ? bloco.trechos[0].intensidade : bloco.intensidade)
    let descanso
    if (usesIntensityRest(rules, athlete)) {
        // Iniciante e Intermediário 1 (DEC-L27): base pela distância (tabela do iniciante, o meio da
        // faixa); o iniciante soma o acréscimo da intensidade (A1 +0, A2 +5", A3 +10")
        const cfg = rules.descansoDoIniciante ?? {}
        const { min, max } = restFor(rules, cfg.tabela ?? 'iniciante', bloco.distancia)
        const acrescimo = athlete.level === 'iniciante' && intensidade ? cfg.acrescimo?.[intensidade] ?? 0 : 0
        descanso = (min + max) / 2 + acrescimo
    } else {
        const { min, max } = restFor(rules, athlete.level, bloco.distancia, soCrawl)
        descanso = (min + max) / 2
    }
    // Quem nada pouco sem parar (até 400 m) descansa pelo menos 20 a 30 segundos
    const minimo = rules.descansoMinimo
    if (minimo && intensidade !== 'solto' && (SEM_PARAR[athlete.continuousDistance] ?? Infinity) <= minimo.paraQuemNadaAte) {
        descanso = Math.max(descanso, minimo.segundos[intensidade] ?? minimo.segundos.outras ?? 0)
    }
    // Acumulação 1: intervalos maiores (descanso a mais), menos no solto
    if (athlete.descansoExtra && intensidade !== 'solto') descanso += athlete.descansoExtra
    return descanso
}

// Realização: descansos 30 a 40% maiores (usa o meio, 35%), arredondados para
// múltiplo de 5 (regras.periodizacao.etapas.realizacao.descansoMaior)
function restOfPhase(athlete, descanso) {
    const faixa = athlete.descansoMaior
    if (!faixa) return descanso
    return Math.max(Math.round((descanso * (1 + (faixa[0] + faixa[1]) / 2)) / 5) * 5, Math.round(descanso / 5) * 5 + 5)
}

// Saída com o descanso da fase: na Realização, sempre pelo menos 5" a mais que a
// saída normal (o arredondamento de 5 em 5 não pode apagar o descanso a mais)
function saidaComDescanso(athlete, nado, descanso) {
    const normal = Math.round((nado + descanso) / 5) * 5
    if (!athlete.descansoMaior) return normal
    return Math.max(Math.round((nado + restOfPhase(athlete, descanso)) / 5) * 5, normal + 5)
}

// ---------- Saída ----------

const de5em5 = (s) => Math.round(s / 5) * 5

// Melhor tempo estimado numa distância (100%), pela tabela de percentuais:
// tempo = melhor × (1 + (100 − esforço) ÷ 100). Parte do tempo do A1 e do esforço do A1.
export function bestTimeFor(rules, athlete, distancia) {
    if (distancia === 400 && athlete.teste400) return athlete.teste400
    const a1 = repSeconds(rules, athlete.tabela, distancia, 'A1')
    const esforco = effortFor(rules, 'A1', athlete.level)
    if (a1 === null || !esforco) return null
    return a1 / (1 + (100 - esforco) / 100)
}

// Saída de uma repetição: o tempo que o atleta tem que fazer + o descanso,
// arredondada de 5 em 5 segundos (para o mais perto).
// - A1/A2/A3: tabela de tempos.
// - "30 AC": melhor tempo (teste nos 400; estimado nas outras distâncias) + 30".
// - NEG, POS e final forte: tempo do A2 + 20" a 30" (50 e 100 m).
// null quando não dá para calcular.
// `fator` = o estilo: o tempo de nado do crawl x o fator do estilo (o descanso é o mesmo).
export function saidaFor(rules, athlete, bloco, valor, fator = 1) {
    if (!athlete.tabela || !valor) return null
    const intensidade = /^A[123]$/.test(valor) ? valor : null
    const ac = /^(\d+) AC$/.exec(valor)
    const ritmoLivre = valor === 'NEG' || valor === 'POS' || valor === 'sai/che' || / NAD x 25 fo$/.test(valor)
    let nado = null
    if (intensidade) nado = repSeconds(rules, athlete.tabela, bloco.distancia, intensidade)
    else if (ac) {
        const melhor = bestTimeFor(rules, athlete, bloco.distancia)
        if (melhor !== null) nado = melhor + Number(ac[1])
    } else if (ritmoLivre) nado = repSeconds(rules, athlete.tabela, bloco.distancia, 'A2')
    if (nado === null) return null
    nado *= fator
    const regra = rules.saidas?.negPosFinalForte
    const descanso = ritmoLivre && regra && bloco.distancia <= regra.ateMetros
        ? (regra.descanso[0] + regra.descanso[1]) / 2
        : blockRest(rules, { ...bloco, intensidade: intensidade ?? (ritmoLivre ? 'A2' : 'A3') }, athlete, fator === 1)
    const saida = saidaComDescanso(athlete, nado, descanso)
    // Quanto mais perto do 100%, maior o descanso: o AC abaixo da referência (ex.: 5 AC)
    // fica com a saída do 15 AC (nada mais rápido e descansa mais)
    const referencia = rules.saidas?.acNoMesmoNivel?.referencia
    if (ac && referencia && Number(ac[1]) < referencia) {
        return Math.max(saida, saidaFor(rules, athlete, bloco, `${referencia} AC`, fator) ?? 0)
    }
    return saida
}

// Saída da velocidade: avançado nos 25 m a cada 30"; nos outros casos o tempo forte
// estimado + 20" a 30" de descanso (nunca 1/1).
const contida = (athlete) => athlete.velocidadeDoIntermediario === 'recem' && athlete.fase === 'transicao'

export function saidaVelocidade(rules, athlete, bloco, fator = 1) {
    const cfg = rules.saidas?.velocidade
    if (!cfg) return null
    // Realização: o avançado força mais nos 25 m (cd 25")
    const fixa = (athlete.velocidade25 && athlete.level === 'avancado' && bloco.distancia === 25 ? athlete.velocidade25 : null) ??
        cfg[athlete.level]?.[String(bloco.distancia)]
    const melhor50 = athlete.tabela ? bestTimeFor(rules, athlete, 50) : null
    const nado = melhor50 === null ? null : ((melhor50 * bloco.distancia) / 50) * fator
    // (a saída fixa é a do crawl; nos estilos, o tempo de nado é maior)
    if (fixa) {
        const saida = fator === 1 ? fixa : de5em5(fixa * fator)
        // Realização: o descanso dentro da saída fixa também fica maior
        if (!athlete.descansoMaior) return saida
        if (nado === null) return saida + 5
        return saidaComDescanso(athlete, nado, saida - nado)
    }
    if (nado === null) return null
    // (intermediário recém-promovido na Transição: descanso maior, sem ir ao máximo, DEC-C18/C19)
    const [de, ate] = (contida(athlete) ? cfg.descansoDoRecemPromovido : null) ?? cfg.descanso ?? [20, 30]
    return saidaComDescanso(athlete, nado, (de + ate) / 2)
}

// Sem tempos de referência (sem teste de 400 m) não dá para montar a saída:
// no lugar dela vai o descanso entre as repetições ("D20\" de descanso", notação do treinador).
export function descansoFor(rules, athlete, bloco, valor, fator = 1) {
    const intensidade = /^A[123]$/.test(valor ?? '') ? valor : null
    const ritmoLivre = valor === 'NEG' || valor === 'POS' || valor === 'sai/che' || / NAD x 25 fo$/.test(valor ?? '')
    const regra = rules.saidas?.negPosFinalForte
    const segundos = ritmoLivre && regra && bloco.distancia <= regra.ateMetros
        ? (regra.descanso[0] + regra.descanso[1]) / 2
        : blockRest(rules, { ...bloco, intensidade: intensidade ?? (ritmoLivre ? 'A2' : (valor ? 'A3' : bloco.intensidade)) }, athlete, fator === 1)
    // (o solto não muda na Realização)
    return Math.max(5, de5em5(intensityName(rules, bloco.intensidade) === 'solto' && !valor ? segundos : restOfPhase(athlete, segundos)))
}
const descansoText = (segundos) =>
    `D${segundos >= 60 ? minutosCurto(segundos) : `${segundos}"`} de descanso`

// Os descansos de cada parte com intensidade, no mesmo formato das saídas
function descansosDaSerie(rules, athlete, serie, intensidades, fator = 1) {
    if (!intensidades) return null
    const { unidade, valores } = intensidades
    const marca = (b, v) => descansoText(descansoFor(rules, athlete, b, v, fator))
    if (unidade === 'bloco') return serie.blocos.map((b, i) => marca(b, valores[i]))
    if (serie.blocos.length > 1) return { porBloco: serie.blocos.map((b) => valores.map((v) => marca(b, v))) }
    return valores.map((v) => marca(serie.blocos[0], v))
}

// Sem tempos de referência o atleta não sabe o tempo do A1, A2, A3: no card vai
// o ritmo por extenso, com o quanto do máximo
// ("ritmo leve (60-70% do seu máximo)"), com o esforço do nível
export function rhythmLabel(rules, athlete, valor) {
    const nome = rules.semTempos?.nomes?.[valor]
    if (!nome) return valor
    const esforco = rules.intensidades?.[valor]?.esforco
    const faixa = esforco?.[athlete.level === 'avancado' ? 'avancado' : 'iniciante'] ?? esforco?.iniciante
    if (!faixa) return nome
    return `${nome} (${faixa[0] === faixa[1] ? faixa[0] : `${faixa[0]}-${faixa[1]}`}% do seu máximo)`
}

function comoMostrar(rules, athlete, intensidades) {
    if (!intensidades || athlete.tabela || !rules.semTempos?.nomes) return intensidades
    return { ...intensidades, valores: intensidades.valores.map((v) => rhythmLabel(rules, athlete, v)) }
}

// Saída (segundos) ou descanso (texto) do jeito que vai no card
// Saída na notação do treinador: "a/c 1'50\"" (a cada)
const marcaText = (x) => (typeof x === 'number' ? `a/c ${saidaText(x)}` : x)

// 90 -> 1'30"; 45 -> 45"
export const saidaText = (segundos) =>
    segundos >= 60 ? `${Math.floor(segundos / 60)}'${String(segundos % 60).padStart(2, '0')}"` : `${segundos}"`

// Saídas de cada parte que recebeu intensidade (série, bloco, repetição ou a série toda)
// `porIntensidade`: cada intensidade com a sua saída (senão A2/A3 ficam com a do A1)
export function saidasDaSerie(rules, athlete, serie, intensidades, porIntensidade = false, variation = null) {
    if (!intensidades) return null
    const { unidade, valores } = intensidades
    // O estilo de cada série (por série) ou o mais lento da série toda
    const sets = serie.vezes ?? (serie.blocos.length === 1 ? serie.blocos[0].vezes ?? 1 : 1)
    const fatorDaSerie = (i) => strokeFactor(rules, variation, i, athlete, serie)
    const todos = Math.max(...Array.from({ length: Math.max(1, sets) }, (_, i) => fatorDaSerie(i)))
    const fator = (i) => (unidade === 'serie' ? fatorDaSerie(i) : todos)
    if (unidade === 'bloco') return serie.blocos.map((b, i) => saidaFor(rules, athlete, b, valores[i], todos))
    // Grupos: cada distância com a sua saída -> { porBloco: [[saídas de cada série] de cada bloco] }
    if (serie.blocos.length > 1) {
        return {
            porBloco: serie.blocos.map((b) => acNoMesmoNivel(rules, valores, ajustarAoA1(rules, valores,
                valores.map((v, i) => saidaFor(rules, athlete, b, v, fator(i))), saidaFor(rules, athlete, b, 'A1', todos), porIntensidade))),
        }
    }
    const bloco = serie.blocos[0]
    return acNoMesmoNivel(rules, valores, ajustarAoA1(rules, valores, valores.map((v, i) => saidaFor(rules, athlete, bloco, v, fator(i))),
        saidaFor(rules, athlete, bloco, 'A1', todos), porIntensidade))
}

// Série com vários AC (ex.: 15, 10 e 5 AC): a saída nunca diminui quando o AC aperta;
// cada AC fica com a maior saída dos AC mais leves (número maior) da série
function acNoMesmoNivel(rules, valores, saidas) {
    if (!rules.saidas?.acNoMesmoNivel) return saidas
    const acDe = (v) => Number(/^(\d+) AC$/.exec(v ?? '')?.[1] ?? NaN)
    return saidas.map((s, i) => {
        const n = acDe(valores[i])
        if (!s || Number.isNaN(n)) return s
        const maisLeves = saidas.filter((x, j) => x && acDe(valores[j]) >= n)
        return Math.max(s, ...maisLeves)
    })
}

// Fator do estilo da série `i` sobre o tempo do crawl (o mais lento quando a série
// mistura estilos). Ex.: costas 1,1 = 10% mais tempo de nado que o crawl.
const ABREV_NADO = { CR: 'crawl', CO: 'costas', PE: 'peito', BO: 'borboleta', MD: 'medley' }
// Fator do estilo sobre o tempo do crawl: o do teste do próprio estilo (DEC-L25 + L32,
// `athlete.fatoresDosEstilos`); sem teste do estilo, o padrão (crawl +30%)
export const fatorDoEstilo = (rules, athlete, estilo) =>
    (estilo === 'crawl' ? 1 : athlete?.fatoresDosEstilos?.[estilo] ?? rules.saidas?.fatorDoEstilo?.[estilo] ?? 1.3)

export function strokeFactor(rules, variation, i = 0, athlete = {}, serie = null) {
    const fatores = { ...(rules.saidas?.fatorDoEstilo ?? {}), ...(athlete?.fatoresDosEstilos ?? {}) }
    const de = (nado) => {
        if (!nado || nado === 'livre') return 1
        if (fatores[nado] !== undefined) return fatores[nado]
        // Dividida (ex.: "borboleta/costas"): vale o mais lento
        if (nado.includes('/')) return Math.max(...nado.split('/').map(de))
        if (/medley|estilo/.test(nado)) return fatores.medley ?? 1
        return 1
    }
    if (!variation) return 1
    if (variation.nadoAbrev) return de(ABREV_NADO[variation.nadoAbrev] ?? variation.nadoAbrev)
    let nados
    if (variation.porSerie) nados = variation.porSerie[i] ?? variation.porSerie.flat()
    else if (variation.nados) nados = [variation.nados[i] ?? variation.nados[0]]
    else if (variation.nado === 'melhor_estilo_e_medley') nados = [variation.melhorEstilo, 'medley']
    else if (variation.nado === 'ida_crawl_volta_melhor_estilo') {
        // Metade crawl, metade no melhor estilo
        return (1 + de(athlete.bestStroke ?? 'medley')) / 2
    } else nados = [variation.nado]
    // Blocos escritos com estilos (ex.: "indo crawl, voltando medley")
    const doBloco = (serie?.blocos ?? []).flatMap((b) => [b.nado].flat()).filter((n) => n && n !== 'livre')
    if (variation.nado === 'livre' && doBloco.length > 0) {
        return Math.max(...doBloco.map(de))
    }
    return Math.max(...nados.map(de))
}

// A2/A3 com saída menor que a do A1: a do A1 (mais descanso perto do 100%). Com
// `porIntensidade` (avançado, a partir da Transição, 40% das séries: decidido na
// montagem), cada intensidade fica com a sua. Acima do A1 (iniciante, que descansa
// mais no A3): só um pouco acima.
function ajustarAoA1(rules, valores, saidas, saidaA1, porIntensidade) {
    const cfg = rules.saidas
    if (!cfg || !saidaA1) return saidas
    return saidas.map((s, i) => {
        if (!s || !['A2', 'A3'].includes(valores[i])) return s
        if (s > saidaA1) return Math.min(s, saidaA1 + (cfg.maximoAcimaDoA1 ?? Infinity))
        return porIntensidade ? s : saidaA1
    })
}

// Sorteio (na montagem): esta série fica com a saída de cada intensidade?
export function sorteiaSaidaPorIntensidade(rules, athlete, random = Math.random) {
    const cfg = rules.saidas?.saidaPorIntensidade
    if (!cfg || !cfg.niveis.includes(athlete.level) || !cfg.fases.includes(athlete.fase)) return false
    return random() < cfg.chance
}

// Borboleta na série principal (regra do treinador): de preferência com pé de pato;
// com palmar + pull buoy, bem rara; só em repetições curtas (até 100 m) e mais rara
// que os outros estilos. Na velocidade pode à vontade.
// Volta de 1 mês ou mais parado (DEC-L21 item 5, DEC-L15 · L15.10 item 5; números do usuário):
// a maior repetição de borboleta, costas e peito na série principal segue a sequência do nível
// (intermediário e avançado: 50, 75, 100, 200 m; iniciante: borboleta 25, 25, 50, 50 e os outros
// 25, 50, 75, 100, 200), um passo a cada 2 semanas de treino sem nota pesada. Acabou: livre, menos
// a borboleta, que fica no teto do nível. Contado do 1º treino depois da volta
// (`athlete.voltaDosEstilos`). Devolve { borboleta, costas, peito } ou null (sem limite).
export function limitesNaVolta(rules, athlete, date, historico = []) {
    const cfg = rules.voltaDosEstilos
    const inicio = athlete.voltaDosEstilos
    const seq = cfg?.sequencia?.[athlete.level]
    if (!seq || !inicio || date < inicio) return null
    const pesado = rules.feedback?.pesadoAPartirDe?.[athlete.level] ?? rules.feedback?.pesadoAPartirDe?.padrao ?? 8
    const dias = cfg.semanasPorPasso * 7
    // Cada bloco de 2 semanas já fechado sem nota pesada avança um passo (os que ainda vão
    // acontecer contam como sem nota pesada: refeitos quando o app gerar de novo)
    let passo = 0
    for (let b = 0; ; b++) {
        const de = addDays(inicio, b * dias)
        const ate = addDays(inicio, (b + 1) * dias)
        if (ate > date) break
        const pesada = historico.some((t) => t.date >= de && t.date < ate && Number.isInteger(t.difficulty) && t.difficulty >= pesado)
        if (!pesada) passo++
    }
    // Borboleta acima de 100 m só para quem tem prova de borboleta, ou com pé de pato no avançado
    // (regras do usuário, 2026-11-29)
    const tetoDoNivel = cfg.tetoBorboleta?.[athlete.level] ?? Infinity
    const teto = Math.min(tetoDoNivel, temProvaDeBorboleta(athlete) ? Infinity : cfg.borboletaSemProva ?? 100)
    const doPasso = passo < seq.borboleta.length ? seq.borboleta[passo] : tetoDoNivel
    const borboleta = Math.min(doPasso, teto)
    const outros = passo < seq.outros.length ? seq.outros[passo] : Infinity
    if (borboleta === Infinity && outros === Infinity) return null
    const comPe = borboletaLongaComPe(rules, athlete) ? Math.min(doPasso, tetoDoNivel) : borboleta
    return { borboleta, costas: outros, peito: outros, ...(comPe !== borboleta && { borboletaComPe: comPe }) }
}
function rulesVoltando(rules, athlete, date, historico) {
    const limites = limitesNaVolta(rules, athlete, date, historico)
    return limites ? { ...rules, limitesNaVolta: limites } : rules
}
// O estilo aparece nessa variação (inteiro ou dividido, ex.: BO/CO)?
const temEstilo = (v, estilo) => v.nado === estilo || v.nados?.includes(estilo) ||
    v.porSerie?.flat().some((n) => n === estilo || n.startsWith(`${estilo}/`) || n.endsWith(`/${estilo}`))

const temBorboletaInteira = (v) => v.nado === 'borboleta' || v.nados?.includes('borboleta') || v.porSerie?.flat().includes('borboleta')
const temBorboleta = (v) => v.nado === 'borboleta' || v.nados?.includes('borboleta') || v.porSerie?.flat().some((n) => n === 'borboleta' || n.startsWith('borboleta/'))
// Volta da parada: cada estilo só até a maior repetição do degrau em que o atleta está
// (vale para todas as variações da principal, inclusive a mistura de estilos)
function returnStrokeLimits(rules, serie, variations) {
    const limites = rules.limitesNaVolta
    if (!limites) return variations
    // (a borboleta longa com pé de pato: o material é obrigado na hora de escolher, chooseMaterial)
    const { borboletaComPe, ...porEstilo } = limites
    const maior = (v, estilo) => (estilo === 'borboleta' && borboletaComPe ? borboletaComPe : porEstilo[estilo])
    // Medley (inteiro ou "MD (BO, CO, PE)"): a repetição toda conta para cada estilo dele
    const temMedley = (v) => /medley/.test(v.nado ?? '') || v.nados?.includes('medley') || v.porSerie?.flat().includes('medley')
    return variations.filter((v) => Object.keys(porEstilo).every((estilo) => !(temEstilo(v, estilo) || temMedley(v)) || serie.maiorDistancia <= maior(v, estilo)))
}
// Borboleta de 150/200 m do avançado já pode vir sem pé de pato? (regras do usuário, 2026-11-29)
// Libera com nota até 6 em 2 treinos seguidos desse estímulo (com pé de pato). Liberada: se a
// análise do feedback (3 treinos seguidos pesados) pegar um treino com ela sem pé de pato, o
// estímulo está forte demais e volta o pé de pato. `historico` = treinos feitos, do mais antigo.
export function borboletaLongaLiberada(rules, athlete, historico = []) {
    const cfg = rules.borboleta?.longaNoAvancado?.liberarSemPe
    if (!cfg || athlete.level !== 'avancado') return false
    const fb = rules.feedback ?? {}
    const pesado = fb.pesadoAPartirDe?.[athlete.level] ?? fb.pesadoAPartirDe?.padrao ?? 8
    const seguidosPesados = fb.treinosEmSequencia ?? 3
    const comNota = historico.filter((t) => Number.isInteger(t.difficulty))
    let liberada = false
    let tranquilos = 0
    comNota.forEach((t, i) => {
        const estimulo = t.plan?.borboletaLonga
        if (!liberada) {
            if (estimulo !== 'comPe') return
            tranquilos = t.difficulty <= cfg.notaAte ? tranquilos + 1 : 0
            if (tranquilos >= cfg.treinosSeguidos) liberada = true
            return
        }
        const janela = comNota.slice(Math.max(0, i - seguidosPesados + 1), i + 1)
        if (janela.length === seguidosPesados && janela.every((x) => x.difficulty >= pesado) && janela.some((x) => x.plan?.borboletaLonga === 'livre')) {
            liberada = false
            tranquilos = 0
        }
    })
    return liberada
}

// Avançado começando agora com algum "sim" no PAR-Q (DEC-L37 item 4; números do usuário): sem
// velocidade nas 2 primeiras semanas da 1ª periodização, metade nas 2 seguintes e depois normal;
// cada bloco de 2 semanas só avança sem nota pesada. `athlete.velocidadeAosPoucos` = início
// (data). Devolve o fator da velocidade (0, 0,5 ou 1).
export function speedFactor(rules, athlete, date, historico = []) {
    const cfg = rules.parq?.velocidadeAosPoucos
    const inicio = athlete.velocidadeAosPoucos
    if (!cfg || !inicio || athlete.level !== 'avancado' || date < inicio) return 1
    const pesado = rules.feedback?.pesadoAPartirDe?.[athlete.level] ?? rules.feedback?.pesadoAPartirDe?.padrao ?? 8
    const dias = cfg.semanasPorPasso * 7
    let passo = 0
    for (let b = 0; ; b++) {
        const de = addDays(inicio, b * dias)
        const ate = addDays(inicio, (b + 1) * dias)
        if (ate > date) break
        const pesada = historico.some((t) => t.date >= de && t.date < ate && Number.isInteger(t.difficulty) && t.difficulty >= pesado)
        if (!pesada) passo++
    }
    return cfg.fatores[Math.min(passo, cfg.fatores.length - 1)]
}

// Divisão da redução do volume da etapa entre as partes (DEC-C84), em segundos: principal 50%,
// perna 25%, velocidade 12,5%, aquecimento ou soltura 12,5% (alternando pelo número do treino).
// Sem velocidade: os 12,5% dela vão para a principal. Sem perna: com velocidade, 12,5% para a
// principal e 12,5% para a velocidade; sem perna e sem velocidade, os 25% para a principal.
export function reducaoDaEtapa(rules, estrutura, segundos, numero = 1) {
    if (segundos <= 0) return {}
    const cfg = rules.periodizacao?.reducaoDaEtapa ?? { principal: 0.5, perna: 0.25, velocidade: 0.125, aquecimentoOuSoltura: 0.125 }
    const tem = (p) => estrutura.includes(p)
    const parte = { principal: cfg.principal, perna: 0, velocidade: 0 }
    if (tem('perna')) parte.perna = cfg.perna
    else if (tem('velocidade')) { parte.principal += cfg.perna / 2; parte.velocidade += cfg.perna / 2 } else parte.principal += cfg.perna
    if (tem('velocidade')) parte.velocidade += cfg.velocidade
    else parte.principal += cfg.velocidade
    const ponta = numero % 2 === 1 ? (tem('aquecimento') ? 'aquecimento' : 'soltura') : (tem('soltura') ? 'soltura' : 'aquecimento')
    if (tem(ponta)) parte[ponta] = cfg.aquecimentoOuSoltura
    else parte.principal += cfg.aquecimentoOuSoltura
    return Object.fromEntries(Object.entries(parte).filter(([, f]) => f > 0).map(([p, f]) => [p, segundos * f]))
}

// +10" de descanso na Acumulação (DEC-L20 L20.8, ampliada pela DEC-L21):
// - no 1º A1 da periodização (o 1º bloco), quando `athlete.maisDez.primeiroA1` (1ª periodização do
//   atleta, volta de mais de 6 meses parado, problema de saúde, ou Iniciante 1 e 2);
// - em toda Acumulação enquanto o atleta está em readaptação (`athlete.maisDez.todaAcumulacao`).
// Os outros A1 ficam iguais ao A2.
function maisDezNaAcumulacao(rules, athlete, etapa, bloco) {
    const extra = rules.periodizacao?.maisDezSegundos ?? 10
    const fase = rules.periodizacao?.etapas?.[etapa]?.fase
    if (fase !== 'acumulacao') return 0
    if (athlete.maisDez?.todaAcumulacao) return extra
    return etapa === 'acumulacao1' && bloco === 0 && athlete.maisDez?.primeiroA1 ? extra : 0
}
// Velocidade curta na semana de recuperação: Intermediário 3, Avançado e Elite (L20.4.4)
function velocidadeCurtaNaRecuperacao(rules, athlete, etapa) {
    return etapa === 'recuperacao' && (rules.periodizacao?.velocidadeCurtaNaRecuperacao?.subniveis ?? []).includes(athlete.subnivel)
}

// O treino tem borboleta inteira acima de 100 m na principal?
function temBorboletaLonga(rules, montagem) {
    const max = rules.borboleta?.maiorRepeticaoNaPrincipal ?? 100
    return montagem.some((m) => m?.parte === 'principal' && m.variation && temBorboletaInteira(m.variation) && describe(m.serie).maiorDistancia > max)
}
function butterflyRule(rules, serie, variations, athlete = null) {
    const cfg = rules.borboleta
    if (!cfg) return variations
    const evitar = (m) => (cfg.evitarMaterial ?? []).some((e) => e.every((x) => m.includes(x)))
    // Avançado: borboleta de 150 e 200 m com pé de pato, ou para quem tem prova de borboleta
    // (regras do usuário, 2026-11-29)
    // (série de um bloco só, sem "(2x)": o material vem da variação, então ela já precisa ter o pé de pato)
    const umaSerie = (serie.vezes ?? 1) <= 1
    const podeLonga = (v) => borboletaLongaPode(rules, athlete, serie.maiorDistancia) &&
        (!borboletaLongaComPe(rules, athlete) || !umaSerie || v.material?.includes('pe_de_pato'))
    return variations
        // A dividida (BO/CO) já vem do sorteio com só metade da repetição em borboleta
        .filter((v) => !temBorboletaInteira(v) || serie.maiorDistancia <= cfg.maiorRepeticaoNaPrincipal || podeLonga(v))
        .map((v) => (temBorboleta(v)
            ? { ...v, peso: (v.peso ?? 1) * cfg.pesoNaPrincipal * (evitar(v.material) && v.padrao === 'serie_inteira' ? 0.1 : 1) }
            : v))
}

// Velocidade escrita como "livre": o atleta precisa saber o que nadar. Sorteia o estilo
// entre os que ele nada (crawl com mais chance) e escreve no card (CR, CO, PE, BO).
// Perna com pé de pato: nada de peito (nem medley, que tem perna de peito): com o pé
// de pato não dá para fazer a pernada de peito. Nadando (principal, velocidade) pode:
// dá para nadar peito com perna de crawl ou de borboleta.
const temPeito = (nado) => Boolean(nado) && (nado === 'peito' || /medley/.test(nado))
const comPeDePato = (material) => (material ?? []).includes('pe_de_pato')

export function withSpeedStroke(rules, variation, athlete, random = Math.random) {
    if (variation.nado !== 'livre' || variation.nados || variation.porSerie || variation.nadoAbrev) return variation
    const pesoCrawl = rules.saidas?.velocidade?.pesoDoCrawl ?? 2
    // Prova num estilo: o estilo da prova com bem mais chance (regras.estiloDaProva)
    const pesoDaProva = rules.estiloDaProva?.velocidade?.pesoDaProva ?? 1
    const daProva = (n) => (athlete.estilosDaProva ?? []).includes(n)
    const nados = (athlete.strokes?.length ? athlete.strokes : ['crawl']).map((n) => ({ item: n, peso: daProva(n) ? pesoDaProva : n === 'crawl' ? pesoCrawl : 1 }))
    const nado = weightedPick(nados, random)
    return { ...variation, nadoAbrev: NADO_ABREV[nado] ?? nado }
}

// Perna: o card diz o estilo (regras.perna.estilos). Um estilo só, dois alternando
// a cada repetição ("CR | CO") ou medley ("MD", quando a repetição fecha o medley na
// piscina). Com pé de pato, nada de peito (nem medley, que tem peito).
export function withLegStroke(rules, variation, athlete, random = Math.random) {
    if (variation.nadoAbrev || variation.nados || variation.porSerie) return variation
    if (variation.nado && variation.nado !== 'livre') {
        // Escrita num estilo (ex.: "400 perna com pé de pato" de crawl): o card mostra
        return NADO_ABREV[variation.nado] ? { ...variation, nadoAbrev: NADO_ABREV[variation.nado] } : variation
    }
    const cfg = rules.perna?.estilos
    if (!cfg) return variation
    const comPe = comPeDePato(variation.material)
    const pode = (n) => !(comPe && temPeito(n))
    const nados = (athlete.strokes?.length ? athlete.strokes : ['crawl']).filter(pode)
    if (nados.length === 0) return { ...variation, nadoAbrev: 'CR' }
    // Prova num estilo: a perna do estilo da prova com bem mais chance (regras.estiloDaProva)
    const pesoDaProva = rules.estiloDaProva?.perna?.pesoDaProva ?? 1
    const pesoDo = (n) => ((athlete.estilosDaProva ?? []).includes(n) ? pesoDaProva : n === 'crawl' ? cfg.pesoDoCrawl ?? 1 : 1)
    const um = () => weightedPick(nados.map((n) => ({ item: n, peso: pesoDo(n) })), random)
    const distancia = variation._distancia ?? null
    const piscina = athlete.poolLength ?? 25
    const fechaMedley = ['crawl', 'costas', 'peito', 'borboleta'].every((n) => (athlete.strokes ?? []).includes(n)) &&
        !comPe && distancia !== null && distancia % (4 * piscina) === 0
    const formatos = [
        { item: 'um', peso: cfg.formatos.um },
        // (dois alternando só com mais de uma repetição: num tiro único não tem como)
        ...(nados.length >= 2 && (variation._repeticoes ?? 2) > 1 ? [{ item: 'dois', peso: cfg.formatos.dois }] : []),
        ...(fechaMedley ? [{ item: 'medley', peso: cfg.formatos.medley }] : []),
    ]
    const formato = weightedPick(formatos, random)
    if (formato === 'medley') return { ...variation, nadoAbrev: 'MD' }
    const primeiro = um()
    if (formato === 'um') return { ...variation, nadoAbrev: NADO_ABREV[primeiro] }
    const resto = nados.filter((n) => n !== primeiro)
    const segundo = weightedPick(resto.map((n) => ({ item: n, peso: pesoDo(n) })), random)
    return { ...variation, nadoAbrev: `${NADO_ABREV[primeiro]} | ${NADO_ABREV[segundo]}` }
}

// Série escrita como "livre" (sem estilo misturado): é crawl, e o card mostra "CR"
export const withCrawl = (variation) =>
    (variation.nado !== 'livre' || variation.nados || variation.porSerie || variation.nadoAbrev ? variation : { ...variation, nadoAbrev: 'CR' })

// Séries com (2x), (3x), (4x)...: cada série com um material diferente da anterior e
// da seguinte (pode repetir, mas não em seguida). Iniciante e intermediário começam
// nadando quase sempre e vão colocando material. A3 vai com pé de pato.
// Ex.: nadando, c/PÉ, c/PÉ + PALM, c/PALM + BOIA.
export function rotateSetMaterials(rules, parte, serie, variation, intensidades, athlete, random = Math.random) {
    const cfg = rules.materialEntreAsSeries
    const sets = serie.vezes ?? (serie.blocos.length === 1 ? serie.blocos[0].vezes ?? 1 : 1)
    if (!cfg?.partes.includes(parte) || sets < 2) return variation
    // Material escrito na série (JSON) ou obrigatório (repetições longas): fica como está
    if (serie.exige.material.length > 0 || serie.materialPorSerie) return variation
    if (['fixo', 'obrigatorio', 'obrigatorio_por_bloco'].includes(variation.padrao)) return variation
    const borboletaNaSerie = (i) => variation.nado === 'borboleta' || variation.nados?.[i] === 'borboleta' ||
        Boolean(variation.porSerie?.[i]?.some((n) => n === 'borboleta' || n.startsWith('borboleta/')))
    const tem = (m) => m.every((x) => (athlete.equipment ?? []).includes(x))
    const opcoes = [[], ...(rules.material?.[parte]?.opcoes ?? []).filter(tem)]
    if (opcoes.length < 2) return variation
    const chave = (m) => m.join('+')
    const valorDa = (i) => (intensidades?.unidade === 'serie' ? intensidades.valores[i]
        : intensidades?.unidade === 'serie_toda' ? intensidades.valores[0] : null)
    const comPe = opcoes.filter((m) => m.includes('pe_de_pato'))
    // A3 vai com pé de pato; a série adaptada com os 75 m (quem nada pouco) também, toda;
    // e a borboleta de 150 e 200 m do avançado sem prova de borboleta (regra do usuário)
    const borboletaLonga = (i) => parte === 'principal' && borboletaLongaComPe(rules, athlete) &&
        serie.maiorDistancia > (rules.borboleta?.maiorRepeticaoNaPrincipal ?? 100) && borboletaNaSerie(i)
    const precisaPe = (i) => serie.exigePe || valorDa(i) === 'A3' || borboletaLonga(i)
    const permitidas = (i) => (precisaPe(i) && comPe.length > 0 ? comPe : opcoes)
    const embaralha = (lista) => lista.map((m) => ({ m, r: random() })).sort((a, b) => a.r - b.r).map((x) => x.m)
    const comecaNadando = random() * 100 < (cfg.comecarNadando?.[athlete.level] ?? 0)
    const soBracos = (m) => m.includes('palmar') && !m.includes('pe_de_pato')
    const forca = parte === 'principal' && athlete.foco === 'forca'
    // Série com borboleta (principal): evita palmar + pull buoy e prefere pé de pato
    const borboletaNa = (i) => parte === 'principal' && borboletaNaSerie(i)
    const evitarNaBorboleta = (m) => (rules.borboleta?.evitarMaterial ?? []).some((e) => e.every((x) => m.includes(x)))
    // Ordem de preferência de cada série: a 1ª nadando (iniciante e intermediário quase
    // sempre); depois, vai colocando material (faltou força: palmar e palmar + pull buoy)
    const preferencia = (i) => {
        let lista = embaralha(permitidas(i))
        if (borboletaNa(i)) {
            const semEvitar = lista.filter((m) => !evitarNaBorboleta(m))
            if (semEvitar.length > 0 && random() < 0.9) lista = semEvitar
        }
        const peso = (m) => (i === 0 && comecaNadando && m.length === 0 ? -3 : 0) +
            (i > 0 && m.length === 0 ? (random() < 0.8 ? 2 : 0) : 0) + (forca && soBracos(m) && random() < 0.8 ? -2 : 0) +
            (borboletaNa(i) && m.includes('pe_de_pato') ? -2.5 : 0)
        return lista.sort((a, b) => peso(a) - peso(b))
    }
    // Procura uma combinação em que nenhuma série repete o material da anterior. Só
    // pode repetir entre duas séries que precisam do mesmo pé de pato (ex.: A3 e A3 de
    // quem só tem pé de pato), porque aí não tem outro jeito.
    const series = []
    const semSaida = (i) => i > 0 && permitidas(i).length === 1 && permitidas(i - 1).length === 1
    const busca = (i) => {
        if (i === sets) return true
        for (const m of preferencia(i)) {
            if (i > 0 && chave(m) === chave(series[i - 1]) && !semSaida(i)) continue
            series.push(m)
            if (busca(i + 1)) return true
            series.pop()
        }
        return false
    }
    if (!busca(0)) {
        // Não tem como (ex.: só pé de pato e todas as séries em A3): repete o possível
        series.length = 0
        for (let i = 0; i < sets; i++) series.push(preferencia(i)[0])
    }
    const material = ['pe_de_pato', 'palmar', 'pull_buoy', 'prancha', 'snorkel', 'paraquedas']
        .filter((m) => series.some((s) => s.includes(m)))
    return { ...variation, padrao: 'por_serie', series, material }
}

// Iniciante com pé de pato ou palmar nada bem mais rápido que o tempo proposto:
// a saída continua a mesma, com o aviso para descansar o intervalo de descanso.
function avisoComEquipamento(rules, athlete, escolha, saidas, serie = null) {
    const temSaida = Array.isArray(saidas) ? saidas.some(Boolean) : saidas?.porBloco?.some((c) => c.some(Boolean))
    if (athlete.level !== 'iniciante' || !temSaida) return null
    const v = escolha.variation
    const materiais = [v.material, ...(v.series ?? []), ...(v.porBloco ?? [])].flat()
    if (!materiais.some((m) => ['pe_de_pato', 'palmar'].includes(m))) return null
    // Descanso pela distância da repetição (regra do treinador; com material eles nadam
    // mais forte que o A3): 25 m 20"; 50 e 100 m 20" a 30"; 200 m 40" a 50"; 400 m 1'
    const tabela = rules.avisoComMaterial?.descanso ?? {}
    const distancias = [...new Set((serie?.blocos ?? []).map((b) => b.distancia))].sort((a, b) => a - b)
    const textos = [...new Set(distancias.map((d) => {
        const chave = Object.keys(tabela).map(Number).sort((a, b) => a - b).find((k) => d <= k)
        return chave !== undefined ? `${tabela[chave]} nos ${d} m` : null
    }).filter(Boolean))]
    return 'Com equipamento você pode chegar bem antes da saída (a/c). Se fizer muito abaixo do tempo proposto, ' +
        `descanse${textos.length ? ` ${textos.join(', ')}` : ' de 20 a 30 segundos'} antes da próxima.`
}

// Segundos que o atleta leva na série, com os descansos. `pace` = segundos por
// 100 m no ritmo do teste de 400 m.
export function estimateSeconds(rules, parte, serie, variation, athlete, pace) {
    if (serie.porSensacao) return serie.duracaoMinutos * 60

    const comPe = variation.material.includes('pe_de_pato')
    const fator = (parte === 'perna' ? RITMO_PERNA : 1) * (comPe ? RITMO_PE_DE_PATO : 1)
    // Intervalo entre as séries: troca o descanso da última repetição de cada série
    const intervalo = (saidaSegundos) =>
        intervalBetweenSets(rules, parte, serie, { fase: athlete.fase ?? null, level: athlete.level, saidaSegundos }) +
        (parte === 'principal' ? athlete.intervaloExtra ?? 0 : 0)
    let total = 0
    let ultimo = { saida: 0, descanso: 0 }
    for (const bloco of serie.blocos) {
        const ritmo = bloco.trechos
            ? bloco.trechos.reduce((s, t) => s + t.metros * paceFactor(rules, t.intensidade, athlete), 0) / bloco.distancia
            : paceFactor(rules, bloco.intensidade, athlete)
        // Tempo de nado: a tabela de tempos do treinador (pelo teste de 400 m);
        // o que ela não cobre (solto, velocidade, trechos) vai pelo % de esforço
        const daTabela = athlete.tabela && !bloco.trechos
            ? repSeconds(rules, athlete.tabela, bloco.distancia, bloco.intensidade) : null
        const nado = (daTabela ?? (bloco.distancia / 100) * pace * ritmo) * fator
        const base = blockRest(rules, bloco, athlete, fator === 1)
        const descanso = intensityName(rules, bloco.intensidade) === 'solto' ? base : restOfPhase(athlete, base)
        const vezes = bloco.vezes ?? 1
        total += vezes * bloco.repeticoes * (nado + descanso)
        // "(4x) 3 x 200": intervalo entre as séries do bloco
        if (vezes > 1) total += (vezes - 1) * Math.max(0, intervalo(nado + descanso) - descanso)
        ultimo = { saida: nado + descanso, descanso }
    }
    // "(3x) 1 x 100, 2 x 75, ...": o grupo se repete, com intervalo entre as séries
    const vezesDaSerie = serie.vezes ?? 1
    if (vezesDaSerie > 1) {
        total = total * vezesDaSerie + (vezesDaSerie - 1) * Math.max(0, intervalo(ultimo.saida) - ultimo.descanso)
    }
    return total
}

// ---------- Texto do card ----------

// Coloca o "m" de metros depois das distâncias do texto da série:
// "300 livre" -> "300 m livre"; "(2x) 10 x 100" -> "(2x) 10 x 100 m";
// "os 400 com pé de pato" -> "os 400 m com pé de pato". O que já tem "m" fica igual.
export function withMeters(texto) {
    return texto
        .replace(/\b(\d+) x (\d+)\b(?! ?m\b)/g, '$1 x $2 m')
        .replace(/^(\d+) (?![xm]\b)(?=\p{L})/u, '$1 m ')
        .replace(/\bos (\d+)\b(?! ?m\b)/g, 'os $1 m')
}

// ---------- Abreviações do card (as mesmas do glossário) ----------

const MATERIAL_ABREV = {
    pe_de_pato: 'PÉ', palmar: 'PALM', pull_buoy: 'BOIA',
    snorkel: 'SNK', paraquedas: 'PARA', prancha: 'prancha',
}
const NADO_ABREV = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD', livre: 'livre' }

// ["pe_de_pato", "palmar"] -> "c/PÉ + PALM"; [] -> "NAD"
export const materialAbbrev = (material) =>
    material.length === 0 ? 'NAD' : `c/${material.map((m) => MATERIAL_ABREV[m]).join(' + ')}`

// Troca as palavras do texto pelas abreviações do treinador:
// "100 indo crawl, voltando estilo" -> "100 indo CR, voltando estilo";
// "com pé de pato + palmar" -> "c/PÉ + PALM"; "nadando" -> "NAD"
export function abbreviate(texto) {
    return texto
        .replace(/\bpé de pato\b/g, 'PÉ')
        .replace(/\bpalmar\b/g, 'PALM')
        .replace(/\bpull buoy\b/g, 'BOIA')
        .replace(/\bsnorkel\b/g, 'SNK')
        .replace(/\bparaquedas\b/g, 'PARA')
        .replace(/\bcom (?=PÉ|PALM|BOIA|SNK|PARA|prancha)/g, 'c/')
        .replace(/\bnadando\b/g, 'NAD')
        // "costas (melhor estilo)" -> "ME" (o glossário mostra qual é o do atleta)
        .replace(/\b(?:crawl|costas|peito|borboleta) \(melhor estilo\)/g, 'ME')
        .replace(/\bmelhor estilo\b/g, 'ME')
        .replace(/\bcrawl\b/g, 'CR')
        .replace(/\bcostas\b/g, 'CO')
        .replace(/\bpeito\b/g, 'PE')
        .replace(/\bborboleta\b/g, 'BO')
        .replace(/\bmedley\b/g, 'MD')
        .replace(/\bperna\b/g, 'PR')
}

// "c/2' de intervalo" ou "c/2' a 3' de intervalo" (intervalo entre as séries)
const minutosCurto = (s) => (s % 60 === 0 ? `${s / 60}'` : `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`)
const intervalAbbrev = (faixa) =>
    faixa && `c/${faixa.min === faixa.max ? minutosCurto(faixa.min) : `${minutosCurto(faixa.min)} a ${minutosCurto(faixa.max)}`} de intervalo`

// Texto do card, abreviado como no caderno do treinador.
// - Série simples: uma linha ("5 x 400 m · c/PALM").
// - Quando o nado ou o material muda entre as séries de um (2x), (4x)...:
//   cabeçalho e uma linha por série
//     (4x) 3 x 200 m · c/2' de intervalo
//     1ª série: NAD · MD / PE / MD
//     2ª série: c/PÉ · ME / MD / ME
// - Pirâmides e grupos: uma metragem por linha, com o material do bloco.
// `intervalo` = { min, max } do intervalo entre as séries (ou null).
// Ordem do que vai em cada linha (o treinador lê assim): como vai nadar (NAD, c/PÉ...),
// a intensidade (A1, A2, NEG...), o(s) estilo(s) e por último o tempo (cd). Quando a
// série tem a descrição de cada série (1ª série, 2ª série...), o estilo e o tempo vão nela.
export function cardText(serie, variation, intervalo = null, intensidades = null, saidas = null) {
    const c = intervalAbbrev(intervalo)
    const nadoDaSerie = variation.nadoAbrev ?? (variation.nadoTexto ? abbreviate(variation.nadoTexto) : null) ??
        (variation.nados || variation.porSerie || !variation.nado || variation.nado === 'livre'
            ? null : abbreviate(variation.texto.slice(serie.texto.length).split(' · ')[1] ?? ''))
    // Material igual em todas as séries: vai no cabeçalho, uma vez só
    const seriesIguais = variation.series?.every((m) => m.join('+') === variation.series[0].join('+'))
    const materialDaSerie = ['serie_inteira', 'obrigatorio'].includes(variation.padrao) || seriesIguais
        ? materialAbbrev(seriesIguais ? variation.series[0] : variation.material) : null
    const materialPorSerie = variation.series && !seriesIguais ? variation.series : null
    // Como nadar: A1/A2/A3 como estão; AC, NEG, POS e final forte entre parênteses
    const I = intensidades
    const fmt = (v) => (/^A\d$/.test(v) || /^ritmo /.test(v) ? v : `(${v})`)
    const cdDe = (i) => (Array.isArray(saidas) && saidas[i] ? marcaText(saidas[i]) : null)
    // A série toda num ritmo só: a intensidade e o tempo uma vez
    const todasIguais = I && I.valores.every((v) => v === I.valores[0])
    const intensidadeToda = I ? (todasIguais ? fmt(I.valores[0]) : I.valores.map(fmt).join(' / ')) : null
    const cdTodo = I ? (todasIguais ? cdDe(0) : null) : cdDe(0)
    // Os estilos de cada série (mistura) ou o da série toda
    const nadosDa = (i) => {
        if (variation.porSerie) {
            // O melhor estilo aparece como ME
            const daSerie = variation.porSerie[i].map((n) => (n === variation.melhorEstilo ? 'ME'
                : n.includes('/') ? `${n.split('/').map((x) => NADO_ABREV[x] ?? x).join('/')} T/${variation.trocaACada}`
                    : NADO_ABREV[n] ?? n))
            return daSerie.every((n) => n === daSerie[0]) ? daSerie[0] : daSerie.join(' | ')
        }
        if (variation.nados) return NADO_ABREV[variation.nados[i]] ?? variation.nados[i]
        return nadoDaSerie
    }
    const linha = (...partes) => partes.filter(Boolean).join(' · ')
    // Série simples com um ritmo por repetição e saídas: uma linha por repetição
    const porRepeticao = I?.unidade === 'repeticao' && Array.isArray(saidas) && saidas.some(Boolean)
    // Grupos: a saída de cada distância (igual em todas as séries -> vai na linha do bloco)
    const porBloco = saidas?.porBloco
    const blocoIgual = porBloco?.map((col) => (col[0] && col.every((s) => s === col[0]) ? col[0] : null))
    const saidaNaSerie = porBloco && blocoIgual.some((s) => s === null) && porBloco.some((col) => col.some(Boolean))

    // Pirâmides e grupos
    if (serie.blocos.length > 1) {
        const linhas = []
        const porSerieNoGrupo = I?.unidade === 'serie'
        const cabecalho = linha((serie.vezes ?? 1) > 1 ? `(${serie.vezes}x)` : null, !I ? nadoDaSerie : null, c)
        if (cabecalho) linhas.push(cabecalho)
        const alternada = variation.padrao === 'piramide_alternada'
        serie.blocos.forEach((bloco, i) => {
            const vezes = bloco.vezes > 1 ? `(${bloco.vezes}x) ` : ''
            const material = variation.porBloco?.[i]
            const comoNada = material?.length > 0 ? materialAbbrev(material) : alternada ? 'NAD' : null
            const base = `${vezes}${bloco.repeticoes} x ${bloco.distancia} m`
            // Pirâmide com uma intensidade por distância: tudo na linha da distância
            if (I?.unidade === 'bloco') linhas.push(linha(base, comoNada, fmt(I.valores[i]), nadoDaSerie, cdDe(i)))
            else linhas.push(linha(base, comoNada, blocoIgual?.[i] && !saidaNaSerie ? marcaText(blocoIgual[i]) : null))
        })
        // A série toda num ritmo: material, intensidade e estilo numa linha
        if (I?.unidade === 'serie_toda' || (!porSerieNoGrupo && I?.unidade !== 'bloco')) {
            const resto = linha(materialDaSerie, I ? intensidadeToda : null, I ? nadoDaSerie : null)
            if (resto) linhas.push(resto)
        } else if (porSerieNoGrupo && materialDaSerie) {
            linhas.push(materialDaSerie)
        }
        // Estilos misturados (um por repetição, na ordem das linhas acima), quando a
        // intensidade não é por série (aí os estilos vão na linha de cada série)
        if (variation.porSerie && !porSerieNoGrupo) {
            if (variation.porSerie.length === 1) linhas.push(`Estilos: ${nadosDa(0)}`)
            else variation.porSerie.forEach((_, i) => linhas.push(`${ORDINAIS[i]} série: ${nadosDa(i)}`))
        }
        // Grupo repetido com intensidade por série
        if (porSerieNoGrupo) {
            I.valores.forEach((v, i) => {
                const material = materialPorSerie ? materialAbbrev(materialPorSerie[i]) : null
                // Saídas diferentes em cada série: "100 cd 1'55" / 75 cd 1'25""
                const cds = saidaNaSerie ? serie.blocos.map((b, j) => (porBloco[j][i] ? `${b.distancia} ${marcaText(porBloco[j][i])}` : null))
                    .filter(Boolean).join(' / ') : null
                linhas.push(`${ORDINAIS[i]} série: ${linha(material, fmt(v), nadosDa(i), cds)}`)
            })
        }
        return linhas.join('\n')
    }

    const base = abbreviate(withMeters(variation.textoDaSerie ?? serie.texto))
    const porSerie = materialPorSerie || variation.nados || variation.porSerie || (I?.unidade === 'serie' ? I.valores : null)
    if (!porSerie) {
        if (porRepeticao) {
            // 5 x 400 m · c/PÉ + PALM
            // 1º: A1 · CR · cd 6'50"
            return [linha(base, materialDaSerie, c), ...I.valores.map((v, i) => `${i + 1}º: ${linha(fmt(v), nadoDaSerie, cdDe(i))}`)].join('\n')
        }
        // Uma linha só: série · como nada · intensidade · estilo · tempo · intervalo
        return linha(base, materialDaSerie, intensidadeToda, nadoDaSerie, cdTodo, c)
    }

    // Uma linha por série: como nada · intensidade · estilo(s) · tempo
    const linhas = porSerie.map((_, i) => {
        const material = materialPorSerie ? materialAbbrev(materialPorSerie[i]) : null
        const intensidade = I ? fmt(I.unidade === 'serie' ? I.valores[i] : I.valores[0]) : null
        const cd = I?.unidade === 'serie' ? cdDe(i) : cdTodo
        return `${ORDINAIS[i]} série: ${linha(material, intensidade, nadosDa(i), cd)}`
    })
    return [linha(base, materialDaSerie, c), ...linhas].join('\n')
}

const ORDINAIS = ['1ª', '2ª', '3ª', '4ª', '5ª', '6ª', '7ª', '8ª', '9ª', '10ª']

// "2' de intervalo entre as séries" / "2' a 3' de intervalo entre as séries"
const minutos = (s) => (s % 60 === 0 ? `${s / 60}'` : `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"`)
function intervalText(faixa) {
    if (!faixa) return null
    const valor = faixa.min === faixa.max ? minutos(faixa.min) : `${minutos(faixa.min)} a ${minutos(faixa.max)}`
    return `${valor} de intervalo entre as séries`
}

// ---------- Escolha das séries ----------

// Quem nada pouco sem parar (até 100 m): divide as repetições na distância que
// ele aguenta ("(3x) 4 x 100" -> "(3x) 8 x 50"). Com pé de pato, os 75 ficam (e a
// série vai com pé de pato). Devolve a série como está, a adaptada ou null (não dá).
export function adaptToDistance(rules, serie, athlete) {
    const cfg = rules.quemNadaPouco
    const aguenta = SEM_PARAR[athlete.continuousDistance] ?? Infinity
    if (serie.porSensacao || serie.maiorDistancia <= aguenta) return serie
    if (!cfg || aguenta > cfg.paraQuemNadaAte) return serie
    const temPe = (athlete.equipment ?? []).includes('pe_de_pato')
    let exigePe = false
    const blocos = []
    for (const bloco of serie.blocos) {
        if (bloco.distancia <= aguenta) { blocos.push(bloco); continue }
        if (temPe && bloco.distancia <= cfg.comPeDePato) { exigePe = true; blocos.push(bloco); continue }
        // "Indo crawl, voltando medley" e trechos não dá para dividir
        if (bloco.distancia > cfg.maiorRepeticao || Array.isArray(bloco.nado) || bloco.trechos) return null
        const pedaco = [aguenta, 50, 25].find((d) => d <= aguenta && bloco.distancia % d === 0)
        if (!pedaco) return null
        blocos.push({ ...bloco, repeticoes: bloco.repeticoes * (bloco.distancia / pedaco), distancia: pedaco })
    }
    // Blocos iguais em seguida viram um só: "2 x 100, 2 x 100" -> "4 x 100"
    for (let i = blocos.length - 1; i > 0; i--) {
        const [a, b] = [blocos[i - 1], blocos[i]]
        if (a.distancia === b.distancia && (a.vezes ?? 1) === 1 && (b.vezes ?? 1) === 1 &&
            JSON.stringify({ ...a, repeticoes: 0 }) === JSON.stringify({ ...b, repeticoes: 0 })) {
            blocos.splice(i - 1, 2, { ...a, repeticoes: a.repeticoes + b.repeticoes })
        }
    }
    if (blocos.length === 1 && serie.blocos.length > 1 && (serie.vezes ?? 1) === 1) return null
    // Pirâmide que vira tudo igual (8 x 50, 8 x 50, 8 x 50) não serve
    if (blocos.length > 1 && blocos.every((b) => b.repeticoes === blocos[0].repeticoes && b.distancia === blocos[0].distancia)) return null
    const estrutura = /^(?:\(\d+x\) )?(?:(?:\(\d+x\) )?(?:\d+ x )?\d+(?:, )?)+/.exec(serie.texto)?.[0] ?? ''
    const resto = serie.texto.slice(estrutura.length).trim()
    const blocoTexto = (b) => `${(b.vezes ?? 1) > 1 ? `(${b.vezes}x) ` : ''}${b.repeticoes} x ${b.distancia}`
    const texto = [`${(serie.vezes ?? 1) > 1 ? `(${serie.vezes}x) ` : ''}${blocos.map(blocoTexto).join(', ')}`, resto]
        .filter(Boolean).join(' ')
    return describe({ ...serie, texto, blocos, ...(exigePe && { exigePe: cfg.comPeDePato }) })
}

// Só ritmo leve, sem velocidade, para quem nada pouco sem parar (condicionamento primeiro)
export const soRitmoLeve = (rules, athlete) => Boolean(rules.quemNadaPouco?.soRitmoLeve) &&
    (SEM_PARAR[athlete.continuousDistance] ?? Infinity) <= rules.quemNadaPouco.paraQuemNadaAte

// Segundos de tempo morto a cada troca de parte do treino (regra do treinador)
export const tempoMorto = (rules) => rules.tempoMorto?.segundosPorTroca ?? 0
// Minutos de tempo morto de um treino montado: uma troca entre cada parte nadada
export const minutosDeTroca = (rules, partes) =>
    Math.round((Math.max(0, partes.filter((p) => p.parte !== 'hidratacao').length - 1) * tempoMorto(rules)) / 60)

// O atleta, do jeito que a série principal enxerga: pela prova alvo (estilo da prova)
const NO_CRAWL = ['triatlo', 'maratona_aquatica']
export function athleteForMain(athlete) {
    const provas = athlete.provas?.length ? athlete.provas : athlete.prova ? [athlete.prova] : []
    const estilosDasProvas = provas.length ? [...new Set(provas.map((p) => p.estilo))] : NO_CRAWL.includes(athlete.modalidade) ? ['crawl'] : []
    if (estilosDasProvas.length === 0 || estilosDasProvas.includes('medley')) return athlete
    // Provas no crawl (triatlo, águas abertas, livre): só crawl. Provas num estilo: a principal
    // fica nesses estilos e no crawl (o "ME" é o estilo da prova principal)
    const estilos = estilosDasProvas.filter((e) => e !== 'crawl' && athlete.strokes?.includes(e))
    const principal = provas[0]?.estilo
    return {
        ...athlete,
        strokes: ['crawl', ...estilos],
        bestStroke: estilos.includes(principal) ? principal : estilos[0] ?? null,
    }
}

// ---------- Metros de cada estilo (resumo do Desempenho) ----------

const ESTILO_DA_ABREV = { CR: 'crawl', CO: 'costas', PE: 'peito', BO: 'borboleta' }
// Metros de cada estilo numa parte do treino, pelo que está escrito no card: os metros da parte
// divididos pelos estilos que aparecem (cada "CR", "PE"... é uma repetição ou uma série; medley
// conta 1/4 para cada estilo; "ME" é o melhor estilo). Sem estilo escrito: crawl (livre).
export function strokeMeters(texto, metros, melhorEstilo = null) {
    const peso = {}
    const somar = (estilo, w) => { peso[estilo] = (peso[estilo] ?? 0) + w }
    for (const [, abrev] of (texto ?? '').matchAll(/\b(CR|CO|PE|BO|MD|ME)\b/g)) {
        if (abrev === 'MD') for (const e of ['borboleta', 'costas', 'peito', 'crawl']) somar(e, 0.25)
        else if (abrev === 'ME') somar(melhorEstilo ?? 'crawl', 1)
        else somar(ESTILO_DA_ABREV[abrev], 1)
    }
    const total = Object.values(peso).reduce((t, w) => t + w, 0)
    if (!metros) return {}
    if (total === 0) return { crawl: metros }
    return Object.fromEntries(Object.entries(peso).map(([e, w]) => [e, Math.round((metros * w) / total)]))
}

// ---------- Estilo da prova na preparação toda ----------

// Parte dos treinos das outras provas na fase. Acumulação e Transição (usuário, 2026-11-30): quanto
// mais provas, menor a parte da prova alvo (65% com 1 outra, -10% a cada outra a mais), nunca abaixo
// de 40%. Sem a regra: 'parte' fixa (65/35, DEC-L15 L15.10 item 6).
export function parteDasOutrasProvas(cfg, fase, quantas) {
    const acc = (cfg?.porNumeroDeProvas?.fases ?? []).includes(fase) ? cfg.porNumeroDeProvas : null
    if (!acc) return cfg?.parte ?? 0
    const principal = Math.max(acc.minimo, acc.principal - acc.menosPorProva * Math.max(0, quantas - 1))
    return Math.round((1 - principal) * 100) / 100
}

// As outras provas do atleta além da principal: as da competição alvo e as importantes
// (prioridade B), sem repetir e só nos estilos que ele nada (medley: os quatro)
export function otherRaces(athlete) {
    const principal = athlete.prova ?? athlete.provas?.[0] ?? null
    const nada = new Set(athlete.strokes ?? [])
    const quatro = ['crawl', 'costas', 'peito', 'borboleta'].every((e) => nada.has(e))
    const chave = (p) => `${p.distancia}-${p.estilo}`
    const vistas = new Set(principal ? [chave(principal)] : [])
    return [...(athlete.provas ?? []), ...(athlete.provasImportantes ?? [])].filter((p) => {
        if (!p?.distancia || !p.estilo || vistas.has(chave(p))) return false
        vistas.add(chave(p))
        return p.estilo === 'medley' ? quatro : nada.has(p.estilo)
    }).map((p) => ({ ...p, modalidade: p.modalidade ?? principal?.modalidade ?? athlete.modalidade ?? null }))
}

// Estilos das provas (alvo e importantes) que o atleta treina além do crawl. Medley só se ele
// nada os quatro. Prova de crawl (livre, triatlo, águas abertas): nenhum.
export function raceStrokes(athlete) {
    const provas = athlete.provas?.length ? athlete.provas : athlete.prova ? [athlete.prova] : []
    const nada = new Set(athlete.strokes ?? [])
    const quatro = ['crawl', 'costas', 'peito', 'borboleta'].every((e) => nada.has(e))
    return [...new Set([...provas.map((p) => p.estilo), ...(athlete.estilosImportantes ?? []), ...(athlete.provasImportantes ?? []).map((p) => p.estilo)])]
        .filter((e) => e && e !== 'crawl' && (e === 'medley' ? quatro : nada.has(e)))
}

// Foco da série principal de cada treino com prova num estilo (regra do treinador): ~40% no
// estilo da prova, ~40% de crawl e ~20% de outros estilos (se o atleta nada outros). Sai na
// ordem que mantém as proporções (o que está mais atrasado entra primeiro).
export function styleFocusSchedule(rules, athlete, total) {
    const cfg = rules.estiloDaProva
    const todos = raceStrokes(athlete)
    if (!cfg || todos.length === 0) return Array(total).fill(null)
    // A prova principal num estilo fica com a parte da 'prova'; os estilos das outras provas
    // (da competição e importantes) entram na parte dos 'outros' estilos
    const principal = (athlete.prova ?? athlete.provas?.[0])?.estilo
    const estilos = principal && todos.includes(principal) ? [principal] : todos
    const preferidos = todos.filter((e) => !estilos.includes(e))
    const outros = (athlete.strokes ?? []).some((e) => e !== 'crawl' && !estilos.includes(e))
    const alvo = { prova: cfg.principal.prova + (outros ? 0 : cfg.principal.outros), crawl: cfg.principal.crawl, outros: outros ? cfg.principal.outros : 0 }
    const feitos = { prova: 0, crawl: 0, outros: 0 }
    return Array.from({ length: total }, (_, i) => {
        const cat = Object.keys(alvo).filter((k) => alvo[k] > 0)
            .sort((a, b) => (alvo[b] * (i + 1) - feitos[b]) - (alvo[a] * (i + 1) - feitos[a]))[0]
        feitos[cat]++
        return { categoria: cat, estilos, ...(cat === 'outros' && preferidos.length > 0 && { preferidos }) }
    })
}

const ehCrawl = (v) => v.nado === 'livre' && !v.nados && !v.porSerie && !v.nadoAbrev
// As variações da série para o foco do treino ('prova', 'crawl' ou 'outros'). Vazia: a série
// não serve para esse foco.
function variationsForFocus(rules, parte, serie, athlete, foco, variations, random) {
    const comEstilo = (estilos) => {
        if (!canSwimInStroke(serie.blocos)) return []
        const comoEstilo = { ...serie, outrosNados: [...new Set([...(serie.outrosNados ?? []), 'estilo'])] }
        const nadador = { ...athlete, strokes: ['crawl', ...estilos] }
        return seriesVariations(rules, parte, comoEstilo, nadador).filter((v) => estilos.includes(v.nado) && variationFits(v, athlete))
    }
    if (foco.categoria === 'crawl') return variations.filter(ehCrawl)
    if (foco.categoria === 'prova') {
        const simples = foco.estilos.filter((e) => e !== 'medley')
        const daProva = comEstilo(simples)
        if (foco.estilos.includes('medley')) {
            // Prova de medley: o medley (individual ou alternado) ou os estilos misturados
            const medley = seriesVariations(rules, parte, { ...serie, outrosNados: ['medley'] }, athlete).filter((v) => /medley/.test(v.nado) && variationFits(v, athlete))
            const mistura = drawMixedStrokes(rules, parte, serie, { ...athlete, strokes: athlete.estilosDoAtleta ?? athlete.strokes }, random)
            return [...daProva, ...medley, ...(mistura && variationFits(mistura, athlete) ? [mistura] : [])]
        }
        return daProva
    }
    // Outros estilos: o das outras provas (da competição e importantes), a série inteira nele
    if (foco.preferidos?.length) {
        const dasOutras = comEstilo(foco.preferidos.filter((e) => e !== 'medley'))
        const medley = foco.preferidos.includes('medley')
            ? seriesVariations(rules, parte, { ...serie, outrosNados: ['medley'] }, { ...athlete, strokes: athlete.estilosDoAtleta ?? athlete.strokes })
                .filter((v) => /medley/.test(v.nado) && variationFits(v, athlete))
            : []
        if (dasOutras.length + medley.length > 0) return [...dasOutras, ...medley]
    }
    // Senão, a série num estilo que não é o da prova, ou os estilos misturados
    const todos = athlete.estilosDoAtleta ?? athlete.strokes ?? []
    const outros = todos.filter((e) => e !== 'crawl' && !foco.estilos.includes(e))
    const mistura = drawMixedStrokes(rules, parte, serie, { ...athlete, strokes: todos }, random)
    return [...comEstilo(outros), ...(mistura && variationFits(mistura, athlete) ? [mistura] : [])]
}

// O atleta pode fazer essa série? (distância sem parar, estilos, piscina, tempo de aula)
function seriesFits(serie, athlete) {
    if (!serie.usos.includes('treino')) return false
    if (!fitsSession(serie, athlete.sessionMinutes)) return false
    if (!serie.piscinas.includes(athlete.poolLength)) return false
    // Adaptada com pé de pato: aguenta até 75 m
    const aguenta = Math.max(SEM_PARAR[athlete.continuousDistance], serie.exigePe ?? 0)
    if (serie.maiorDistancia > aguenta) return false
    // Séries curtas, só para quem nada pouco sem parar
    if (serie.paraQuemNadaAte !== undefined && SEM_PARAR[athlete.continuousDistance] > serie.paraQuemNadaAte) return false
    if (!serie.exige.estilos.every((s) => athlete.strokes.includes(s))) return false
    if (serie.exige.outroEstilo && !athlete.strokes.some((s) => s !== 'crawl')) return false
    return true
}

// A variação cabe para o atleta? (material que ele tem, piscina)
function variationFits(variation, athlete) {
    if (!variation.material.every((m) => athlete.equipment.includes(m))) return false
    if (variation.piscinas && !variation.piscinas.includes(athlete.poolLength)) return false
    return true
}

// Sorteio com peso: [{ item, peso }]
function weightedPick(options, random) {
    const total = options.reduce((s, o) => s + o.peso, 0)
    let r = random() * total
    for (const o of options) {
        r -= o.peso
        if (r < 0) return o.item
    }
    return options.at(-1).item
}

// Escolhe a série e a variação de uma parte, perto do tempo da parte.
// Evita as séries usadas nos últimos treinos e, na 2ª principal, segue a regra
// de alternar crawl e estilo.
function pickForPart(args) {
    const { rules, parte, bloqueadas } = args
    // A série do treino anterior não se repete (só se não houver outra que sirva). Na 2ª
    // principal, não repetir vale mais que alternar crawl e estilo: se só a série de
    // ontem serve como estilo, vai outra (sem repetir), mesmo sem alternar.
    const semRepetir = (rules.naoRepetirNoTreinoSeguinte?.partes ?? []).includes(parte) && bloqueadas?.size > 0
    const escolher = (a) => (semRepetir && pickAmong(a, bloqueadas)) ||
        (semRepetir && a.primeiraPrincipal && pickAmong({ ...a, semAlternar: true }, bloqueadas)) ||
        pickAmong(a, null)
    // Com o foco de estilo do treino (prova num estilo); sem série que sirva, sem o foco
    return (args.focoDeEstilo && escolher(args)) || escolher({ ...args, focoDeEstilo: null })
}

// Séries (2x), (3x), (4x)...: as opções de quantas séries o atleta faz (a escrita
// primeiro). De `minimo` até o número escrito + `aumentarAte` do nível.
export function setOptions(rules, parte, serie, level, sessionMinutes = null) {
    const cfg = rules.seriesAjustaveis
    const escrito = /^\((\d+)x\) /.exec(serie.texto)
    if (!cfg || !cfg.partes.includes(parte) || !escrito || serie.materialPorSerie) return [serie]
    const n = Number(escrito[1])
    const doGrupo = serie.vezes === n
    const doBloco = !doGrupo && serie.blocos.length === 1 && serie.blocos[0].vezes === n
    if (!doGrupo && !doBloco) return [serie]
    const ate = Math.min(cfg.maximo, n + (cfg.aumentarAte?.[level] ?? 0))
    const opcoes = [serie]
    // Aula curta (30 min): qualquer nível pode fazer uma série só
    const aulaCurta = sessionMinutes !== null && sessionMinutes <= (cfg.aulaCurtaAteMinutos ?? 0)
    const minimo = aulaCurta ? 1 : cfg.minimoPorNivel?.[level] ?? cfg.minimo
    for (let vezes = Math.min(minimo, n); vezes <= ate; vezes++) {
        if (vezes === n) continue
        opcoes.push(describe({
            ...serie,
            // Uma série só: sem o "(1x)"
            texto: serie.texto.replace(escrito[0], vezes === 1 ? '' : `(${vezes}x) `),
            ...(doGrupo ? { vezes } : { blocos: [{ ...serie.blocos[0], vezes }] }),
        }))
    }
    return opcoes
}

function pickAmong({ rules, library, parte, budget, alvo = null, athlete, pace, random, recentes, primeiraPrincipal, semAlternar = false, focoDeEstilo = null }, evitar) {
    const candidatas = []
    // Passar do tempo é pior que ficar um pouco abaixo (a aula tem hora para acabar)
    const foraDoTempo = (segundos) => (segundos > budget ? 1.5 : 1) * Math.abs(segundos - budget)
    // Partes com meta em metros (DEC-C83): a distância da meta, contada em segundos pelo ritmo médio
    const foraDaMeta = (serie, segundos) => (alvo
        ? (metrosDaSerie(serie) > alvo.metros ? 1.5 : 1) * Math.abs(metrosDaSerie(serie) - alvo.metros) * alvo.porMetro
        : foraDoTempo(segundos))
    for (const daBiblioteca of library[parte] ?? []) {
        const original = adaptToDistance(rules, daBiblioteca, athlete)
        if (!original || !seriesFits(original, athlete)) continue
        if (evitar?.has(original.id) || (original.familia && evitar?.has(`familia:${original.familia}`))) continue
        if (primeiraPrincipal && original.id === primeiraPrincipal.serie.id) continue
        // (2x), (3x), (4x)...: o número de séries que melhor cabe no tempo da parte.
        // Fora as que ficariam iguais à do treino anterior (ex.: (4x) 4 x 50 e (6x) 4 x 50 viram (3x) 4 x 50)
        // (e a 2ª principal nunca igual à 1ª, mesmo vindo de outra série da biblioteca)
        const opcoes = setOptions(rules, parte, original, athlete.level, athlete.sessionMinutes)
            // Recuperação do Intermediário 3 em diante: só velocidade curta (4 a 6 x até 25 m, uma série)
            .filter((s) => parte !== 'velocidade' || !athlete.velocidadeCurta ||
                (!/^\(/.test(s.texto) && s.blocos.length === 1 && s.blocos[0].distancia <= 25 && s.blocos[0].repeticoes >= 4 && s.blocos[0].repeticoes <= 6))
            .filter((s) => !evitar?.has(`texto:${s.texto}`) && s.texto !== primeiraPrincipal?.serie.texto)
        if (opcoes.length === 0) continue
        const serie = opcoes.length === 1 ? opcoes[0] : opcoes
            .map((s) => ({ s, fora: foraDaMeta(s, estimateSeconds(rules, parte, s, { material: [] }, athlete, pace)) }))
            .reduce((melhor, o) => (o.fora < melhor.fora ? o : melhor)).s
        // Série adaptada com os 75 m: só com pé de pato
        const serve = (v) => variationFits(v, athlete) && (!serie.exigePe || v.material.includes('pe_de_pato'))
        let variations = seriesVariations(rules, parte, serie, athlete).filter(serve)
        // Borboleta na principal: só até 100 m, mais rara, e quase nunca com palmar + pull buoy
        if (parte === 'principal') variations = butterflyRule(rules, serie, variations, athlete)
        const mistura = drawMixedStrokes(rules, parte, serie, athlete, random)
        if (mistura && serve(mistura)) variations.push(mistura)
        // Prova num estilo: o foco do treino (estilo da prova, crawl ou outros estilos)
        if (focoDeEstilo) {
            variations = variationsForFocus(rules, parte, serie, athlete, focoDeEstilo, variations, random).filter(serve)
            if (parte === 'principal') variations = butterflyRule(rules, serie, variations, athlete)
        }
        if (primeiraPrincipal && !semAlternar) {
            variations = variations.filter((variation) =>
                allowedAsSecondMain(rules, primeiraPrincipal, { serie, variation }, athlete.strokes))
        }
        if (parte === 'principal') variations = returnStrokeLimits(rules, serie, variations)
        if (variations.length === 0) continue
        // Tempo da série: o da variação sem material (o material muda pouco o tempo)
        const segundos = estimateSeconds(rules, parte, serie, variations[0], athlete, pace)
        candidatas.push({ serie, variations, segundos })
    }
    if (candidatas.length === 0) return null

    // As que mais se aproximam do tempo da parte; as usadas recentemente perdem prioridade
    // Repetir uma série recente custa como passar 1 minuto do tempo: varia sem
    // estourar a aula nas partes com poucas séries (solto, soltura)
    // (cada vez que a série apareceu nos últimos treinos conta, pelo id e como saiu)
    // Pelo feedback: faltou ar -> repetições curtas (até 50 m); faltou força -> palmar
    // ou palmar + pull buoy, sem pé de pato (para os braços empurrarem mais água)
    const foco = parte === 'principal' ? athlete.foco : null
    const comPalmar = (v) => v.material.includes('palmar') && !v.material.includes('pe_de_pato')
    // Prova de peito (ou medley): a perna sem pé de pato (com ele não dá a pernada de peito)
    const pernaDePeito = parte === 'perna' && (athlete.estilosDaProva ?? []).some((e) => e === 'peito' || e === 'medley')
    const semPe = (v) => !v.material.includes('pe_de_pato')
    const bonus = (c) => (foco === 'respiracao' && c.serie.maiorDistancia <= 50 ? 90 : 0) +
        (foco === 'forca' && c.variations.some(comPalmar) ? 90 : 0) +
        (pernaDePeito && c.variations.some(semPe) ? (rules.estiloDaProva?.perna?.bonusSemPeDePato ?? 0) : 0)
    // (o solto e a soltura podem repetir: lá, só o tempo conta)
    const variar = (rules.naoRepetirNoTreinoSeguinte?.partes ?? []).includes(parte)
    const distancia = (c) => foraDaMeta(c.serie, c.segundos) - bonus(c) + (variar ? 60 * (recentes.vezes(c.serie.id) +
        recentes.vezes(`texto:${c.serie.texto}`) + (c.serie.familia ? recentes.vezes(`familia:${c.serie.familia}`) : 0)) : 0)
    // Sorteia só entre as que ficam perto da melhor (até 1 min ou 15% do tempo da parte a mais)
    const ordenadas = candidatas.sort((a, b) => distancia(a) - distancia(b))
    const limite = distancia(ordenadas[0]) + Math.max(60, budget * 0.15)
    const melhores = ordenadas.filter((c) => distancia(c) <= limite).slice(0, 3)
    const escolhida = weightedPick(melhores.map((c) => ({ item: c, peso: c.serie.peso })), random)
    // Estilos misturados (quem nada outros estilos): saem em 'misturaDeNados.chance' das séries
    // em que cabem (antes era uma variação entre muitas de crawl e quase nunca saía)
    const misturada = escolhida.variations.find((v) => v.nado === 'misto')
    const chanceDaMistura = rules.misturaDeNados?.chance
    const outras = escolhida.variations.filter((v) => v !== misturada || chanceDaMistura === undefined)
    const variation = misturada && (outras.length === 0 || (chanceDaMistura !== undefined && random() < chanceDaMistura)) ? misturada
        : weightedPick(outras.map((v) => ({
            item: v, peso: (v.peso ?? 1) * (foco === 'forca' && comPalmar(v) ? 4 : 1) * (pernaDePeito && semPe(v) ? rules.estiloDaProva?.perna?.pesoSemPeDePato ?? 1 : 1),
        })), random)
    const segundos = estimateSeconds(rules, parte, escolhida.serie, variation, athlete, pace)
    return { serie: escolhida.serie, variation, segundos }
}

// ---------- Datas ----------

const toIso = (date) => date.toISOString().slice(0, 10)

// Próximos dias de treino (dias da semana da anamnese), a partir de hoje
export function trainingDates(today, trainingDays, dias = DIAS_PADRAO) {
    const start = new Date(`${today}T12:00:00Z`)
    const dates = []
    for (let i = 0; i < dias; i++) {
        const day = new Date(start.getTime() + i * 86_400_000)
        if (trainingDays.includes(day.getUTCDay())) dates.push(toIso(day))
    }
    return dates
}

// ---------- Montagem ----------

// Monta um treino: uma série para cada parte da estrutura do nível e do tempo de aula.
// Técnica (educativos): módulo separado, carregado uma vez
let tecnicaPadrao = null
const tecnicaDoApp = () => (tecnicaPadrao ??= loadTecnica())
// Saída (a/c) do A1, A2 e A3 nas séries do Específico: a mesma conta do Geral (tabela do
// teste de 400 m, fator do estilo e o descanso escrito na série). Sem tempos: null.
const saidaDoEspecifico = (rules, athlete) => (athlete.tabela
    ? (b, estilo) => saidaFor(rules, athlete, { distancia: b.dist, repeticoes: b.rep, intensidade: b.ritmo, descanso: b.descanso }, b.ritmo,
        estilo ? fatorDoEstilo(rules, athlete, estilo) : 1)
    : null)

// Modelo Específico da prova (módulo separado): só nos treinos da Transição e da Realização
let especificoPadrao = null
const especificoDoApp = () => (especificoPadrao ??= loadEspecifico())
// Treino de saúde/emagrecimento (módulo separado): só nos dias de saúde
let saudePadrao = null
const saudeDoApp = () => (saudePadrao ??= loadSaude())

// Tempo da série com as intensidades sorteadas (o descanso do iniciante muda com elas): a série
// toda ou cada bloco na sua; nas outras formas (por série, por repetição), a média das intensidades
function segundosComIntensidades(rules, escolha, athlete, pace) {
    const { serie, variation, intensidades } = escolha
    const { unidade, valores } = intensidades
    const com = (f) => estimateSeconds(rules, 'principal', { ...serie, blocos: serie.blocos.map((b, i) => ({ ...b, intensidade: f(i) })) }, variation, athlete, pace)
    if (unidade === 'serie_toda') return com(() => valores[0])
    if (unidade === 'bloco' && valores.length === serie.blocos.length) return com((i) => valores[i])
    const validos = valores.filter((v) => /^A[123]$/.test(v))
    if (validos.length === 0) return escolha.segundos
    return validos.reduce((t, v) => t + com(() => v), 0) / validos.length
}

// Dias entre os treinos de uma principal só, pelos treinos por semana
const intervaloDaPrincipalUnica = (cfg, porSemana) =>
    porSemana <= 1 ? cfg.diasCom1xPorSemana : porSemana >= (cfg.aPartirDe ?? 4) ? cfg.diasAPartirDe : cfg.dias

// Tempo de cada série principal (DEC-L28). Uma: tudo. Duas: a maior com 50 a 70% (padrão 2/3 em
// metade dos treinos, senão sorteado na faixa), e qual delas é a maior também sai no sorteio; a
// menor precisa ter `minimoDaMenor` metros (pelo ritmo médio), senão fica uma só
export function fatiasDasPrincipais(rules, principais, segundos, porMetro, random = Math.random) {
    if (principais < 2) return [segundos]
    const cfg = rules.divisao?.duasPrincipais ?? {}
    const [min, max] = cfg.maior ?? [0.5, 0.7]
    const maior = random() < 0.5 ? cfg.padrao ?? 2 / 3 : min + random() * (max - min)
    const menor = segundos * (1 - maior)
    if (menor / porMetro < (cfg.minimoDaMenor ?? 400)) return [segundos]
    return random() < 0.5 ? [segundos * maior, menor] : [menor, segundos * maior]
}

// AC pelo nível (pendência 39, usuário, 2026-12-05): Iniciante 1 e 2 e Intermediário 1 só fazem AC se competem
// em prova de 50 ou 100 m
const SUBNIVEIS_SEM_AC = ['iniciante1', 'iniciante2', 'intermediario1']
export function semACPeloNivel(athlete) {
    if (!SUBNIVEIS_SEM_AC.includes(athlete.subnivel)) return false
    const provas = [...(athlete.provas ?? []), ...(athlete.prova ? [athlete.prova] : [])]
    return !provas.some((p) => Number(p?.distancia) === 50 || Number(p?.distancia) === 100)
}

// Nado contínuo da série de teste (ou em partes, no dia de saúde do iniciante): a parte e os segundos
export function nadoContinuo(rules, athlete, pace) {
    const { distancia } = athlete.serieDeTeste
    const estilo = ['costas', 'peito'].includes(athlete.prova?.estilo) && athlete.strokes?.includes(athlete.prova.estilo) ? athlete.prova.estilo : 'crawl'
    const fator = fatorDoEstilo(rules, athlete, estilo)
    const abrev = { crawl: 'CR', costas: 'CO', peito: 'PE' }[estilo]
    const { fracionado } = athlete.serieDeTeste
    // Iniciante no dia de saúde: o nado contínuo vai em partes (ex.: 8 x 50 m com 20" de descanso)
    const reps = fracionado ? Math.max(1, Math.round(distancia / fracionado.repeticao)) : 1
    const segundos = Math.round((distancia / 100) * pace * (rules.serieDeTeste?.ritmo ?? 1.15) * fator) + (reps - 1) * (fracionado?.descanso ?? 0)
    const continuo = fracionado ? {
        parte: 'continuo', titulo: 'Nado em partes', serieId: 'nado-fracionado', serieTexto: `${distancia} m em partes`,
        texto: `${reps} x ${fracionado.repeticao} m · ${abrev} · A1 · D${fracionado.descanso}" de descanso`,
        observacao: 'Nade todas as repetições em ritmo leve. Conforme for ficando fácil, a metragem aumenta aos poucos.',
        nado: estilo, material: [], metros: reps * fracionado.repeticao, minutos: Math.round(segundos / 60), fracionado: true,
    } : {
        parte: 'continuo', titulo: NOMES_DAS_PARTES.continuo, serieId: 'nado-continuo', serieTexto: `${distancia} m contínuo`,
        texto: `${distancia} m · ${abrev} · sem parar, em ritmo leve`,
        observacao: 'Nade a distância toda sem parar, no seu ritmo. Se precisar parar, tudo bem: conte isso ao concluir o treino.',
        nado: estilo, material: [], metros: distancia, minutos: Math.round(segundos / 60),
    }
    return { continuo, segundos }
}

// O nado contínuo de um treino já montado passa para outra distância (pendência 15, usuário, 2026-12-06): só ele
// muda; o resto do treino fica como está. Se o treino ficar bem mais longo (mais de 'folgaEmMinutos' a mais), a
// principal diminui só o que passou (no máximo 'cortaAte' dela). Devolve o treino novo ou null (sem contínuo).
export function trocarContinuo(rules, athlete, treino, distancia, pace) {
    const i = treino.partes.findIndex((p) => p.parte === 'continuo')
    const antes = treino.plano?.serieDeTeste
    if (i < 0 || !antes) return null
    const serieDeTeste = { ...antes, distancia }
    const doTexto = nadoContinuo(rules, { ...athlete, serieDeTeste }, pace).continuo
    // (os minutos: proporcionais aos do contínuo que estava no treino, no mesmo ritmo)
    const minutosAntes = treino.partes[i].minutos ?? 0
    const continuo = antes.distancia ? { ...doTexto, minutos: Math.round(minutosAntes * distancia / antes.distancia) } : doTexto
    let novo = { partes: treino.partes.map((p, k) => (k === i ? continuo : p)), plano: { ...treino.plano, serieDeTeste } }
    const cfg = rules.serieDeTeste?.trocaNoTreino ?? {}
    const amais = continuo.minutos - minutosAntes
    const principal = novo.partes.find((p) => p.parte === 'principal')
    if (principal?.minutos && amais > (cfg.folgaEmMinutos ?? 3)) {
        const razao = Math.max(1 - (cfg.cortaAte ?? 0.3), 1 - (amais - (cfg.folgaEmMinutos ?? 3)) / principal.minutos)
        novo = rescaleTraining(rules, athlete, novo, razao)
    }
    return novo
}

// Gerador novo: ajuste do pé de pato (C13) e microteste (C11, C38) na montagem da principal (o card refeito)
function partesNovasComAjuste(rules, athlete, partes, ajuste) {
    const pronto = prepareAthlete(rules, athlete)
    return partes.map((p) => {
        const m = p._montagem
        if (p.parte !== 'principal' || !m?.novo) return p
        const serie = ajusteDoPeNaSerie(m.serie, m.variacao, ajuste)
        if (!serie) return p
        const nova = { ...m, serie }
        return { ...p, ...escritaDaMontagem(rules, pronto, nova), _montagem: nova }
    })
}
function microtesteNovo(rules, athlete, partes, tipo, segundos = 5) {
    const pronto = prepareAthlete(rules, athlete)
    let feito = false
    const novas = partes.map((p) => {
        const m = p._montagem
        if (feito || p.parte !== 'principal' || !m?.novo) return p
        const serie = desafioNaSerie(m.serie, m.variacao, tipo, segundos)
        if (!serie) return p
        feito = true
        const nova = { ...m, serie }
        const oQue = pronto.tabela ? `a saída dessa série está ${segundos}" mais rápida` : `o descanso dessa série está ${segundos}" menor`
        const deSempre = pronto.tabela ? 'a saída de sempre' : 'o descanso de sempre'
        const aviso = `Desafio: ${tipo === 'pe' ? 'com pé de pato, ' : ''}${oQue}. Se não der, volte para ${deSempre}.`
        return { ...p, ...escritaDaMontagem(rules, pronto, nova), _montagem: nova, aviso, microteste: { tipo, segundos } }
    })
    return feito ? { partes: novas, microteste: { tipo, segundos } } : { partes, microteste: null }
}

// Reserva do gerador novo (Etapa 3): uma parte (não a principal) da biblioteca antiga, quando a biblioteca
// nova não tem série que sirva para o atleta (o plano anota a falta: faltouNaBiblioteca)
export function parteDaBibliotecaAntiga({ rules, library, athlete, parte, metros, pace, random = Math.random, recentes, bloqueadas = null }) {
    const porMetro = segundosPorMetro(rules, athlete, pace)
    const escolha = pickForPart({ rules, library, parte, budget: metros * porMetro, alvo: { metros, porMetro }, athlete, pace, random, recentes, primeiraPrincipal: null, bloqueadas, focoDeEstilo: null })
    if (!escolha) return null
    if (parte === 'velocidade') escolha.variation = withSpeedStroke(rules, escolha.variation, athlete, random)
    if (parte === 'perna') {
        const distancia = Math.max(...escolha.serie.blocos.map((b) => b.distancia))
        const repeticoes = escolha.serie.blocos.reduce((s, b) => s + (b.vezes ?? 1) * b.repeticoes, 0)
        const { _distancia, _repeticoes, ...comEstilo } = withLegStroke(rules, { ...escolha.variation, _distancia: distancia, _repeticoes: repeticoes }, athlete, random)
        void _distancia
        void _repeticoes
        escolha.variation = comEstilo
    }
    escolha.variation = rotateSetMaterials(rules, parte, escolha.serie, escolha.variation, null, athlete, random)
    escolha.variation = peitoSemPalmarEBoia(rules, escolha.serie, escolha.variation, athlete, random)
    const faixa = intervalRangeFor(rules, parte, escolha.serie, athlete.level)
    const montagem = partMontage(parte, escolha.serie, escolha.variation, faixa, null, athlete)
    const { texto, aviso } = renderPart(rules, athlete, montagem)
    const intervalo = intervalText(faixa)
    return {
        segundos: escolha.segundos,
        parte: {
            parte, titulo: NOMES_DAS_PARTES[parte], serieId: escolha.serie.id, serieTexto: escolha.serie.texto, texto, ...(aviso && { aviso }),
            _montagem: montagem, ...(intervalo && { intervalo }), nado: escolha.variation.nado, material: escolha.variation.material,
            ...(escolha.serie.observacao && { observacao: escolha.serie.observacao }),
            metros: escolha.serie.volume, minutos: Math.round(escolha.segundos / 60), bibliotecaAntiga: true,
        },
    }
}

function buildTraining({ rules, library, athlete, pace, random, recentes, proibidas = [], bloqueadas, fatorPrincipal = 1, tecnica = null, estadoTecnica = null, focoDoEstilo = null, volumeDaEtapa = 1, numero = 1 }) {
    // (avançado com "sim" no PAR-Q na 1ª periodização: velocidade aos poucos, `athlete.fatorDaVelocidade`)
    const leve = soRitmoLeve(rules, athlete) || Boolean(athlete.soLeve) || athlete.fatorDaVelocidade === 0
    // (intermediário recém-promovido na Acumulação: sem velocidade, DEC-C16; os 10% vão para a principal)
    const semVelocidade = leve || (athlete.velocidadeDoIntermediario === 'recem' && athlete.fase === 'acumulacao')
    let estrutura = partsForLevel(rules, athlete.level, athlete.sessionMinutes).filter((p) => !semVelocidade || p !== 'velocidade')
    const pesoDa = (p) => (pesosDasPartes(rules)[p] ?? 0) * (p === 'velocidade' ? athlete.fatorDaVelocidade ?? 1 : 1)
    // Com o nado contínuo (série de teste), ele fica no lugar da 2ª série principal
    if (athlete.serieDeTeste) {
        const primeira = estrutura.indexOf('principal')
        estrutura = estrutura.filter((p, i) => p !== 'principal' || i === primeira)
    }
    const pausas = estrutura.map((p) => pauseOf(rules, p)).filter(Boolean)
    // Tempo morto: a troca de uma parte para a outra (1' cada; a hidratação já é parada)
    const trocas = Math.max(0, estrutura.filter((p) => !pauseOf(rules, p)).length - 1 + (athlete.serieDeTeste ? 1 : 0))
    const segundosLivres = (athlete.sessionMinutes - pausas.reduce((s, p) => s + p.minutos, 0)) * 60 - trocas * tempoMorto(rules)
    // Metros do treino = tempo de nado ÷ ritmo médio; cada parte com a sua % (múltiplos de 50 m)
    const porMetro = segundosPorMetro(rules, athlete, pace)
    const metrosDoTreino = segundosLivres / porMetro
    const multiplo = rules.divisao?.multiplo ?? 50
    const principais = estrutura.filter((p) => p === 'principal').length

    const escolhas = new Map() // posição na estrutura -> escolha
    // A série principal segue a prova alvo: prova no crawl (triatlo, águas abertas, livre)
    // só crawl; prova num estilo: ele é o "melhor estilo" da principal
    // (com os estilos que ele nada, para os "outros estilos" do foco do treino)
    const daPrincipal = { ...athleteForMain(athlete), estilosDoAtleta: athlete.strokes }
    // Triatlo e maratona aquática: o aquecimento e a velocidade também são de crawl
    const soCrawl = NO_CRAWL.includes(athlete.modalidade) ? { ...athlete, strokes: ['crawl'], bestStroke: null } : athlete
    const doAtleta = (parte) => (parte === 'principal' ? daPrincipal : ['aquecimento', 'velocidade'].includes(parte) ? soCrawl : athlete)
    const escolher = (i, budget, primeiraPrincipal = null, alvo = null) => {
        const parte = estrutura[i]
        // Prova num estilo: a 1ª série principal segue o foco do treino (prova, crawl ou outros)
        const focoDeEstilo = parte === 'principal' && !primeiraPrincipal ? focoDoEstilo : null
        // Depois da série balizadora: a principal sem repetições da metragem dela (usuário, 2026-12-06)
        const semRep = parte === 'principal' ? metragemProibida(proibidas) : null
        const sem100 = Boolean(semRep)
        const daParte = sem100 ? { ...library, principal: (library.principal ?? []).filter((s) => !(s.blocos ?? []).some((b) => Number(b.distancia) === semRep)) } : library
        const escolha = (sem100 && pickForPart({ rules, library: daParte, parte, budget, alvo, athlete: doAtleta(parte), pace, random, recentes, primeiraPrincipal, bloqueadas, focoDeEstilo })) ||
            pickForPart({ rules, library, parte, budget, alvo, athlete: doAtleta(parte), pace, random, recentes, primeiraPrincipal, bloqueadas, focoDeEstilo })
        if (escolha) {
            escolhas.set(i, escolha)
            recentes.add(escolha.serie.id)
            recentes.add(`texto:${escolha.serie.texto}`)
            if (escolha.serie.familia) recentes.add(`familia:${escolha.serie.familia}`)
        }
        return escolha
    }

    // Técnica: no aquecimento OU no solto depois da velocidade (nunca nos dois)
    const soltoDepoisDaVelocidade = estrutura.some((p, i) => p === 'solto' && estrutura[i - 1] === 'velocidade')
    const parteComTecnica = tecnica ? parteDaTecnica({ tecnica, athlete, soltoDepoisDaVelocidade, random }) : null

    // Volume da etapa no treino todo (DEC-L02 + DEC-C84): a redução sai 50% da principal, 25% da
    // perna, 12,5% da velocidade e 12,5% do aquecimento ou da soltura (alternando); o solto não reduz
    const reducao = reducaoDaEtapa(rules, estrutura, segundosLivres * Math.max(0, 1 - volumeDaEtapa), numero)
    // 1º as partes que não são a principal, cada uma com a sua % dos metros
    let usado = 0
    estrutura.forEach((parte, i) => {
        if (parte === 'principal' || pauseOf(rules, parte)) return
        const metros = Math.max(0, Math.round(((metrosDoTreino * pesoDa(parte)) / 100 - (reducao[parte] ?? 0) / porMetro) / multiplo) * multiplo)
        const escolha = escolher(i, metros * porMetro, null, { metros, porMetro })
        // Com a redução da etapa, a série menor ainda pode passar da meta (ex.: perna de 400 m):
        // ela perde repetições até chegar perto, em múltiplos de 50 m (DEC-C84)
        if (escolha && reducao[parte] && metros > 0 && metrosDaSerie(escolha.serie) > metros * 1.15) {
            const total = metrosDaSerie(escolha.serie)
            const menor = scaleSeries(escolha.serie, Math.max(50, Math.floor(metros / 50) * 50))
            // (sem virar a mesma série do treino anterior: aí fica a maior)
            if (menor && describe(menor).volume < total && !bloqueadas?.has(`texto:${menor.texto}`)) {
                escolha.serie = { ...menor, volume: describe(menor).volume }
                escolha.segundos = estimateSeconds(rules, parte, menor, escolha.variation, doAtleta(parte), pace)
            }
        }
        if (escolha) usado += escolha.segundos
        // Técnica no aquecimento e no solto depois da velocidade (técnica cansado)
        const comTecnica = parte === parteComTecnica && (parte === 'aquecimento' || estrutura[i - 1] === 'velocidade')
        if (escolha && comTecnica) {
            escolha.tecnica = montarTecnica({ tecnica, athlete: doAtleta(parte), parte, pace, random, recentes, estado: estadoTecnica })
            if (escolha.tecnica) usado += escolha.tecnica.segundos
        }
    })
    // Nado contínuo (série de teste): antes da série principal, e o tempo dele sai da principal
    let continuo = null
    if (athlete.serieDeTeste) {
        const nc = nadoContinuo(rules, athlete, pace)
        continuo = nc.continuo
        usado += nc.segundos
    }
    // 2º a série principal fica com o tempo que sobrou (dividido se forem duas)
    // (o feedback e o condicionamento aumentam ou diminuem esse tempo: `fatorPrincipal`)
    // (a redução da etapa sai do tempo todo: o que as outras partes já perderam volta para a principal,
    // que fica só com a parte dela)
    const reducaoTotal = Object.values(reducao).reduce((x, y) => x + y, 0)
    const tempoDasPrincipais = Math.max(0, segundosLivres - usado - reducaoTotal) * fatorPrincipal
    // Duas principais (DEC-L28): dividem o tempo, a maior com 50 a 70% (padrão 2/3), sorteando qual
    // das duas é a maior; a menor com no mínimo 400 m, senão fica uma principal só com tudo
    const fatias = athlete.umaPrincipal ? [tempoDasPrincipais] : fatiasDasPrincipais(rules, principais, tempoDasPrincipais, porMetro, random)
    const posicoes = estrutura.flatMap((p, i) => (p === 'principal' ? [i] : []))
    // (uma principal só: a troca da 2ª volta para a 1ª)
    if (fatias.length < principais) fatias[0] += (principais - fatias.length) * tempoMorto(rules) * fatorPrincipal
    let primeiraPrincipal = null
    estrutura.forEach((parte, i) => {
        if (parte !== 'principal') return
        const fatia = fatias[posicoes.indexOf(i)]
        if (fatia === undefined) return
        const escolha = escolher(i, fatia, primeiraPrincipal)
        if (escolha && !primeiraPrincipal) primeiraPrincipal = escolha
        // Como nadar a série principal (A1/A2/A3, AC, NEG, POS ou final forte)
        if (escolha) {
            // Quem nada pouco sem parar, ou série escrita toda em A1 (ex.: as de 25 m do
            // condicionamento): a série toda em ritmo leve
            const toda = escolha.serie.blocos.every((b) => b.intensidade === 'A1')
            const sorteio = leve || toda
                ? { tipo: 'intensidades', unidade: 'serie_toda', valores: ['A1'], variation: escolha.variation }
                : drawIntensities(rules, escolha.serie, escolha.variation, athlete, {
                    proibidas: athlete.tabela && !semACPeloNivel(athlete) ? proibidas : [...proibidas, 'AC'], random, fase: athlete.fase ?? null,
                    tipos: athlete.tiposDaEtapa,
                })
            if (sorteio) {
                escolha.variation = sorteio.variation
                escolha.intensidades = { tipo: sorteio.tipo, unidade: sorteio.unidade, valores: sorteio.valores }
                // Iniciante: o descanso depende da intensidade sorteada; o tempo estimado usa o mesmo do card (DEC-L27)
                if (athlete.level === 'iniciante' && usesIntensityRest(rules, athlete)) {
                    escolha.segundos = segundosComIntensidades(rules, escolha, doAtleta('principal'), pace)
                }
            }
        }
    })

    // A técnica não pode fazer o treino passar do tempo (a série principal já está no
    // mínimo): sai primeiro a do solto, depois a do aquecimento
    if (tecnica) {
        const limite = Math.min(athlete.sessionMinutes, rules.niveis?.[athlete.level]?.maxMinutosDeTreino ?? Infinity) * 60 * 1.15
        let total = pausas.reduce((s, p) => s + p.minutos * 60, 0) +
            [...escolhas.values()].reduce((s, e) => s + e.segundos + (e.tecnica?.segundos ?? 0), 0) + (continuo ? continuo.minutos * 60 : 0) + trocas * tempoMorto(rules)
        for (const parte of ['solto', 'aquecimento']) {
            if (total <= limite) break
            const escolha = [...escolhas.entries()].find(([i, e]) => estrutura[i] === parte && e.tecnica)?.[1]
            if (!escolha) continue
            total -= escolha.tecnica.segundos
            const { sequencia, passo } = escolha.tecnica.registro
            if (sequencia && estadoTecnica) estadoTecnica.passos[sequencia] = passo - 1 // o passo fica para o próximo
            escolha.tecnica = null
        }
    }

    // Monta na ordem do treino
    const partes = []
    estrutura.forEach((parte, i) => {
        if (parte === 'principal' && continuo) {
            partes.push(continuo)
            continuo = null
        }
        const pausa = pauseOf(rules, parte)
        if (pausa) {
            partes.push({ parte, titulo: 'Hidratação', texto: pausa.texto, metros: 0, minutos: pausa.minutos })
            return
        }
        const escolha = escolhas.get(i)
        if (!escolha) return // nenhuma série da biblioteca serve para esse atleta
        const segunda = parte === 'principal' && partes.some((p) => p.parte === 'principal')
        // Velocidade "livre": o estilo vai escrito (sorteado entre os que o atleta nada).
        // Série principal "livre": é crawl, e o card diz isso (CR)
        if (parte === 'velocidade') escolha.variation = withSpeedStroke(rules, escolha.variation, soCrawl, random)
        if (parte === 'principal') escolha.variation = withCrawl(escolha.variation)
        if (parte === 'perna') {
            const distancia = Math.max(...escolha.serie.blocos.map((b) => b.distancia))
            const repeticoes = escolha.serie.blocos.reduce((s, b) => s + (b.vezes ?? 1) * b.repeticoes, 0)
            const { _distancia, _repeticoes, ...comEstilo } = withLegStroke(rules,
                { ...escolha.variation, _distancia: distancia, _repeticoes: repeticoes }, athlete, random)
            void _distancia
            void _repeticoes
            escolha.variation = comEstilo
        }
        // (2x), (3x), (4x)...: um material diferente em cada série, sem repetir em seguida
        escolha.variation = rotateSetMaterials(rules, parte, escolha.serie, escolha.variation, escolha.intensidades, athlete, random)
        // Peito com palmar + boia só até 25 m (regra do usuário, 2026-11-30)
        escolha.variation = peitoSemPalmarEBoia(rules, escolha.serie, escolha.variation, athlete, random)
        // Intervalo entre as séries (Acumulação 1: maior)
        const faixa = intervalRangeFor(rules, parte, escolha.serie, athlete.level)
        const extra = parte === 'principal' ? athlete.intervaloExtra ?? 0 : 0
        const faixaDoDia = faixa && extra ? { min: faixa.min + extra, max: faixa.max + extra } : faixa
        const intervalo = intervalText(faixaDoDia)
        // Como a parte foi montada (fica no plano interno): com um tempo novo, o texto é
        // refeito (cd, ritmo, velocidade) sem mudar a série
        const montagem = partMontage(parte, escolha.serie, escolha.variation, faixaDoDia, escolha.intensidades, athlete)
        if (escolha.tecnica) montagem.tecnica = escolha.tecnica.texto
        // Saída de cada intensidade (avançado, a partir da Transição, 40% das séries)
        if (escolha.intensidades && sorteiaSaidaPorIntensidade(rules, athlete, random)) montagem.dia.saidaPorIntensidade = true
        const { texto, aviso } = renderPart(rules, athlete, montagem)
        partes.push({
            parte,
            titulo: segunda ? '2ª série principal' : NOMES_DAS_PARTES[parte],
            serieId: escolha.serie.id,
            serieTexto: escolha.serie.texto,
            ...(escolha.serie.familia && { serieFamilia: escolha.serie.familia }),
            texto,
            ...(aviso && { aviso }),
            _montagem: montagem,
            ...(escolha.intensidades && { intensidades: escolha.intensidades }),
            ...(intervalo && { intervalo }),
            nado: escolha.variation.nado,
            material: escolha.variation.material,
            ...(escolha.serie.observacao && !escolha.tecnica && { observacao: escolha.serie.observacao }),
            metros: escolha.serie.volume + (escolha.tecnica?.metros ?? 0),
            minutos: Math.round((escolha.segundos + (escolha.tecnica?.segundos ?? 0)) / 60),
            ...(escolha.tecnica && { _tecnica: escolha.tecnica.registro }),
        })
    })
    // Se o treino passar do tempo da aula (contando o tempo morto das trocas), saem a perna e
    // o solto do meio do treino; com o nado contínuo, também a velocidade (nessa ordem)
    const ordem = partes.some((p) => p.parte === 'continuo') ? ['perna', 'solto', 'velocidade'] : ['perna', 'solto']
    let lista = partes
    for (const tirar of ordem) {
        const total = lista.reduce((t, p) => t + (p.minutos ?? 0), 0) + minutosDeTroca(rules, lista)
        if (total <= athlete.sessionMinutes * 1.1) break
        lista = lista.filter((p) => p.parte !== tirar)
    }
    if (lista !== partes) return lista
    return partes
}

// ---------- Montagem guardada (para refazer o texto com um tempo novo) ----------

// O que é preciso para escrever o card de novo: a série (como saiu), a variação
// (material, estilos), o intervalo, as intensidades e as regras do dia (etapa).
function partMontage(parte, serie, variation, faixa, intensidades, athlete) {
    const { id, texto, vezes, blocos, exigePe, materialPorSerie, familia, observacao } = serie
    return {
        parte,
        serie: { id, texto, ...(vezes && { vezes }), blocos, ...(exigePe && { exigePe }), ...(materialPorSerie && { materialPorSerie }),
            ...(familia && { familia }), ...(observacao && { observacao }) },
        variation,
        faixa: faixa ?? null,
        intensidades: intensidades ?? null,
        dia: {
            fase: athlete.fase ?? null, descansoExtra: athlete.descansoExtra ?? 0, velocidade25: athlete.velocidade25 ?? null,
            descansoMaior: athlete.descansoMaior ?? null,
        },
    }
}

// Escreve o texto do card de uma parte montada: saídas (cd) quando o atleta tem
// tempos; sem tempos, o descanso e o ritmo por extenso. Devolve { texto, aviso }.
export function renderPart(rules, athlete, montagem) {
    const { parte, variation, faixa, intensidades } = montagem
    const doDia = { ...athlete, ...montagem.dia }
    // Série da prova (modelo Específico): só o a/c do A1, A2 e A3 muda com o tempo novo
    if (montagem.especifico) return { texto: textoDaSerie(montagem.especifico.serie, montagem.especifico.prova, saidaDoEspecifico(rules, doDia)) }
    const serie = describe(montagem.serie)
    let saidas = parte === 'velocidade' && doDia.velocidadeCurta
        // (recuperação: velocidade curta com descanso completo)
        ? [rules.periodizacao?.velocidadeCurtaNaRecuperacao?.descanso ?? "D1' (descanso completo)"]
        : parte === 'velocidade'
        ? (serie.blocos.length === 1 ? [saidaVelocidade(rules, doDia, serie.blocos[0], strokeFactor(rules, variation, 0, doDia, serie))] : null)
        : saidasDaSerie(rules, doDia, serie, intensidades, Boolean(montagem.dia?.saidaPorIntensidade), variation)
    const aviso = avisoComEquipamento(rules, doDia, { variation, intensidades }, saidas, serie)
    // Sem tempos de referência: o descanso no lugar da saída (velocidade: 20" a 30")
    if (!doDia.tabela) {
        // (na Realização, 30 a 40% a mais e de 5 em 5: 25" a 40")
        const [de, ate] = ((contida(doDia) ? rules.saidas?.velocidade?.descansoDoRecemPromovido : null) ?? rules.saidas?.velocidade?.descanso ?? [20, 30]).map((x) => restOfPhase(doDia, x))
        saidas = parte === 'velocidade'
            ? (saidas?.[0] ? saidas : [`D${de}" a ${ate}" de descanso`])
            : descansosDaSerie(rules, doDia, serie, intensidades, strokeFactor(rules, variation, null, doDia, serie))
    }
    const base = marcarSeriesDiferentes(cardText(serie, variation, faixa, comoMostrar(rules, doDia, intensidades), saidas), serie)
    const texto = base + legAlternation(parte, serie, variation) + breaststrokeWithFins(parte, base, doDia)
    // Técnica da parte (aquecimento, solto): vai embaixo, como foi montada. A observação
    // da série (ex.: "Pode ser feito com pull buoy.") vai junto da série, para não
    // parecer ser da técnica
    if (!montagem.tecnica) return { texto, aviso }
    const obs = montagem.serie.observacao?.replace(/\.$/, '')
    const daSerie = obs ? `${texto} (${obs[0].toLowerCase()}${obs.slice(1)})` : texto
    return { texto: `${daSerie}\n${montagem.tecnica}`, aviso }
}

// Peito com pé de pato (nadando, fora da perna): a pernada é de borboleta ou de crawl
// (regra do treinador). Vale para PE, MD (o medley tem peito) e ME quando o melhor estilo
// é o peito, na mesma linha do c/PÉ (ou na série toda, quando o c/PÉ está no cabeçalho).
function breaststrokeWithFins(parte, texto, athlete) {
    if (parte === 'perna' || !texto.includes('c/PÉ')) return ''
    const temPeito = (t) => /\b(PE|MD)\b/.test(t) || (athlete.bestStroke === 'peito' && /\bME\b/.test(t))
    const linhas = texto.split('\n')
    const vale = linhas[0].includes('c/PÉ') ? temPeito(texto) : linhas.some((l) => l.includes('c/PÉ') && temPeito(l))
    return vale ? '\nPeito com pé de pato: faça a pernada de borboleta ou de crawl.' : ''
}

// Perna com dois estilos ("CO | CR"): explica que alterna a cada repetição, para não
// parecer ida de um e volta de outro. Ex.: "1ª: 100 m CO · 2ª: 100 m CR · 3ª: 100 m CO..."
function legAlternation(parte, serie, variation) {
    const dois = parte === 'perna' && /^(\w+) \| (\w+)$/.exec(variation.nadoAbrev ?? '')
    if (!dois) return ''
    const reps = serie.blocos.flatMap((b) => Array(b.repeticoes).fill(b.distancia))
    const todas = Array.from({ length: serie.vezes ?? 1 }, () => reps).flat()
    const mostrar = Math.min(todas.length, 4)
    const lista = todas.slice(0, mostrar).map((d, i) => `${ORDINAIS[i]}: ${d} m ${dois[1 + (i % 2)]}`).join(' · ')
    return `\nUma repetição de cada estilo, alternando: ${lista}${todas.length > mostrar ? ' · e assim por diante' : ''}`
}

// Treino mais leve depois de faltas. `como` = 'degrau' (iniciante e intermediário):
// cada intensidade desce um degrau (A3 -> A2, A2 -> A1; AC, NEG, POS e final forte -> A2);
// 'tirarA3' (avançado): só o A3 (e o AC de 10" ou menos, que conta como A3) vira A2.
// As séries e o material não mudam. `treino` = { partes, plano } como guardado.
// Devolve { partes, plano }.
export function lightenTraining(rules, athlete, treino, como = 'degrau') {
    const degrau = (v) => (v === 'A3' ? 'A2' : v === 'A2' || v === 'A1' ? 'A1' : 'A2')
    const semA3 = (v) => (v === 'A3' || /^([1-9]|10) AC$/.test(v) ? 'A2' : v)
    const desce = como === 'tirarA3' ? semA3 : degrau
    // (gerador novo: os modos escritos na série principal descem; a série de antes fica guardada para desfazer)
    const montagem = (treino.plano?.montagem ?? []).map((m) => (m?.novo ? (m.parte === 'principal' && !m.balizadora
        ? { ...m, serie: modosAbaixo(m.serie, como), antesDoAlivio: m.antesDoAlivio ?? m.serie } : m)
        : m?.intensidades
        ? {
            ...m,
            intensidades: {
                ...m.intensidades,
                // Só muda o tipo se algum valor mudou para A1/A2 (ex.: AC que virou A2)
                tipo: m.intensidades.valores.some((v) => desce(v) !== v && !/^A[123]$/.test(v)) ? 'intensidades' : m.intensidades.tipo,
                valores: m.intensidades.valores.map(desce),
            },
        }
        : m))
    const partes = comIntensidadesDaMontagem(rules, athlete, treino.partes, montagem)
    const intensidade = treino.plano?.intensidade ? desce(treino.plano.intensidade) : null
    return {
        partes,
        plano: {
            ...treino.plano, montagem, maisLeve: true, intensidade,
            esforcoEsperado: rules.feedback?.esforcoEsperado?.[intensidade] ?? treino.plano?.esforcoEsperado,
        },
    }
}

// Reescreve as partes que têm intensidades com as da montagem (o resto fica igual)
function comIntensidadesDaMontagem(rules, athlete, partesAtuais, montagem) {
    const pronto = prepareAthlete(rules, athlete)
    return partesAtuais.map((p, i) => {
        const m = montagem[i]
        if (m?.novo) return m.parte === 'principal' ? { ...p, ...escritaDaMontagem(rules, pronto, m) } : p
        if (!m?.intensidades) return p
        const { texto, aviso } = renderPart(rules, pronto, m)
        const { aviso: _antigo, ...resto } = p
        return { ...resto, texto, intensidades: m.intensidades, ...(aviso && { aviso }) }
    })
}

// As intensidades de um treino, para desfazer o alívio depois (lightenTraining)
export const intensitiesOf = (treino) => ({
    intensidades: (treino.plano?.montagem ?? []).map((m) => m?.intensidades ?? null),
    intensidade: treino.plano?.intensidade ?? null,
    esforcoEsperado: treino.plano?.esforcoEsperado ?? null,
})

// Desfaz o alívio: volta as intensidades guardadas por intensitiesOf (as séries ficam como estão)
export function restoreIntensities(rules, athlete, treino, antes) {
    const montagem = (treino.plano?.montagem ?? []).map((m, i) => {
        // (gerador novo: volta a série de antes do alívio)
        if (m?.novo && m.antesDoAlivio) {
            const { antesDoAlivio, ...resto } = m
            return { ...resto, serie: antesDoAlivio }
        }
        return m?.intensidades && antes.intensidades?.[i] ? { ...m, intensidades: antes.intensidades[i] } : m
    })
    const { maisLeve: _marca, ...plano } = treino.plano
    return {
        partes: comIntensidadesDaMontagem(rules, athlete, treino.partes, montagem),
        plano: { ...plano, montagem, intensidade: antes.intensidade, esforcoEsperado: antes.esforcoEsperado },
    }
}

// O atleta pronto para gerar ou reescrever os treinos: tabela de tempos (teste de
// 400 m ou o tempo informado) e o tempo de treino do nível.
export function prepareAthlete(rules, athlete) {
    const tempo400 = athlete.time400?.hundredths
    let pronto = tempo400
        ? { ...athlete, tabela: timeTable(rules, tempo400 / 100), teste400: tempo400 / 100 }
        : { ...athlete, tabela: null, teste400: null }
    const maximo = rules.niveis[athlete.level]?.maxMinutosDeTreino
    if (maximo && athlete.sessionMinutes > maximo) {
        pronto = { ...pronto, aulaMinutos: athlete.sessionMinutes, sessionMinutes: maximo }
    }
    return pronto
}

// Reescreve os treinos já montados com os tempos atuais do atleta (ex.: registrou o
// teste de 400 m): só o texto muda (cd, ritmo, velocidade); as séries ficam as mesmas.
// `treino` = { partes, plano } como guardado. Devolve as partes novas.
export function refreshTimes(rules, athlete, treino) {
    const pronto = prepareAthlete(rules, athlete)
    return treino.partes.map((p, i) => {
        const montagem = treino.plano?.montagem?.[i]
        if (!montagem) return p
        // Gerador novo: o card do caderno refeito com os tempos novos
        if (montagem.novo) return { ...p, ...escritaDaMontagem(rules, pronto, montagem) }
        const { texto, aviso } = renderPart(rules, pronto, montagem)
        const { aviso: _antigo, ...resto } = p
        return { ...resto, texto, ...(aviso && { aviso }) }
    })
}

// ---------- Ajuste de carga sem novo sorteio (DEC-L31 item 2) ----------

// Listas que têm um item por série do (2x), (3x)...: diminuem cortando o fim; aumentam repetindo
const ajustarLista = (lista, n) => (Array.isArray(lista) ? Array.from({ length: n }, (_, i) => lista[i % lista.length]) : lista)
const metrosDaSerie = (serie) => describe(serie).volume
const vezesDe = (serie) => serie.vezes ?? (serie.blocos.length === 1 ? serie.blocos[0].vezes ?? 1 : 1)

// A mesma série com outras repetições (um número por série do (Nx), na ordem) ou outro número de séries
function comRepeticoes(serie, porSerie) {
    const b = serie.blocos[0]
    const iguais = porSerie.every((r) => r === porSerie[0])
    // O texto mostra o número da maioria das séries; as outras vão marcadas na linha delas
    const vezesDoNumero = (r) => porSerie.filter((x) => x === r).length
    const comum = [...porSerie].sort((x, y) => vezesDoNumero(y) - vezesDoNumero(x) || y - x)[0]
    const texto = serie.texto.replace(/^(\(\d+x\) )?(\d+) x (\d+)/, (_, vezes) => `${vezes ?? ''}${comum} x ${b.distancia}`)
    const { repeticoesPorSerie: _antigas, ...resto } = serie
    return {
        ...resto,
        texto,
        blocos: [{ ...b, repeticoes: comum }],
        ...(!iguais && { repeticoesPorSerie: porSerie }),
    }
}
function comVezes(serie, vezes) {
    const texto = serie.texto.replace(/^(\(\d+x\) )?/, vezes > 1 ? `(${vezes}x) ` : '')
    const { repeticoesPorSerie: _antigas, ...resto } = serie
    if (serie.vezes) return { ...resto, texto, vezes }
    return { ...resto, texto, blocos: [{ ...serie.blocos[0], vezes }] }
}
// Grupos e pirâmides: o bloco j com r repetições (em todas as séries do grupo)
function comRepeticoesNoBloco(serie, j, r) {
    let k = -1
    const texto = serie.texto.replace(/(\d+) x (\d+)/g, (m, _rep, dist) => (++k === j ? `${r} x ${dist}` : m))
    return { ...serie, texto, blocos: serie.blocos.map((b, i) => (i === j ? { ...b, repeticoes: r } : b)) }
}

// As opções de mudança da série: { serie, metros, blocos (true = mexeu no número de séries) }
export function scaleOptions(serie) {
    const opcoes = []
    const s = vezesDe(serie)
    if (serie.blocos.length === 1) {
        const r = serie.repeticoesPorSerie ?? Array(s).fill(serie.blocos[0].repeticoes)
        const total = r.reduce((a, x) => a + x, 0)
        // Repetições: o total de repetições dividido pelas séries, as maiores primeiro (o último bloco perde primeiro)
        for (let t = s; t <= total * 2; t++) {
            const q = Math.floor(t / s)
            const porSerie = Array.from({ length: s }, (_, i) => q + (i < t % s ? 1 : 0))
            const nova = comRepeticoes(serie, porSerie)
            opcoes.push({ serie: nova, metros: metrosDaSerie(nova), blocos: false })
        }
        // Número de séries (só quando há (Nx))
        if (s > 1) {
            for (let v = 1; v <= s + 2; v++) {
                if (v === s) continue
                const nova = comVezes(comRepeticoes(serie, Array(s).fill(serie.blocos[0].repeticoes)), v)
                opcoes.push({ serie: nova, metros: metrosDaSerie(nova), blocos: true })
            }
        }
        return opcoes
    }
    // Grupos e pirâmides: um bloco de cada vez, nunca abaixo de 1 repetição
    opcoes.push({ serie, metros: metrosDaSerie(serie), blocos: false })
    serie.blocos.forEach((b, j) => {
        for (let r = 1; r <= b.repeticoes * 2; r++) {
            if (r === b.repeticoes) continue
            const nova = comRepeticoesNoBloco(serie, j, r)
            opcoes.push({ serie: nova, metros: metrosDaSerie(nova), blocos: false })
        }
    })
    if ((serie.vezes ?? 1) > 1) {
        for (let v = 1; v <= serie.vezes + 2; v++) {
            if (v === serie.vezes) continue
            const nova = comVezes(serie, v)
            opcoes.push({ serie: nova, metros: metrosDaSerie(nova), blocos: true })
        }
    }
    return opcoes
}

// A série mais perto dos metros `alvo` (regra do usuário, 2026-11-29): primeiro só as
// repetições; se nenhuma chegar a ±10% do alvo, também o número de séries. Devolve a série
// (a mesma, quando nada chega mais perto).
export function scaleSeries(serie, alvo) {
    const opcoes = scaleOptions(serie)
    const maisPerto = (lista) => lista.reduce((a, b) => (Math.abs(b.metros - alvo) < Math.abs(a.metros - alvo) ? b : a))
    const soRepeticoes = maisPerto(opcoes.filter((o) => !o.blocos))
    if (Math.abs(soRepeticoes.metros - alvo) <= alvo * 0.1) return soRepeticoes.serie
    return maisPerto(opcoes).serie
}

// Muda a carga de um treino já montado sem sortear de novo: a série principal (a do Geral)
// fica com mais ou menos repetições, para chegar perto de `razao` vezes os metros de hoje;
// as outras partes não mudam. Devolve { partes, plano }.
export function rescaleTraining(rules, athlete, treino, razao) {
    const pronto = prepareAthlete(rules, athlete)
    const montagem = [...(treino.plano?.montagem ?? [])]
    const partes = treino.partes.map((p, i) => {
        const m = montagem[i]
        // Gerador novo: a versão da série (inteira ou cortada) mais perto da metragem nova, sem passar da inteira
        if (p.parte === 'principal' && m?.novo && !m.balizadora) {
            const r = ajustarAoVolume(m.original ?? m.serie, Math.max(0, p.metros * razao), pronto)
            if (!r || metrosEquivalentes(r.serie, pronto) === p.metros) return p
            montagem[i] = { ...m, serie: r.serie, inteira: r.inteira }
            return { ...p, ...escritaDaMontagem(rules, pronto, montagem[i]), metros: r.metros }
        }
        if (p.parte !== 'principal' || !m?.serie || m.especifico || p.saude || p.especifico) return p
        const nova = scaleSeries(m.serie, p.metros * razao)
        if (nova === m.serie) return p
        const antes = metrosDaSerie(m.serie)
        const depois = metrosDaSerie(nova)
        const s0 = vezesDe(m.serie)
        const s1 = vezesDe(nova)
        // Mudou o número de séries: o que é "por série" acompanha
        const variation = s0 === s1 ? m.variation : {
            ...m.variation,
            porSerie: ajustarLista(m.variation.porSerie, s1),
            series: ajustarLista(m.variation.series, s1),
            nados: ajustarLista(m.variation.nados, s1),
        }
        const intensidades = s0 !== s1 && m.intensidades?.unidade === 'serie'
            ? { ...m.intensidades, valores: ajustarLista(m.intensidades.valores, s1) }
            : m.intensidades
        // O texto da variação começa com o texto da série
        const trocarInicio = (t) => (typeof t === 'string' && t.startsWith(m.serie.texto) ? nova.texto + t.slice(m.serie.texto.length) : t)
        montagem[i] = { ...m, serie: nova, intensidades, variation: { ...variation, texto: trocarInicio(variation.texto), textoDaSerie: trocarInicio(variation.textoDaSerie) } }
        if (montagem[i].variation.textoDaSerie === undefined) delete montagem[i].variation.textoDaSerie
        const { texto, aviso } = renderPart(rules, pronto, montagem[i])
        const { aviso: _antigo, ...resto } = p
        return {
            ...resto, texto, ...(aviso && { aviso }),
            serieTexto: nova.texto,
            metros: depois,
            minutos: Math.max(1, Math.round((p.minutos * depois) / Math.max(antes, 1))),
        }
    })
    const principais = partes.filter((p) => p.parte === 'principal')
    return {
        partes,
        plano: {
            ...treino.plano,
            montagem,
            metrosPrincipal: principais.reduce((t, p) => t + p.metros, 0),
            minutosPrincipal: principais.reduce((t, p) => t + p.minutos, 0),
        },
    }
}

// ---------- Faltou ar / faltou força na série já montada (adaptação temporária) ----------

// Faltou ar: as repetições longas (100 m ou mais) viram duas da metade (200 -> 2 x 100,
// 4 x 100 -> 8 x 50), com os mesmos metros. Fica de fora o que não dá para dividir (a metade
// precisa caber na piscina; trechos, estilos misturados por repetição e ritmo por repetição).
function comRepeticoesDivididas(serie, variation, intensidades, piscina) {
    if (variation.porSerie || variation.trocaACada || intensidades?.unidade === 'repeticao' || serie.porSensacao) return null
    const divide = (b) => !b.trechos && b.distancia >= 100 && (b.distancia / 2) % piscina === 0
    if (!serie.blocos.some(divide)) return null
    let k = -1
    const texto = serie.texto.replace(/(\d+) x (\d+)/g, (m, rep, dist) => {
        k++
        const b = serie.blocos[k]
        return b && divide(b) ? `${Number(rep) * 2} x ${Number(dist) / 2}` : m
    })
    return {
        ...serie,
        texto,
        blocos: serie.blocos.map((b) => (divide(b) ? { ...b, repeticoes: b.repeticoes * 2, distancia: b.distancia / 2 } : b)),
        ...(serie.repeticoesPorSerie && divide(serie.blocos[0]) && { repeticoesPorSerie: serie.repeticoesPorSerie.map((r) => r * 2) }),
    }
}

// Faltou força: o pé de pato perde a preferência (regra do usuário, 2026-11-29): cada série com
// pé de pato vira palmar (ou palmar + pull buoy) em 'chanceDeTirarOPe' das vezes; com mais de
// uma, pelo menos uma troca. Sem material nenhum e com (2x) ou mais, a última série vai com
// palmar (sempre fica uma nadando). Material obrigatório e A3 não mudam. Devolve a variação nova ou null.
// Peito com palmar + boia só em repetições até 25 m (regra do usuário, 2026-11-30). Acima disso:
// - prova de peito: o peito fica e sai a boia (o palmar sozinho pode);
// - sem prova de peito: sorteio (50%): o peito fica (sai a boia) ou o palmar + boia ficam (sai o peito);
// - o peito sai: entra o melhor estilo; se o melhor for o peito, crawl, costas ou borboleta (sem repetir
//   o estilo vizinho, na mistura). O medley (tem peito) fica com o peito: sai o material.
export function peitoSemPalmarEBoia(rules, serie, variation, athlete, random = Math.random) {
    const cfg = rules.peitoComPalmarEBoia
    if (!cfg || !variation) return variation
    const maior = describe(serie).maiorDistancia
    if (maior <= (cfg.ateMetros ?? 25)) return variation
    const comPB = (m) => Array.isArray(m) && m.includes('palmar') && m.includes('pull_buoy')
    const listas = [variation.material, ...(variation.series ?? []), ...(variation.porBloco ?? [])]
    const temMedley = /medley/.test(variation.nado ?? '') || (variation.nados ?? []).includes('medley') ||
        (variation.porSerie ?? []).flat().includes('medley')
    if (!(temEstilo(variation, 'peito') || temMedley) || !listas.some(comPB)) return variation
    let materialOk = true
    const semOMaterial = () => {
        // (sem a boia; sem ficar igual à série vizinha: nadando ou com pé de pato)
        const temPe = (athlete.equipment ?? []).includes('pe_de_pato')
        const sem = (m, k, todas) => {
            if (!comPB(m)) return m
            // (só o par é proibido: sai a boia e o palmar fica)
            const resto = m.filter((x) => x !== 'pull_buoy')
            if (!todas) return resto
            const igual = (a, b) => Array.isArray(b) && a.length === b.length && a.every((x) => b.includes(x))
            const vizinhas = [todas[k - 1], todas[k + 1]].filter(Boolean)
            const opcoes = [resto, [], ...(temPe ? [['pe_de_pato']] : []), ['pull_buoy']]
            const boa = opcoes.find((o) => !vizinhas.some((v) => igual(o, v)))
            if (!boa) materialOk = false
            return boa ?? resto
        }
        return {
            ...variation,
            material: sem(variation.material ?? []),
            ...(variation.series && { series: variation.series.map((m, k, todas) => sem(m, k, todas)) }),
            ...(variation.porBloco && { porBloco: variation.porBloco.map((m, k, todas) => sem(m, k, todas)) }),
        }
    }
    const ficaOPeito = (athlete.estilosDaProva ?? []).includes('peito') || temMedley || random() < (cfg.chanceDeFicarOPeito ?? 0.5)
    if (ficaOPeito) {
        const v = semOMaterial()
        // (sem material que não repita a série vizinha e sem prova de peito: sai o peito)
        if (materialOk || (athlete.estilosDaProva ?? []).includes('peito') || temMedley) return v
    }

    // Sai o peito: o melhor estilo (se não for o peito) ou crawl, costas ou borboleta, dos que ele nada
    const nada = new Set(athlete.strokes?.length ? athlete.strokes : ['crawl'])
    const borboletaCabe = maior <= (rules.borboleta?.maiorRepeticaoNaPrincipal ?? 100)
    const opcoes = ['crawl', 'costas', 'borboleta'].filter((e) => nada.has(e) && (e !== 'borboleta' || borboletaCabe))
    const melhor = athlete.bestStroke && athlete.bestStroke !== 'peito' && opcoes.includes(athlete.bestStroke) ? athlete.bestStroke : null
    // (sem estilo livre para trocar, sem repetir o vizinho: fica o peito e sai o material)
    let deuCerto = true
    const trocar = (vizinhos) => {
        if (melhor && !vizinhos.includes(melhor)) return melhor
        const livres = opcoes.filter((e) => !vizinhos.includes(e))
        if (livres.length === 0) {
            deuCerto = false
            return 'peito'
        }
        return livres[Math.floor(random() * livres.length)]
    }
    const naLista = (lista) => {
        const nova = [...lista]
        nova.forEach((n, k) => { if (n === 'peito') nova[k] = trocar([nova[k - 1], lista[k + 1]].filter(Boolean)) })
        return nova
    }
    const semPeito = {
        ...variation,
        ...(variation.nado === 'peito' && { nado: trocar([]) }),
        ...(variation.nados && { nados: naLista(variation.nados) }),
        ...(variation.porSerie && { porSerie: variation.porSerie.map((lista) => (Array.isArray(lista) ? naLista(lista) : lista === 'peito' ? trocar([]) : lista)) }),
    }
    if (deuCerto) return semPeito
    materialOk = true
    return semOMaterial()
}

function comMaisBraco(rules, serie, variation, athlete, intensidades = null, random = Math.random) {
    if (['fixo', 'obrigatorio', 'obrigatorio_por_bloco'].includes(variation.padrao) || serie.exigePe) return null
    const tem = new Set(athlete.equipment ?? [])
    if (!tem.has('palmar')) return null
    const borboleta = variation.nado === 'borboleta' || (variation.porSerie ?? []).flat().some((n) => n.startsWith('borboleta')) ||
        (variation.nados ?? []).includes('borboleta')
    const comBoia = tem.has('pull_buoy') && !borboleta
    // (quem treina mais vezes por semana: chance menor, regra do usuário)
    const cfgChance = rules.feedback?.focoTemporario?.chanceDeTirarOPe ?? 0.7
    const vezes = athlete.trainingDays?.length ?? 0
    const chance = typeof cfgChance === 'number' ? cfgChance
        : vezes >= 4 ? cfgChance['4xOuMais'] ?? 0.5 : vezes === 3 ? cfgChance['3x'] ?? 0.6 : cfgChance.ate2x ?? 0.7
    const semPe = () => (comBoia ? ['palmar', 'pull_buoy'] : ['palmar'])
    const trocar = (m) => (m.includes('pe_de_pato') && random() < chance ? semPe() : m)
    // (A3 vai sempre com pé de pato: a série em A3 fica como está)
    const valorDa = (i) => (intensidades?.unidade === 'serie' ? intensidades.valores[i] : intensidades?.unidade === 'serie_toda' ? intensidades.valores[0] : null)
    if (!Array.isArray(variation.series) && valorDa(0) === 'A3' && intensidades?.unidade === 'serie_toda') return null
    const s = vezesDe(serie)
    let nova = null
    if (Array.isArray(variation.series)) {
        let series = variation.series.map((m, i) => (valorDa(i) === 'A3' ? m : trocar(m)))
        // Mais de uma série com pé de pato (fora o A3) e nenhuma trocou: troca uma
        const podiam = variation.series.map((m, i) => m.includes('pe_de_pato') && valorDa(i) !== 'A3')
        if (podiam.filter(Boolean).length > 1 && series.every((m, i) => !podiam[i] || m.includes('pe_de_pato'))) {
            const k = podiam.findIndex(Boolean)
            series = series.map((m, i) => (i === k ? semPe() : m))
        }
        if (series.every((m) => m.length === 0) && series.length >= 2) series = series.map((m, i) => (i === series.length - 1 ? ['palmar'] : m))
        nova = { ...variation, series }
    } else if (Array.isArray(variation.porBloco)) {
        nova = { ...variation, porBloco: variation.porBloco.map(trocar) }
    } else if ((variation.material ?? []).length > 0) {
        nova = { ...variation, material: trocar(variation.material) }
    } else if (s >= 2) {
        nova = { ...variation, padrao: 'por_serie', series: Array.from({ length: s }, (_, i) => (i === s - 1 ? ['palmar'] : [])) }
    }
    if (!nova) return null
    // (por série ou por bloco: o material da variação é a soma de todos)
    if (nova.series || nova.porBloco) nova.material = [...new Set([...(nova.series ?? []), ...(nova.porBloco ?? [])].flat())]
    const igual = JSON.stringify([nova.series, nova.porBloco, nova.material]) === JSON.stringify([variation.series, variation.porBloco, variation.material])
    return igual ? null : nova
}

// Aplica o motivo do feedback ('respiracao' ou 'forca') na série principal do Geral de um treino
// já montado, sem trocar a série. Devolve { partes, plano } (o plano marca `focoAplicado`).
export function applyFocus(rules, athlete, treino, foco, random = Math.random) {
    const pronto = prepareAthlete(rules, athlete)
    const montagem = [...(treino.plano?.montagem ?? [])]
    const piscina = athlete.poolLength ?? 25
    const partes = treino.partes.map((p, i) => {
        const m = montagem[i]
        // Gerador novo: respiração = repetições divididas (4 x 100 → 8 x 50); força = outra variação cadastrada
        // com palmar e sem pé de pato
        if (p.parte === 'principal' && m?.novo && !m.balizadora) {
            let nova = null
            if (foco === 'respiracao') {
                const serie = repeticoesDivididas(m.serie, m.variacao, piscina)
                if (serie) nova = { ...m, serie }
            } else if (foco === 'forca') {
                const variacao = variacaoDeForca(rules, pronto, contextoDaEscolha(pronto), m.serie, m.variacao)
                if (variacao !== null) nova = { ...m, variacao }
            }
            if (!nova) return p
            montagem[i] = nova
            return { ...p, ...escritaDaMontagem(rules, pronto, nova) }
        }
        if (p.parte !== 'principal' || !m?.serie || m.especifico || p.saude || p.especifico) return p
        let nova = m
        if (foco === 'respiracao') {
            const serie = comRepeticoesDivididas(m.serie, m.variation, m.intensidades, piscina)
            if (!serie) return p
            const trocarInicio = (t) => (typeof t === 'string' && t.startsWith(m.serie.texto) ? serie.texto + t.slice(m.serie.texto.length) : t)
            nova = { ...m, serie, variation: { ...m.variation, texto: trocarInicio(m.variation.texto) } }
            if (m.variation.textoDaSerie !== undefined) nova.variation.textoDaSerie = trocarInicio(m.variation.textoDaSerie)
        } else if (foco === 'forca') {
            const comBraco = comMaisBraco(rules, describe(m.serie), m.variation, athlete, m.intensidades, random)
            if (!comBraco) return p
            nova = { ...m, variation: peitoSemPalmarEBoia(rules, m.serie, comBraco, athlete, random) }
        } else return p
        montagem[i] = nova
        const { texto, aviso } = renderPart(rules, pronto, nova)
        const { aviso: _antigo, ...resto } = p
        return { ...resto, texto, ...(aviso && { aviso }), serieTexto: nova.serie.texto, material: nova.variation.material ?? p.material }
    })
    return { partes, plano: { ...treino.plano, montagem, focoAplicado: foco } }
}

// Linhas das séries com outro número de repetições ("3ª série (3 x 100 m): ...")
function marcarSeriesDiferentes(texto, serie) {
    const porSerie = serie.repeticoesPorSerie
    if (!porSerie || serie.blocos.length !== 1) return texto
    const { repeticoes, distancia } = serie.blocos[0]
    let linhas = texto.split('\n')
    porSerie.forEach((r, i) => {
        if (r === repeticoes) return
        const rotulo = `${ORDINAIS[i]} série`
        const marca = `${rotulo} (${r} x ${distancia} m)`
        const k = linhas.findIndex((l) => l.startsWith(`${rotulo}:`))
        if (k >= 0) linhas[k] = linhas[k].replace(`${rotulo}:`, `${marca}:`)
        else linhas = [...linhas, marca]
    })
    return linhas.join('\n')
}

// Treino do teste de 400 m (quando o atleta ainda não tem tempos de referência):
// aquecimento do teste, o teste e a soltura.
function buildTestTraining({ rules, library, athlete, pace, random, recentes }) {
    const partes = []
    const aquecimento = (library.aquecimento ?? []).find((s) => s.usos.includes('teste'))
    if (aquecimento) {
        partes.push({
            parte: 'aquecimento', titulo: 'Aquecimento', serieId: aquecimento.id, texto: abbreviate(withMeters(aquecimento.texto)),
            metros: aquecimento.volume, minutos: aquecimento.duracaoMinutos ?? 15,
        })
    }
    partes.push({
        parte: 'teste',
        titulo: 'Teste de 400 m',
        texto: '400 m CR · o mais rápido que conseguir',
        observacao: 'Cronometre e registre o tempo no app (bloco Tempos). Com ele, o app calcula as suas saídas (cd) e periodiza melhor os seus treinos.',
        metros: 400,
        minutos: Math.round((pace * 4) / 60),
    })
    const estrutura = partsForLevel(rules, athlete.level, athlete.sessionMinutes)
    const ultima = estrutura[estrutura.length - 1]
    const soltura = pickForPart({ rules, library, parte: ultima, budget: 5 * 60, athlete, pace, random, recentes })

    // O resto da aula: séries para recuperar (A1 com pé de pato), da maior para a menor
    const cfg = rules.diaDoTeste
    let livres = athlete.sessionMinutes * 60 - partes.reduce((s, p) => s + p.minutos * 60, 0) - (soltura?.segundos ?? 0)
    const material = (cfg?.material ?? []).filter((m) => (athlete.equipment ?? []).includes(m))
    const intensidades = { tipo: 'intensidades', unidade: 'serie_toda', valores: [cfg?.intensidade ?? 'A1'] }
    for (const crua of cfg?.completarCom ?? []) {
        const serie = describe({ ...crua, blocos: crua.blocos.map((b) => ({ ...b, intensidade: intensidades.valores[0] })) })
        if (serie.maiorDistancia > (SEM_PARAR[athlete.continuousDistance] ?? Infinity)) continue
        if (!serie.piscinas.includes(athlete.poolLength)) continue
        const variation = { texto: serie.texto, material, padrao: 'serie_inteira', nado: 'livre', nadoAbrev: 'CR' }
        const segundos = estimateSeconds(rules, 'principal', serie, variation, athlete, pace)
        if (segundos > livres || segundos < (cfg.minimoDeMinutos ?? 0) * 60) continue
        livres -= segundos
        const montagem = partMontage('recuperacao', serie, variation, null, intensidades, athlete)
        partes.push({
            parte: 'recuperacao', titulo: 'Para recuperar', serieId: serie.id,
            texto: renderPart(rules, athlete, montagem).texto,
            _montagem: montagem,
            intensidades, nado: 'livre', material, metros: serie.volume, minutos: Math.round(segundos / 60),
        })
    }

    if (soltura) {
        partes.push({
            parte: ultima, titulo: NOMES_DAS_PARTES[ultima], serieId: soltura.serie.id,
            texto: cardText(soltura.serie, soltura.variation), metros: soltura.serie.volume, minutos: Math.round(soltura.segundos / 60),
        })
    }
    return partes
}

// Séries usadas nos últimos `n` treinos (e no treino que está sendo montado):
// quanto mais vezes apareceu, menos chance de sair de novo
function recentWindow(n) {
    const treinos = []
    let atual = new Set()
    return {
        vezes: (chave) => treinos.filter((t) => t.has(chave)).length + (atual.has(chave) ? 1 : 0),
        add: (chave) => atual.add(chave),
        fecharTreino: () => {
            treinos.push(atual)
            if (treinos.length > n) treinos.shift()
            atual = new Set()
        },
    }
}

// Séries de um treino, para não repetir no seguinte: o id e a série como saiu
// (com o número de séries escolhido), ex.: "texto:(3x) 4 x 50"
export const seriesUsadas = (partes) => new Set(partes.flatMap((p) =>
    [p.serieId, p.serieTexto && `texto:${p.serieTexto}`, p.serieFamilia && `familia:${p.serieFamilia}`].filter(Boolean)))

// ---------- Saúde/emagrecimento ----------

// O treino de número `numero` (na data `date`) é de saúde? Objetivo saúde: todos. Objetivo
// misto (condicionamento + saúde), como o atleta escolheu:
// - { modo: 'dias', dias: [1, 4] }: nesses dias da semana (0 = domingo);
// - { modo: 'alternar', condicionamento: 2, saude: 1 }: 2 de condicionamento, 1 de saúde...
export function isHealthDay(athlete, date, numero) {
    if (athlete.objetivo === 'saude') return true
    if (athlete.objetivo !== 'misto') return false
    const m = athlete.mistura
    if (m?.modo === 'dias') return m.dias.includes(new Date(`${date}T12:00:00Z`).getUTCDay())
    const c = m?.condicionamento ?? 1
    const s = m?.saude ?? 1
    return (numero - 1) % (c + s) >= c
}

// ---------- Séries de teste (o atleta vê "Nado contínuo") ----------

// Próximo passo acima / abaixo de uma distância (regras.serieDeTeste.passos)
function passoDe(cfg, distancia) {
    return (cfg.passos.find((p) => distancia < p.ate) ?? cfg.passos.at(-1)).passo
}
const subir = (cfg, d) => d + passoDe(cfg, d)
const descer = (cfg, d) => Math.max(cfg.minimo ?? 50, d - passoDe(cfg, d - 1))

// Distância do nado contínuo dos próximos treinos (ou null: não precisa). A prova mais
// longa da competição alvo é o alvo; começa um passo acima do que nada hoje (anamnese).
// Pelos treinos feitos (`historico`, do mais antigo ao mais novo) nessa distância (pendência 8,
// usuário, 2026-12-06): sem parar e fácil sobe já; mediano, depois de 2 vezes; difícil, depois de 3
// ('subirCom'); só desce um passo com 'falhasParaDescer' vezes "precisei parar" nessa distância.
// `alvoFixo`: o alvo sem prova (treino de saúde: a distância que o nado contínuo pode alcançar)
export function testSeriesDistance(rules, athlete, historico = [], pace = null, alvoFixo = null) {
    const cfg = rules.serieDeTeste
    const provas = athlete.provas?.length ? athlete.provas : athlete.prova ? [athlete.prova] : []
    let alvo = alvoFixo ?? Math.max(0, ...provas.map((p) => p.distancia ?? 0))
    // O contínuo cabe no treino: até `parteDaAula` do tempo da aula (a progressão para aí)
    const segundosPor100 = (pace ?? DEFAULT_400[athlete.level ?? 'intermediario'] / 400) * (cfg?.ritmo ?? 1.15)
    const cabe = Math.floor(((athlete.sessionMinutes ?? 60) * 60 * (cfg?.parteDaAula ?? 0.6)) / segundosPor100 * 100 / 50) * 50
    if (athlete.sessionMinutes) alvo = Math.min(alvo, cabe)
    const hoje = SEM_PARAR[athlete.continuousDistance] ?? Infinity
    if (!cfg || !alvo || hoje >= alvo) return null
    const feitos = historico.filter((t) => t.plan?.serieDeTeste?.distancia)
    if (feitos.length === 0) return { distancia: Math.min(alvo, subir(cfg, hoje)), alvo }
    const atual = feitos.at(-1).plan.serieDeTeste.distancia
    const nessa = []
    for (let k = feitos.length - 1; k >= 0 && feitos[k].plan.serieDeTeste.distancia === atual; k--) nessa.unshift(feitos[k])
    // (sem parar, do fim para trás até o último "precisei parar"; sem resposta de facilidade: como difícil)
    const seguidos = []
    for (let k = nessa.length - 1; k >= 0 && nessa[k].nonstop !== false; k--) seguidos.unshift(nessa[k])
    const precisa = (t) => cfg.subirCom?.[t.facilidade] ?? cfg.treinosParaSubir ?? 3
    const sobe = [1, 2, 3].some((n) => seguidos.length >= n && seguidos.slice(-n).every((t) => t.nonstop === true && precisa(t) <= n))
    const falhas = nessa.filter((t) => t.nonstop === false).length
    let distancia = atual
    if (falhas >= (cfg.falhasParaDescer ?? 2)) distancia = descer(cfg, atual)
    else if (sobe) distancia = subir(cfg, atual)
    return { distancia: Math.min(alvo, distancia), alvo }
}

// Quem não nada 400 m sem parar está no condicionamento: sem teste, e a metragem
// da principal vai aumentando devagar
export const inConditioning = (rules, athlete) => Boolean(rules.condicionamento) &&
    (SEM_PARAR[athlete.continuousDistance] ?? Infinity) < rules.condicionamento.paraQuemNadaMenosDe

// Esforço que o app espera na série principal (1 a 10). Fica só no plano interno
// do treino: o atleta não vê.
export function expectedEffort(rules, partes) {
    const tabela = rules.feedback?.esforcoEsperado ?? {}
    if (partes.some((p) => p.parte === 'teste')) return tabela.teste ?? null
    const intensidades = partes.filter((p) => p.intensidades).map((p) => hardestIntensity(p.intensidades))
    const maisForte = intensidades.includes('A3') ? 'A3' : intensidades.includes('A2') ? 'A2' : intensidades.length ? 'A1' : null
    return maisForte ? tabela[maisForte] ?? null : null
}

// Ajuste pelo feedback. `historico` = treinos concluídos, do mais antigo ao mais novo:
// [{ difficulty, reason, plan: { esforcoEsperado, fatorPrincipal } }].
// Só ajusta quando os últimos 3 treinos SEGUIDOS saíram do esperado (1 ou 2 podem ser
// do dia do atleta: dormiu mal, trabalhou muito, não comeu direito...):
// - pesado: os 3 com nota 8 ou mais (avançado: 9 ou mais), sem o treino ser para isso;
// - fácil: os 3 com nota 2 ou mais abaixo do esperado.
// E só se a carga ainda não mudou depois deles (`fatorDoProximo`), para não ajustar duas vezes.
// Devolve { carga: -1 (pesado) | 0 | 1 (fácil), foco, fatorPrincipal }.
// `today`: só valem as notas dos últimos 'faltas.perguntarDosUltimosDias' dias (DEC-L29).
export function feedbackAdjustment(rules, athlete, historico = [], fatorDoProximo = null, today = null) {
    const cfg = rules.feedback
    const cond = inConditioning(rules, athlete) ? rules.condicionamento : null
    // Carga do atleta (DEC-L31 item 3): sem o volume da etapa nem a redução da prova. Planos
    // antigos (sem ela): o fator aplicado
    const cargaDe = (plan) => plan?.cargaDoAtleta ?? plan?.fatorPrincipal
    const ultimoPlano = [...historico].reverse().find((t) => cargaDe(t.plan))?.plan
    let fator = cargaDe(ultimoPlano) ?? (cond ? cond.fatorInicial : 1)
    if (!cfg) return { carga: 0, foco: null, fatorPrincipal: fator }
    // Velocidade de reação pela frequência (DEC-C40): 1-2x e 3x por semana, 3 treinos (1 a 2 semanas);
    // 4x ou mais, já com 2 treinos (nos próximos treinos)
    const n = (athlete.trainingDays?.length ?? 0) >= 4 ? cfg.treinosEmSequenciaCom4xOuMais ?? cfg.treinosEmSequencia ?? 3 : cfg.treinosEmSequencia ?? 3
    // Os 3 últimos treinos COM nota (os sem nota ficam de fora, não travam: DEC-L29), dos
    // últimos 21 dias; com menos de 3, a carga não muda
    const desde = today ? addDays(today, -(rules.faltas?.perguntarDosUltimosDias ?? 21)) : null
    const seguidos = historico
        .filter((t) => t.plan?.esforcoEsperado && Number.isInteger(t.difficulty) && (!desde || !t.date || t.date >= desde))
        .slice(-n)
    const avaliados = seguidos.length === n
    // Nota que conta como pesado: 8; o avançado, que já está acostumado, só 9 e 10
    const limite = cfg.pesadoAPartirDe?.[athlete.level] ?? cfg.pesadoAPartirDe?.padrao ?? 8
    const pesado = avaliados && seguidos.every((t) => t.difficulty >= limite && t.plan.esforcoEsperado < limite)
    // Fácil: 2 ou mais abaixo do esperado, ou nota 3 ou menos (regra do treinador), nos 3 seguidos
    const facil = avaliados && seguidos.every((t) => t.difficulty <= t.plan.esforcoEsperado - cfg.diferencaParaFacil ||
        t.difficulty <= (cfg.facilAteNota ?? 0))
    // Já ajustado depois desses treinos: o próximo treino montado tem outra carga
    const ja = (t) => fatorDoProximo !== null && cargaDe(t.plan) !== undefined &&
        (pesado ? fatorDoProximo < cargaDe(t.plan) - 1e-6 : fatorDoProximo > cargaDe(t.plan) + 1e-6)
    const carga = (pesado || facil) && !seguidos.some(ja) ? (pesado ? -1 : 1) : 0
    // Foco: o motivo que mais apareceu nos treinos pesados (o mais recente desempata)
    const motivoAPartirDe = cfg.perguntarMotivoAPartirDe?.[athlete.level] ?? cfg.perguntarMotivoAPartirDe?.padrao ?? 8
    const motivos = seguidos.filter((t) => t.difficulty >= motivoAPartirDe && t.reason).map((t) => t.reason)
    const contagem = (m) => motivos.filter((x) => x === m).length
    const foco = [...motivos].reverse().sort((a, b) => contagem(b) - contagem(a))[0] ?? null
    if (carga === 0 && fatorDoProximo !== null) fator = fatorDoProximo
    fator += carga * (cfg.ajusteDaPrincipal ?? 0.1)
    const maximo = cond ? cond.fatorMaximo : cfg.fatorMaximo
    fator = Math.min(maximo ?? 1, Math.max(cfg.fatorMinimo ?? 0.5, fator))
    return { carga, foco, fatorPrincipal: Math.round(fator * 100) / 100 }
}

// Gera os treinos dos próximos dias para o atleta.
// `athlete` = respostas da anamnese + { level } (nível calculado) + { time400 }.
// `random` permite repetir o sorteio nos testes.
const addDays = (iso, n) => {
    const d = new Date(`${iso}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + n)
    return toIso(d)
}
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000)

// Etapas da periodização (ATR) para um período de `total` dias e o nível do atleta,
// montadas de trás para frente, como o treinador faz: primeiro a Realização (antes
// da prova), depois a semana de recuperação, a Transição e a Acumulação, repetindo o
// ciclo do nível até encaixar tudo (iniciante: duas Acumulações para cada Transição;
// avançado: uma de cada). Depois de cada Transição vem 1 semana de recuperação.
// Devolve [{ etapa, dias }] na ordem do treino.
// `treinosPorSemana`: a recuperação entre a última Transição e a Realização só entra
// para quem treina mais de 3 vezes por semana (a Realização já é leve no volume).
// `semProva` (condicionamento ou saúde): a periodização padrão, A-T-R.
export function planStages(rules, total, level = null, treinosPorSemana = null, semProva = false, extra = {}) {
    const cfg = rules.periodizacao
    const etapas = cfg?.etapas
    if (semProva && etapas && cfg.modeloSemProva) return standardStages(rules, total, cfg.modeloSemProva)
    // Montagem da DEC-L20 (a partir de 21 dias; abaixo disso, DEC-L17: a regra de antes)
    if (cfg?.montagem && total >= cfg.montagem.curtas.minimo) return planStagesL20(rules, total, level, treinosPorSemana, extra)
    const ciclo = cfg?.ciclo?.[level] ?? cfg?.ciclo?.intermediario
    if (!etapas || !ciclo) return [{ etapa: null, dias: total }]
    const minimo = (fase) => etapas[fase === 'acumulacao' ? 'acumulacao1' : fase === 'transicao' ? 'transicao1' : fase].dias[0]
    const ideal = (fase) => cfg.diasIdeais?.[fase] ?? minimo(fase)
    const recuperacao = cfg.recuperacaoDepoisDaTransicao ?? 0
    const antesDaRealizacao = treinosPorSemana === null || treinosPorSemana > (cfg.recuperacaoAntesDaRealizacaoAcimaDe ?? 0)

    // De trás para frente: [{ fase, dias }], a última etapa (Realização) primeiro.
    // `tamanho` = dias de cada etapa ao encaixar (o ideal; se não sobrar espaço para
    // começar pela Acumulação, tenta de novo com o mínimo)
    const encaixa = (tamanho) => {
        const blocos = [{ fase: 'realizacao', dias: Math.min(total, Math.max(minimo('realizacao'), tamanho('realizacao'))) }]
        let livre = total - blocos[0].dias
        let k = ciclo.length - 1 // o ciclo de trás para frente: transição, acumulação, acumulação...
        for (;;) {
            const fase = ciclo[k]
            // A Transição vem seguida da semana de recuperação (se não couber, sem ela)
            // (a que vem logo antes da Realização só para quem treina mais de 3 vezes por semana)
            const logoAntesDaRealizacao = blocos.length === 1
            let extra = fase === 'transicao' && recuperacao > 0 && (!logoAntesDaRealizacao || antesDaRealizacao) ? recuperacao : 0
            if (livre < minimo(fase) + extra) extra = 0
            if (livre < minimo(fase)) break
            if (extra) blocos.push({ fase: 'recuperacao', dias: extra })
            const dias = Math.min(tamanho(fase), livre - extra)
            blocos.push({ fase, dias })
            livre -= dias + extra
            k = (k - 1 + ciclo.length) % ciclo.length
        }
        // Sobrou espaço e o ciclo pede outra Acumulação antes da primeira: divide em duas
        // (ex.: iniciante com 70 dias = A1 + A2, não uma Acumulação longa)
        const primeira = blocos.at(-1)
        if (ciclo[k] === 'acumulacao' && primeira.fase === 'acumulacao' && primeira.dias + livre >= 2 * minimo('acumulacao')) {
            const dias = primeira.dias + livre
            primeira.dias = Math.ceil(dias / 2)
            blocos.push({ fase: 'acumulacao', dias: Math.floor(dias / 2) })
            livre = 0
        }
        return { blocos: blocos.reverse(), livre }
    }
    let { blocos, livre: resta } = encaixa(ideal)
    // Período curto em que, com os dias ideais, não coube nenhuma Acumulação: tenta com o mínimo
    if (blocos.length > 1 && !blocos.some((b) => b.fase === 'acumulacao')) {
        const curto = encaixa(minimo)
        if (curto.blocos[0].fase === 'acumulacao') ({ blocos, livre: resta } = curto)
    }
    // O primeiro ciclo ficou incompleto (ex.: iniciante com uma Acumulação só antes da
    // Transição): tudo até a recuperação dele vira Acumulação (a base), em etapas de até o máximo
    const acumulacoesNoCiclo = ciclo.indexOf('transicao')
    const primeiraT = blocos.findIndex((b) => b.fase === 'transicao')
    if (primeiraT > 0 && primeiraT < acumulacoesNoCiclo && blocos[primeiraT + 1]?.fase === 'recuperacao' &&
        blocos.slice(primeiraT + 2).some((b) => b.fase === 'transicao')) {
        const dias = blocos.slice(0, primeiraT + 2).reduce((s, b) => s + b.dias, 0)
        const maximo = etapas.acumulacao1.dias[1]
        const partes = Math.max(acumulacoesNoCiclo, Math.ceil(dias / maximo))
        const novas = Array.from({ length: partes }, (_, i) => ({
            fase: 'acumulacao', dias: Math.floor(dias / partes) + (i < dias % partes ? 1 : 0),
        }))
        blocos = [...novas, ...blocos.slice(primeiraT + 2)]
    }
    // Ainda começa pela Transição: ela (e a recuperação) vira Acumulação, porque a
    // periodização começa construindo a base
    while (blocos.length > 1 && blocos[0].fase !== 'acumulacao' && blocos[0].fase !== 'realizacao') {
        const inicio = blocos.findIndex((b) => b.fase === 'acumulacao' || b.fase === 'realizacao')
        const dias = blocos.slice(0, inicio).reduce((s, b) => s + b.dias, 0)
        blocos = [{ fase: 'acumulacao', dias }, ...blocos.slice(inicio)]
    }

    // Dá o nome de cada etapa: a 1ª Acumulação de cada ciclo é a Acumulação 1 (intervalos
    // maiores), a seguinte a Acumulação 2; a 1ª Transição é a Transição 1, as outras a 2.
    let transicoes = 0
    let anterior = null
    const plano = blocos.map(({ fase, dias }) => {
        let etapa = fase
        if (fase === 'acumulacao') etapa = anterior === 'acumulacao' || (ciclo.filter((f) => f === 'acumulacao').length === 1 && transicoes > 0) ? 'acumulacao2' : 'acumulacao1'
        if (fase === 'transicao') etapa = ++transicoes === 1 ? 'transicao1' : 'transicao2'
        anterior = fase
        return { etapa, dias }
    })

    // Os dias que sobram: primeiro para a Acumulação, depois Transição e Realização,
    // sem passar do máximo de cada etapa
    for (const fase of ['acumulacao', 'transicao', 'realizacao']) {
        let deu = true
        while (resta > 0 && deu) {
            deu = false
            for (const p of plano) {
                if (resta > 0 && etapas[p.etapa].fase === fase && p.dias < etapas[p.etapa].dias[1]) {
                    p.dias++
                    resta--
                    deu = true
                }
            }
        }
    }
    // Passou do máximo de tudo: uma Acumulação curta no começo (ou a 1ª etapa fica maior)
    if (resta >= 5 && etapas[plano[0].etapa].fase !== 'acumulacao') plano.unshift({ etapa: 'acumulacao1', dias: resta })
    else if (resta > 0) plano[0].dias += resta
    return plano
}

// Montagem do ATR com prova (DEC-L20), de trás para frente, a partir da prova:
// - Realização de 8 dias colada na prova (L20.1);
// - ciclos de Acumulação (até 45 dias, dividida em A1 + A2) e Transição; a Transição pela
//   posição contando da Realização: 1ª e 2ª 21 dias, 3ª e 4ª 14, 5ª em diante 7 (L20.3);
// - 7 dias de recuperação depois de cada Transição de 14 ou 21; a que vem logo antes da
//   Realização só para quem treina mais de 3x por semana (L20.4);
// - sobra que não fecha um ciclo (L20.5): iniciante, tudo para a 1ª Acumulação; intermediário e
//   avançado, um ciclo novo com a Transição encolhendo (21 -> 14 -> 7) até a Acumulação da frente
//   ter pelo menos 14 dias (regra do usuário); sem isso, a sobra vai para a 1ª Acumulação;
// - a 1ª Acumulação com pelo menos 21 dias: pega dias das seguintes, da mais próxima (L20.2.3);
// - preparações curtas pelos padrões da L20.6 (21 a 59 dias, com a "bagagem" da L20.7).
// `extra` = { subnivel, bagagem }. Devolve [{ etapa, dias }] na ordem do treino.
// `evolucao` (prova antecipada ou adiada, DEC-C06): 'evoluindo' (intermediário pode equilibrar A = T) ou
// 'semEvolucao' (intermediário e avançado: a sobra vai toda para a Acumulação, como no iniciante)
function planStagesL20(rules, total, level, treinosPorSemana, { subnivel = null, bagagem = false, evolucao = null } = {}) {
    const m = rules.periodizacao.montagem
    const R = m.realizacao
    const REC = m.recuperacao
    const comRecAntesDaR = treinosPorSemana === null || treinosPorSemana > (rules.periodizacao.recuperacaoAntesDaRealizacaoAcimaDe ?? 3)
    // (intermediário evoluindo bem numa prova antecipada: A = T, como o Intermediário 3, DEC-C06)
    const equilibrar = evolucao === 'evoluindo' && level === 'intermediario'
    const alto = ['intermediario3', 'avancado1', 'avancado2', 'elite'].includes(subnivel) || (!subnivel && level === 'avancado') || equilibrar
    const avancado = level === 'avancado'
    // [{ fase, dias }] na ordem do treino -> nomes das etapas
    const nomear = (blocos) => {
        const out = []
        let transicoes = 0
        for (const b of blocos) {
            if (b.dias <= 0) continue
            if (b.fase === 'acumulacao') {
                // Toda Acumulação em A1 + A2 (L20.2.1); curta demais para dividir: só A1
                if (b.dias >= 2 * m.minimoParaDividir) {
                    out.push({ etapa: 'acumulacao1', dias: Math.ceil(b.dias / 2) }, { etapa: 'acumulacao2', dias: Math.floor(b.dias / 2) })
                } else out.push({ etapa: 'acumulacao1', dias: b.dias })
            } else if (b.fase === 'transicao') out.push({ etapa: ++transicoes === 1 ? 'transicao1' : 'transicao2', dias: b.dias })
            else out.push({ etapa: b.fase, dias: b.dias })
        }
        return out
    }

    // Preparações curtas (L20.6)
    if (total <= m.curtas.ate42) {
        // Intermediário evoluindo bem (DEC-C06): metade Acumulação, metade Transição
        if (equilibrar && !bagagem && total - R >= 14) {
            const A = Math.ceil((total - R) / 2)
            return nomear([{ fase: 'acumulacao', dias: A }, { fase: 'transicao', dias: total - R - A }, { fase: 'realizacao', dias: R }])
        }
        return nomear([{ fase: bagagem ? 'transicao' : 'acumulacao', dias: total - R }, { fase: 'realizacao', dias: R }])
    }
    if (total <= m.curtas.ate44) return nomear([{ fase: 'acumulacao', dias: total - 14 - R }, { fase: 'transicao', dias: 14 }, { fase: 'realizacao', dias: R }])
    if (total <= m.curtas.padraoAte) {
        // 45 a 59: A 21 · T 21 · Rec 7 · R 8 (Intermediário 3 em diante) ou A 28 · T 14 · Rec 7 · R 8
        let [A, T] = alto ? [21, 21] : [28, 14]
        let rec = comRecAntesDaR ? REC : 0
        let falta = A + T + rec + R - total
        if (falta < 0) A -= falta // excedente para a Acumulação
        else if (falta > 0) {
            // falta: a recuperação encolhe primeiro; abaixo de 3 dias, sai
            const tira = Math.min(rec, falta)
            rec -= tira
            falta -= tira
            if (rec > 0 && rec < m.recuperacaoMinima) {
                falta -= rec // (devolve: a recuperação sai e os dias vão para a T)
                rec = 0
            }
            if (falta < 0) T -= falta
            if (falta > 0) {
                if (!alto) T -= falta // iniciante, Intermediário 1 e 2: a Transição encolhe
                else if (!avancado) {
                    // Intermediário 3: divide entre A e T, com a A parando em 21
                    const daA = Math.min(Math.floor(falta / 2), Math.max(0, A - 21))
                    A -= daA
                    T -= falta - daA
                } else {
                    // Avançado: divide entre A e T (a A pode ficar abaixo de 21)
                    A -= Math.floor(falta / 2)
                    T -= Math.ceil(falta / 2)
                }
            }
        }
        return nomear([{ fase: 'acumulacao', dias: A }, { fase: 'transicao', dias: T }, ...(rec ? [{ fase: 'recuperacao', dias: rec }] : []), { fase: 'realizacao', dias: R }])
    }

    // Ciclos completos, de trás para frente
    const ciclos = [] // do mais perto da prova para o mais longe: { T, rec, A }
    let resta = total - R
    for (let k = 0; ; k++) {
        const T = m.transicaoPorPosicao[Math.min(k, m.transicaoPorPosicao.length - 1)]
        const rec = T >= 14 && (k > 0 || comRecAntesDaR) ? REC : 0
        if (resta >= T + rec + m.acumulacaoMaxima) {
            ciclos.push({ T, rec, A: m.acumulacaoMaxima })
            resta -= T + rec + m.acumulacaoMaxima
            continue
        }
        if (resta === 0) break
        if (ciclos.length === 0) {
            // Nem um ciclo completo: a Transição pela posição e a Acumulação com o resto
            ciclos.push({ T, rec, A: resta - T - rec })
            resta = 0
            break
        }
        if (level === 'iniciante' || evolucao === 'semEvolucao') {
            ciclos.at(-1).A += resta // iniciante (ou sem evolução na prova adiada, DEC-C06): a sobra vai toda para a Acumulação
            break
        }
        // Ciclo novo: a Transição encolhe (21 -> 14 -> 7) até a Acumulação ter pelo menos 14 dias
        const opcoes = m.transicaoPorPosicao.filter((t) => t <= T)
        const cabe = opcoes.map((t) => ({ t, rec: t >= 14 ? REC : 0 })).find(({ t, rec: r }) => resta - t - r >= m.acumulacaoMinimaParaCiclo)
        if (cabe) ciclos.push({ T: cabe.t, rec: cabe.rec, A: resta - cabe.t - cabe.rec })
        else ciclos.at(-1).A += resta // não cabe nem com 7 dias: a sobra vai para a 1ª Acumulação
        break
    }
    // A 1ª Acumulação com pelo menos 21 dias: pega da seguinte (a mais próxima primeiro)
    const primeira = ciclos.at(-1)
    for (let i = ciclos.length - 2; i >= 0 && primeira.A < m.primeiraAcumulacaoMinima; i--) {
        const pega = Math.min(m.primeiraAcumulacaoMinima - primeira.A, ciclos[i].A - m.primeiraAcumulacaoMinima)
        if (pega > 0) {
            ciclos[i].A -= pega
            primeira.A += pega
        }
    }
    const blocos = []
    for (const c of [...ciclos].reverse()) {
        blocos.push({ fase: 'acumulacao', dias: c.A }, { fase: 'transicao', dias: c.T })
        if (c.rec) blocos.push({ fase: 'recuperacao', dias: c.rec })
    }
    blocos.push({ fase: 'realizacao', dias: R })
    return nomear(blocos)
}

// Periodização padrão (sem prova): as etapas do modelo, cada uma com os dias ideais e
// o que sobra primeiro para a Acumulação (sem passar do máximo).
function standardStages(rules, total, modelo) {
    const etapas = rules.periodizacao.etapas
    const ideais = rules.periodizacao.diasIdeais ?? {}
    const plano = modelo.map((etapa) => ({ etapa, dias: etapas[etapa].dias[0] }))
    let resta = total - plano.reduce((s, p) => s + p.dias, 0)
    if (resta < 0) return [{ etapa: modelo.at(-1), dias: total }]
    // Até os dias ideais, depois até o máximo (Acumulação primeiro)
    for (const limite of [(p) => Math.max(etapas[p.etapa].dias[0], ideais[etapas[p.etapa].fase] ?? 0), (p) => etapas[p.etapa].dias[1]]) {
        for (const fase of ['acumulacao', 'transicao', 'realizacao']) {
            for (const p of plano.filter((x) => etapas[x.etapa].fase === fase)) {
                const vai = Math.min(resta, Math.max(0, limite(p) - p.dias))
                p.dias += vai
                resta -= vai
            }
        }
    }
    plano[0].dias += resta // passou do máximo de tudo: a Acumulação fica maior
    return plano
}

// Etapa de cada dia da periodização, do início ao fim (a prova alvo).
// Devolve (data) -> { etapa, nome, fase, semanaDaFase } (semana dentro da etapa).
// Competir sem data e depois da prova alvo: a etapa do dia (ou null para seguir o plano normal).
// Sem data: o 1º treino de cada janela de 3 semanas (a partir da 2ª janela) é de Transição; o resto,
// Acumulação. `datas` = os dias de treino que estão sendo montados.
// Dias de treino do atleta de `inicio` até a véspera de `date`
function treinosAntes(inicio, date, trainingDays = []) {
    let n = 0
    for (let d = inicio; d < date; d = addDays(d, 1)) if (trainingDays.includes(new Date(`${d}T12:00:00Z`).getUTCDay())) n++
    return n
}
const treinosLeves = (rules, athlete) => ((athlete.trainingDays?.length ?? 0) >= 4
    ? rules.periodizacao?.emendada?.treinosCom4xOuMais ?? 2 : rules.periodizacao?.emendada?.treinos ?? 1)
function etapaSemDataOuPosProva(rules, periodizacao, date, daData, datas) {
    if (!periodizacao) return null
    const acumulacao = daData.etapa?.startsWith('acumulacao') ? daData.etapa : 'acumulacao2'
    // (depois da prova: Acumulação; os primeiros treinos mais leves vêm da periodização emendada)
    if (periodizacao.posProva) return acumulacao
    if (periodizacao.misto) {
        // Misto: A1 14 + A2 21 + T 21 (DEC-L18 item 4), bloco atrás de bloco
        const cfgM = rules.periodizacao?.misto?.etapas ?? [['acumulacao1', 14], ['acumulacao2', 21], ['transicao1', 21]]
        const total = cfgM.reduce((t, [, d]) => t + d, 0)
        let dia = ((daysBetween(periodizacao.inicio, date) % total) + total) % total
        for (const [etapa, dias] of cfgM) {
            if (dia < dias) return etapa
            dia -= dias
        }
        return acumulacao
    }
    if (!periodizacao.semData) return null
    const cfg = rules.periodizacao?.semData ?? {}
    const intervalo = cfg.transicaoACadaDias ?? 21
    const janela = (d) => Math.floor(daysBetween(periodizacao.inicio, d) / intervalo)
    const w = janela(date)
    const primeiro = datas.find((d) => janela(d) === w)
    return w >= 1 && primeiro === date ? cfg.etapaDaTransicao ?? 'transicao1' : acumulacao
}

export function periodPhases(rules, inicio, fim, level = null, treinosPorSemana = null, semProva = false, extra = {}) {
    const total = Math.max(1, daysBetween(inicio, fim) + 1)
    const plano = planStages(rules, total, level, treinosPorSemana, semProva, extra)
    let comeca = 0
    const limites = plano.map(({ etapa, dias }) => {
        const l = { etapa, comeca, termina: comeca + dias }
        comeca += dias
        return l
    })
    return (date) => {
        const dia = Math.min(total - 1, Math.max(0, daysBetween(inicio, date)))
        const atual = limites.find((l) => dia < l.termina) ?? limites.at(-1)
        const cfg = rules.periodizacao?.etapas?.[atual.etapa]
        return {
            etapa: atual.etapa,
            bloco: limites.indexOf(atual),
            nome: cfg?.nome ?? null,
            fase: cfg?.fase ?? null,
            semanaDaFase: Math.floor((dia - atual.comeca) / 7) + 1,
            diaDaFase: dia - atual.comeca,
        }
    }
}

// `seriesAnteriores` = séries do último treino antes de hoje (não se repetem no primeiro).
// `inicioDosTreinos` = data do primeiro treino do atleta (para marcar o teste depois de 1 mês).
// `historico` = treinos feitos, com o feedback e o plano interno (para ajustar os próximos).
// `fatorDoProximo` = tempo da principal do próximo treino já montado (para o feedback
// não ajustar duas vezes pelos mesmos treinos).
// `semTeste` = nenhum dia de teste (ex.: o atleta disse que não vai fazer o teste planejado).
// `periodizacao` = { inicio, fim, testeNaTransicao, numeroInicial, provas, semProva }: gera todos os
// treinos até o fim, cada um com a sua fase. `provas` = datas das provas importantes no
// meio da preparação (o volume cai na semana delas). Sem ela, gera `dias` dias, sem fase.
// Semana (de segunda a domingo) de uma data: a segunda-feira dela
function semanaDe(iso) {
    const ms = Date.parse(`${iso}T12:00:00Z`)
    const diaDaSemana = (new Date(ms).getUTCDay() + 6) % 7
    return new Date(ms - diaDaSemana * 86_400_000).toISOString().slice(0, 10)
}

// Pé de pato na principal nos primeiros treinos da volta de uma parada (pendência 7): `athlete.peDePatoNaVolta`
// = { ate } (até o dia) ou { restantes } (os próximos N treinos). Só no gerador novo (a variação da série).
export function generateTrainings(args) {
    const treinos = gerarTreinos(args)
    const volta = args.athlete?.peDePatoNaVolta
    if (!volta) return treinos
    const pronto = prepareAthlete(args.rules, args.athlete)
    return treinos.map((t, i) => {
        if (!(volta.ate ? t.date <= volta.ate : i < volta.restantes) || t.plano?.diaDeTeste) return t
        const { treino, trocadas } = comPeDePatoNaPrincipal(args.rules, pronto, t)
        if (!trocadas) return t
        return { ...t, partes: treino.partes, plano: { ...treino.plano, material: [...new Set([...(t.plano.material ?? []), 'pe_de_pato'])], peDePatoNaVolta: true } }
    })
}

function gerarTreinos({
    rules, library, athlete, today, random = Math.random, dias = DIAS_PADRAO, seriesAnteriores = [],
    inicioDosTreinos = today, historico = [], fatorDoProximo = null, periodizacao = null, semTeste = false, ajusteDoBloco = 0, datasOcupadas = [],
    tecnica = tecnicaDoApp(), especifico = athlete.modelo === 'especifico' ? especificoDoApp() : null,
    saude = ['saude', 'misto'].includes(athlete.objetivo) ? saudeDoApp() : null,
    // Biblioteca nova (séries do admin): com a chave ligada, o treino sai dela (Etapa 3)
    bibliotecaNova = null,
    // Teste de 400 m agora, no 1º dia (o atleta aceitou a sugestão pelo nado contínuo, pendência 8)
    testeAgora = false,
}) {
    const tempo400 = athlete.time400?.hundredths ?? DEFAULT_400[athlete.level]
    const pace = tempo400 / 4 / 100 // segundos por 100 m
    // Tabela de tempos do atleta (método do treinador). Sem o teste de 400 m (nem o
    // tempo informado na anamnese) não há tempos de referência: o card mostra o
    // descanso no lugar da saída e, depois de 1 mês de treino, entra o teste.
    const semReferencia = !athlete.time400?.hundredths
    // Tempo de treino: o da aula, até o máximo do nível (iniciante nada no máximo 50 min)
    athlete = prepareAthlete(rules, athlete)
    // Feedback dos últimos treinos: carga, foco (respiração ou força) e o tempo da principal
    const ajuste = feedbackAdjustment(rules, athlete, historico, fatorDoProximo, today)
    // Avaliação do bloco que terminou (DEC-L18 item 6): o próximo bloco começa com a carga de onde
    // parou, mais ou menos um passo (evoluiu: +; sobrecarga: −), dentro dos limites
    if (ajusteDoBloco) {
        const maximo = inConditioning(rules, athlete) ? rules.condicionamento?.fatorMaximo : rules.feedback?.fatorMaximo
        ajuste.fatorPrincipal = Math.round(Math.min(maximo ?? 1, Math.max(rules.feedback?.fatorMinimo ?? 0.5, ajuste.fatorPrincipal + ajusteDoBloco)) * 100) / 100
    }
    // (o motivo do feedback não muda a escolha das séries da periodização: ele vale só pela
    // adaptação temporária, nos próximos treinos feitos. O foco que fica é o da etapa, ex.: Transição 2)
    athlete = { ...athlete, foco: null, borboletaLongaLiberada: borboletaLongaLiberada(rules, athlete, historico) }
    const condicionamento = inConditioning(rules, athlete)
    // Prova num estilo (alvo e importantes): o estilo entra na preparação toda (série principal,
    // velocidade e perna), não só na Transição
    athlete = { ...athlete, estilosDaProva: raceStrokes(athlete) }
    const recentes = recentWindow(4) // séries dos últimos 4 treinos perdem prioridade
    // Técnica: continua do passo em que o atleta parou (saídas, viradas)
    const estadoTecnica = estadoDaTecnica(historico)
    // Série de teste: o nado contínuo que vai crescendo até a distância da prova
    // (no Específico o atleta já nada a distância da prova: não precisa)
    // Só para o iniciante (regra do treinador)
    // Específico: a conta das intensidades dos treinos da Transição (A3, A2, A1)
    const estadoEspecifico = {}
    const serieDeTeste = periodizacao && !periodizacao.semProva && athlete.modelo !== 'especifico' && athlete.level === 'iniciante'
        ? testSeriesDistance(rules, athlete, historico, pace) : null
    // Saúde/emagrecimento: nos dias de saúde, o nado contínuo vai crescendo até o alvo do
    // nível (no iniciante, em partes) e o volume sobe um pouco a cada treino de saúde
    const regrasDaSaude = saude?.regras ?? null
    const continuoDaSaude = regrasDaSaude ? (() => {
        const cfg = regrasDaSaude.nadoContinuo
        const d = testSeriesDistance(rules, athlete, historico, pace, cfg.alvo[athlete.level] ?? cfg.alvo.intermediario)
        if (!d) return null
        return cfg.fracionadoPara.includes(athlete.level)
            ? { ...d, fracionado: { repeticao: cfg.repeticaoDoFracionado, descanso: cfg.descansoDoFracionado } }
            : d
    })() : null
    // Volume da saúde: continua do último treino de saúde (pesado 3 vezes: desce; fácil: sobe)
    const volSaude = regrasDaSaude?.volume
    let fatorDeSaude = volSaude
        ? ([...historico].reverse().find((t) => t.plan?.fatorSaude)?.plan.fatorSaude ?? volSaude.fatorInicial - volSaude.aumentoPorTreino) +
            ajuste.carga * (rules.feedback?.ajusteDaPrincipal ?? 0.1) + ajusteDoBloco
        : 1
    // Teste de 400 m de quem não tem tempo: o primeiro treino depois de 1 mês de treino
    const testeAPartirDe = addDays(inicioDosTreinos, rules.diaDoTeste?.semTemposAposDias ?? 30)
    let testeMarcado = false
    let ultimaBalizadora = athlete.ultimaBalizadora ?? null // série balizadora (DEC-C51): a última feita ou montada
    let balizadoraAnterior = athlete.balizadoraAnterior ?? null // ({ id, variacao } da série de parâmetro de evolução)
    let ultimaUmaPrincipal = null // treino com uma principal só (aulas de duas principais, na Acumulação)
    // Série balizadora (usuário, 2026-12-06): o treino antes e o depois dela não têm repetições de 100 m na principal
    let repeticoesDoAnterior = new Set() // metragens das repetições da principal do treino anterior
    let distanciaDepoisDaBalizadora = null // o treino depois da balizadora: sem repetições dessa metragem
    // Periodização: todos os treinos até o fim, com a fase de cada um
    const faseDe = periodizacao ? periodPhases(rules, periodizacao.inicio, periodizacao.fim, athlete.level, athlete.trainingDays?.length ?? null, Boolean(periodizacao.semProva),
        { subnivel: athlete.subnivel ?? null, bagagem: Boolean(athlete.bagagem), evolucao: athlete.evolucaoNaRemontada ?? null })
        : null
    const totalDeDias = periodizacao
        ? Math.min(rules.periodizacao?.maximoDeDias ?? 366, Math.max(1, daysBetween(today, periodizacao.fim) + 1))
        : dias
    let testeDaPeriodizacao = false
    // Séries do treino anterior: não se repetem no treino seguinte
    let bloqueadas = new Set(seriesAnteriores)

    // Recuperação: depois de um treino com A3 na série principal, o próximo não tem
    // A3 enquanto não passarem as horas de recuperação do A3 (até 48 h)
    let anterior = null // { date, intensidade }
    let antesDoAnterior = null // a intensidade do treino antes do anterior (nunca 3 A3 seguidos)
    const semanasComA3Seguido = new Set()
    const a3NaSemana = new Map() // A3 por semana (triatlo: no máximo 3, DEC-C86)
    let a3SeguidoPermitido = null

    // (no dia da prova alvo o app não monta treino: mostra o aquecimento da prova, DEC-C30)
    // (depois da prova com descanso completo escolhido: a semana de recuperação fica sem treinos, DEC-C77)
    const diasDeDescanso = periodizacao?.posProva && periodizacao.descansoCompleto ? rules.periodizacao?.posProva?.diasDeRecuperacao ?? 7 : -1
    // (dias que já têm treino feito ficam de fora antes de numerar: a contagem não pula números)
    const ocupadas = new Set(datasOcupadas)
    const datas = trainingDates(today, athlete.trainingDays, totalDeDias).filter((d) => !ocupadas.has(d) && diaDaSemanaDaProva(periodizacao, d, daysBetween) !== 'prova' &&
        !(diasDeDescanso >= 0 && daysBetween(periodizacao.posProva, d) <= diasDeDescanso))
    // Foco de estilo de cada treino (pelo número do treino: continua igual ao gerar de novo)
    const focoDe = styleFocusSchedule(rules, athlete, (periodizacao?.numeroInicial ?? 1) - 1 + datas.length)
    // Específico: as outras provas (da competição alvo e as importantes) também têm séries nas
    // fases de 'outrasProvas' (regra do treinador). Devolve a outra prova do treino, ou null (a principal)
    const outras = especifico ? otherRaces(athlete) : []
    const cfgOutras = especifico?.regras.outrasProvas
    // (contagem separada por fase: cada fase tem a sua divisão)
    const contasPorFase = {}
    const escolherProva = (faseDoDia) => {
        if (!outras.length || !cfgOutras || !(cfgOutras.fases ?? []).includes(faseDoDia)) return null
        const contaDasProvas = (contasPorFase[faseDoDia] ??= { principal: 0, outras: outras.map(() => 0) })
        const parte = parteDasOutrasProvas(cfgOutras, faseDoDia, outras.length)
        const feitos = contaDasProvas.principal + contaDasProvas.outras.reduce((t, n) => t + n, 0) + 1
        const faltaPrincipal = (1 - parte) * feitos - contaDasProvas.principal
        const faltas = outras.map((_, k) => (parte / outras.length) * feitos - contaDasProvas.outras[k])
        const k = faltas.indexOf(Math.max(...faltas))
        if (faltaPrincipal >= faltas[k]) {
            contaDasProvas.principal++
            return null
        }
        contaDasProvas.outras[k]++
        return outras[k]
    }
    const totalDeSemanas = new Set(datas.map(semanaDe)).size
    // Volume da etapa: fixo (ex.: 85%) ou caindo treino a treino ([85%, 60%] na Realização)
    const etapaDeCada = faseDe ? datas.map((d) => faseDe(d).etapa) : []
    const volumeDaEtapa = (etapa, i) => {
        const volume = rules.periodizacao?.etapas?.[etapa]?.volume ?? 1
        if (!Array.isArray(volume)) return volume
        const daEtapa = datas.filter((_, k) => etapaDeCada[k] === etapa && Math.abs(k - i) < 20)
        const posicao = daEtapa.indexOf(datas[i])
        return daEtapa.length < 2 ? volume[1] : volume[0] - ((volume[0] - volume[1]) * posicao) / (daEtapa.length - 1)
    }
    // Prova importante no meio da preparação: o volume cai aos poucos na semana dela
    const regraProva = rules.periodizacao?.provaIntermediaria
    const volumeDaProva = (date) => {
        if (!regraProva) return 1
        const faltam = (periodizacao?.provas ?? []).map((p) => daysBetween(date, p)).filter((d) => d >= 0 && d < regraProva.diasAntes)
        if (faltam.length === 0) return 1
        return 1 - regraProva.reducaoMaxima * (1 - Math.min(...faltam) / regraProva.diasAntes)
    }

    // Gerador novo (Etapa 3): as séries usadas (do histórico e as desta periodização), a 1ª Transição (AC) e
    // onde o dia está dentro da fase (o complemento cresce até o fim da Acumulação)
    const novoLigado = Boolean(bibliotecaNova?.length) && geradorNovoLigado(rules)
    const usosNovos = novoLigado ? usosDoHistorico(historico) : []
    let primeiraTransicaoFeita = historico.some((t) => t.plan?.fase === 'realizacao')
    let faseAnterior = historico.at(-1)?.plan?.fase ?? null
    const fasesDasDatas = faseDe ? datas.map((d) => faseDe(d).fase) : []
    const progressoNaFase = (i) => {
        const mesmas = fasesDasDatas.map((f, k) => (f === fasesDasDatas[i] ? k : -1)).filter((k) => k >= 0)
        return mesmas.length < 2 ? 0 : mesmas.indexOf(i) / (mesmas.length - 1)
    }

    return datas.map((date, i) => {
        // Etapa do dia (Acumulação 1, ..., Realização). Condicionamento: fica na Acumulação.
        const daData = faseDe ? faseDe(date) : { etapa: null, nome: null, fase: null, semanaDaFase: null }
        // (com prova alvo, faz a Transição e a Realização como todo mundo: regra do treinador)
        const numero = (periodizacao?.numeroInicial ?? 1) + i
        // Dia de saúde (objetivo saúde, ou o dia de saúde do objetivo misto): sem fases (fica na Acumulação)
        const deSaude = Boolean(saude) && isHealthDay(athlete, date, numero)
        // Competir sem data: Acumulação, com 1 treino de Transição a cada 3 semanas (DEC-C76; usuário,
        // 2026-11-30). Depois da prova: 1 semana de recuperação e Acumulação (DEC-L18 item 2)
        // Periodização emendada na anterior (usuário, 2026-12-06): os primeiros treinos (1 até 3x por semana;
        // 2 com 4x ou mais) como a semana de recuperação (só ritmo leve, volume 60%)
        const etapaEspecial = periodizacao?.emendada && treinosAntes(periodizacao.inicio, date, athlete.trainingDays) < treinosLeves(rules, athlete)
            ? 'recuperacao' : etapaSemDataOuPosProva(rules, periodizacao, date, daData, datas)
        const etapa = deSaude && daData.etapa ? 'acumulacao2'
            : etapaEspecial ?? (condicionamento && (!periodizacao || periodizacao.semProva) && ['transicao', 'realizacao'].includes(daData.fase) ? 'acumulacao2' : daData.etapa)
        const efeitos = rules.periodizacao?.etapas?.[etapa] ?? {}
        const fase = efeitos.fase ?? daData.fase
        const doDia = {
            ...athlete,
            fase,
            etapa,
            // (dia dentro da etapa e a data: o RP da Realização e a recuperação do RP longo, no Específico)
            diaDaFase: daData.diaDaFase ?? null,
            dataDoTreino: date,
            // (com prova alvo: quantos dias faltam e se é o último treino antes dela)
            diasAteAProva: periodizacao && !periodizacao.semProva ? daysBetween(date, periodizacao.fim) : null,
            ultimoAntesDaProva: Boolean(periodizacao && !periodizacao.semProva && date === datas.filter((d) => d < periodizacao.fim).at(-1)),
            // +10" (DEC-L20 L20.8): só no 1º A1 da periodização, nos casos da decisão; em readaptação,
            // em toda Acumulação enquanto ela durar
            descansoExtra: maisDezNaAcumulacao(rules, athlete, etapa, daData.bloco),
            descansoMaior: efeitos.descansoMaior ?? null,
            intervaloExtra: efeitos.intervaloExtra ?? 0,
            tiposDaEtapa: efeitos.tipos ?? null,
            velocidade25: efeitos.velocidadeAvancado25 ?? null,
            // Semana de recuperação: só ritmo leve, sem velocidade; do Intermediário 3 em diante,
            // com velocidade curta (4 a 6 x 25 m, descanso completo), que não conta como A3 (L20.4.4)
            soLeve: Boolean(efeitos.soRitmoLeve) && !velocidadeCurtaNaRecuperacao(rules, athlete, etapa),
            velocidadeCurta: Boolean(efeitos.soRitmoLeve) && velocidadeCurtaNaRecuperacao(rules, athlete, etapa),
            // Transição 2 (força específica): palmar e palmar + pull buoy, se o feedback não pediu outra coisa
            foco: athlete.foco ?? efeitos.foco ?? null,
            serieDeTeste: deSaude ? continuoDaSaude : serieDeTeste,
            // Volta de 3 meses ou mais (usuário, 2026-12-06): só crawl até a readaptação acabar; depois os estilos
            // entram aos poucos (voltaDosEstilos)
            ...(athlete.soCrawlNaVolta && { strokes: ['crawl'], bestStroke: 'crawl', secondStroke: null, worstStroke: null }),
        }
        const proibidas = []
        if (distanciaDepoisDaBalizadora) proibidas.push(`rep${distanciaDepoisDaBalizadora}`)
        distanciaDepoisDaBalizadora = null
        // Acumulação: só A1/A2
        if (efeitos.semA3) proibidas.push('A3')
        // Triatleta (não Elite): no máximo 3 A3 por semana, pela carga da bike e da corrida (DEC-C86)
        if (athlete.modalidade === 'triatlo' && athlete.subnivel !== 'elite' && (a3NaSemana.get(semanaDe(date)) ?? 0) >= (rules.recuperacao?.maximoDeA3NoTriatlo ?? 3)) proibidas.push('A3')
        // Pesado demais nos últimos treinos: os 2 primeiros sem A3
        if (ajuste.carga < 0 && i < 2) proibidas.push('A3')
        // A3 seguido (regra do treinador): 2 treinos seguidos com A3 só na mesma semana, uma
        // vez por semana e em até 35% das semanas; nunca 3 seguidos
        let recuperacao = false
        const regraSeguido = rules.intensidades?.A3?.seguido
        if (anterior?.intensidade === 'A3' && !recoveryWaived(rules, athlete)) {
            const semana = semanaDe(date)
            const pode = regraSeguido && (regraSeguido.fases ?? []).includes(fase) && antesDoAnterior !== 'A3' && semanaDe(anterior.date) === semana &&
                !semanasComA3Seguido.has(semana) &&
                semanasComA3Seguido.size < Math.floor(regraSeguido.maximoDasSemanas * totalDeSemanas)
            if (!pode) {
                recuperacao = true
                // Avançado e intermediário experiente: até 25% da série em A3 (DEC-L26 item 6); os outros, nenhum
                proibidas.push(athlete.level === 'avancado' || athlete.velocidadeDoIntermediario === 'experiente' ? 'A3parcial' : 'A3')
            } else a3SeguidoPermitido = semana
        } else a3SeguidoPermitido = null
        // Tempo da principal: o do feedback; no condicionamento, aumenta um pouco a cada treino
        const cond = rules.condicionamento
        // A etapa também mexe no volume (Transição 85%; Realização de 85% a 60%) e a
        // semana de uma prova importante no meio da preparação também
        const volume = etapa && efeitos.volume !== undefined ? volumeDaEtapa(etapa, i) : 1
        // Saúde: começa um pouco abaixo e sobe a cada treino de saúde (sem fases)
        if (deSaude && volSaude) fatorDeSaude = Math.max(rules.feedback?.fatorMinimo ?? 0.5, Math.min(volSaude.fatorMaximo, fatorDeSaude + volSaude.aumentoPorTreino))
        const fatorDaSaude = deSaude ? fatorDeSaude : 1
        // (no dia de saúde, o Geral monta com o tempo cheio: o volume é o da saúde, `fatorDaSaude`)
        // Carga do atleta (DEC-L31 item 3): só o que vem dele (feedback e progressão do
        // condicionamento), sem o volume da etapa nem a redução da prova, que entram aqui uma vez
        const cargaDoAtleta = Math.round((deSaude ? 1 : condicionamento
            ? Math.min(cond.fatorMaximo, ajuste.fatorPrincipal + i * cond.aumentoPorTreino)
            : ajuste.fatorPrincipal) * 100) / 100
        // (o volume da etapa vale para o treino todo, pela divisão da DEC-C84: buildTraining)
        const fatorPrincipal = Math.round(cargaDoAtleta * (deSaude ? 1 : volume) * volumeDaProva(date) * 100) / 100
        const fatorDaPrincipalNoTreino = Math.round(cargaDoAtleta * volumeDaProva(date) * 100) / 100
        const volumeDaEtapaNoTreino = deSaude ? 1 : volume
        // (no dia de saúde, o aumento vai para a série de saúde, não para a do Geral)
        const fatorSaude = Math.round(fatorDaSaude * 100) / 100
        // Teste de quem não tem tempo (depois de 1 mês) e o teste da periodização (no
        // começo da Transição). Quem não nada 400 m sem parar não faz teste (condicionamento).
        const testeSugerido = testeAgora && i === 0
        const testeSemTempo = testeSugerido || (!semTeste && semReferencia && !condicionamento && !testeMarcado && date >= testeAPartirDe)
        const testeNaTransicao = !semTeste && periodizacao?.testeNaTransicao && !semReferencia && !condicionamento &&
            !testeDaPeriodizacao && fase === 'transicao'
        if (testeSemTempo) testeMarcado = true
        if (testeNaTransicao) testeDaPeriodizacao = true
        // Específico: as outras provas (da competição alvo e as importantes) revezam com a principal
        const provaDoDia = especifico && !deSaude && !testeSemTempo && !testeNaTransicao ? escolherProva(fase) : null
        // (prova sem meta, ou fora das fases do Específico (Acumulação): a principal é a do Geral no estilo dela)
        const semMeta = provaDoDia && (!provaDoDia.metaCentesimos || !especifico.regras.fases.includes(fase))
        const focoDoDia = semMeta
            ? { categoria: provaDoDia.estilo === 'crawl' ? 'crawl' : 'prova', estilos: provaDoDia.estilo === 'crawl' ? [] : [provaDoDia.estilo] }
            : focoDe[numero - 1]
        // Uma principal só, longa (regra do usuário, 2026-11-30): nas aulas de duas principais (intermediário
        // e avançado), na Acumulação, um treino a cada 2 semanas (a cada 3 para quem treina 1x por semana;
        // toda semana para quem treina 4x ou mais)
        const cfgUma = rules.divisao?.duasPrincipais?.umaSo
        const umaPrincipal = Boolean(cfgUma && !deSaude && !testeSemTempo && !testeNaTransicao && !doDia.serieDeTeste &&
            (cfgUma.fases ?? []).includes(fase) &&
            partsForLevel(rules, athlete.level, athlete.sessionMinutes).filter((p) => p === 'principal').length >= 2 &&
            (!ultimaUmaPrincipal || daysBetween(ultimaUmaPrincipal, date) >=
                // (prioridade "fôlego" do atleta, DEC-C58: a principal longa vem com o dobro da frequência)
                intervaloDaPrincipalUnica(cfgUma, athlete.trainingDays?.length ?? 0) / ((athlete.prioridades ?? []).includes('folego') ? 2 : 1)))
        if (umaPrincipal) ultimaUmaPrincipal = date
        // Dia de volume (pendência 35): nas aulas de uma principal (menos de 90 min), com a mesma frequência, o
        // treino só com aquecimento, (perna,) principal e soltura. O gerador novo confere o nível e as provas.
        const candidatoAVolume = Boolean(cfgUma && !umaPrincipal && !deSaude && !testeSemTempo && !testeNaTransicao && !doDia.serieDeTeste &&
            (cfgUma.fases ?? []).includes(fase) && athlete.level !== 'iniciante' && athlete.sessionMinutes < 90 &&
            partsForLevel(rules, athlete.level, athlete.sessionMinutes).filter((p) => p === 'principal').length < 2 &&
            (!ultimaUmaPrincipal || daysBetween(ultimaUmaPrincipal, date) >=
                intervaloDaPrincipalUnica(cfgUma, athlete.trainingDays?.length ?? 0) / ((athlete.prioridades ?? []).includes('folego') ? 2 : 1)))
        if (faseAnterior === 'transicao' && fase !== 'transicao') primeiraTransicaoFeita = true
        faseAnterior = fase
        const novo = novoLigado && !testeSemTempo && !testeNaTransicao ? montarTreinoNovo({
            rules: rulesVoltando(rules, athlete, date, historico), biblioteca: bibliotecaNova,
            athlete: { ...doDia, fatorDaVelocidade: speedFactor(rules, athlete, date, historico), umaPrincipal, diaDeVolume: candidatoAVolume },
            pace, random, recentes, proibidas, fatorPrincipal: fatorDaPrincipalNoTreino, volumeDaEtapa: volumeDaEtapaNoTreino, numero,
            tecnica, estadoTecnica, usos: usosNovos, deSaude, fatorDaSaude, primeiraTransicaoFeita, progressoDaFase: progressoNaFase(i),
            reserva: (parte, metros, doAtleta) => parteDaBibliotecaAntiga({ rules, library, athlete: doAtleta, parte, metros, pace, random, recentes, bloqueadas }),
        }) : null
        if (novo?.diaDeVolume) ultimaUmaPrincipal = date
        const doGeral = novo ? novo.partes : testeSemTempo || testeNaTransicao
            ? buildTestTraining({ rules, library, athlete: doDia, pace, random, recentes })
            : buildTraining({
                rules: rulesVoltando(rules, athlete, date, historico), library, athlete: { ...doDia, fatorDaVelocidade: speedFactor(rules, athlete, date, historico), umaPrincipal },
                pace, random, recentes, proibidas, bloqueadas,
                fatorPrincipal: fatorDaPrincipalNoTreino, volumeDaEtapa: volumeDaEtapaNoTreino, numero,
                tecnica, estadoTecnica, focoDoEstilo: deSaude ? null : focoDoDia,
            })
        // Específico da prova: na Transição e na Realização, a série principal é a da prova
        // (estilo e ritmo da prova) e o treino inteiro fica dentro do limite (15x ou 10x a prova)
        let partes = especifico && !semMeta ? aplicarEspecifico({
            esp: especifico, partes: doGeral, athlete: provaDoDia ? { ...doDia, prova: provaDoDia } : doDia, pace, random, recentes,
            saida: saidaDoEspecifico(rules, doDia), tecnica, estado: estadoEspecifico, segundosPorTroca: tempoMorto(rules),
            // A1/A2/A3 do Específico pela regra do Geral (DEC-L15 L15.10 item 2): a tabela de tempos (ou o
            // esforço do nível, sem tempos) x o fator do estilo
            tempoDaRep: (dist, ritmo, estilo) => {
                const fator = fatorDoEstilo(rules, doDia, estilo)
                const daTabela = doDia.tabela ? repSeconds(rules, doDia.tabela, dist, ritmo) : null
                return (daTabela ?? (dist / 100) * pace * paceFactor(rules, ritmo, doDia)) * fator
            },
        }) : especifico || novo ? doGeral : deSaude ? aplicarSaude({
            saude, partes: doGeral, athlete: doDia, pace, random, recentes, segundosPorTroca: tempoMorto(rules), fator: fatorDaSaude,
            // Sem A3 (DEC-L12 item 4): a etapa de verdade não deixa, o treino anterior pede recuperação ou
            // amanhã tem treino (o A3 de amanhã não pode ficar comprometido)
            semA3: Boolean(rules.periodizacao?.etapas?.[daData.etapa]?.semA3) || proibidas.includes('A3') || proibidas.includes('A3parcial') || datas[i + 1] === addDays(date, 1),
        }) : doGeral
        // Outra prova (não a principal): o título diz qual
        if (provaDoDia) {
            const qual = `${provaDoDia.distancia} m ${provaDoDia.estilo}`
            partes.filter((p) => p.parte === 'principal').forEach((p) => {
                p.titulo = p.especifico ? `Série principal da prova · ${qual}` : `Série principal · ${qual}`
            })
        }
        // Velocidade complementar (DEC-C109): provas de 50 e 100 m na Realização do Específico, a principal em
        // RP já trabalha a velocidade: sem o bloco automático de velocidade
        if (especifico && !semMeta && fase === 'realizacao' && (doDia.prova?.distancia ?? 0) > 0 && doDia.prova.distancia <= 100 &&
            partes.some((p) => p.especifico)) {
            partes = partes.filter((p) => p.parte !== 'velocidade')
        }
        // Intermediário recém-promovido na Transição (DEC-C18, C19): velocidade forte, sem ir ao máximo
        if (contida(doDia)) {
            partes = partes.map((p) => (p.parte !== 'velocidade' || !p.texto ? p : p.caderno
                ? { ...p, observacao: [p.observacao, 'Forte, sem ir ao máximo.'].filter(Boolean).join(' ') } : {
                ...p, texto: /\bforte\b/.test(p.texto) ? p.texto.replace(/\bforte\b(?!, sem)/, 'forte, sem ir ao máximo') : `${p.texto}\nForte, sem ir ao máximo.`,
            }))
        }
        // Semana da prova (DEC-C25, C26): véspera só soltura; 2 dias antes, ativação curta em ritmo de prova
        const diaEspecial = deSaude ? null : diaDaSemanaDaProva(periodizacao, date, daysBetween)
        const provaAlvo = doDia.prova ?? doDia.provas?.[0] ?? null
        const comDiaEspecial = diaEspecial === 'vespera' || (diaEspecial === 'ativacao' && Boolean(provaAlvo?.distancia))
        if (diaEspecial === 'vespera') {
            partes = treinoDaVespera({ athlete: doDia, pace, metrosNormais: partes.reduce((t, p) => t + p.metros, 0) })
        } else if (diaEspecial === 'ativacao' && provaAlvo?.distancia) {
            partes = treinoDeAtivacao({ athlete: doDia, prova: provaAlvo, pace, minutosDaAula: doDia.sessionMinutes, ritmoSemTempo: (v) => rhythmLabel(rules, doDia, v) })
        }
        // Microtestes (DEC-C11, C38, C49), saída com pé de pato calibrada (C13) e série balizadora (C51)
        const cfgMt = rules.microtestes
        let microteste = null
        let balizadora = false
        let serieDaBalizadora = null
        // (iniciante sem tempos, pendência 14: o desafio é no descanso — 5" nadando ou com palmar, 10" com pé de pato)
        const semTempos = !doDia.tabela && Boolean(novo) && athlete.level === 'iniciante' && cfgMt?.semTempos
        if (cfgMt && !comDiaEspecial && !deSaude && !testeSemTempo && !testeNaTransicao && (doDia.tabela || semTempos) &&
            ['acumulacao', 'transicao'].includes(fase) && !efeitos.soRitmoLeve) {
            if (athlete.ajusteDoPe) partes = novo ? partesNovasComAjuste(rules, doDia, partes, athlete.ajusteDoPe) : aplicarAjusteDoPe(partes, athlete.ajusteDoPe)
            const intervaloBal = athlete.level === 'iniciante' ? cfgMt.balizadora?.diasIniciante ?? 21 : cfgMt.balizadora?.dias ?? 28
            const principal = partes.findIndex((p) => p.parte === 'principal' && !p.especifico)
            // (quem compete só 50/100 não tem balizadora: o balizamento são os testes de 50 e 100 e a competição — usuário, 2026-12-06)
            const provasDoAtleta = [...(athlete.provas ?? []), ...(athlete.prova ? [athlete.prova] : [])].filter((p) => p?.distancia)
            const soCurtas = provasDoAtleta.length > 0 && provasDoAtleta.every((p) => Number(p.distancia) <= 100)
            // (a balizadora do dia: montada antes, para ver se o treino anterior teve repetições da metragem dela)
            let comBal = null
            if (cfgMt.balizadora && athlete.objetivo === 'competir' && !soCurtas && periodizacao && !periodizacao.semProva && principal >= 0 &&
                (!ultimaBalizadora || daysBetween(ultimaBalizadora, date) >= intervaloBal) && daysBetween(inicioDosTreinos, date) >= 7) {
                const a2 = repSeconds(rules, doDia.tabela, 100, 'A2')
                const saida = Math.max(60, Math.ceil(((a2 ?? (pace * 0.95)) + 20) / 5) * 5)
                const intervalo = cfgMt.balizadora.intervaloEntreSeries ?? 120
                // A balizadora tem a preferência do volume: as outras partes saem até ela caber inteira; nem assim
                // cabendo, ela diminui uma vez de cada (4 → 3 → 2 → 1 x 4 x 100) — usuário, 2026-12-06
                const minutosDoTreino = (ps) => ps.reduce((s, p) => s + p.minutos, 0) + minutosDeTroca(rules, ps)
                const comBalizadora = (v) => abrirEspacoParaBalizadora(
                    partes.map((p, k) => (k === principal ? serieBalizadora({ saida, metrosNormais: p.metros, minutosNormais: p.minutos, vezes: v, intervalo }) : p)),
                    athlete.sessionMinutes, minutosDoTreino)
                // (gerador novo: uma das séries de parâmetro de evolução, sempre a mesma, com o material e as vezes
                // dela — usuário, 2026-12-06; nenhuma servindo, fica a 4 x 100 A2)
                // (sobrando 200 m ou mais da principal de sempre: "Depois, X m solto (A1)", como na 4 x 100)
                const comSobra = (bal) => {
                    const normal = partes[principal]
                    const sobra = normal.metros - bal.metros >= 200 ? Math.floor((normal.metros - bal.metros) / 50) * 50 : 0
                    if (!sobra) return bal
                    const observacao = [bal.observacao, `Depois, ${sobra} m solto (A1).`].filter(Boolean).join(' ')
                    return { ...bal, metros: Math.max(bal.metros + sobra, normal.metros), minutos: Math.max(bal.minutos, normal.minutos), observacao }
                }
                const comEssa = (bal) => abrirEspacoParaBalizadora(partes.map((p, k) => (k === principal ? comSobra(bal) : p)), athlete.sessionMinutes, minutosDoTreino)
                const daBiblioteca = novo ? balizadoraDaBiblioteca(rules, bibliotecaNova, prepareAthlete(rules, doDia), balizadoraAnterior,
                    (bal) => minutosDoTreino(comEssa(bal)) <= athlete.sessionMinutes) : null
                if (daBiblioteca) {
                    comBal = {
                        partes: comEssa(daBiblioteca.parte), anterior: { id: daBiblioteca.id, variacao: daBiblioteca.variacao },
                        serie: { serie: `nova:${daBiblioteca.id}`, serieId: daBiblioteca.id, variacao: daBiblioteca.variacao, distancia: daBiblioteca.distancia },
                    }
                } else {
                    let vezes = vezesDaBalizadora(cfgMt.balizadora, athlete)
                    let comEla = comBalizadora(vezes)
                    while (vezes > 1 && minutosDoTreino(comEla) > athlete.sessionMinutes) comEla = comBalizadora(--vezes)
                    comBal = { partes: comEla, anterior: balizadoraAnterior, serie: { serie: `${vezes}x4x100-A2`, distancia: 100 } }
                }
                // O treino antes dela sem repetições da metragem dela (usuário, 2026-12-06): tendo, fica para o próximo
                if (repeticoesDoAnterior.has(comBal.serie.distancia)) comBal = null
            }
            if (comBal) {
                partes = comBal.partes
                serieDaBalizadora = comBal.serie
                balizadoraAnterior = comBal.anterior
                balizadora = true
                distanciaDepoisDaBalizadora = comBal.serie.distancia
                ultimaBalizadora = date
            } else if (athlete.preferenciaDeNivel !== 'manter') {
                const cada = athlete.estagnado ? cfgMt.cadaTreinosEstagnado ?? 2 : cfgMt.cadaTreinos ?? 4
                if (numero % cada === 0) {
                    const comPe = athlete.level !== 'avancado' && (athlete.equipment ?? []).includes('pe_de_pato') && Math.floor(numero / cada) % 2 === 1
                    const microtesteDe = novo ? (tipo, s) => microtesteNovo(rules, doDia, partes, tipo, s) : (tipo, s) => aplicarMicroteste(partes, tipo, s)
                    let r = comPe ? microtesteDe('pe', semTempos ? cfgMt.semTempos.comPeDePato : cfgMt.segundos ?? 5) : { microteste: null }
                    if (!r.microteste) r = semTempos ? microtesteDe('semPe', cfgMt.semTempos.segundos) : microtesteDe('saida', cfgMt.segundos ?? 5)
                    if (!r.microteste && semTempos && !comPe) r = microtesteDe('pe', cfgMt.semTempos.comPeDePato)
                    if (r.microteste) {
                        partes = r.partes
                        microteste = r.microteste
                    }
                }
            }
        }
        // A montagem de cada parte vai para o plano interno (o atleta não recebe)
        const montagem = partes.map((p) => p._montagem ?? null)
        const tecnicaDoTreino = partes.map((p) => p._tecnica).filter(Boolean)
        partes.forEach((p) => {
            delete p._montagem
            delete p._tecnica
        })
        // 1ª preparação do atleta: as telas mostram os nomes por extenso, com a abreviação
        // entre parênteses, para ele ir se acostumando
        if (periodizacao?.primeira) partes.forEach((p) => { p.extenso = true })
        // Metros de cada estilo em cada parte (o "ME" da principal é o melhor estilo dela)
        const melhorDaPrincipal = athleteForMain(doDia).bestStroke ?? doDia.bestStroke ?? null
        partes.forEach((p) => {
            if (p.metros > 0 && !p.estilos) p.estilos = strokeMeters(p.texto, p.metros, p.parte === 'principal' ? melhorDaPrincipal : doDia.bestStroke ?? null)
        })
        bloqueadas = seriesUsadas(partes)
        recentes.fecharTreino()
        const intensidades = partes.filter((p) => p.intensidades).map((p) => hardestIntensity(p.intensidades))
        const diaDeTeste = partes.some((p) => p.parte === 'teste')
        if (diaDeTeste) intensidades.push('A3') // o teste é forte
        antesDoAnterior = anterior?.intensidade ?? null
        anterior = { date, intensidade: intensidades.includes('A3') ? 'A3' : intensidades.includes('A2') ? 'A2' : 'A1' }
        // (o pouco de A3 do dia de recuperação não pede outra recuperação: conta como A2)
        if (proibidas.includes('A3parcial') && anterior.intensidade === 'A3') anterior.intensidade = 'A2'
        if (anterior.intensidade === 'A3') a3NaSemana.set(semanaDe(date), (a3NaSemana.get(semanaDe(date)) ?? 0) + 1)
        if (a3SeguidoPermitido && anterior.intensidade === 'A3') semanasComA3Seguido.add(a3SeguidoPermitido)
        const principais = partes.filter((p) => p.parte === 'principal')
        repeticoesDoAnterior = balizadora ? new Set() : new Set(principais.flatMap((p) => [...distanciasRepetidas(p.texto)]))
        return {
            date,
            title: `Treino ${numero}`,
            partes,
            metros: partes.reduce((s, p) => s + p.metros, 0),
            // (com o tempo morto das trocas entre as partes)
            minutos: partes.reduce((s, p) => s + p.minutos, 0) + minutosDeTroca(rules, partes),
            // Plano interno (o atleta não vê): como é o treino na periodização, para
            // comparar com o feedback e montar ou refazer os próximos
            plano: {
                numero,
                fase,
                etapa,
                // (dia de saúde: sem fases, o nome é o do treino)
                nomeDaEtapa: deSaude ? 'Saúde / emagrecimento' : rules.periodizacao?.etapas?.[etapa]?.nome ?? null,
                semanaDaFase: daData.semanaDaFase,
                intensidade: anterior.intensidade,
                esforcoEsperado: expectedEffort(rules, partes),
                metrosPrincipal: principais.reduce((s, p) => s + p.metros, 0),
                minutosPrincipal: principais.reduce((s, p) => s + p.minutos, 0),
                tipoPrincipal: principais.map((p) => p.intensidades?.tipo ?? null),
                diaDeTeste,
                // Qual teste: o de quem não tem tempo (depois de 1 mês) ou o da periodização
                ...(diaDeTeste && { tipoDeTeste: testeSugerido ? 'sugerido' : testeSemTempo ? 'semTempo' : 'periodizacao' }),
                recuperacao: Boolean(recuperacao),
                material: [...new Set(principais.flatMap((p) => p.material ?? []))],
                fatorPrincipal,
                cargaDoAtleta,
                ...(deSaude && { fatorSaude }),
                carga: ajuste.carga,
                ...(deSaude && { saude: true, tipoSaude: principais.find((p) => p.saude)?.saude ?? null }),
                foco: ajuste.foco,
                condicionamento,
                ...(provaDoDia && { provaDoEspecifico: { distancia: provaDoDia.distancia, estilo: provaDoDia.estilo } }),
                minutosDeTroca: minutosDeTroca(rules, partes),
                // +10" (L20.8): por quê ('primeiroA1' fica; 'readaptacao' sai quando ela termina)
                ...(doDia.descansoExtra > 0 && { maisDez: maisDezNaAcumulacao(rules, { ...athlete, maisDez: { primeiroA1: athlete.maisDez?.primeiroA1 } }, etapa, daData.bloco) ? 'primeiroA1' : 'readaptacao' }),
                // Borboleta de 150/200 m na principal: 'comPe' (obrigado) ou 'livre' (já liberada)
                ...((temBorboletaLonga(rules, montagem) || temBorboletaLongaNova(rules, doDia, montagem)) && { borboletaLonga: borboletaLongaComPe(rules, doDia) ? 'comPe' : 'livre' }),
                // Uma principal só, longa (a cada 2 semanas na Acumulação)
                ...(umaPrincipal && { umaPrincipal: true }),
                ...(novo?.diaDeVolume && { diaDeVolume: true }),
                ...(comDiaEspecial && { diaDaProva: diaEspecial }),
                ...(microteste && { microteste }),
                ...(balizadora && { balizadora: serieDaBalizadora }),
                montagem,
                tecnica: tecnicaDoTreino,
                ...(novo && { geradorNovo: true, ...(novo.faltas.length && { faltouNaBiblioteca: novo.faltas }) }),
                ...(partes.some((p) => p.parte === 'continuo') && { serieDeTeste: doDia.serieDeTeste }),
            },
        }
    })
}

// Série balizadora pelo subnível (usuário, 2026-12-06): iniciante 4 x 100; Intermediário 1, 2 x 4 x 100;
// Intermediário 2, 3 x 4 x 100; do Intermediário 3 para cima, 4 x 4 x 100
export function vezesDaBalizadora(cfg, athlete) {
    const tabela = cfg?.vezesPorSubnivel ?? {}
    return tabela[athlete.subnivel] ?? (athlete.level === 'iniciante' ? tabela.iniciante : null) ?? tabela.padrao ?? 4
}
// As metragens repetidas da série ("6 x 150 m" → 150; "(4x) ... 4 x 50 m" → 50)
export const distanciasRepetidas = (texto) => new Set([...String(texto ?? '').matchAll(/(?:^|\n|\s)\d+ x (\d+)(?= m\b|\b)/g)].map((m) => Number(m[1])))
// A metragem proibida depois da balizadora ('rep150' → 150), ou null
export const metragemProibida = (proibidas) => Number(proibidas.find((x) => /^rep\d+$/.test(x))?.slice(3)) || null

// Texto de cada parte do jeito que os campos antigos do treino guardam
// (aquecimento, velocidade, série principal, soltura), para o histórico e o feedback.
export function legacyFields(partes) {
    const juntar = (nomes) => partes.filter((p) => nomes.includes(p.parte)).map((p) => p.texto).join('\n')
    return {
        warmUp: juntar(['aquecimento']),
        speed: juntar(['velocidade', 'solto']),
        mainSeries: juntar(['teste', 'recuperacao', 'continuo', 'principal', 'complemento', 'hidratacao', 'perna']),
        release: juntar(['soltura']),
    }
}

