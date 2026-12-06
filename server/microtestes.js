// Microtestes e séries balizadoras (DEC-C11, C13, C38, C49, C51). Usuário, 2026-11-30: aplicar.
// - Microteste: um pequeno desafio dentro do treino (a saída de uma série A1/A2 5" mais rápida),
//   validado pela nota. Dois tipos: evolução física ('saida') e resposta ao pé de pato ('pe', para o
//   iniciante e o intermediário). Nunca prova máxima. Sempre em múltiplos de 5" (C14).
// - Ajuste do pé de pato (C13): a saída com pé de pato calibrada por atleta pelos microtestes 'pe'.
// - Série balizadora (C51): de tempos em tempos, a mesma série (4 x 100 m A2) para comparar.

const RE_SAIDA = /a\/c (?:(\d+)'(\d{2})"|(\d+)")/
const lerSaida = (m) => (m[1] !== undefined ? Number(m[1]) * 60 + Number(m[2]) : Number(m[3]))
export const textoDaSaida = (s) => (s >= 60 ? `${Math.floor(s / 60)}'${String(s % 60).padStart(2, '0')}"` : `${s}"`)

// Troca a saída de uma linha (segundos a mais ou a menos), nunca abaixo de 20"
function mudarSaida(linha, delta) {
    const m = linha.match(RE_SAIDA)
    if (!m) return linha
    const nova = Math.max(20, lerSaida(m) + delta)
    return linha.replace(RE_SAIDA, `a/c ${textoDaSaida(nova)}`)
}

// Linhas da principal com A1/A2 e saída (o desafio nunca é em A3, AC ou ritmo de prova)
const linhaElegivel = (linha, comPe) => RE_SAIDA.test(linha) && /\bA[12]\b/.test(linha) && !/\bA3\b|AC\b|\bRP\b/.test(linha) &&
    (comPe === null || /c\/PÉ/.test(linha) === comPe)

// Ajuste do pé de pato (C13): todas as linhas A1/A2 com pé de pato saem `ajuste` segundos mais rápido
export function aplicarAjusteDoPe(partes, ajuste) {
    if (!ajuste) return partes
    return partes.map((p) => (p.parte !== 'principal' || p.especifico || p.balizadora || !p.texto ? p : {
        ...p, texto: p.texto.split('\n').map((l) => (linhaElegivel(l, true) ? mudarSaida(l, -ajuste) : l)).join('\n'),
    }))
}

// Microteste no treino: a 1ª linha elegível da principal fica `segundos` mais rápida, com o aviso
export function aplicarMicroteste(partes, tipo, segundos = 5) {
    let feito = false
    const novas = partes.map((p) => {
        if (feito || p.parte !== 'principal' || p.especifico || p.balizadora || !p.texto) return p
        const linhas = p.texto.split('\n')
        const i = linhas.findIndex((l) => linhaElegivel(l, tipo === 'pe' ? true : null))
        if (i < 0) return p
        feito = true
        linhas[i] = mudarSaida(linhas[i], -segundos)
        const aviso = tipo === 'pe'
            ? `Desafio: com pé de pato, a saída dessa série está ${segundos}" mais rápida. Se não der, volte para a saída de sempre.`
            : `Desafio: a saída dessa série está ${segundos}" mais rápida. Se não der, volte para a saída de sempre.`
        return { ...p, texto: [...linhas, aviso].join('\n'), microteste: { tipo, segundos } }
    })
    return feito ? { partes: novas, microteste: { tipo, segundos } } : { partes, microteste: null }
}

// Resultado de um microteste pela nota (C11): menor que o esperado = possível evolução; perto =
// adequado; bem maior = dificuldade
export function resultadoDoMicroteste(nota, esperado) {
    if (!Number.isInteger(nota) || !esperado) return null
    if (nota <= esperado - 1) return 'facil'
    if (nota >= esperado + 2) return 'dificil'
    return 'adequado'
}

// Ajuste do pé de pato pelos microtestes 'pe' (do mais antigo ao mais novo): 2 fáceis seguidos
// tiram mais 5" (até `maximo`); 2 difíceis seguidos devolvem 5"
export function ajusteDoPePelosMicrotestes(resultados, maximo = 15) {
    let ajuste = 0
    let faceis = 0
    let dificeis = 0
    for (const r of resultados) {
        faceis = r === 'facil' ? faceis + 1 : 0
        dificeis = r === 'dificil' ? dificeis + 1 : 0
        if (faceis >= 2) { ajuste = Math.min(maximo, ajuste + 5); faceis = 0 }
        if (dificeis >= 2) { ajuste = Math.max(0, ajuste - 5); dificeis = 0 }
    }
    return ajuste
}

// Série balizadora (C51): 4 x 100 m A2 de crawl, repetida `vezes` vezes pelo subnível (usuário, 2026-12-06),
// com `intervalo` segundos entre as séries. O atleta NÃO sabe que é a balizadora: o título é o de sempre e não
// tem explicação; ao concluir ele anota o tempo médio dos 100 m (pergunta opcional, sem o nome).
// A série balizadora tem a preferência do volume (usuário, 2026-12-06): ela fica inteira e, passando do tempo da
// aula, as outras partes saem, nesta ordem, até caber. O aquecimento e a soltura ficam sempre.
export const SAEM_PARA_A_BALIZADORA = ['principal', 'solto', 'velocidade', 'complemento', 'tecnica', 'perna']
export function abrirEspacoParaBalizadora(partes, minutosDaAula, minutosDoTreino) {
    let resto = partes
    for (const parte of SAEM_PARA_A_BALIZADORA) {
        if (minutosDoTreino(resto) <= minutosDaAula) break
        // (de trás para frente, uma de cada vez)
        for (let k = resto.length - 1; k >= 0 && minutosDoTreino(resto) > minutosDaAula; k--) {
            if (resto[k].parte === parte && !resto[k].balizadora) resto = resto.filter((_, j) => j !== k)
        }
    }
    // (a hidratação sem nada depois dela também sai)
    return resto.filter((p, k) => p.parte !== 'hidratacao' || resto.slice(k + 1).some((q) => q.metros > 0 && q.parte !== 'soltura'))
}

export function serieBalizadora({ saida, metrosNormais, minutosNormais, vezes = 1, intervalo = 120 }) {
    const metros = 400 * vezes
    const cabeca = vezes > 1 ? `(${vezes}x) c/${textoDaSaida(intervalo)} de intervalo\n` : ''
    const sobra = metrosNormais - metros >= 200 ? Math.floor((metrosNormais - metros) / 50) * 50 : 0
    return {
        parte: 'principal', titulo: 'Série principal', nado: 'crawl', material: [],
        texto: `${cabeca}4 x 100 m · A2 · CR · a/c ${textoDaSaida(saida)}${sobra ? `\nDepois, ${sobra} m solto (A1).` : ''}`,
        metros: Math.max(metros + sobra, metrosNormais),
        minutos: Math.max(Math.round((vezes * 4 * saida + (vezes - 1) * intervalo) / 60), minutosNormais),
        intensidades: { tipo: 'intensidades', valores: ['A2'] },
        balizadora: true,
        // No formato do caderno, como as outras séries (antes saía em tabela — simulação da Etapa 3.5), com o relógio
        // de saída pronto; a sobra solta vai na observação
        caderno: {
            frase: `${vezes > 1 ? `${vezes} séries de 4 repetições` : '4 repetições'} de 100 m crawl em A2${vezes > 1 ? `, com ${textoDaSaida(intervalo)} de intervalo entre as séries` : ''}.`,
            colunas: null, saida: `a/c ${textoDaSaida(saida)}`, marca: null,
            esquerda: { quantidade: `${vezes > 1 ? `${vezes} x ` : ''}4 x 100`, nado: 'CR', modo: 'A2', material: null, intervalo: vezes > 1 ? `c/${textoDaSaida(intervalo)}` : null },
            linhas: [],
            relogio: { intervalo: vezes > 1 ? intervalo : 0, series: Array.from({ length: vezes }, () => [{ repeticoes: 4, distancia: 100, nadar: null, modo: 'saida', segundos: saida, alvo: null }]) },
        },
        ...(sobra && { observacao: `Depois, ${sobra} m solto (A1).` }),
    }
}
