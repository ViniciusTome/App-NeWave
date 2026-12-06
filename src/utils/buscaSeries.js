// Busca de séries da biblioteca nova (pendência 22, usuário, 2026-12-05): texto + filtros de volume, fase,
// prova, modo, nado e equipamento. Funções puras, usadas na aba "Buscar séries" do admin.

// Sem acento, minúsculas e "6 de 150", "6 x 150", "6×150" → "6x150" (também "3 x 8 x 50" → "3x8x50")
export function normalizar(texto) {
    return String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
        .replace(/(\d)\s*(?:x|×|de)\s*(?=\d)/g, '$1x')
        .replace(/\s+/g, ' ').trim()
}

// Tudo o que a busca por texto olha: o texto da série, a observação e as marcas (pirâmide, fixa...)
const textoDaBusca = (s, nomes = {}) => normalizar([
    s.texto, s.observacao, s.piramide ? 'pirâmide piramide' : '', s.fixa ? 'fixa' : '', s.travada ? 'travada cadeado' : '',
    s.parametro ? 'parâmetro de evolução' : '', nomes.tipo?.[s.tipo] ?? '', ...(s.partes ?? [s.parte]).map((p) => nomes.parte?.[p] ?? ''),
].join(' '))

// Cada palavra da busca precisa aparecer (o número não pode ser pedaço de outro: "4x50" não acha "14x50")
export function bateTexto(s, busca, nomes) {
    const palavras = normalizar(busca).split(' ').filter(Boolean)
    if (!palavras.length) return true
    const alvo = ` ${textoDaBusca(s, nomes)}`
    return palavras.every((p) => new RegExp(`(?<![\\d])${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(alvo))
}

// Valores de um campo em qualquer lugar da série (blocos, trechos, alternância, nado de cada série...)
function valoresDe(serie, campo) {
    const achados = new Set()
    const andar = (x) => {
        if (Array.isArray(x)) return x.forEach(andar)
        if (!x || typeof x !== 'object') return
        for (const [k, v] of Object.entries(x)) {
            if (k === campo && typeof v === 'string' && v) achados.add(v)
            else andar(v)
        }
    }
    andar(serie.blocos)
    return achados
}

const nadosDa = (s) => {
    const nados = valoresDe(s, 'nado')
    for (const b of s.blocos ?? []) {
        for (const n of b.troca?.nados ?? []) nados.add(n)
        for (const x of b.alterna ?? []) for (const n of x.troca?.nados ?? []) nados.add(n)
    }
    for (const linha of s.nadosPorSerie ?? []) {
        for (const c of linha) {
            if (typeof c === 'string') nados.add(c)
            else if (Array.isArray(c)) c.forEach((n) => nados.add(n))
            else for (const x of c?.alterna ?? []) nados.add(x.nado)
        }
    }
    return nados
}

const equipamentosDa = (s) => {
    const eq = new Set()
    const juntar = (x) => (Array.isArray(x) ? x.forEach(juntar) : typeof x === 'string' && eq.add(x))
    for (const v of s.variacoes ?? []) {
        juntar(v.equipamentos)
        juntar(v.porSerie)
        juntar(Object.values(v.porRepeticao ?? {}))
    }
    return eq
}

const publicos = (s) => [s, ...(s.outrosPublicos ?? [])]

// filtros: { objetivo, texto, metrosMin, metrosMax, fase, prova, modo, nado, equipamento, parametro ('sim'/'nao') } ('' = todos; fase/prova
// 'sem' = sem marcação; equipamento 'nenhum' = série sem material)
export function filtrarSeries(series, f = {}, nomes) {
    const min = Number(f.metrosMin) || 0
    const max = f.metrosMax === '' || f.metrosMax === undefined || f.metrosMax === null ? Infinity : Number(f.metrosMax)
    const comVolume = min > 0 || max !== Infinity
    return series.filter((s) => {
        if (f.objetivo && !(s.objetivos ?? [s.objetivo ?? 'treino']).includes(f.objetivo)) return false
        if (!bateTexto(s, f.texto, nomes)) return false
        // Parâmetro de evolução (as séries balizadoras): 'sim' só elas, 'nao' as outras
        if (f.parametro && Boolean(s.parametro) !== (f.parametro === 'sim')) return false
        // Volume: séries por tempo (sem metragem) ficam de fora quando o volume está filtrado
        if (comVolume && (!s.metros || s.metros < min || s.metros > max)) return false
        if (f.fase && !publicos(s).some((p) => (f.fase === 'sem' ? !p.fases?.length : (p.fases ?? []).includes(f.fase)))) return false
        if (f.prova && !publicos(s).some((p) => (f.prova === 'sem' ? !p.provas?.length : (p.provas ?? []).includes(f.prova)))) return false
        if (f.modo && !valoresDe(s, 'modo').has(f.modo)) return false
        if (f.nado && !nadosDa(s).has(f.nado)) return false
        if (f.equipamento) {
            const eq = equipamentosDa(s)
            if (f.equipamento === 'nenhum' ? eq.size > 0 : !eq.has(f.equipamento)) return false
        }
        return true
    })
}
