import { useState } from 'react'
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

const Texto = ({ texto, extenso }) => (texto ? <TermText texto={texto} extenso={extenso} /> : null)

const Sub = ({ sub, extenso }) => (sub?.length ? (
    <ul className={styles.sub}>
        {sub.map((s, i) => (
            <li key={i} className={styles.linha}>
                <span>{s.rotulo && <span className={styles.rotulo}>{s.rotulo} </span>}<Texto texto={s.texto} extenso={extenso} /></span>
                {s.saida && <span className={styles.saida}><Texto texto={s.saida} extenso={extenso} /></span>}
            </li>
        ))}
    </ul>
) : null)

export const SerieCaderno = ({ caderno, extenso = false }) => {
    const { esquerda, topo, colunas, linhas, frase } = caderno
    return (
        <div className={styles.caderno}>
            <div className={styles.corpo}>
                <div className={styles.esquerda}>
                    <Quantidade texto={esquerda.quantidade} />
                    {esquerda.nado && <span><Texto texto={esquerda.nado} extenso={extenso} /></span>}
                    {esquerda.intervalo && <span className={styles.intervalo}><Texto texto={esquerda.intervalo} extenso={extenso} /></span>}
                </div>
                <div className={styles.barra}>
                    {topo && <p className={styles.topo}><Texto texto={topo} extenso={extenso} /></p>}
                    {colunas ? (
                        <table className={styles.colunas}>
                            <thead>
                                <tr><th aria-label='Bloco' />{colunas.map((c) => <th key={c} scope='col'>{c}</th>)}</tr>
                            </thead>
                            <tbody>
                                {linhas.map((l, i) => (
                                    <tr key={i}>
                                        <td className={styles.blocoColuna}>
                                            <Texto texto={l.texto} extenso={extenso} />
                                            {l.saida && <span className={styles.saidaEmbaixo}><Texto texto={l.saida} extenso={extenso} /></span>}
                                        </td>
                                        {l.celulas.map((m, k) => <td key={k} className={styles.celula}><Texto texto={m} extenso={extenso} /></td>)}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <ul className={styles.linhas}>
                            {linhas.map((l, i) => (
                                <li key={i}>
                                    <div className={`${styles.linha} ${l.nota ? styles.nota : ''}`}>
                                        <span>{l.rotulo && <span className={styles.rotulo}>{l.rotulo} </span>}<Texto texto={l.texto} extenso={extenso} /></span>
                                        {l.saida && <span className={styles.saida}><Texto texto={l.saida} extenso={extenso} /></span>}
                                    </div>
                                    <Sub sub={l.sub} extenso={extenso} />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
            {extenso && frase && <p className={styles.frase}>{frase}</p>}
        </div>
    )
}
