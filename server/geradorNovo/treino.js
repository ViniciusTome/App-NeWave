// Gerador novo, Etapa 3: monta o treino do dia com a biblioteca nova (séries do admin) no lugar da biblioteca
// antiga. Liga pela chave `geradorNovo.ligado` das regras (ou GERADOR_NOVO=1/0 no servidor). A conta do
// tempo e dos metros de cada parte é a mesma do gerador atual (tempo da aula, fase, feedback, redução da etapa);
// muda de onde vêm as séries e o card (formato do caderno). Regras: _reversa_sdd/forward/biblioteca-nova.md.
import {
  NOMES_DAS_PARTES, fatiasDasPrincipais, metragemProibida, nadoContinuo, pesosDasPartes, reducaoDaEtapa, segundosPorMetro, soRitmoLeve, tempoMorto,
} from '../generator.js'
import { borboletaLongaComPe, borboletaLongaPode, partsForLevel, pauseOf } from '../series/regras.js'
import { metrosDaSerie, textoDaSerie } from '../bibliotecaNova.js'
import { montarTecnica, parteDaTecnica } from '../tecnica/index.js'
import { ajustarModosAoAlvo, contextoDaEscolha, materialDaVariacao, metrosPorModo, pesoBase, variacoesPossiveis } from './escolha.js'
import { chanceDoComplemento, divisaoDaPrincipal, montarPrincipal, partesDoDiaDeVolume, podeTerDiaDeVolume, serieQueCabe, soVelocista } from './montagem.js'
import { contextoDaSaude, velocidadeNaSaude } from './saude.js'
import { segundosDaSerie } from './tempo.js'
import { cadernoDaSerie } from './caderno.js'

// Valores iniciais do app (o usuário ajusta). Quem compete só 50/100 (pendências 40 e 42, usuário 2026-12-06):
// teto de metros por treino e um pouco mais de descanso (o treino fica mais curto que a aula)
export const VELOCISTA = { tetoSo50: 1000, tetoCom100: 1500, maisDescansoPorRepeticao: 5, maisIntervaloEntreSeries: 30, metrosDoComplemento: 150, aquecimentoDoTeto: 0.2 }

// A chave: regras.geradorNovo.ligado; a variável GERADOR_NOVO (1/0) manda mais
export function geradorNovoLigado(rules, env = process.env) {
  if (env.GERADOR_NOVO === '1') return true
  if (env.GERADOR_NOVO === '0') return false
  return Boolean(rules.geradorNovo?.ligado)
}

// Usos das séries da biblioteca nova nos treinos já feitos (para a espera de 4 semanas e as variações)
export const usosDoHistorico = (historico = []) => historico.flatMap((t) =>
  (t.plan?.montagem ?? []).filter((m) => m?.novo).map((m) => ({
    id: m.id, data: t.date, variacao: m.variacao, fase: t.plan?.fase ?? null, parte: m.parte,
    ...(m.parte === 'principal' && m.serie && { modos: metrosPorModo(m.serie) }),
  })))

// Intensidade de cada modo, do jeito do gerador atual (A3: forte, RP, A3 e AC até 10; leve: sem modo, A1, solto)
const FORTES = new Set(['forte', 'RP', 'A3', '5 AC', '10 AC'])
const LEVES = new Set(['', 'A1', 'solto'])
const modosDaSerie = (serie) => serie.blocos.flatMap((b) => [b.modo ?? '', ...(b.alterna ?? []).map((x) => x.modo ?? ''), ...(b.trechos ?? []).map((t) => t.modo ?? '')])
export const intensidadeDoModo = (m) => (FORTES.has(m) ? 'A3' : LEVES.has(m ?? '') ? 'A1' : 'A2')
export const temA3 = (serie) => modosDaSerie(serie).some((m) => FORTES.has(m))
export const soLeve = (serie) => modosDaSerie(serie).every((m) => LEVES.has(m ?? ''))

// Nado de verdade de um nado escrito (melhor estilo, 2º, pior, estilo da prova, livre)
function nadoReal(athlete, nado) {
  const mapa = { melhor_estilo: athlete.bestStroke, segundo_estilo: athlete.secondStroke, pior_estilo: athlete.worstStroke, estilo_da_prova: athlete.prova?.estilo, livre: 'crawl' }
  return (nado in mapa ? mapa[nado] : nado) || 'crawl'
}
// Metros de cada estilo da série (o "estilos" das partes)
export function estilosDaSerie(serie, athlete) {
  const m = {}
  const somar = (e, metros) => { if (e === 'medley') for (const x of ['borboleta', 'costas', 'peito', 'crawl']) m[x] = (m[x] ?? 0) + metros / 4; else m[e] = (m[e] ?? 0) + metros }
  serie.blocos.forEach((b) => {
    if (b.tempo) return
    const total = serie.vezes * b.repeticoes * b.distancia
    const nados = b.alterna?.length ? b.alterna.map((x) => x.nado ?? b.nado) : b.troca?.nados?.length ? b.troca.nados : [b.nado]
    nados.forEach((n) => somar(nadoReal(athlete, n), total / nados.length))
  })
  return Object.fromEntries(Object.entries(m).map(([e, v]) => [e, Math.round(v)]))
}

