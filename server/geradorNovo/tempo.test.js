import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { prepareAthlete } from '../generator.js'
import { metrosDaSerie } from '../bibliotecaNova.js'
import { ajustarAoVolume, metrosEquivalentes, saidaDoBloco, segundosDaSerie, versoesDaSerie } from './tempo.js'
import { chanceDoComplemento, divisaoDaPrincipal, eDiaDeVolume, montarPrincipal, partesDoDiaDeVolume, serieQueCabe, umNivelAbaixo, VALORES } from './montagem.js'
import { contextoDaEscolha } from './escolha.js'

const rules = loadRules()
const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const atleta = (extra = {}) => prepareAthlete(rules, {
  level: 'intermediario', subnivel: 'intermediario2', strokes: ['crawl', 'costas'], bestStroke: 'costas',
  equipment: ['pe_de_pato', 'palmar', 'pull_buoy', 'prancha', 'snorkel'], time400: { hundredths: 36000 },
  continuousDistance: '1500', sessionMinutes: 60, ...extra,
})
const bloco = (extra = {}) => ({ repeticoes: 6, distancia: 150, tempo: null, modo: 'A2', nado: 'crawl', descanso: null, troca: null, trechos: null, alterna: null, faixa: null, intervaloDepois: null, ...extra })
const serie = (id, extra = {}) => ({
  id, ativa: true, objetivos: ['treino'], partes: ['principal'], fases: [], provas: [], niveis: [], outrosPublicos: [], tipo: 'aerobica',
  vezes: 1, intervaloSeries: null, intervaloSeriesACada: false, nadosPorSerie: null, piramide: false, fixa: false, travada: false,
  blocos: [bloco()], variacoes: [{ equipamentos: [[]] }], ...extra,
})
const ctx = (extra = {}) => contextoDaEscolha(atleta(), { fase: 'transicao', primeiraTransicaoFeita: true, data: '2026-12-09', ...extra })
const lcg = (seed = 1) => () => ((seed = (seed * 9301 + 49297) % 233280) / 233280)

test('saídas: sem modo = A1; estilo mais lento; NEG = ritmo livre; forte = velocidade; sem tempo = descanso', () => {
  const a = atleta()
  const a1 = saidaDoBloco(rules, a, bloco({ modo: 'A1' })).saida
  assert.ok(a1 > 0)
  assert.equal(saidaDoBloco(rules, a, bloco({ modo: '' })).saida, a1)
  assert.ok(saidaDoBloco(rules, a, bloco({ modo: '', nado: 'costas' })).saida > a1)
  assert.ok(saidaDoBloco(rules, a, bloco({ modo: 'NEG' })).saida > 0)
  assert.ok(saidaDoBloco(rules, a, bloco({ modo: 'forte', distancia: 25, repeticoes: 8 })).saida > 0)
  assert.ok(saidaDoBloco(rules, a, bloco({ modo: '10 AC' })).saida > 0)
  const semTempo = saidaDoBloco(rules, atleta({ time400: null }), bloco())
  assert.equal(semTempo.saida, null)
  assert.ok(semTempo.descanso >= 5)
})

test('saídas: tempo em faixa = saída − descanso mínimo (de cima) e 10" abaixo; ritmo de prova pela meta', () => {
  const a = atleta()
  const s = saidaDoBloco(rules, a, bloco({ faixa: 20 }))
  assert.deepEqual(s.faixa, { de: s.saida - 30, ate: s.saida - 20 })
  const comMeta = atleta({ prova: { distancia: 200, estilo: 'livre', goalHundredths: 15000 } })
  // 200 em 2:30 → 150 m em 112,5" + 30" de descanso
  assert.equal(saidaDoBloco(rules, comMeta, bloco({ modo: 'RP' })).saida, 145)
  assert.ok(saidaDoBloco(rules, a, bloco({ modo: 'RP' })).saida > 0) // sem meta: A3
})

test('tempo da série e metros equivalentes (blocos por tempo convertidos)', () => {
  const a = atleta()
  assert.ok(segundosDaSerie(rules, a, serie(1)) > 6 * 100)
  const porTempo = serie(2, { blocos: [bloco({ tempo: 180, distancia: null, repeticoes: 3 })] })
  assert.ok(metrosEquivalentes(porTempo, a) > 300)
})

