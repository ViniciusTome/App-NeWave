import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describe, fitsSession, loadLibrary, loadPart, validate } from './series/index.js'

const byId = (list, id) => list.find((serie) => serie.id === id)

// ---------- Arquivos da biblioteca ----------

test('os arquivos da biblioteca de séries são válidos', () => {
  // Se algum arquivo tiver erro, loadLibrary lança a lista de problemas
  const library = loadLibrary()
  assert.ok(library.aquecimento.length > 0)
})

test('aquecimento: metragem, distância sem parar e estilos calculados', () => {
  const aquecimento = loadPart('aquecimento')

  const livre300 = byId(aquecimento, 'aq-livre-300')
  assert.equal(livre300.volume, 300)
  assert.equal(livre300.maiorDistancia, 300)
  assert.deepEqual(livre300.exige, { estilos: [], outroEstilo: false, material: [] })
  assert.deepEqual(livre300.piscinas, [25, 50])
  assert.deepEqual(livre300.usos, ['treino'])

  // "voltando estilo" exige um estilo além do crawl
  const estilo = byId(aquecimento, 'aq-crawl-estilo-100')
  assert.deepEqual(estilo.exige.estilos, ['crawl'])
  assert.equal(estilo.exige.outroEstilo, true)

  // "voltando medley" exige os quatro estilos
  const medley = byId(aquecimento, 'aq-crawl-medley-400')
  assert.deepEqual(medley.exige.estilos, ['crawl', 'costas', 'peito', 'borboleta'])
})

test('aquecimento: "voltando medley" só fecha o medley nas piscinas certas', () => {
  const aquecimento = loadPart('aquecimento')
  // 200 na piscina de 50 m são só 2 voltas: não dá para passar pelos 4 estilos
  assert.deepEqual(byId(aquecimento, 'aq-crawl-medley-200').piscinas, [25])
  assert.deepEqual(byId(aquecimento, 'aq-crawl-medley-400').piscinas, [25, 50])
})

test('aquecimento: a série por sensação é para dia de teste', () => {
  const sensacao = byId(loadPart('aquecimento'), 'aq-ate-aquecer')
  assert.deepEqual(sensacao.usos, ['teste'])
  assert.equal(sensacao.duracaoMinutos, 15)
  assert.equal(sensacao.volume, 0)
  assert.deepEqual(sensacao.piscinas, [25, 50])
})

test('velocidade: "vezes" multiplica a metragem', () => {
  const velocidade = loadPart('velocidade')
  assert.equal(velocidade.length, 10)
  assert.equal(byId(velocidade, 'vel-4x25-forte').volume, 100)
  assert.equal(byId(velocidade, 'vel-2x4x25-forte').volume, 200)
  assert.equal(byId(velocidade, 'vel-2x8x25-forte').volume, 400)
  assert.equal(byId(velocidade, 'vel-16x25-forte').volume, 400)
  assert.equal(byId(velocidade, 'vel-4x4x25-forte').volume, 400)
  assert.equal(byId(velocidade, 'vel-8x25-15-forte-10-solto').volume, 200)
  assert.equal(byId(velocidade, 'vel-8x15').volume, 120)
})

test('velocidade: tiros de 25 m só fecham na piscina de 25 m; tiros de 15 m em qualquer uma', () => {
  const velocidade = loadPart('velocidade')
  assert.deepEqual(byId(velocidade, 'vel-8x25-forte').piscinas, [25])
  assert.deepEqual(byId(velocidade, 'vel-4x15').piscinas, [25, 50])
  assert.equal(byId(velocidade, 'vel-4x15').maiorDistancia, 15)
})

test('solto: 100 e 200 solto (e as curtas para quem nada pouco), com a observação do pull buoy', () => {
  const solto = loadPart('solto')
  assert.deepEqual(solto.map((s) => s.texto), ['100 solto', '200 solto', '4 x 25 solto', '2 x 50 solto'])
  for (const serie of solto) {
    assert.equal(serie.observacao, 'Pode ser feito com pull buoy.')
    // A observação é só um aviso: o pull buoy não vira exigência
    assert.deepEqual(serie.exige.material, [])
  }
})

