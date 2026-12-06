// Biblioteca nova de séries (usuário, 2026-12-01): o treinador cadastra cada série completa no painel do
// administrador e o app usa só essas séries (Etapa 2), sem inventar: só calcula os tempos, só diminui o
// volume (nunca aumenta) e só tira material por segurança. Enquanto o treinador não disser que terminou,
// a biblioteca atual continua valendo (Etapa 3 liga a troca). Ver `_reversa_sdd/forward/biblioteca-nova.md`.

export const OPCOES = {
  // Para quem (usuário, 2026-12-01): séries de treinamento/condicionamento e de saúde/emagrecimento são outras
  objetivos: [['treino', 'Treinamento e condicionamento'], ['saude', 'Saúde e emagrecimento']],
  // Modelo da preparação (usuário, 2026-12-06): Geral, Específico ou os dois; nenhum marcado = Geral
  modelos: [['geral', 'Geral'], ['especifico', 'Específico']],
  // Fases onde a série é usada com prioridade (usuário, 2026-12-01); nenhuma marcada = qualquer fase
  fases: [['acumulacao', 'Acumulação'], ['transicao', 'Transição'], ['realizacao', 'Realização']],
  // Para provas de (usuário, 2026-12-01): quem compete recebe só as da distância da prova-alvo; nenhuma = qualquer.
  // No condicionamento (sem competição), todas valem
  // Níveis (usuário, 2026-12-01): só para esses subníveis; nenhum = todos
  niveis: [
    ['iniciante1', 'Iniciante 1'], ['iniciante2', 'Iniciante 2'], ['intermediario1', 'Intermediário 1'], ['intermediario2', 'Intermediário 2'],
    ['intermediario3', 'Intermediário 3'], ['avancado1', 'Avançado 1'], ['avancado2', 'Avançado 2'], ['elite', 'Elite'],
  ],
  // (usuário, 2026-12-06: + fundo, águas abertas e maratona; quem compete nelas recebe também as de "400 m ou mais")
  provas: [['50', '50 m'], ['100', '100 m'], ['200', '200 m'], ['400+', '400 m ou mais'], ['fundo', 'Fundo (800/1.500 m)'], ['aguas', 'Águas abertas'], ['maratona', 'Maratona aquática']],
  partes: [
    ['aquecimento', 'Aquecimento'], ['velocidade', 'Velocidade'], ['solto', 'Solto'],
    ['principal', 'Série principal'], ['perna', 'Perna'], ['soltura', 'Soltura'],
    // Complemento (usuário, 2026-12-05): séries curtas de estímulo entre a técnica e a principal (ondulação
    // submersa 4 x 15, pernada máxima c/ pé de pato e paraquedas); entra de vez em quando (Etapa 2)
    ['complemento', 'Complemento (entre a técnica e a principal)'],
  ],
  tipos: [
    ['aerobica', 'Aeróbica'], ['resistencia', 'Resistência'], ['velocidade', 'Velocidade'],
    ['muscular', 'Muscular'], ['tecnica', 'Técnica'], ['recuperacao', 'Recuperação'], ['aquecimento', 'Aquecimento'],
  ],
  modos: [
    ['', '(sem modo)'], ['A1', 'A1'], ['A2', 'A2'], ['A3', 'A3'],
    ['5 AC', '5 AC'], ['10 AC', '10 AC'], ['15 AC', '15 AC'], ['20 AC', '20 AC'], ['30 AC', '30 AC'],
    ['NEG', 'NEG'], ['POS', 'POS'], ['sai/che', 'Saída e chegada'], ['virada', 'Virada'], ['RP', 'Ritmo de prova'], ['forte', 'Forte'], ['solto', 'Solto'],
  ],
  nados: [
    ['crawl', 'Crawl'], ['costas', 'Costas'], ['peito', 'Peito'], ['borboleta', 'Borboleta'], ['medley', 'Medley'],
    ['livre', 'Livre'], ['melhor_estilo', 'Melhor estilo'], ['segundo_estilo', '2º estilo'], ['pior_estilo', 'Pior estilo'],
    ['estilo_da_prova', 'Estilo da prova'],
  ],
  // Como (usuário, 2026-12-05): nadando, só perna, só braço ou ondulação submersa
  comos: [['nadando', 'Nadando'], ['perna', 'Perna'], ['braco', 'Braço'], ['ondulacao', 'Ondulação submersa']],
  equipamentos: [
    ['pe_de_pato', 'Pé de pato'], ['palmar', 'Palmar'], ['pull_buoy', 'Pull buoy (boia)'], ['prancha', 'Prancha'],
    // Paraquedas em 3 tamanhos (usuário, 2026-12-05): pequeno, médio e grande
    ['paraquedas_p', 'Paraquedas pequeno (PqP)'], ['paraquedas_m', 'Paraquedas médio (PqM)'], ['paraquedas_g', 'Paraquedas grande (PqG)'],
    ['elastico', 'Elástico'], ['snorkel', 'Snorkel'],
  ],
}
const valores = (lista) => new Set(lista.map(([v]) => v))
const OBJETIVOS = valores(OPCOES.objetivos)
const PARTES = valores(OPCOES.partes)
const TIPOS = valores(OPCOES.tipos)
const MODOS = valores(OPCOES.modos)
const NADOS = valores(OPCOES.nados)
const EQUIPAMENTOS = valores(OPCOES.equipamentos)
const COMOS = valores(OPCOES.comos)

