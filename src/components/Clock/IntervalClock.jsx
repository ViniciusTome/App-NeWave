import { useEffect, useMemo, useRef, useState } from 'react'
import { chaveDoRelogio, esperaDepoisDe, planoDaSerie, relogio, relogioSalvo, salvarRelogio, textoDaRepeticao } from '../../utils/seriesClock'
import { useBeep, useClockTheme, useTick, useWakeLock, lugarDoRelogio } from './common'
import { Numeros } from './Numeros'
import { createPortal } from 'react-dom'
import styles from './clock.module.css'

const PREPARAR = 10 // segundos antes da 1ª saída

// Relógio de saída de uma série do treino, em tela cheia, crescente (conta do zero até o fim da série, com o intervalo junto). Lê a série do card (repetições,
// a/c ou descanso, séries e intervalo) e avisa cada saída com bipe, vibração e uma
// contagem grande. Com a/c: sai a cada X. Com descanso: o atleta toca em "Cheguei" e o
// relógio conta o descanso até a próxima saída. Por tempo (ex.: 5 x 4' D1'): conta os 4 minutos
// de nado, apita e conta o descanso, sozinho. No fim de cada série, o intervalo soma o descanso
// da última repetição.
// `minimizado`: abre como a bolinha com o tempo (o relógio que voltou sozinho, ao abrir o treino)
export const IntervalClock = ({ titulo, texto, plano: pronto = null, onClose, minimizado: comecaMinimizado = false }) => {
    const plano = useMemo(() => pronto ?? planoDaSerie(texto), [pronto, texto])
    // (o relógio guardado desta série: continua de onde parou)
    const chave = chaveDoRelogio(titulo, texto)
    const [salvo] = useState(() => {
        const r = relogioSalvo()
        return r?.chave === chave ? r : null
    })
    const [tema, trocarTema] = useClockTheme()
    const { liberar, bipe } = useBeep()
    // fase: parado | contagem (até a próxima saída) | nadando (descanso: até tocar Cheguei;
    // por tempo: até acabar o tempo de nado) | fim
    const [fase, setFase] = useState(salvo?.fase ?? 'parado')
    const [indice, setIndice] = useState(salvo?.indice ?? 0) // a repetição da próxima saída (ou a que está nadando)
    const [alvo, setAlvo] = useState(salvo?.alvo ?? null) // horário da próxima saída
    const [saiuEm, setSaiuEm] = useState(salvo?.saiuEm ?? null) // horário da última saída
    // Relógio crescente (usuário, 2026-12-06): conta do zero (a 1ª saída) até o fim da série inteira, sem zerar a cada
    // saída; o intervalo entre as séries conta junto. `inicio`: o horário da 1ª saída
    const [inicio, setInicio] = useState(salvo?.inicio ?? salvo?.saiuEm ?? null)
    const [pausadoEm, setPausadoEm] = useState(salvo?.pausadoEm ?? null)
    const rodando = (fase === 'contagem' || fase === 'nadando') && pausadoEm === null
    const [fimDoNado, setFimDoNado] = useState(salvo?.fimDoNado ?? null) // por tempo: horário em que acaba o nado
    // a/c no fim da série: primeiro acaba o a/c da última repetição, depois conta o intervalo (separado)
    const [antesDoIntervalo, setAntesDoIntervalo] = useState(salvo?.antesDoIntervalo ?? false)
    // Foco (usuário, 2026-12-06): tocando na tela, somem os botões (tela clara, fechar, pausar) e os números crescem;
    // tocando de novo, voltam. O "Cheguei" fica: sem ele o relógio do descanso não anda
    const [foco, setFoco] = useState(false)
    // "Ver o treino": o relógio vira uma bolinha com o tempo, por cima do treino, e continua rodando
    const [minimizado, setMinimizado] = useState(comecaMinimizado)
    const agora = useTick(rodando)
    const ultimoBipe = useRef(null)
    useWakeLock(true)

    // Guarda o andamento a cada mudança (parado ou no fim: apaga)
    useEffect(() => {
        if (fase === 'parado' || fase === 'fim') salvarRelogio(null)
        else salvarRelogio({ chave, fase, indice, alvo, saiuEm, inicio, pausadoEm, fimDoNado, antesDoIntervalo })
    }, [chave, fase, indice, alvo, saiuEm, inicio, pausadoEm, fimDoNado, antesDoIntervalo])
    const fechar = () => {
        salvarRelogio(null)
        onClose()
    }

    const reps = plano?.reps ?? []
    const rep = reps[Math.min(indice, reps.length - 1)]
    const anterior = reps[indice - 1]
    const fimDeSerie = (i) => i + 1 < reps.length && reps[i + 1].serie !== reps[i].serie

    // Tempo até a próxima saída e os bipes: 3, 2, 1 e o longo na saída
    const falta = alvo !== null ? (alvo - (pausadoEm ?? agora)) / 1000 : null
    // Por tempo: acaba o nado -> apito longo e conta o descanso (no fim da série, o intervalo + o descanso)
    const faltaNadar = fimDoNado !== null ? (fimDoNado - (pausadoEm ?? agora)) / 1000 : null
    useEffect(() => {
        if (fase !== 'nadando' || rep?.modo !== 'tempo' || pausadoEm !== null || faltaNadar === null) return
        const segundo = Math.ceil(faltaNadar)
        if (faltaNadar <= 0) {
            // (voltando ao app com a saída já passada: avança sem apitar)
            if (faltaNadar > -1.5) bipe(true)
            ultimoBipe.current = null
            const fim = fimDoNado
            setFimDoNado(null)
            if (indice + 1 >= reps.length) {
                setFase('fim')
                return
            }
            setIndice(indice + 1)
            setFase('contagem')
            setAlvo(fim + esperaDepoisDe(plano, indice) * 1000)
        } else if (segundo <= 3 && ultimoBipe.current !== -segundo) {
            ultimoBipe.current = -segundo
            bipe(false)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [agora, fase, pausadoEm, fimDoNado])

    useEffect(() => {
        if (fase !== 'contagem' || pausadoEm !== null || falta === null) return
        const segundo = Math.ceil(falta)
        // a/c da última repetição da série acabou: começa o intervalo (sem apito: não é saída)
        if (falta <= 0 && antesDoIntervalo) {
            ultimoBipe.current = null
            setAntesDoIntervalo(false)
            setAlvo(alvo + plano.intervalo * 1000)
            return
        }
        if (falta <= 0) {
            if (falta > -1.5) bipe(true)
            ultimoBipe.current = null
            const saida = alvo
            setSaiuEm(saida)
            setInicio((i) => i ?? saida)
            if (rep.modo === 'tempo') {
                setFase('nadando')
                setAlvo(null)
                setFimDoNado(saida + rep.nadar * 1000)
            } else if (rep.modo === 'descanso') {
                setFase('nadando')
                setAlvo(null)
            } else {
                // a/c: a próxima saída é X depois desta. No fim da série, o a/c da última e
                // depois o intervalo, cada um com a sua contagem
                const proximo = indice + 1
                if (proximo >= reps.length) {
                    setFase('nadando')
                    setAlvo(null)
                } else {
                    setIndice(proximo)
                    setAlvo(saida + rep.segundos * 1000)
                    if (fimDeSerie(indice) && plano.intervalo > 0) setAntesDoIntervalo(true)
                }
            }
        } else if (segundo <= 3 && ultimoBipe.current !== segundo && !antesDoIntervalo) {
            ultimoBipe.current = segundo
            bipe(false)
        }
        // (confere a cada tique do relógio; o resto vem junto com o tique)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [agora, fase, pausadoEm, alvo])

    const comecar = () => {
        liberar()
        setIndice(0)
        setFase('contagem')
        setAlvo(Date.now() + PREPARAR * 1000)
        setFimDoNado(null)
        setAntesDoIntervalo(false)
        setPausadoEm(null)
        setSaiuEm(null)
        setInicio(null)
    }

    // Descanso: chegou -> conta o descanso (ou o intervalo, no fim da série) até a próxima
    const cheguei = () => {
        const proximo = indice + 1
        if (rep.modo === 'saida' || proximo >= reps.length) {
            setFase('fim')
            return
        }
        setIndice(proximo)
        setFase('contagem')
        // (no fim da série: o intervalo mais o descanso da última repetição)
        setAlvo(Date.now() + esperaDepoisDe(plano, indice) * 1000)
    }

    const pausar = () => {
        if (pausadoEm === null) setPausadoEm(Date.now())
        else {
            const parado = Date.now() - pausadoEm
            setAlvo((a) => (a === null ? a : a + parado))
            setSaiuEm((s) => (s === null ? s : s + parado))
            setInicio((i) => (i === null ? i : i + parado))
            setFimDoNado((f) => (f === null ? f : f + parado))
            setPausadoEm(null)
        }
    }

    if (!plano) return null
    const emAndamento = fase === 'contagem' || fase === 'nadando'
    const nadandoHa = saiuEm !== null ? ((pausadoEm ?? agora) - saiuEm) / 1000 : 0
    const ultimaSaidaComAC = fase === 'nadando' && rep.modo === 'saida'
    const emIntervalo = fase === 'contagem' && anterior && anterior.serie !== rep.serie

    let numeros = relogio(PREPARAR)
    let legenda = `${reps.length} repetições · ${rep.modo === 'saida' ? `saída a cada ${relogio(rep.segundos)}`
        : rep.modo === 'tempo' ? `${textoDaRepeticao(rep)}${rep.segundos ? `, descanso de ${relogio(rep.segundos)}` : ''}`
            : `descanso de ${relogio(rep.segundos)}`}`
    // A cor, só no a/c com o tempo do tiro: laranja até o tempo da repetição, vermelho dali até a saída (descanso). A
    // repetição nadando é a anterior (na contagem) ou a última (nadando). Só descanso (D) ou por tempo: como antes
    // (usuário, 2026-12-06)
    const naAgua = fase === 'contagem' && saiuEm !== null && (!emIntervalo || antesDoIntervalo) ? anterior : fase === 'nadando' ? rep : null
    // O intervalo entre as séries também é descanso: vermelho, regressivo, com o aviso em cima (usuário, 2026-12-06)
    const noIntervalo = emIntervalo && !antesDoIntervalo
    const cor = noIntervalo ? 'descanso' : naAgua?.modo === 'saida' && naAgua.alvo ? (nadandoHa <= naAgua.alvo ? 'nado' : 'descanso') : null
    // (o tempo no relógio crescente: desde a 1ª saída)
    const noRelogio = (horario) => relogio(Math.floor((horario - inicio) / 1000))
    if (fase === 'contagem' && inicio === null) {
        // Antes da 1ª saída: a contagem regressiva para sair
        numeros = relogio(falta)
        legenda = 'Prepare-se: a 1ª saída é no zero'
    } else if (fase === 'contagem') {
        numeros = noRelogio(pausadoEm ?? agora)
        const saida = noRelogio(alvo)
        legenda = antesDoIntervalo ? `Última da ${anterior.serie}ª série · o intervalo começa no ${saida}`
            : emIntervalo ? `Intervalo · a ${rep.serie}ª série sai no ${saida}`
                : rep.modo === 'tempo' ? `Descanso · a ${rep.numero}ª de ${rep.total} sai no ${saida}`
                    : cor === 'nado' ? `Tempo do tiro: até ${noRelogio(saiuEm + naAgua.alvo * 1000)} · próxima saída no ${saida}`
                        : `Próxima saída no ${saida} · ${rep.numero}ª de ${rep.total}`
    } else if (fase === 'nadando' && rep.modo === 'tempo') {
        numeros = noRelogio(pausadoEm ?? agora)
        legenda = `${indice + 1 >= reps.length ? 'Última: nade' : 'Nadando: continue'} até o ${noRelogio(fimDoNado)}`
    } else if (fase === 'nadando') {
        numeros = noRelogio(pausadoEm ?? agora)
        legenda = ultimaSaidaComAC && cor === 'nado' ? `Tempo do tiro: até ${noRelogio(saiuEm + rep.alvo * 1000)} · toque em "Terminei" ao chegar`
            : ultimaSaidaComAC ? 'Última repetição: toque em "Terminei" ao chegar' : 'Nadando: toque em "Cheguei" ao chegar'
    } else if (fase === 'fim') {
        numeros = 'FIM'
        legenda = 'Série concluída!'
    }

    if (minimizado) {
        return createPortal(
            <button type='button' className={`${styles.bolinha} ${styles[tema]}`} onClick={() => { liberar(); setMinimizado(false) }}
                aria-label={`Relógio de saída: ${numeros}. Toque para abrir`}>
                <span className={`${styles.bolinhaNumeros}${cor ? ` ${styles[cor]}` : ''}`}>{numeros}</span>
                <span className={styles.bolinhaLegenda}>{noIntervalo ? 'Intervalo · ' : ''}toque para abrir</span>
            </button>,
            lugarDoRelogio(),
        )
    }

    // Direto no <body>: por cima da página inteira (o card do treino tem efeito de zoom)
    return createPortal(
        <div className={`${styles.tela} ${styles[tema]}${foco && emAndamento ? ` ${styles.foco}` : ''}`}
            onClick={(e) => {
                liberar() // (o som volta depois de o app ser reaberto: precisa de um toque)
                if (emAndamento && !e.target.closest('button')) setFoco((f) => !f)
            }} role='dialog' aria-modal='true' aria-label={`Relógio de saída: ${titulo}`}>
            <div className={styles.topo}>
                <button type='button' className={styles.botaoPequeno} onClick={trocarTema}>
                    {tema === 'escuro' ? 'Tela clara' : 'Tela escura'}
                </button>
                <span className={styles.nome}>{titulo}</span>
                {emAndamento && <button type='button' className={styles.botaoPequeno} onClick={() => setMinimizado(true)}>Ver o treino</button>}
                <button type='button' className={styles.botaoPequeno} onClick={fechar}>Fechar</button>
            </div>

            <p className={styles.serieTexto}>{texto.split('\n')[0]}</p>
            {fase !== 'parado' && fase !== 'fim' && (
                <p className={styles.repeticao}>
                    {plano.series > 1 && `Série ${rep.serie} de ${plano.series} · `}
                    {rep.nadar ? `${rep.numero}ª de ${rep.total} · ${textoDaRepeticao(rep)}` : textoDaRepeticao(rep)}
                </p>
            )}
            {noIntervalo && <p className={styles.avisoDoIntervalo}>Intervalo de descanso</p>}
            <Numeros cor={cor}>{numeros}</Numeros>
            {fase === 'parado' && reps.some((r) => r.modo === 'saida' && r.alvo) && (
                <p className={styles.dicaDasCores}><b>Laranja</b>: o tempo do tiro · <b>Vermelho</b>: descanso</p>
            )}
            {fase === 'parado' && <p className={styles.dicaDoFoco}>Durante a série, toque na tela para esconder os botões e aumentar os números</p>}
            <p className={styles.legenda} role='status'>{pausadoEm !== null ? 'Pausado' : legenda}</p>

            <div className={styles.controles}>
                {fase === 'parado' && <button type='button' className={styles.botaoGrande} onClick={comecar}>Começar</button>}
                {fase === 'nadando' && rep.modo !== 'tempo' && (
                    <button type='button' className={styles.botaoGrande} onClick={cheguei}>
                        {ultimaSaidaComAC || indice + 1 >= reps.length ? 'Terminei' : 'Cheguei'}
                    </button>
                )}
                {(fase === 'contagem' || fase === 'nadando') && (
                    <button type='button' className={`${styles.botaoGrande} ${styles.botaoPausar}`} onClick={pausar}>{pausadoEm !== null ? 'Continuar' : 'Pausar'}</button>
                )}
                {fase === 'fim' && <button type='button' className={styles.botaoGrande} onClick={fechar}>Fechar</button>}
            </div>
        </div>,
        lugarDoRelogio(),

    )
}