// Um pouco mais de descanso (velocista): +5" em cada repetição e +30" entre as séries
function comMaisDescanso(serie) {
  return {
    ...serie,
    intervaloSeries: serie.intervaloSeries ? serie.intervaloSeries + VELOCISTA.maisIntervaloEntreSeries : serie.intervaloSeries,
    blocos: serie.blocos.map((b) => ({ ...b, ...(b.descanso && { descanso: b.descanso + VELOCISTA.maisDescansoPorRepeticao }) })),
  }
}

// O que a parte mostra, a partir da montagem guardada no plano (serve também para refazer com um tempo novo ou
// outra metragem): texto, card do caderno, intensidades, nado, material, minutos e estilos
// Alívio (pendência 17): vale na principal, na perna e nas outras partes com modo; nunca na velocidade
// Quem não marcou prancha no perfil recebe a série com prancha e este aviso
export const SEM_PRANCHA = 'Se não tiver prancha, faça sem.'
const PARTES_SEM_ALIVIO = ['velocidade', 'aquecimento', 'solto', 'soltura']
export function escritaDaMontagem(rules, athleteDoTreino, m) {
  const alivio = PARTES_SEM_ALIVIO.includes(m.parte) ? 0 : athleteDoTreino.alivio ?? 0
  const athlete = alivio === (athleteDoTreino.alivio ?? 0) ? athleteDoTreino : { ...athleteDoTreino, alivio }
  const doAtleta = m.maisDescanso ? { ...athlete, maisDescanso: VELOCISTA.maisDescansoPorRepeticao } : athlete
  const daMontagem = alivio >= 2 ? modosAbaixo(m.serie, 'alivio') : m.serie
  const serie = m.maisDescanso ? comMaisDescanso(daMontagem) : daMontagem
  const variacao = m.variacao ?? 0
  const texto = textoDaSerie(serie, variacao)
  const material = [...materialDaVariacao(serie.variacoes?.[variacao] ?? {})]
  const semPrancha = material.includes('prancha') && athlete.equipment && !athlete.equipment.includes('prancha')
  const observacao = [serie.observacao, semPrancha && SEM_PRANCHA].filter(Boolean).join(' ')
  return {
    serieTexto: texto,
    texto,
    caderno: cadernoDaSerie(rules, doAtleta, serie, variacao, { semTempos: ['aquecimento', 'solto', 'soltura'].includes(m.parte), soNado: m.parte === 'aquecimento' }),
    ...(m.parte === 'principal' && { intensidades: { tipo: 'modos', unidade: 'serie_toda', valores: [...new Set(modosDaSerie(serie).map(intensidadeDoModo))] } }),
    nado: nadoReal(athlete, serie.blocos[0]?.nado),
    material,
    ...(observacao && { observacao }),
    minutos: Math.round(segundosDaSerie(rules, doAtleta, serie) / 60),
    estilos: estilosDaSerie(serie, athlete),
  }
}