const fasesDe = (l) => OPCOES.fases.map(([v]) => v).filter((v) => Array.isArray(l) && l.includes(v))
const niveisDe = (l) => OPCOES.niveis.map(([v]) => v).filter((v) => Array.isArray(l) && l.includes(v))
const modelosDe = (e) => {
  const pedidos = Array.isArray(e.modelos) ? e.modelos : e.especifico ? ['especifico'] : ['geral']
  const l = OPCOES.modelos.map(([v]) => v).filter((v) => pedidos.includes(v))
  return l.length ? l : ['geral']
}
const provasDe = (l) => OPCOES.provas.map(([v]) => v).filter((v) => Array.isArray(l) && l.includes(v))
const inteiro = (v, min, max) => Number.isInteger(v) && v >= min && v <= max
const segundosOuNulo = (v) => (v === null || v === undefined || v === '' ? null : Number(v))

// Troca de nado dentro da repetição (usuário, 2026-12-01): ex.: ida borboleta e volta crawl (a cada 25 m),
// ou medley trocando a cada 25, 50 ou 100 m. { aCada, nados: [2 a 4 nados, na ordem] }; o 1º vira o 'nado'
const TROCAS = [25, 50, 100]
const trocaDe = (t) => (t && Number(t.aCada) ? { aCada: Number(t.aCada), nados: Array.isArray(t.nados) ? t.nados : [] } : null)
// Modo dividido dentro da repetição (usuário, 2026-12-05): ex.: 75 = 50 nadando + 25 forte. [{ metros, modo }], 2 a 6
// Cada trecho pode ter o próprio nado e o próprio "como" (usuário, 2026-12-05): ex.: 75 = 50 borboleta + 25 costas;
// 50 = 25 Forte crawl + 25 perna de costas. Sem nado/como, vale o da repetição
const trechosDe = (t) => (Array.isArray(t) && t.length ? t.map((x) => ({ metros: Number(x?.metros), modo: x?.modo ?? '', nado: x?.nado || null, como: x?.como || null })) : null)
const trechosProprios = (lista) => Boolean(lista?.some((t) => t.nado || t.como))
const comoDe = (c) => c || 'nadando'
const itemDaAlternancia = (x) => ({
  modo: x?.modo ?? '', nado: x?.nado, troca: trocaDe(x?.troca), como: comoDe(x?.como), trechos: trechosDe(x?.trechos), vezes: Number(x?.vezes ?? 1),
})

