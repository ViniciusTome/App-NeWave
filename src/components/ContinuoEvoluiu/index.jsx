import { useEffect, useState } from 'react'
import { api, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import styles from '../SaudeDoAtleta/saude.module.css'

// "Você evoluiu!" (pendência 15): o nado contínuo (ou em partes) subiu um passo. Só ele mudou nos próximos
// treinos; o atleta pode pedir para refazer os treinos com séries novas.
export const ContinuoEvoluiu = () => {
    const [aviso, setAviso] = useState(null)
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState('')

    const load = () => api('/continuo-evolution').then(({ aviso: a }) => setAviso(a)).catch(() => setAviso(null))
    useEffect(() => {
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const responder = async (acao) => {
        setEnviando(true)
        setErro('')
        try {
            await api('/continuo-evolution', { method: 'POST', body: { acao } })
            setAviso(null)
            if (acao === 'refazer') notifyTrainingsChanged()
        } catch (err) {
            setErro(err.message)
        } finally {
            setEnviando(false)
        }
    }

    if (!aviso) return null
    const nome = aviso.fracionado ? 'nado em partes' : 'nado contínuo'
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>Você evoluiu!</p>
            <p>O {nome} passou de {aviso.de} m para <strong>{aviso.para} m</strong>. Nos próximos treinos só essa parte mudou; o resto continua como estava.</p>
            {erro && <p role='alert'>{erro}</p>}
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={() => responder('ok')} disabled={enviando}>Combinado</button>
                <button type='button' className={styles.secundario} onClick={() => responder('refazer')} disabled={enviando}>Refazer os próximos treinos</button>
            </div>
        </section>
    )
}
