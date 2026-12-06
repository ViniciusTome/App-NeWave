import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { prepareAthlete } from '../generator.js'
import { cadernoDaSerie } from './caderno.js'
import { validarSerie } from '../bibliotecaNova.js'

const rules = loadRules()
const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const atleta = (extra = {}) => prepareAthlete(rules, {
  level: 'intermediario', subnivel: 'intermediario2', strokes: ['crawl', 'costas'], bestStroke: 'costas',
  equipment: [], time400: { hundredths: 36000 }, continuousDistance: '1500', sessionMinutes: 60, ...extra,
})
const bloco = (extra = {}) => ({ repeticoes: 8, distancia: 50, tempo: null, modo: 'A1', nado: 'crawl', como: 'nadando', descanso: null, troca: null, trechos: null, alterna: null, faixa: null, intervaloDepois: null, ...extra })
const serie = (extra = {}) => ({ id: 1, vezes: 1, intervaloSeries: null, intervaloSeriesACada: false, nadosPorSerie: null, blocos: [bloco()], variacoes: [{ equipamentos: [[]] }], ...extra })

const texto = (l) => `${l.rotulo ? `${l.rotulo} ` : ''}${l.partes.map((p) => p.texto).join(' ')}`

test('caderno: séries iguais de um bloco — tudo numa linha só, a/c no fim', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, intervaloSeries: 120 }))
  assert.equal(c.marca, null)
  assert.deepEqual({ ...c.esquerda, modo: c.esquerda.modo.replace(/\(\d+/, '(N') }, { quantidade: '3 x 8 x 50', nado: 'CR', modo: 'A1 (N")', material: 'NAD', intervalo: "c/2'" })
  assert.match(c.saida, /^a\/c /)
  assert.equal(c.frase, "3 séries de 8 repetições de 50 m crawl, com 2' de descanso entre as séries.")
})

test('caderno: mesmo bloco e só o material mudando → a CHAVE, uma série por linha, a/c no fim uma vez', () => {
  const porSerie = (n) => Array.from({ length: n }, (_, k) => [k === 0 ? [] : k === 1 ? ['pe_de_pato'] : ['palmar', 'pe_de_pato']])
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, blocos: [bloco({ repeticoes: 10 })], intervaloSeries: 120, variacoes: [{ porSerie: porSerie(3) }] }))
  assert.equal(c.marca, 'chave')
  assert.equal(c.esquerda.quantidade, '3 x 10 x 50')
  assert.match(c.esquerda.modo, /^A1 \(/)
  assert.deepEqual(c.linhas.map(texto), ['1ª série: NAD', '2ª série: c/PÉ', '3ª série: c/PÉ + PALM'])
  assert.ok(c.saida && c.linhas.every((l) => !l.saida))
  assert.equal(c.colunas, null)
})

test('caderno: blocos de volumes diferentes com material mudando por série → colunas (até 4), a/c no fim da linha', () => {
  const blocos = [bloco({ repeticoes: 1, distancia: 200 }), bloco({ repeticoes: 4 })]
  const porSerie = [[['pe_de_pato'], []], [[], ['palmar']], [['palmar'], ['pe_de_pato']]]
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, blocos, variacoes: [{ porSerie }] }))
  assert.deepEqual(c.colunas, ['1ª', '2ª', '3ª'])
  assert.deepEqual(c.linhas[0].celulas, ['c/PÉ', 'NAD', 'c/PALM'])
  assert.ok(c.linhas.every((l) => l.saida.startsWith('a/c')))
})

test('caderno: pirâmide — a chave, um bloco por linha; "1x" sozinho à esquerda, o material em cada linha (usuário, 2026-12-06)', () => {
  const blocos = [400, 200, 100].map((d, i) => bloco({ repeticoes: 2 ** i, distancia: d }))
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos, variacoes: [{ equipamentos: blocos.map(() => ['pe_de_pato']) }] }))
  assert.equal(c.marca, 'chave')
  assert.equal(c.esquerda.quantidade, '1x')
  assert.equal(c.esquerda.material, null)
  assert.equal(c.linhas.length, 3)
  assert.ok(c.linhas.every((l) => texto(l).includes('c/PÉ') && l.saida))
})