// Valida e normaliza o que veio do formulário. Devolve { serie } ou { erros: [...] }
export function validarSerie(entrada) {
  const erros = []
  const e = entrada ?? {}
  // Rótulo (usuário, 2026-12-01): a parte do treino onde a série entra; uma ou mais (ex.: solto e soltura)
  const partes = [...new Set((Array.isArray(e.partes) ? e.partes : e.parte ? [e.parte] : []).filter((p) => PARTES.has(p)))]
  if (partes.length === 0) erros.push('Escolha a parte do treino (rótulo).')
  // Para quem (usuário, 2026-12-01): um ou os dois (a mesma série serve para treino e para saúde)
  const pedidos = Array.isArray(e.objetivos) ? e.objetivos : [e.objetivo ?? 'treino']
  const objetivos = OPCOES.objetivos.map(([v]) => v).filter((v) => pedidos.includes(v))
  if (objetivos.length === 0 || pedidos.some((v) => !OBJETIVOS.has(v))) erros.push('Escolha para quem é a série.')
  if (!TIPOS.has(e.tipo)) erros.push('Escolha o tipo da série.')
  if (Array.isArray(e.modelos) && !e.modelos.some((m) => OPCOES.modelos.some(([v]) => v === m))) erros.push('Escolha o modelo: Geral, Específico ou os dois.')
  const fases = fasesDe(e.fases)
  const niveis = niveisDe(e.niveis)
  // Outros públicos (usuário, 2026-12-05): a MESMA série (idêntica) para outro grupo de atletas, cada um com as
  // próprias fases, níveis e provas; a série serve a quem servir a qualquer público (o 1º são os campos de cima).
  // Ex.: 10 x 50 A2 para Iniciante 1 e 2 em qualquer fase, e para provas de 50/100 só na Acumulação
  const outrosPublicos = (Array.isArray(e.outrosPublicos) ? e.outrosPublicos : []).map((x) => ({ fases: fasesDe(x?.fases), niveis: niveisDe(x?.niveis), provas: provasDe(x?.provas) }))
  if (outrosPublicos.length > 4) erros.push('No máximo 5 públicos.')
  // Metragem livre, de 5 em 5 m (usuário, 2026-12-01): séries para provas de 50 ou 100 m, ou de velocidade
  const livre = metragemLivre(e)
  const provas = provasDe(e.provas)
  const chaveDoPublico = (x) => JSON.stringify([x.fases, x.niveis, x.provas])
  const publicos = [{ fases, niveis, provas }, ...outrosPublicos].map(chaveDoPublico)
  if (new Set(publicos).size !== publicos.length) erros.push('Há públicos repetidos (mesmas fases, níveis e provas).')
  const vezes = Number(e.vezes ?? 1)
  if (!inteiro(vezes, 1, 20)) erros.push('Número de séries: de 1 a 20.')
  // Intervalo entre as séries igual ao a cada (saída) do atleta (usuário, 2026-12-04): ex.: velocidade 3 x 4 x 25
  // a/c 30", com 30" entre as séries
  const intervaloSeriesACada = Boolean(e.intervaloSeriesACada) && vezes > 1
  const intervaloSeries = intervaloSeriesACada ? null : segundosOuNulo(e.intervaloSeries)
  if (intervaloSeries !== null && !inteiro(intervaloSeries, 5, 1800)) erros.push('Intervalo entre as séries: em segundos, de 5 a 1800 (ou vazio).')
  // Intervalo entre os blocos de repetições (usuário, 2026-12-01): um para cada troca de bloco, opcional
  // ('intervaloDepois' de cada bloco; o antigo, igual para todos, vale onde o bloco não tem o dele)
  const intervaloComum = segundosOuNulo(e.intervaloBlocos ?? e.intervaloDegraus)
  const blocos = Array.isArray(e.blocos) ? e.blocos.map((b, i, todos) => ({
    repeticoes: Number(b?.repeticoes), tempo: segundosOuNulo(b?.tempo), distancia: segundosOuNulo(b?.tempo) !== null ? null : Number(b?.distancia), modo: b?.modo === 'saida_acima' ? '' : b?.modo ?? '', nado: b?.nado, descanso: segundosOuNulo(b?.descanso),
    // Tempo em faixa (pendência 37): o descanso mínimo garantido; a faixa sai da saída do atleta (Etapa 2)
    faixa: segundosOuNulo(b?.faixa),
    troca: trocaDe(b?.troca), como: comoDe(b?.como), doMeio: Boolean(b?.doMeio),
    // Saída de cima (usuário, 2026-12-06): marcação do bloco, ao lado da saída do meio — assim combina com o modo
    // (ex.: RP com saída de cima). (Em 2026-12-05 foi um modo: 'saida_acima' vira a marcação.)
    deCima: Boolean(b?.deCima) || b?.modo === 'saida_acima', trechos: trechosDe(b?.trechos),
    // (cada item da sequência: 'vezes' = quantas repetições seguidas iguais, ex.: 1ª–4ª A1, 5ª–8ª A2)
    alterna: Array.isArray(b?.alterna) && b.alterna.length ? b.alterna.map(itemDaAlternancia) : null,
    intervaloDepois: i < todos.length - 1 ? segundosOuNulo(b?.intervaloDepois !== undefined ? b.intervaloDepois : intervaloComum) : null,
  })) : []
  // Trechos: a soma tem que dar a metragem da repetição; cada um com modo
  blocos.forEach((b, i) => { if (b.doMeio && b.deCima) erros.push(`Bloco ${i + 1}: saída do meio ou saída de cima, não as duas.`) })
  const confereTrechos = (lista, b, onde) => {
    if (!lista) return null
    if (b.tempo !== null) return null
    if (lista.length < 2 || lista.length > 6) erros.push(`${onde}: divida a repetição em 2 a 6 trechos.`)
    if (lista.some((t) => !metragemLivreOk(t.metros))) erros.push(`${onde}: metros de cada trecho de 5 em 5 (ou 12,5).`)
    else if (Math.abs(lista.reduce((a, t) => a + t.metros, 0) - b.distancia) > 0.01) erros.push(`${onde}: os trechos precisam somar ${emMetros(b.distancia)} m.`)
    if (lista.some((t) => !MODOS.has(t.modo))) erros.push(`${onde}: escolha o modo de cada trecho.`)
    if (lista.some((t) => (t.nado && !NADOS.has(t.nado)) || (t.como && !COMOS.has(t.como)))) erros.push(`${onde}: nado ou "como" de trecho inválido.`)
    return lista
  }
  // Alternando a cada repetição: confere a sequência (do bloco, ou do bloco numa série)
  const conferirAlterna = (lista, b, n) => {
    // (usuário, 2026-12-05: até cada repetição de um jeito, ou em grupos: 1ª–4ª, 5ª–8ª...)
    if (lista.length < 2 || lista.length > 20) erros.push(`${n}: para alternar, de 2 a 20 itens na sequência.`)
    if (lista.some((x) => !inteiro(x.vezes, 1, 50))) erros.push(`${n}: em cada item da sequência, de 1 a 50 repetições.`)
    lista.forEach((x, k) => {
      if (!COMOS.has(x.como)) erros.push(`${n}, ${k + 1}º da sequência: escolha nadando, perna, braço ou ondulação.`)
      x.trechos = confereTrechos(x.trechos, b, `${n}, ${k + 1}º da sequência`)
      if (x.trechos) x.modo = x.trechos[0].modo
      if (x.troca && x.trechos?.some((t) => t.nado)) erros.push(`${n}, ${k + 1}º da sequência: use a troca de nado ou o nado nos trechos, não os dois.`)
    })
    // cada repetição da sequência pode ir num estilo e voltar no outro (troca de nado, como no bloco)
    lista.forEach((x, k) => {
      if (!x.troca) return
      if (b.tempo !== null) { x.troca = null; return }
      if (!TROCAS.includes(x.troca.aCada) || b.distancia % x.troca.aCada !== 0 || b.distancia <= x.troca.aCada) erros.push(`${n}, ${k + 1}ª da sequência: a troca de nado precisa caber na metragem (maior e múltipla).`)
      if (x.troca.nados.length < 2 || x.troca.nados.length > 4 || x.troca.nados.some((y) => !NADOS.has(y))) erros.push(`${n}, ${k + 1}ª da sequência: na troca de nado, escolha de 2 a 4 nados.`)
      else x.nado = x.troca.nados[0]
    })
    if (lista.some((x) => !MODOS.has(x.modo) || !NADOS.has(x.nado))) erros.push(`${n}: escolha o modo e o nado de cada repetição da sequência.`)
    if (b.repeticoes < lista.reduce((a, x) => a + (x.vezes || 1), 0)) erros.push(`${n}: repetições a menos que a sequência para alternar.`)
    return lista
  }
  if (blocos.length === 0) erros.push('Coloque pelo menos um bloco.')
  if (blocos.length > 12) erros.push('No máximo 12 blocos.')
  blocos.forEach((b, i) => {
    const n = `Bloco ${i + 1}`
    if (!inteiro(b.repeticoes, 1, 50)) erros.push(`${n}: repetições de 1 a 50.`)
    // Estímulo por tempo (usuário, 2026-12-01): ex.: 3 x 5' (no lugar da metragem), de 30" a 60'
    if (b.tempo !== null) {
      if (!inteiro(b.tempo, 30, 3600)) erros.push(`${n}: tempo de 30 segundos a 60 minutos.`)
      b.troca = null // troca de nado só com metragem
    } else if (livre ? !metragemLivreOk(b.distancia) : !inteiro(b.distancia, 25, 3000) || b.distancia % 25 !== 0) {
      erros.push(livre ? `${n}: metragem de 5 em 5 m, ou 12,5 / 37,5… (5 a 3000).` : `${n}: metragem em múltiplos de 25 m (25 a 3000).`)
    }
    if (!MODOS.has(b.modo)) erros.push(`${n}: modo inválido.`)
    if (!COMOS.has(b.como)) erros.push(`${n}: escolha nadando, perna, braço ou ondulação.`)
    b.trechos = confereTrechos(b.trechos, b, n)
    if (b.trechos) b.modo = b.trechos[0].modo
    if (b.troca && b.trechos?.some((t) => t.nado)) erros.push(`${n}: use a troca de nado ou o nado nos trechos, não os dois.`)
    // Alternando a cada repetição (usuário, 2026-12-01): ex.: 6 x 50, 1 de 5 AC e 1 de NEG, alternando até
    // fechar; ou 1 de borboleta e 1 de crawl 5 AC. A sequência (2 a 6) se repete; o 1º vira modo e nado
    if (b.alterna) {
      conferirAlterna(b.alterna, b, n)
      b.modo = b.alterna[0].modo
      b.nado = b.alterna[0].nado
      b.como = b.alterna[0].como
      b.troca = null
      b.trechos = null
    }
    if (b.troca && b.tempo === null) {
      const t = b.troca
      if (!TROCAS.includes(t.aCada)) erros.push(`${n}: troca de nado a cada 25, 50 ou 100 m.`)
      else if (b.tempo === null && b.distancia % t.aCada !== 0 || b.distancia <= t.aCada) erros.push(`${n}: para trocar a cada ${t.aCada} m, a metragem tem que ser maior e múltipla de ${t.aCada}.`)
      if (t.nados.length < 2 || t.nados.length > 4 || t.nados.some((x) => !NADOS.has(x))) erros.push(`${n}: na troca de nado, escolha de 2 a 4 nados.`)
      else b.nado = t.nados[0]
    }
    if (!NADOS.has(b.nado)) erros.push(`${n}: escolha o nado.`)
    if (b.descanso !== null && !inteiro(b.descanso, 5, 600)) erros.push(`${n}: descanso em segundos, de 5 a 600 (ou vazio).`)
    if (b.faixa !== null) {
      if (b.tempo !== null || !(b.distancia >= 150)) erros.push(`${n}: tempo em faixa só em repetições de 150 m ou mais.`)
      else if (!inteiro(b.faixa, 5, 600)) erros.push(`${n}: descanso mínimo da faixa em segundos, de 5 a 600.`)
    }
    if (b.intervaloDepois !== null && !inteiro(b.intervaloDepois, 5, 1800)) erros.push(`${n}: intervalo depois do bloco em segundos, de 5 a 1800 (ou vazio).`)
  })
  const piramide = Boolean(e.piramide)
  if (piramide) {
    if (blocos.length < 2) erros.push('Pirâmide: no mínimo 2 degraus.')
    const metros = new Set(blocos.map((b) => (b.tempo !== null ? `t${b.repeticoes * b.tempo}` : b.repeticoes * b.distancia)))
    if (metros.size > 1) erros.push('Pirâmide: todos os degraus precisam ter a mesma metragem (repetições × metragem) ou o mesmo tempo (repetições × tempo).')
  }
  // Variações de equipamento: cada uma com o material de cada bloco (a 1ª é a principal). Com
  // 'porSerie' (usuário, 2026-12-01), o material de cada bloco em cada série (1ª, 2ª, 3ª...)
  const limpa = (lista) => [...new Set((lista ?? []).filter((x) => EQUIPAMENTOS.has(x)))].sort()
  // 'porRepeticao' (usuário, 2026-12-01): num bloco, o material de cada repetição (ex.: 2 x 800, o 1º c/PÉ e
  // o 2º c/PÉ + PALM), sem precisar de pirâmide
  const porRepeticaoDe = (v) => {
    const saida = {}
    for (const [i, lista] of Object.entries(v?.porRepeticao ?? {})) {
      const b = blocos[Number(i)]
      if (!b || b.repeticoes < 2 || b.repeticoes > 20 || !Array.isArray(lista)) continue
      saida[i] = Array.from({ length: b.repeticoes }, (_, r) => limpa(lista[r]))
    }
    return Object.keys(saida).length ? saida : null
  }
  const variacoes = (Array.isArray(e.variacoes) && e.variacoes.length ? e.variacoes : [{ equipamentos: blocos.map(() => []) }]).map((v) => {
    if (Array.isArray(v?.porSerie) && vezes > 1) return { porSerie: Array.from({ length: vezes }, (_, k) => blocos.map((_, i) => limpa(v.porSerie[k]?.[i]))) }
    const porRepeticao = porRepeticaoDe(v)
    return { equipamentos: blocos.map((_, i) => limpa(v?.equipamentos?.[i] ?? v?.porSerie?.[0]?.[i])), ...(porRepeticao && { porRepeticao }) }
  })
  if (variacoes.length > 8) erros.push('No máximo 8 variações de equipamento.')
  const chaveDa = (v) => JSON.stringify(v.porSerie ?? [v.equipamentos, v.porRepeticao ?? null])
  const chaves = variacoes.map(chaveDa)
  if (new Set(chaves).size !== chaves.length) erros.push('Há variações de equipamento repetidas.')
  // Nado diferente em cada série (usuário, 2026-12-04): o nado de cada bloco em cada série (1ª, 2ª...), como o
  // equipamento; ex.: (2x) 1ª crawl/medley, 2ª 200 crawl · 100 borboleta · 200 crawl · 50 costas
  let nadosPorSerie = null
  if (Array.isArray(e.nadosPorSerie) && vezes > 1) {
    // (usuário, 2026-12-05: numa série, o nado também pode alternar a cada repetição: ['crawl', 'melhor_estilo'])
    // (e também alternar modo e nado a cada repetição só naquela série: { alterna: [...] }, como no bloco)
    nadosPorSerie = Array.from({ length: vezes }, (_, k) => blocos.map((b, i) => {
      const c = e.nadosPorSerie[k]?.[i] ?? b.nado
      if (!c || Array.isArray(c) || typeof c !== 'object') return c
      if (!Array.isArray(c.alterna) || !c.alterna.length) return null
      return { alterna: conferirAlterna(c.alterna.map(itemDaAlternancia), b, `Bloco ${i + 1} na ${k + 1}ª série`) }
    }))
    const nadoOk = (x) => (Array.isArray(x) ? x.length >= 2 && x.length <= 6 && x.every((y) => NADOS.has(y)) : x && typeof x === 'object' ? true : NADOS.has(x))
    if (nadosPorSerie.some((s) => s.some((x) => !nadoOk(x)))) erros.push('Nado de cada série: escolha um nado válido (alternando: de 2 a 6 nados).')
  }
  const observacao = typeof e.observacao === 'string' ? e.observacao.trim().slice(0, 300) : ''
  if (erros.length) return { erros }
  return {
    serie: {
      objetivos, partes, parte: partes[0], fases, provas, niveis, outrosPublicos, tipo: e.tipo, vezes, intervaloSeries, intervaloSeriesACada, nadosPorSerie,
      piramide, fixa: Boolean(e.fixa), parametro: Boolean(e.parametro),
      // Cadeado (usuário, 2026-12-01): repetições e metragem travadas; o gerador só muda o nº de séries
      travada: Boolean(e.travada), observacao, blocos, variacoes,
      // Modelo (usuário, 2026-12-06): Geral, Específico ou os dois (o antigo 'especifico: true' = só Específico)
      modelos: modelosDe(e),
    },
  }
}

