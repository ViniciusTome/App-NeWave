import { useEffect, useState } from 'react'
import { api, notifyTrainingsChanged, TRAININGS_CHANGED } from '../../services/api'
import { todayIso } from '../../utils/format'
import { ABRIR_GERAR_TREINOS } from '../TrainingButton'
import { AvaliacaoDoBloco } from '../BlockEvaluation'
import { AvaliacaoDaProva } from '../BlockEvaluation/AvaliacaoDaProva'
import { Modal } from '../Modal'
import styles from './provapassou.module.css'

// Depois da prova alvo (DEC-L18 item 2): a semana de recuperação e a Acumulação já estão montadas;
// o aviso pergunta se vem uma nova competição ou se ele treina sem prova (leva ao "Gerar treinos").
// Condicionamento (DEC-L18 item 3): o bloco de 8 semanas acabou e nada novo vem até ele confirmar.
export const ProvaPassou = () => {
    const [prova, setProva] = useState(null)
    const [descanso, setDescanso] = useState(null)
    const [blocoConcluido, setBlocoConcluido] = useState(false)
    const [resumo, setResumo] = useState(null)
    const [aquecimento, setAquecimento] = useState(null)
    const [provasParaAvaliar, setProvasParaAvaliar] = useState(0)
    const [avaliandoProva, setAvaliandoProva] = useState(false)

    useEffect(() => {
        const load = () => api(`/preparations/current?today=${todayIso()}`)
            .then(({ preparation, resumoDoBloco, aquecimentoDaProva }) => {
                setResumo(resumoDoBloco ?? null)
                setAquecimento(aquecimentoDaProva ?? null)
                if (preparation?.status === 'encerrada' && preparation.goal === 'competir') {
                    api('/race-evaluations').then(({ avaliacoes }) => setProvasParaAvaliar(avaliacoes.filter((a) => a.status === 'pendente').length)).catch(() => {})
                }
                setProva(preparation?.status === 'encerrada' && preparation.goal === 'competir' ? preparation.competition : null)
                setDescanso(preparation?.descansoPosProva ?? null)
                setBlocoConcluido(Boolean(preparation?.blocoConcluido))
            })
            .catch(() => setProva(null))
        load()
        window.addEventListener(TRAININGS_CHANGED, load)
        return () => window.removeEventListener(TRAININGS_CHANGED, load)
    }, [])

    const abrir = () => window.dispatchEvent(new Event(ABRIR_GERAR_TREINOS))
    // Semana de recuperação depois da prova (DEC-C77): treinos leves ou descanso completo
    const escolherDescanso = async (valor) => {
        try {
            await api(`/preparations/current/pos-prova?today=${todayIso()}`, { method: 'POST', body: { descanso: valor } })
            setDescanso(valor)
            notifyTrainingsChanged()
        } catch {
            // (fica como estava)
        }
    }
    const fecharResumo = () => {
        api(`/block-reviews/${resumo.id}/seen`, { method: 'POST' }).catch(() => {})
        setResumo(null)
    }
    return (
        <>
            {aquecimento && <AquecimentoDaProva aquecimento={aquecimento} />}
            {resumo && <ResumoDoBloco resumo={resumo} onFechar={fecharResumo} />}
            {aviso()}
        </>
    )

    function aviso() {
    if (blocoConcluido) {
        return (
            <section className={styles.aviso} role='status'>
                <p className={styles.titulo}>Periodização concluída!</p>
                <p>Você terminou o bloco de 8 semanas. Gere o próximo bloco para continuar treinando.</p>
                <button type='button' className={styles.botao} onClick={abrir}>Gerar o próximo bloco</button>
            </section>
        )
    }
    if (!prova) return null
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>A prova {prova.name ? `"${prova.name}"` : 'alvo'} passou. Parabéns!</p>
            <p>
                Agora vem uma semana de recuperação e, depois, treinos de base (Acumulação). Qual é o próximo passo:
                uma nova competição ou treinar sem prova?
            </p>
            <p>
                Na semana de recuperação, o recomendado são treinos leves (ajudam o corpo a se recuperar). Se preferir,
                pode descansar por completo: você não perde nível por isso.
            </p>
            <div className={styles.botoes}>
                <button type='button' className={descanso === true ? styles.botaoSecundario : styles.botao} onClick={() => escolherDescanso(false)}>
                    {descanso === false || descanso === null ? '✓ ' : ''}Treinos leves
                </button>
                <button type='button' className={descanso === true ? styles.botao : styles.botaoSecundario} onClick={() => escolherDescanso(true)}>
                    {descanso === true ? '✓ ' : ''}Descanso completo
                </button>
            </div>
            <div className={styles.botoes}>
                {provasParaAvaliar > 0 && (
                    <button type='button' className={styles.botao} onClick={() => setAvaliandoProva(true)}>Avaliar a prova</button>
                )}
                <button type='button' className={provasParaAvaliar > 0 ? styles.botaoSecundario : styles.botao} onClick={abrir}>
                    Escolher o próximo objetivo
                </button>
            </div>
            <Modal open={avaliandoProva} onClose={() => setAvaliandoProva(false)} title='Como foi a prova?'>
                {avaliandoProva && <AvaliacaoDaProva onDone={() => setProvasParaAvaliar(0)} />}
            </Modal>
        </section>
    )
    }
}

