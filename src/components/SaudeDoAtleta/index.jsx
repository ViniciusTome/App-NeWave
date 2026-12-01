import { useEffect, useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { Modal } from '../Modal'
import { api, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import { formatDate, todayIso } from '../../utils/format'
import styles from './saude.module.css'

// Saúde do atleta (DEC-C34, C64 a C66): relatar sintoma ou dor; o app adapta (leve) ou recomenda não
// treinar e procurar avaliação (importante), sem repetir o alerta; "Já estou bem" leva à volta gradual.
// O app nunca cancela nem recomenda desistir da prova: a decisão é do atleta.
export const SaudeDoAtleta = () => {
    const [dados, setDados] = useState(null)
    const [aberto, setAberto] = useState(false)
    const [enviando, setEnviando] = useState(false)

    const load = () => api(`/health?today=${todayIso()}`).then(setDados).catch(() => setDados(null))
    useEffect(() => {
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const acao = async (caminho) => {
        setEnviando(true)
        try {
            await api(`/health/${dados.estado.relato.id}/${caminho}?today=${todayIso()}`, { method: 'POST' })
            notifyTrainingsChanged()
            await load()
        } finally {
            setEnviando(false)
        }
    }

    if (!dados) return null
    const estado = dados.estado
    const relato = estado?.relato
    const botaoBem = (
        <button type='button' className={styles.botao} onClick={() => acao('resolve')} disabled={enviando}>Já estou bem</button>
    )

    return (
        <>
            {estado?.modo === 'pausa' && !relato.insistiu && (
                <section className={`${styles.aviso} ${styles.alerta}`} role='alert'>
                    <p className={styles.titulo}>Melhor não treinar agora</p>
                    <p>
                        Pelo que você contou ({relato.nome.toLowerCase()}{relato.local ? `, ${relato.local}` : ''}), treinar pode piorar o quadro ou
                        atrasar a recuperação. Pare e procure uma avaliação profissional (médico ou fisioterapeuta).
                    </p>
                    {relato.voltou && <p><strong>Os sintomas voltaram logo depois da melhora:</strong> não retome a carga de antes e procure avaliação.</p>}
                    {!relato.voltou && relato.recorrente && <p><strong>Isso já aconteceu antes:</strong> vale investigar com um profissional.</p>}
                    <p>Enquanto isso, os treinos ficam só leves (sem velocidade). A data da sua prova não muda: competir é decisão sua.</p>
                    <div className={styles.botoes}>
                        {botaoBem}
                        <button type='button' className={styles.secundario} onClick={() => acao('insist')} disabled={enviando}>Quero treinar mesmo assim</button>
                    </div>
                </section>
            )}
            {estado?.modo === 'pausa' && relato.insistiu && (
                <section className={styles.aviso} role='status'>
                    <p>Você escolheu treinar: os treinos ficam leves até você confirmar que está bem. Se piorar, pare.</p>
                    <div className={styles.botoes}>{botaoBem}</div>
                </section>
            )}
            {estado?.modo === 'leve' && (
                <section className={styles.aviso} role='status'>
                    <p>{relato.nome}: os próximos {estado.restantes} {estado.restantes === 1 ? 'treino está' : 'treinos estão'} um pouco mais leves. Se piorar (febre, dor forte), pare e conte aqui.</p>
                    {relato.recorrente && <p>Isso já aconteceu antes: se continuar, procure uma avaliação.</p>}
                    <div className={styles.botoes}>{botaoBem}</div>
                </section>
            )}
            {estado?.modo === 'avisoPertoDaProva' && (
                <section className={styles.aviso} role='status'>
                    <p>{relato.nome}, perto da prova: o treino segue normal. Se aparecer febre, dor forte ou outro sinal de alerta, pare e procure avaliação.</p>
                    <div className={styles.botoes}>{botaoBem}</div>
                </section>
            )}
            {estado?.modo === 'volta' && (
                <section className={styles.aviso} role='status'>
                    <p>Volta gradual: os próximos {estado.restantes} {estado.restantes === 1 ? 'treino está' : 'treinos estão'} um pouco mais leves. Se os sintomas voltarem, pare e conte aqui.</p>
                </section>
            )}
            <button type='button' className={styles.link} onClick={() => setAberto(true)}>Não está bem? Conte aqui (sintoma ou dor)</button>
            <Modal open={aberto} onClose={() => setAberto(false)} title='Como você está?'>
                {aberto && <Relato dados={dados} onDone={async () => {
                    setAberto(false)
                    notifyTrainingsChanged()
                    await load()
                }} />}
            </Modal>
        </>
    )
}

const Relato = ({ dados, onDone }) => {
    const [tipo, setTipo] = useState(null)
    const [local, setLocal] = useState('')
    const [observacao, setObservacao] = useState('')
    const [erro, setErro] = useState('')
    const [enviando, setEnviando] = useState(false)

    const enviar = async () => {
        if (!tipo) return setErro('Escolha o que você está sentindo.')
        setEnviando(true)
        setErro('')
        try {
            await api(`/health?today=${todayIso()}`, { method: 'POST', body: { tipo, local, observacao } })
            onDone()
        } catch (err) {
            setErro(err.message)
        } finally {
            setEnviando(false)
        }
    }

    const anteriores = dados.historico.slice(0, 5)
    return (
        <div className={styles.form}>
            <ChoiceGroup label='O que você está sentindo?' options={dados.tipos.map((t) => ({ value: t.valor, label: t.nome }))} value={tipo} onChange={setTipo} />
            <label className={styles.label}>
                Onde? (opcional, ex.: ombro direito)
                <input className={styles.campo} maxLength={80} value={local} onChange={(e) => setLocal(e.target.value)} />
            </label>
            <label className={styles.label}>
                Quer contar mais? (opcional)
                <textarea className={styles.campo} rows={3} maxLength={1000} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </label>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            <button type='button' className={styles.botao} onClick={enviar} disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</button>
            {anteriores.length > 0 && (
                <div>
                    <p className={styles.label}>Relatos anteriores</p>
                    <ul className={styles.lista}>
                        {anteriores.map((r) => (
                            <li key={r.id}>{formatDate(r.data)} · {r.nome}{r.local ? ` (${r.local})` : ''}{r.resolvido ? ` · melhorou em ${formatDate(r.resolvido)}` : ' · em aberto'}</li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    )
}
