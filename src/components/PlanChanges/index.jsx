import { useEffect, useState } from 'react'
import { api, ATHLETE_CHANGED, TRAININGS_CHANGED } from '../../services/api'
import { formatDate, formatShortDate, todayIso } from '../../utils/format'
import { FASES, formatMeters } from '../../utils/periodization'
import styles from './planchanges.module.css'

const nomeDaFase = (id) => FASES.find((f) => f.id === id)?.nome ?? 'Outros'

// "O que mudou no seu planejamento" (DEC-L42): o original da preparação atual × o atual
// (treinos e metros, no total e por fase) e a lista de alterações, da mais nova
export const PlanChanges = () => {
    const [dados, setDados] = useState(null)
    const [erro, setErro] = useState('')

    useEffect(() => {
        const load = () => api(`/plan-changes?today=${todayIso()}`).then(setDados).catch((err) => setErro(err.message))
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        window.addEventListener(ATHLETE_CHANGED, load)
        return () => {
            window.removeEventListener(TRAININGS_CHANGED, load)
            window.removeEventListener(ATHLETE_CHANGED, load)
        }
    }, [])

    if (erro) return <p className={styles.message} role='alert'>{erro}</p>
    if (!dados) return <p className={styles.message}>Carregando...</p>
    if (!dados.original) return <p className={styles.message}>Gere seus treinos para acompanhar aqui o que muda no seu planejamento.</p>

    const { original, atual, alteracoes } = dados
    const fases = [...new Set([...Object.keys(original.porFase), ...Object.keys(atual.porFase)])]
        .sort((a, b) => FASES.findIndex((f) => f.id === a) - FASES.findIndex((f) => f.id === b))
    const linha = (rotulo, o, a) => (
        <tr key={rotulo}>
            <th scope='row'>{rotulo}</th>
            <td>{o}</td>
            <td className={o !== a ? styles.mudou : undefined}>{a}</td>
        </tr>
    )

    return (
        <div className={styles.container}>
            <table className={styles.tabela}>
                <caption>Planejamento original ({formatDate(dados.desde)}) × atual</caption>
                <thead>
                    <tr><th scope='col' /><th scope='col'>Original</th><th scope='col'>Atual</th></tr>
                </thead>
                <tbody>
                    {linha('Treinos', original.treinos, atual.treinos)}
                    {linha('Metros', formatMeters(original.metros), formatMeters(atual.metros))}
                    {fases.map((f) => linha(nomeDaFase(f),
                        `${original.porFase[f]?.treinos ?? 0} · ${formatMeters(original.porFase[f]?.metros ?? 0)}`,
                        `${atual.porFase[f]?.treinos ?? 0} · ${formatMeters(atual.porFase[f]?.metros ?? 0)}`))}
                </tbody>
            </table>
            <p className={styles.feitos}>{atual.feitos} {atual.feitos === 1 ? 'treino feito' : 'treinos feitos'} nesta preparação.</p>

            <h3 className={styles.subtitulo}>Alterações</h3>
            {alteracoes.length === 0
                ? <p className={styles.message}>Nenhuma alteração até agora: seus treinos estão como foram montados.</p>
                : (
                    <ul className={styles.lista}>
                        {alteracoes.map((a, i) => (
                            <li key={i}>
                                <span className={styles.data}>{formatShortDate(a.date)}</span>
                                <span><strong>{a.motivo}</strong> · {a.mudanca}</span>
                            </li>
                        ))}
                    </ul>
                )}
        </div>
    )
}