// O treino do dia. Devolve { partes, faltas } ou null (nenhuma série principal serve: fica o gerador atual).
// `usos` recebe as séries usadas (a periodização inteira enxerga o que já saiu).
export function montarTreinoNovo({
  rules, biblioteca, athlete, pace, random = Math.random, recentes = null, proibidas = [], fatorPrincipal = 1, tecnica = null, estadoTecnica = null,
  volumeDaEtapa = 1, numero = 1, usos, deSaude = false, fatorDaSaude = 1, primeiraTransicaoFeita = false, progressoDaFase = 0,
  reserva = null, // (parte, metros, athlete) => { parte, segundos } da biblioteca antiga, quando a nova não tem série
}) {
  const data = athlete.dataDoTreino
  const ctx = deSaude ? contextoDaSaude(athlete, { data })
    : contextoDaEscolha(athlete, { fase: athlete.fase ?? 'acumulacao', data, primeiraTransicaoFeita })
  // Distribuição do A1/A2/A3 na principal (pendência 18): a proporção alvo do subnível na fase
  if (!deSaude) ctx.alvoDosModos = rules.geradorNovo?.distribuicaoDosModos?.[ctx.fase]?.[athlete.subnivel] ?? null
  const velocista = !deSaude && soVelocista(ctx)
  const doAtleta = velocista ? { ...athlete, maisDescanso: VELOCISTA.maisDescansoPorRepeticao } : athlete
  const leve = soRitmoLeve(rules, athlete) || Boolean(athlete.soLeve) || athlete.fatorDaVelocidade === 0
  const semVelocidade = leve || (athlete.velocidadeDoIntermediario === 'recem' && athlete.fase === 'acumulacao') ||
    (deSaude && !velocidadeNaSaude(random))
  // Partes: quem compete só 50/100 → aquecimento, técnica, complemento (sorteado), série principal 1 e 2
  // (sorteada), sem perna (pendência 40); os outros → as estruturas do nível, como hoje
  let estrutura = velocista
    ? ['aquecimento', ...(random() < chanceDoComplemento(ctx, progressoDaFase) ? ['complemento'] : []), 'principal']
    : partsForLevel(rules, athlete.level, athlete.sessionMinutes).filter((p, i, todas) => !semVelocidade ||
      (p !== 'velocidade' && !(p === 'solto' && todas[i - 1] === 'velocidade' && deSaude)))
  // Dia de volume (pendência 35): no dia marcado pela periodização (`diaDeVolume`), treino de menos de 90 min
  // só com aquecimento, perna (acima de 60 min), a principal e 100 m de soltura (sem soltura em 30 min);
  // sem técnica, velocidade nem solto
  const volume = athlete.diaDeVolume && !velocista && !deSaude && !athlete.serieDeTeste && podeTerDiaDeVolume(ctx, athlete.level)
    ? partesDoDiaDeVolume(athlete.sessionMinutes) : null
  if (volume) estrutura = ['aquecimento', ...(volume.partes.perna ? ['perna'] : []), 'principal', ...(volume.soltura ? ['soltura'] : [])]
  if (athlete.serieDeTeste) {
    const primeira = estrutura.indexOf('principal')
    estrutura = estrutura.filter((p, i) => p !== 'principal' || i === primeira)
  }
  const pausas = estrutura.map((p) => pauseOf(rules, p)).filter(Boolean)
  const trocas = Math.max(0, estrutura.filter((p) => !pauseOf(rules, p)).length - 1 + (athlete.serieDeTeste ? 1 : 0))
  const segundosLivres = (athlete.sessionMinutes - pausas.reduce((s, p) => s + p.minutos, 0)) * 60 - trocas * tempoMorto(rules)
  const porMetro = segundosPorMetro(rules, athlete, pace)
  const metrosDoTreino = segundosLivres / porMetro
  const multiplo = rules.divisao?.multiplo ?? 50
  const pesoDa = (p) => (volume?.partes[p] !== undefined ? volume.partes[p] * 100 : (pesosDasPartes(rules)[p] ?? 0) * (p === 'velocidade' ? athlete.fatorDaVelocidade ?? 1 : 1))
  const reducao = reducaoDaEtapa(rules, estrutura, segundosLivres * Math.max(0, 1 - volumeDaEtapa), numero)
  // Recuperação e Acumulação sem A3: as séries fortes saem (se houver outra que sirva)
  const semA3 = proibidas.includes('A3')
  // Regras de estilo (peito com palmar + boia, borboleta longa, volta da parada): só séries com uma variação que
  // respeite; a variação sorteada que não respeita troca por uma que respeita
  const comEstilo = (parte) => (s) => variacoesPermitidas(rules, athlete, ctx, s, parte).length > 0
  // (o treino depois da série balizadora: sem repetições da metragem dela na principal — usuário, 2026-12-06)
  const semRep = metragemProibida(proibidas)
  const sem100 = Boolean(semRep)
  const com100 = (s) => s.blocos.some((b) => !b.tempo && b.distancia === semRep)
  const filtroDaPrincipal = (s) => (!semA3 || !temA3(s)) && (!leve || soLeve(s)) && (!sem100 || !com100(s)) && comEstilo('principal')(s)
  const acertarVariacao = (r, parte) => {
    if (!r || variacaoPermitida(rules, athlete, r.serie, r.serie.variacoes?.[r.variacao], parte)) return r
    const ok = variacoesPermitidas(rules, athlete, ctx, r.serie, parte)
    return ok.length ? { ...r, variacao: ok[0].i } : r
  }

  const teto = ctx.provas.includes('100') ? VELOCISTA.tetoCom100 : VELOCISTA.tetoSo50
  const faltas = []
  const escolhidas = new Map() // posição na estrutura → [{ parte, titulo, r }]
  const usar = (r, parte = null, semA3DoUso = false) => usos.push({
    id: r.original.id, data, variacao: r.variacao, fase: ctx.fase, parte,
    ...(parte === 'principal' && { modos: metrosPorModo(r.serie), ...(semA3DoUso && { semA3: true }) }),
  })
  let usado = 0

  // Técnica (educativos da biblioteca de técnica): no aquecimento ou no solto depois da velocidade; quem
  // compete só 50/100 tem técnica em todo treino, depois do aquecimento
  const soltoDepoisDaVelocidade = estrutura.some((p, i) => p === 'solto' && estrutura[i - 1] === 'velocidade')
  const parteComTecnica = !tecnica || volume ? null : velocista ? 'aquecimento' : parteDaTecnica({ tecnica, athlete, soltoDepoisDaVelocidade, random })
  const tecnicas = new Map()

  estrutura.forEach((parte, i) => {
    if (parte === 'principal' || pauseOf(rules, parte)) return
    let metros = parte === 'complemento' ? VELOCISTA.metrosDoComplemento
      : volume && parte === 'soltura' ? volume.soltura
      : Math.max(0, Math.round(((metrosDoTreino * pesoDa(parte)) / 100 - (reducao[parte] ?? 0) / porMetro) / multiplo) * multiplo)
    // (velocista: o aquecimento é uma parte do teto, não da aula toda)
    if (velocista && parte === 'aquecimento') metros = Math.min(metros, Math.round((teto * VELOCISTA.aquecimentoDoTeto) / multiplo) * multiplo)
    if (metros <= 0) return
    const filtro = parte === 'velocidade' && semA3 ? (s) => !temA3(s) && comEstilo(parte)(s) : comEstilo(parte)
    // (solto e soltura com menos de 100 m: a menor série, 100 m, como a biblioteca antiga fazia)
    const r = acertarVariacao(serieQueCabe(biblioteca, parte, metros, ctx, usos, doAtleta, { random, filtro }) ??
      (parte === 'velocidade' && semA3 ? serieQueCabe(biblioteca, parte, metros, ctx, usos, doAtleta, { random, filtro: comEstilo(parte) }) : null) ??
      (['solto', 'soltura'].includes(parte) && metros < 100 ? serieQueCabe(biblioteca, parte, 100, ctx, usos, doAtleta, { random, filtro }) : null), parte)
    if (!r) {
      // Nenhuma série da biblioteca nova serve: a da biblioteca antiga, só nesse caso (e o plano anota)
      faltas.push(parte)
      const antiga = parte !== 'complemento' && reserva ? reserva(parte, metros, athlete) : null
      if (antiga) {
        escolhidas.set(i, [{ antiga: antiga.parte }])
        usado += antiga.segundos
      }
      return
    }
    usar(r, parte)
    escolhidas.set(i, [{ parte, titulo: parte === 'complemento' ? 'Complemento' : NOMES_DAS_PARTES[parte], r }])
    usado += segundosDaSerie(rules, doAtleta, r.serie)
    const comTecnica = parte === parteComTecnica && (parte === 'aquecimento' || estrutura[i - 1] === 'velocidade')
    if (comTecnica) {
      const t = montarTecnica({ tecnica, athlete, parte, pace, random, recentes, estado: estadoTecnica })
      if (t) {
        tecnicas.set(i, t)
        // (a técnica é uma parte a mais no card: mais uma troca)
        usado += t.segundos + tempoMorto(rules)
      }
    }
  })

  let continuo = null
  if (athlete.serieDeTeste) {
    const nc = nadoContinuo(rules, athlete, pace)
    continuo = nc.continuo
    usado += nc.segundos
  }

  // A principal: o tempo que sobrou (com o feedback e a etapa), em metros
  const reducaoTotal = Object.values(reducao).reduce((x, y) => x + y, 0)
  const tempoDasPrincipais = Math.max(0, segundosLivres - usado - reducaoTotal) * fatorPrincipal
  let metrosDaPrincipal = Math.floor(tempoDasPrincipais / porMetro / 25) * 25
  if (deSaude) metrosDaPrincipal = Math.floor((metrosDaPrincipal * Math.min(1, fatorDaSaude)) / 25) * 25
  if (velocista) {
    const outros = [...escolhidas.values()].flat().reduce((t, x) => t + (x.r?.metros ?? x.antiga.metros), 0) + [...tecnicas.values()].reduce((t, x) => t + x.metros, 0)
    metrosDaPrincipal = Math.max(0, Math.min(metrosDaPrincipal, teto - outros))
  }
  const posicoes = estrutura.flatMap((p, i) => (p === 'principal' ? [i] : []))
  let principal2 = null
  if (velocista) principal2 = divisaoDaPrincipal(ctx, random)
  else if (posicoes.length >= 2 && !athlete.umaPrincipal) {
    const fatias = fatiasDasPrincipais(rules, posicoes.length, tempoDasPrincipais, porMetro, random)
    if (fatias.length === 2) principal2 = fatias.map((f) => f / (fatias[0] + fatias[1]))
  }
  const opcoes = { nivel: athlete.level, saude: deSaude, principal2, random, filtro: filtroDaPrincipal }
  let p = montarPrincipal(biblioteca, metrosDaPrincipal, ctx, usos, doAtleta, opcoes)
  if (!p.series.length) p = montarPrincipal(biblioteca, metrosDaPrincipal, ctx, usos, doAtleta, { ...opcoes, filtro: comEstilo('principal') })
  if (!p.series.length) return null
  // A principal escolhida pelos metros passa do tempo da aula (os intervalos entre as séries, o descanso do nível):
  // escolhe de novo com menos metros, na proporção do que passou (simulação da Etapa 3.5: o Iniciante 1 de 45 min
  // chegava a 48–54 min)
  // (cada série a mais é uma parte a mais no card: mais uma troca)
  const segundosDa = (pp) => pp.series.reduce((t, r) => t + segundosDaSerie(rules, doAtleta, r.serie), 0) +
    (pp.velocidadeDaSobra ? segundosDaSerie(rules, doAtleta, pp.velocidadeDaSobra.serie) : 0) +
    (pp.series.length - 1 + (pp.velocidadeDaSobra ? 1 : 0)) * tempoMorto(rules)
  if (!volume && segundosDa(p) > tempoDasPrincipais + 60) {
    // (algumas metragens menores; fica a que chega mais perto do tempo sem passar — ou, se nenhuma couber, a mais curta)
    const proporcao = tempoDasPrincipais / segundosDa(p)
    const tentativas = [...new Set([proporcao, proporcao + 0.08, proporcao + 0.16, proporcao - 0.08]
      .map((k) => Math.floor((metrosDaPrincipal * k) / 25) * 25).filter((m) => m >= 100 && m < metrosDaPrincipal))]
    let melhor = { p, metros: metrosDaPrincipal, s: segundosDa(p) }
    for (const m of tentativas) {
      const q = montarPrincipal(biblioteca, m, ctx, usos, doAtleta, opcoes)
      if (!q.series.length) continue
      const sq = segundosDa(q)
      const cabe = (x) => x <= tempoDasPrincipais + 60
      if ((cabe(sq) && (!cabe(melhor.s) || sq > melhor.s)) || (!cabe(sq) && !cabe(melhor.s) && sq < melhor.s)) melhor = { p: q, metros: m, s: sq }
    }
    p = melhor.p
    metrosDaPrincipal = melhor.metros
  }
  p.series = p.series.map((r) => acertarVariacao(r, 'principal'))
  // Dia de volume (pendência 35): a principal não chega no tempo da aula → uma série de velocidade ou de perna no
  // tempo que sobra, sem mexer na principal (usuário, 2026-12-06: no lugar da 2ª série principal; o treino pode ficar
  // com menos metros). A perna só se o dia ainda não tem perna; a velocidade antes da principal, a perna depois
  let extraDoVolume = null
  if (volume) {
    const gastos = p.series.reduce((s, r) => s + segundosDaSerie(rules, doAtleta, r.serie), 0)
    const resto = segundosLivres - usado - reducaoTotal - gastos - tempoMorto(rules)
    const opcoesDoExtra = [...(estrutura.includes('perna') ? [] : ['perna']), 'velocidade'].sort(() => random() - 0.5)
    const base = Math.floor(resto / porMetro / 25) * 25
    for (const parte of opcoesDoExtra) {
      const filtro = parte === 'velocidade' && semA3 ? (s) => !temA3(s) && comEstilo(parte)(s) : comEstilo(parte)
      for (const m of [base, Math.floor((base * 0.75) / 25) * 25, Math.floor((base * 0.5) / 25) * 25].filter((x) => x >= 100)) {
        const c = acertarVariacao(serieQueCabe(biblioteca, parte, m, ctx, usos, doAtleta, { random, filtro }), parte)
        if (c && segundosDaSerie(rules, doAtleta, c.serie) <= resto * 1.05) {
          extraDoVolume = { parte, titulo: NOMES_DAS_PARTES[parte], r: c }
          break
        }
      }
      if (extraDoVolume) break
    }
  }
  // Distribuição do A1/A2/A3 (pendência 18): o modo de alguns blocos muda um degrau para aproximar a fase do
  // alvo (fora do dia leve; sem A3 onde o dia não pode). Uma série por vez, contando a anterior.
  if (ctx.alvoDosModos && !leve) {
    const semA3DoDia = semA3 || proibidas.includes('A3parcial')
    const vistos = [...usos]
    p.series = p.series.map((r) => {
      const serie = ajustarModosAoAlvo(r.serie, ctx, vistos, { semA3: semA3DoDia })
      vistos.push({ parte: 'principal', fase: ctx.fase, modos: metrosPorModo(serie), semA3: semA3DoDia })
      return serie === r.serie ? r : { ...r, serie, modosAjustados: true }
    })
  }
  const semA3NoDia = semA3 || proibidas.includes('A3parcial') || leve
  if (p.velocidadeDaSobra) p.velocidadeDaSobra = acertarVariacao(p.velocidadeDaSobra, 'velocidade')
  p.series.forEach((r) => usar(r, 'principal', semA3NoDia))
  if (p.velocidadeDaSobra) usar(p.velocidadeDaSobra, 'velocidade')
  // Títulos: velocista → Série principal 1 e 2 (usuário, 2026-12-06); os outros → Série principal, 2ª série principal...
  const titulo = (k, total) => (velocista && total > 1 ? `Série principal ${k + 1}` : k === 0 ? NOMES_DAS_PARTES.principal : `${k + 1}ª série principal`)
  // (velocista: a velocidade da sobra é a Série principal 2 — pendência 40)
  const total = p.series.length + (velocista && p.velocidadeDaSobra ? 1 : 0)
  const principais = p.series.map((r, k) => ({ parte: 'principal', titulo: titulo(k, total), r }))
  // (com duas principais na estrutura, a 2ª fica no lugar dela, depois da perna; as outras, juntas da 1ª)
  if (posicoes.length >= 2 && principal2 && !velocista && principais.length >= 2) {
    escolhidas.set(posicoes[0], [principais[0]])
    escolhidas.set(posicoes[1], principais.slice(1))
  } else escolhidas.set(posicoes[0], principais)
  if (p.velocidadeDaSobra) escolhidas.get(posicoes[0]).push({ parte: 'velocidade', titulo: velocista ? titulo(total - 1, total) : NOMES_DAS_PARTES.velocidade, r: p.velocidadeDaSobra })
  if (extraDoVolume) {
    usar(extraDoVolume.r, extraDoVolume.parte)
    const lista = escolhidas.get(posicoes[0])
    if (extraDoVolume.parte === 'velocidade') lista.unshift(extraDoVolume)
    else lista.push(extraDoVolume)
  }

  // A parte do treino no formato de sempre + o card do caderno
  const parteNova = ({ parte, titulo: t, r }) => {
    const montagem = { novo: true, parte, id: r.original.id, variacao: r.variacao ?? 0, inteira: Boolean(r.inteira), serie: r.serie, original: r.original, ...(velocista && { maisDescanso: true }) }
    return { parte, titulo: t, serieId: `nova:${r.original.id}`, ...escritaDaMontagem(rules, athlete, montagem), metros: r.metros, _montagem: montagem }
  }
  const partes = []
  estrutura.forEach((parte, i) => {
    if (parte === 'principal' && continuo) {
      partes.push(continuo)
      continuo = null
    }
    const pausa = pauseOf(rules, parte)
    if (pausa) {
      partes.push({ parte, titulo: 'Hidratação', texto: pausa.texto, metros: 0, minutos: pausa.minutos })
      return
    }
    for (const x of escolhidas.get(i) ?? []) partes.push(x.antiga ?? parteNova(x))
    const t = tecnicas.get(i)
    if (t) {
      partes.push({
        parte: 'tecnica', titulo: ['Técnica', ''].includes(t.texto.split('\n')[0]) ? 'Técnica' : `Técnica · ${t.texto.split('\n')[0]}`, texto: t.texto.split('\n').slice(1).join('\n'), metros: t.metros, minutos: Math.round(t.segundos / 60),
        estilos: { [t.registro.estilo === 'medley' ? 'crawl' : t.registro.estilo ?? 'crawl']: t.metros }, _tecnica: t.registro,
      })
    }
  })
  return { partes, faltas, ...(volume && { diaDeVolume: true }) }
}

