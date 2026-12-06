// Gerador novo, Etapa 2 (parte 4): a série principal no formato do caderno do treinador (pendência 36), o
// formato oficial no card e na tela cheia. O servidor monta o modelo; o card só desenha (SerieCaderno).
// - À esquerda da barra: as vezes (e o bloco, quando todas as séries são iguais e de um bloco só), o nado e o
//   intervalo entre as séries. Dentro da barra: uma linha por bloco ou por série.
// - Em cada linha: modo com o tempo do atleta entre parênteses, "·", o material e o a/c à direita.
// - O que é igual em todas as linhas vai uma vez só (material e saída: na linha de cima).
// - Material mudando por série com os blocos iguais: colunas 1ª, 2ª... (até 4), a/c embaixo do bloco.
// - Na 1ª preparação, uma frase por extenso embaixo (o card mostra só quando `extenso`).
import { bestTimeFor } from '../generator.js'
import { repSeconds } from '../series/regras.js'
import { atletaDoBloco, fatorDoBloco, intervaloDoACada, saidaDoBloco } from './tempo.js'

const tempo = (s) => {
  const r = Math.round(s)
  return r >= 60 ? `${Math.floor(r / 60)}'${r % 60 ? `${String(r % 60).padStart(2, '0')}"` : ''}` : `${r}"`
}
const metros = (d) => String(d).replace('.', ',')
const NADO = { crawl: 'CR', costas: 'CO', peito: 'PE', borboleta: 'BO', medley: 'MD', livre: 'Livre' }
const NADO_EXTENSO = { crawl: 'crawl', costas: 'costas', peito: 'peito', borboleta: 'borboleta', medley: 'medley', livre: 'livre' }
const COMO = { perna: 'PR', braco: 'BR', ondulacao: 'ondulação submersa' }
const EQUIP = { pe_de_pato: 'PÉ', palmar: 'PALM', pull_buoy: 'BOIA', prancha: 'Prancha', paraquedas_p: 'PqP', paraquedas_m: 'PqM', paraquedas_g: 'PqG', elastico: 'Elástico', snorkel: 'SNK' }
const MODO = { '': 'A1', 'sai/che': 'sai/che', virada: 'Virada', forte: 'Forte', solto: 'Solto' }
const COM_TEMPO = /^(A[123]|\d+ AC|RP)$/

// Os nados "do atleta" viram o nado dele
function nadoReal(athlete, n) {
  const provaEstilo = athlete.prova?.estilo === 'livre' ? 'crawl' : athlete.prova?.estilo
  return ({ melhor_estilo: athlete.bestStroke, segundo_estilo: athlete.secondStroke, pior_estilo: athlete.worstStroke, estilo_da_prova: provaEstilo })[n] ?? n
}
const sigla = (athlete, n) => NADO[nadoReal(athlete, n)] ?? 'CR'
const ORDEM = Object.keys(EQUIP)
// (sem material: NAD; na pernada, PR — usuário, 2026-12-06: "não vai ser nadando, vai ser perna")
const material = (lista, como = null) => (lista?.length
  ? `c/${[...lista].sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b)).map((x) => EQUIP[x] ?? x).join(' + ')}`
  : como === 'perna' ? 'PR' : 'NAD')

// Tempo de nado de uma repetição (o que o atleta tem que fazer), sem o descanso
export function tempoDeNado(rules, athlete, bloco, modo, fator = 1) {
  if (!athlete.tabela) return null
  const m = modo || 'A1'
  if (/^A[123]$/.test(m)) return (repSeconds(rules, atletaDoBloco(athlete, bloco).tabela, bloco.distancia, m) ?? NaN) * fator || null
  const ac = /^(\d+) AC$/.exec(m)
  if (ac) {
    const melhor = bestTimeFor(rules, athlete, bloco.distancia)
    return melhor === null ? null : (melhor + Number(ac[1])) * fator
  }
  if (m === 'RP' && athlete.prova?.goalHundredths && athlete.prova.distancia) {
    return ((athlete.prova.goalHundredths / 100 / athlete.prova.distancia) * bloco.distancia) * fator
  }
  if (m === 'RP') return tempoDeNado(rules, athlete, bloco, 'A3', fator)
  return null
}

// "A2 (1'25")", "10 AC (38")", "NEG", "A2 (2'20" a 2'30")" (tempo em faixa)
function modoComTempo(rules, athlete, bloco, modo, fator, faixa = null) {
  // (aquecimento: só as repetições, a metragem, o nado e a troca — sem o modo e sem o NAD; usuário, 2026-12-06)
  if (athlete.soNado) return null
  const nome = MODO[modo ?? ''] ?? modo
  if (athlete.semTempos) return nome
  if (faixa) return `${nome} (${tempo(faixa.de)} a ${tempo(faixa.ate)})`
  if (!COM_TEMPO.test(modo || 'A1') || bloco.tempo) return nome
  const t = tempoDeNado(rules, athlete, bloco, modo, fator)
  return t ? `${nome} (${tempo(t)})` : nome
}

// O nado de um bloco numa série: "CR", "PR CO", "BO/CR T/25", "alternando CR / CO"
function textoDoNado(athlete, b, nado) {
  if (b.como === 'ondulacao') return COMO.ondulacao
  const como = COMO[b.como] ? `${COMO[b.como]} ` : ''
  if (b.troca) return `${como}${b.troca.nados.map((n) => sigla(athlete, n)).join('/')} T/${b.troca.aCada}`
  if (Array.isArray(nado)) return `${como}alternando ${nado.map((n) => sigla(athlete, n)).join(' / ')}`
  return `${como}${sigla(athlete, nado)}`
}

const textoDosTrechos = (athlete, trechos, b) => trechos.map((t) => {
  const nado = t.nado || t.como ? ` ${textoDoNado(athlete, { ...b, como: t.como || b.como, troca: null }, t.nado || b.nado)}` : ''
  // (trecho de perna sem modo: só "PR CO", sem o "NAD" — nadando e perna se contradizem; simulação da Etapa 3.5)
  const perna = (t.como || b.como) === 'perna'
  if (athlete.soNado) return `${metros(t.metros)}${nado}`
  return `${metros(t.metros)}${t.modo ? ` ${MODO[t.modo] ?? t.modo}` : perna || athlete.semNad ? '' : ' NAD'}${nado}`
}).join(' + ')

const quantidade = (b) => `${b.repeticoes} x ${b.tempo ? tempo(b.tempo) : metros(b.distancia)}${b.doMeio ? ' do meio' : ''}${b.deCima ? ' saída de cima' : ''}`

function saidaTexto(s) {
  if (s.saida) return `a/c ${tempo(s.saida)}`
  if (s.descanso) return `D${tempo(s.descanso)} de descanso`
  return null
}

// Uma célula: o bloco i na série k
function celula(rules, athlete, serie, v, k, i) {
  let b0 = serie.blocos[i]
  const nps = serie.nadosPorSerie?.[k]?.[i]
  // (a alternância só até o número de repetições; uma repetição só → sem a chave)
  let alterna = nps?.alterna ?? b0.alterna
  if (alterna) {
    const cortada = []
    let feitas = 0
    for (const x of alterna) {
      if (feitas >= b0.repeticoes) break
      const n = Math.min(x.vezes ?? 1, b0.repeticoes - feitas)
      cortada.push({ ...x, vezes: n })
      feitas += n
    }
    alterna = cortada.length > 1 ? cortada : null
    if (!alterna && cortada[0]) b0 = { ...b0, nado: cortada[0].nado, modo: cortada[0].modo, como: cortada[0].como ?? b0.como, troca: cortada[0].troca ?? null, trechos: cortada[0].trechos ?? null }
  }
  const nado = nps && !nps.alterna ? nps : b0.nado
  const b = { ...b0, nado: Array.isArray(nado) ? nado[0] : nado, alterna }
  const athleteDoBloco = athlete
  const real = { ...b, nado: nadoReal(athlete, b.nado), alterna: alterna?.map((x) => ({ ...x, nado: nadoReal(athlete, x.nado) })) ?? null }
  const s = saidaDoBloco(rules, athleteDoBloco, real)
  const fator = fatorDoBloco(rules, athlete, real)
  const mat = v.porSerie ? v.porSerie[k]?.[i] : v.equipamentos?.[i]
  let modo
  let sub = []
  if (alterna) {
    const mesmoNado = alterna.every((x) => x.nado === alterna[0].nado && (x.como ?? b.como) === (alterna[0].como ?? b.como))
    const mesmoComo = alterna.every((x) => (x.como ?? b.como) === (alterna[0].como ?? b.como))
    let r = 0
    sub = alterna.map((x) => {
      const de = r + 1
      r += x.vezes ?? 1
      const xb = { ...real, nado: nadoReal(athlete, x.nado), como: x.como ?? b.como, troca: x.troca ?? null }
      return {
        n: r - de + 1,
        modo: x.trechos ? textoDosTrechos(athlete, x.trechos, xb) : modoComTempo(rules, athlete, xb, x.modo, fatorDoBloco(rules, athlete, xb)),
        // (o "PR" igual em todas já vai no material: na chave, só o nado — "1x CR", "1x CO")
        nado: mesmoNado ? null : textoDoNado(athlete, mesmoComo && xb.como !== 'ondulacao' ? { ...xb, como: null } : xb, x.nado),
      }
    })
    // o modo (com o tempo) igual em todas as linhas sai da chave e fica no bloco: "6 x 25 PR A2 (29")" (usuário, 2026-12-06)
    modo = null
    if (sub.length > 1 && sub.every((x) => x.modo === sub[0].modo) && !sub.every((x) => !x.nado)) {
      modo = sub[0].modo
      sub = sub.map((x) => ({ ...x, modo: null }))
    }
  } else if (b.trechos) modo = textoDosTrechos(athlete, b.trechos, b)
  else modo = modoComTempo(rules, athlete, real, b.modo, fator, s.faixa)
  const porRep = !v.porSerie && v.porRepeticao?.[i]
  const materialDaCelula = (lista, como) => {
    const texto = material(lista, como)
    return athlete.semNad && texto === 'NAD' ? null : texto
  }
  if (porRep) sub = porRep.map((m) => ({ n: 1, material: materialDaCelula(m, b.como) }))
  const nadoTexto = alterna && alterna.every((x) => x.nado === alterna[0].nado) ? textoDoNado(athlete, { ...b, como: alterna[0].como ?? b.como }, alterna[0].nado)
    : alterna ? null : textoDoNado(athlete, b, nado)
  return {
    repeticoes: b.repeticoes, bloco: quantidade(b), nado: nadoTexto, modo,
    // (o "PR" já no nado — "PR CR" — não repete no material)
    material: porRep || (!mat?.length && b.como === 'perna' && /\bPR\b/.test(nadoTexto ?? '')) ? null : materialDaCelula(mat, b.como), saida: athlete.semTempos ? null : saidaTexto(s), sub,
    // (entre os blocos: "1' de intervalo", sem o "c/", que no glossário é o intervalo entre as séries)
    depois: i < serie.blocos.length - 1 && b.intervaloDepois ? `${tempo(b.intervaloDepois)} de intervalo` : null,
    // (o relógio de saída: cada repetição com a saída ou o descanso — o texto novo não traz o a/c)
    relogio: { repeticoes: b.repeticoes, distancia: b.tempo ? null : b.distancia, nadar: b.tempo ?? null,
      modo: b.tempo ? 'tempo' : s.saida ? 'saida' : 'descanso', segundos: s.saida ?? s.descanso ?? 0,
      // o tempo do tiro (até ele o relógio fica laranja; dali até a saída, vermelho = descanso — usuário,
      // 2026-12-06); Forte: até o tempo do A3
      alvo: athlete.semTempos || b.tempo || alterna || b.trechos ? null
        : Math.round(s.faixa ? s.faixa.ate : tempoDeNado(rules, athlete, real, b.modo === 'forte' ? 'A3' : b.modo, fator) ?? 0) || null },
  }
}

const todosIguais = (lista) => lista.every((x) => JSON.stringify(x) === JSON.stringify(lista[0]))

// Frase por extenso (1ª preparação)
function frase(athlete, serie) {
  // (alternando nados, ex.: perna crawl / costas: "perna de crawl e costas, alternando")
  const nadosDoBloco = (b) => [...new Set((b.alterna?.length ? b.alterna.map((x) => x.nado ?? b.nado) : [b.nado]).map((n) => NADO_EXTENSO[nadoReal(athlete, n)] ?? 'crawl'))]
  const lista2 = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l.at(-1)}, alternando` : l[0])
  const nadoExt = (b) => (b.como === 'ondulacao' ? 'ondulação submersa' : `${b.como === 'perna' ? 'perna de ' : b.como === 'braco' ? 'braço de ' : ''}${lista2(nadosDoBloco(b))}`)
  const rep = (b) => `${b.repeticoes} ${b.repeticoes > 1 ? 'repetições' : 'repetição'} de ${b.tempo ? tempo(b.tempo) : `${metros(b.distancia)} m`}`
  const nados = serie.blocos.map(nadoExt)
  const umNado = !serie.nadosPorSerie && nados.every((n) => n === nados[0])
  const blocos = serie.blocos.map((b, i) => `${rep(b)}${serie.nadosPorSerie || umNado ? '' : ` ${nados[i]}`}`)
  const lista = blocos.length > 1 ? `${blocos.slice(0, -1).join(', ')} e ${blocos.at(-1)}` : blocos[0]
  const comNado = umNado ? `${lista} ${nados[0]}` : lista
  const vezes = serie.vezes > 1 ? `${serie.vezes} séries de ${comNado}` : comNado[0].toUpperCase() + comNado.slice(1)
  const intervalo = serie.vezes > 1 && serie.intervaloSeries ? `, com ${tempo(serie.intervaloSeries)} de descanso entre as séries` : ''
  return `${vezes}${intervalo}.`
}

