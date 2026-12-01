// Avaliação no fim de cada bloco de 8 semanas (ou da preparação): DEC-L18 item 6, com os
// indicadores por nível da DEC-C08 e a evolução sem presumir da DEC-C07. Usuário, 2026-11-30:
// - todos: presença, notas × esforço esperado e treinos pesados;
// - iniciante e intermediário: ritmo médio (fim × início do bloco) e testes; avançado: testes;
// - evoluiu: carga +1 passo; manteve ou sem dados: igual; sobrecarga: carga −1 passo.
// A carga continua de onde parou (não zera a progressão).

const media = (xs) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : null)
const r2 = (x) => (x === null ? null : Math.round(x * 100) / 100)

// Segundos por metro de um treino (as partes com metros e minutos, sem a hidratação)
function ritmoDoTreino(partes) {
    let metros = 0
    let segundos = 0
    for (const p of partes ?? []) {
        if (p.parte === 'hidratacao' || !(p.metros > 0) || !(p.minutos > 0)) continue
        // Com material (pé de pato, palmar, pull buoy...): fora da evolução geral (DEC-C46)
        if ((p.material ?? []).length || /c\/(PÉ|PALM)|BOIA|PARAQ|ELÁST/.test(p.texto ?? '')) continue
        metros += p.metros
        segundos += p.minutos * 60
    }
    return metros > 0 ? segundos / metros : null
}

// treinos: [{ date, concluido, falta, nota, esforcoEsperado, partes }] do bloco (até a data de fim)
// testes: [{ distance, stroke, hundredths, date }] do atleta (todos)
export function avaliarBloco({ regras, nivel, subnivel = null, inicio, fim, treinos, testes = [] }) {
    const cfg = regras.avaliacaoDoBloco ?? {}
    const pesadoAPartirDe = regras.feedback?.pesadoAPartirDe?.[nivel] ?? regras.feedback?.pesadoAPartirDe?.padrao ?? 8
    const marcados = treinos.filter((t) => t.date >= inicio && t.date <= fim)
    const feitos = marcados.filter((t) => t.concluido)
    const presenca = marcados.length ? feitos.length / marcados.length : null
    const comNota = feitos.filter((t) => Number.isInteger(t.nota))
    const comEsperado = comNota.filter((t) => t.esforcoEsperado)
    const acimaDoEsperado = media(comEsperado.map((t) => t.nota - t.esforcoEsperado))
    const partePesada = comNota.length ? comNota.filter((t) => t.nota >= pesadoAPartirDe).length / comNota.length : null

    // Ritmo médio: a 1ª metade dos treinos feitos (até 5) × a última (até 5); positivo = mais rápido
    const ritmos = feitos.map((t) => ritmoDoTreino(t.partes)).filter((x) => x)
    const metade = Math.min(5, Math.floor(ritmos.length / 2))
    const ritmoInicio = metade >= 3 ? media(ritmos.slice(0, metade)) : null
    const ritmoFim = metade >= 3 ? media(ritmos.slice(-metade)) : null
    const melhoraDoRitmo = ritmoInicio && ritmoFim ? (ritmoInicio - ritmoFim) / ritmoInicio : null

    // Testes do bloco × o melhor de antes do bloco (mesma distância e estilo); positivo = mais rápido
    const chave = (t) => `${t.distance}-${t.stroke ?? 'crawl'}`
    const melhorAntes = {}
    for (const t of testes.filter((x) => x.date < inicio)) {
        if (!(melhorAntes[chave(t)] <= t.hundredths)) melhorAntes[chave(t)] = t.hundredths
    }
    const comparados = testes.filter((t) => t.date >= inicio && t.date <= fim && melhorAntes[chave(t)])
        .map((t) => ({ distancia: t.distance, estilo: t.stroke ?? 'crawl', melhora: r2(((melhorAntes[chave(t)] - t.hundredths) / melhorAntes[chave(t)]) * 100) }))
    const testeMelhorou = comparados.some((t) => t.melhora > 0)
    const testePiorou = !testeMelhorou && comparados.some((t) => t.melhora < -(cfg.testePiorouAcimaDe ?? 2))

    const s = cfg.sobrecarga ?? {}
    const motivos = []
    if (comEsperado.length >= (cfg.minimoDeNotas ?? 6) && acimaDoEsperado >= (s.acimaDoEsperado ?? 1.5)) motivos.push('notas acima do esperado')
    if (comNota.length >= (cfg.minimoDeNotas ?? 6) && partePesada >= (s.partePesada ?? 0.3)) motivos.push('muitos treinos pesados')
    if (marcados.length >= (cfg.minimoDeNotas ?? 6) && presenca < (s.presencaMinima ?? 0.6)) motivos.push('poucos treinos feitos')

    const ritmoMelhorou = nivel !== 'avancado' && melhoraDoRitmo !== null && melhoraDoRitmo >= (cfg.ritmoMelhorou ?? 0.02)
    let situacao
    if (motivos.length) situacao = 'sobrecarga'
    else if (comNota.length < (cfg.minimoDeNotas ?? 6) && !testeMelhorou) situacao = 'semDados'
    else if (testeMelhorou || ritmoMelhorou) situacao = 'evoluiu'
    else situacao = 'manteve'
    // (teste mais lento com notas normais: só fica registrado, como na DEC-L32 item 4)
    // Regressão consistente (DEC-C48): no Intermediário 3 e no avançado, o app investiga as causas antes
    // de reduzir (fadiga, recuperação, rotina, carga): sugere a revisão e o atleta decide
    const investigar = situacao === 'sobrecarga' && (nivel === 'avancado' || subnivel === 'intermediario3')
    const ajuste = investigar ? 0 : cfg.ajuste?.[situacao] ?? 0
    return {
        situacao,
        ajuste,
        investigar,
        motivos,
        indicadores: {
            marcados: marcados.length,
            feitos: feitos.length,
            presenca: r2(presenca),
            notas: comNota.length,
            mediaDasNotas: r2(media(comNota.map((t) => t.nota))),
            acimaDoEsperado: r2(acimaDoEsperado),
            partePesada: r2(partePesada),
            melhoraDoRitmo: melhoraDoRitmo === null ? null : r2(melhoraDoRitmo * 100),
            testes: comparados,
            testePiorou,
        },
    }
}