// ---------- Etapa 3.3: as regras do gerador atual valendo no formato novo ----------

// Material de cada vez que o bloco é nadado nessa variação (por série, por repetição ou um só)
export function materiaisDoBloco(serie, v, i) {
  if (v?.porSerie) return v.porSerie.map((s) => s[i] ?? [])
  if (v?.porRepeticao?.[i]) return v.porRepeticao[i]
  return [v?.equipamentos?.[i] ?? []]
}
// Nados do bloco (os escritos, alternância, troca e os nados por série), já trocados pelos do atleta
function nadosDoBloco(serie, b, i, athlete) {
  const escritos = [b.nado, ...(b.alterna ?? []).map((x) => x.nado), ...(b.troca?.nados ?? []), ...(serie.nadosPorSerie ?? []).map((s) => s[i])]
  return new Set(escritos.filter(Boolean).map((n) => nadoReal(athlete, n)))
}

// A variação respeita as regras de estilo do atleta? (regras do usuário, 2026-11-29 e 30)
// - peito com palmar + pull buoy só em repetições até 25 m (todas as partes);
// - na principal: borboleta acima de 100 m só para o avançado (com pé de pato até liberar, ou com prova de
//   borboleta); na volta de uma parada, cada estilo até a maior repetição do degrau (limitesNaVolta).
export function variacaoPermitida(rules, athlete, serie, v, parte) {
  const cfgPeito = rules.peitoComPalmarEBoia
  const cfgBo = rules.borboleta
  const volta = rules.limitesNaVolta
  return serie.blocos.every((b, i) => {
    if (b.tempo) return true
    const nados = nadosDoBloco(serie, b, i, athlete)
    const mats = materiaisDoBloco(serie, v, i)
    const peito = nados.has('peito') || nados.has('medley')
    if (cfgPeito && peito && b.distancia > (cfgPeito.ateMetros ?? 25) && mats.some((m) => m.includes('palmar') && m.includes('pull_buoy'))) return false
    if (parte !== 'principal') return true
    const comPe = mats.length > 0 && mats.every((m) => m.includes('pe_de_pato'))
    // (a troca no meio da repetição, ex.: ida borboleta e volta crawl, não é borboleta inteira)
    const borboleta = (nados.has('borboleta') && !b.troca) || nados.has('medley')
    if (cfgBo && borboleta && b.distancia > (cfgBo.maiorRepeticaoNaPrincipal ?? 100)) {
      if (!borboletaLongaPode(rules, athlete, b.distancia)) return false
      if (borboletaLongaComPe(rules, athlete) && !comPe) return false
    }
    if (volta) {
      for (const estilo of ['borboleta', 'costas', 'peito']) {
        if (!nados.has(estilo) && !nados.has('medley')) continue
        const limite = estilo === 'borboleta' && volta.borboletaComPe && comPe ? volta.borboletaComPe : volta[estilo]
        if (limite !== undefined && b.distancia > limite) return false
      }
    }
    return true
  })
}
// As variações da série que o atleta pode fazer (material) e que respeitam as regras de estilo
export const variacoesPermitidas = (rules, athlete, ctx, serie, parte) =>
  variacoesPossiveis(serie, ctx).filter(({ v }) => variacaoPermitida(rules, athlete, serie, v, parte))

