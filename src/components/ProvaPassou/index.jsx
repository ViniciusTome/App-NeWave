import { useEffect, useState } from 'react'
import { api, TRAININGS_CHANGED } from '../../services/api'
import { todayIso } from '../../utils/format'
import { ABRIR_GERAR_TREINOS } from '../TrainingButton'
import styles from './provapassou.module.css'

// Depois da prova alvo (DEC-L18 item 2): a semana de recuperação e a Acumulação já estão montadas;
// o aviso pergunta se vem uma nova competição ou se ele treina sem prova (leva ao "Gerar treinos").
// Condicionamento (DEC-L18 item 3): o bloco de 8 semanas acabou e nada novo vem até ele confirmar.
export const ProvaPassou = () => {
    const [prova, setProva] = useState(null)
    const [blocoConcluido, setBlocoConcluido] = useState(false)

    useEffect(() => {
        const load = () => api(`/preparations/current?today=${todayIso()}`)
            .then(({ preparation }) => {
                setProva(preparation?.status === 'encerrada' && preparation.goal === 'competir' ? preparation.competition : null)
                setBlocoConcluido(Boolean(preparation?.blocoConcluido))
            })
            .catch(() => setProva(null))
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const abrir = () => window.dispatchEvent(new Event(ABRIR_GERAR_TREINOS))
    if (blocoConcluido) {
        return (
            <section className={styles.aviso} role='status'>
                <p className={styles.titulo}>Periodização concluída!</p>
                <p>Você terminou o bloco de 8 semanas. Gere o próximo bloco para continuar treinando.</p>
                <button type='button' className={styles.botao} onClick={abrir}>Gerar o próximo bloco</button>
            </section>
        )
    }
    if (!prova) return null
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>A prova {prova.name ? `"${prova.name}"` : 'alvo'} passou. Parabéns!</p>
            <p>
                Agora vem uma semana de recuperação e, depois, treinos de base (Acumulação). Qual é o próximo passo:
                uma nova competição ou treinar sem prova?
            </p>
            <button type='button' className={styles.botao} onClick={abrir}>
                Escolher o próximo objetivo
            </button>
        </section>
    )
}
