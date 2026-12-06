import { useEffect, useState } from 'react'
import { api, notifyAthleteChanged, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import { formatDate, todayIso } from '../../utils/format'
import styles from '../SaudeDoAtleta/saude.module.css'

// Reclassificação de nível (DEC-C42 a C45, C56, C57; descer pelo feedback, pendência 17): o app sugere, explica e o atleta decide
export const NivelSugerido = () => {
    const [sugestao, setSugestao] = useState(null)
    const [enviando, setEnviando] = useState(false)
    const [erro, setErro] = useState('')
    // (descer de nível pede confirmação: evita o toque sem querer)
    const [confirmando, setConfirmando] = useState(false)

    const load = () => api(`/level-suggestion?today=${todayIso()}`).then(({ sugestao: s }) => setSugestao(s)).catch(() => setSugestao(null))
    useEffect(() => {
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const responder = async (acao) => {
        setEnviando(true)
        setErro('')
        try {
            const r = await api(`/level-suggestion?today=${todayIso()}`, { method: 'POST', body: { acao } })
            setSugestao(r.sugestao)
            setConfirmando(false)
            notifyAthleteChanged()
            if (acao === 'aceitar') notifyTrainingsChanged()
        } catch (err) {
            setErro(err.message)
        } finally {
            setEnviando(false)
        }
    }

    if (!sugestao) return null
    const Confirmacao = () => (
        <>
            <p className={styles.titulo}>Tem certeza?</p>
            <p>Você passa para <strong>{sugestao.para.nome}</strong> e os próximos treinos são refeitos mais leves.</p>
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={() => responder('aceitar')} disabled={enviando}>Sim, descer para {sugestao.para.nome}</button>
                <button type='button' className={styles.secundario} onClick={() => setConfirmando(false)} disabled={enviando}>Cancelar</button>
            </div>
        </>
    )
    if (sugestao.modo === 'estabilizando') {
        return (
            <section className={styles.aviso} role='status'>
                <p>Nível novo: {sugestao.atual.nome}. Até {formatDate(sugestao.ate)} o app acompanha como você se adapta; se os treinos ficarem pesados demais, ele volta ao nível anterior.</p>
            </section>
        )
    }
    if (sugestao.modo === 'revertido') {
        return (
            <section className={styles.aviso} role='status'>
                <p>Os treinos do nível novo ficaram pesados demais: voltamos para {sugestao.atual.nome}. Sem problema, a evolução continua e o app sugere de novo mais para frente.</p>
            </section>
        )
    }
    if (sugestao.modo === 'pedirDescer') {
        return (
            <section className={styles.aviso} role='status'>
                <p>Os treinos ainda estão pesados? Se mudar de ideia, você pode passar para <strong>{sugestao.para.nome}</strong> agora e subir de novo mais para frente.</p>
                {erro && <p role='alert'>{erro}</p>}
                {confirmando ? <Confirmacao /> : (
                    <div className={styles.botoes}>
                        <button type='button' className={styles.secundario} onClick={() => setConfirmando(true)} disabled={enviando}>Quero descer para {sugestao.para.nome}</button>
                    </div>
                )}
            </section>
        )
    }
    if (sugestao.modo === 'descer') {
        return (
            <section className={styles.aviso} role='status'>
                <p className={styles.titulo}>Treinos pesados demais?</p>
                <p>Os últimos treinos continuaram pesados para você. Você pode passar de <strong>{sugestao.de.nome}</strong> para <strong>{sugestao.para.nome}</strong> por um tempo: os treinos ficam mais leves e o app sugere subir de novo quando você estiver bem. A decisão é sua.</p>
                <ul className={styles.lista}>
                    {sugestao.motivos.map((m) => <li key={m}>{m}</li>)}
                </ul>
                {erro && <p role='alert'>{erro}</p>}
                {confirmando ? <Confirmacao /> : (
                    <div className={styles.botoes}>
                        <button type='button' className={styles.botao} onClick={() => setConfirmando(true)} disabled={enviando}>Deixar mais leve</button>
                        <button type='button' className={styles.secundario} onClick={() => responder('recusar')} disabled={enviando}>Manter meu nível</button>
                    </div>
                )}
            </section>
        )
    }
    if (sugestao.modo === 'perguntar') {
        return (
            <section className={styles.aviso} role='status'>
                <p className={styles.titulo}>Evoluir ou manter?</p>
                <p>Você já recusou algumas vezes subir para {sugestao.para.nome}. Você prefere evoluir de nível ou manter o atual? As duas escolhas estão certas: o app respeita a sua.</p>
                {erro && <p role='alert'>{erro}</p>}
                <div className={styles.botoes}>
                    <button type='button' className={styles.botao} onClick={() => responder('evoluir')} disabled={enviando}>Quero evoluir</button>
                    <button type='button' className={styles.secundario} onClick={() => responder('manter')} disabled={enviando}>Prefiro manter</button>
                </div>
            </section>
        )
    }
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>Você evoluiu!</p>
            <p>Pelo que o app acompanhou, você pode subir de <strong>{sugestao.de.nome}</strong> para <strong>{sugestao.para.nome}</strong>. Os treinos ficam um pouco mais exigentes. A decisão é sua.</p>
            <ul className={styles.lista}>
                {sugestao.motivos.map((m) => <li key={m}>{m}</li>)}
            </ul>
            {erro && <p role='alert'>{erro}</p>}
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={() => responder('aceitar')} disabled={enviando}>Subir de nível</button>
                <button type='button' className={styles.secundario} onClick={() => responder('recusar')} disabled={enviando}>Agora não</button>
            </div>
        </section>
    )
}
