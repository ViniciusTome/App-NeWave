import { useState } from 'react'
import { Training } from '../Training'
import { TrainingGlossary } from '../TrainingGlossary'
import styles from './treinoaberto.module.css'

// O treino em tela cheia (Início, Treinos e Desempenho): glossário, a escolha do layout (Padrão ou Simples) e o treino com a
// letra maior (usuário, 2026-12-06). A escolha fica guardada neste aparelho e vale na hora.
const CHAVE = 'newave:layoutDoTreino'
const LAYOUTS = [['caderno', 'Padrão'], ['simples', 'Simples']]
const lerLayout = () => {
    try { return localStorage.getItem(CHAVE) === 'simples' ? 'simples' : 'caderno' } catch { return 'caderno' }
}

export const TreinoAberto = ({ training, children = null }) => {
    const [layout, setLayout] = useState(lerLayout)
    const escolher = (valor) => {
        setLayout(valor)
        try { localStorage.setItem(CHAVE, valor) } catch { /* sem armazenamento: vale só agora */ }
    }
    const temCaderno = training.partes?.some((p) => p.caderno)
    return (
        <div className={styles.aberto}>
            <div className={styles.topo}>
                {training.partes && <TrainingGlossary training={training} />}
                {temCaderno && (
                    <div className={styles.layout} role='radiogroup' aria-label='Layout do treino'>
                        {LAYOUTS.map(([valor, nome]) => (
                            <button key={valor} type='button' role='radio' aria-checked={layout === valor}
                                className={layout === valor ? styles.ativo : undefined} onClick={() => escolher(valor)}>
                                {nome}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {children}
            <Training training={training} tabela telaCheia layout={layout} />
        </div>
    )
}
