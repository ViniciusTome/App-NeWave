import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { prepareAthlete } from '../generator.js'
import { metrosDaSerie } from '../bibliotecaNova.js'
import { candidatas, contextoDaEscolha, pesoDoSolto, SOLTO } from './escolha.js'
import { contextoDaSaude, fatorDoVolume, principalDaSaude, velocidadeNaSaude } from './saude.js'

const rules = loadRules()
const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const atleta = (extra = {}) => ({ subnivel: 'intermediario2', strokes: ['crawl'], equipment: ['pull_buoy'], continuousDistance: '400_1000', sessionMinutes: 60, ...extra })
const metrosDas = (lista) => lista.map((c) => metrosDaSerie(c.serie)).sort((a, b) => a - b)
const ctx = (a) => contextoDaEscolha(a, { fase: 'transicao', primeiraTransicaoFeita: true, data: '2026-12-09' })

test('solto/soltura: fracionado só para quem nada até 100 m sem parar; quem nada pouco não recebe repetição maior', () => {
  const normal = candidatas(biblioteca, 'solto', ctx(atleta()))
  assert.ok(normal.length && normal.every((c) => c.serie.blocos.every((b) => b.repeticoes === 1)))
  const pouco = candidatas(biblioteca, 'solto', ctx(atleta({ continuousDistance: '100_200' })))
  assert.ok(pouco.length && pouco.every((c) => c.serie.blocos.every((b) => b.distancia <= 100)))
  assert.ok(pouco.some((c) => c.serie.blocos[0].repeticoes > 1))
})

test('soltura de 400: só em treino de mais de 1h30, com peso 0,25', () => {
  assert.ok(!metrosDas(candidatas(biblioteca, 'soltura', ctx(atleta()))).includes(400))
  assert.ok(!metrosDas(candidatas(biblioteca, 'soltura', ctx(atleta({ sessionMinutes: 90 })))).includes(400))
  const longa = candidatas(biblioteca, 'soltura', ctx(atleta({ sessionMinutes: 120 }))).find((c) => metrosDaSerie(c.serie) === 400)
  assert.ok(longa)
  assert.equal(pesoDoSolto(longa.serie, { semPararAte: 1000, minutos: 120 }), SOLTO.pesoDoLongo)
})

test('saúde: volume de 85% subindo 1% por treino até 100%; velocidade em 5% dos dias', () => {
  assert.equal(fatorDoVolume(1), 0.85)
  assert.equal(Math.round(fatorDoVolume(6) * 100), 90)
  assert.equal(fatorDoVolume(40), 1)
  let n = 0
  let r = 3
  const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 4000; i++) if (velocidadeNaSaude(random)) n++
  assert.ok(Math.abs(n / 4000 - 0.05) < 0.015, String(n))
})

test('saúde com a biblioteca real: só séries de saúde, sem nível, todas as partes têm séries', () => {
  for (const sub of ['iniciante1', 'intermediario2', 'avancado2']) {
    const c = contextoDaSaude(atleta({ subnivel: sub }), { data: '2026-12-09' })
    for (const parte of ['aquecimento', 'principal', 'solto', 'soltura']) {
      const lista = candidatas(biblioteca, parte, c)
      assert.ok(lista.length > 0, `${sub} ${parte}`)
      assert.ok(lista.every((x) => x.serie.objetivos.includes('saude')))
    }
  }
  const a = prepareAthlete(rules, { ...atleta(), level: 'intermediario', time400: { hundredths: 42000 } })
  let r = 7
  const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  const dia = principalDaSaude(biblioteca, 1500, a, [], { numero: 1, random, data: '2026-12-09' })
  assert.equal(dia.alvo, 1275)
  assert.ok(dia.series.length >= 1 && dia.series.every((s) => s.original.objetivos.includes('saude')))
  assert.ok(dia.sobra < 300 || dia.series.length === 7)
})