test('caderno: cada repetição diferente de todas → a SETA; repetindo algo → a chave com 1x; descrições com letra menor', () => {
  const alterna = ['POS', 'NEG', 'sai/che', 'virada'].map((modo) => ({ modo, nado: 'crawl' }))
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 4, blocos: [bloco({ repeticoes: 4, alterna })] }))
  assert.equal(c.marca, 'seta') // cada repetição diferente de todas → a seta
  assert.deepEqual(c.linhas.map(texto), ['1x POS', '1x NEG', '1x sai/che', '1x Virada'])
  assert.ok(c.linhas.every((l) => l.partes[0].menor))
})

test('caderno: repetições iguais seguidas juntam ("2x c/PÉ + PALM", "2x c/PALM")', () => {
  const porRepeticao = { 0: [['palmar', 'pe_de_pato'], ['palmar', 'pe_de_pato'], ['palmar'], ['palmar']] }
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 4 })], variacoes: [{ equipamentos: [[]], porRepeticao }] }))
  assert.deepEqual(c.linhas.map(texto), ['2x c/PÉ + PALM', '2x c/PALM'])
  assert.equal(c.marca, 'chave')
  const todas = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 2 })], variacoes: [{ equipamentos: [[]], porRepeticao: { 0: [['palmar'], []] } }] }))
  assert.deepEqual(todas.linhas.map(texto), ['1x c/PALM', '1x NAD'])
  assert.equal(todas.marca, 'seta')
  // alternado (não seguido): não junta
  const alternado = { 0: [['palmar'], [], ['palmar'], []] }
  const alt = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 4 })], variacoes: [{ equipamentos: [[]], porRepeticao: alternado }] }))
  assert.deepEqual(alt.linhas.map(texto), ['1x c/PALM', '1x NAD', '1x c/PALM', '1x NAD'])
  assert.equal(alt.marca, 'chave')
})

test('caderno: AC com tempo, tempo em faixa, sem teste = descanso', () => {
  const a = atleta()
  assert.match(cadernoDaSerie(rules, a, serie({ blocos: [bloco({ modo: '10 AC' })] })).esquerda.modo, /^10 AC \(\d+"\)$/)
  assert.equal(cadernoDaSerie(rules, a, serie({ blocos: [bloco({ modo: 'NEG' })] })).esquerda.modo, 'NEG')
  const f = cadernoDaSerie(rules, a, serie({ blocos: [bloco({ repeticoes: 6, distancia: 150, modo: 'A2', faixa: 30 })] }))
  assert.match(f.esquerda.modo, /^A2 \(\d'\d\d" a \d'\d\d"\)$/)
  const semTempo = cadernoDaSerie(rules, atleta({ time400: null }), serie())
  assert.equal(semTempo.esquerda.modo, 'A1')
  assert.match(semTempo.saida, /de descanso$/)
})

test('caderno: toda a biblioteca real vira caderno sem buracos', () => {
  const a = atleta()
  for (const s of biblioteca) {
    const c = JSON.stringify(cadernoDaSerie(rules, a, s, 0))
    assert.ok(!/undefined|NaN/.test(c), `série ${s.id}`)
  }
})

test('saída de cima: marcação do bloco (combina com o modo, ex.: RP); o modo antigo vira a marcação', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ modo: 'RP', deCima: true })] }))
  assert.match(JSON.stringify(c), /saída de cima/)
  assert.match(JSON.stringify(c), /RP/)
  const base = { partes: ['principal'], tipo: 'velocidade', objetivos: ['treino'], vezes: 1, variacoes: [{ equipamentos: [[]] }] }
  const antigo = validarSerie({ ...base, blocos: [{ repeticoes: 4, distancia: 50, modo: 'saida_acima', nado: 'crawl' }] })
  assert.deepEqual([antigo.serie.blocos[0].modo, antigo.serie.blocos[0].deCima], ['', true])
  const as2 = validarSerie({ ...base, blocos: [{ repeticoes: 4, distancia: 50, modo: 'RP', nado: 'crawl', doMeio: true, deCima: true }] })
  assert.ok(as2.erros.some((e) => /saída de cima/.test(e)))
})

