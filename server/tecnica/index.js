// Técnica (educativos) no treino. Fica separada do gerador de propósito: o gerador
// só chama `montarTecnica` no aquecimento e no solto depois da velocidade, e o
// resultado vai junto com a parte (texto, metragem e tempo).
//
// - educativos.json: os educativos da planilha do treinador (por estilo e conteúdo;
//   saídas e viradas como sequência de passos).
// - treinador.json: as técnicas do treinador (palmateio máximo, menor número de
//   braçadas, respiração, apneia, ondulação submersa, mãos fechadas) e as séries de
//   fundamento (saída, virada).
// - regras.json: onde entra, quantas repetições, o descanso e o "foco do dia".
import { readFileSync } from 'node:fs'

const NIVEIS = ['iniciante', 'intermediario', 'avancado']
const FASES = ['acumulacao', 'transicao', 'recuperacao', 'realizacao']
const ESTILOS = ['crawl', 'costas', 'peito', 'borboleta', 'medley']
const QUATRO = ['crawl', 'costas', 'peito', 'borboleta']
const ABREV = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD' }
// Material que o app conhece (anamnese): quem tem não precisa do "se tiver"
const NO_APP = { prancha: 'prancha', boia: 'pull_buoy', paraquedas: 'paraquedas' }

const ler = (arquivo) => JSON.parse(readFileSync(new URL(arquivo, import.meta.url), 'utf8'))

// Confere os arquivos: ids únicos, estilos e níveis conhecidos, passos 1, 2, 3...
export function validarTecnica(itens) {
    const problemas = []
    const ids = new Set()
    const passos = new Map()
    for (const item of itens) {
        const onde = `técnica "${item.id}"`
        if (!item.id || ids.has(item.id)) problemas.push(`${onde}: id vazio ou repetido.`)
        ids.add(item.id)
        if (!Array.isArray(item.estilos) || item.estilos.length === 0 || item.estilos.some((e) => !ESTILOS.includes(e))) {
            problemas.push(`${onde}: estilos precisa ser uma lista com: ${ESTILOS.join(', ')}.`)
        }
        for (const campo of ['niveis', 'soPara']) {
            if (item[campo] && item[campo].some((n) => !NIVEIS.includes(n))) problemas.push(`${onde}: ${campo}: ${NIVEIS.join(', ')}.`)
        }
        if (!item.texto?.trim()) problemas.push(`${onde}: falta o texto.`)
        if (item.sequencia) passos.set(item.sequencia, [...(passos.get(item.sequencia) ?? []), item.passo])
    }
    for (const [sequencia, lista] of passos) {
        const ordem = [...lista].sort((a, b) => a - b)
        if (ordem.some((p, i) => p !== i + 1)) problemas.push(`sequência "${sequencia}": os passos precisam ser 1, 2, 3...`)
    }
    return problemas
}

export function loadTecnica() {
    const regras = ler('./regras.json')
    const todos = [...ler('./educativos.json'), ...ler('./treinador.json')]
    const problemas = validarTecnica(todos)
    for (const [nivel, tabela] of Object.entries(regras.porNivelEFase ?? {})) {
        if (nivel.startsWith('_')) continue
        if (!NIVEIS.includes(nivel)) problemas.push(`porNivelEFase: nível "${nivel}" não existe.`)
        for (const [fase, chance] of Object.entries(tabela)) {
            if (!FASES.includes(fase)) problemas.push(`porNivelEFase.${nivel}: fase "${fase}" não existe.`)
            if (typeof chance !== 'number' || chance < 0 || chance > 1) problemas.push(`porNivelEFase.${nivel}.${fase}: use um número de 0 a 1.`)
        }
    }
    if (problemas.length > 0) throw new Error(`Técnica com problemas:\n- ${problemas.join('\n- ')}`)
    // Conteúdos que ficam de fora (ex.: as viradas passo a passo)
    const fora = new Set(regras.conteudosFora ?? [])
    const itens = todos.filter((i) => !fora.has(i.conteudo))
    const sequencias = new Map()
    for (const item of itens.filter((i) => i.sequencia)) {
        sequencias.set(item.sequencia, [...(sequencias.get(item.sequencia) ?? []), item].sort((a, b) => a.passo - b.passo))
    }
    return { regras, itens, sequencias }
}

// Estado entre os treinos: em que passo de cada sequência o atleta está e quantos
// solto já teve (o foco do dia é um sim, um não). Continua do plano dos treinos já feitos.
export function estadoDaTecnica(historico = []) {
    const estado = { passos: {}, soltos: 0 }
    for (const treino of historico) {
        for (const r of treino.plan?.tecnica ?? []) {
            if (r.sequencia) estado.passos[r.sequencia] = Math.max(estado.passos[r.sequencia] ?? 0, r.passo)
            if (r.parte === 'solto') estado.soltos++
        }
    }
    return estado
}

