import { useState } from 'react'
import { ChoiceGroup } from '../ChoiceGroup'
import { api, notifyAthleteChanged, notifyTrainingsChanged } from '../../services/api'
import {
    CONTINUOUS_DISTANCE, EQUIPMENT, POOL_LENGTH, RECENT_BREAK, SESSION_MINUTES,
    MEDLEY, STROKES, STROKES_WITH_MEDLEY, SWIMMING_SINCE, TEST_STROKES, WEEK_DAYS, labelOf, labelsOf,
} from '../../utils/athlete'
import { formatDate, formatSwimTime, todayIso } from '../../utils/format'
import styles from './wizard.module.css'

const YES_NO = [{ value: false, label: 'Não' }, { value: true, label: 'Sim' }]
// Outros tempos (opcionais, DEC-L04): entram no nível; os tempos de treino vêm do 400 m de crawl.
// Distâncias e estilos da tabela de pontos (o mesmo de server/athlete.js, OTHER_TIME_OPTIONS)
const ESTILOS_POR_DISTANCIA = {
    50: ['crawl', 'costas', 'peito', 'borboleta'],
    100: ['crawl', 'costas', 'peito', 'borboleta', 'medley'],
    200: ['crawl', 'costas', 'peito', 'borboleta', 'medley'],
    400: ['medley'],
}
const OUTRAS_DISTANCIAS = Object.keys(ESTILOS_POR_DISTANCIA).map(Number)
const nomeDoEstilo = (v) => TEST_STROKES.find(([x]) => x === v)?.[1] ?? v
const linhaVazia = (distance) => ({ distance, stroke: ESTILOS_POR_DISTANCIA[distance][0], minutes: '', seconds: '' })

// '5', '32,45' -> 33245 centésimos (ou null se não der para entender)
function parseTime(minutes, seconds) {
    const min = Number(minutes)
    const sec = Number(String(seconds).replace(',', '.'))
    if (!Number.isInteger(min) || min < 0 || Number.isNaN(sec) || sec < 0 || sec >= 60) return null
    if (String(minutes).trim() === '' || String(seconds).trim() === '') return null
    return min * 6000 + Math.round(sec * 100)
}

function splitTime(hundredths) {
    if (!hundredths) return { minutes: '', seconds: '' }
    const seconds = ((hundredths % 6000) / 100).toFixed(2).replace('.', ',')
    return { minutes: String(Math.floor(hundredths / 6000)), seconds }
}

// Respostas que mudam os treinos (o tempo nos 400 m já atualiza os tempos dos treinos sozinho)
const mesmaLista = (a, b) => [...(a ?? [])].sort().join(',') === [...(b ?? [])].sort().join(',')
const MUDAM_O_TREINO = [
    { campo: 'sessionMinutes', nome: 'Tempo por treino', texto: (v) => labelOf(SESSION_MINUTES, v) },
    { campo: 'trainingDays', nome: 'Dias de treino', lista: true, texto: (v) => labelsOf(WEEK_DAYS, v) },
    { campo: 'strokes', nome: 'Estilos', lista: true, texto: (v) => labelsOf(STROKES, v) },
    { campo: 'bestStroke', nome: 'Melhor estilo', texto: (v) => (v ? labelOf(STROKES, v) : 'Nenhum') },
    { campo: 'continuousDistance', nome: 'Quanto nada sem parar', texto: (v) => labelOf(CONTINUOUS_DISTANCE, v) },
    { campo: 'equipment', nome: 'Material', lista: true, texto: (v) => labelsOf(EQUIPMENT, v) },
    { campo: 'poolLength', nome: 'Piscina', texto: (v) => labelOf(POOL_LENGTH, v) },
    { campo: 'recentBreak', nome: 'Tempo parado', texto: (v) => labelOf(RECENT_BREAK, v) },
    { campo: 'swimmingSince', nome: 'Há quanto tempo nada', texto: (v) => labelOf(SWIMMING_SINCE, v) },
]