test('perna sem material: PR (não NAD); alternando nados, a frase diz os dois', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 8, distancia: 25, modo: 'A2', como: 'perna', alterna: [{ nado: 'crawl', modo: 'A2' }, { nado: 'costas', modo: 'A2' }] })] }))
  assert.equal(c.esquerda.material, 'PR')
  assert.doesNotMatch(JSON.stringify(c), /NAD/)
  assert.match(c.frase, /perna de crawl e costas, alternando/)
  assert.equal(cadernoDaSerie(rules, atleta(), serie()).esquerda.material, 'NAD')
})

test('material igual em todos os blocos de cada série → 2ª chave depois da metragem, uma série por linha', () => {
  const blocos = [bloco({ repeticoes: 1, distancia: 50 }), bloco({ repeticoes: 2, distancia: 25 })]
  const porSerie = [[[], []], [['pe_de_pato'], ['pe_de_pato']], [['palmar'], ['palmar']]]
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, blocos, variacoes: [{ porSerie }] }))
  assert.equal(c.colunas, null)
  assert.deepEqual(c.porSerie.map(texto), ['1ª série: NAD', '2ª série: c/PÉ', '3ª série: c/PALM'])
  assert.equal(c.linhas.length, 2)
})

test('alternando: o modo igual sai da chave; 1 repetição só não abre chave; aquecimento sem tempos', () => {
  const perna = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 6, distancia: 25, modo: 'A2', como: 'perna', alterna: [{ nado: 'crawl', modo: 'A2' }, { nado: 'costas', modo: 'A2' }] })] }))
  assert.match(perna.esquerda.modo, /^A2/)
  assert.deepEqual(perna.linhas.map(texto), ['1x CR', '1x CO'])
  const um = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 1, distancia: 200, alterna: [{ nado: 'crawl', modo: '' }, { nado: 'costas', modo: '' }] })] }))
  assert.equal(um.marca, null)
  assert.equal(um.esquerda.nado, 'CR')
  const aq = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 1, distancia: 200 })] }), 0, { semTempos: true })
  assert.equal(aq.saida, null)
  assert.equal(aq.esquerda.modo, 'A1')
})

test('ritmo pelo tipo: velocidade de 50/100/200 pelo teste da distância com degrau; aeróbica e 25 m pelo 400', () => {
  const a = atleta({ ritmoDaVelocidade: { melhores: { 50: 30, 100: 65, 200: 140 }, pcts: [70, 75, 80] } })
  const tempoDe = (tipo, distancia, modo) => cadernoDaSerie(rules, a, serie({ tipo, blocos: [bloco({ repeticoes: 4, distancia, modo })] })).esquerda.modo
  assert.equal(tempoDe('velocidade', 50, 'A3'), 'A3 (36")') // 30 × 1,20
  assert.equal(tempoDe('velocidade', 100, 'A1'), "A1 (1'25\")") // 65 × 1,30 = 84,5
  assert.notEqual(tempoDe('aerobica', 50, 'A3'), 'A3 (36")')
  assert.equal(tempoDe('resistencia', 50, 'A3'), tempoDe('aerobica', 50, 'A3'))
  assert.equal(tempoDe('velocidade', 25, 'A3'), tempoDe('aerobica', 25, 'A3'))
  assert.equal(tempoDe('velocidade', 50, '10 AC'), tempoDe('aerobica', 50, '10 AC')) // o AC não muda
})

test('velocidade com "intervalo do a/c" (usuário, 2026-12-06): o intervalo escrito é o a/c do crawl', async () => {
  const { intervaloDoACada, saidaDoBloco } = await import('./tempo.js')
  const a = atleta({ level: 'avancado', subnivel: 'avancado2', strokes: ['crawl', 'costas', 'peito', 'borboleta'], bestStroke: 'peito', secondStroke: 'borboleta', time400: { hundredths: 30000 } })
  const s = serie({ tipo: 'velocidade', vezes: 3, intervaloSeriesACada: true, nadosPorSerie: [['crawl'], ['melhor_estilo'], ['segundo_estilo']],
    blocos: [bloco({ repeticoes: 4, distancia: 25, modo: 'A3' })] })
  const crawl = saidaDoBloco(rules, { ...a, serieDeVelocidade: true }, s.blocos[0]).saida
  assert.equal(intervaloDoACada(rules, { ...a, serieDeVelocidade: true }, s), crawl)
  const c = cadernoDaSerie(rules, a, s)
  assert.ok(!JSON.stringify(c).includes('intervalo do a/c'))
  assert.equal(c.esquerda.intervalo, `c/${crawl}"`)
})

