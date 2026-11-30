import { useState } from 'react'
import { api, notifyAthleteChanged, notifyTrainingsChanged } from '../../services/api'
import { goalHundredths } from '../../utils/race'
import { todayIso } from '../../utils/format'
import styles from './athletesummary.module.css'

// Trocar a meta da prova alvo (a prova principal da competição). No Específico, os treinos que
// faltam são remontados com o ritmo de prova novo
export const GoalEditor = ({ competition, onSaved }) => {
    const atual = competition.events?.[0]?.goalHundredths ?? competition.goalHundredths ?? null
    const [aberto, setAberto] = useState(false)
    const [min, setMin] = useState(atual ? String(Math.floor(atual / 6000)) : '')
    const [seg, setSeg] = useState(atual ? ((atual % 6000) / 100).toFixed(2).replace('.', ',') : '')
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)

    const salvar = async () => {
        const meta = goalHundredths({ goalMin: min, goalSec: seg })
        if (meta === undefined) return setErro('Confira o tempo: minutos e segundos (ex.: 1 min e 15,50 s).')
        setErro('')
        setSalvando(true)
        try {
            await api(`/competitions/${competition.id}/goal?today=${todayIso()}`, { method: 'PATCH', body: { goalHundredths: meta } })
            setAberto(false)
            notifyAthleteChanged()
            notifyTrainingsChanged()
            onSaved?.()
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    if (!aberto) {
        return (
            <button type='button' className={styles.goalLink} onClick={() => setAberto(true)}>
                {atual ? 'Alterar a meta' : 'Colocar uma meta'}
            </button>
        )
    }
    return (
        <div className={styles.goalEditor}>
            <span className={styles.label}>Nova meta da prova</span>
            <div className={styles.goalRow}>
                <label className={styles.goalField}>
                    <input inputMode='numeric' value={min} aria-label='Minutos' placeholder='1' onChange={(e) => setMin(e.target.value)} />
                    <span>min</span>
                </label>
                <label className={styles.goalField}>
                    <input inputMode='decimal' value={seg} aria-label='Segundos' placeholder='15,50' onChange={(e) => setSeg(e.target.value)} />
                    <span>s</span>
                </label>
            </div>
            {erro && <p className={styles.modelError} role='alert'>{erro}</p>}
            <div className={styles.goalRow}>
                <button type='button' className={styles.goalSave} onClick={salvar} disabled={salvando}>{salvando ? 'Salvando...' : 'Salvar meta'}</button>
                <button type='button' className={styles.goalLink} onClick={() => setAberto(false)}>Cancelar</button>
            </div>
        </div>
    )
}
