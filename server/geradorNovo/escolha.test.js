import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ajustarModosAoAlvo, candidatas, chaveDeGemea, metrosPorModo, pesoDaDistribuicao, materialNosLongos, contextoDaEscolha, escolherSerie, escolherVariacao, espera, nadaOsNados, pesoBase, PESOS, temAC } from './escolha.js'

const biblioteca = JSON.parse(readFileSync(new URL('../series/biblioteca-nova.json', import.meta.url)))
const ctx = (extra = {}) => ({
  objetivo: 'treino', subnivel: 'intermediario2', fase: 'transicao', primeiraTransicaoFeita: true, compete: true,
  provas: ['200'], strokes: ['crawl', 'costas'], secondStroke: null, worstStroke: null, estiloDaProva: null,
  equipment: ['pe_de_pato', 'palmar', 'pull_buoy', 'prancha', 'snorkel', 'paraquedas'], data: '2026-12-09', ...extra,
})
const bloco = (extra = {}) => ({ repeticoes: 6, distancia: 150, tempo: null, modo: 'A2', nado: 'crawl', como: 'nadando', ...extra })
const serie = (id, extra = {}) => ({
  id, ativa: true, objetivos: ['treino'], partes: ['principal'], fases: [], provas: [], niveis: [], outrosPublicos: [], tipo: 'aerobica',
  vezes: 1, blocos: [bloco()], variacoes: [{ equipamentos: [[]] }], ...extra,
})

test('escolha: nível marcado de outro subnível nunca entra; do subnível tem o dobro de peso', () => {
  assert.equal(pesoBase(serie(1, { niveis: ['iniciante1'] }), 'principal', ctx()), 0)
  assert.equal(pesoBase(serie(1, { niveis: ['intermediario2'] }), 'principal', ctx()), PESOS.semFase * PESOS.doNivel)
  assert.equal(pesoBase(serie(1), 'principal', ctx()), PESOS.semFase)
  // outro público serve
  assert.ok(pesoBase(serie(1, { niveis: ['iniciante1'], outrosPublicos: [{ fases: [], niveis: ['intermediario2'], provas: [] }] }), 'principal', ctx()) > 0)
})

test('escolha: fases (Realização: as dela e as sem fase; só Acumulação na Transição: com peso menor)', () => {
  assert.equal(pesoBase(serie(1, { fases: ['transicao'] }), 'principal', ctx()), PESOS.marcadaParaFase)
  assert.equal(pesoBase(serie(1), 'principal', ctx({ fase: 'realizacao' })), PESOS.semFase)
  assert.equal(pesoBase(serie(1, { fases: ['transicao'] }), 'principal', ctx({ fase: 'realizacao' })), 0)
  assert.equal(pesoBase(serie(1, { fases: ['realizacao'] }), 'principal', ctx({ fase: 'realizacao' })), PESOS.marcadaParaFase)
  assert.equal(pesoBase(serie(1, { fases: ['acumulacao'] }), 'principal', ctx()), PESOS.soAcumulacaoAerobica)
  assert.equal(pesoBase(serie(1, { fases: ['acumulacao'] }), 'principal', ctx({ diaLeve: true })), PESOS.soAcumulacaoAerobicaDiaLeve)
  assert.equal(pesoBase(serie(1, { fases: ['acumulacao'], tipo: 'resistencia' }), 'principal', ctx()), PESOS.soAcumulacaoResistencia * PESOS.resistenciaNaTransicao)
  assert.equal(pesoBase(serie(1, { fases: ['acumulacao'], tipo: 'velocidade' }), 'principal', ctx()), PESOS.soAcumulacaoOutras)
  assert.ok(PESOS.soAcumulacaoOutras < PESOS.marcadaParaFase)
  assert.equal(pesoBase(serie(1, { fases: ['transicao'] }), 'principal', ctx({ fase: 'acumulacao' })), 0)
})

test('escolha: prova da série e resistência com prioridade na Transição para quem compete', () => {
  assert.equal(pesoBase(serie(1, { provas: ['50', '100'] }), 'principal', ctx()), 0)
  assert.ok(pesoBase(serie(1, { provas: ['50', '100'] }), 'principal', ctx({ compete: false, provas: [] })) > 0)
  const r = serie(1, { tipo: 'resistencia', fases: ['transicao'] })
  assert.equal(pesoBase(r, 'principal', ctx()), PESOS.marcadaParaFase * PESOS.resistenciaNaTransicao)
  assert.equal(pesoBase(r, 'principal', ctx({ compete: false, provas: [] })), PESOS.marcadaParaFase)
})