// Treino mais leve sem trocar a série (o feedback e os 3 pesados): os modos descem um degrau
// (A3 → A2, A2 → A1, forte → A3, RP e AC → A2) ou só o A3 sai ('tirarA3': forte, RP, A3, AC até 10 → A2)
export function modosAbaixo(serie, como = 'degrau') {
  const degrau = (m) => (m === 'A3' ? 'A2' : m === 'A2' ? 'A1' : m === 'forte' ? 'A3' : m === 'RP' || /AC$/.test(m ?? '') ? 'A2' : m)
  const semA3 = (m) => (FORTES.has(m) ? 'A2' : m)
  // ('alivio', pendência 17: só o A3 e o A2 descem um; forte, RP e AC ficam)
  const alivio = (m) => (m === 'A3' ? 'A2' : m === 'A2' ? 'A1' : m)
  const desce = como === 'tirarA3' ? semA3 : como === 'alivio' ? alivio : degrau
  return {
    ...serie,
    blocos: serie.blocos.map((b) => ({
      ...b, modo: desce(b.modo),
      ...(b.alterna && { alterna: b.alterna.map((x) => ({ ...x, modo: desce(x.modo) })) }),
      ...(b.trechos && { trechos: b.trechos.map((t) => ({ ...t, modo: desce(t.modo) })) }),
    })),
  }
}

