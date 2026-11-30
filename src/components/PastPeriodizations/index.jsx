import { useEffect, useState } from 'react'
import { CardsTraining } from '../CardsTraining'
import { Modal } from '../Modal'
import { Periodization } from '../Periodization'
import { api, TRAININGS_CHANGED } from '../../services/api'
import { goalLabel } from '../../utils/athlete'
import { formatDate, todayIso } from '../../utils/format'
import styles from './pastperiodizations.module.css'

const nomeDa = (p) => (p.competition ? p.competition.name : goalLabel(p.goal))

// Periodizações anteriores: a lista (prova ou objetivo, datas, treinos feitos e nota média) e,
// tocando numa, a periodização inteira como na página Treinos (fases e os cartões dos treinos)
export const PastPeriodizations = () => {
    const [lista, setLista] = useState(null)
    const [erro, setErro] = useState('')
    const [aberta, setAberta] = useState(null) // { prep, trainings }
    const [fase, setFase] = useState(null)

    useEffect(() => {
        const load = () => api('/preparations/history').then(({ preparations }) => setLista(preparations)).catch((err) => setErro(err.message))
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const abrir = async (prep) => {
        setFase(null)
        setAberta({ prep, trainings: null })
        try {
            const { trainings } = await api(`/trainings/periodization?preparationId=${prep.id}`)
            setAberta({ prep, trainings })
        } catch (err) {
            setAberta({ prep, trainings: [], erro: err.message })
        }
    }

    if (erro) return <p className={styles.message} role='alert'>{erro}</p>
    if (!lista) return <p className={styles.message}>Carregando...</p>
    if (lista.length === 0) return <p className={styles.message}>Quando você terminar uma periodização, ela fica guardada aqui.</p>

    const treinos = aberta?.trainings ?? []
    const primeiraFase = treinos.find((t) => t.periodizacao?.fase)?.periodizacao.fase ?? null
    const faseEscolhida = fase ?? primeiraFase

    return (
        <div className={styles.container}>
            <ul className={styles.lista}>
                {lista.map((p) => (
                    <li key={p.id}>
                        <button type='button' className={styles.item} onClick={() => abrir(p)}>
                            <span className={styles.nome}>{nomeDa(p)}</span>
                            <span className={styles.datas}>{p.inicio && formatDate(p.inicio)} a {p.fim && formatDate(p.fim)}</span>
                            <span className={styles.numeros}>
                                {p.feitos} de {p.treinos} treinos feitos{p.mediaDasNotas !== null && ` · nota média ${String(p.mediaDasNotas).replace('.', ',')}`}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>
            <Modal open={Boolean(aberta)} onClose={() => setAberta(null)} title={aberta ? nomeDa(aberta.prep) : ''}>
                {aberta && (aberta.trainings === null ? <p>Carregando...</p> : (
                    <div className={styles.aberta}>
                        <Periodization trainings={treinos} loadError={aberta.erro ?? ''} selected={faseEscolhida} current={null} onSelect={setFase} />
                        <CardsTraining trainings={treinos.filter((t) => (t.periodizacao?.fase ?? null) === faseEscolhida)} fase={faseEscolhida} today={todayIso()} />
                    </div>
                ))}
            </Modal>
        </div>
    )
}