test('escolha: AC só depois da 1ª Transição; Iniciante 1/2 e Intermediário 1 só se competem em 50 ou 100', () => {
  const ac = serie(1, { blocos: [bloco({ modo: '10 AC' })] })
  assert.ok(temAC(ac))
  assert.equal(pesoBase(ac, 'principal', ctx({ fase: 'acumulacao', primeiraTransicaoFeita: false })), 0)
  assert.ok(pesoBase(ac, 'principal', ctx()) > 0)
  assert.equal(pesoBase(ac, 'principal', ctx({ subnivel: 'iniciante2' })), 0)
  assert.ok(pesoBase(ac, 'principal', ctx({ subnivel: 'iniciante2', provas: ['50'] })) > 0)
  // AC dentro de alternância ou trecho também conta
  assert.ok(temAC(serie(1, { blocos: [bloco({ alterna: [{ modo: '5 AC', nado: 'crawl' }, { modo: 'NEG', nado: 'crawl' }] })] })))
  // 1ª Acumulação: aeróbica com mais peso
  assert.equal(pesoBase(serie(1), 'principal', ctx({ fase: 'acumulacao', primeiraTransicaoFeita: false })), PESOS.semFase * PESOS.aerobicaNaPrimeiraAcumulacao)
})

test('escolha: estilos escritos só para quem nada (vários estilos ou medley: só quem nada os 4)', () => {
  const varios = serie(1, { blocos: [bloco({ trechos: [{ metros: 50, modo: '', nado: 'borboleta' }, { metros: 25, modo: '', nado: 'costas' }] })] })
  assert.equal(nadaOsNados(varios, ctx()), false)
  assert.equal(nadaOsNados(varios, ctx({ strokes: ['crawl', 'costas', 'peito', 'borboleta'] })), true)
  assert.equal(nadaOsNados(serie(1, { blocos: [bloco({ nado: 'costas' })] }), ctx()), true)
  assert.equal(nadaOsNados(serie(1, { blocos: [bloco({ nado: 'peito' })] }), ctx()), false)
  assert.equal(nadaOsNados(serie(1, { blocos: [bloco({ nado: 'segundo_estilo' })] }), ctx()), false)
  assert.equal(nadaOsNados(serie(1, { blocos: [bloco({ nado: 'melhor_estilo' })] }), ctx({ strokes: ['crawl'] })), false)
})

test('escolha: material — só variações que o atleta pode fazer (paraquedas: o kit tem os 3 tamanhos)', () => {
  const s = serie(1, { variacoes: [{ equipamentos: [['paraquedas_g']] }, { equipamentos: [['elastico']] }] })
  assert.ok(pesoBase(s, 'principal', ctx()) > 0)
  assert.equal(escolherVariacao(s, ctx()), 0)
  assert.equal(pesoBase(s, 'principal', ctx({ equipment: [] })), 0)
  // sem material ganha peso na Realização
  const duas = serie(2, { variacoes: [{ equipamentos: [['pe_de_pato']] }, { equipamentos: [[]] }] })
  let semMaterial = 0
  let r = 0
  const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < 2000; i++) if (escolherVariacao(duas, ctx({ fase: 'realizacao' }), [], random) === 1) semMaterial++
  assert.ok(semMaterial > 1300, String(semMaterial)) // ~75% (3 contra 1)
  // série + variação usada na periodização: a outra variação primeiro
  assert.equal(escolherVariacao(duas, ctx(), [{ variacao: 1 }]), 0)
})

test('escolha: espera de 4 semanas, gêmea em outro nado com peso 1 por 2 semanas, nunca na mesma semana', () => {
  const crawl = serie(1)
  const costas = serie(2, { blocos: [bloco({ nado: 'costas' })] })
  assert.equal(chaveDeGemea(crawl), chaveDeGemea(costas))
  const porId = new Map([[1, crawl], [2, costas]])
  const c = ctx({ data: '2026-12-09' }) // quarta
  assert.equal(espera(crawl, 'principal', c, [{ id: 1, data: '2026-12-07' }], porId).fora, true) // mesma semana
  assert.equal(espera(crawl, 'principal', c, [{ id: 1, data: '2026-11-25' }], porId).fora, true) // 14 dias
  assert.deepEqual(espera(crawl, 'principal', c, [{ id: 1, data: '2026-11-04' }], porId), { fora: false, peso: PESOS.depoisDaEspera }) // 35 dias
  assert.equal(espera(costas, 'principal', c, [{ id: 1, data: '2026-12-07' }], porId).fora, true) // gêmea, mesma semana
  assert.deepEqual(espera(costas, 'principal', c, [{ id: 1, data: '2026-12-02' }], porId), { fora: false, peso: PESOS.gemea }) // semana seguinte
  assert.deepEqual(espera(costas, 'principal', c, [{ id: 1, data: '2026-11-18' }], porId), { fora: false, peso: null }) // 21 dias: normal
  // aquecimento: sem espera
  assert.deepEqual(espera(crawl, 'aquecimento', c, [{ id: 1, data: '2026-12-08' }], porId), { fora: false, peso: null })
  // todas na espera: a que esperou mais
  const outra = serie(3, { blocos: [bloco({ repeticoes: 8 })] })
  const r = escolherSerie([crawl, outra], 'principal', c, [{ id: 1, data: '2026-11-30' }, { id: 3, data: '2026-12-07' }])
  assert.equal(r.serie.id, 1)
})