test('caderno: só "1x" à esquerda — o nado vai em cada linha (usuário, 2026-12-06)', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ blocos: [bloco({ repeticoes: 1, distancia: 200 }), bloco({ repeticoes: 4 }), bloco({ repeticoes: 2, distancia: 100 })] }))
  assert.equal(c.esquerda.quantidade, '1x')
  assert.equal(c.esquerda.nado, null)
  assert.ok(c.linhas.filter((l) => !l.nota).every((l) => /\bCR\b/.test(texto(l))), c.linhas.map(texto).join(' | '))
})

test('caderno: nado mudando por série → uma chave só; bloco e modo, a 1ª e a 2ª série lado a lado, o a/c no fim (usuário, 2026-12-06)', () => {
  const s = serie({ vezes: 2, intervaloSeries: 120, blocos: [bloco({ repeticoes: 1, distancia: 200 }), bloco({ repeticoes: 4 })], nadosPorSerie: [['medley', 'crawl'], ['crawl', 'medley']] })
  const c = cadernoDaSerie(rules, atleta({ strokes: ['crawl', 'costas', 'peito', 'borboleta'] }), s)
  assert.equal(c.esquerda.quantidade, '2x')
  assert.deepEqual(c.colunas, ['1ª', '2ª'])
  assert.deepEqual(c.linhas.map((l) => l.partes[0].texto), ['1 x 200', '4 x 50'])
  assert.deepEqual(c.linhas.map((l) => l.celulas), [['MD NAD', 'CR NAD'], ['CR NAD', 'MD NAD']])
  // (a/c diferente por estilo: os dois, na ordem das séries)
  assert.match(c.linhas[0].saida, /^a\/c \S+ \/ \S+$/)
})

test('caderno: nado mudando por série — o Simples tem uma série por linha, com os blocos embaixo (usuário, 2026-12-06)', () => {
  const s = serie({ vezes: 2, intervaloSeries: 120, blocos: [bloco({ repeticoes: 1, distancia: 200 }), bloco({ repeticoes: 4 })], nadosPorSerie: [['medley', 'crawl'], ['crawl', 'medley']] })
  const c = cadernoDaSerie(rules, atleta({ strokes: ['crawl', 'costas', 'peito', 'borboleta'] }), s)
  assert.deepEqual(c.simples.linhas.map((l) => l.rotulo), ['1ª série:', '2ª série:'])
  assert.deepEqual(c.simples.linhas[0].blocos.map(texto), [c.simples.linhas[0].blocos[0].partes.map((p) => p.texto).join(' '), c.simples.linhas[0].blocos[1].partes.map((p) => p.texto).join(' ')])
  assert.match(texto(c.simples.linhas[0].blocos[0]), /^1 x 200 MD/)
})

test('caderno: o relógio de saída vem pronto — séries, repetições e a saída de cada uma (usuário, 2026-12-06)', () => {
  const c = cadernoDaSerie(rules, atleta(), serie({ vezes: 3, intervaloSeries: 120, blocos: [bloco({ repeticoes: 4 })] }))
  assert.equal(c.relogio.intervalo, 120)
  assert.equal(c.relogio.series.length, 3)
  const r = c.relogio.series[0][0]
  assert.equal(r.repeticoes, 4)
  assert.ok(r.segundos > 0)
  assert.ok(['saida', 'descanso'].includes(r.modo))
  // o tempo do tiro (laranja no relógio), menor que a saída
  if (r.modo === 'saida') assert.ok(r.alvo > 0 && r.alvo < r.segundos)
})