// Assinatura para achar série igual (DEC do usuário, 2026-12-01): a estrutura (séries, blocos com
// repetições, metragem, modo e nado), sem o equipamento (usuário, 2026-12-01: 10 x 200 é igual a 10 x 200,
// com qualquer material). Para quem
// fica fora: a série igual é procurada entre as que têm algum 'para quem' em comum (objetivosDa)
// Na metragem livre também vale meia piscina de 25: 12,5 m, 37,5 m… (usuário, 2026-12-04)
const metragemLivreOk = (d) => typeof d === 'number' && d >= 5 && d <= 3000 && (Number.isInteger(d) ? d % 5 === 0 : (d * 2) % 25 === 0)
export const metragemLivre = (e) => [e, ...(Array.isArray(e?.outrosPublicos) ? e.outrosPublicos : [])].some((x) => Array.isArray(x?.provas) && x.provas.some((p) => p === '50' || p === '100')) ||
  e?.tipo === 'velocidade' || (Array.isArray(e?.partes) && e.partes.includes('velocidade'))

export const objetivosDa = (serie) => serie.objetivos ?? [serie.objetivo ?? 'treino']

// Parecença em 3 etapas (usuário, 2026-12-01): 1 = mesma série (nº de séries; repetições, metragem/tempo e
// nado de cada bloco), outro modo; 2 = mesma série e mesmo modo, outro equipamento; 3 = tudo igual (só esta
// impede salvar)
// (como e trechos só entram quando existem: as séries de antes continuam com a mesma chave)
const extras = (x, comModo) => [...(x.como && x.como !== 'nadando' ? [x.como] : []), ...(x.trechos ? [x.trechos.map((t) => [t.metros, comModo ? t.modo : null, ...(t.nado || t.como ? [t.nado, t.como] : [])])] : [])]
const chaveDaSerie = (serie, comModo) => JSON.stringify({
  vezes: serie.vezes,
  ...(serie.nadosPorSerie && { nadosPorSerie: serie.nadosPorSerie }),
  blocos: serie.blocos.map((b) => [b.repeticoes, b.tempo ? `${b.tempo}s` : b.distancia, comModo ? b.modo : null, b.nado,
    b.troca ?? null, b.alterna ? b.alterna.map((x) => [comModo ? x.modo : null, x.nado, x.troca ?? null, ...extras(x, comModo), x.vezes ?? 1]) : null, ...extras(b, comModo), b.doMeio ? 'meio' : null, ...(b.deCima ? ['cima'] : [])]),
})
const chaveDoEquipamento = (serie) => JSON.stringify(serie.variacoes.map((v) => JSON.stringify(v.porSerie ?? [v.equipamentos, v.porRepeticao ?? null])).sort())
export function parecenca(a, b) {
  if (chaveDaSerie(a, false) !== chaveDaSerie(b, false)) return 0
  if (chaveDaSerie(a, true) !== chaveDaSerie(b, true)) return 1
  return chaveDoEquipamento(a) === chaveDoEquipamento(b) ? 3 : 2
}