test('escolha com a biblioteca real: cada subnível e fase tem séries principais', () => {
  const niveis = ['iniciante1', 'iniciante2', 'intermediario1', 'intermediario2', 'intermediario3', 'avancado1', 'avancado2', 'elite']
  for (const subnivel of niveis) {
    for (const [fase, primeiraTransicaoFeita] of [['acumulacao', false], ['transicao', true], ['realizacao', true]]) {
      const c = contextoDaEscolha({ subnivel, strokes: ['crawl', 'costas'], equipment: ['pe_de_pato', 'palmar', 'pull_buoy'], provas: [{ distancia: 200, estilo: 'livre' }] }, { fase, primeiraTransicaoFeita, data: '2026-12-09' })
      const lista = candidatas(biblioteca, 'principal', c)
      assert.ok(lista.length > 0, `${subnivel} ${fase}`)
      assert.ok(lista.every((x) => !x.serie.niveis.length || x.serie.niveis.includes(subnivel) || x.serie.outrosPublicos.some((p) => p.niveis.includes(subnivel))))
    }
  }
})

test('gerador atual: Iniciante 1/2 e Intermediário 1 sem AC, a não ser que compitam em 50 ou 100', async () => {
  const { semACPeloNivel } = await import('../generator.js')
  assert.equal(semACPeloNivel({ subnivel: 'iniciante2', provas: [{ distancia: 200 }] }), true)
  assert.equal(semACPeloNivel({ subnivel: 'intermediario1', provas: [] }), true)
  assert.equal(semACPeloNivel({ subnivel: 'iniciante1', provas: [{ distancia: 200 }, { distancia: 50 }] }), false)
  assert.equal(semACPeloNivel({ subnivel: 'intermediario2', provas: [] }), false)
})

test('escolha: repetição no máximo o dobro do que o atleta nada sem parar; passando, de preferência com material', () => {
  const c = ctx({ semPararAte: 50 })
  assert.equal(pesoBase(serie(1, { blocos: [bloco({ repeticoes: 10, distancia: 200 })] }), 'principal', c), 0)
  assert.ok(pesoBase(serie(1, { blocos: [bloco({ repeticoes: 10, distancia: 100 })] }), 'principal', c) > 0)
  // 100 sem material possível: peso 1/3; com a opção de material: peso cheio
  const sem = serie(1, { blocos: [bloco({ repeticoes: 10, distancia: 100 })] })
  const com = serie(2, { blocos: [bloco({ repeticoes: 10, distancia: 100 })], variacoes: [{ equipamentos: [[]] }, { equipamentos: [['pe_de_pato']] }] })
  assert.equal(pesoBase(sem, 'principal', c), PESOS.semFase / PESOS.comMaterialAcimaDoSemParar)
  assert.equal(pesoBase(com, 'principal', c), PESOS.semFase)
  assert.ok(materialNosLongos(com, com.variacoes[1], 50) && !materialNosLongos(com, com.variacoes[0], 50))
  let r = 1
  const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280)
  let comPe = 0
  for (let i = 0; i < 2000; i++) if (escolherVariacao(com, c, [], random) === 1) comPe++
  assert.ok(comPe > 1150, String(comPe)) // 3 contra 1,75 (Transição) ≈ 63%
  // sem a distância sem parar (não informada): sem a regra
  assert.ok(pesoBase(serie(1, { blocos: [bloco({ repeticoes: 2, distancia: 800 })] }), 'principal', ctx({ semPararAte: null })) > 0)
})

