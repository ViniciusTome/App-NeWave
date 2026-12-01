import { useState } from 'react'
import { api, notifyAthleteChanged, notifyTrainingsChanged } from '../../../services/api'
import { todayIso } from '../../../utils/format'
import { TEST_STROKES } from '../../../utils/athlete'
import styles from './evolutionofthetimes.module.css'

// Só 50, 100, 200 e 400 m (DEC-L32)
const DISTANCES = [50, 100, 200, 400]
// (estilo e piscina do teste entram no cálculo do nível; os tempos de treino vêm do 400 m de crawl)

// Formulário de "Registrar teste", mostrado dentro da janela flutuante.
export const AddTestForm = ({ defaultDistance, defaultStroke = 'crawl', defaultPool = 25, onSaved }) => {
    const [error, setError] = useState('')
    const [isSubmitting, setIsSubmitting] = useState(false)

    const onSubmit = async (event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        const minutes = Number(form.get('minutes') || 0)
        const seconds = Number(form.get('seconds') || 0)
        const hundredths = Number(form.get('hundredths') || 0)
        const timeHundredths = minutes * 6000 + seconds * 100 + hundredths

        if (timeHundredths <= 0) {
            setError('Informe o tempo do teste.')
            return
        }

        setError('')
        setIsSubmitting(true)
        try {
            const body = {
                distance: Number(form.get('distance')),
                stroke: form.get('stroke'),
                poolLength: Number(form.get('poolLength')),
                timeHundredths,
                date: form.get('date'),
            }
            let resposta
            try {
                resposta = await api('/tests', { method: 'POST', body })
            } catch (err) {
                // Tempo fora do coerente (DEC-C59): confirma antes de salvar
                if (err.code !== 'TEMPO_INCOERENTE' || !window.confirm(`${err.message}\n\nSalvar mesmo assim?`)) throw err
                resposta = await api('/tests', { method: 'POST', body: { ...body, confirmar: true } })
            }
            const { test, testePlanejado } = resposta
            onSaved(test, testePlanejado)
            // Um teste novo (de 400 m) muda a tabela de tempos e o nível, e os treinos
            // que ainda não foram feitos ganham os tempos (a/c)
            notifyAthleteChanged()
            notifyTrainingsChanged()
        } catch (err) {
            setError(err.message)
            setIsSubmitting(false)
        }
    }

    return (
        <form className={styles.form} onSubmit={onSubmit}>
            <label className={styles.field}>
                <span>Distância</span>
                <select name='distance' defaultValue={defaultDistance ?? 400} className={styles.control}>
                    {DISTANCES.map((d) => (
                        <option key={d} value={d}>{d} metros</option>
                    ))}
                </select>
            </label>

            <label className={styles.field}>
                <span>Estilo</span>
                <select name='stroke' defaultValue={defaultStroke} className={styles.control}>
                    {TEST_STROKES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
            </label>

            <label className={styles.field}>
                <span>Piscina</span>
                <select name='poolLength' defaultValue={defaultPool} className={styles.control}>
                    <option value={25}>25 metros</option>
                    <option value={50}>50 metros</option>
                </select>
            </label>

            <fieldset className={styles.timeFields}>
                <legend>Tempo</legend>
                <label className={styles.field}>
                    <span>Minutos</span>
                    <input name='minutes' type='number' min='0' max='119' step='1' inputMode='numeric' placeholder='0' className={styles.control} />
                </label>
                <label className={styles.field}>
                    <span>Segundos</span>
                    <input name='seconds' type='number' min='0' max='59' step='1' inputMode='numeric' placeholder='0' className={styles.control} />
                </label>
                <label className={styles.field}>
                    <span>Centésimos</span>
                    <input name='hundredths' type='number' min='0' max='99' step='1' inputMode='numeric' placeholder='0' className={styles.control} />
                </label>
            </fieldset>

            <label className={styles.field}>
                <span>Data do teste</span>
                <input name='date' type='date' required defaultValue={todayIso()} max={todayIso()} className={styles.control} />
            </label>

            {error && <p className={styles.formError} role='alert'>{error}</p>}

            <button type='submit' className={styles.primaryButton} disabled={isSubmitting}>
                {isSubmitting ? 'Salvando...' : 'Salvar teste'}
            </button>
        </form>
    )
}
