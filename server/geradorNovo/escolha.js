// Gerador novo, Etapa 2 (parte 2): escolha das séries da biblioteca nova.
// Desligado: os treinos continuam com o gerador atual até a Etapa 3. As regras estão em
// docs/PENDENCIAS.md (19, 20, 23, 24, 34, 39) e em _reversa_sdd/forward/biblioteca-nova.md.
//
// O que entra (todas as decisões do usuário, 2026-12-01 a 2026-12-05):
// - Filtros: série ativa, para quem (treino/saúde), parte do treino, público (nível, fase, prova),
//   AC, nados que o atleta nada e material que ele tem.
// - Pesos: fase (3 marcada, 2 sem fase), nível do atleta (×2), resistência na Transição, aeróbica na
//   1ª Acumulação, espera de 4 semanas (gêmea em outro nado: peso 1 por 2 semanas), nunca na mesma semana.
// - Variação de equipamento: só as cadastradas que o atleta pode fazer; sem material ganha peso perto da prova.
import { SEM_PARAR } from '../generator.js'

const DIA = 86_400_000
const dias = (de, ate) => Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA)
// Semana de segunda a domingo (a mesma do gerador atual)
export function semanaDe(iso) {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
}

export const PESOS = {
  marcadaParaFase: 3,
  semFase: 2,
  // Transição: série marcada só para a Acumulação
  soAcumulacaoAerobicaDiaLeve: 3,
  soAcumulacaoAerobica: 1,
  soAcumulacaoResistencia: 1, // (usuário, 2026-12-05: entra, com menos chance que as da Transição)
  soAcumulacaoOutras: 1, // (pendência 19, usuário, 2026-12-06: entram na Transição com pouca chance)
  doNivel: 2, // (usuário, 2026-12-05: as marcadas para o subnível do atleta têm o dobro de chance)
  resistenciaNaTransicao: 1.5, // para quem compete (valor inicial; ajustar nos testes)
  aerobicaNaPrimeiraAcumulacao: 1.5, // (valor inicial; ajustar nos testes)
  // Distribuição do A1/A2/A3 (pendência 18): quanto a proporção alvo puxa o sorteio da principal
  forcaDaDistribuicao: 20,
  limitesDaDistribuicao: [0.25, 4], // (o peso pela proporção fica entre estes; o ajuste do modo faz o resto)
  // Espera (pendência 24): mesma série e nado, 4 semanas; depois peso 1 (contra 3/2 das outras)
  esperaDias: 28,
  depoisDaEspera: 1,
  gemeaDias: 14,
  gemea: 1, // (usuário, 2026-12-05: se ficar discrepante nos testes, subir para 2)
  // Variação sem material (pendência 39): pouca na Acumulação, média na Transição, alta na Realização
  semMaterial: { acumulacao: 1.25, transicao: 1.75, realizacao: 3 },
  // Repetição maior do que o atleta nada sem parar (usuário, 2026-12-05): no máximo o dobro; e de preferência
  // com material nela (a variação com material nesses blocos vale 3 vezes mais; a série sem essa opção, 1/3)
  repeticaoAte: 2,
  comMaterialAcimaDoSemParar: 3,
}

// Nível sem AC (usuário, 2026-12-05): só fazem AC se competem em 50 ou 100
const SEM_AC = ['iniciante1', 'iniciante2', 'intermediario1']
const ESTILOS = ['borboleta', 'costas', 'peito']
// Material da biblioteca nova → o que o atleta marca na anamnese (o kit de paraquedas tem os 3 tamanhos)
const MATERIAL_DO_ATLETA = { paraquedas_p: 'paraquedas', paraquedas_m: 'paraquedas', paraquedas_g: 'paraquedas' }

// Valores de um campo em qualquer lugar dos blocos (trechos, alternância, troca de nado...)
function valoresDe(blocos, campo) {
  const achados = new Set()
  const andar = (x) => {
    if (Array.isArray(x)) return x.forEach(andar)
    if (!x || typeof x !== 'object') return
    for (const [k, v] of Object.entries(x)) {
      if (k === campo && typeof v === 'string' && v) achados.add(v)
      else if (k === 'nados' && campo === 'nado' && Array.isArray(v)) v.forEach((n) => achados.add(n))
      else andar(v)
    }
  }
  andar(blocos)
  return achados
}