test('distribuição do A1/A2/A3 (pendência 18): peso pela proporção alvo e ajuste do modo', () => {
  const b = (modo, extra = {}) => ({ repeticoes: 4, distancia: 100, tempo: null, modo, nado: 'crawl', alterna: null, trechos: null, ...extra })
  const serieDe = (...blocos) => ({ id: 1, vezes: 1, blocos })
  assert.deepEqual(metrosPorModo(serieDe(b(''), b('A2'), b('forte'))), { A1: 400, A2: 400, A3: 0, outros: 400 })
  const ctx = { fase: 'transicao', alvoDosModos: { A1: 0.5, A2: 0.3, A3: 0.2 } }
  // A fase até aqui só com A1: as séries com A2/A3 ganham peso; outra só A1 perde
  const usos = [{ parte: 'principal', fase: 'transicao', modos: { A1: 2000, A2: 0, A3: 0, outros: 0 } }]
  assert.equal(pesoDaDistribuicao(serieDe(b('A2'), b('A3')), ctx, usos), PESOS.limitesDaDistribuicao[1])
  assert.ok(pesoDaDistribuicao(serieDe(b('A1')), ctx, usos) <= 1)
  const meio = [{ parte: 'principal', fase: 'transicao', modos: { A1: 500, A2: 300, A3: 200, outros: 0 } }]
  assert.ok(pesoDaDistribuicao(serieDe(b('A3'), b('A3'), b('A3'), b('A3')), ctx, meio) < 1, 'afasta do alvo: perde')
  assert.equal(pesoDaDistribuicao(serieDe(b('A1')), { fase: 'transicao' }, usos), 1, 'sem alvo: peso 1')
  // (usos de outra fase não contam)
  assert.equal(pesoDaDistribuicao(serieDe(b('A2')), ctx, [{ ...usos[0], fase: 'acumulacao' }]), pesoDaDistribuicao(serieDe(b('A2')), ctx, []))
  // Ajuste: com a fase só em A1, blocos sobem um degrau; sem A3 no dia, nada vira A3
  const ajustada = ajustarModosAoAlvo(serieDe(b(''), b(''), b('')), ctx, usos)
  const modos = ajustada.blocos.map((x) => x.modo)
  assert.ok(modos.includes('A2'), modos.join())
  assert.ok(!ajustarModosAoAlvo(serieDe(b(''), b('A2'), b('A2')), ctx, usos, { semA3: true }).blocos.some((x) => x.modo === 'A3'))
  // Blocos com tempo, forte ou alternância de modos diferentes não mudam; alternância no mesmo modo muda junto
  const fixa = serieDe(b('forte'), b('', { tempo: 60 }), b('', { alterna: [{ modo: '' }, { modo: 'A2' }] }))
  assert.deepEqual(ajustarModosAoAlvo(fixa, ctx, usos), fixa)
  const junto = ajustarModosAoAlvo(serieDe(b('', { alterna: [{ modo: '', nado: 'crawl' }, { modo: '', nado: 'costas' }] })), ctx, usos)
  assert.deepEqual(junto.blocos[0].alterna.map((x) => x.modo), [junto.blocos[0].modo, junto.blocos[0].modo])
  assert.notEqual(junto.blocos[0].modo, '')
  // Já no alvo: não muda
  const noAlvo = [{ parte: 'principal', fase: 'transicao', modos: { A1: 500, A2: 300, A3: 200, outros: 0 } }]
  const s = serieDe(b('A1'), b('A1'), b('A2'))
  assert.ok(ajustarModosAoAlvo(s, ctx, noAlvo).blocos.filter((x, i) => x.modo !== s.blocos[i].modo).length <= 1)
})

test('espera: todas na espera -> volta a que está há mais tempo sem sair (pelo último uso)', () => {
  const ctx = contextoDaEscolha({ level: 'intermediario', subnivel: 'intermediario2', strokes: ['crawl'], equipment: [], continuousDistance: 'mais_2000', sessionMinutes: 60 }, { fase: 'acumulacao', data: '2026-12-10' })
  const serie = (id) => ({ id, ativa: true, objetivos: ['treino'], partes: ['principal'], fases: [], provas: [], niveis: [], outrosPublicos: [], tipo: 'aerobica', vezes: 1, blocos: [{ repeticoes: 4, distancia: 100, modo: '', nado: 'crawl' }], variacoes: [{ equipamentos: [[]] }] })
  // A série 1 saiu há muito tempo e também ontem; a 2 saiu há 10 dias: volta a 2
  const usos = [{ id: 1, data: '2026-11-01' }, { id: 2, data: '2026-11-30' }, { id: 1, data: '2026-12-09' }]
  for (let i = 0; i < 5; i++) assert.equal(escolherSerie([serie(1), serie(2)], 'principal', ctx, usos).serie.id, 2)
})