test('cortes: comum (vezes e repetições), travada (só vezes), fixa (inteira ou nada), pirâmide (degraus do fim)', () => {
  const a = atleta()
  const comum = serie(1, { vezes: 2, blocos: [bloco({ repeticoes: 8, distancia: 100 })] }) // 1600
  const r = ajustarAoVolume(comum, 1000, a)
  assert.ok(!r.inteira && r.metros <= 1000 && r.metros >= 800)
  const travada = { ...comum, travada: true }
  assert.equal(ajustarAoVolume(travada, 1000, a).metros, 800)
  assert.ok(versoesDaSerie(travada).every((v) => v.serie.blocos[0].repeticoes === 8))
  assert.equal(ajustarAoVolume({ ...comum, fixa: true }, 1000, a), null)
  assert.equal(ajustarAoVolume({ ...comum, fixa: true }, 1600, a).inteira, true)
  const pir = serie(3, { piramide: true, blocos: [400, 300, 200, 100].map((d) => bloco({ repeticoes: 1, distancia: d })) })
  assert.deepEqual(ajustarAoVolume(pir, 750, a).serie.blocos.map((b) => b.distancia), [400, 300])
  // abaixo do meio: metade (metragem, repetições ímpares) e de novo do fim
  assert.deepEqual(ajustarAoVolume(pir, 400, a).serie.blocos.map((b) => b.distancia), [200, 150])
})

test('pendência 23: cortada abaixo de uma completa que cabe → usa a completa (do nível ou sem nível)', () => {
  const a = atleta()
  const grande = serie(1, { niveis: ['intermediario2'], blocos: [bloco({ repeticoes: 20, distancia: 100 })] }) // 2000
  const completa = serie(2, { blocos: [bloco({ repeticoes: 4, distancia: 200 })] }) // 800
  const deOutro = serie(3, { niveis: ['iniciante1'], blocos: [bloco({ repeticoes: 9, distancia: 100 })] })
  // só a grande e a de outro nível: corta a grande
  const so = serieQueCabe([grande, deOutro], 'principal', 900, ctx(), [], a, { random: () => 0 })
  assert.equal(so.original.id, 1)
  assert.equal(so.inteira, false)
  // com a completa de 800 e o corte da grande em 900: a grande cortada (900) é maior que a completa → fica a cortada
  // em 850, a cortada (800) não é maior que a completa (800) → usa a completa
  const r = serieQueCabe([grande, completa], 'principal', 850, ctx(), [], a, { random: () => 0 })
  assert.equal(r.serie.id, 2)
  assert.equal(r.inteira, true)
})

test('sobra: iniciante (≥30% → mais uma, alternando crawl/estilo), saúde (≥300 m) e 50/100 (velocidade um nível abaixo)', () => {
  const a = atleta()
  const curta = serie(1, { blocos: [bloco({ repeticoes: 8, distancia: 25 })] }) // 200
  const estilo = serie(2, { blocos: [bloco({ repeticoes: 8, distancia: 25, nado: 'costas' })] })
  const c = ctx({ subnivel: null })
  const ini = montarPrincipal([curta, estilo], 600, c, [], a, { nivel: 'iniciante', random: () => 0 })
  assert.ok(ini.series.length >= 2)
  assert.notEqual(ini.series[0].original.id, ini.series[1].original.id)
  const sau = montarPrincipal([curta, estilo], 700, c, [], a, { saude: true, random: () => 0 })
  assert.ok(sau.series.length >= 2 && sau.sobra < VALORES.sobraDaSaude)
  const vel = serie(3, { partes: ['velocidade'], tipo: 'velocidade', blocos: [bloco({ repeticoes: 6, distancia: 25, modo: 'forte' })] })
  const v = ctx({ compete: true, provas: ['50', '100'], subnivel: null })
  const r = montarPrincipal([curta, vel], 400, v, [], a, { random: () => 0 })
  assert.equal(r.velocidadeDaSobra.serie.blocos[0].modo, 'A3')
  assert.equal(montarPrincipal([curta, vel], 400, v, [], a, { principal2: [0.6, 0.4], random: () => 0 }).velocidadeDaSobra, null)
  assert.equal(umNivelAbaixo(serie(9, { blocos: [bloco({ modo: '10 AC' })] })).blocos[0].modo, '10 AC')
})

test('principal 2, complemento e dia de volume', () => {
  const v = ctx({ compete: true, provas: ['50', '100'] })
  let n = 0
  const random = lcg(7)
  for (let i = 0; i < 4000; i++) if (divisaoDaPrincipal(v, random)) n++
  assert.ok(Math.abs(n / 4000 - 0.35) < 0.03, String(n))
  assert.equal(divisaoDaPrincipal(ctx(), () => 0), null)
  assert.equal(divisaoDaPrincipal({ ...v, fase: 'realizacao' }, () => 0), null)
  assert.ok(chanceDoComplemento(v) > chanceDoComplemento({ ...v, fase: 'acumulacao' }, 1))
  assert.ok(chanceDoComplemento({ ...v, fase: 'acumulacao' }, 1) > chanceDoComplemento({ ...v, fase: 'acumulacao' }, 0))
  assert.equal(chanceDoComplemento({ ...v, fase: 'realizacao' }), 0)
  assert.equal(chanceDoComplemento(ctx()), 0)
  const a = ctx({ fase: 'acumulacao' })
  assert.equal(eDiaDeVolume(a, { nivel: 'intermediario', diasPorSemana: 1, semanaDaFase: 3, diaDaSemana: 0 }), true)
  assert.equal(eDiaDeVolume(a, { nivel: 'intermediario', diasPorSemana: 1, semanaDaFase: 1, diaDaSemana: 0 }), false)
  assert.equal(eDiaDeVolume(a, { nivel: 'intermediario', diasPorSemana: 4, semanaDaFase: 1, diaDaSemana: 0 }), true)
  assert.equal(eDiaDeVolume(a, { nivel: 'iniciante', diasPorSemana: 4, semanaDaFase: 0, diaDaSemana: 0 }), false)
  assert.equal(eDiaDeVolume({ ...a, compete: true, provas: ['50'] }, { nivel: 'avancado', diasPorSemana: 4, semanaDaFase: 0, diaDaSemana: 0 }), false)
  assert.equal(partesDoDiaDeVolume(90), null)
  assert.deepEqual(partesDoDiaDeVolume(75).partes, { aquecimento: 0.1, perna: 0.15, principal: 0.75 })
  assert.deepEqual(partesDoDiaDeVolume(60).partes, { aquecimento: 0.1, principal: 0.9 })
  assert.equal(partesDoDiaDeVolume(30).soltura, 0)
})

