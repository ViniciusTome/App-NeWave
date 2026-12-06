import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizar, filtrarSeries } from './buscaSeries.js'
import { metrosDaSerie, textoDaSerie } from '../../server/bibliotecaNova.js'

const biblioteca = JSON.parse(readFileSync(new URL('../../server/series/biblioteca-nova.json', import.meta.url)))
    .map((s) => ({ ...s, metros: metrosDaSerie(s), texto: textoDaSerie(s) }))

test('busca: normaliza "6 de 150", "6 x 150", acentos e maiúsculas', () => {
    assert.equal(normalizar('6 de 150'), '6x150')
    assert.equal(normalizar('6×150'), '6x150')
    assert.equal(normalizar('(3x) 3 x 8 x 50 m'), '(3x) 3x8x50 m')
    assert.equal(normalizar('Pirâmide'), 'piramide')
})

test('busca por texto: "6 de 150" e "6x150" acham as mesmas séries; "4x50" não acha "14x50"', () => {
    const a = filtrarSeries(biblioteca, { texto: '6 de 150' }).map((s) => s.id)
    assert.ok(a.length > 0)
    assert.deepEqual(filtrarSeries(biblioteca, { texto: '6x150' }).map((s) => s.id), a)
    for (const s of filtrarSeries(biblioteca, { texto: '4 x 50' })) assert.match(normalizar(`${s.texto} ${s.observacao}`), /(^|[^\d])4x50/)
})

test('busca por texto: "pirâmide" acha as séries marcadas como pirâmide', () => {
    const p = filtrarSeries(biblioteca, { texto: 'piramide' })
    assert.ok(biblioteca.filter((s) => s.piramide).every((s) => p.includes(s)))
})

test('filtros: volume, fase, prova, modo, nado e equipamento', () => {
    const v = filtrarSeries(biblioteca, { metrosMin: 500, metrosMax: 800 })
    assert.ok(v.length > 0 && v.every((s) => s.metros >= 500 && s.metros <= 800))
    const t = filtrarSeries(biblioteca, { fase: 'transicao' })
    assert.ok(t.length > 0 && t.every((s) => [s, ...s.outrosPublicos].some((p) => p.fases.includes('transicao'))))
    assert.ok(filtrarSeries(biblioteca, { fase: 'sem' }).every((s) => !s.fases.length || s.outrosPublicos.some((p) => !p.fases.length)))
    assert.ok(filtrarSeries(biblioteca, { prova: '50' }).length > 0)
    const saude = filtrarSeries(biblioteca, { objetivo: 'saude' })
    assert.ok(saude.length > 0 && saude.every((s) => s.objetivos.includes('saude')))
    assert.ok(filtrarSeries(biblioteca, { objetivo: 'treino' }).every((s) => s.objetivos.includes('treino')))
    const ac = filtrarSeries(biblioteca, { modo: '10 AC' })
    assert.ok(ac.length > 0 && ac.every((s) => JSON.stringify(s.blocos).includes('"10 AC"')))
    assert.ok(filtrarSeries(biblioteca, { nado: 'borboleta' }).length > 0)
    const pe = filtrarSeries(biblioteca, { equipamento: 'pe_de_pato' })
    assert.ok(pe.length > 0 && pe.every((s) => JSON.stringify(s.variacoes).includes('pe_de_pato')))
    const sem = filtrarSeries(biblioteca, { equipamento: 'nenhum' })
    assert.ok(sem.length > 0 && sem.every((s) => !/pe_de_pato|palmar|pull_buoy|prancha|paraquedas|elastico|snorkel/.test(JSON.stringify(s.variacoes))))
    const par = filtrarSeries(biblioteca, { parametro: 'sim' })
    assert.ok(par.length > 0 && par.every((s) => s.parametro))
    assert.equal(filtrarSeries(biblioteca, { parametro: 'nao' }).length + par.length, biblioteca.length)
})