// Onde a técnica entra neste treino: no aquecimento OU no solto depois da velocidade
// (nunca nos dois). `soltoDepoisDaVelocidade` = o treino tem esse solto.
export function parteDaTecnica({ tecnica, athlete, soltoDepoisDaVelocidade, random = Math.random }) {
    const { regras } = tecnica
    // Fase da periodização (regra do treinador, por nível): ex.: avançado só na Acumulação;
    // intermediário em metade dos treinos da Transição. Sem fase: como na Acumulação.
    // Prioridade "técnica" do atleta (DEC-C58, C72): onde a fase já tem técnica, ela entra mais vezes
    const base = chanceNaFase(regras, athlete.level, athlete.fase)
    const chance = base > 0 && (athlete.prioridades ?? []).includes('tecnica') ? Math.max(base, 0.75) : base
    if (chance <= 0 || (chance < 1 && random() >= chance)) return null
    const minutos = athlete.sessionMinutes ?? 0
    const noAquecimento = minutos >= (regras.partes.aquecimento?.apartirDeMinutos ?? Infinity)
    const noSolto = soltoDepoisDaVelocidade && minutos >= (regras.partes.soltoDepoisDaVelocidade?.apartirDeMinutos ?? Infinity)
    if (noSolto && (!noAquecimento || random() < (regras.chanceNoSolto ?? 0.5))) return 'solto'
    return noAquecimento ? 'aquecimento' : null
}

// Chance de ter técnica no treino, pela fase e pelo nível (1 = sempre, 0 = nunca)
export function chanceNaFase(regras, nivel, fase) {
    const tabela = regras.porNivelEFase?.[nivel]
    if (!tabela) return 1
    return tabela[fase ?? 'acumulacao'] ?? 1
}

// Nível (regra do treinador): técnica marcada com um nível só vai só para esse nível;
// com mais de um nível (ex.: "Int/Avan") ou sem nível, vai para todos
// (`soPara`: restrição de verdade, nas técnicas do treinador.json; ex.: apneia não vai
// para o iniciante)
// DEC-C101 (usuário, 2026-11-30: aplicar): acesso hierárquico. O atleta usa os educativos do nível dele
// (peso 3), do nível anterior (peso 2) e do mais básico (peso 1); os universais (iniciante a avançado ou
// sem nível) contam como básicos (peso 1). Marcados "iniciante + intermediário" ou "intermediário +
// avançado" valem para esses dois (e para quem está acima, pela hierarquia).
const ORDEM_DOS_NIVEIS = ['iniciante', 'intermediario', 'avancado']
export function pesoDoNivel(item, nivel) {
    if (item.soPara) return item.soPara.includes(nivel) ? 3 : 0
    const niveis = item.niveis ?? []
    if (niveis.length === 0 || ORDEM_DOS_NIVEIS.every((n) => niveis.includes(n))) return 1
    if (niveis.includes(nivel)) return 3
    const meu = ORDEM_DOS_NIVEIS.indexOf(nivel)
    const maior = Math.max(...niveis.map((n) => ORDEM_DOS_NIVEIS.indexOf(n)))
    if (maior < meu) return meu - maior === 1 ? 2 : 1
    return 0
}
export const paraONivel = (item, nivel) => pesoDoNivel(item, nivel) > 0

function sorteia(opcoes, random) {
    const total = opcoes.reduce((s, o) => s + o.peso, 0)
    let r = random() * total
    for (const o of opcoes) {
        r -= o.peso
        if (r < 0) return o.item
    }
    return opcoes.at(-1)?.item
}

