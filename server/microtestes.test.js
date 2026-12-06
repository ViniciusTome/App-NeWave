import test from 'node:test'
import assert from 'node:assert/strict'
import { abrirEspacoParaBalizadora, serieBalizadora } from './microtestes.js'

test('série balizadora: a preferência do volume — as outras partes saem até caber na aula (usuário, 2026-12-06)', () => {
  const bal = serieBalizadora({ saida: 100, metrosNormais: 800, minutosNormais: 15, vezes: 4, intervalo: 120 })
  assert.equal(bal.metros, 1600)
  assert.equal(bal.minutos, 33) // 16 x 1'40" + 3 x 2'
  const parte = (p, minutos) => ({ parte: p, minutos, metros: 100 })
  const partes = [parte('aquecimento', 8), parte('velocidade', 5), parte('solto', 3), bal, parte('perna', 8), parte('soltura', 3)]
  const total = (ps) => ps.reduce((s, p) => s + p.minutos, 0)
  // 55 min de aula (o treino tem 60): sai o solto (57) e a velocidade (52); a perna fica
  assert.deepEqual(abrirEspacoParaBalizadora(partes, 55, total).map((p) => p.parte), ['aquecimento', 'principal', 'perna', 'soltura'])
  // pouco tempo: só aquecimento, a balizadora inteira e a soltura
  const curto = abrirEspacoParaBalizadora(partes, 40, total)
  assert.deepEqual(curto.map((p) => p.parte), ['aquecimento', 'principal', 'soltura'])
  assert.equal(curto[1], bal)
  // cabendo, nada muda
  assert.deepEqual(abrirEspacoParaBalizadora(partes, 90, total), partes)
})
