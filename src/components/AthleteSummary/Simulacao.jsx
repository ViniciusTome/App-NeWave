import { useState } from 'react'
import { api, notifyTrainingsChanged } from '../../services/api'
import { formatDate, todayIso } from '../../utils/format'
import styles from './athletesummary.module.css'

// Simulação da distância da prova a pedido do atleta (DEC-C32): ritmo confortável, não é teste;
// no máximo 2 por preparação. O app escolhe o treino e troca a série principal pela simulação.
export const Simulacao = ({ preparation, onSaved }) => {
    const [msg, setMsg] = useState('')
    const [erro, setErro] = useState('')
    const [enviando, setEnviando] = useState(false)
    const restantes = 2 - (preparation.simulacoes ?? 0)

    const pedir = async () => {
        setEnviando(true)
        setErro('')
        setMsg('')
        try {
            const { date } = await api(`/preparations/current/simulation?today=${todayIso()}`, { method: 'POST' })
            setMsg(`Pronto: a simulação está no treino de ${formatDate(date)}, no lugar da série principal.`)
            notifyTrainingsChanged()
            onSaved?.()
        } catch (err) {
            setErro(err.message)
        } finally {
            setEnviando(false)
        }
    }

    return (
        <div className={styles.modelHint}>
            <p>
                <strong>Simulação da prova:</strong> nadar a distância da prova uma vez, em ritmo confortável, para se
                familiarizar (não é teste). {restantes > 0 ? `Você pode pedir mais ${restantes}.` : 'Você já usou as 2 desta preparação.'}
            </p>
            {restantes > 0 && (
                <button type='button' className={styles.simular} onClick={pedir} disabled={enviando}>
                    {enviando ? 'Marcando…' : 'Pedir uma simulação'}
                </button>
            )}
            {msg && <p role='status'>{msg}</p>}
            {erro && <p role='alert'>{erro}</p>}
        </div>
    )
}
