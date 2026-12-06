import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { loadRules } from '../series/regras.js'
import { loadLibrary } from '../series/index.js'
import { applyFocus, generateTrainings, lightenTraining, prepareAthlete, refreshTimes, rescaleTraining, restoreIntensities } from '../generator.js'
import { comPeDePatoNaPrincipal, desafioNaSerie, geradorNovoLigado, intensidadeDoModo, modosAbaixo, repeticoesDivididas, temA3, usosDoHistorico, variacaoPermitida, VELOCISTA } from './treino.js'
import { saidaDoBloco } from './tempo.js'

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
  assert.equal(rules.geradorNovo.ligado, true) // ligada no app desde a v0.7.2 (usuário, 2026-12-06)
  // desligada: o gerador atual, sem card do caderno
  const atual = generateTrainings({ rules: { ...rules, geradorNovo: { ligado: false } }, library, athlete: atleta(), today: '2026-12-07', random: lcg(), bibliotecaNova: biblioteca, dias: 7 })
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
  assert.deepEqual(usosDoHistorico([{ date: '2026-12-01', plan: { montagem: [null, { novo: true, id: 9, variacao: 1 }] } }]), [{ id: 9, data: '2026-12-01', variacao: 1, fase: null, parte: undefined }])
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

const blocoN = (extra = {}) => ({ repeticoes: 4, distancia: 100, tempo: null, modo: 'A2', nado: 'crawl', como: 'nadando', descanso: null, troca: null, trechos: null, alterna: null, ...extra })
const serieN = (blocos, variacoes) => ({ id: 1, vezes: 1, blocos, variacoes })

test('regras de estilo: peito com palmar + boia só até 25 m; borboleta longa só no avançado (com pé de pato)', () => {
  const a = prepareAthlete(rules, atleta())
  const peito = serieN([blocoN({ nado: 'peito', distancia: 50 })], [{ equipamentos: [['palmar', 'pull_buoy']] }, { equipamentos: [['palmar']] }])
  assert.equal(variacaoPermitida(rules, a, peito, peito.variacoes[0], 'principal'), false)
  assert.equal(variacaoPermitida(rules, a, peito, peito.variacoes[1], 'principal'), true)
  const bo = serieN([blocoN({ nado: 'borboleta', distancia: 200 })], [{ equipamentos: [[]] }, { equipamentos: [['pe_de_pato']] }])
  assert.equal(variacaoPermitida(rules, a, bo, bo.variacoes[1], 'principal'), false) // intermediário
  const av = prepareAthlete(rules, atleta({ level: 'avancado', subnivel: 'avancado1' }))
  assert.equal(variacaoPermitida(rules, av, bo, bo.variacoes[0], 'principal'), false) // sem pé de pato
  assert.equal(variacaoPermitida(rules, av, bo, bo.variacoes[1], 'principal'), true)
  assert.equal(variacaoPermitida(rules, a, bo, bo.variacoes[0], 'velocidade'), true)
  // volta da parada: costas até o degrau
  assert.equal(variacaoPermitida({ ...rules, limitesNaVolta: { borboleta: 50, costas: 75, peito: 75 } }, a, serieN([blocoN({ nado: 'costas' })], [{ equipamentos: [[]] }]), { equipamentos: [[]] }, 'principal'), false)
})