test('principal: as séries, com a metragem calculada', () => {
  const principal = loadPart('principal')
  assert.equal(principal.length, 44)
  const volume = (id) => byId(principal, id).volume
  assert.equal(volume('pri-2x10x100'), 2000)
  assert.equal(volume('pri-3x800'), 2400)
  assert.equal(volume('pri-4x3x200'), 2400)
  // Grupos que se repetem: (3x) 1 x 100, 2 x 75, 3 x 50, 4 x 25 = 3 x 500
  assert.equal(volume('pri-3x-100-75-50-25'), 1500)
  assert.equal(volume('pri-3x-1x100-1x75-1x50-1x25'), 750)
  assert.equal(volume('pri-4x-100-75-100-25'), 2600)
  assert.equal(volume('pri-2x-200-50'), 800)
  assert.equal(volume('pri-2x-200-100-50'), 1200)
  // Pirâmides
  assert.equal(volume('pri-piramide-400-50'), 1600)
  assert.equal(volume('pri-piramide-50-200-50'), 2000)
  assert.equal(volume('pri-piramide-400-50-400'), 2800)
  // Séries acrescentadas depois
  assert.equal(volume('pri-2x-200-100-200-50'), 1600)
  assert.equal(volume('pri-2x-50-100-200'), 1200)
  assert.equal(volume('pri-20x50'), 1000)
  assert.equal(volume('pri-6x4x50'), 1200)
  assert.equal(volume('pri-8x200'), 1600)
  assert.equal(volume('pri-3x-100-50-100-50'), 1200)
  assert.equal(volume('pri-3x3x100'), 900)
  assert.equal(volume('pri-5x300'), 1500)
})

test('principal: séries com 75 m só fecham na piscina de 25 m', () => {
  const principal = loadPart('principal')
  assert.deepEqual(byId(principal, 'pri-4x4x75').piscinas, [25])
  assert.deepEqual(byId(principal, 'pri-3x-100-75-50-25').piscinas, [25])
  // 250 m = 5 piscinas de 50 m: funciona nas duas
  assert.deepEqual(byId(principal, 'pri-6x250').piscinas, [25, 50])
  assert.deepEqual(byId(principal, 'pri-6x150').piscinas, [25, 50])
  assert.deepEqual(byId(principal, 'pri-5x400').piscinas, [25, 50])
  // Distância sem parar exigida: a maior repetição
  assert.equal(byId(principal, 'pri-piramide-400-50-400').maiorDistancia, 400)
})

test('soltura: as mesmas do solto, mais o 400 só acima de 1h30 e de vez em quando', () => {
  const soltura = loadPart('soltura')
  assert.deepEqual(soltura.map((s) => s.texto), ['100 solto', '200 solto', '400 solto', '4 x 25 solto', '2 x 50 solto'])
  for (const serie of soltura) assert.equal(serie.observacao, 'Pode ser feito com pull buoy.')

  const s400 = byId(soltura, 'soltura-400')
  assert.equal(s400.peso, 0.25)
  assert.equal(byId(soltura, 'soltura-200').peso, 1)
  for (const minutos of [30, 45, 60, 75, 90]) assert.equal(fitsSession(s400, minutos), false, `${minutos} min`)
  assert.equal(fitsSession(s400, 120), true)
  // As outras valem em qualquer aula
  assert.equal(fitsSession(byId(soltura, 'soltura-100'), 30), true)
})

// ---------- Validação (o que acontece quando alguém digita errado) ----------

const trechos = (forte, solto) => [{ metros: forte, intensidade: 'forte' }, { metros: solto, intensidade: 'solto' }]
const semIntensidade = { repeticoes: 4, nado: 'livre' }
const ok = { id: 'x-1', texto: '4 x 50 crawl', blocos: [{ repeticoes: 4, distancia: 50, nado: 'crawl', intensidade: 'A2', descanso: 20 }] }