export function nadosDaSerie(serie) {
  const nados = valoresDe(serie.blocos, 'nado')
  for (const linha of serie.nadosPorSerie ?? []) {
    for (const c of linha) {
      if (typeof c === 'string') nados.add(c)
      else if (Array.isArray(c)) c.forEach((n) => nados.add(n))
      else for (const x of c?.alterna ?? []) nados.add(x.nado)
    }
  }
  return nados
}

export const temAC = (serie) => [...valoresDe(serie.blocos, 'modo')].some((m) => /\bAC$/.test(m))

// Gêmeas (pendência 24): séries iguais em tudo menos o nado (e o material). O gerador acha sozinho
export function chaveDeGemea(serie) {
  const semNado = (b) => ({
    r: b.repeticoes, d: b.tempo ? `${b.tempo}s` : b.distancia, m: b.modo, c: b.como, meio: Boolean(b.doMeio), cima: Boolean(b.deCima),
    t: b.trechos?.map((x) => [x.metros, x.modo, x.como ?? null]) ?? null,
    a: b.alterna?.map((x) => [x.modo, x.como, x.vezes ?? 1, x.trechos?.map((y) => [y.metros, y.modo]) ?? null]) ?? null,
  })
  return JSON.stringify([serie.vezes, serie.partes, serie.blocos.map(semNado)])
}

// Distâncias de prova → os grupos do cadastro ("Para provas de")
// (fundo, águas abertas e maratona: também as de "400 m ou mais" — usuário, 2026-12-06)
const grupoDaProva = (d) => (d < 400 ? [String(d)] : d === 400 ? ['400+'] : ['400+', d <= 1500 ? 'fundo' : d <= 10000 ? 'aguas' : 'maratona'])

// Contexto do atleta para a escolha:
// { objetivo: 'treino'|'saude', subnivel, fase, etapa, diaLeve, primeiraTransicaoFeita, compete,
//   provas: ['50', '100'...], strokes, secondStroke, worstStroke, estiloDaProva, equipment, data }
export function contextoDaEscolha(athlete, extra = {}) {
  const provas = [...(athlete.provas ?? []), ...(athlete.prova ? [athlete.prova] : [])].filter((p) => p?.distancia)
  return {
    objetivo: 'treino',
    subnivel: athlete.subnivel ?? null,
    compete: provas.length > 0,
    provas: [...new Set(provas.flatMap((p) => grupoDaProva(Number(p.distancia))))],
    // (volta de 3 meses ou mais, na readaptação: só crawl — usuário, 2026-12-06)
    estiloDaProva: athlete.soCrawlNaVolta ? null : provas.find((p) => p.estilo && p.estilo !== 'livre')?.estilo ?? null,
    strokes: athlete.strokes ?? ['crawl'],
    secondStroke: athlete.secondStroke ?? null,
    worstStroke: athlete.worstStroke ?? null,
    equipment: athlete.equipment ?? [],
    // quanto nada sem parar (m) e o tempo do treino (min): regras do solto e da soltura (pendência 38)
    semPararAte: SEM_PARAR[athlete.continuousDistance] ?? null,
    minutos: athlete.sessionMinutes ?? null,
    ...extra,
  }
}

// O atleta consegue nadar os nados da série? (pendência 34: série com estilos escritos — ex.: 50 borboleta +
// 25 costas — só para quem nada medley / os 4 estilos; um estilo só: para quem nada esse estilo)
export function nadaOsNados(serie, ctx) {
  const nados = nadosDaSerie(serie)
  const nada = new Set(ctx.strokes)
  const quatro = ['crawl', ...ESTILOS].every((e) => nada.has(e))
  const estilos = [...nados].filter((n) => ESTILOS.includes(n))
  if (nados.has('medley') || estilos.length > 1) { if (!quatro) return false }
  else if (estilos.length === 1 && !nada.has(estilos[0])) return false
  if (nados.has('melhor_estilo') && !ctx.strokes.some((e) => e !== 'crawl')) return false
  if (nados.has('segundo_estilo') && !ctx.secondStroke) return false
  if (nados.has('pior_estilo') && !ctx.worstStroke) return false
  if (nados.has('estilo_da_prova') && !ctx.estiloDaProva) return false
  return true
}