// Foco "respiração": as repetições longas viram o dobro com a metade da distância (4 x 100 → 8 x 50), onde a
// metade fecha na piscina; fica de fora o bloco com trechos, alternância ou material por repetição. null = nada muda
export function repeticoesDivididas(serie, variacao, piscina = 25) {
  const v = serie.variacoes?.[variacao]
  const divide = (b, i) => !b.tempo && !b.trechos && !b.alterna && !v?.porRepeticao?.[i] && b.distancia >= 100 && (b.distancia / 2) % piscina === 0
  if (!serie.blocos.some(divide)) return null
  return { ...serie, blocos: serie.blocos.map((b, i) => (divide(b, i) ? { ...b, repeticoes: b.repeticoes * 2, distancia: b.distancia / 2 } : b)) }
}
// Foco "força": outra variação cadastrada da série com palmar e sem pé de pato (se houver)
export function variacaoDeForca(rules, athlete, ctx, serie, atual) {
  const opcoes = variacoesPermitidas(rules, athlete, ctx, serie, 'principal').filter(({ v, i }) => {
    const mats = [...materialDaVariacao(v)]
    return i !== atual && mats.includes('palmar') && !mats.includes('pe_de_pato')
  })
  return opcoes.length ? opcoes[0].i : null
}

// Microteste (DEC-C11, C38) e ajuste do pé de pato (C13): a saída do bloco fica `segundos` mais rápida.
// Blocos elegíveis: A1/A2 (nunca A3, AC, RP, forte), por distância; 'pe' = só com pé de pato em todas as vezes
// (soPe: true = só blocos com pé de pato; false = só sem pé de pato; null = qualquer)
const elegivel = (serie, v, b, i, soPe) => !b.tempo && ['', 'A1', 'A2'].includes(b.modo ?? '') && !b.alterna && !b.trechos &&
  (soPe === null || soPe === undefined || materiaisDoBloco(serie, v, i).every((m) => m.includes('pe_de_pato')) === soPe)
