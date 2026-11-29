import { useState } from 'react'
import { api } from '../../services/api'
import { todayIso } from '../../utils/format'
import styles from './wizard.module.css'

// PAR-Q padrão (as 7 perguntas de sim/não), só para quem vai competir (DEC-L37 item 4)
const PERGUNTAS = [
    'Algum médico já disse que você tem algum problema de coração e que só deveria fazer atividade física com supervisão de profissionais de saúde?',
    'Você sente dor no peito quando faz atividade física?',
    'No último mês, você sentiu dor no peito quando fez atividade física?',
    'Você perde o equilíbrio por causa de tontura ou já perdeu a consciência?',
    'Você tem algum problema nos ossos ou nas articulações que poderia piorar com a atividade física?',
    'Você toma algum remédio para pressão arterial ou para o coração?',
    'Você sabe de alguma outra razão pela qual não deveria fazer atividade física?',
]

// `onDone(dados do atleta)` depois de responder (e, com algum "sim", de ler a recomendação)
export const ParQForm = ({ onDone, onBack }) => {
    const [respostas, setRespostas] = useState(PERGUNTAS.map(() => null))
    const [salvando, setSalvando] = useState(false)
    const [erro, setErro] = useState('')
    const [resultado, setResultado] = useState(null)

    const enviar = async () => {
        if (respostas.some((r) => r === null)) return setErro('Responda todas as perguntas.')
        setSalvando(true)
        setErro('')
        try {
            const dados = await api(`/athlete-profile/parq?today=${todayIso()}`, { method: 'POST', body: { respostas } })
            if (dados.parq?.sim) setResultado(dados)
            else onDone(dados)
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    // Algum "sim": recomenda o médico e segue
    if (resultado) {
        return (
            <div>
                <p className={styles.question}>Procure um médico antes de treinar forte</p>
                <p className={styles.hint}>
                    Você respondeu "sim" a pelo menos uma pergunta. Recomendamos uma avaliação médica antes de começar
                    os treinos para competição. Os treinos começam mais leves no que for preciso.
                </p>
                <div className={styles.actions}>
                    <button type='button' className={styles.primary} onClick={() => onDone(resultado)}>Entendi, continuar</button>
                </div>
            </div>
        )
    }

    return (
        <div>
            <p className={styles.stepLabel}>Questionário de prontidão (PAR-Q)</p>
            <p className={styles.hint}>
                Antes de treinar para competição, responda estas perguntas. Ele vale por 1 ano.
                <strong> Suas respostas não ficam guardadas:</strong> o app guarda só se houve algum "sim" e a data,
                para lembrar você de responder de novo (e de fazer a avaliação médica) daqui a 1 ano.
            </p>
            <ol className={styles.parq}>
                {PERGUNTAS.map((p, i) => (
                    <li key={i}>
                        <span>{p}</span>
                        <div className={styles.parqRespostas} role='group' aria-label={`Pergunta ${i + 1}`}>
                            {[[false, 'Não'], [true, 'Sim']].map(([valor, texto]) => (
                                <button key={texto} type='button' aria-pressed={respostas[i] === valor}
                                    onClick={() => setRespostas((r) => r.map((x, j) => (j === i ? valor : x)))}>
                                    {texto}
                                </button>
                            ))}
                        </div>
                    </li>
                ))}
            </ol>
            {erro && <p className={styles.error} role='alert'>{erro}</p>}
            <div className={styles.actions}>
                <button type='button' className={styles.secondary} onClick={onBack}>Voltar</button>
                <button type='button' className={styles.primary} onClick={enviar} disabled={salvando}>
                    {salvando ? 'Salvando...' : 'Continuar'}
                </button>
            </div>
        </div>
    )
}