// Material de uma variação (todas as séries e repetições)
export function materialDaVariacao(v) {
  const m = new Set()
  const juntar = (x) => (Array.isArray(x) ? x.forEach(juntar) : typeof x === 'string' && m.add(x))
  juntar(v.equipamentos)
  juntar(v.porSerie)
  juntar(Object.values(v.porRepeticao ?? {}))
  return m
}
// A variação põe material em todos os blocos com repetição maior do que `ate` metros? (em todas as séries e
// repetições desses blocos). Sem bloco maior: true
export function materialNosLongos(serie, v, ate) {
  return serie.blocos.every((b, i) => {
    if (b.tempo || b.distancia <= ate) return true
    if (v.porSerie) return v.porSerie.every((s) => s[i]?.length)
    if (v.porRepeticao?.[i]) return v.porRepeticao[i].every((m) => m.length)
    return Boolean(v.equipamentos?.[i]?.length)
  })
}
// A prancha não restringe (usuário, 2026-12-06: toda piscina tem; sem ela, o atleta faz sem — aviso no treino)
export const NAO_RESTRINGE = ['prancha']
const podeUsar = (v, ctx) => [...materialDaVariacao(v)].every((x) => NAO_RESTRINGE.includes(x) || ctx.equipment.includes(MATERIAL_DO_ATLETA[x] ?? x))
export const variacoesPossiveis = (serie, ctx) => serie.variacoes.map((v, i) => ({ v, i })).filter(({ v }) => podeUsar(v, ctx))

// Peso de fase de um público (0 = não entra). Tabela "Fases no sorteio": marcada 3, sem fase 2 (também na
// Realização); marcada para outra fase não entra (a Realização não usa as de outra fase)
function pesoDaFase(publico, serie, ctx) {
  const fases = publico.fases ?? []
  if (!ctx.fase || ctx.objetivo === 'saude') return PESOS.semFase
  if (fases.includes(ctx.fase)) return PESOS.marcadaParaFase
  if (!fases.length) return PESOS.semFase
  if (ctx.fase === 'transicao' && fases.length === 1 && fases[0] === 'acumulacao') {
    if (serie.tipo === 'aerobica') return ctx.diaLeve ? PESOS.soAcumulacaoAerobicaDiaLeve : PESOS.soAcumulacaoAerobica
    if (serie.tipo === 'resistencia') return PESOS.soAcumulacaoResistencia
    // (as outras, que não são aeróbicas nem de resistência: entram com pouca chance — pendência 19)
    return PESOS.soAcumulacaoOutras
  }
  return 0
}

// Peso do público para o atleta: 0 se não serve. Nível marcado de outro subnível: nunca (pendência 39)
function pesoDoPublico(publico, serie, ctx) {
  const niveis = publico.niveis ?? []
  if (niveis.length && !niveis.includes(ctx.subnivel)) return 0
  // Prova: quem compete só recebe as da distância da prova-alvo (ou sem prova); condicionamento: todas
  const provas = publico.provas ?? []
  if (ctx.compete && provas.length && !provas.some((p) => ctx.provas.includes(p))) return 0
  const fase = pesoDaFase(publico, serie, ctx)
  return fase * (niveis.length ? PESOS.doNivel : 1)
}

// Solto e soltura (pendência 38, as regras da biblioteca antiga, pelo formato da série):
// - fracionado (4 x 25, 2 x 50): só para quem nada até 100 m sem parar;
// - 400 ou mais: só em treino de mais de 1h30, e menos vezes (peso 0,25).
export const SOLTO = { fracionadoAte: 100, longoAPartirDe: 400, longoAcimaDeMinutos: 90, pesoDoLongo: 0.25 }
export function pesoDoSolto(serie, ctx) {
  const metros = serie.vezes * serie.blocos.reduce((t, b) => t + (b.tempo ? 0 : b.repeticoes * b.distancia), 0)
  const fracionado = metros <= SOLTO.fracionadoAte && serie.blocos.some((b) => b.repeticoes > 1)
  const nadaPouco = ctx.semPararAte !== null && ctx.semPararAte !== undefined && ctx.semPararAte <= SOLTO.fracionadoAte
  if (fracionado && !nadaPouco) return 0
  if (metros >= SOLTO.longoAPartirDe) return ctx.minutos > SOLTO.longoAcimaDeMinutos ? SOLTO.pesoDoLongo : 0
  return 1
}

