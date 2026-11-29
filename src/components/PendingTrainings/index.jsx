import { useEffect, useState } from 'react'
import { CompleteTraining } from '../CompleteTraining'
import { Modal } from '../Modal'
import { api, notifyTrainingsChanged } from '../../services/api'
import { formatDate, todayIso } from '../../utils/format'
import styles from './pendingtrainings.module.css'

const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
// Nota da série principal no "Fiz" da lista (opcional, um toque); motivo a partir de 8,
// como no "Concluir treino" (DEC-L29 item 1)
const PERGUNTAR_MOTIVO_A_PARTIR_DE = 8
const MOTIVOS = [['respiracao', 'Faltou ar'], ['forca', 'Faltou força']]
const dayText = (iso) => `${WEEKDAY[new Date(`${iso}T12:00:00Z`).getUTCDay()]}, ${formatDate(iso)}`

// Ao abrir o app: treinos que passaram da data sem resposta (faltas provisórias). O atleta
// diz se fez ou não (às vezes ele só esqueceu de clicar em "Concluir treino"). Faltas
// seguidas, com ou sem resposta, deixam os próximos treinos mais leves; "Fiz" desfaz.
// Treino sem resposta já conta como falta: avisa que os próximos ficaram mais leves
const Aviso = () => (
    <p className={styles.aviso}>
        Como você ficou alguns treinos sem nadar, deixamos os próximos <strong>um pouco mais leves</strong>.
        Se você fez algum destes, marque "Fiz" que eles voltam ao normal.
    </p>
)

