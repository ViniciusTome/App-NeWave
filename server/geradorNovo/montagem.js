// Gerador novo, Etapa 2 (parte 3): monta as partes do treino com a biblioteca nova — principal cortada ou
// trocada por uma completa (pendência 23), o que fazer com a metragem que sobra (32, 33, 38), principal 2 e
// complemento (30) e o dia de volume (35). Desligado até a Etapa 3.
import { escolherSerie, metrosPorModo, nadosDaSerie } from './escolha.js'
import { ajustarAoVolume, metrosEquivalentes } from './tempo.js'

// Valores iniciais escolhidos pelo app (o usuário ajusta): chance do complemento por fase e o mínimo de
// metros para a velocidade da sobra
export const VALORES = {
  complemento: { transicao: 0.7, acumulacaoInicio: 0.1, acumulacaoFim: 0.4, realizacao: 0 },
  principal2: { chance: 0.35, maior: 0.6 },
  sobraDoIniciante: 0.3,
  sobraDaSaude: 300,
  velocidadeDaSobraMinima: 100,
  // a série escolhida (inteira ou cortada) preenche pelo menos isto da metragem da parte, se houver alguma
  preenchimentoMinimo: 0.75,
  // (pendência 18: antes de repetir uma série na espera, uma fora da espera que encha pelo menos isto)
  preenchimentoForaDaEspera: 0.5,
}

export const soVelocista = (ctx) => ctx.compete && ctx.provas.length > 0 && ctx.provas.every((p) => p === '50' || p === '100')

// Complemento (pendência 30): só 50/100; Transição alta; Acumulação pouca, crescendo até o fim dela;
// Realização fora. `progresso` = 0 no começo da Acumulação, 1 no fim.
export function chanceDoComplemento(ctx, progresso = 0) {
  if (!soVelocista(ctx)) return 0
  const c = VALORES.complemento
  if (ctx.fase === 'transicao') return c.transicao
  if (ctx.fase === 'acumulacao') return c.acumulacaoInicio + (c.acumulacaoFim - c.acumulacaoInicio) * Math.min(1, Math.max(0, progresso))
  return c.realizacao
}

// Principal 2 (pendência 30): quem compete só 50/100, Acumulação e Transição, 35% dos treinos; 60/40
// sorteando qual vem maior. Devolve as frações [1ª, 2ª] ou null.
export function divisaoDaPrincipal(ctx, random = Math.random) {
  if (!soVelocista(ctx) || !['acumulacao', 'transicao'].includes(ctx.fase)) return null
  if (random() >= VALORES.principal2.chance) return null
  const m = VALORES.principal2.maior
  return random() < 0.5 ? [m, 1 - m] : [1 - m, m]
}

// Dia de volume (pendência 35): só Acumulação, intermediário para cima, prova de 200 / 400+ ou
// condicionamento sem prova. Frequência pelos dias de treino da semana: 1 → a cada 3 semanas; 2 ou 3 → a cada
// 2; 4 ou mais → toda semana (um por semana, no `diaDaSemana` 0 = o 1º treino da semana).
export const podeTerDiaDeVolume = (ctx, nivel) => ctx.fase === 'acumulacao' && Boolean(nivel) && nivel !== 'iniciante' &&
  (!ctx.compete || ctx.provas.some((p) => p === '200' || p === '400+'))
export function eDiaDeVolume(ctx, { nivel, diasPorSemana, semanaDaFase, diaDaSemana }) {
  if (!podeTerDiaDeVolume(ctx, nivel)) return false
  const cada = diasPorSemana <= 1 ? 3 : diasPorSemana <= 3 ? 2 : 1
  return semanaDaFase % cada === 0 && diaDaSemana === 0
}

// Partes do dia de volume pelo tempo do treino (frações dos metros; soltura em metros fixos)
export function partesDoDiaDeVolume(minutos) {
  if (minutos >= 90) return null // igual à principal única e longa de hoje (regras.divisao)
  const soltura = minutos <= 30 ? 0 : 100
  const partes = minutos > 60
    ? { aquecimento: 0.1, perna: 0.15, principal: 0.75 }
    : { aquecimento: 0.1, principal: 0.9 }
  return { partes, soltura, velocidadeMaxima: '4 x 25 forte' }
}

// Velocidade da sobra (pendência 32): um nível abaixo — Forte → A3 → A2 → A1; o resto não muda
const ABAIXO = { forte: 'A3', A3: 'A2', A2: 'A1' }
const descer = (m) => ABAIXO[m] ?? m
export function umNivelAbaixo(serie) {
  const bloco = (b) => ({
    ...b, modo: descer(b.modo),
    alterna: b.alterna?.map((x) => ({ ...x, modo: descer(x.modo) })) ?? null,
    trechos: b.trechos?.map((t) => ({ ...t, modo: descer(t.modo) })) ?? null,
  })
  return { ...serie, blocos: serie.blocos.map(bloco) }
}