const SITUACOES = {
    evoluiu: { titulo: 'Você evoluiu neste bloco!', proximo: 'O próximo bloco começa um pouco mais forte (+10% na série principal).' },
    manteve: { titulo: 'Bloco concluído: você manteve o desempenho.', proximo: 'O próximo bloco continua com a mesma carga.' },
    semDados: { titulo: 'Bloco concluído.', proximo: 'Ainda faltam notas dos treinos para avaliar a evolução: a carga continua a mesma. Dê a nota ao concluir cada treino.' },
    sobrecarga: { titulo: 'Bloco concluído: o corpo pediu descanso.', proximo: 'O próximo bloco começa um pouco mais leve (−10% na série principal).' },
    investigar: { titulo: 'Bloco concluído: foi pesado demais.', proximo: 'Antes de mexer na carga, vale entender a causa (sono, rotina, recuperação): veja a sugestão de revisão.' },
}
const MOTIVOS = {
    'notas acima do esperado': 'as notas ficaram acima do esperado',
    'muitos treinos pesados': 'muitos treinos foram pesados',
    'poucos treinos feitos': 'poucos treinos foram feitos',
}
const data = (iso) => iso.split('-').reverse().slice(0, 2).join('/')

// Resumo do bloco (DEC-L18 item 6): o que o app viu no bloco que terminou e o que muda no próximo
const ResumoDoBloco = ({ resumo, onFechar }) => {
    const [avaliando, setAvaliando] = useState(false)
    const s = (resumo.situacao === 'sobrecarga' && resumo.ajuste === 0 ? SITUACOES.investigar : SITUACOES[resumo.situacao]) ?? SITUACOES.manteve
    const ind = resumo.indicadores ?? {}
    const linhas = [
        ind.marcados ? `${ind.feitos} de ${ind.marcados} treinos feitos` : null,
        ind.mediaDasNotas !== null && ind.mediaDasNotas !== undefined ? `nota média ${String(ind.mediaDasNotas).replace('.', ',')}` : null,
        ind.melhoraDoRitmo ? `ritmo ${ind.melhoraDoRitmo > 0 ? `${String(ind.melhoraDoRitmo).replace('.', ',')}% mais rápido` : `${String(-ind.melhoraDoRitmo).replace('.', ',')}% mais lento`}` : null,
        ...(ind.testes ?? []).map((t) => `teste de ${t.distancia} m ${t.estilo}: ${t.melhora > 0 ? `${String(t.melhora).replace('.', ',')}% mais rápido` : t.melhora < 0 ? `${String(-t.melhora).replace('.', ',')}% mais lento` : 'igual'}`),
    ].filter(Boolean)
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>Resumo do bloco ({data(resumo.inicio)} a {data(resumo.fim)})</p>
            <p><strong>{s.titulo}</strong></p>
            {linhas.length > 0 && <p>{linhas.join(' · ')}.</p>}
            {resumo.motivos?.length > 0 && <p>Por quê: {resumo.motivos.map((m) => MOTIVOS[m] ?? m).join('; ')}.</p>}
            <p>{s.proximo}</p>
            <div className={styles.botoes}>
                <button type='button' className={styles.botao} onClick={onFechar}>Entendi</button>
                <button type='button' className={styles.botaoSecundario} onClick={() => setAvaliando(true)}>Avaliar o bloco (opcional)</button>
            </div>
            <AvaliacaoDoBloco reviewId={resumo.id} open={avaliando} onClose={() => setAvaliando(false)} />
        </section>
    )
}

// Dia da prova chegando (DEC-C30, C31): o aquecimento da prova, gerado pelo app (no dia não há treino)
const AquecimentoDaProva = ({ aquecimento }) => {
    const hoje = aquecimento.data === todayIso()
    return (
        <section className={styles.aviso} role='status'>
            <p className={styles.titulo}>{hoje ? 'Hoje é dia de prova! Boa prova!' : `Prova em ${data(aquecimento.data)}`}</p>
            <p><strong>Aquecimento da prova · {aquecimento.prova}</strong></p>
            <ol className={styles.passos}>
                {aquecimento.passos.map((p) => <li key={p}>{p}</li>)}
            </ol>
            <p>{aquecimento.observacao}</p>
            {aquecimento.entreProvas && <p>{aquecimento.entreProvas}</p>}
        </section>
    )
}
