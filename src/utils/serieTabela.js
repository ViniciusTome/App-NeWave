// Layout da série no card (DEC-C94): à esquerda o nº de blocos e o intervalo; à direita as etapas numa
// tabela com Metragem · Modo · Estilo · Material · AC (sem AC, o descanso). Campo ausente fica vazio.
// Lê o texto que o gerador escreve; quando o texto não encaixa, devolve null (o card mostra o texto).

const METRAGEM = /^(\d+) x (\d+) m\b\s*(.*)$/
const UNICA = /^(\d+) m\b\s*(.*)$/
const SERIE = /^(\d+)ª série(?: \(([^)]*)\))?:\s*(.*)$/
const MATERIAL = /^(c\/|NAD$|PR$|PR )/
const TEMPO = /^(a\/c |D\d|D\d+'|c\/\d)/
const MODO = /^(A[123]|\d+ AC|NEG|POS|sai\/che|forte|leve|moderado|máx|RP\b|solto|\d+ NAD x \d+ fo|A1\/A2|progressivo)/
const ESTILO = /^(CR|CO|PE|BO|MD|ME|2º|livre|BO\/CO|BO\/CR)(\b|$| \||\/)/

// Cada pedaço (separado por " · ") vai para a sua coluna
function classificar(pedacos, linha) {
    for (const p of pedacos) {
        const t = p.trim()
        if (!t) continue
        if (TEMPO.test(t) && !/intervalo/.test(t)) linha.ac = linha.ac ? `${linha.ac} · ${t}` : t
        else if (MATERIAL.test(t)) linha.material = t
        else if (MODO.test(t)) linha.modo = t
        else if (ESTILO.test(t) || /^[A-Z]{2}( \| [A-Z0-9º]{2})+$/.test(t)) linha.estilo = t
        else linha.nota = linha.nota ? `${linha.nota} · ${t}` : t
    }
    return linha
}

// Metragem e o resto do pedaço ("10 x 100 m forte" -> metragem + modo)
function metragemDe(texto) {
    const m = METRAGEM.exec(texto)
    if (m) return { metragem: `${m[1]} × ${m[2]} m`, resto: m[3] }
    const u = UNICA.exec(texto)
    if (u) return { metragem: `${u[1]} m`, resto: u[2] }
    return null
}

export function serieEmTabela(texto) {
    if (!texto || typeof texto !== 'string') return null
    const linhas = texto.split('\n').map((l) => l.trim()).filter(Boolean)
    if (linhas.length === 0) return null
    let cabeca = linhas[0]
    // Blocos: "(2x) ..." no começo
    let blocos = null
    const vezes = /^\((\d+)x\)\s*(.*)$/.exec(cabeca)
    if (vezes) {
        blocos = `${vezes[1]}×`
        cabeca = vezes[2]
    }
    const pedacos = cabeca.split(' · ').map((p) => p.trim()).filter((p) => p !== '')
    let intervalo = null
    const resto = []
    for (const p of pedacos) {
        if (/intervalo/.test(p)) intervalo = p
        else resto.push(p)
    }
    const etapas = []
    const notas = []
    // Etapa da cabeça (ex.: "10 x 100 m · ...")
    let base = null
    if (resto.length > 0) {
        const m = metragemDe(resto[0])
        if (!m) return null
        base = classificar([m.resto, ...resto.slice(1)], { metragem: m.metragem })
    }
    const porSerie = []
    for (const l of linhas.slice(1)) {
        const s = SERIE.exec(l)
        const m = !s && metragemDe(l.split(' · ')[0])
        if (s) porSerie.push({ rotulo: `${s[1]}ª`, metragemDaSerie: s[2] ?? null, pedacos: s[3].split(' · ') })
        else if (m) etapas.push(classificar([m.resto, ...l.split(' · ').slice(1)], { metragem: m.metragem }))
        else notas.push(l)
    }
    if (porSerie.length > 0) {
        // Uma linha por série, com a metragem da cabeça (ou a da própria série)
        for (const s of porSerie) {
            const linha = classificar(s.pedacos, { rotulo: s.rotulo, metragem: s.metragemDaSerie ? s.metragemDaSerie.replace(/ x /, ' × ') : base?.metragem ?? '' })
            if (base) for (const k of ['modo', 'estilo', 'material', 'ac']) linha[k] ??= base[k]
            etapas.push(linha)
        }
    } else if (base) etapas.unshift(base)
    if (etapas.length === 0) return null
    // (a nota de cada etapa vai para baixo da tabela)
    for (const e of etapas) if (e.nota) notas.push(e.nota)
    return { blocos, intervalo, etapas, notas }
}
