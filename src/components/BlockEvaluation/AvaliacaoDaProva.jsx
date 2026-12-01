import { useEffect, useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { api } from '../../services/api'
import { labelOf, RACE_STROKES } from '../../utils/athlete'
import { goalHundredths } from '../../utils/race'
import { formatSwimTime } from '../../utils/format'
import styles from './blockevaluation.module.css'

export const AVALIACAO_DA_PROVA_SALVA = 'newave:avaliacao-da-prova'

// Avaliação pós-competição (DEC-C111): uma por prova e estilo, respostas por toque, o tempo (se
// faltar) e uma observação opcional. Mostra as pendentes; `onDone` quando não sobra nenhuma.
export const AvaliacaoDaProva = ({ onDone }) => {
    const [pendentes, setPendentes] = useState(null)
    const [erro, setErro] = useState('')
    const [aviso, setAviso] = useState('')

    const load = () => api('/race-evaluations')
        .then(({ avaliacoes }) => {
            const faltam = avaliacoes.filter((a) => a.status === 'pendente')
            setPendentes(faltam)
            if (faltam.length === 0) onDone?.()
        })
        .catch((err) => setErro(err.message))

    useEffect(() => {
        load()
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    if (erro) return <p className={styles.erro} role='alert'>{erro}</p>
    if (!pendentes) return <p>Carregando…</p>
    if (pendentes.length === 0) return <>{aviso && <p className={styles.dica}>{aviso}</p>}<p>Tudo avaliado. Obrigado!</p></>
    return (
        <div className={styles.form}>
            <p className={styles.dica}>Leva uns 2 minutos e ajuda a montar a próxima preparação. Cada prova tem a sua avaliação.</p>
            {aviso && <p className={styles.dica}>{aviso}</p>}
            <FormDaProva key={pendentes[0].id} avaliacao={pendentes[0]} onSaved={(msg) => {
                setAviso(msg ?? '')
                window.dispatchEvent(new Event(AVALIACAO_DA_PROVA_SALVA))
                load()
            }} />
            {pendentes.length > 1 && <p className={styles.dica}>Depois desta, faltam {pendentes.length - 1}.</p>}
        </div>
    )
}

const FormDaProva = ({ avaliacao, onSaved }) => {
    const [respostas, setRespostas] = useState({})
    const [min, setMin] = useState('')
    const [seg, setSeg] = useState('')
    const [observacao, setObservacao] = useState('')
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)

    const [naoNadei, setNaoNadei] = useState(false)
    const enviar = async (corpo) => {
        setSalvando(true)
        setErro('')
        try {
            const r = await api(`/race-evaluations/${avaliacao.id}`, { method: 'POST', body: corpo })
            onSaved(r.mensagem ?? r.comparacao?.mensagem ?? '')
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    const salvar = () => {
        if (avaliacao.perguntas.some((p) => !respostas[p.id])) return setErro('Responda todas as perguntas.')
        const resultado = avaliacao.resultado ?? goalHundredths({ goalMin: min, goalSec: seg })
        if (!resultado) return setErro('Informe o seu tempo na prova (minutos e segundos).')
        enviar({ respostas, resultado, observacao })
    }

    const nome = `${avaliacao.distancia} m ${labelOf(RACE_STROKES, avaliacao.estilo).toLowerCase()}`
    return (
        <>
            <p className={styles.nome}>{avaliacao.competicao ? `${avaliacao.competicao} · ` : ''}{nome}</p>
            {avaliacao.resultado ? (
                <p>Seu tempo: {formatSwimTime(avaliacao.resultado)}</p>
            ) : (
                <div className={styles.tempo}>
                    <span className={styles.label}>Qual foi o seu tempo?</span>
                    <input className={styles.campo} inputMode='numeric' aria-label='Minutos' placeholder='min' value={min} onChange={(e) => setMin(e.target.value)} />
                    <span>:</span>
                    <input className={styles.campo} inputMode='decimal' aria-label='Segundos' placeholder='seg,cc' value={seg} onChange={(e) => setSeg(e.target.value)} />
                </div>
            )}
            {avaliacao.perguntas.map((p) => (
                <ChoiceGroup
                    key={p.id}
                    label={p.pergunta}
                    options={p.opcoes.map((o) => ({ value: o.valor, label: o.rotulo }))}
                    value={respostas[p.id] ?? null}
                    onChange={(v) => setRespostas((r) => ({ ...r, [p.id]: v }))}
                />
            ))}
            <label className={styles.label}>
                Quer contar mais alguma coisa? (opcional)
                <textarea className={styles.texto} rows={3} maxLength={1000} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
            </label>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar avaliação'}</button>
                <button type='button' className={styles.link} onClick={() => setNaoNadei(true)} disabled={salvando}>Não nadei esta prova</button>
            </div>
            {naoNadei && (
                <ChoiceGroup
                    label='Por que não nadou?'
                    options={[
                        { value: 'desistencia', label: 'Decidi não nadar' },
                        { value: 'externo', label: 'Problema externo (transporte, organização...)' },
                        { value: 'saude', label: 'Doença ou lesão' },
                    ]}
                    value={null}
                    onChange={(motivo) => enviar({ naoNadei: true, motivo })}
                />
            )}
        </>
    )
}
