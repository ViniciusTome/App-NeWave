import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Modal } from '../Modal'
import { TermText } from '../TermText'
import { glossaryTerm } from '../../utils/terms'
import termos from '../TermText/termtext.module.css'
import styles from './seriecaderno.module.css'

// Série principal no formato do caderno do treinador (pendência 36): o formato oficial no card e na tela
// cheia. O modelo vem pronto do servidor (server/geradorNovo/caderno.js); aqui só desenha.
// À esquerda da barra: vezes/bloco, nado e intervalo; na barra: uma linha por bloco ou série, a/c à direita.
const Quantidade = ({ texto }) => {
    const [aberto, setAberto] = useState(false)
    const termo = glossaryTerm('4 x 100 m')
    if (!termo) return <strong>{texto}</strong>
    return (
        <>
            <button type='button' className={`${termos.abbr} ${styles.quantidade}`} title='Como ler a série?' onClick={(e) => { e.stopPropagation(); setAberto(true) }}>
                {texto}
            </button>
            <Modal open={aberto} onClose={() => setAberto(false)} title={termo.sigla}>
                <div className={termos.box}>
                    <p>{termo.explicacao}</p>
                    <Link className={termos.link} to={`/page/glossario?termo=${encodeURIComponent(termo.sigla)}`}>Ver no glossário</Link>
                </div>
            </Modal>
        </>
    )
}

// Com "+" ("75 NAD + 25 Forte", "c/PÉ + PALM"): na tabela sempre; fora dela, não cabendo na linha, empilha — cada pedaço numa linha, o "+" no
// meio (usuário, 2026-12-06). Mede depois de desenhar e de novo quando a largura muda.
const Mais = ({ texto, extenso }) => {
    const ref = useRef(null)
    const pedacos = texto.split(' + ')
    useLayoutEffect(() => {
        const el = ref.current
        if (!el) return undefined
        // (na tabela — material por série em colunas —, sempre empilhado: a coluna do bloco não estoura a tabela)
        if (el.closest('table')) {
            el.classList.add(styles.empilhado)
            return undefined
        }
        const caixa = el.parentElement?.closest('li, td, div')
        if (!caixa) return undefined
        let largura = null
        const medir = () => {
            if (caixa.clientWidth === largura) return
            largura = caixa.clientWidth
            el.classList.remove(styles.empilhado)
            // (quebrou: os pedaços em alturas diferentes)
            const alturas = new Set([...el.getClientRects()].map((r) => Math.round(r.top)))
            // (ou desceu inteiro para a linha de baixo, longe do que vem antes — "3ª série:" sozinho em cima)
            const pai = el.parentElement
            const antes = pai?.previousElementSibling ?? (pai?.parentElement?.firstElementChild !== pai ? pai?.parentElement?.firstElementChild : null)
            const naMesmaLinha = antes && getComputedStyle(antes).display.startsWith('inline')
            const desceu = Boolean(naMesmaLinha) && el.getBoundingClientRect().top > antes.getBoundingClientRect().top + 4
            if (alturas.size > 1 || desceu) el.classList.add(styles.empilhado)
        }
        medir()
        if (typeof ResizeObserver === 'undefined') return undefined
        const observador = new ResizeObserver(medir)
        observador.observe(caixa)
        return () => observador.disconnect()
    }, [texto])
    return (
        <span ref={ref} className={styles.mais}>
            {pedacos.map((t, i) => (
                <span key={i} className={styles.pedaco}>
                    {i > 0 && <span className={styles.sinalMais}>+ </span>}
                    <TermText texto={t} extenso={extenso} />
                </span>
            ))}
        </span>
    )
}

const Texto = ({ texto, extenso }) => {
    if (!texto) return null
    return texto.includes(' + ') ? <Mais texto={texto} extenso={extenso} /> : <TermText texto={texto} extenso={extenso} />
}

// Os pedaços de uma linha: bloco e nado · modo com o tempo (letra menor) · material
const Partes = ({ partes, extenso }) => partes.map((p, i) => (
    <span key={i} className={p.menor ? styles.menor : styles.inteiro}>
        {i > 0 && ' '}<Texto texto={p.texto} extenso={extenso} />
    </span>
))

const Saida = ({ texto, extenso }) => (texto ? <span className={styles.saida}><Texto texto={texto} extenso={extenso} /></span> : null)

// Chave: cada linha é uma série inteira. Seta para baixo: cada linha é uma repetição. Barra: um bloco por linha.
const Marca = ({ tipo }) => {
    if (tipo === 'chave') {
        return (
            <span className={styles.chave} aria-hidden='true'><svg viewBox='0 0 12 100' preserveAspectRatio='none'>
                <path d='M11 1 C5 1 6 4 6 10 L6 42 C6 48 4 50 1 50 C4 50 6 52 6 58 L6 90 C6 96 5 99 11 99' fill='none' stroke='currentColor' strokeWidth='2' vectorEffect='non-scaling-stroke' />
            </svg></span>
        )
    }
    return <span className={tipo === 'seta' ? styles.seta : styles.barra} aria-hidden='true' />
}

