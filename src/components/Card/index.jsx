import { Training } from '../Training'
import { TrainingGlossary } from '../TrainingGlossary'
import { formatDate } from '../../utils/format'
import { metrosNoCard, resumoDoCard } from '../../utils/resumoDoCard'
import styles from './card.module.css'

// Cartão de treino.
// - Com `training` (vindo do banco): mostra o título, a data e as partes desse treino.
// - Sem `training`: mostra o treino de exemplo com o número e a data recebidos.
// - `className` permite que quem usa o cartão acrescente estilos (ex.: destaque no carrossel).
// - `onOpen`: tocar no cartão abre o treino em tela cheia (os botões de dentro continuam com a sua função)
// - `resumo` (Início): o card limpo — total, duração, as partes e os materiais (ver utils/resumoDoCard.js)
export const Card = ({ treino, data, inTrainingPage, training, className = '', onOpen = null, resumo = false, verCompleto = false }) => {
    if (resumo && training?.partes?.length) return <CardResumo training={training} className={className} onOpen={onOpen} verCompleto={verCompleto} />

    const style = (inTrainingPage) ? styles.trainingPageContainer : styles.container;
    const style2 = (inTrainingPage) ? styles.trainingPageContent : styles.content;

    return (
        <div
            className={`${style} ${className} ${onOpen ? styles.abre : ''}`}
            onClick={onOpen ? (e) => { if (!e.target.closest('button, a, input')) onOpen() } : undefined}
            onKeyDown={onOpen ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen() } : undefined}
            role={onOpen ? 'button' : undefined}
            tabIndex={onOpen ? 0 : undefined}
            aria-label={onOpen && training ? `Abrir ${training.title || 'treino'} de ${formatDate(training.date)} em tela cheia` : undefined}
        >
            {training ? (
                <div className={!inTrainingPage && training.partes ? styles.headerRow : undefined}>
                    <p className={`${styles.header} ${styles.realHeader}`}>
                        <strong>{training.title || 'Treino'}</strong> - {formatDate(training.date)}
                    </p>
                    {/* Glossário só dos termos deste treino (nos cards grandes) */}
                    {!inTrainingPage && training.partes && <TrainingGlossary training={training} />}
                </div>
            ) : (
                <p className={styles.header}>Treino <strong>{treino}</strong> - {data}</p>
            )}
            <div className={`${style2} ${training ? styles.real : ''}`}>
                <Training training={training}/>
            </div>
        </div>
    )
}

const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const dataCurta = (iso) => `${DIAS[new Date(`${iso}T12:00:00`).getDay()]}, ${formatDate(iso).slice(0, 5)}`

// Card da Início: tela menor mostra só o nome e os metros de cada parte; tela maior, a série curta e,
// na principal, o nado e a intensidade (o CSS escolhe qual das duas listas aparece)
// (`verCompleto`: o link aparece mesmo sem `onOpen`, quando quem abre é o botão em volta do card)
const CardResumo = ({ training, className, onOpen, verCompleto }) => {
    const { partes, metros, minutos, material } = resumoDoCard(training)
    return (
        <div
            data-card-resumo
            className={`${styles.resumo} ${className} ${onOpen ? styles.abre : ''}`}
            onClick={onOpen ? (e) => { if (!e.target.closest('button, a, input')) onOpen() } : undefined}
            onKeyDown={onOpen ? (e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen() } : undefined}
            role={onOpen ? 'button' : undefined}
            tabIndex={onOpen ? 0 : undefined}
            aria-label={onOpen ? `Abrir ${training.title || 'treino'} de ${formatDate(training.date)} em tela cheia` : undefined}
        >
            <p className={styles.resumoTitulo}><strong>{training.title || 'Treino'}</strong> · {dataCurta(training.date)}</p>
            {(metros > 0 || minutos) && (
                <div className={`${styles.resumoPainel} ${styles.resumoNumeros}`}>
                    {metros > 0 && <div><b>{metrosNoCard(metros)}</b><span>total</span></div>}
                    {minutos && <div><b>~{minutos} min</b><span>duração</span></div>}
                </div>
            )}
            <div className={styles.resumoPainel}>
                <ul className={styles.resumoPartes}>
                    {partes.map((p, i) => (
                        <li key={`${p.chave}-${i}`} className={p.principal ? styles.resumoPrincipal : undefined}>
                            <span className={styles.resumoPonto} aria-hidden='true' />
                            <span className={styles.resumoNome}>
                                {p.titulo}
                                {p.curta && <span className={styles.resumoSerie}> · {p.curta}</span>}
                                {p.detalhe && <span className={styles.resumoDetalhe}>{p.detalhe}</span>}
                            </span>
                            {p.metros ? <span className={styles.resumoMetros}>{metrosNoCard(p.metros)}</span> : <span />}
                        </li>
                    ))}
                </ul>
            </div>
            {material.length > 0 && (
                <div className={styles.resumoMateriais}>
                    {material.map((m) => <span key={m}>{m}</span>)}
                </div>
            )}
            {(onOpen || verCompleto) && <span className={styles.resumoVer}>Ver treino completo</span>}
        </div>
    )
}