test('biblioteca real: toda série principal tem saída e versões que só diminuem', () => {
  const a = atleta()
  for (const s of biblioteca.filter((x) => x.partes.includes('principal'))) {
    const t = segundosDaSerie(rules, a, s)
    assert.ok(Number.isFinite(t) && t > 0, `série ${s.id}`)
    const m = metrosDaSerie(s)
    for (const v of versoesDaSerie(s)) assert.ok(metrosDaSerie(v.serie) <= m, `série ${s.id}`)
  }
  const r = montarPrincipal(biblioteca, 1500, ctx(), [], a, { nivel: 'intermediario', random: lcg(3) })
  assert.ok(r.series.length >= 1 && r.sobra >= 0)
})

test('corte de repetições alternando nados mantém o ciclo inteiro', () => {
  const s = { id: 1, vezes: 1, blocos: [{ repeticoes: 2, distancia: 200, alterna: [{ nado: 'crawl' }, { nado: 'costas' }] }, { repeticoes: 4, distancia: 50, alterna: [{ nado: 'crawl' }, { nado: 'costas' }] }] }
  for (const { serie } of versoesDaSerie(s)) for (const b of serie.blocos) assert.equal(b.repeticoes % 2, 0)
})

test('alívio (pendência 17): descanso a mais pela distância; forte, RP e AC não mudam', () => {
  const a = atleta()
  const al = atleta({ alivio: 1 })
  const mais = (b) => saidaDoBloco(rules, al, bloco(b)).saida - saidaDoBloco(rules, a, bloco(b)).saida
  assert.equal(mais({ distancia: 50 }), 5)
  assert.equal(mais({ distancia: 100 }), 10)
  assert.equal(mais({ distancia: 200 }), 15)
  assert.equal(mais({ distancia: 400 }), 20)
  assert.equal(mais({ distancia: 150 }), 15)
  assert.equal(mais({ distancia: 100, modo: 'forte' }), 0)
  assert.equal(mais({ distancia: 100, modo: '10 AC' }), 0)
  // sem tempos do atleta: o descanso aumenta
  const semTempo = (x) => saidaDoBloco(rules, { level: 'intermediario', alivio: x }, bloco({ distancia: 100 })).descanso
  assert.equal(semTempo(1) - semTempo(0), 10)
})

test('repetições cortadas: referência par continua par; referência ímpar pode ficar par ou ímpar — usuário, 2026-12-06', () => {
  const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
  let vistas = 0
  for (const serie of biblioteca) {
    if (serie.piramide) continue
    for (const v of versoesDaSerie(serie)) {
      v.serie.blocos.forEach((b, i) => {
        const antes = serie.blocos[i].repeticoes
        if (b.repeticoes === antes) return
        vistas++
        if (antes % 2 === 0) assert.equal(b.repeticoes % 2, 0, `série ${serie.id}: ${antes} → ${b.repeticoes}`)
      })
    }
  }
  assert.ok(vistas > 100)
  const perna = (repeticoes) => ({ id: 1, vezes: 2, intervaloSeries: 60, blocos: [{ repeticoes, distancia: 25, modo: 'A2', nado: 'crawl', descanso: 20, como: 'perna' }], variacoes: [{ equipamentos: [[]] }] })
  const reps = (s) => [...new Set(versoesDaSerie(s).map((v) => `${v.serie.vezes}x${v.serie.blocos[0].repeticoes}`))].sort()
  // 2 x 6 x 25: 2 x 4 ou 2 x 2, nunca 2 x 5; 2 x 5 x 25: 2 x 4, 2 x 3 ou 2 x 2
  assert.deepEqual(reps(perna(6)), ['1x2', '1x4', '1x6', '2x2', '2x4', '2x6'])
  assert.deepEqual(reps(perna(5)), ['1x2', '1x3', '1x4', '1x5', '2x2', '2x3', '2x4', '2x5'])
})
