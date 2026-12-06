// Gerador novo, Etapa 2 (parte 3): saídas pelos tempos do atleta, tempo em faixa, ritmo de prova,
// tempo estimado de uma série da biblioteca nova e os cortes para caber no treino.
// Desligado até a Etapa 3. Regras em _reversa_sdd/forward/biblioteca-nova.md ("Como o gerador usa") e nas
// pendências 23, 37 e 39.
import { descansoFor, fatorDoEstilo, saidaFor, saidaVelocidade } from '../generator.js'
import { metrosDaSerie } from '../bibliotecaNova.js'

const de5em5 = (s) => Math.round(s / 5) * 5
const ESTILOS = ['costas', 'peito', 'borboleta']

// O nado que vale para o tempo de um bloco: o mais lento entre os nados escritos (troca, alternância)
function nadoDoTempo(bloco, athlete) {
  const nados = [bloco.nado, ...(bloco.troca?.nados ?? []), ...(bloco.alterna ?? []).map((x) => x.nado)].filter(Boolean)
  const real = (n) => ({ melhor_estilo: athlete.bestStroke, segundo_estilo: athlete.secondStroke, pior_estilo: athlete.worstStroke, estilo_da_prova: athlete.prova?.estilo })[n] ?? n
  return nados.map(real).filter((n) => ESTILOS.includes(n) || n === 'medley')
}
export function fatorDoBloco(rules, athlete, bloco) {
  const estilos = nadoDoTempo(bloco, athlete)
  return estilos.length ? Math.max(...estilos.map((e) => (e === 'medley' ? rules.saidas?.fatorDoEstilo?.medley ?? 1.2 : fatorDoEstilo(rules, athlete, e)))) : 1
}

// O modo do bloco no jeito do gerador atual: sem modo = A1 (usuário, 2026-12-01); Virada, POS, NEG e
// saída e chegada = ritmo livre (tempo do A2 + descanso); trechos com forte = ritmo livre
function valorDoModo(bloco) {
  const modos = bloco.alterna ? bloco.alterna.map((x) => x.modo) : bloco.trechos ? bloco.trechos.map((t) => t.modo) : [bloco.modo]
  if (bloco.trechos && modos.some((m) => m && m !== bloco.trechos[0].modo)) return 'NEG'
  // (alternando: vale o mais forte para a saída — a saída é uma só para a série)
  const ordem = ['forte', 'RP', '5 AC', '10 AC', '15 AC', '20 AC', '30 AC', 'A3', 'NEG', 'POS', 'sai/che', 'virada', 'A2', 'A1', 'solto', '']
  const m = [...modos].sort((a, b) => ordem.indexOf(a ?? '') - ordem.indexOf(b ?? ''))[0] ?? ''
  if (m === 'virada') return 'NEG'
  return m === '' ? 'A1' : m
}

// Ritmo de prova (pendência 11/RP): o ritmo da meta da prova do atleta naquela distância; sem meta, o A3
function tempoDeProva(athlete, distancia) {
  const p = athlete.prova
  if (!p?.goalHundredths || !p.distancia) return null
  return ((p.goalHundredths / 100) / p.distancia) * distancia
}

// Séries de velocidade (DEC-L25 + L32, Etapa 2b; usuário, 2026-12-06): nas repetições de 50, 100 e 200 m, o
// A1/A2/A3 pelo teste da distância (real, ou estimado pelo teste curto mais próximo) com a tabela de degraus.
// As outras distâncias, as séries aeróbicas e as de resistência: pela tabela do 400, como antes. O AC não muda.
// athlete.ritmoDaVelocidade = { melhores: { 50, 100, 200 } (segundos, na piscina do treino), pcts: [A1, A2, A3] }
export function atletaDoBloco(athlete, bloco) {
  const r = athlete.ritmoDaVelocidade
  const melhor = athlete.serieDeVelocidade && !bloco.tempo && r?.pcts && r.melhores?.[bloco.distancia]
  if (!melhor || !athlete.tabela) return athlete
  const t = (i) => { const v = melhor * (1 + (100 - r.pcts[i]) / 100); return [v, v] }
  return { ...athlete, tabela: { ...athlete.tabela, [bloco.distancia]: { A1: t(0), A2: t(1), A3: t(2) } } }
}

// Alívio (pendência 17): descanso a mais em cada repetição, pela distância (forte, RP e AC não mudam)
export function descansoDoAlivio(rules, athlete, bloco, valor) {
  if (!athlete.alivio || bloco.tempo || ['forte', 'RP', 'solto'].includes(valor) || /AC$/.test(valor)) return 0
  const faixas = rules.ritmos?.alivio?.descansoPorDistancia ?? []
  return (faixas.find(([ate]) => bloco.distancia <= ate) ?? faixas.at(-1) ?? [0, 0])[1]
}

