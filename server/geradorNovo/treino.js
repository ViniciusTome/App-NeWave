// Gerador novo, Etapa 3: monta o treino do dia com a biblioteca nova (séries do admin) no lugar da biblioteca
// antiga. Liga pela chave `geradorNovo.ligado` das regras (ou GERADOR_NOVO=1/0 no servidor). A conta do
// tempo e dos metros de cada parte é a mesma do gerador atual (tempo da aula, fase, feedback, redução da etapa);
// muda de onde vêm as séries e o card (formato do caderno). Regras: _reversa_sdd/forward/biblioteca-nova.md.
import {
  NOMES_DAS_PARTES, fatiasDasPrincipais, nadoContinuo, pesosDasPartes, reducaoDaEtapa, segundosPorMetro, soRitmoLeve, tempoMorto,
} from '../generator.js'
import { partsForLevel, pauseOf } from '../series/regras.js'
import { textoDaSerie } from '../bibliotecaNova.js'
import { montarTecnica, parteDaTecnica } from '../tecnica/index.js'
import { contextoDaEscolha, materialDaVariacao } from './escolha.js'
import { chanceDoComplemento, divisaoDaPrincipal, montarPrincipal, serieQueCabe, soVelocista } from './montagem.js'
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
  (t.plan?.montagem ?? []).filter((m) => m?.novo).map((m) => ({ id: m.id, data: t.date, variacao: m.variacao })))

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
export function escritaDaMontagem(rules, athlete, m) {
  const doAtleta = m.maisDescanso ? { ...athlete, maisDescanso: VELOCISTA.maisDescansoPorRepeticao } : athlete
  const serie = m.maisDescanso ? comMaisDescanso(m.serie) : m.serie
  const variacao = m.variacao ?? 0
  const texto = textoDaSerie(serie, variacao)
  return {
    serieTexto: texto,
    texto,
    caderno: cadernoDaSerie(rules, doAtleta, serie, variacao),
    ...(m.parte === 'principal' && { intensidades: { tipo: 'modos', unidade: 'serie_toda', valores: [...new Set(modosDaSerie(serie).map(intensidadeDoModo))] } }),
    nado: nadoReal(athlete, serie.blocos[0]?.nado),
    material: [...materialDaVariacao(serie.variacoes?.[variacao] ?? {})],
    ...(serie.observacao && { observacao: serie.observacao }),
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
  const pesoDa = (p) => (pesosDasPartes(rules)[p] ?? 0) * (p === 'velocidade' ? athlete.fatorDaVelocidade ?? 1 : 1)
  const reducao = reducaoDaEtapa(rules, estrutura, segundosLivres * Math.max(0, 1 - volumeDaEtapa), numero)
  // Recuperação e Acumulação sem A3: as séries fortes saem (se houver outra que sirva)
  const semA3 = proibidas.includes('A3')
  const filtroDaPrincipal = (s) => (!semA3 || !temA3(s)) && (!leve || soLeve(s))

  const teto = ctx.provas.includes('100') ? VELOCISTA.tetoCom100 : VELOCISTA.tetoSo50
  const faltas = []
  const escolhidas = new Map() // posição na estrutura → [{ parte, titulo, r }]
  const usar = (r) => usos.push({ id: r.original.id, data, variacao: r.variacao })
  let usado = 0

  // Técnica (educativos da biblioteca de técnica): no aquecimento ou no solto depois da velocidade; quem
  // compete só 50/100 tem técnica em todo treino, depois do aquecimento
  const soltoDepoisDaVelocidade = estrutura.some((p, i) => p === 'solto' && estrutura[i - 1] === 'velocidade')
  const parteComTecnica = !tecnica ? null : velocista ? 'aquecimento' : parteDaTecnica({ tecnica, athlete, soltoDepoisDaVelocidade, random })
  const tecnicas = new Map()

  estrutura.forEach((parte, i) => {
    if (parte === 'principal' || pauseOf(rules, parte)) return
    let metros = parte === 'complemento' ? VELOCISTA.metrosDoComplemento
      : Math.max(0, Math.round(((metrosDoTreino * pesoDa(parte)) / 100 - (reducao[parte] ?? 0) / porMetro) / multiplo) * multiplo)
    // (velocista: o aquecimento é uma parte do teto, não da aula toda)
    if (velocista && parte === 'aquecimento') metros = Math.min(metros, Math.round((teto * VELOCISTA.aquecimentoDoTeto) / multiplo) * multiplo)
    if (metros <= 0) return
    const filtro = parte === 'velocidade' && semA3 ? (s) => !temA3(s) : null
    const r = serieQueCabe(biblioteca, parte, metros, ctx, usos, doAtleta, { random, filtro }) ??
      (filtro ? serieQueCabe(biblioteca, parte, metros, ctx, usos, doAtleta, { random }) : null)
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
    usar(r)
    escolhidas.set(i, [{ parte, titulo: parte === 'complemento' ? 'Complemento' : NOMES_DAS_PARTES[parte], r }])
    usado += segundosDaSerie(rules, doAtleta, r.serie)
    const comTecnica = parte === parteComTecnica && (parte === 'aquecimento' || estrutura[i - 1] === 'velocidade')
    if (comTecnica) {
      const t = montarTecnica({ tecnica, athlete, parte, pace, random, recentes, estado: estadoTecnica })
      if (t) {
        tecnicas.set(i, t)
        usado += t.segundos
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
  if (!p.series.length) p = montarPrincipal(biblioteca, metrosDaPrincipal, ctx, usos, doAtleta, { ...opcoes, filtro: null })
  if (!p.series.length) return null
  p.series.forEach(usar)
  if (p.velocidadeDaSobra) usar(p.velocidadeDaSobra)
  // Títulos: velocista → Série principal 1 e 2 (usuário, 2026-12-06); os outros → Série principal, 2ª série principal...
  const titulo = (k, total) => (velocista && total > 1 ? `Série principal ${k + 1}` : k === 0 ? NOMES_DAS_PARTES.principal : `${k + 1}ª série principal`)
  const principais = p.series.map((r, k) => ({ parte: 'principal', titulo: titulo(k, p.series.length), r }))
  // (com duas principais na estrutura, a 2ª fica no lugar dela, depois da perna; as outras, juntas da 1ª)
  if (posicoes.length >= 2 && principal2 && !velocista && principais.length >= 2) {
    escolhidas.set(posicoes[0], [principais[0]])
    escolhidas.set(posicoes[1], principais.slice(1))
  } else escolhidas.set(posicoes[0], principais)
  if (p.velocidadeDaSobra) escolhidas.get(posicoes[0]).push({ parte: 'velocidade', titulo: NOMES_DAS_PARTES.velocidade, r: p.velocidadeDaSobra })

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
  return { partes, faltas }
}