// A série serve para o atleta nesta parte? Devolve o peso base (0 = não serve)
export function pesoBase(serie, parte, ctx) {
  if (serie.ativa === false) return 0
  if (!(serie.objetivos ?? ['treino']).includes(ctx.objetivo)) return 0
  if (!(serie.partes ?? [serie.parte]).includes(parte)) return 0
  // Modelo da preparação (usuário, 2026-12-06): a série marcada para o Geral, o Específico ou os dois
  if (!(serie.modelos ?? ['geral']).includes(ctx.especifico ? 'especifico' : 'geral')) return 0
  // AC (usuário, 2026-12-05): só depois da 1ª Transição da periodização; Iniciante 1 e 2 e Intermediário 1
  // só se competem em 50 ou 100
  if (temAC(serie)) {
    if (!ctx.primeiraTransicaoFeita) return 0
    if (SEM_AC.includes(ctx.subnivel) && !ctx.provas.some((p) => p === '50' || p === '100')) return 0
  }
  if (!nadaOsNados(serie, ctx)) return 0
  if (!variacoesPossiveis(serie, ctx).length) return 0
  let peso = Math.max(0, ...[serie, ...(serie.outrosPublicos ?? [])].map((p) => pesoDoPublico(p, serie, ctx)))
  if (!peso) return 0
  if (parte === 'solto' || parte === 'soltura') peso *= pesoDoSolto(serie, ctx)
  // Repetição até o dobro do que nada sem parar; passando do que ele nada, de preferência com material
  if (ctx.semPararAte) {
    const maior = Math.max(0, ...serie.blocos.map((b) => (b.tempo ? 0 : b.distancia)))
    if (maior > PESOS.repeticaoAte * ctx.semPararAte) return 0
    if (maior > ctx.semPararAte && !variacoesPossiveis(serie, ctx).some(({ v }) => materialNosLongos(serie, v, ctx.semPararAte))) {
      peso /= PESOS.comMaterialAcimaDoSemParar
    }
  }
  if (!peso) return 0
  if (ctx.objetivo === 'treino') {
    if (ctx.fase === 'transicao' && ctx.compete && serie.tipo === 'resistencia') peso *= PESOS.resistenciaNaTransicao
    if (ctx.fase === 'acumulacao' && !ctx.primeiraTransicaoFeita && serie.tipo === 'aerobica') peso *= PESOS.aerobicaNaPrimeiraAcumulacao
  }
  return peso
}

// Espera (pendência 24). usos = [{ id, data }] das séries já usadas pelo atleta (data ISO).
// Devolve { fora, peso }: fora = não pode agora; peso = o peso que substitui o base (null = o base).
// O aquecimento, o solto e a soltura não têm espera: podem repetir à vontade (usuário, 2026-12-05 e 2026-12-06).
export function espera(serie, parte, ctx, usos, porId) {
  if (['aquecimento', 'solto', 'soltura'].includes(parte) || !usos?.length) return { fora: false, peso: null }
  const semana = semanaDe(ctx.data)
  const gemea = chaveDeGemea(serie)
  // (o último uso da própria série: quando todas estão na espera, sai a que está há mais tempo sem sair)
  const ultimoUso = usos.reduce((u, x) => (x.id === serie.id && x.data > (u ?? '') ? x.data : u), null)
  let peso = null
  for (const u of usos) {
    const outra = porId.get(u.id)
    if (!outra) continue
    const mesma = u.id === serie.id
    const irma = !mesma && chaveDeGemea(outra) === gemea
    if (!mesma && !irma) continue
    if (semanaDe(u.data) === semana) return { fora: true, peso: null, ultimoUso: ultimoUso ?? u.data }
    const passaram = dias(u.data, ctx.data)
    if (mesma && passaram < PESOS.esperaDias) return { fora: true, peso: null, ultimoUso: ultimoUso ?? u.data }
    const p = mesma ? PESOS.depoisDaEspera : passaram < PESOS.gemeaDias ? PESOS.gemea : null
    if (p !== null) peso = peso === null ? p : Math.min(peso, p)
  }
  return { fora: false, peso }
}

function sortear(opcoes, random) {
  const total = opcoes.reduce((s, o) => s + o.peso, 0)
  let r = random() * total
  for (const o of opcoes) {
    r -= o.peso
    if (r < 0) return o
  }
  return opcoes.at(-1)
}

