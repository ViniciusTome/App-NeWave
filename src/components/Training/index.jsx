import { useState } from "react"
import { TermText } from "../TermText"
import { IntervalClock } from "../Clock/IntervalClock"
import { Stopwatch } from "../Clock/Stopwatch"
import { chaveDoRelogio, planoDaParte, relogioSalvo } from "../../utils/seriesClock"
import { MainSeries } from "./MainSeries"
import { SerieTabela } from "./SerieTabela"
import { SerieCaderno } from "./SerieCaderno"
import { SerieSimples } from "./SerieSimples"
import { serieEmTabela } from "../../utils/serieTabela"
import { Release } from "./Release"
import { Speed } from "./Speed"
import { WarmUp } from "./WarmUp"
import styles from './training.module.css'

// As quatro partes de um treino, na ordem em que são nadadas
const SECTIONS = [
    ['warmUp', 'Aquecimento'],
    ['speed', 'Velocidade'],
    ['mainSeries', 'Série Principal'],
    ['release', 'Soltura'],
]

// Metragem e tempo estimado embaixo de cada parte ("100 m · ~2 min").
// Desligado para sobrar espaço no card; o total do treino vai aparecer em outro
// lugar. Os números continuam guardados em cada parte: troque para true para
// voltar a mostrar.
const MOSTRAR_METRAGEM_E_TEMPO = false

// Sem `training`: mostra o treino de exemplo (usado nos cartões).
// Com `training` (vindo do banco): mostra as partes preenchidas desse treino.
// Partes com relógio de saída (as que têm a/c ou descanso na série)
// (o nado contínuo em partes do iniciante também tem descanso)
const COM_RELOGIO = ['velocidade', 'principal', 'perna', 'complemento', 'recuperacao', 'continuo']
// Partes com a série em tabela (DEC-C94); as outras (aquecimento, solto...) ficam em texto
const EM_TABELA = ['velocidade', 'principal', 'perna', 'complemento']

// `tabela`: a série em tabela (DEC-C94), no treino aberto em tela cheia; o card do carrossel fica como
// prévia, em texto (a proposta da decisão para o celular)
// `telaCheia`: letra maior e cada parte num cartão branco (o fundo é o da janela); `layout`: 'caderno' (o
// formato do caderno) ou 'simples' (as mesmas séries em linhas de texto) — usuário, 2026-12-06
export const Training = ({ training, tabela = false, telaCheia = false, layout = 'caderno' }) => {
    // { tipo: 'saida' | 'teste', parte }. Na tela cheia, o relógio de saída que estava rodando neste treino volta
    // sozinho, em bolinha (o app foi fechado pelo sistema, ou o treino foi fechado) — usuário, 2026-12-06
    const [relogio, setRelogio] = useState(() => {
        const salvo = telaCheia && training?.partes ? relogioSalvo() : null
        const parte = salvo && training.partes.find((p) => COM_RELOGIO.includes(p.parte) && chaveDoRelogio(p.titulo, p.texto) === salvo.chave)
        return parte ? { tipo: 'saida', parte, plano: planoDaParte(parte), minimizado: true } : null
    })
    // (o clique no botão não abre o treino inteiro, nos cards que abrem ao clicar)
    const abrir = (e, valor) => {
        e.stopPropagation()
        setRelogio(valor)
    }

    // Nomes por extenso: na tela cheia, pelo layout — Padrão tudo abreviado, Simples a descrição completa (usuário,
    // 2026-12-06); no card, por extenso só na 1ª preparação
    const extensoDa = (parte) => (telaCheia ? layout === 'simples' : Boolean(parte.extenso))

    // Treino gerado: as partes na ordem, com observação e o tempo estimado
    if (training?.partes) {
        return (
            <div className={telaCheia ? styles.telaCheia : undefined}>
                {training.partes.map((parte, i) => (
                    <div key={i} className={`${styles.section}${(COM_RELOGIO.includes(parte.parte) && planoDaParte(parte)) || parte.parte === 'teste' ? ` ${styles.comRelogio}` : ''}`}>
                        <h3>{parte.titulo}</h3>
                        {(() => {
                            // Gerador novo (Etapa 3): a série principal vem no formato do caderno, no card e na tela
                            // cheia (pendência 36); as outras partes seguem como estão
                            if (parte.caderno && layout === 'simples') return <SerieSimples caderno={parte.caderno} extenso={extensoDa(parte)} grande={telaCheia} />
                            if (parte.caderno) return <SerieCaderno caderno={parte.caderno} extenso={extensoDa(parte)} grande={telaCheia} />
                            const emTabela = tabela && EM_TABELA.includes(parte.parte) ? serieEmTabela(parte.texto) : null
                            return emTabela
                                ? <SerieTabela tabela={emTabela} extenso={extensoDa(parte)} />
                                : <p className={styles.text}><TermText texto={parte.texto} extenso={extensoDa(parte)} /></p>
                        })()}
                        {parte.parte === 'teste' && (
                            <button type='button' className={styles.clock} onClick={(e) => abrir(e, { tipo: 'teste', parte })}>
                                ⏱ Cronômetro do teste
                            </button>
                        )}
                        {COM_RELOGIO.includes(parte.parte) && planoDaParte(parte) && (
                            <button type='button' className={styles.clock} onClick={(e) => abrir(e, { tipo: 'saida', parte, plano: planoDaParte(parte) })}>
                                ⏱ Relógio de saída
                            </button>
                        )}
                        {parte.observacao && <p className={styles.note}>{parte.observacao}</p>}
                        {parte.aviso && <p className={styles.note}>⚠️ {parte.aviso}</p>}
                        {MOSTRAR_METRAGEM_E_TEMPO && parte.metros > 0 && (
                            <p className={styles.estimate}>{parte.metros} m · ~{parte.minutos} min</p>
                        )}
                    </div>
                ))}
                {relogio?.tipo === 'saida' && (
                    <IntervalClock titulo={relogio.parte.titulo} texto={relogio.parte.texto} plano={relogio.plano} minimizado={relogio.minimizado} onClose={() => setRelogio(null)} />
                )}
                {relogio?.tipo === 'teste' && <Stopwatch onClose={() => setRelogio(null)} />}
            </div>
        )
    }

    if (training) {
        return (
            <div>
                {SECTIONS.filter(([key]) => training[key]).map(([key, label]) => (
                    <div key={key} className={styles.section}>
                        <h3>{label}</h3>
                        <p className={styles.text}>{training[key]}</p>
                    </div>
                ))}
            </div>
        )
    }

    return (
        <div className={styles.gap}>
            <div className={styles.gap}>
                <WarmUp/>       {/* aquecimento */}
            </div>
            <div className={styles.gap}>
                <Speed/>        {/* velocidade */}
            </div>
            <div className={styles.gap}>
                <MainSeries/>   {/* serie principal */} 
            </div>
            <div className={styles.gap}>
                <Release/>      {/* soltura */}
            </div>
        </div>
    )
}