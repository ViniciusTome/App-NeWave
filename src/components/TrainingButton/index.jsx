import { useEffect, useState } from 'react'
import { GenerateTrainings } from '../GenerateTrainings'
import { Modal } from '../Modal'
import { api, TRAININGS_CHANGED } from '../../services/api'
import { todayIso } from '../../utils/format'
import styles from './trainingbutton.module.css'

// "Não avisar novamente" (aviso de que os treinos agendados serão trocados): guardado neste aparelho
const SKIP_WARNING = 'newave:nao-avisar-gerar'
const skipWarning = () => {
    try {
        return localStorage.getItem(SKIP_WARNING) === '1'
    } catch {
        return false
    }
}
const rememberSkipWarning = () => {
    try {
        localStorage.setItem(SKIP_WARNING, '1')
    } catch {
        // sem armazenamento: avisa de novo da próxima vez
    }
}

// Botão "Gerar treinos". Se o atleta ainda tem treinos agendados para fazer, avisa antes
// que eles serão trocados por novos (a não ser que ele tenha marcado "Não avisar novamente").
export const ABRIR_GERAR_TREINOS = 'newave:abrir-gerar-treinos'

export const TrainingButton = () => {
    const [open, setOpen] = useState(false)
    const [pending, setPending] = useState(null) // treinos por fazer (abre o aviso)
    const [dontWarn, setDontWarn] = useState(false)
    const [checking, setChecking] = useState(false)

    // Sem nenhum treino por fazer: o botão em destaque (amarelo, com o +); com treinos, discreto como antes — usuário,
    // 2026-12-06 (enquanto confere, fica discreto)
    const [semTreinos, setSemTreinos] = useState(false)
    useEffect(() => {
        let vivo = true
        const conferir = () => api(`/trainings/upcoming?today=${todayIso()}`)
            .then(({ trainings }) => vivo && setSemTreinos(trainings.length === 0)).catch(() => {})
        conferir()
        window.addEventListener(TRAININGS_CHANGED, conferir)
        return () => {
            vivo = false
            window.removeEventListener(TRAININGS_CHANGED, conferir)
        }
    }, [open])

    // Outros lugares do app abrem o "Gerar treinos" (ex.: o aviso do Início depois da prova)
    useEffect(() => {
        const abrir = () => setOpen(true)
        window.addEventListener(ABRIR_GERAR_TREINOS, abrir)
        return () => window.removeEventListener(ABRIR_GERAR_TREINOS, abrir)
    }, [])

    const start = async () => {
        if (skipWarning()) return setOpen(true)
        setChecking(true)
        try {
            const { trainings } = await api(`/trainings/upcoming?today=${todayIso()}`)
            if (trainings.length > 0) {
                setDontWarn(false)
                setPending(trainings.length)
            } else setOpen(true)
        } catch {
            setOpen(true) // sem conseguir conferir: segue (o resumo também avisa)
        } finally {
            setChecking(false)
        }
    }

    const keepGoing = () => {
        if (dontWarn) rememberSkipWarning()
        setPending(null)
        setOpen(true)
    }

    return(
        <div className={styles.container}>
            <button type='button' className={`${styles.button}${semTreinos ? ` ${styles.destaque}` : ''}`} onClick={start} disabled={checking} data-tour='gerar'>
                {/* (sem treinos: o "+" e a cor cheia no celular — o botão parecia apagado; usuário, 2026-12-06) */}
                {semTreinos && (
                    <svg className={styles.icone} viewBox='0 0 24 24' width='16' height='16' aria-hidden='true'>
                        <path d='M12 5v14M5 12h14' stroke='currentColor' strokeWidth='3' strokeLinecap='round' fill='none' />
                    </svg>
                )}
                Gerar treinos
            </button>
            <Modal open={pending !== null} onClose={() => setPending(null)} title='Gerar novos treinos?'>
                <div className={styles.warning}>
                    <p>
                        Você ainda tem {pending === 1 ? '1 treino' : `${pending >= 50 ? 'mais de 50' : pending} treinos`} para fazer.
                        Se gerar novos treinos, <strong>vai perder {pending === 1 ? 'esse treino' : 'esses treinos'}</strong> e
                        serão gerados novos no lugar. Os treinos que você já concluiu continuam salvos.
                    </p>
                    <p>Tem certeza que deseja fazer isso?</p>
                    <label className={styles.checkbox}>
                        <input type='checkbox' checked={dontWarn} onChange={(e) => setDontWarn(e.target.checked)} />
                        Não avisar novamente
                    </label>
                    <div className={styles.actions}>
                        <button type='button' className={styles.secondary} onClick={() => setPending(null)}>Cancelar</button>
                        <button type='button' className={styles.primary} onClick={keepGoing}>Sim, gerar novos</button>
                    </div>
                </div>
            </Modal>
            <Modal open={open} onClose={() => setOpen(false)} title='Gerar treinos'>
                {/* A janela recomeça do início toda vez que abre */}
                <GenerateTrainings onClose={() => setOpen(false)} />
            </Modal>
        </div>
    )
}