// Assinatura guardada no banco (a série sem modo e sem equipamento): acha as candidatas rápido
export function assinatura(serie) {
  return chaveDaSerie(serie, false)
}

const NOME = (lista) => Object.fromEntries(lista)
const MODO = NOME(OPCOES.modos)
const NADO = NOME(OPCOES.nados)
const EQUIP = { pe_de_pato: 'PÉ', palmar: 'PALM', pull_buoy: 'BOIA', prancha: 'PRANCHA', paraquedas: 'PARAQ', paraquedas_p: 'PqP', paraquedas_m: 'PqM', paraquedas_g: 'PqG', elastico: 'ELÁST', snorkel: 'SNORKEL' }
const tempo = (s) => (s >= 60 ? `${Math.floor(s / 60)}'${s % 60 ? `${String(s % 60).padStart(2, '0')}"` : ''}` : `${s}"`)

const emMetros = (d) => String(d).replace('.', ',')
const medida = (b) => (b.tempo ? tempo(b.tempo) : emMetros(b.distancia))

// Texto da série (como o treinador vê na lista), com a 1ª variação de equipamento
const comMaterial = (lista) => (lista?.length ? `c/${lista.map((x) => EQUIP[x]).join(' + ')}` : 'nadando')

// Ida borboleta, volta crawl (a cada 25 m com 2 nados); senão: borboleta/costas/peito/crawl a cada 50 m
const textoDaTroca = (t) => {
  const n = t.nados.map((x) => NADO[x]?.toLowerCase())
  return t.aCada === 25 && n.length === 2 ? `ida ${n[0]}, volta ${n[1]}` : `${n.join('/')} trocando a cada ${t.aCada} m`
}

// Trechos: "50 nadando + 25 Forte"; como: perna, braço, ondulação submersa
// com nado/como próprios em algum trecho, cada trecho leva o seu (ou o da repetição): "50 borboleta + 25 perna de costas"
const COMO = { perna: 'perna', braco: 'braço', ondulacao: 'ondulação submersa' }
const textoDosTrechos = (lista, dono) => lista.map((t) => {
  if (!trechosProprios(lista)) return `${emMetros(t.metros)} ${t.modo ? MODO[t.modo] : 'nadando'}`
  const como = t.como || dono?.como || 'nadando'
  const nado = NADO[t.nado || dono?.nado]?.toLowerCase()
  const jeito = como === 'ondulacao' ? COMO.ondulacao : COMO[como] ? `${COMO[como]} de ${nado}` : nado
  return [emMetros(t.metros), t.modo ? MODO[t.modo] : null, jeito].filter(Boolean).join(' ')
}).join(' + ')

// Alternando: "alternando 5 AC / NEG · crawl" (mesmo nado) ou "alternando borboleta / 5 AC crawl";
// em grupos: "1ª–4ª A1 / 5ª–8ª A2 · crawl"
const textoDaAlternancia = (lista, repeticoes) => {
  const mesmoNado = lista.every((x) => !x.troca && !trechosProprios(x.trechos) && x.nado === lista[0].nado && (x.como ?? 'nadando') === (lista[0].como ?? 'nadando'))
  const um = (x) => (trechosProprios(x.trechos) ? textoDosTrechos(x.trechos, x) : [x.trechos ? textoDosTrechos(x.trechos) : x.modo ? MODO[x.modo] : null, mesmoNado ? null : COMO[x.como],
    mesmoNado || x.como === 'ondulacao' ? null : x.troca ? textoDaTroca(x.troca) : NADO[x.nado]?.toLowerCase()].filter(Boolean).join(' ') || 'nadando')
  const fim = mesmoNado ? ` · ${[COMO[lista[0].como], lista[0].como === 'ondulacao' ? null : NADO[lista[0].nado]?.toLowerCase()].filter(Boolean).join(' ')}` : ''
  // (cada repetição de um jeito, sem repetir a sequência: 1ª ... / 2ª ...)
  const total = lista.reduce((a, x) => a + (x.vezes ?? 1), 0)
  if (lista.every((x) => (x.vezes ?? 1) === 1) && (total !== repeticoes || total < 3)) return `alternando ${lista.map(um).join(' / ')}${fim}`
  let r = 0
  return `${lista.map((x) => {
    const de = r + 1
    r += x.vezes
    return `${x.vezes > 1 ? `${de}ª–${r}ª` : `${de}ª`} ${um(x)}`
  }).join(' / ')}${fim}`
}
const nadoDaSerie = (x, b) => (x?.alterna ? textoDaAlternancia(x.alterna, b.repeticoes) : Array.isArray(x) ? `alternando ${x.map((y) => NADO[y]?.toLowerCase()).join(' / ')}` : NADO[x]?.toLowerCase())

export function textoDaSerie(serie, variacao = 0) {
  const v = serie.variacoes[variacao] ?? {}
  const eq = v.porSerie ? [] : v.equipamentos ?? []
  // Material diferente em cada série: uma linha por série (1ª série: 200 c/PÉ · 100 c/PALM · 50 nadando)
  // (com nado diferente em cada série, o nado de cada bloco entra na linha da série)
  const nps = serie.nadosPorSerie
  const porSerie = v.porSerie || nps
    ? Array.from({ length: serie.vezes }, (_, k) => `${k + 1}ª série: ${serie.blocos.map((b, i) => [medida(b), nps ? nadoDaSerie(nps[k][i], b) : null,
      v.porSerie ? comMaterial(v.porSerie[k][i]) : null].filter(Boolean).join(' ')).join(' · ')}`)
    : []
  const porRep = v.porRepeticao ?? {}
  const antigo = serie.intervaloBlocos ?? serie.intervaloDegraus ?? null
  const linhas = serie.blocos.flatMap((b, i) => {
    const linha = [
      `${b.repeticoes} x ${b.tempo ? tempo(b.tempo) : `${emMetros(b.distancia)} m`}${b.doMeio ? ' do meio' : ''}${b.deCima ? ' saída de cima' : ''}`,
      // (com modo e nado alternando numa série, o modo fica na linha de cada série)
      ...(b.alterna ? [textoDaAlternancia(b.alterna, b.repeticoes)] : trechosProprios(b.trechos) ? [textoDosTrechos(b.trechos, b)] : [b.trechos ? textoDosTrechos(b.trechos) : b.modo && !nps?.some((x) => x[i]?.alterna) ? MODO[b.modo] : null, COMO[b.como],
        b.como === 'ondulacao' ? null : b.troca ? textoDaTroca(b.troca) : nps ? null : NADO[b.nado]?.toLowerCase()]),
      porRep[i] ? porRep[i].map((m, r) => `${r + 1}º ${comMaterial(m)}`).join(', ') : eq[i]?.length ? `c/${eq[i].map((x) => EQUIP[x]).join(' + ')}` : null,
      b.descanso ? `D${tempo(b.descanso)}` : null,
      b.faixa ? `tempo em faixa (descanso mín. ${tempo(b.faixa)})` : null,
    ].filter(Boolean).join(' · ')
    const depois = i < serie.blocos.length - 1 ? (b.intervaloDepois !== undefined ? b.intervaloDepois : antigo) : null
    return depois ? [linha, `  c/${tempo(depois)} de intervalo`] : [linha]
  })
  const cabeca = [serie.vezes > 1 ? `(${serie.vezes}x)` : null, serie.intervaloSeries ? `c/${tempo(serie.intervaloSeries)} de intervalo` : serie.intervaloSeriesACada ? 'c/ intervalo do a/c' : null].filter(Boolean).join(' ')
  return [cabeca, ...linhas, ...porSerie, avisoDoParaquedas(serie, variacao)].filter(Boolean).join('\n')
}

// Aviso do paraquedas (usuário, 2026-12-05), no treino, como o do solto: se não sair do lugar, pode usar
// um tamanho abaixo (G → M, M → P) até ganhar força
const MENOR = { paraquedas_g: ['PqG', 'PqM'], paraquedas_m: ['PqM', 'PqP'] }
export function avisoDoParaquedas(serie, variacao = 0) {
  const v = serie.variacoes?.[variacao] ?? {}
  const usados = new Set([v.equipamentos, ...(v.porSerie ?? []), ...Object.values(v.porRepeticao ?? {})].flat(3).filter(Boolean))
  const qual = ['paraquedas_g', 'paraquedas_m'].find((x) => usados.has(x))
  if (!qual) return ''
  const [de, para] = MENOR[qual]
  return `Se não conseguir sair do lugar com o ${de}, use o ${para} até ganhar força.`
}

// Blocos por tempo não entram nos metros; entram nos minutos
export const metrosDaSerie = (serie) => serie.vezes * serie.blocos.reduce((t, b) => t + (b.tempo ? 0 : b.repeticoes * b.distancia), 0)
export const minutosDaSerie = (serie) => Math.round(serie.vezes * serie.blocos.reduce((t, b) => t + (b.tempo ? b.repeticoes * b.tempo : 0), 0) / 6) / 10
