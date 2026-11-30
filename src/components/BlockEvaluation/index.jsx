import { useEffect, useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { Modal } from '../Modal'
import { api } from '../../services/api'
import { formatDate } from '../../utils/format'
import styles from './blockevaluation.module.css'

export const AVALIACAO_SALVA = 'newave:avaliacao-do-bloco'

const SITUACAO = { evoluiu: 'Evoluiu', manteve: 'Manteve', semDados: 'Sem dados suficientes', sobrecarga: 'Pesado (carga reduzida)' }

// Avaliação opcional do bloco (DEC-C71): só os estímulos que o bloco teve; nunca bloqueia nada
export const AvaliacaoDoBloco = ({ reviewId, open, onClose }) => {
    const [dados, setDados] = useState(null)
    const [respostas, setRespostas] = useState({})
    const [observacao, setObservacao] = useState('')
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)
    const [salvo, setSalvo] = useState(false)

    useEffect(() => {
        if (!open || !reviewId) return
        setSalvo(false)
        setErro('')
        api(`/block-reviews/${reviewId}/evaluation`)
            .then((d) => {
                setDados(d)
                setRespostas(d.respostas ?? {})
                setObservacao(d.observacao ?? '')
            })
            .catch((err) => setErro(err.message))
    }, [open, reviewId])

    const salvar = async () => {
        setSalvando(true)
        setErro('')
        try {
            await api(`/block-reviews/${reviewId}/evaluation`, { method: 'POST', body: { respostas, observacao } })
            setSalvo(true)
            window.dispatchEvent(new Event(AVALIACAO_SALVA))
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    return (
        <Modal open={open} onClose={onClose} title='Avaliar o bloco'>
            {salvo ? (
                <div className={styles.form}>
                    <p>Obrigado! A sua avaliação fica no histórico e ajuda a acompanhar a sua evolução.</p>
                    <button type='button' className={styles.botao} onClick={onClose}>Fechar</button>
                </div>
            ) : !dados ? (
                erro ? <p className={styles.erro} role='alert'>{erro}</p> : <p>Carregando…</p>
            ) : (
                <div className={styles.form}>
                    <p className={styles.dica}>Opcional. Responda só o que quiser: as respostas complementam as notas e os testes, não mudam o treino sozinhas.</p>
                    {dados.perguntas.map((p) => (
                        <ChoiceGroup
                            key={p.id}
                            label={p.pergunta}
                            options={dados.opcoes.map((o) => ({ value: o.valor, label: o.rotulo }))}
                            value={respostas[p.id] ?? null}
                            onChange={(v) => setRespostas((r) => ({ ...r, [p.id]: v }))}
                        />
                    ))}
                    <label className={styles.label}>
                        Quer contar mais alguma coisa? (opcional)
                        <textarea className={styles.texto} rows={3} maxLength={1000} value={observacao} onChange={(e) => setObservacao(e.target.value)} />
                    </label>
                    {erro && <p className={styles.erro} role='alert'>{erro}</p>}
                    <button type='button' className={styles.botao} onClick={salvar} disabled={salvando || Object.keys(respostas).length === 0}>
                        {salvando ? 'Salvando…' : 'Salvar avaliação'}
                    </button>
                </div>
            )}
        </Modal>
    )
}

// Desempenho: os blocos avaliados, com as respostas e os pontos de atenção (o mesmo estímulo
// "ficou difícil" em 2 blocos seguidos). O bloco todo só aparece quando já existe um.
export const AvaliacoesDosBlocos = ({ className, children }) => {
    const [dados, setDados] = useState(null)
    const [aberta, setAberta] = useState(null)

    useEffect(() => {
        const load = () => api('/block-reviews').then(setDados).catch(() => setDados(null))
        load()
        window.addEventListener(AVALIACAO_SALVA, load)
        return () => window.removeEventListener(AVALIACAO_SALVA, load)
    }, [])

    if (!dados || dados.blocos.length === 0) return null
    const rotulo = Object.fromEntries(dados.opcoes.map((o) => [o.valor, o.rotulo]))
    return (
        <div className={`${className ?? ''} ${styles.bloco}`}>
            {children}
            <div className={styles.container}>
                {dados.atencao.length > 0 && (
                    <p className={styles.atencao} role='status'>
                        Atenção: em 2 blocos seguidos você achou difícil {dados.atencao.map((id) => NOMES[id] ?? id).join(', ')}. Vale conversar com o seu treinador ou reavaliar.
                    </p>
                )}
                <ul className={styles.lista}>
                    {dados.blocos.map((b) => (
                        <li key={b.id} className={styles.item}>
                            <span className={styles.nome}>{formatDate(b.inicio)} a {formatDate(b.fim)} · {SITUACAO[b.situacao] ?? b.situacao}</span>
                            {b.respostas ? (
                                <span className={styles.respostas}>
                                    {Object.entries(b.respostas).map(([id, v]) => `${NOMES[id] ?? id}: ${rotulo[v] ?? v}`).join(' · ')}
                                </span>
                            ) : (
                                <span className={styles.respostas}>Sem avaliação</span>
                            )}
                            <button type='button' className={styles.link} onClick={() => setAberta(b.id)}>
                                {b.respostas ? 'Ver ou editar a avaliação' : 'Avaliar este bloco'}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            <AvaliacaoDoBloco reviewId={aberta} open={aberta !== null} onClose={() => setAberta(null)} />
        </div>
    )
}

const NOMES = { velocidade: 'velocidade', principal: 'série principal', pernada: 'pernada', aerobica: 'fôlego', forca: 'força' }