test('uma série correta não tem problemas', () => {
  assert.deepEqual(validate([ok]), [])
  // Sem intensidade: fica em aberto, para ser definida na hora de gerar o treino
  const { intensidade: _sem, ...semIntensidadeOk } = ok.blocos[0]
  assert.deepEqual(validate([{ ...ok, blocos: [semIntensidadeOk] }]), [])
})

test('a validação aponta cada erro, dizendo a série e o campo', () => {
  const cases = [
    [{ ...ok, distancia: 100 }, 'campo "distancia" não existe'],
    [{ ...ok, id: 'Aquecimento 1' }, '"id" precisa ser'],
    [{ ...ok, texto: '' }, '"texto" é obrigatório'],
    [{ ...ok, observacao: '' }, '"observacao"'],
    [{ ...ok, aulaAcimaDeMinutos: '1h30' }, '"aulaAcimaDeMinutos"'],
    [{ ...ok, peso: 0 }, '"peso"'],
    [{ ...ok, observacao: 'x'.repeat(201) }, '"observacao"'],
    [{ ...ok, usos: ['competicao'] }, '"usos"'],
    [{ ...ok, blocos: [] }, 'pelo menos um bloco'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], distancia: 60 }] }, 'múltiplo de 25'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], nado: 'golfinho' }] }, '"nado"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], nado: ['crawl'] }] }, '"nado"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], intensidade: 'A4' }] }, '"intensidade"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], descanso: '20s' }] }, '"descanso"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], material: ['nadadeira'] }] }, '"material"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], repeticoes: 0 }] }, '"repeticoes"'],
    [{ ...ok, duracaoMinutos: 10 }, 'só vale para série "porSensacao"'],
    [{ ...ok, porSensacao: true }, 'não tem blocos'],
    // 75 m indo e voltando: 3 piscinas de 25, não fecha em pares
    [{ ...ok, blocos: [{ ...ok.blocos[0], distancia: 75, nado: ['crawl', 'estilo'] }] }, 'não fecha em nenhuma piscina'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], distancia: 17 }] }, 'tiro curto'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], vezes: 0 }] }, '"vezes"'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], intensidade: 'rapido' }] }, '"intensidade"'],
    [{ ...ok, vezes: 2 }, 'com um bloco só, coloque "vezes" dentro do bloco'],
    [{ ...ok, vezes: 0, blocos: [ok.blocos[0], ok.blocos[0]] }, '"vezes" da série'],
    [{ ...ok, blocos: [{ ...ok.blocos[0], distancia: 25, trechos: trechos(15, 10) }] }, 'não os dois'],
    [{ ...ok, blocos: [{ ...semIntensidade, distancia: 25, trechos: trechos(15, 5) }] }, 'os trechos somam 20 m, mas a "distancia" é 25 m'],
    [{ ...ok, blocos: [{ ...semIntensidade, distancia: 25, trechos: [{ metros: 25, intensidade: 'forte' }] }] }, 'pelo menos dois trechos'],
    [{ ...ok, blocos: [{ ...semIntensidade, distancia: 25, trechos: [{ metros: 15, intensidade: 'forte' }, { metros: 10, ritmo: 'solto' }] }] }, 'campo "ritmo" não existe'],
  ]
  for (const [serie, expected] of cases) {
    const problems = validate([serie])
    assert.ok(problems.some((p) => p.includes(expected)), `${expected} -> ${JSON.stringify(problems)}`)
    assert.ok(problems.every((p) => p.startsWith('Série ')), 'toda mensagem diz qual série')
  }
})

test('id repetido é apontado', () => {
  const problems = validate([ok, { ...ok }])
  assert.deepEqual(problems, ['Série "x-1": "id" repetido: cada série precisa de um id diferente.'])
})

test('o arquivo precisa ser uma lista', () => {
  assert.equal(validate({ id: 'x' }).length, 1)
})

test('séries com vários blocos somam a metragem e juntam o material', () => {
  const serie = describe({
    id: 'p-1',
    texto: '(2x) 4 x 25',
    blocos: [
      { repeticoes: 4, distancia: 25, nado: 'crawl', intensidade: 'A3', material: ['pe_de_pato'] },
      { repeticoes: 4, distancia: 25, nado: 'crawl', intensidade: 'A3' },
    ],
  })
  assert.equal(serie.volume, 200)
  assert.equal(serie.maiorDistancia, 25)
  assert.deepEqual(serie.exige.material, ['pe_de_pato'])
  // 25 m não fecha numa piscina de 50 m
  assert.deepEqual(serie.piscinas, [25])
})

