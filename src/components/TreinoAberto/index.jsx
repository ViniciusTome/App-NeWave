import { useState } from 'react'
import { Training } from '../Training'
import { TrainingGlossary } from '../TrainingGlossary'
import styles from './treinoaberto.module.css'

// O treino em tela cheia (Início, Treinos e Desempenho): glossário, a escolha do layout (Padrão ou Simples) e o treino com a
// letra maior (usuário, 2026-12-06). A escolha fica guardada neste aparelho e vale na hora.
const CHAVE = 'newave:layoutDoTreino'
const LAYOUTS = [['caderno', 'Padrão'], ['simples', 'Simples']]
// Tutorial dos layouts: na 1ª vez que o treino abre em tela cheia (usuário, 2026-12-06)
const CHAVE_DO_TUTORIAL = 'newave:tutorialDoLayout'
const tutorialVisto = () => {
    try { return localStorage.getItem(CHAVE_DO_TUTORIAL) === '1' } catch { return true }
}
const lerLayout = () => {
    try { return localStorage.getItem(CHAVE) === 'simples' ? 'simples' : 'caderno' } catch { return 'caderno' }
}

export const TreinoAberto = ({ training, children = null }) => {
    const [layout, setLayout] = useState(lerLayout)
    const [tutorial, setTutorial] = useState(() => !tutorialVisto())
    const fecharTutorial = () => {
        setTutorial(false)
        try { localStorage.setItem(CHAVE_DO_TUTORIAL, '1') } catch { /* sem armazenamento: aparece de novo */ }
    }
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
                    <div className={styles.ondeFicaOLayout}>
                        <div className={`${styles.layout}${tutorial ? ` ${styles.emDestaque}` : ''}`} role='radiogroup' aria-label='Layout do treino'>
                            {LAYOUTS.map(([valor, nome]) => (
                                <button key={valor} type='button' role='radio' aria-checked={layout === valor}
                                    className={layout === valor ? styles.ativo : undefined} onClick={() => escolher(valor)}>
                                    {nome}
                                </button>
                            ))}
                        </div>
                        {/* (como no tutorial do app: a tela escurece, os botões ficam em destaque e o balão explica;
                            "Entendi" fecha e não aparece mais — usuário, 2026-12-06) */}
                        {tutorial && (
                            <div className={styles.balao} role='dialog' aria-label='Dois jeitos de ver o seu treino'>
                                <p><strong>Dois jeitos de ver o seu treino</strong> — escolha aqui em cima, quando quiser:</p>
                                <p><strong>Padrão:</strong> o formato do caderno do treinador, com tudo abreviado (CR, NAD, c/PÉ, a/c...). Toque numa sigla para ver o que ela quer dizer.</p>
                                <p><strong>Simples:</strong> o treino em linhas de texto, com a descrição completa (crawl, nadando, com pé de pato, saída a cada...).</p>
                                <button type='button' onClick={fecharTutorial}>Entendi</button>
                            </div>
                        )}
                    </div>
                )}
            </div>
            {children}
            <Training training={training} tabela telaCheia layout={layout} />
        </div>
    )
}