// Saída de um bloco (segundos) ou, sem tempos do atleta, o descanso: { saida, descanso, nado, faixa }
// - descanso escrito: tempo de nado + o descanso escrito (de 5 em 5);
// - tempo em faixa (pendência 37): de cima = saída − descanso mínimo; de baixo = 10" a menos.
export function saidaDoBloco(rules, athlete, bloco) {
  if (bloco.tempo) return { saida: null, descanso: bloco.descanso ?? null, nado: bloco.tempo, faixa: null }
  const fator = fatorDoBloco(rules, athlete, bloco)
  const valor = valorDoModo(bloco)
  const base = { distancia: bloco.distancia, repeticoes: bloco.repeticoes, intensidade: valor === 'solto' ? 'solto' : 'A2' }
  if (!athlete.tabela) {
    const descanso = (bloco.descanso ?? (descansoFor(rules, athlete, base, valor === 'solto' || valor === 'forte' || valor === 'RP' ? null : valor, fator) + (athlete.maisDescanso ?? 0))) +
      descansoDoAlivio(rules, athlete, bloco, valor)
    // (microteste do iniciante sem tempos, pendência 14: o descanso menor, nunca abaixo de 10")
    if (bloco.menosSaida) return { saida: null, descanso: Math.max(10, descanso - bloco.menosSaida), nado: null, faixa: null }
    return { saida: null, descanso, nado: null, faixa: null }
  }
  let saida
  if (valor === 'forte') saida = saidaVelocidade(rules, athlete, base, fator)
  else if (valor === 'RP') {
    const nado = (tempoDeProva(athlete, bloco.distancia) ?? null)
    saida = nado === null ? saidaFor(rules, athlete, base, 'A3', fator) : de5em5(nado * fator + (bloco.descanso ?? 30))
  } else if (valor === 'solto') saida = saidaFor(rules, athlete, base, 'A1', fator)
  else saida = saidaFor(rules, /AC$/.test(valor) ? athlete : atletaDoBloco(athlete, bloco), { ...base, ...(bloco.descanso ? { descanso: bloco.descanso } : {}) }, valor, fator)
  // (quem compete só 50/100: um pouco mais de descanso, pendência 42 — o descanso escrito já vem somado)
  if (saida && athlete.maisDescanso && !bloco.descanso) saida += athlete.maisDescanso
  if (saida) saida += descansoDoAlivio(rules, athlete, bloco, valor)
  // (microteste e ajuste do pé de pato: a saída mais rápida, nunca abaixo de 20")
  if (saida && bloco.menosSaida) saida = Math.max(20, saida - bloco.menosSaida)
  const faixa = bloco.faixa && saida ? { de: saida - bloco.faixa - 10, ate: saida - bloco.faixa } : null
  return { saida, descanso: null, nado: null, faixa }
}

// "Intervalo do a/c" entre as séries (usuário, 2026-12-06): o tempo do a/c do crawl no 1º bloco (mesmo
// quando cada série é num estilo); sem os tempos do atleta, o descanso do crawl. Segundos ou null
export function intervaloDoACada(rules, athlete, serie) {
  const b = serie.blocos[0]
  if (!serie.intervaloSeriesACada || !b || b.tempo) return null
  const s = saidaDoBloco(rules, athlete, { ...b, nado: 'crawl', alterna: null, troca: null })
  return s.saida ?? s.descanso ?? null
}

// Segundos por metro do atleta (com descanso), para converter os blocos por tempo em metros
const porMetro = (athlete) => (athlete.tabela ? (athlete.teste400 / 400) * 1.55 : 2.2)

// Metros "equivalentes" de uma série: a metragem + os blocos por tempo convertidos
export function metrosEquivalentes(serie, athlete) {
  const porTempo = serie.vezes * serie.blocos.reduce((t, b) => t + (b.tempo ? b.repeticoes * b.tempo : 0), 0)
  return metrosDaSerie(serie) + Math.round(porTempo / porMetro(athlete))
}

// Tempo estimado da série (segundos): saídas (ou nado + descanso) de cada repetição, intervalos entre
// os blocos e entre as séries
export function segundosDaSerie(rules, athleteDaSerie, serie) {
  const athlete = { ...athleteDaSerie, serieDeVelocidade: serie.tipo === 'velocidade' }
  let porSerie = 0
  serie.blocos.forEach((b, i) => {
    const s = saidaDoBloco(rules, athlete, b)
    const rep = s.saida ?? (b.tempo ? b.tempo + (b.descanso ?? 30) : b.distancia * porMetro(athlete) / 1.55 + (s.descanso ?? 20))
    porSerie += b.repeticoes * rep + (i < serie.blocos.length - 1 ? b.intervaloDepois ?? 0 : 0)
  })
  const intervalo = serie.intervaloSeriesACada ? intervaloDoACada(rules, athlete, serie) ?? 0 : serie.intervaloSeries ?? (serie.vezes > 1 ? 120 : 0)
  return Math.round(serie.vezes * porSerie + (serie.vezes - 1) * intervalo)
}