// ---------- Glossário (src/data/glossario.json) ----------

test('o glossário está bem formado: categorias, termos sem repetir e com explicação', async () => {
  const { readFileSync } = await import('node:fs')
  const glossario = JSON.parse(readFileSync(new URL('../src/data/glossario.json', import.meta.url), 'utf8'))
  assert.ok(Array.isArray(glossario) && glossario.length > 0)
  const siglas = new Set()
  for (const categoria of glossario) {
    assert.equal(typeof categoria.categoria, 'string')
    assert.ok(categoria.termos.length > 0, categoria.categoria)
    for (const termo of categoria.termos) {
      for (const key of Object.keys(termo)) assert.ok(['sigla', 'nome', 'explicacao', 'detectar'].includes(key), `campo ${key}`)
      // "detectar": regex que acha o termo no texto do treino, ou false (nunca entra no glossário do treino)
      if (termo.detectar !== undefined && termo.detectar !== false) new RegExp(termo.detectar, 'u')
      assert.ok(termo.sigla?.trim(), 'sigla vazia')
      assert.ok(termo.explicacao?.trim(), `${termo.sigla} sem explicação`)
      assert.ok(!siglas.has(termo.sigla), `${termo.sigla} repetido`)
      siglas.add(termo.sigla)
    }
  }
  // As abreviações que o treinador usa estão lá
  for (const s of ['CR', 'CO', 'PE', 'BO', 'MD', 'ME', 'NAD', 'AC', 'NEG', 'POS', 'T/25', 'BR', 'PR', 'Téc', 'SNK', 'PARA', 'BOIA']) {
    assert.ok(siglas.has(s), `falta ${s}`)
  }
})