export const PendingTrainings = () => {
    const [pending, setPending] = useState([])
    const [answers, setAnswers] = useState({}) // id -> 'fiz' | 'nao'
    const [notas, setNotas] = useState({}) // id -> { difficulty, reason } (opcional)
    const [feedbackFor, setFeedbackFor] = useState(null) // um treino só: as perguntas de "Concluir treino"
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [lighter, setLighter] = useState(false)
    const [open, setOpen] = useState(false)
    const [jaMaisLeves, setJaMaisLeves] = useState(false) // ficaram mais leves ao abrir o app

    useEffect(() => {
        api(`/trainings/pending?today=${todayIso()}`)
            .then(({ trainings, maisLeves }) => {
                setPending(trainings)
                setOpen(trainings.length > 0)
                if (maisLeves > 0) {
                    setJaMaisLeves(true)
                    notifyTrainingsChanged()
                }
            })
            .catch(() => {})
    }, [])

    const finish = (maisLeves) => {
        notifyTrainingsChanged()
        if (maisLeves > 0 && !jaMaisLeves) setLighter(true)
        else setOpen(false)
    }

    const missed = async (training) => {
        const { maisLeves } = await api(`/trainings/${training.id}/missed?today=${todayIso()}`, { method: 'POST' })
        return maisLeves
    }

    // Um treino só: "Fiz" leva às perguntas da série principal
    const completeOne = async (feedback) => {
        setSaving(true)
        setError('')
        try {
            await api(`/trainings/${feedbackFor.id}/complete?today=${todayIso()}`, { method: 'POST', body: feedback })
            finish(0)
        } catch (err) {
            setError(err.message)
        } finally {
            setSaving(false)
        }
    }

    // Vários: marca de uma vez, na ordem das datas (as faltas seguidas contam)
    const confirmAll = async () => {
        setSaving(true)
        setError('')
        try {
            let maisLeves = 0
            for (const t of pending) {
                if (answers[t.id] === 'fiz') {
                    const nota = notas[t.id]
                    await api(`/trainings/${t.id}/complete?today=${todayIso()}`, { method: 'POST', ...(nota && { body: nota }) })
                }
                else maisLeves += await missed(t)
            }
            finish(maisLeves)
        } catch (err) {
            setError(err.message)
        } finally {
            setSaving(false)
        }
    }

    const notDoneOne = async () => {
        setSaving(true)
        setError('')
        try {
            finish(await missed(pending[0]))
        } catch (err) {
            setError(err.message)
        } finally {
            setSaving(false)
        }
    }

    if (pending.length === 0) return null
    const one = pending.length === 1
    // Nota alta pede o motivo (como no "Concluir treino")
    const semMotivo = (id) => answers[id] === 'fiz' && notas[id]?.difficulty >= PERGUNTAR_MOTIVO_A_PARTIR_DE && !notas[id]?.reason
    const allAnswered = pending.every((t) => answers[t.id] && !semMotivo(t.id))
    const darNota = (id, difficulty) => setNotas((n) => ({
        ...n,
        // tocar de novo na mesma nota tira a nota
        [id]: n[id]?.difficulty === difficulty ? undefined
            : { difficulty, ...(difficulty >= PERGUNTAR_MOTIVO_A_PARTIR_DE && n[id]?.reason && { reason: n[id].reason }) },
    }))

    return (
        <Modal open={open} onClose={() => setOpen(false)} title={one ? 'Você fez este treino?' : 'Você fez estes treinos?'}>
            {lighter ? (
                <div className={styles.box}>
                    <p>
                        Como você ficou alguns treinos sem nadar, deixamos os próximos <strong>um pouco mais leves</strong>.
                        As séries são as mesmas; só a intensidade diminuiu.
                    </p>
                    <button type='button' className={styles.primary} onClick={() => setOpen(false)}>Entendi</button>
                </div>
            ) : feedbackFor ? (
                <CompleteTraining training={feedbackFor} onSubmit={completeOne} submitting={saving} error={error} />
            ) : one ? (
                <div className={styles.box}>
                    {jaMaisLeves && <Aviso />}
                    <p><strong>{pending[0].title}</strong> · {dayText(pending[0].date)}</p>
                    {error && <p className={styles.error} role='alert'>{error}</p>}
                    <button type='button' className={styles.primary} disabled={saving} onClick={() => setFeedbackFor(pending[0])}>
                        Sim, fiz
                    </button>
                    <button type='button' className={styles.secondary} disabled={saving} onClick={notDoneOne}>
                        Não fiz
                    </button>
                </div>
            ) : (
                <div className={styles.box}>
                    {jaMaisLeves && <Aviso />}
                    <p>Esses treinos passaram da data sem resposta. Marque os que você fez:</p>
                    <ul className={styles.list}>
                        {pending.map((t) => (
                            <li key={t.id} className={styles.item}>
                                <span><strong>{t.title}</strong> · {dayText(t.date)}</span>
                                <div className={styles.toggle} role='group' aria-label={`${t.title}: fez ou não`}>
                                    {[['fiz', 'Fiz'], ['nao', 'Não fiz']].map(([value, label]) => (
                                        <button key={value} type='button' aria-pressed={answers[t.id] === value}
                                            onClick={() => setAnswers((a) => ({ ...a, [t.id]: value }))}>
                                            {label}
                                        </button>
                                    ))}
                                </div>
                                {answers[t.id] === 'fiz' && (
                                    <div className={styles.nota}>
                                        <span className={styles.notaTitulo}>Como foi a série principal? <small>(opcional · 1 fácil, 10 difícil)</small></span>
                                        <div className={styles.notas} role='group' aria-label={`${t.title}: nota da série principal`}>
                                            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                                                <button key={n} type='button' aria-pressed={notas[t.id]?.difficulty === n} onClick={() => darNota(t.id, n)}>{n}</button>
                                            ))}
                                        </div>
                                        {notas[t.id]?.difficulty >= PERGUNTAR_MOTIVO_A_PARTIR_DE && (
                                            <div className={styles.toggle} role='group' aria-label={`${t.title}: o que deixou mais difícil`}>
                                                {MOTIVOS.map(([value, label]) => (
                                                    <button key={value} type='button' aria-pressed={notas[t.id]?.reason === value}
                                                        onClick={() => setNotas((n) => ({ ...n, [t.id]: { ...n[t.id], reason: value } }))}>
                                                        {label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                    {error && <p className={styles.error} role='alert'>{error}</p>}
                    <button type='button' className={styles.primary} disabled={!allAnswered || saving} onClick={confirmAll}>
                        {saving ? 'Salvando...' : 'Confirmar'}
                    </button>
                </div>
            )}
        </Modal>
    )
}