const Linhas = ({ linhas, extenso }) => (
    <ul className={styles.linhas}>
        {linhas.map((l, i) => (
            <li key={i}>
                {l.seta ? (
                    // A seta (ou a chave, com "2x", "3x") na frente do bloco: "4 x 12,5 A3 (10")" no meio dela
                    <div className={styles.comSeta}>
                        <span className={styles.antesDaSeta}>{l.rotulo && <span className={styles.rotulo}>{l.rotulo} </span>}<Partes partes={l.partes ?? []} extenso={extenso} /></span>
                        <Grupo tipo={l.seta.marca} linhas={l.seta.linhas} saida={l.saida} extenso={extenso} />
                    </div>
                ) : (
                    <div className={`${styles.linha} ${l.nota ? styles.nota : ''}`}>
                        <span>{l.rotulo && <span className={styles.rotulo}>{l.rotulo} </span>}<Partes partes={l.partes ?? []} extenso={extenso} /></span>
                        <Saida texto={l.saida} extenso={extenso} />
                    </div>
                )}
                {l.blocos && <Grupo tipo='chave' linhas={l.blocos} extenso={extenso} />}
            </li>
        ))}
    </ul>
)

const Grupo = ({ tipo, linhas, saida = null, extenso }) => (
    <div className={styles.grupo}>
        <Marca tipo={tipo} />
        <div className={styles.dentro}><Linhas linhas={linhas} extenso={extenso} /></div>
        <Saida texto={saida} extenso={extenso} />
    </div>
)

export const SerieCaderno = ({ caderno, extenso = false, grande = false }) => {
    const { esquerda, marca, saida, colunas, linhas, porSerie, frase } = caderno
    const cabeca = (
        <>
            <span className={styles.cabeca}>
                <span><Quantidade texto={esquerda.quantidade} />{esquerda.nado && <> <Texto texto={esquerda.nado} extenso={extenso} /></>}</span>
                {esquerda.modo && <span className={styles.menor}> <Texto texto={esquerda.modo} extenso={extenso} /></span>}
                {esquerda.material && <span> <Texto texto={esquerda.material} extenso={extenso} /></span>}
            </span>
            {/* (o intervalo entre as séries abreviado: "c/2'"; escrito por extenso só no layout simples — usuário,
                2026-12-06) */}
            {esquerda.intervalo && <span className={styles.intervalo}><Texto texto={esquerda.intervalo} extenso={extenso} /></span>}
        </>
    )
    return (
        <div className={`${styles.caderno} ${grande ? styles.grande : ''}`}>
            {!marca ? (
                <div className={styles.linha}><span className={styles.simples}>{cabeca}</span><Saida texto={saida} extenso={extenso} /></div>
            ) : (
                <div className={styles.corpo}>
                    <div className={styles.esquerda}>{cabeca}</div>
                    {colunas ? (
                        <div className={styles.grupo}>
                            <Marca tipo={marca} />
                            <table className={`${styles.colunas}${colunas.length > 2 ? ` ${styles.colunasMuitas}` : ""}`}>
                                <thead>
                                    <tr><th aria-label='Bloco' />{colunas.map((c) => <th key={c} scope='col'>{c}</th>)}{!saida && <th aria-label='Saída' />}</tr>
                                </thead>
                                <tbody>
                                    {linhas.map((l, i) => (
                                        <tr key={i}>
                                            <td className={styles.blocoColuna}><Partes partes={l.partes} extenso={extenso} /></td>
                                            {l.celulas.map((m, k) => <td key={k} className={styles.celula}><Texto texto={m} extenso={extenso} /></td>)}
                                            {!saida && <td className={styles.saidaColuna}><Saida texto={l.saida} extenso={extenso} /></td>}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            <Saida texto={saida} extenso={extenso} />
                        </div>
                    ) : porSerie ? (
                        // A 2ª chave depois da metragem: o material de cada série, uma por linha
                        <div className={styles.grupo}>
                            <Marca tipo={marca} />
                            <div className={styles.dentro}><Linhas linhas={linhas} extenso={extenso} /></div>
                            <Grupo tipo='chave' linhas={porSerie} saida={saida} extenso={extenso} />
                        </div>
                    ) : <Grupo tipo={marca} linhas={linhas} saida={saida} extenso={extenso} />}
                </div>
            )}
            {extenso && frase && <p className={styles.frase}>{frase}</p>}
        </div>
    )
}