// Criador de séries (usuário, 2026-12-05): trechos dentro da repetição, grupos no alternar, saída do meio,
// perna/braço/ondulação e nado alternando dentro de cada série
test('biblioteca nova: trechos, grupos, saída do meio, como e nado alternando por série', async () => {
  const { validarSerie, textoDaSerie, parecenca } = await import('./bibliotecaNova.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'velocidade', provas: ['50'] }
  const texto = (e) => {
    const r = validarSerie(e)
    assert.equal(r.erros, undefined, JSON.stringify(r.erros))
    return textoDaSerie(r.serie)
  }
  // 4 x 75: cada repetição dividida de um jeito
  assert.match(texto({ ...base, vezes: 4, blocos: [{ repeticoes: 4, distancia: 75, nado: 'crawl', alterna: [
    { modo: '', nado: 'crawl', trechos: [{ metros: 50, modo: '' }, { metros: 25, modo: 'forte' }] },
    { modo: '', nado: 'crawl', trechos: [{ metros: 25, modo: '' }, { metros: 25, modo: 'forte' }, { metros: 25, modo: '' }] },
    { modo: '', nado: 'crawl', trechos: [{ metros: 25, modo: 'forte' }, { metros: 50, modo: '' }] },
    { modo: 'forte', nado: 'crawl' }] }] }), /4 x 75 m · 1ª 50 nadando \+ 25 Forte \/ 2ª 25 nadando \+ 25 Forte \+ 25 nadando \/ 3ª 25 Forte \+ 50 nadando \/ 4ª Forte · crawl/)
  // Trechos que não somam a metragem: erro
  assert.match(validarSerie({ ...base, vezes: 1, blocos: [{ repeticoes: 4, distancia: 75, nado: 'crawl', trechos: [{ metros: 50, modo: '' }, { metros: 50, modo: 'forte' }] }] }).erros.join(' '), /somar 75 m/)
  // Em grupos: 16 x 100, 1ª–4ª, 5ª–8ª...
  assert.match(texto({ ...base, tipo: 'aerobica', provas: [], vezes: 1, blocos: [{ repeticoes: 16, distancia: 100, nado: 'crawl', alterna: [
    { modo: 'A1', nado: 'crawl', vezes: 4 }, { modo: 'A2', nado: 'crawl', vezes: 4 }, { modo: 'A1', nado: 'crawl', vezes: 4 }, { modo: 'A3', nado: 'crawl', vezes: 4 }] }] }),
  /16 x 100 m · 1ª–4ª A1 \/ 5ª–8ª A2 \/ 9ª–12ª A1 \/ 13ª–16ª A3 · crawl/)
  assert.match(validarSerie({ ...base, vezes: 1, blocos: [{ repeticoes: 6, distancia: 100, nado: 'crawl', alterna: [{ modo: 'A1', nado: 'crawl', vezes: 4 }, { modo: 'A2', nado: 'crawl', vezes: 4 }] }] }).erros.join(' '), /repetições a menos/)
  // Saída do meio; perna; ondulação submersa (sem o nado no texto)
  const meio = { ...base, vezes: 1, blocos: [{ repeticoes: 8, distancia: 25, doMeio: true, modo: 'forte', nado: 'crawl' },
    { repeticoes: 2, distancia: 12.5, modo: 'forte', nado: 'crawl', como: 'perna' }, { repeticoes: 4, distancia: 15, modo: 'forte', nado: 'crawl', como: 'ondulacao' }] }
  assert.equal(texto(meio), '8 x 25 m do meio · Forte · crawl\n2 x 12,5 m · Forte · perna · crawl\n4 x 15 m · Forte · ondulação submersa')
  assert.match(validarSerie({ ...meio, blocos: [{ ...meio.blocos[0], como: 'pe' }] }).erros.join(' '), /perna, braço ou ondulação/)
  // Do meio e perna contam na comparação de séries iguais
  const so = (b) => validarSerie({ ...base, vezes: 1, blocos: [b] }).serie
  assert.equal(parecenca(so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl' }), so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl', doMeio: true })), 0)
  assert.equal(parecenca(so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl' }), so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl', como: 'perna' })), 0)
  assert.equal(parecenca(so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl' }), so({ repeticoes: 8, distancia: 25, modo: 'forte', nado: 'crawl', como: 'nadando' })), 3)
  // Nado de cada série alternando a cada repetição
  assert.match(texto({ ...base, tipo: 'aerobica', provas: [], vezes: 2, nadosPorSerie: [[['crawl', 'melhor_estilo']], [['medley', 'melhor_estilo']]], blocos: [{ repeticoes: 4, distancia: 75, modo: 'A1', nado: 'crawl' }] }),
    /1ª série: 75 alternando crawl \/ melhor estilo\n2ª série: 75 alternando medley \/ melhor estilo/)
})

// Complemento e paraquedas em 3 tamanhos (usuário, 2026-12-05)
test('biblioteca nova: parte Complemento e paraquedas P/M/G com o aviso de usar um abaixo', async () => {
  const { validarSerie, textoDaSerie, OPCOES } = await import('./bibliotecaNova.js')
  assert.ok(OPCOES.partes.some(([v]) => v === 'complemento'))
  const r = validarSerie({ objetivos: ['treino'], partes: ['complemento'], tipo: 'velocidade', vezes: 1,
    blocos: [{ repeticoes: 4, distancia: 15, modo: 'forte', nado: 'crawl', como: 'perna' }],
    variacoes: [{ equipamentos: [['pe_de_pato', 'paraquedas_g']] }, { equipamentos: [['paraquedas_m']] }, { equipamentos: [['paraquedas_p']] }] })
  assert.equal(r.erros, undefined)
  assert.deepEqual(r.serie.partes, ['complemento'])
  assert.equal(textoDaSerie(r.serie, 0), '4 x 15 m · Forte · perna · crawl · c/PqG + PÉ\nSe não conseguir sair do lugar com o PqG, use o PqM até ganhar força.')
  assert.match(textoDaSerie(r.serie, 1), /c\/PqM\nSe não conseguir sair do lugar com o PqM, use o PqP/)
  assert.equal(textoDaSerie(r.serie, 2), '4 x 15 m · Forte · perna · crawl · c/PqP')
})

