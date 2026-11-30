import { TermText } from '../TermText'
import styles from './serietabela.module.css'

// Layout da série no card (DEC-C94): à esquerda os blocos (ex.: 2×) e o intervalo entre eles; à direita
// as etapas numa tabela com colunas alinhadas. A última coluna é o AC/saída (a/c) ou, sem ela, o descanso.
// Campo ausente fica vazio.
const COLUNAS = [['metragem', 'Metragem'], ['modo', 'Modo'], ['estilo', 'Estilo'], ['material', 'Material'], ['ac', 'Saída']]

export const SerieTabela = ({ tabela, extenso = false }) => {
    const temRotulo = tabela.etapas.some((e) => e.rotulo)
    return (
        <div className={styles.serie}>
            {(tabela.blocos || tabela.intervalo) && (
                <div className={styles.blocos}>
                    {tabela.blocos && <span className={styles.vezes}>{tabela.blocos}</span>}
                    {tabela.intervalo && <span className={styles.intervalo}><TermText texto={tabela.intervalo} extenso={extenso} /></span>}
                </div>
            )}
            <table className={styles.tabela}>
                <thead>
                    <tr>
                        {temRotulo && <th scope='col'>Série</th>}
                        {COLUNAS.map(([k, nome]) => <th key={k} scope='col'>{nome}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {tabela.etapas.map((e, i) => (
                        <tr key={i}>
                            {temRotulo && <td className={styles.rotulo}>{e.rotulo ?? ''}</td>}
                            {COLUNAS.map(([k]) => (
                                <td key={k} className={k === 'metragem' ? styles.metragem : undefined}>
                                    {e[k] ? <TermText texto={e[k]} extenso={extenso} /> : ''}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
            {tabela.notas.length > 0 && (
                <p className={styles.notas}><TermText texto={tabela.notas.join('\n')} extenso={extenso} /></p>
            )}
        </div>
    )
}