test('mais leve, foco e microteste no formato novo', () => {
  const s = serieN([blocoN({ modo: 'A3' }), blocoN({ modo: 'forte', distancia: 25 })], [{ equipamentos: [[], []] }])
  assert.deepEqual(modosAbaixo(s).blocos.map((b) => b.modo), ['A2', 'A3'])
  assert.deepEqual(modosAbaixo(s, 'tirarA3').blocos.map((b) => b.modo), ['A2', 'A2'])
  assert.deepEqual(repeticoesDivididas(serieN([blocoN()], [{ equipamentos: [[]] }]), 0).blocos.map((b) => [b.repeticoes, b.distancia]), [[8, 50]])
  const a = prepareAthlete(rules, atleta())
  const normal = serieN([blocoN()], [{ equipamentos: [[]] }])
  const desafio = desafioNaSerie(normal, 0, 'saida', 5)
  assert.equal(saidaDoBloco(rules, a, desafio.blocos[0]).saida, saidaDoBloco(rules, a, normal.blocos[0]).saida - 5)
  assert.equal(desafioNaSerie(normal, 0, 'pe', 5), null) // sem pé de pato
  // num treino de verdade: mais leve e desfazer; foco de respiração
  const [t] = gerar(atleta({ prova: prova(200), provas: [prova(200)] }), { dias: 2, periodizacao: null })
  const i = t.partes.findIndex((p) => p.parte === 'principal')
  const leve = lightenTraining(rules, atleta(), t, 'degrau')
  assert.ok(leve.plano.montagem[i].antesDoAlivio)
  const volta = restoreIntensities(rules, atleta(), leve, {})
  assert.deepEqual(volta.plano.montagem[i].serie, t.plano.montagem[i].serie)
  const foco = applyFocus(rules, atleta(), t, 'respiracao')
  assert.ok(foco.plano.focoAplicado === 'respiracao')
})

test('quem compete só 50/100 não tem série balizadora (o balizamento são os testes e a competição)', () => {
  for (const d of [50, 100]) {
    const ts = gerar(atleta({ objetivo: 'competir', prova: prova(d), provas: [prova(d)] }))
    assert.ok(ts.every((t) => !t.plano.balizadora), `${d} m`)
  }
  const ts = gerar(atleta({ objetivo: 'competir', prova: prova(200), provas: [prova(200)] }))
  assert.ok(ts.some((t) => t.plano.balizadora), '200 m continua com balizadora')
})

test('biblioteca nova cobre tudo: solto/soltura repetem à vontade; velocidade de saúde (15 séries)', async () => {
  const { espera } = await import('./escolha.js')
  const { VELOCIDADE_PARA_SAUDE } = await import('../admin.js')
  const s = { id: 1, blocos: [] }
  const usos = [{ id: 1, data: '2026-12-07' }]
  for (const parte of ['aquecimento', 'solto', 'soltura']) assert.equal(espera(s, parte, { data: '2026-12-07' }, usos, new Map([[1, s]])).fora, false)
  assert.equal(VELOCIDADE_PARA_SAUDE.length, 15)
  assert.ok(VELOCIDADE_PARA_SAUDE.every((id) => biblioteca.find((x) => x.id === id)?.objetivos.includes('saude')))
  for (const a of [atleta({ prova: prova(200), provas: [prova(200)] }), atleta({ objetivo: 'saude', prova: null, provas: [] })]) {
    assert.deepEqual(gerar(a).flatMap((t) => t.plano.faltouNaBiblioteca ?? []), [])
  }
})

test('Específico na biblioteca nova: 74 séries marcadas, fora do Geral; fundo/águas/maratona também recebem as de 400 m ou mais', async () => {
  const { contextoDaEscolha, pesoBase } = await import('./escolha.js')
  const esp = biblioteca.filter((s) => s.modelos?.join() === 'especifico')
  assert.equal(esp.length, 74)
  const ctx = contextoDaEscolha(atleta({ prova: prova(1500), provas: [prova(1500)] }), { fase: 'transicao' })
  assert.deepEqual(ctx.provas.sort(), ['400+', 'fundo'])
  assert.ok(esp.every((s) => pesoBase(s, 'principal', ctx) === 0))
  assert.ok(esp.some((s) => pesoBase(s, 'principal', { ...ctx, especifico: true }) > 0))
  assert.deepEqual(contextoDaEscolha(atleta({ prova: prova(5000), provas: [prova(5000)] })).provas.sort(), ['400+', 'aguas'])
})