// tipo 'pe' (bloco com pé de pato), 'semPe' (sem pé de pato) ou 'saida' (qualquer)
export function desafioNaSerie(serie, variacao, tipo, segundos = 5) {
  const v = serie.variacoes?.[variacao]
  const i = serie.blocos.findIndex((b, k) => elegivel(serie, v, b, k, tipo === 'pe' ? true : tipo === 'semPe' ? false : null))
  if (i < 0) return null
  return { ...serie, blocos: serie.blocos.map((b, k) => (k === i ? { ...b, menosSaida: (b.menosSaida ?? 0) + segundos } : b)) }
}
export function ajusteDoPeNaSerie(serie, variacao, ajuste) {
  const v = serie.variacoes?.[variacao]
  if (!ajuste || !serie.blocos.some((b, k) => elegivel(serie, v, b, k, true))) return null
  return { ...serie, blocos: serie.blocos.map((b, k) => (elegivel(serie, v, b, k, true) ? { ...b, menosSaida: (b.menosSaida ?? 0) + ajuste } : b)) }
}

// Borboleta acima de 100 m na principal (para o plano: 'comPe' / 'livre' e a liberação sem pé de pato)
export const temBorboletaLongaNova = (rules, athlete, montagem = []) => montagem.some((m) => m?.novo && m.parte === 'principal' &&
  m.serie.blocos.some((b, i) => !b.tempo && !b.troca && b.distancia > (rules.borboleta?.maiorRepeticaoNaPrincipal ?? 100) &&
    nadosDoBloco(m.serie, b, i, athlete).has('borboleta')))