// Anamnese em etapas. Usada no "Gerar treinos" (primeira vez ou "Atualizar meus dados")
// e no Perfil. `profile` preenche as respostas quando o atleta está editando.
// `time400` é o tempo que o app já conhece: se veio de um teste registrado,
// a pergunta do tempo nos 400 m não aparece.
// `avisarSeMudarOTreino` (no Perfil): antes de salvar uma mudança que muda os treinos, avisa
// que os treinos ainda não feitos serão refeitos; confirmando, salva e refaz.
export const AnamnesisForm = ({ profile, time400, informedTimes = [], onSaved, onCancel, cancelLabel = 'Cancelar', avisarSeMudarOTreino = false }) => {
    const [answers, setAnswers] = useState(() => ({
        swimmingSince: profile?.swimmingSince ?? null,
        recentBreak: profile?.recentBreak ?? null,
        continuousDistance: profile?.continuousDistance ?? null,
        strokes: profile?.strokes ?? [],
        bestStroke: profile?.bestStroke ?? null,
        secondStroke: profile?.secondStroke ?? null,
        trainingDays: profile?.trainingDays ?? [],
        sessionMinutes: profile?.sessionMinutes ?? null,
        poolLength: profile?.poolLength ?? null,
        equipment: profile?.equipment ?? [],
        hasInjury: profile ? profile.injuries !== '' : null,
        injuries: profile?.injuries ?? '',
        neverTested: profile ? profile.reported400Hundredths === null : false,
        ...splitTime(profile?.reported400Hundredths),
        // [{ distance, stroke, minutes, seconds }]: os já informados, ou uma linha em branco
        // (o atleta acrescenta outras se precisar)
        outros: informedTimes.length > 0
            ? informedTimes.map((t) => ({ distance: t.distance, stroke: t.stroke, ...splitTime(t.hundredths) }))
            : [linhaVazia(100)],
    }))
    const setOutros = (mudar) => {
        setAnswers((current) => ({ ...current, outros: mudar(current.outros) }))
        setError('')
    }
    const setOutro = (i, campo) => (value) => setOutros((lista) => lista.map((t, j) => {
        if (j !== i) return t
        const novo = { ...t, [campo]: value }
        // Trocou a distância: o estilo precisa existir nela (ex.: medley não tem 50 m)
        if (campo === 'distance' && !ESTILOS_POR_DISTANCIA[value].includes(t.stroke)) novo.stroke = ESTILOS_POR_DISTANCIA[value][0]
        return novo
    }))
    // Os outros tempos preenchidos (vazio = não informou; incompleto = erro)
    const outrosTempos = () => answers.outros
        .filter((t) => t.minutes !== '' || t.seconds !== '')
        .map((t) => ({ distance: t.distance, stroke: t.stroke, hundredths: parseTime(t.minutes || '0', t.seconds) }))
    const [step, setStep] = useState(0)
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)
    // Aviso antes de salvar: { mudancas: [{ nome, de, para }], pendentes } (null = sem aviso)
    const [aviso, setAviso] = useState(null)

    const set = (key) => (value) => {
        setAnswers((current) => ({ ...current, [key]: value }))
        setError('')
    }

    const hasTestTime = time400?.source === 'teste'

    // Melhor estilo: só entre borboleta, costas e peito que o atleta marcou
    const bestStrokeOptions = STROKES.filter((s) => s.value !== 'crawl' && answers.strokes.includes(s.value))
    // Segundo estilo (2026-12-04): só pergunta a quem nada os três (medley); com dois, é o que não é o melhor.
    // O que sobra é o pior estilo
    const secondStrokeOptions = bestStrokeOptions.length === 3 && answers.bestStroke ? bestStrokeOptions.filter((s) => s.value !== answers.bestStroke) : []
    const setBestStroke = (bestStroke) => {
        setAnswers((current) => ({ ...current, bestStroke, secondStroke: current.secondStroke === bestStroke ? null : current.secondStroke }))
        setError('')
    }
    // "Medley" marca (ou desmarca) os quatro estilos; desmarcar um deles tira o medley
    const quatro = STROKES.map((s) => s.value)
    const temMedley = quatro.every((s) => answers.strokes.includes(s))
    const setStrokesWithMedley = (escolhidos) => {
        const marcouMedley = escolhidos.includes(MEDLEY) && !temMedley
        const desmarcouMedley = !escolhidos.includes(MEDLEY) && temMedley && quatro.every((s) => escolhidos.includes(s))
        if (marcouMedley) return setStrokes(quatro)
        if (desmarcouMedley) return setStrokes(['crawl'])
        setStrokes(escolhidos.filter((s) => s !== MEDLEY))
    }
    const setStrokes = (strokes) => {
        setAnswers((current) => ({
            ...current,
            strokes,
            // Se desmarcou o estilo que era o melhor (ou o segundo), a resposta deixa de valer
            bestStroke: strokes.includes(current.bestStroke) ? current.bestStroke : null,
            secondStroke: strokes.includes(current.secondStroke) && strokes.includes(current.bestStroke) ? current.secondStroke : null,
        }))
        setError('')
    }

    // Cada etapa: título, campos e o que precisa estar respondido para seguir
    const steps = [
        {
            title: 'Experiência',
            check: () =>
                !answers.swimmingSince || !answers.recentBreak || !answers.continuousDistance
                    ? 'Responda as três primeiras perguntas.'
                    : answers.strokes.length === 0 ? 'Escolha pelo menos um estilo.'
                        : bestStrokeOptions.length > 0 && !answers.bestStroke ? 'Escolha o seu melhor estilo.'
                            : secondStrokeOptions.length > 0 && !answers.secondStroke ? 'Escolha o seu segundo estilo.' : '',
            fields: (
                <>
                    <ChoiceGroup label='Há quanto tempo você nada?' options={SWIMMING_SINCE}
                        value={answers.swimmingSince} onChange={set('swimmingSince')} />
                    <ChoiceGroup label='Ficou parado recentemente? Por quanto tempo?' options={RECENT_BREAK}
                        value={answers.recentBreak} onChange={set('recentBreak')} />
                    <ChoiceGroup label='Quanto você nada sem parar?' options={CONTINUOUS_DISTANCE}
                        value={answers.continuousDistance} onChange={set('continuousDistance')} />
                    <ChoiceGroup label='Quais estilos você nada bem?' hint='Pode marcar mais de um.'
                        options={STROKES_WITH_MEDLEY} value={temMedley ? [...answers.strokes, MEDLEY] : answers.strokes}
                        onChange={setStrokesWithMedley} multiple />
                    {bestStrokeOptions.length > 0 && (
                        <ChoiceGroup label='Qual é o seu melhor estilo?'
                            hint='Sem contar o crawl: o estilo em que você é mais rápido.'
                            options={bestStrokeOptions} value={answers.bestStroke} onChange={setBestStroke} />
                    )}
                    {secondStrokeOptions.length > 0 && (
                        <ChoiceGroup label='E o seu segundo estilo?'
                            hint='Sem contar o crawl: o que vem depois do melhor.'
                            options={secondStrokeOptions} value={answers.secondStroke} onChange={set('secondStroke')} />
                    )}
                </>
            ),
        },
        {
            title: 'Rotina',
            check: () =>
                answers.trainingDays.length === 0 ? 'Escolha pelo menos um dia de treino.'
                    : !answers.sessionMinutes ? 'Escolha quanto tempo você tem por treino.' : '',
            fields: (
                <>
                    <ChoiceGroup label='Em quais dias da semana você pode treinar?' options={WEEK_DAYS}
                        value={answers.trainingDays} onChange={set('trainingDays')} multiple />
                    <ChoiceGroup label='Quanto tempo você tem por treino?' options={SESSION_MINUTES}
                        value={answers.sessionMinutes} onChange={set('sessionMinutes')} />
                </>
            ),
        },
        {
            title: 'Estrutura',
            check: () => (!answers.poolLength ? 'Escolha o tamanho da piscina.' : ''),
            fields: (
                <>
                    <ChoiceGroup label='Qual o tamanho da piscina onde você treina?' options={POOL_LENGTH}
                        value={answers.poolLength} onChange={set('poolLength')} />
                    <ChoiceGroup label='Que material você tem para treinar?'
                        hint='Marque tudo o que tiver. Se não tiver nenhum, pode seguir.'
                        options={EQUIPMENT} value={answers.equipment} onChange={set('equipment')} multiple />
                </>
            ),
        },
        {
            title: 'Saúde',
            check: () =>
                answers.hasInjury === null ? 'Diga se você tem alguma lesão ou limitação.'
                    : answers.hasInjury && answers.injuries.trim() === '' ? 'Conte qual é a lesão ou limitação.' : '',
            fields: (
                <>
                    <ChoiceGroup label='Você tem alguma lesão ou limitação?' options={YES_NO}
                        value={answers.hasInjury} onChange={set('hasInjury')} />
                    {answers.hasInjury && (
                        <label className={styles.textField}>
                            <span>Qual? Onde dói, desde quando, o que piora.</span>
                            <textarea
                                rows={3}
                                maxLength={500}
                                value={answers.injuries}
                                onChange={(e) => set('injuries')(e.target.value)}
                                placeholder='Ex.: dor no ombro direito há 2 meses, piora com palmar'
                            />
                        </label>
                    )}
                </>
            ),
        },
    ]

    const outrosCampos = (
        <>
            <p className={`${styles.question} ${styles.outrosTitulo}`}>Tem tempo em outras distâncias ou estilos? <span className={styles.hint}>(opcional)</span></p>
            <p className={styles.hint}>Ex.: 200 m crawl e 200 m borboleta. Eles ajudam a calcular o seu nível.</p>
            {answers.outros.map((t, i) => (
                <div key={i} className={styles.outroTempo}>
                    <select className={styles.timeStroke} value={t.distance} aria-label={`Tempo ${i + 1}: distância`}
                        onChange={(e) => setOutro(i, 'distance')(Number(e.target.value))}>
                        {OUTRAS_DISTANCIAS.map((d) => <option key={d} value={d}>{d} m</option>)}
                    </select>
                    <select className={styles.timeStroke} value={t.stroke} aria-label={`Tempo ${i + 1}: estilo`}
                        onChange={(e) => setOutro(i, 'stroke')(e.target.value)}>
                        {ESTILOS_POR_DISTANCIA[t.distance].map((v) => <option key={v} value={v}>{nomeDoEstilo(v)}</option>)}
                    </select>
                    <div className={styles.tempoCampos}>
                    <label className={styles.timeField}>
                        <input inputMode='numeric' value={t.minutes} onChange={(e) => setOutro(i, 'minutes')(e.target.value)}
                            aria-label={`Tempo ${i + 1}: minutos`} placeholder='0' />
                        <span>min</span>
                    </label>
                    <label className={styles.timeField}>
                        <input inputMode='decimal' value={t.seconds} onChange={(e) => setOutro(i, 'seconds')(e.target.value)}
                            aria-label={`Tempo ${i + 1}: segundos`} placeholder='45,20' />
                        <span>s</span>
                    </label>
                    </div>
                    <button type='button' className={styles.removerTempo} aria-label={`Tirar o tempo ${i + 1}`}
                        onClick={() => setOutros((lista) => lista.filter((_, j) => j !== i))}>×</button>
                </div>
            ))}
            {answers.outros.length < 15 && (
                <button type='button' className={styles.maisTempo} onClick={() => setOutros((lista) => [...lista, linhaVazia(100)])}>
                    + Outro tempo
                </button>
            )}
        </>
    )
    const semTempo400 = () => answers.neverTested || (String(answers.minutes).trim() === '' && String(answers.seconds).trim() === '')
    const outrosOk = () => {
        const tempos = outrosTempos()
        if (tempos.some((t) => t.hundredths === null)) return 'Confira os outros tempos (minutos e segundos).'
        const repetido = tempos.find((t, i) => tempos.findIndex((x) => x.distance === t.distance && x.stroke === t.stroke) !== i)
        return repetido ? `O tempo de ${repetido.distance} m ${nomeDoEstilo(repetido.stroke).toLowerCase()} aparece duas vezes.` : ''
    }

    if (hasTestTime) {
        steps.push({ title: 'Outros tempos', check: outrosOk, fields: outrosCampos })
    } else {
        steps.push({
            title: 'Seus tempos',
            // Tempos opcionais: em branco = ainda sem tempo (o primeiro treino pode ser o teste)
            check: () =>
                semTempo400() || parseTime(answers.minutes, answers.seconds) !== null
                    ? outrosOk() : 'Confira o tempo nos 400 m (minutos e segundos), ou deixe em branco se não souber.',
            fields: (
                <>
                    <p className={styles.question}>Qual o seu tempo mais recente nos 400 m livre?</p>
                    <p className={styles.hint}>
                        É com ele que calculamos o ritmo de cada intensidade (A1, A2, A3). Se não souber,
                        deixe em branco: o primeiro treino pode ser o próprio teste.
                    </p>
                    <div className={styles.timeRow}>
                        <label className={styles.timeField}>
                            <input inputMode='numeric' value={answers.minutes} disabled={answers.neverTested}
                                onChange={(e) => set('minutes')(e.target.value)} aria-label='Minutos' placeholder='6' />
                            <span>min</span>
                        </label>
                        <label className={styles.timeField}>
                            <input inputMode='decimal' value={answers.seconds} disabled={answers.neverTested}
                                onChange={(e) => set('seconds')(e.target.value)} aria-label='Segundos' placeholder='32,45' />
                            <span>s</span>
                        </label>
                    </div>
                    <label className={styles.checkbox}>
                        <input type='checkbox' checked={answers.neverTested}
                            onChange={(e) => set('neverTested')(e.target.checked)} />
                        Nunca fiz o teste (o primeiro treino pode ser o próprio teste)
                    </label>
                    {outrosCampos}
                </>
            ),
        })
    }

    const current = steps[step]
    const isLast = step === steps.length - 1

    const next = async () => {
        const problem = current.check()
        if (problem) return setError(problem)
        if (!isLast) return setStep(step + 1)

        // No Perfil: mudou algo que muda o treino e tem treinos agendados -> avisa antes
        if (avisarSeMudarOTreino && profile && !aviso) {
            const novas = { ...answers, bestStroke: bestStrokeOptions.length > 0 ? answers.bestStroke : null }
            const mudancas = MUDAM_O_TREINO
                .filter((m) => (m.lista ? !mesmaLista(profile[m.campo], novas[m.campo]) : (profile[m.campo] ?? null) !== (novas[m.campo] ?? null)))
                .map((m) => ({ nome: m.nome, de: m.texto(profile[m.campo]), para: m.texto(novas[m.campo]) }))
            if (mudancas.length > 0) {
                setSaving(true)
                const pendentes = await api(`/trainings/upcoming?today=${todayIso()}`).then((r) => r.trainings.length).catch(() => 0)
                setSaving(false)
                if (pendentes > 0) return setAviso({ mudancas, pendentes })
            }
        }
        await salvar()
    }

    const salvar = async () => {
        setSaving(true)
        try {
            const result = await api('/athlete-profile', {
                method: 'PUT',
                body: {
                    swimmingSince: answers.swimmingSince,
                    recentBreak: answers.recentBreak,
                    continuousDistance: answers.continuousDistance,
                    strokes: answers.strokes,
                    bestStroke: bestStrokeOptions.length > 0 ? answers.bestStroke : null,
                    secondStroke: secondStrokeOptions.length > 0 ? answers.secondStroke : null,
                    trainingDays: answers.trainingDays,
                    sessionMinutes: answers.sessionMinutes,
                    poolLength: answers.poolLength,
                    equipment: answers.equipment,
                    injuries: answers.hasInjury ? answers.injuries : '',
                    // Com teste registrado, mantém o tempo informado antes (se houver)
                    reported400Hundredths: hasTestTime
                        ? (profile?.reported400Hundredths ?? null)
                        : semTempo400() ? null : parseTime(answers.minutes, answers.seconds),
                    otherTimes: outrosTempos(),
                },
            })
            // Confirmou o aviso: os treinos ainda não feitos são refeitos com as respostas novas
            if (aviso) await api(`/trainings/generate?today=${todayIso()}`, { method: 'POST' })
            onSaved(result)
            // O tempo nos 400 m vai para a evolução dos tempos e para os treinos
            notifyAthleteChanged()
            notifyTrainingsChanged()
        } catch (err) {
            setError(err.message)
            setSaving(false)
        }
    }

    return (
        <div>
            <div className={styles.progress} aria-hidden='true'>
                {steps.map((s, index) => (
                    <span key={s.title} className={index <= step ? styles.progressDone : ''} />
                ))}
            </div>
            <p className={styles.stepLabel}>Etapa {step + 1} de {steps.length} · {current.title}</p>

            {current.fields}

            {hasTestTime && isLast && (
                <p className={styles.hint}>
                    Tempo nos 400 m: usamos o seu teste de {formatDate(time400.date)} ({formatSwimTime(time400.hundredths)}).
                </p>
            )}

            {error && <p className={styles.error} role='alert'>{error}</p>}

            {aviso && (
                <div className={styles.warning} role='alertdialog' aria-labelledby='aviso-anamnese' aria-describedby='aviso-anamnese-texto'>
                    <p id='aviso-anamnese' className={styles.warningTitle}>Isso vai mudar os seus treinos</p>
                    <ul className={styles.warningList}>
                        {aviso.mudancas.map((m) => <li key={m.nome}><strong>{m.nome}:</strong> {m.de} → {m.para}</li>)}
                    </ul>
                    <p id='aviso-anamnese-texto'>
                        Você ainda tem {aviso.pendentes === 1 ? '1 treino' : `${aviso.pendentes >= 50 ? 'mais de 50' : aviso.pendentes} treinos`} para fazer.
                        Se salvar, <strong>vai perder {aviso.pendentes === 1 ? 'esse treino' : 'esses treinos'}</strong> e serão gerados novos com as
                        respostas novas. Os treinos que você já concluiu continuam salvos.
                    </p>
                    <p>Tem certeza que deseja fazer isso?</p>
                    <div className={styles.actions}>
                        <button type='button' className={styles.secondary} onClick={() => setAviso(null)} disabled={saving}>Cancelar</button>
                        <button type='button' className={styles.primary} onClick={salvar} disabled={saving}>
                            {saving ? 'Refazendo...' : 'Sim, salvar e refazer'}
                        </button>
                    </div>
                </div>
            )}

            {!aviso && <div className={styles.actions}>
                {step === 0
                    ? <button type='button' className={styles.secondary} onClick={onCancel}>{cancelLabel}</button>
                    : <button type='button' className={styles.secondary} onClick={() => { setError(''); setStep(step - 1) }}>Voltar</button>}
                <button type='button' className={styles.primary} onClick={next} disabled={saving}>
                    {saving ? 'Salvando...' : isLast ? 'Salvar respostas' : 'Próximo'}
                </button>
            </div>}
        </div>
    )
}