test('modelo da preparação: Geral, Específico ou os dois', async () => {
  const { validarSerie } = await import('../bibliotecaNova.js')
  const { pesoBase, contextoDaEscolha } = await import('./escolha.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'aerobica', blocos: [{ repeticoes: 4, distancia: 100, modo: 'A1', nado: 'crawl' }] }
  assert.deepEqual(validarSerie(base).serie.modelos, ['geral'])
  assert.deepEqual(validarSerie({ ...base, modelos: ['geral', 'especifico'] }).serie.modelos, ['geral', 'especifico'])
  assert.ok(validarSerie({ ...base, modelos: [] }).erros)
  const os2 = validarSerie({ ...base, modelos: ['geral', 'especifico'] }).serie
  const ctx = contextoDaEscolha(atleta(), { fase: 'acumulacao' })
  assert.ok(pesoBase(os2, 'principal', ctx) > 0)
  assert.ok(pesoBase(os2, 'principal', { ...ctx, especifico: true }) > 0)
  assert.equal(pesoBase(validarSerie(base).serie, 'principal', { ...ctx, especifico: true }), 0)
})

test('alívio 2 (pendência 17): o modo um abaixo na principal; a velocidade não muda', async () => {
  const { escritaDaMontagem } = await import('./treino.js')
  const { prepareAthlete } = await import('../generator.js')
  const { loadRules } = await import('../series/regras.js')
  const regras = loadRules()
  const a = (alivio) => prepareAthlete(regras, { level: 'intermediario', strokes: ['crawl'], time400: { hundredths: 36000 }, alivio })
  const b = (modo) => ({ repeticoes: 4, distancia: 100, tempo: null, modo, nado: 'crawl', descanso: null, troca: null, trechos: null, alterna: null, faixa: null, intervaloDepois: null })
  const s = { id: 1, vezes: 1, blocos: [b('A3'), b('A2'), b('forte')], variacoes: [{ equipamentos: [[]] }], tipo: 'aerobica' }
  const m = (parte) => ({ novo: true, parte, serie: s, variacao: 0 })
  const valores = (x) => x.intensidades.valores
  const normal = escritaDaMontagem(regras, a(0), m('principal'))
  assert.ok(valores(normal).includes('A3') && !valores(normal).includes('A1'))
  const leve = escritaDaMontagem(regras, a(2), m('principal'))
  assert.ok(valores(leve).includes('A1') && valores(leve).includes('A2'), valores(leve).join())
  assert.ok(leve.minutos > escritaDaMontagem(regras, a(0), m('principal')).minutos)
  assert.equal(escritaDaMontagem(regras, a(2), m('velocidade')).texto, escritaDaMontagem(regras, a(0), m('velocidade')).texto)
})

test('pé de pato na principal já montada (pendências 6 e 7): troca a variação; sem ela ou sem o material, fica', () => {
  const [t] = gerar(atleta({ prova: prova(200), provas: [prova(200)] }), { dias: 2, periodizacao: null })
  const i = t.partes.findIndex((p) => p.parte === 'principal')
  const serie = serieN([blocoN({ modo: 'A1' })], [{ equipamentos: [[]] }, { equipamentos: [['palmar', 'pe_de_pato']] }, { equipamentos: [['pe_de_pato']] }])
  const montagem = t.plano.montagem.map((m, k) => (k === i ? { ...m, serie, variacao: 0 } : m))
  const treino = { partes: t.partes, plano: { ...t.plano, montagem } }
  const a = prepareAthlete(rules, atleta({ equipment: ['pe_de_pato', 'palmar'] }))
  const { treino: com, trocadas } = comPeDePatoNaPrincipal(rules, a, treino)
  assert.equal(trocadas, 1)
  assert.equal(com.plano.montagem[i].variacao, 2) // a com menos material além do pé de pato
  assert.deepEqual(com.partes[i].material, ['pe_de_pato'])
  assert.equal(comPeDePatoNaPrincipal(rules, prepareAthlete(rules, atleta({ equipment: [] })), treino).trocadas, 0)
  const semVariacao = { ...treino, plano: { ...treino.plano, montagem: montagem.map((m, k) => (k === i ? { ...m, serie: serieN([blocoN()], [{ equipamentos: [[]] }]) } : m)) } }
  assert.equal(comPeDePatoNaPrincipal(rules, a, semVariacao).trocadas, 0)
})

test('volta de uma parada (pendência 7): pé de pato na principal nos primeiros treinos, onde a série tem a variação', () => {
  const sem = gerar(atleta(), { dias: 28 })
  const principal = (t) => t.partes.find((p) => p.parte === 'principal')
  const com = gerar(atleta({ peDePatoNaVolta: { restantes: 6 } }), { dias: 28 })
  // (as mesmas séries: só a variação muda)
  assert.deepEqual(com.map((t) => principal(t)?.serieId), sem.map((t) => principal(t)?.serieId))
  com.forEach((t, i) => {
    if (i >= 6) return assert.deepEqual(t.partes, sem[i].partes)
    if (t.plano.peDePatoNaVolta) assert.ok(principal(t).material.includes('pe_de_pato') && !principal(sem[i]).material.includes('pe_de_pato'))
  })
  // (a troca em si, numa série com uma variação sem e outra com pé de pato — o sorteio pode não trazer nenhuma)
  const serie = biblioteca.find((s) => s.partes.includes('principal') && s.variacoes.length > 1 &&
    !JSON.stringify(s.variacoes[0]).includes('pe_de_pato') && s.variacoes.some((v) => JSON.stringify(v).includes('pe_de_pato') && !/peito|borboleta/.test(JSON.stringify(s.blocos))))
  const pronto = prepareAthlete(rules, atleta())
  const treino = { partes: [{ parte: 'principal' }], plano: { montagem: [{ novo: true, parte: 'principal', id: serie.id, variacao: 0, inteira: true, serie, original: serie }] } }
  const troca = comPeDePatoNaPrincipal(rules, pronto, treino)
  assert.equal(troca.trocadas, 1)
  assert.ok(troca.treino.partes[0].material.includes('pe_de_pato'))
  const ate = gerar(atleta({ peDePatoNaVolta: { ate: '2026-12-13' } }), { dias: 28 })
  assert.ok(ate.filter((t) => t.plano.peDePatoNaVolta).every((t) => t.date <= '2026-12-13'))
})

test('microteste do iniciante sem tempos (pendência 14): no descanso, 5" (nadando/palmar) ou 10" (pé de pato)', () => {
  const ts = gerar(atleta({ level: 'iniciante', subnivel: 'iniciante2', time400: null, continuousDistance: '200_400' }), { dias: 35 })
  const com = ts.filter((t) => t.plano.microteste)
  assert.ok(com.length >= 2, `${com.length} microtestes`)
  for (const t of com) {
    const p = t.partes.find((x) => x.microteste)
    assert.match(p.aviso, /o descanso dessa série está (5|10)" menor/)
    assert.equal(t.plano.microteste.segundos, t.plano.microteste.tipo === 'pe' ? 10 : 5)
    const m = t.plano.montagem.find((x) => x?.novo && x.parte === 'principal')
    assert.ok(m.serie.blocos.some((b) => b.menosSaida === t.plano.microteste.segundos))
  }
  const a = prepareAthlete(rules, atleta({ level: 'iniciante', subnivel: 'iniciante2', time400: null }))
  const normal = saidaDoBloco(rules, a, blocoN({ modo: 'A1' })).descanso
  assert.equal(saidaDoBloco(rules, a, blocoN({ modo: 'A1', menosSaida: 5 })).descanso, Math.max(10, normal - 5))
})

test('prancha (usuário, 2026-12-06): toda perna leva prancha; quem não marcou prancha recebe a série e o aviso', async () => {
  const { escritaDaMontagem, SEM_PRANCHA } = await import('./treino.js')
  const { contextoDaEscolha, candidatas } = await import('./escolha.js')
  for (const s of biblioteca.filter((x) => x.parte === 'perna')) {
    s.blocos.forEach((b) => assert.equal(b.como, 'perna', `série ${s.id}`))
    for (const v of s.variacoes) s.blocos.forEach((b, i) => assert.ok(v.equipamentos[i].includes('prancha'), `série ${s.id}`))
  }
  const com = atleta(), sem = atleta({ equipment: ['pe_de_pato'] })
  const n = (a) => candidatas(biblioteca, 'perna', contextoDaEscolha(prepareAthlete(rules, a), { fase: 'acumulacao' })).length
  assert.equal(n(sem), n(com))
  const s = biblioteca.find((x) => x.parte === 'perna')
  const m = { novo: true, parte: 'perna', serie: s, variacao: 0 }
  assert.ok(!escritaDaMontagem(rules, prepareAthlete(rules, com), m).observacao?.includes(SEM_PRANCHA))
  assert.ok(escritaDaMontagem(rules, prepareAthlete(rules, sem), m).observacao.includes(SEM_PRANCHA))
})

test('dia de volume (pendência 35): na Acumulação, só aquecimento, (perna,) principal e soltura, de 2 em 2 semanas', () => {
  // (uma série principal só; não chegando no tempo da aula, uma velocidade antes ou uma perna depois dela —
  // usuário, 2026-12-06)
  const partesDe = (t) => t.partes.map((p) => p.parte).filter((p, i, l) => p !== 'tecnica' &&
    !(p === 'velocidade' && l[i + 1] === 'principal') && !(p === 'perna' && l[i - 1] === 'principal'))
  // 60 min, 3x por semana, prova de 200: aquecimento, principal e 100 m de soltura
  const treinos = gerar(atleta({ prova: prova(200), provas: [prova(200)] }))
  const volume = treinos.filter((t) => t.plano.diaDeVolume)
  assert.ok(volume.length >= 2, `${volume.length}`)
  for (const t of volume) {
    assert.equal(t.plano.fase, 'acumulacao')
    assert.equal(t.partes.filter((p) => p.parte === 'principal').length, 1, t.date)
    assert.deepEqual(partesDe(t), ['aquecimento', 'principal', 'soltura'], t.date)
    assert.equal(t.partes.find((p) => p.parte === 'soltura').metros, 100)
    assert.ok(t.minutos >= 45 && t.minutos <= 65, `${t.date}: ${t.minutos} min`)
  }
  // (de 2 em 2 semanas)
  for (let k = 1; k < volume.length; k++) {
    assert.ok((new Date(volume[k].date) - new Date(volume[k - 1].date)) / 86_400_000 >= 14)
  }
  // 75 min: com perna
  const longo = gerar(atleta({ sessionMinutes: 75, prova: prova(400), provas: [prova(400)] })).filter((t) => t.plano.diaDeVolume)
  assert.ok(longo.length >= 1)
  for (const t of longo) assert.deepEqual(partesDe(t), ['aquecimento', 'perna', 'principal', 'soltura'], t.date)
  // Iniciante e quem compete só 50/100: nunca
  assert.ok(gerar(atleta({ level: 'iniciante', subnivel: 'iniciante2' })).every((t) => !t.plano.diaDeVolume))
  assert.ok(gerar(atleta({ prova: prova(50), provas: [prova(50)] })).every((t) => !t.plano.diaDeVolume))
})

test('série balizadora: a de parâmetro de evolução (6 x 150 A2), sempre a mesma, cabendo no tempo da aula', () => {
  const doAvancado = (sessionMinutes) => gerar(atleta({ level: 'avancado', subnivel: 'avancado1', sessionMinutes, prova: prova(200), provas: [prova(200)] }))
    .filter((t) => t.plano.balizadora)
  for (const minutos of [90, 40]) {
    const bal = doAvancado(minutos)
    assert.ok(bal.length >= 2)
    const ids = new Set(bal.map((t) => t.plano.balizadora.serieId))
    assert.equal(ids.size, 1)
    for (const t of bal) {
      assert.ok(t.minutos <= minutos, `${t.date}: ${t.minutos} min`)
      const parte = t.partes.find((p) => p.balizadora)
      assert.equal(parte.texto, '6 x 150 m · A2 · crawl')
      assert.equal(parte.distanciaDaBalizadora, 150)
      assert.equal(t.plano.balizadora.distancia, 150)
    }
  }
  // O treino antes e o depois: sem repetições de 150 m na principal (a metragem da balizadora)
  const todos = gerar(atleta({ level: 'avancado', subnivel: 'avancado1', sessionMinutes: 90, prova: prova(200), provas: [prova(200)] }))
  const com150 = (t) => t.partes.some((p) => p.parte === 'principal' && / x 150 m/.test(p.texto))
  todos.forEach((t, k) => {
    if (!t.plano.balizadora) return
    assert.ok(!todos[k - 1] || !com150(todos[k - 1]), todos[k - 1]?.date)
    assert.ok(!todos[k + 1] || !com150(todos[k + 1]), todos[k + 1]?.date)
  })
})
