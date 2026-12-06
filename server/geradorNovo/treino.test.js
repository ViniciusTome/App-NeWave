import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { loadLibrary } from '../series/index.js'
import { generateTrainings, refreshTimes, rescaleTraining } from '../generator.js'
import { geradorNovoLigado, intensidadeDoModo, temA3, usosDoHistorico, VELOCISTA } from './treino.js'

const rules = loadRules()
const library = loadLibrary()
const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const lcg = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const atleta = (extra = {}) => ({
  swimmingSince: 'mais_5a', recentBreak: 'nao', strokes: ['crawl', 'costas'], trainingDays: [1, 3, 5], poolLength: 25,
  equipment: ['palmar', 'pe_de_pato', 'pull_buoy', 'prancha', 'paraquedas'], injuries: '', bestStroke: 'costas',
  time400: { hundredths: 36000, source: 'teste' }, modalidade: 'piscina_25', level: 'intermediario', subnivel: 'intermediario2',
  continuousDistance: 'mais_2000', sessionMinutes: 60, objetivo: 'competir', ...extra,
})
const gerar = (athlete, extra = {}) => {
  process.env.GERADOR_NOVO = '1'
  try {
    return generateTrainings({
      rules, library, athlete, today: '2026-12-07', random: lcg(), bibliotecaNova: biblioteca,
      periodizacao: { inicio: '2026-12-07', fim: '2027-03-01', semProva: !athlete.prova, provas: [], numeroInicial: 1 }, ...extra,
    })
  } finally {
    delete process.env.GERADOR_NOVO
  }
}
const prova = (distancia) => ({ distancia, estilo: 'crawl', metaCentesimos: distancia * 60, modalidade: 'piscina_25' })

test('chave: regras.geradorNovo.ligado, e GERADOR_NOVO=1/0 manda mais', () => {
  assert.equal(geradorNovoLigado({ geradorNovo: { ligado: false } }, {}), false)
  assert.equal(geradorNovoLigado({ geradorNovo: { ligado: true } }, {}), true)
  assert.equal(geradorNovoLigado({ geradorNovo: { ligado: true } }, { GERADOR_NOVO: '0' }), false)
  assert.equal(geradorNovoLigado({}, { GERADOR_NOVO: '1' }), true)
  // desligada (o padrão do app): o gerador atual, sem card do caderno
  const atual = generateTrainings({ rules, library, athlete: atleta(), today: '2026-12-07', random: lcg(), bibliotecaNova: biblioteca, dias: 7 })
  assert.ok(atual.every((t) => !t.plano.geradorNovo && t.partes.every((p) => !p.caderno)))
})

test('ligada: as partes vêm da biblioteca nova, com o card do caderno e a montagem no plano', () => {
  const treinos = gerar(atleta({ prova: prova(200), provas: [prova(200)] }))
  assert.ok(treinos.length > 20)
  for (const t of treinos.filter((x) => x.plano.geradorNovo)) {
    const principais = t.partes.filter((p) => p.parte === 'principal' && !p.balizadora)
    assert.ok(principais.length >= 1 || t.plano.balizadora, t.date)
    for (const p of principais) {
      assert.match(p.serieId, /^nova:\d+$/)
      assert.ok((p.caderno?.linhas?.length || p.caderno?.esquerda) && p.metros > 0 && p.minutos > 0)
    }
    assert.ok(t.plano.montagem.some((m) => m?.novo))
  }
  // Acumulação > Transição > Realização (metros médios)
  const media = (f) => { const l = treinos.filter((t) => t.plano.fase === f); return l.reduce((s, t) => s + t.metros, 0) / l.length }
  assert.ok(media('acumulacao') > media('transicao') && media('transicao') > media('realizacao'))
  // usos do histórico: o que já foi feito entra na espera
  assert.deepEqual(usosDoHistorico([{ date: '2026-12-01', plan: { montagem: [null, { novo: true, id: 9, variacao: 1 }] } }]), [{ id: 9, data: '2026-12-01', variacao: 1 }])
})

test('quem compete só 50/100: aquecimento, técnica, complemento, série principal 1 e 2, sem perna, com teto', () => {
  for (const [dist, teto] of [[50, VELOCISTA.tetoSo50], [100, VELOCISTA.tetoCom100]]) {
    const treinos = gerar(atleta({ level: 'avancado', subnivel: 'avancado1', sessionMinutes: 90, prova: prova(dist), provas: [prova(dist)] }))
    // (a série balizadora troca a principal por 4 x 100: fica de fora da conta)
    for (const t of treinos.filter((x) => x.plano.geradorNovo && !x.plano.balizadora)) {
      assert.ok(t.metros <= teto, `${dist}: ${t.metros}`)
      assert.ok(!t.partes.some((p) => ['perna', 'soltura', 'solto'].includes(p.parte)))
      const principais = t.partes.filter((p) => p.parte === 'principal')
      if (principais.length === 2) assert.deepEqual(principais.map((p) => p.titulo), ['Série principal 1', 'Série principal 2'])
    }
  }
})

test('intensidade dos modos e séries com A3 (para a recuperação)', () => {
  assert.equal(intensidadeDoModo('forte'), 'A3')
  assert.equal(intensidadeDoModo('RP'), 'A3')
  assert.equal(intensidadeDoModo('20 AC'), 'A2')
  assert.equal(intensidadeDoModo(''), 'A1')
  assert.equal(temA3({ blocos: [{ modo: 'A1', alterna: [{ modo: 'A3' }] }] }), true)
})

test('tempo novo refaz o card; outra carga corta (ou volta) a série principal', () => {
  const [t] = gerar(atleta({ prova: prova(200), provas: [prova(200)] }), { dias: 2, periodizacao: null })
  const i = t.partes.findIndex((p) => p.parte === 'principal')
  const mais = refreshTimes(rules, atleta({ time400: { hundredths: 30000 } }), t)
  assert.notDeepEqual(mais[i].caderno, t.partes[i].caderno)
  const menor = rescaleTraining(rules, atleta(), t, 0.6)
  assert.ok(menor.partes[i].metros < t.partes[i].metros)
  assert.ok(menor.plano.montagem[i].novo)
})
