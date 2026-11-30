import { test } from 'node:test'
import assert from 'node:assert/strict'
import { serieEmTabela } from './serieTabela.js'

test('DEC-C94: série com blocos e uma linha por série vira tabela', () => {
  const t = serieEmTabela("(2x) 10 x 100 m · c/2' de intervalo\n1ª série: NAD · A1 · CR · a/c 1'45\"\n2ª série: c/PALM · A2 · CR · a/c 1'45\"")
  assert.equal(t.blocos, '2×')
  assert.equal(t.intervalo, "c/2' de intervalo")
  assert.deepEqual(t.etapas[0], { rotulo: '1ª', metragem: '10 × 100 m', material: 'NAD', modo: 'A1', estilo: 'CR', ac: "a/c 1'45\"" })
  assert.equal(t.etapas[1].material, 'c/PALM')
})

test('DEC-C94: série de uma linha e pirâmide', () => {
  const um = serieEmTabela('16 x 25 m forte · c/PÉ + PALM · CR · a/c 30"')
  assert.deepEqual(um.etapas[0], { metragem: '16 × 25 m', modo: 'forte', material: 'c/PÉ + PALM', estilo: 'CR', ac: 'a/c 30"' })
  const pir = serieEmTabela("(2x) · c/2' de intervalo\n1 x 100 m · a/c 2'10\"\n1 x 75 m · a/c 1'45\"\n1ª série: c/PÉ + PALM · A1 · ME | PE\nPeito com pé de pato: faça a pernada de borboleta ou de crawl.")
  assert.equal(pir.blocos, '2×')
  assert.ok(pir.etapas.some((e) => e.metragem === '1 × 100 m' && e.ac === "a/c 2'10\""))
  assert.ok(pir.notas.some((n) => /Peito com pé de pato/.test(n)))
  // Campo ausente fica vazio (não inventa)
  assert.equal(um.etapas[0].nota, undefined)
  // Texto que não encaixa: null (o card mostra o texto)
  assert.equal(serieEmTabela('5 min de hidratação e reposição'), null)
})
