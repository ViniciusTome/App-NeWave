import { useEffect, useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { api, notifyTrainingsChanged } from '../../services/api'
import { labelOf, RACE_STROKES } from '../../utils/athlete'
import { todayIso } from '../../utils/format'
import styles from './athletesummary.module.css'

const NOMES = { folego: 'Fôlego (nadar mais tempo)', velocidade: 'Velocidade', tecnica: 'Técnica', forca: 'Força' }

// Prioridades do atleta (DEC-C58, C72): o que ele quer priorizar, separado da dificuldade; o app diz se
// é compatível com o nível (e por quê). Muda a qualquer momento; só os treinos futuros mudam.
export const Prioridades = () => {
    const [dados, setDados] = useState(null)
    const [msg, setMsg] = useState('')
    useEffect(() => {
        api('/athlete-profile/priorities').then(setDados).catch(() => setDados(null))
    }, [])
    if (!dados) return null
    const salvar = async (prioridades) => {
        setMsg('')
        try {
            const r = await api(`/athlete-profile/priorities?today=${todayIso()}`, { method: 'PUT', body: { prioridades } })
            setDados((d) => ({ ...d, ...r }))
            setMsg('Prioridades salvas: os próximos treinos já consideram.')
            notifyTrainingsChanged()
        } catch (err) {
            setMsg(err.message)
        }
    }
    const avisos = dados.opcoes.filter((o) => dados.prioridades.includes(o.valor) && o.texto)
    return (
        <div className={`${styles.modelHint} ${styles.prioridades}`}>
            <ChoiceGroup
                multiple
                label='O que você quer priorizar?'
                hint='O app usa isso onde houver margem, sem tirar o que é importante para a sua fase.'
                options={dados.opcoes.map((o) => ({ value: o.valor, label: NOMES[o.valor] }))}
                value={dados.prioridades}
                onChange={salvar}
            />
            {avisos.map((o) => <p key={o.valor}>{NOMES[o.valor]}: {o.texto}</p>)}
            {msg && <p role='status'>{msg}</p>}
        </div>
    )
}

// Estilos desta preparação (DEC-C95): o app avisa quando um estilo contribui pouco para a prova
// (Transição e Realização) e o atleta escolhe Manter ou Retirar. O crawl fica sempre.
export const EstilosDaPreparacao = ({ preparation, onSaved }) => {
    const [msg, setMsg] = useState('')
    const estilos = (preparation.estilos ?? []).filter((e) => e.estilo !== 'crawl')
    if (estilos.length === 0) return null
    const trocar = async (estilo, manter) => {
        setMsg('')
        const atuais = (preparation.estilos ?? []).filter((e) => e.treina).map((e) => e.estilo)
        const novos = manter ? [...atuais, estilo] : atuais.filter((e) => e !== estilo)
        try {
            await api(`/preparations/current/styles?today=${todayIso()}`, { method: 'PATCH', body: { estilos: novos } })
            notifyTrainingsChanged()
            onSaved?.()
        } catch (err) {
            setMsg(err.message)
        }
    }
    return (
        <div className={`${styles.modelHint} ${styles.blocoDeEstilos}`}>
            <p><strong>Estilos desta preparação</strong> (além do crawl)</p>
            <ul className={styles.estilos}>
                {estilos.map((e) => (
                    <li key={e.estilo}>
                        <span>{labelOf(RACE_STROKES, e.estilo)}{e.contribui === 'pouco' ? ' · contribui pouco para a sua prova na Transição e na Realização' : e.contribui === 'prova' ? ' · é da sua prova' : ''}</span>
                        <button type='button' className={styles.simular} onClick={() => trocar(e.estilo, !e.treina)}>
                            {e.treina ? 'Retirar' : 'Manter'}
                        </button>
                    </li>
                ))}
            </ul>
            {msg && <p role='alert'>{msg}</p>}
        </div>
    )
}