// Variação de equipamento (pendência 39): só as cadastradas que o atleta pode fazer; série + variação
// usada na periodização perde a vez para as outras; sem material ganha peso conforme a fase.
// usosDaSerie = [{ variacao }] dos usos desta série na periodização
export function escolherVariacao(serie, ctx, usosDaSerie = [], random = Math.random) {
  const possiveis = variacoesPossiveis(serie, ctx)
  if (!possiveis.length) return null
  const usadas = new Set(usosDaSerie.map((u) => u.variacao))
  const novas = possiveis.filter(({ i }) => !usadas.has(i))
  const lista = novas.length ? novas : possiveis
  const fator = PESOS.semMaterial[ctx.fase] ?? 1
  const longos = ctx.semPararAte && serie.blocos.some((b) => !b.tempo && b.distancia > ctx.semPararAte)
  const peso = (x) => (materialDaVariacao(x.v).size ? 1 : fator) *
    (longos && materialNosLongos(serie, x.v, ctx.semPararAte) ? PESOS.comMaterialAcimaDoSemParar : 1)
  return sortear(lista.map((x) => ({ ...x, peso: peso(x) })), random).i
}

// ---------- Distribuição do A1/A2/A3 na principal (pendência 18, usuário, 2026-12-06) ----------
// Metros de cada modo na série (sem modo = A1; o resto — forte, AC, RP, NEG, POS... — fica em "outros")
export function metrosPorModo(serie) {
  const m = { A1: 0, A2: 0, A3: 0, outros: 0 }
  for (const b of serie.blocos) {
    if (b.tempo) continue
    const modos = b.alterna?.length ? b.alterna.map((x) => x.modo) : b.trechos?.length ? b.trechos.map((t) => t.modo) : [b.modo]
    const metros = (serie.vezes ?? 1) * b.repeticoes * b.distancia / modos.length
    for (const modo of modos) {
      const k = !modo || modo === 'A1' ? 'A1' : modo === 'A2' || modo === 'A3' ? modo : 'outros'
      m[k] += metros
    }
  }
  return m
}
// Distância entre a proporção dos metros (do total da principal) e o alvo de A1, A2 e A3 (forte, AC, RP, NEG
// e POS ficam livres). Ao quadrado: o modo mais longe do alvo pesa mais (assim o A3 abaixo do alvo puxa o A2
// para cima, em vez de ficar parado).
function distanciaDoAlvo(m, alvo) {
  const total = m.A1 + m.A2 + m.A3 + m.outros
  return Object.entries(alvo).reduce((t, [k, v]) => t + ((total ? (m[k] ?? 0) / total : 0) - v) ** 2, 0)
}
// Peso de cada série pela proporção: as que aproximam os metros da fase (até aqui) do alvo ganham;
// as que afastam perdem. O alvo é uma tendência, não uma trava (a série continua podendo sair).
export function pesoDaDistribuicao(serie, ctx, usos) {
  const alvo = ctx.alvoDosModos
  if (!alvo) return 1
  const ate = metrosDaFase(ctx, usos)
  const daSerie = metrosPorModo(serie)
  const depois = Object.fromEntries(Object.keys(ate).map((k) => [k, ate[k] + daSerie[k]]))
  const [min, max] = PESOS.limitesDaDistribuicao
  return Math.min(max, Math.max(min, Math.exp(PESOS.forcaDaDistribuicao * (distanciaDoAlvo(ate, alvo) - distanciaDoAlvo(depois, alvo)))))
}

// Metros da principal na fase até aqui (os usos guardam os metros de cada modo)
function metrosDaFase(ctx, usos) {
  const ate = { A1: 0, A2: 0, A3: 0, outros: 0 }
  for (const u of usos) {
    if (u.parte !== 'principal' || u.fase !== ctx.fase || !u.modos) continue
    for (const k of Object.keys(ate)) ate[k] += u.modos[k] ?? 0
  }
  return ate
}