// Pé de pato na série principal já montada (pendências 6 e 7): troca a variação por uma com pé de pato que o
// atleta pode fazer (sem tirar o material obrigatório: a variação inteira vem da série). Sem uma assim, a parte
// fica como está. Devolve { treino, trocadas }.
export function comPeDePatoNaPrincipal(rules, athlete, treino) {
  if (!(athlete.equipment ?? []).includes('pe_de_pato')) return { treino, trocadas: 0 }
  let trocadas = 0
  const montagem = (treino.plano?.montagem ?? []).map((m) => {
    if (!m?.novo || m.parte !== 'principal' || !m.serie?.variacoes?.length) return m
    if (materialDaVariacao(m.serie.variacoes[m.variacao ?? 0] ?? {}).has('pe_de_pato')) return m
    const opcoes = variacoesPossiveis(m.serie, { equipment: athlete.equipment })
      .filter(({ v }) => materialDaVariacao(v).has('pe_de_pato') && variacaoPermitida(rules, athlete, m.serie, v, 'principal'))
      .sort((a, b) => materialDaVariacao(a.v).size - materialDaVariacao(b.v).size)
    if (!opcoes.length) return m
    trocadas++
    return { ...m, variacao: opcoes[0].i }
  })
  if (!trocadas) return { treino, trocadas }
  const partes = treino.partes.map((p, i) => (montagem[i] !== treino.plano.montagem[i] ? { ...p, ...escritaDaMontagem(rules, athlete, montagem[i]) } : p))
  return { treino: { partes, plano: { ...treino.plano, montagem } }, trocadas }
}

// Série balizadora (usuário, 2026-12-06): uma das séries de parâmetro de evolução da principal (as de referência,
// marcadas no admin) que serve para o atleta (nível, prova, nados, material). Sempre a mesma, para dar para
// comparar: a anterior, enquanto ainda serve; senão a de mais peso (no empate, a cadastrada por último: a 6 x 150
// A2 começa — usuário, 2026-12-06). Com o material da série (a mesma variação da anterior, ou a 1ª permitida), as
// vezes dela e o que não tem modo em A2.
// anterior: { id, variacao } da última balizadora; cabe(parte): a série cabe no treino. Devolve a parte da
// principal ou null (fica a 4 x 100 A2).
export function balizadoraDaBiblioteca(rules, biblioteca, athlete, anterior = null, cabe = () => true) {
  const ctx = contextoDaEscolha(athlete, { fase: 'acumulacao', primeiraTransicaoFeita: true })
  const servem = (biblioteca ?? []).filter((s) => s.parametro && pesoBase(s, 'principal', ctx) > 0)
    .map((s) => ({ s, peso: pesoBase(s, 'principal', ctx), variacoes: variacoesPermitidas(rules, athlete, ctx, s, 'principal') }))
    .filter((x) => x.variacoes.length)
  const ordem = [...servem].sort((a, b) => (a.s.id === anterior?.id ? -1 : b.s.id === anterior?.id ? 1 : b.peso - a.peso || b.s.id - a.s.id))
  for (const x of ordem) {
    const r = balizadoraDe(rules, athlete, x, anterior)
    if (cabe(r.parte)) return r
  }
  return null
}

function balizadoraDe(rules, athlete, escolhida, anterior) {
  const original = escolhida.s
  const variacao = escolhida.variacoes.find((x) => x.i === anterior?.variacao && original.id === anterior?.id)?.i ?? escolhida.variacoes[0].i
  const emA2 = (x) => ({ ...x, modo: x.modo || 'A2' })
  const serie = {
    ...original,
    blocos: original.blocos.map((b) => ({ ...emA2(b), ...(b.alterna && { alterna: b.alterna.map(emA2) }), ...(b.trechos && { trechos: b.trechos.map((t) => ({ ...t, modo: t.modo || 'A2' })) }) })),
  }
  // (balizadora: os ajustes de depois — alívio, volume, foco — não mexem nela)
  const montagem = { novo: true, parte: 'principal', id: original.id, variacao, inteira: true, serie, original, balizadora: true }
  const distancia = serie.blocos.find((b) => !b.tempo)?.distancia ?? null
  return {
    parte: { parte: 'principal', titulo: NOMES_DAS_PARTES.principal, serieId: `nova:${original.id}`, ...escritaDaMontagem(rules, athlete, montagem), metros: metrosDaSerie(serie), balizadora: true, distanciaDaBalizadora: distancia, _montagem: montagem },
    id: original.id, variacao, distancia,
  }
}