// Outros públicos (usuário, 2026-12-05): a mesma série para outro grupo de atletas
test('biblioteca nova: outros públicos (fases, níveis e provas próprios) e público repetido', async () => {
  const { validarSerie } = await import('./bibliotecaNova.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'aerobica', vezes: 1, blocos: [{ repeticoes: 10, distancia: 50, modo: 'A2', nado: 'crawl' }] }
  const r = validarSerie({ ...base, niveis: ['iniciante2', 'iniciante1'], outrosPublicos: [{ fases: ['acumulacao', 'x'], niveis: [], provas: ['100', '50'] }] })
  assert.equal(r.erros, undefined)
  assert.deepEqual(r.serie.niveis, ['iniciante1', 'iniciante2'])
  assert.deepEqual(r.serie.outrosPublicos, [{ fases: ['acumulacao'], niveis: [], provas: ['50', '100'] }])
  // Sem outros públicos: como antes
  assert.deepEqual(validarSerie(base).serie.outrosPublicos, [])
  assert.match(validarSerie({ ...base, fases: ['acumulacao'], outrosPublicos: [{ fases: ['acumulacao'] }] }).erros.join(' '), /públicos repetidos/)
  // Provas de 50/100 num outro público liberam a metragem de 5 em 5
  assert.equal(validarSerie({ ...base, blocos: [{ repeticoes: 8, distancia: 35, modo: 'A2', nado: 'crawl' }], outrosPublicos: [{ provas: ['50'] }] }).erros, undefined)
})

// Nado diferente em cada série com modo e nado alternando a cada repetição (usuário, 2026-12-05)
test('biblioteca nova: alternar modo e nado a cada repetição dentro de uma série', async () => {
  const { validarSerie, textoDaSerie } = await import('./bibliotecaNova.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'velocidade', provas: ['50'], vezes: 2, blocos: [{ repeticoes: 4, distancia: 50, modo: 'A2', nado: 'crawl' }] }
  const r = validarSerie({ ...base, nadosPorSerie: [[{ alterna: [{ modo: 'forte', nado: 'crawl' }, { modo: '', nado: 'melhor_estilo' }] }], ['costas']] })
  assert.equal(r.erros, undefined, JSON.stringify(r.erros))
  assert.equal(textoDaSerie(r.serie), '(2x)\n4 x 50 m\n1ª série: 50 alternando Forte crawl / melhor estilo\n2ª série: 50 costas')
  // A sequência é conferida como a do bloco
  assert.match(validarSerie({ ...base, nadosPorSerie: [[{ alterna: [{ modo: 'forte', nado: 'crawl', vezes: 4 }, { modo: '', nado: 'crawl', vezes: 4 }] }], ['crawl']] }).erros.join(' '),
    /Bloco 1 na 1ª série: repetições a menos/)
})

// Nado e "como" em cada trecho (usuário, 2026-12-05): 4 x 75 com 50 borboleta + 25 costas, 50 costas + 25 peito...;
// e "vai crawl forte, volta perna de costas"
test('biblioteca nova: nado e como próprios em cada trecho', async () => {
  const { validarSerie, textoDaSerie, parecenca } = await import('./bibliotecaNova.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'aerobica', provas: [] }
  const texto = (e) => {
    const r = validarSerie(e)
    assert.equal(r.erros, undefined, JSON.stringify(r.erros))
    return textoDaSerie(r.serie)
  }
  const rep = (a, b) => ({ modo: '', nado: a, trechos: [{ metros: 50, modo: '', nado: a }, { metros: 25, modo: '', nado: b }] })
  assert.match(texto({ ...base, vezes: 1, blocos: [{ repeticoes: 4, distancia: 75, nado: 'borboleta', alterna: [
    rep('borboleta', 'costas'), rep('costas', 'peito'), rep('peito', 'crawl'), rep('crawl', 'borboleta')] }] }),
  /4 x 75 m · 1ª 50 borboleta \+ 25 costas \/ 2ª 50 costas \+ 25 peito \/ 3ª 50 peito \+ 25 crawl \/ 4ª 50 crawl \+ 25 borboleta$/)
  // Sem nado no trecho, vale o da repetição; perna só na volta
  const idaVolta = { ...base, vezes: 1, blocos: [{ repeticoes: 8, distancia: 50, nado: 'crawl', trechos: [{ metros: 25, modo: 'forte' }, { metros: 25, modo: '', nado: 'costas', como: 'perna' }] }] }
  assert.equal(texto(idaVolta), '8 x 50 m · 25 Forte crawl + 25 perna de costas')
  // Trechos só com modo continuam como antes; e muda a chave quando muda o nado do trecho
  assert.equal(texto({ ...base, vezes: 1, blocos: [{ repeticoes: 4, distancia: 75, nado: 'crawl', trechos: [{ metros: 50, modo: '' }, { metros: 25, modo: 'forte' }] }] }),
    '4 x 75 m · 50 nadando + 25 Forte · crawl')
  const outra = structuredClone(idaVolta)
  outra.blocos[0].trechos[1].nado = 'peito'
  assert.equal(parecenca(validarSerie(idaVolta).serie, validarSerie(outra).serie), 0)
  assert.equal(parecenca(validarSerie(idaVolta).serie, validarSerie(idaVolta).serie), 3)
  // Nado inválido no trecho; troca de nado junto com nado nos trechos
  assert.match(validarSerie({ ...idaVolta, blocos: [{ ...idaVolta.blocos[0], trechos: [{ metros: 25, modo: '' }, { metros: 25, modo: '', nado: 'xx' }] }] }).erros.join(' '), /nado ou "como" de trecho/)
  assert.match(validarSerie({ ...idaVolta, blocos: [{ ...idaVolta.blocos[0], troca: { aCada: 25, nados: ['crawl', 'costas'] } }] }).erros.join(' '), /não os dois/)
})

// Modos novos (usuário, 2026-12-05): ritmo de prova e virada
test('biblioteca nova: modos ritmo de prova e virada', async () => {
  const { validarSerie, textoDaSerie } = await import('./bibliotecaNova.js')
  const r = validarSerie({ objetivos: ['treino'], partes: ['principal'], tipo: 'velocidade', provas: ['200'], vezes: 1,
    blocos: [{ repeticoes: 4, distancia: 50, modo: 'RP', nado: 'crawl' }, { repeticoes: 4, distancia: 25, modo: 'virada', nado: 'crawl' }] })
  assert.equal(r.erros, undefined, JSON.stringify(r.erros))
  assert.equal(textoDaSerie(r.serie), '4 x 50 m · Ritmo de prova · crawl\n4 x 25 m · Virada · crawl')
})

test('biblioteca nova: tempo em faixa (descanso mínimo) só de 150 m para cima', async () => {
  const { validarSerie, textoDaSerie } = await import('./bibliotecaNova.js')
  const base = { objetivos: ['treino'], partes: ['principal'], tipo: 'aerobica', provas: ['200'], vezes: 1 }
  const r = validarSerie({ ...base, blocos: [{ repeticoes: 6, distancia: 200, modo: 'A2', nado: 'crawl', faixa: 40 }] })
  assert.equal(r.erros, undefined, JSON.stringify(r.erros))
  assert.equal(r.serie.blocos[0].faixa, 40)
  assert.equal(textoDaSerie(r.serie), '6 x 200 m · A2 · crawl · tempo em faixa (descanso mín. 40")')
  assert.match(validarSerie({ ...base, blocos: [{ repeticoes: 8, distancia: 100, modo: 'A2', nado: 'crawl', faixa: 30 }] }).erros.join(), /150 m ou mais/)
  assert.match(validarSerie({ ...base, blocos: [{ repeticoes: 6, distancia: 200, modo: 'A2', nado: 'crawl', faixa: 0 }] }).erros.join(), /descanso mínimo/)
  assert.equal(validarSerie({ ...base, blocos: [{ repeticoes: 6, distancia: 200, modo: 'A2', nado: 'crawl' }] }).serie.blocos[0].faixa, null)
})