// Monta a técnica de uma parte. `parte` = 'aquecimento' ou 'solto' (o solto depois
// da velocidade). Devolve null quando não entra (aula curta, nada serve).
// { texto, metros, segundos, registro }
export function montarTecnica({ tecnica, athlete, parte, pace = 120, random = Math.random, recentes = null, estado = null }) {
    const { regras, itens, sequencias } = tecnica
    const cfg = parte === 'aquecimento' ? regras.partes.aquecimento : regras.partes.soltoDepoisDaVelocidade
    if (!cfg || (athlete.sessionMinutes ?? 0) < cfg.apartirDeMinutos) return null
    const nivel = athlete.level ?? 'iniciante'
    const nada = new Set(athlete.strokes?.length ? athlete.strokes : ['crawl'])
    const equipamento = new Set(athlete.equipment ?? [])
    const estilosDo = (item) => (item.estilos.includes('medley')
        ? (QUATRO.every((e) => nada.has(e)) ? ['medley'] : [])
        : item.estilos.filter((e) => nada.has(e)))
    const serve = (item) => paraONivel(item, nivel) &&
        (item.material ?? []).every((m) => equipamento.has(m)) && estilosDo(item).length > 0
    const pesoDoEstilo = (e) => (e === athlete.estiloDaProva ? 3 : e === 'crawl' ? regras.pesoDoCrawl ?? 1 : 1)
    const vezes = (item) => recentes?.vezes(`tec:${item.id}`) ?? 0

    // No solto, um treino sim, um não: o foco do dia (saída ou virada)
    let escolha = null
    if (parte === 'solto' && estado) {
        estado.soltos++
        if (estado.soltos % (regras.focoDoDia?.aCadaTreinos ?? 2) === 0) escolha = focoDoDia()
    }
    if (!escolha) {
        const candidatos = itens.filter((i) => !i.sequencia && i.conteudo !== 'fundamento' && serve(i))
        const menos = Math.min(...candidatos.map(vezes))
        const livres = candidatos.filter((i) => vezes(i) === menos) // sem repetir os dos últimos treinos
        const item = sorteia(livres.map((i) => ({ item: i, peso: Math.max(...estilosDo(i).map(pesoDoEstilo)) * pesoDoNivel(i, nivel) })), random)
        if (item) escolha = { item, tipo: 'educativo' }
    }
    if (!escolha) return null

    const { item } = escolha
    const estilo = sorteia(estilosDo(item).map((e) => ({ item: e, peso: pesoDoEstilo(e) })), random)
    let repeticoes = item.formato?.repeticoes ?? (escolha.tipo === 'passo' ? 4 : regras.repeticoes[nivel] ?? 4)
    let distancia = item.formato?.distancia ?? regras.distancia
    // Piscina de 50 m: o educativo de 25 m vira 50 m (metade das repetições)
    if (athlete.poolLength === 50 && distancia === 25) {
        distancia = 50
        repeticoes = Math.max(2, Math.ceil(repeticoes / 2))
    }
    const descanso = item.formato?.descanso ?? regras.descanso
    const seTiver = (item.seTiver ?? []).filter((m) => !(NO_APP[m] && equipamento.has(NO_APP[m])))
    const extra = seTiver.length > 0 ? ` (se tiver ${seTiver.join(' ou ')})` : ''
    const serie = `${repeticoes} x ${distancia} m`
    const fim = `D${descanso}" de descanso`
    // Duas linhas: o título (técnica ou foco do dia) e a série
    let titulo
    if (escolha.tipo === 'passo') {
        const nome = regras.nomes?.[item.conteudo] ?? item.conteudo
        titulo = `Foco do dia · ${nome}${item.nomeDaSequencia ? ` (${item.nomeDaSequencia.toLowerCase()})` : ''}, passo ${item.passo} de ${escolha.total}`
    } else if (escolha.tipo === 'fundamento') {
        titulo = `Foco do dia · ${regras.nomes?.[item.fundamento] ?? item.fundamento}`
    } else {
        titulo = 'Técnica'
    }
    const texto = `${titulo}\n${serie} · ${ABREV[estilo]}: ${item.texto}${extra} · ${fim}`
    recentes?.add(`tec:${item.id}`)
    if (escolha.tipo === 'passo') estado.passos[item.sequencia] = item.passo
    const metros = repeticoes * distancia
    // Educativo é mais devagar que o nado normal (~40% a mais)
    const segundos = Math.round(repeticoes * ((distancia / 100) * pace * 1.4 + descanso))
    return {
        texto, metros, segundos,
        registro: { parte, id: item.id, estilo, ...(escolha.tipo === 'passo' && { sequencia: item.sequencia, passo: item.passo }) },
    }

    // Próximo passo de uma sequência (saída, virada...) ou uma série do fundamento
    function focoDoDia() {
        const opcoes = []
        for (const [sequencia, passos] of sequencias) {
            if (!serve(passos[0]) && !passos.some(serve)) continue
            const feito = estado.passos[sequencia] ?? 0
            const proximo = passos.find((p) => p.passo > feito && serve(p))
            if (proximo) opcoes.push({ item: { item: proximo, tipo: 'passo', total: passos.length }, peso: regras.focoDoDia?.pesoDosPassos ?? 1 })
        }
        for (const item of itens.filter((i) => i.conteudo === 'fundamento' && serve(i))) {
            opcoes.push({ item: { item, tipo: 'fundamento' }, peso: regras.focoDoDia?.pesoDasSeries ?? 1 })
        }
        return opcoes.length > 0 ? sorteia(opcoes, random) : null
    }
}
