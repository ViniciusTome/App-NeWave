import { useEffect, useState } from 'react'
import { api, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import { todayIso } from '../../utils/format'
import styles from '../SaudeDoAtleta/saude.module.css'

// Revisão da programação (DEC-C62, C67, C68, C75): o app mostra os motivos e os indicadores; o atleta
// aceita ou recusa. Depois de aceita, um resumo simples do que mudou, por quê e o efeito esperado.
export const RevisaoDaProgramacao = () => {
    const [revisao, setRevisao] = useState(null)
    const [enviando, setEnviando] = useState(false)
    const load = () => api(`/plan-review?today=${todayIso()}`).then((r) => setRevisao(r.revisao)).catch(() => setRevisao(null))
    useEffect(() => {
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])
    if (!revisao) return null
    const responder = async (aceitar) => {
        setEnviando(true)
        try {
            const r = await api(`/plan-review/${revisao.id}?today=${todayIso()}`, { method: 'POST', body: { aceitar } })
            if (r.status === 'aceita') {
                setRevisao({ ...revisao, status: 'aceita', resumo: r.resumo })
                notifyTrainingsChanged()
            } else setRevisao(null)
        } finally {
            setEnviando(false)
        }
    }
    if (revisao.status === 'aceita' && revisao.resumo) {
        return (
            <section className={styles.aviso} role='status'>
                <p className={styles.titulo}>Revisão feita</p>
                <p><strong>O que mudou:</strong> {revisao.resumo.oQueMudou}</p>
                <p><strong>Por quê:</strong> {revisao.resumo.porQue}.</p>
                <p><strong>Efeito esperado:</strong> {revisao.resumo.efeito}</p>
            </section>
        )
    }
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>Sugestão de revisão dos treinos</p>
            <p>{revisao.motivo}:</p>
            <ul className={styles.lista}>{revisao.indicadores.map((i) => <li key={i}>{i}</li>)}</ul>
            <p>A proposta é deixar os próximos treinos um passo mais leves, sem mudar a fase da sua preparação. A decisão é sua.</p>
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={() => responder(true)} disabled={enviando}>Aceitar a revisão</button>
                <button type='button' className={styles.secundario} onClick={() => responder(false)} disabled={enviando}>Manter como está</button>
            </div>
        </section>
    )
}