// Pedaços de uma linha, na ordem: bloco e nado · modo (letra menor) · material
const partes = (...lista) => lista.filter((p) => p && p.texto).map((p) => ({ texto: p.texto, ...(p.menor && { menor: true }) }))
const normal = (texto) => ({ texto })
const menor = (texto) => ({ texto, menor: true })

// A CHAVE — cada linha é uma série inteira, ou, na frente do bloco, as repetições em ordem com "1x", "2x" (a seta
// para baixo só quando cada repetição é diferente de todas: usuário, 2026-12-06). Pirâmide e volume crescente ou
// decrescente também em chave. O a/c sempre no fim da linha; igual em todas as linhas: uma vez só, no fim.
export function cadernoDaSerie(rules, athleteDaSerie, serie, variacao = 0, { semTempos = false, soNado = false } = {}) {
  // (aquecimento, solto e soltura: sem o tempo do nado, sem o a/c e sem o NAD — "100 Livre Solto" já é nadando;
  // aquecimento: também sem o modo — usuário, 2026-12-06)
  const athlete = { ...athleteDaSerie, serieDeVelocidade: serie.tipo === 'velocidade', ...(semTempos && { semTempos: true, semNad: true }), ...(soNado && { soNado: true }) }
  const v = serie.variacoes?.[variacao] ?? { equipamentos: serie.blocos.map(() => []) }
  const vezes = serie.vezes
  const cel = Array.from({ length: vezes }, (_, k) => serie.blocos.map((_, i) => celula(rules, athlete, serie, v, k, i)))
  // (intervalo do a/c: o tempo do a/c do crawl, escrito — usuário, 2026-12-06)
  const doACada = serie.intervaloSeriesACada ? intervaloDoACada(rules, athlete, serie) : null
  const intervalo = vezes > 1
    ? (serie.intervaloSeries ? `c/${tempo(serie.intervaloSeries)}` : serie.intervaloSeriesACada ? (doACada ? `c/${tempo(doACada)}` : 'c/ intervalo do a/c') : null)
    : null
  const todas = cel.flat()
  const igual = (campo) => (todosIguais(todas.map((c) => c[campo])) ? todas[0][campo] : null)
  const nadoUnico = igual('nado')
  const matUnico = igual('material')
  const saidaUnica = todosIguais(todas.map((c) => c.saida)) ? todas[0].saida : null
  const segundosDoIntervalo = vezes > 1 ? (serie.intervaloSeriesACada ? doACada ?? 0 : serie.intervaloSeries ?? 120) : 0
  const relogio = athlete.semTempos ? null : { intervalo: segundosDoIntervalo, series: cel.map((x) => x.map((c) => c.relogio)) }
  const base = { frase: frase(athlete, serie), colunas: null, saida: saidaUnica, relogio }
  const saidaDa = (c) => (saidaUnica ? null : c.saida)
  // Repetições iguais SEGUIDAS juntam numa linha: "2x c/PÉ + PALM", "2x c/PALM"; alternadas não (usuário, 2026-12-05)
  const seta = (c) => {
    if (!c.sub.length) return null
    const linhas = c.sub.map((x) => ({ n: x.n, partes: partes(normal(x.nado), menor(x.modo), normal(x.material)) }))
    const grupos = []
    for (const l of linhas) {
      const ultimo = grupos.at(-1)
      if (ultimo && JSON.stringify(ultimo.partes) === JSON.stringify(l.partes)) ultimo.n += l.n
      else grupos.push({ ...l })
    }
    // a SETA (com "1x" em cada linha, mais fácil para o leigo) só quando cada repetição é diferente de todas as outras, sem repetir nada (ex.: 4 x 75 com
    // trechos diferentes em cada uma); senão, a chave com "1x", "2x" — a seta confundia quem não conhece as
    // nomenclaturas (usuário, 2026-12-06)
    const textos = linhas.map((l) => JSON.stringify(l.partes))
    if (linhas.length > 1 && linhas.length === c.repeticoes && linhas.every((l) => l.n === 1) && new Set(textos).size === textos.length) {
      return { marca: 'seta', linhas: linhas.map((l) => ({ rotulo: '1x', partes: l.partes })) }
    }
    return { marca: 'chave', linhas: grupos.map(({ n, partes: p }) => ({ rotulo: `${n}x`, partes: p })) }
  }
  const seriesIguais = vezes === 1 || serie.blocos.every((_, i) => todosIguais(cel.map((s) => s[i])))
  const umBloco = serie.blocos.length === 1

  // (só "Nx" à esquerda: o nado e o material vão em cada linha, não à esquerda — usuário, 2026-12-06)
  // Séries iguais de um bloco: tudo à esquerda; repetições diferentes → a chave com 1x
  if (seriesIguais && umBloco) {
    const c = cel[0][0]
    const s = seta(c)
    return { ...base, marca: s ? s.marca : null,
      esquerda: { quantidade: `${vezes > 1 ? `${vezes} x ` : ''}${c.bloco}`, nado: c.nado, modo: c.modo, material: c.material, intervalo },
      linhas: s ? s.linhas : [] }
  }
  // Séries iguais com vários blocos (pirâmide, volume crescente ou decrescente): a chave, um bloco por linha
  if (seriesIguais) {
    return { ...base, marca: 'chave', esquerda: { quantidade: `${vezes}x`, nado: null, material: null, intervalo },
      linhas: cel[0].flatMap((c) => [
        { partes: partes(normal([c.bloco, c.nado].filter(Boolean).join(' ')), menor(c.modo), normal(c.material)), saida: saidaDa(c), seta: seta(c) },
        ...(c.depois ? [{ partes: [normal(c.depois)], nota: true }] : []),
      ]) }
  }
  // Um bloco, mudando de uma série para outra (material, nado ou modo): a chave, uma série por linha
  if (umBloco) {
    const modoUnico = igual('modo')
    return { ...base, marca: 'chave',
      esquerda: { quantidade: `${vezes} x ${cel[0][0].bloco}`, nado: nadoUnico, modo: modoUnico, material: matUnico, intervalo },
      linhas: cel.map(([c], k) => ({ rotulo: `${k + 1}ª série:`,
        partes: partes(normal(nadoUnico ? null : c.nado), menor(modoUnico ? null : c.modo), normal(matUnico ? null : c.material)), saida: saidaDa(c), seta: seta(c) })) }
  }
  // Vários blocos (volumes diferentes) e só o material mudando por série: colunas 1ª, 2ª... (até 4), a/c no fim
  const soMaterial = !serie.nadosPorSerie && serie.blocos.every((_, i) => todosIguais(cel.map((s) => ({ ...s[i], material: null }))))
  // (o material igual em todos os blocos de cada série: uma 2ª chave depois da metragem, uma série por linha —
  // "1ª série: NAD", "2ª série: c/PÉ"... — usuário, 2026-12-06)
  const materialPorSerie = cel.map((s) => (todosIguais(s.map((c) => c.material)) ? s[0].material : undefined))
  if (soMaterial && materialPorSerie.every((m) => m !== undefined)) {
    return { ...base, marca: 'chave', esquerda: { quantidade: `${vezes}x`, nado: null, intervalo },
      linhas: cel[0].flatMap((c) => [
        { partes: partes(normal([c.bloco, c.nado].filter(Boolean).join(' ')), menor(c.modo)), saida: saidaDa(c) },
        ...(c.depois ? [{ partes: [normal(c.depois)], nota: true }] : []),
      ]),
      porSerie: materialPorSerie.map((m, k) => ({ rotulo: `${k + 1}ª série:`, partes: partes(normal(m)) })) }
  }
  if (soMaterial && vezes <= 4) {
    return { ...base, marca: 'chave', esquerda: { quantidade: `${vezes}x`, nado: null, intervalo },
      colunas: Array.from({ length: vezes }, (_, k) => `${k + 1}ª`),
      linhas: serie.blocos.map((_, i) => ({ partes: partes(normal([cel[0][i].bloco, cel[0][i].nado].filter(Boolean).join(' ')), menor(cel[0][i].modo)),
        saida: saidaDa(cel[0][i]), celulas: cel.map((s) => s[i].material) })) }
  }
  // Uma série por linha, com os blocos de cada série embaixo (o layout Simples usa esta também na série com o nado
  // mudando por série: os dois layouts bem distintos — usuário, 2026-12-06)
  const umaSeriePorLinha = () => cel.map((s, k) => ({ rotulo: `${k + 1}ª série:`, partes: [],
    blocos: s.map((c) => ({ partes: partes(normal([c.bloco, c.nado].filter(Boolean).join(' ')), menor(c.modo), normal(c.material)), saida: saidaDa(c), seta: seta(c) })) }))
  // Nado (e material) mudando por série, com os mesmos blocos: uma chave só — em cada linha o bloco e o modo, depois
  // a 1ª, 2ª... série (estilo e material) lado a lado e o a/c no fim (usuário, 2026-12-06). O tempo do modo muda
  // com o estilo: diferente entre as séries, sai (fica o a/c de cada série, na ordem)
  const mesmosBlocos = serie.blocos.every((_, i) => todosIguais(cel.map((s) => s[i].bloco)))
  if (vezes <= 4 && mesmosBlocos && todas.every((c) => !c.sub.length && !c.depois)) {
    const entreParenteses = (m) => (m && !m.includes('(') ? `(${m})` : m)
    const semTempo = (m) => (m ?? '').replace(/\s*\([^)]*\)/g, '').trim() || null
    const saidaDasSeries = (lista) => (todosIguais(lista) ? lista[0] : lista.map((t, k) => (k && t ? t.replace(/^a\/c\s*/, '') : t)).join(' / '))
    return { ...base, marca: 'chave', esquerda: { quantidade: `${vezes}x`, nado: null, intervalo },
      colunas: Array.from({ length: vezes }, (_, k) => `${k + 1}ª`),
      simples: { linhas: umaSeriePorLinha() },
      linhas: serie.blocos.map((_, i) => {
        const modos = cel.map((x) => x[i].modo)
        return {
          // (o modo sozinho ao lado do bloco vai entre parênteses: "1 x 100 (10 AC)" — usuário, 2026-12-06)
          partes: partes(normal(cel[0][i].bloco), menor(entreParenteses(todosIguais(modos) ? modos[0] : semTempo(modos[0])))),
          saida: saidaUnica ? null : saidaDasSeries(cel.map((x) => x[i].saida)),
          celulas: cel.map((x) => [x[i].nado, x[i].material].filter(Boolean).join(' ')),
        }
      }) }
  }
  // Senão: a chave, uma série por linha, com os blocos de cada série embaixo
  return { ...base, marca: 'chave', esquerda: { quantidade: `${vezes}x`, nado: null, material: null, intervalo }, linhas: umaSeriePorLinha() }
}
