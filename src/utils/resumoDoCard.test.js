import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detalheDaPrincipal, resumoDoCard, serieCurta } from './resumoDoCard.js'

test('card da Início: série curta (uma repetição, vários blocos, (2x), muitos blocos)', () => {
    assert.equal(serieCurta('1 x 150 m · livre'), '150')
    assert.equal(serieCurta('20 x 50 m · crawl · c/PALM + BOIA'), '20 × 50')
    assert.equal(serieCurta('(2x) c/1\' de intervalo\n1 x 200 m · A1 · crawl\n2 x 100 m · A2 · crawl\n4 x 50 m · A2 · crawl'), '(2x) 200 + 2 × 100 + 4 × 50')
    assert.equal(serieCurta('1 x 50 m · A1\n1 x 100 m · A1\n1 x 200 m · A2\n1 x 100 m · A1\n1 x 50 m · A1'), '5 blocos, 5 tiros')
    assert.equal(serieCurta('8 x 25 m · CR: Três ciclos nadando crawl · D20"'), '8 × 25')
    assert.equal(serieCurta('Teste de 400 m'), '')
})

test('card da Início: total, duração, materiais e a linha de baixo da principal', () => {
    const r = resumoDoCard({ partes: [
        { parte: 'aquecimento', titulo: 'Aquecimento', texto: '1 x 200 m · livre', metros: 200, minutos: 4, material: [] },
        { parte: 'principal', titulo: 'Série principal', serieTexto: '20 x 50 m · crawl', metros: 1000, minutos: 22, material: ['palmar', 'pull_buoy'],
            estilos: { crawl: 1000 }, intensidades: { valores: ['A1', 'A2'] } },
        { parte: 'perna', titulo: 'Perna', serieTexto: '8 x 25 m · perna', metros: 200, minutos: 6, material: ['prancha', 'palmar'] },
    ] })
    assert.equal(r.metros, 1400)
    assert.equal(r.minutos, 30)
    assert.deepEqual(r.material, ['Palmar', 'Pull buoy', 'Prancha'])
    assert.equal(r.partes[1].detalhe, 'crawl · A1/A2')
    assert.equal(detalheDaPrincipal({ estilos: { crawl: 1, costas: 1 } }), 'crawl e costas')
})