// ---------- Cortes (o app só diminui, nunca aumenta) ----------

const comBlocos = (serie, blocos, extra = {}) => ({ ...serie, ...extra, blocos })
// Repetições de todos os blocos na mesma proporção (cada bloco com pelo menos 1); a alternância e o
// material por repetição continuam valendo (a sequência é cortada no fim)
// (alternando nados: o corte mantém o ciclo inteiro — 2 x 200 CR/CO não vira 1 x 200 com "1º CR, 2º CO")
// (série de referência com repetições pares: o corte continua par — 2 x 6 x 25 vira 2 x 4, nunca 2 x 5; com
// repetições ímpares: o corte pode ser par ou ímpar — 5 vira 4 ou 3; o número de séries pode ser qualquer um —
// usuário, 2026-12-06)
function repeticoesNaProporcao(serie, k) {
  return serie.blocos.map((b) => {
    const ciclo = b.alterna?.length ? b.alterna.reduce((t, x) => t + (x.vezes ?? 1), 0) : 1
    const doCiclo = b.repeticoes % ciclo === 0 ? ciclo : 1
    const serve = (n) => n % doCiclo === 0 && (b.repeticoes % 2 === 1 || n % 2 === 0)
    let n = Math.floor(b.repeticoes * k)
    while (n >= 1 && !serve(n)) n--
    // (nenhuma menor serve: a menor que serve acima, até a original)
    if (n < 1) for (n = 1; n < b.repeticoes && !serve(n); n++);
    return { ...b, repeticoes: n }
  })
}

// Pirâmide (Reversa): tira degraus inteiros do fim até o meio (ou até 2 degraus); último recurso: volta à
// original e corta pela metade (repetições, se continuam pares; senão, a metragem, nunca abaixo de 25 m) e
// depois tira do fim de novo até o meio
function cortesDaPiramide(serie) {
  const opcoes = []
  const ate = (blocos) => Math.max(2, Math.ceil(blocos.length / 2))
  for (let n = serie.blocos.length - 1; n >= ate(serie.blocos); n--) opcoes.push(comBlocos(serie, serie.blocos.slice(0, n)))
  // (pela metade só se a paridade continua: 4 → 2, 8 → 4; 6 → 3 não)
  const pares = serie.blocos.every((b) => b.repeticoes % 4 === 0)
  const metade = serie.blocos.map((b) => (pares ? { ...b, repeticoes: b.repeticoes / 2 }
    : { ...b, distancia: b.tempo ? b.distancia : Math.max(25, Math.round(b.distancia / 2 / 25) * 25), tempo: b.tempo ? Math.max(30, Math.round(b.tempo / 2)) : b.tempo }))
  opcoes.push(comBlocos(serie, metade))
  for (let n = metade.length - 1; n >= ate(metade); n--) opcoes.push(comBlocos(serie, metade.slice(0, n)))
  return opcoes
}

// Todas as versões da série, da inteira para as menores. Série fixa: inteira ou nenhuma. Travada (cadeado):
// só o número de séries muda. Comum: o número de séries e as repetições.
export function versoesDaSerie(serie) {
  const versoes = [{ serie, inteira: true }]
  if (serie.fixa) return versoes
  if (serie.piramide) return [...versoes, ...cortesDaPiramide(serie).map((s) => ({ serie: s, inteira: false }))]
  for (let vezes = serie.vezes; vezes >= 1; vezes--) {
    const base = { ...serie, vezes, nadosPorSerie: serie.nadosPorSerie?.slice(0, vezes) ?? null }
    if (vezes !== serie.vezes) versoes.push({ serie: base, inteira: false })
    if (serie.travada) continue
    for (let k = 0.9; k >= 0.45; k -= 0.05) {
      const blocos = repeticoesNaProporcao(serie, k)
      if (blocos.every((b, i) => b.repeticoes === serie.blocos[i].repeticoes)) continue
      versoes.push({ serie: comBlocos(base, blocos), inteira: false })
    }
  }
  return versoes
}

// A maior versão que cabe nos metros (null = nenhuma cabe)
export function ajustarAoVolume(serie, metros, athlete) {
  let melhor = null
  for (const v of versoesDaSerie(serie)) {
    const m = metrosEquivalentes(v.serie, athlete)
    if (m <= metros && (!melhor || m > melhor.metros)) melhor = { ...v, metros: m }
  }
  return melhor
}