const ESTILOS = ['costas', 'peito', 'borboleta', 'medley', 'melhor_estilo', 'segundo_estilo', 'pior_estilo', 'estilo_da_prova']
export const deEstilo = (serie) => [...nadosDaSerie(serie)].some((n) => ESTILOS.includes(n))

// Uma série que cabe nos metros: escolhida, cortada se preciso; cortada abaixo de uma série completa que
// cabe (do nível do atleta ou sem nível — a escolha já só dá essas), usa a completa (pendência 23)
export function serieQueCabe(series, parte, metros, ctx, usos, athlete, { random = Math.random, filtro = null } = {}) {
  const cabe = (minimo) => (s) => (!filtro || filtro(s)) && (ajustarAoVolume(s, metros, athlete)?.metros ?? -1) >= minimo
  // (fora da espera primeiro, mesmo enchendo menos; todas na espera: a que está há mais tempo sem sair)
  const escolha = escolherSerie(series, parte, ctx, usos, { random, cabe: cabe(metros * VALORES.preenchimentoMinimo), soLivres: true }) ??
    escolherSerie(series, parte, ctx, usos, { random, cabe: cabe(metros * VALORES.preenchimentoForaDaEspera), soLivres: true }) ??
    escolherSerie(series, parte, ctx, usos, { random, cabe: cabe(metros * VALORES.preenchimentoMinimo) }) ??
    escolherSerie(series, parte, ctx, usos, { random, cabe: cabe(0) })
  if (!escolha) return null
  const ajuste = ajustarAoVolume(escolha.serie, metros, athlete)
  if (!ajuste.inteira) {
    const completa = escolherSerie(series, parte, ctx, usos, {
      random,
      cabe: (s) => (!filtro || filtro(s)) && s.id !== escolha.serie.id && metrosEquivalentes(s, athlete) <= metros &&
        metrosEquivalentes(s, athlete) >= Math.max(ajuste.metros, metros * VALORES.preenchimentoMinimo),
    })
    if (completa) return { ...completa, original: completa.serie, metros: metrosEquivalentes(completa.serie, athlete), inteira: true, trocada: true }
  }
  return { ...escolha, original: escolha.serie, serie: ajuste.serie, metros: ajuste.metros, inteira: ajuste.inteira }
}

// A principal do dia (uma ou mais séries) e o que fazer com a sobra.
// opcoes: { nivel, saude, principal2: [f1, f2] | null, random, filtro (ex.: sem A3 na recuperação) }
// Devolve { series: [...], sobra, velocidadeDaSobra }
export function montarPrincipal(series, metros, ctx, usos, athlete, { nivel, saude = false, principal2 = null, random = Math.random, filtro = null } = {}) {
  const escolhidas = []
  const usados = [...usos]
  const usar = (r) => {
    escolhidas.push(r)
    usados.push({ id: r.original.id, data: ctx.data, variacao: r.variacao, fase: ctx.fase, parte: 'principal', modos: metrosPorModo(r.serie) })
  }
  const fatias = principal2 ? principal2.map((f) => Math.floor((metros * f) / 25) * 25) : [metros]
  for (const fatia of fatias) {
    const r = serieQueCabe(series, 'principal', fatia, ctx, usados, athlete, { random, filtro })
    if (r) usar(r)
  }
  let sobra = metros - escolhidas.reduce((t, r) => t + r.metros, 0)

  // Iniciante (33): sobrando 30% ou mais, mais uma principal, alternando crawl / estilo
  if (nivel === 'iniciante' && !saude) {
    const nadaEstilo = ctx.strokes.some((e) => e !== 'crawl')
    for (let i = 0; i < 6 && escolhidas.length && sobra >= metros * VALORES.sobraDoIniciante; i++) {
      const querEstilo = nadaEstilo && !deEstilo(escolhidas.at(-1).original)
      const r = serieQueCabe(series, 'principal', sobra, ctx, usados, athlete, { random, filtro: (s) => deEstilo(s) === querEstilo && (!filtro || filtro(s)) })
      if (!r) break
      usar(r)
      sobra -= r.metros
    }
  }
  // Saúde (38): sobrando metragem, mais uma série, e assim por diante
  if (saude) {
    for (let i = 0; i < 6 && sobra >= VALORES.sobraDaSaude; i++) {
      const r = serieQueCabe(series, 'principal', sobra, ctx, usados, athlete, { random, filtro })
      if (!r) break
      usar(r)
      sobra -= r.metros
    }
  }
  // 50/100 (32): a sobra vira velocidade um nível abaixo; não no dia com principal 2
  let velocidadeDaSobra = null
  if (soVelocista(ctx) && !principal2 && sobra >= VALORES.velocidadeDaSobraMinima) {
    const r = serieQueCabe(series, 'velocidade', sobra, ctx, usados, athlete, { random })
    if (r) {
      velocidadeDaSobra = { ...r, serie: umNivelAbaixo(r.serie) }
      sobra -= r.metros
    }
  }
  return { series: escolhidas, sobra, velocidadeDaSobra }
}
