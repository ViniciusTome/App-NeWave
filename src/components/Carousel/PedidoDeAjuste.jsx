import { useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { api, notifyTrainingsChanged } from '../../services/api'
import { todayIso } from '../../utils/format'
import styles from './pedido.module.css'

const MOTIVOS = {
    leve: [
        { value: 'pesado', label: 'Os treinos estão pesados' },
        { value: 'cansado', label: 'Estou cansado (dormi mal, semana puxada)' },
        { value: 'pouco_tempo', label: 'Tenho pouco tempo hoje' },
        { value: 'dor', label: 'Estou com dor' },
        { value: 'outro', label: 'Outro motivo' },
    ],
    forte: [
        { value: 'facil_demais', label: 'Os treinos estão fáceis' },
        { value: 'quero_desafio', label: 'Quero um desafio hoje' },
        { value: 'outro', label: 'Outro motivo' },
    ],
}

// Pedido de treino mais leve ou mais forte (DEC-C60): motivo -> o app explica o que vai mudar -> confirma
export const PedidoDeAjuste = ({ training, onDone }) => {
    const [direcao, setDirecao] = useState(null)
    const [motivo, setMotivo] = useState(null)
    const [proposta, setProposta] = useState(null)
    const [msg, setMsg] = useState('')
    const [enviando, setEnviando] = useState(false)

    if (training.completed) return null
    const enviar = async (confirmar) => {
        setEnviando(true)
        setMsg('')
        try {
            const r = await api(`/trainings/${training.id}/ajuste?today=${todayIso()}`, { method: 'POST', body: { direcao, motivo, confirmar } })
            if (r.recusa) setMsg(r.recusa)
            else if (r.aplicado) {
                setMsg('Pronto: o treino foi ajustado.')
                notifyTrainingsChanged()
                onDone?.()
            } else setProposta(r.proposta)
        } catch (err) {
            setMsg(err.message)
        } finally {
            setEnviando(false)
        }
    }

    return (
        <details className={styles.pedido}>
            <summary>Quer este treino mais leve ou mais forte?</summary>
            <ChoiceGroup label='Como você quer o treino?' options={[{ value: 'leve', label: 'Mais leve' }, { value: 'forte', label: 'Mais forte' }]}
                value={direcao} onChange={(v) => { setDirecao(v); setMotivo(null); setProposta(null); setMsg('') }} />
            {direcao && (
                <ChoiceGroup label='Por quê?' options={MOTIVOS[direcao]} value={motivo} onChange={(v) => { setMotivo(v); setProposta(null); setMsg('') }} />
            )}
            {direcao && motivo && !proposta && (
                <button type='button' className={styles.botao} onClick={() => enviar(false)} disabled={enviando}>Ver o que muda</button>
            )}
            {proposta && (
                <>
                    <p>{proposta}</p>
                    <button type='button' className={styles.botao} onClick={() => enviar(true)} disabled={enviando}>Confirmar</button>
                </>
            )}
            {msg && <p role='status'>{msg}</p>}
        </details>
    )
}
