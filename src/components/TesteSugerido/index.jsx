import { useEffect, useState } from 'react'
import { api, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import { formatDate, todayIso } from '../../utils/format'
import styles from '../SaudeDoAtleta/saude.module.css'

// Sugestão do teste de 400 m pelo nado contínuo (pendência 8): nadou 400 m fácil ou 450 m ou mais no
// mediano, na Acumulação ou no começo da Transição. O atleta decide; o sim troca o próximo treino pelo teste.
export const TesteSugerido = () => {
    const [sugestao, setSugestao] = useState(null)
    const [feito, setFeito] = useState(null)
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState('')

    const load = () => api(`/test-400-suggestion?today=${todayIso()}`).then(({ sugestao: s }) => setSugestao(s)).catch(() => setSugestao(null))
    useEffect(() => {
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const responder = async (fazer) => {
        setEnviando(true)
        setErro('')
        try {
            const r = await api(`/test-400-suggestion?today=${todayIso()}`, { method: 'POST', body: { fazer } })
            setSugestao(null)
            if (r.teste) {
                setFeito(r.teste)
                notifyTrainingsChanged()
            }
        } catch (err) {
            setErro(err.message)
        } finally {
            setEnviando(false)
        }
    }

    if (feito) {
        return (
            <section className={styles.aviso} role='status'>
                <p>Combinado: o treino de {formatDate(feito.date)} é o teste de 400 m.</p>
            </section>
        )
    }
    if (!sugestao) return null
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>Que tal o teste de 400 m?</p>
            <p>Você nadou {sugestao.metros} m sem parar e {sugestao.facilidade === 'facil' ? 'achou fácil' : 'achou mediano'}. Já dá para pegar o seu tempo dos 400 m: com ele, os tempos dos treinos ficam do seu jeito. A decisão é sua.</p>
            {erro && <p role='alert'>{erro}</p>}
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={() => responder(true)} disabled={enviando}>Fazer no próximo treino</button>
                <button type='button' className={styles.secundario} onClick={() => responder(false)} disabled={enviando}>Agora não</button>
            </div>
        </section>
    )
}
