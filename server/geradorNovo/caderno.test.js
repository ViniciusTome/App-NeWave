import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { prepareAthlete } from '../generator.js'
import { cadernoDaSerie } from './caderno.js'

const rules = loadRules()
const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const atleta = (extra = {}) => prepareAthlete(rules, {
  level: 'intermediario', subnivel: 'intermediario2', strokes: ['crawl', 'costas'], bestStroke: 'costas',
  equipment: [], time400: { hundredths: 36000 }, continuousDistance: '1500', sessionMinutes: 60, ...extra,
})
const bloco = (extra = {}) => ({ repeticoes: 8, distancia: 50, tempo: null, modo: 'A1', nado: 'crawl', como: 'nadando', descanso: null, troca: null, trechos: null, alterna: null, faixa: null, intervaloDepois: null, ...extra })
const serie = (extra = {}) => ({ id: 1, vezes: 1, intervaloSeries: null, intervaloSeriesACada: false, nadosPorSerie: null, blocos: [bloco()], variacoes: [{ equipamentos: [[]] }], ...extra })

test('caderno: séries iguais de um bloco — vezes e bloco à esquerda, modo (tempo) · material e a/c na barra', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, intervaloSeries: 120 }))
  assert.equal(c.esquerda.quantidade, '3 x 8 x 50')
  assert.equal(c.esquerda.nado, 'CR')
  assert.equal(c.esquerda.intervalo, "c/2'")
  assert.equal(c.linhas.length, 1)
  assert.match(c.linhas[0].texto, /^A1 \(\d+"\) · NAD$/)
  assert.match(c.linhas[0].saida, /^a\/c /)
  assert.equal(c.frase, "3 séries de 8 repetições de 50 m crawl, com 2' de descanso entre as séries.")
})

test('caderno: material mudando por série → colunas (até 4); com mais de 4, uma série por linha', () => {
  const porSerie = (n) => Array.from({ length: n }, (_, k) => [k % 2 ? ['palmar', 'pe_de_pato'] : []])
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, variacoes: [{ porSerie: porSerie(3) }] }))
  assert.deepEqual(c.colunas, ['1ª', '2ª', '3ª'])
  assert.deepEqual(c.linhas[0].celulas, ['NAD', 'c/PÉ + PALM', 'NAD'])
  assert.ok(c.topo.startsWith('a/c')) // saída igual: uma vez só
  const d = cadernoDaSerie(rules, atleta(), serie({ vezes: 5, variacoes: [{ porSerie: porSerie(5) }] }))
  assert.equal(d.colunas, null)
  assert.equal(d.linhas.length, 5)
  assert.equal(d.linhas[1].rotulo, '2ª série:')
})

test('caderno: pirâmide (uma linha por bloco) e material igual em todas uma vez só', () => {
  const blocos = [400, 200, 100].map((d, i) => bloco({ repeticoes: 2 ** i, distancia: d }))
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos, variacoes: [{ equipamentos: blocos.map(() => ['pe_de_pato']) }] }))
  assert.equal(c.esquerda.quantidade, '1x')
  assert.equal(c.linhas.length, 3)
  assert.ok(c.topo.startsWith('c/PÉ'))
  assert.ok(c.linhas.every((l) => !l.texto.includes('PÉ')))
})

test('caderno: NEG sem tempo, AC com tempo, tempo em faixa, sem teste = descanso', () => {
  const a = atleta()
  assert.equal(cadernoDaSerie(rules, a, serie({ blocos: [bloco({ modo: 'NEG' })] })).linhas[0].texto, 'NEG · NAD')
  assert.match(cadernoDaSerie(rules, a, serie({ blocos: [bloco({ modo: '10 AC' })] })).linhas[0].texto, /^10 AC \(\d+"\)/)
  const f = cadernoDaSerie(rules, a, serie({ blocos: [bloco({ repeticoes: 6, distancia: 150, modo: 'A2', faixa: 30 })] })).linhas[0]
  const saida = f.saida.replace('a/c ', '')
  assert.match(f.texto, /^A2 \(\d'\d\d" a \d'\d\d"\) · NAD$/)
  assert.ok(saida)
  const semTempo = cadernoDaSerie(rules, atleta({ time400: null }), serie()).linhas[0]
  assert.equal(semTempo.texto, 'A1 · NAD')
  assert.match(semTempo.saida, /de descanso$/)
})

test('caderno: repetições diferentes dentro da série ("Cada série:" e uma por linha)', () => {
  const alterna = ['POS', 'NEG', 'sai/che', 'virada'].map((modo) => ({ modo, nado: 'crawl' }))
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 4, blocos: [bloco({ repeticoes: 4, alterna })] }))
  assert.equal(c.linhas[0].rotulo, 'Cada série:')
  assert.deepEqual(c.linhas[0].sub.map((s) => `${s.rotulo} ${s.texto}`), ['1º POS', '2º NEG', '3º sai/che', '4º Virada'])
})

test('caderno: toda a biblioteca real vira caderno sem buracos', () => {
  const a = atleta()
  for (const s of biblioteca) {
    const c = JSON.stringify(cadernoDaSerie(rules, a, s, 0))
    assert.ok(!/undefined|NaN/.test(c), `série ${s.id}`)
  }
})