// Ajuste do modo (usuário, 2026-12-06): além do sorteio, a série escolhida tem o modo de alguns blocos
// mudado um degrau (A1 ↔ A2 ↔ A3) quando isso aproxima a fase do alvo. Só blocos inteiros, simples (sem
// alternância, trechos ou tempo) e em A1, A2 ou A3; sem A3 quando o dia não pode ter A3.
const ACIMA = { '': 'A2', A1: 'A2', A2: 'A3' }
const ABAIXO_DO_MODO = { A2: 'A1', A3: 'A2' }
export function ajustarModosAoAlvo(serie, ctx, usos, { semA3 = false } = {}) {
  if (!ctx.alvoDosModos) return serie
  // Os dias que podem ter A3 compensam os que não podem (sem A3 seguido, recuperação): o alvo do A3 nesses
  // dias cresce na proporção dos metros da fase feitos em dias sem A3 (até o dobro)
  const daFase = usos.filter((u) => u.parte === 'principal' && u.fase === ctx.fase && u.modos)
  const metros = (lista) => lista.reduce((t, u) => t + u.modos.A1 + u.modos.A2 + u.modos.A3 + u.modos.outros, 0)
  const todos = metros(daFase)
  const comA3 = metros(daFase.filter((u) => !u.semA3))
  const compensa = !semA3 && ctx.alvoDosModos.A3 && todos && comA3 ? Math.min(2, todos / comA3) : 1
  const alvo = compensa > 1 ? { ...ctx.alvoDosModos, A3: ctx.alvoDosModos.A3 * compensa } : ctx.alvoDosModos
  const ate = metrosDaFase(ctx, usos)
  let atual = serie
  let distancia = distanciaDoAlvo(somar(ate, metrosPorModo(atual)), alvo)
  for (let passo = 0; passo < atual.blocos.length * 2; passo++) {
    let melhor = null
    atual.blocos.forEach((b, i) => {
      // (alternando nados no mesmo modo: muda o modo de todos juntos; modos diferentes ou trechos: fica)
      const alterna = b.alterna?.length ? b.alterna : null
      if (alterna && (alterna.some((x) => x.trechos?.length || (x.modo ?? '') !== (alterna[0].modo ?? '')))) return
      const modo = alterna ? alterna[0].modo ?? '' : b.modo ?? ''
      if (b.tempo || b.trechos?.length || !['', 'A1', 'A2', 'A3'].includes(modo)) return
      for (const novo of [ACIMA[modo], ABAIXO_DO_MODO[modo]]) {
        if (!novo || (novo === 'A3' && (semA3 || alvo.A3 === undefined))) continue
        const bloco = { ...b, modo: novo, ...(alterna && { alterna: alterna.map((x) => ({ ...x, modo: novo })) }) }
        const tentativa = { ...atual, blocos: atual.blocos.map((x, k) => (k === i ? bloco : x)) }
        const d = distanciaDoAlvo(somar(ate, metrosPorModo(tentativa)), alvo)
        if (d < distancia - 1e-9 && (!melhor || d < melhor.d)) melhor = { d, tentativa }
      }
    })
    if (!melhor) break
    atual = melhor.tentativa
    distancia = melhor.d
  }
  return atual
}
const somar = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + (b[k] ?? 0)]))

// Candidatas de uma parte, com o peso de cada uma (para o sorteio e para os testes).
// opcoes.cabe(serie) = false tira a série (tempo, volume: parte 3)
export function candidatas(series, parte, ctx, usos = [], opcoes = {}) {
  const porId = new Map(series.map((s) => [s.id, s]))
  const lista = []
  for (const serie of series) {
    const base = pesoBase(serie, parte, ctx)
    if (!base || (opcoes.cabe && !opcoes.cabe(serie))) continue
    const e = espera(serie, parte, ctx, usos, porId)
    const distribuicao = parte === 'principal' ? pesoDaDistribuicao(serie, ctx, usos) : 1
    lista.push({ serie, base, fora: e.fora, ultimoUso: e.ultimoUso ?? null, peso: (e.peso === null ? base : e.peso) * distribuicao })
  }
  return lista
}

// Escolhe a série e a variação de uma parte. Sem nenhuma fora da espera: a que esperou mais
// (pendência 24: o treino nunca fica sem série). Devolve { serie, variacao } ou null.
export function escolherSerie(series, parte, ctx, usos = [], { random = Math.random, cabe = null, soLivres = false } = {}) {
  const todas = candidatas(series, parte, ctx, usos, { cabe })
  if (!todas.length) return null
  const livres = todas.filter((c) => !c.fora)
  if (soLivres && !livres.length) return null
  const escolhida = livres.length ? sortear(livres, random)
    : todas.reduce((a, b) => ((a.ultimoUso ?? '') <= (b.ultimoUso ?? '') ? a : b))
  const serie = escolhida.serie
  return { serie, variacao: escolherVariacao(serie, ctx, usos.filter((u) => u.id === serie.id), random) }
}
