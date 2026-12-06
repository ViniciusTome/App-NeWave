// Resumo do treino para o card da Início (usuário, 2026-12-06): o card fica limpo e o detalhe completo
// continua na tela cheia.
// - Tela menor: só o nome de cada parte e a metragem (modelo 1)
// - Tela maior: cada parte numa linha curta; a principal com o nado e a intensidade (modelo 1 + 4)
// Em cima: metragem total e duração; embaixo: os materiais do treino.

const MATERIAL = {
    pe_de_pato: 'Pé de pato', palmar: 'Palmar', prancha: 'Prancha', pull_buoy: 'Pull buoy', snorkel: 'Snorkel',
    paraquedas: 'Paraquedas', paraquedas_p: 'Paraquedas', paraquedas_m: 'Paraquedas', paraquedas_g: 'Paraquedas', elastico: 'Elástico',
}
const NADO = { crawl: 'crawl', costas: 'costas', peito: 'peito', borboleta: 'borboleta', medley: 'medley', livre: 'livre' }
// Mais blocos do que isto: a linha vira "3 blocos, 12 tiros"
const MAX_BLOCOS = 3

const juntar = (xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}` : xs[0] ?? '')

// "1 x 150 m · livre" → "150"; "(2x)\n4 x 100 m · ...\n8 x 50 m · ..." → "(2x) 4 × 100 + 8 × 50"
export function serieCurta(texto) {
    if (!texto) return ''
    const linhas = String(texto).split('\n')
    const vezes = linhas[0].match(/^\((\d+)x\)/)?.[1]
    const blocos = linhas.map((l) => l.trim().match(/^(\d+) x (\d[\d.]*) m\b|^(\d+) x (\d+['"]\S*)/)).filter(Boolean)
    if (!blocos.length) return ''
    const peca = (m) => {
        const [rep, dist] = m[1] ? [m[1], m[2]] : [m[3], m[4]]
        return rep === '1' ? dist : `${rep} × ${dist}`
    }
    const tiros = blocos.reduce((t, m) => t + Number(m[1] ?? m[3]), 0) * (Number(vezes) || 1)
    const corpo = blocos.length > MAX_BLOCOS ? `${blocos.length} blocos, ${tiros} tiros` : blocos.map(peca).join(' + ')
    return vezes && blocos.length <= MAX_BLOCOS ? `(${vezes}x) ${corpo}` : corpo
}

// Linha de baixo da principal: nados e intensidades ("crawl · A1/A2")
export function detalheDaPrincipal(parte) {
    const nados = Object.keys(parte.estilos ?? {}).map((n) => NADO[n] ?? n)
    const intensidades = parte.intensidades?.valores ?? []
    return [juntar(nados.length ? nados : parte.nado ? [NADO[parte.nado] ?? parte.nado] : []), intensidades.join('/')].filter(Boolean).join(' · ')
}

export function resumoDoCard(training) {
    const partes = (training.partes ?? []).map((p) => ({
        chave: p.parte,
        titulo: p.titulo,
        metros: p.metros ?? null,
        curta: serieCurta(p.serieTexto ?? p.texto),
        principal: p.parte === 'principal',
        detalhe: p.parte === 'principal' ? detalheDaPrincipal(p) : '',
    }))
    const metros = partes.reduce((t, p) => t + (p.metros ?? 0), 0)
    const minutosSomados = (training.partes ?? []).reduce((t, p) => t + (p.minutos ?? 0), 0)
    const minutos = minutosSomados ? Math.max(5, Math.round(minutosSomados / 5) * 5) : null
    const material = [...new Set((training.partes ?? []).flatMap((p) => p.material ?? []).map((m) => MATERIAL[m] ?? m))]
    return { partes, metros, minutos, material }
}

export const metrosNoCard = (m) => `${m.toLocaleString('pt-BR')} m`
