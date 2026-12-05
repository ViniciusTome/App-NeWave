// Gerador novo, Etapa 2 (parte 5): o dia de saúde/emagrecimento com a biblioteca nova (pendência 38).
// Desligado até a Etapa 3. Mantém as regras do módulo de saúde de hoje (server/saude/regras.json): sem fases,
// velocidade quase nunca (5%), o volume da principal começa em 85% e sobe 1% por treino de saúde até 100%, e a
// metragem que sobra vira mais uma série (montagem.js). As séries de saúde são sem nível (avulsas).
import { readFileSync } from 'node:fs'
import { contextoDaEscolha } from './escolha.js'
import { montarPrincipal } from './montagem.js'

let regrasPadrao = null
export const regrasDaSaude = () => (regrasPadrao ??= JSON.parse(readFileSync(new URL('../saude/regras.json', import.meta.url), 'utf8')))

// Contexto da escolha para o dia de saúde: as séries de saúde, sem fase e sem prova
export const contextoDaSaude = (athlete, extra = {}) =>
  contextoDaEscolha(athlete, { objetivo: 'saude', fase: null, compete: false, provas: [], primeiraTransicaoFeita: true, ...extra })

// Fator do volume da principal no n-ésimo treino de saúde (1 = o primeiro)
export function fatorDoVolume(n, regras = regrasDaSaude()) {
  const v = regras.volume ?? { fatorInicial: 1, aumentoPorTreino: 0, fatorMaximo: 1 }
  return Math.min(v.fatorMaximo, v.fatorInicial + v.aumentoPorTreino * Math.max(0, n - 1))
}

// A velocidade entra no dia de saúde? (5%)
export const velocidadeNaSaude = (random = Math.random, regras = regrasDaSaude()) => random() < (regras.chanceDeVelocidade ?? 0)

// A principal do dia de saúde: o volume da parte × o fator do treino; sobra ≥ 300 m → mais uma série
export function principalDaSaude(series, metros, athlete, usos, { numero = 1, random = Math.random, regras = regrasDaSaude(), data } = {}) {
  const ctx = contextoDaSaude(athlete, { data })
  const alvo = Math.floor((metros * fatorDoVolume(numero, regras)) / 25) * 25
  return { ctx, alvo, ...montarPrincipal(series, alvo, ctx, usos, athlete, { saude: true, random }) }
}
