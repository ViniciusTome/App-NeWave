import { TermText } from '../TermText'
import styles from './seriecaderno.module.css'

// Layout simples da série (usuário, 2026-12-06): o mesmo conteúdo do caderno, em linhas de texto, como os
// treinos de recuperação — sem chave, seta nem barra. Escolhido na tela cheia do treino.
const juntar = (...xs) => xs.filter(Boolean).join(' ')
const textoDasPartes = (partes = []) => partes.map((p) => p.texto).filter(Boolean).join(' ')

// As linhas do caderno, de cima para baixo, com recuo para o que está dentro de uma série
function linhasDe(linhas = [], nivel = 0) {
    return linhas.flatMap((l) => {
        const propria = { nivel, texto: juntar(l.rotulo, textoDasPartes(l.partes), l.saida && !l.seta ? `· ${l.saida}` : null) }
        const dentro = l.seta ? linhasDe(l.seta.linhas, nivel + 1) : []
        const saidaDaSeta = l.seta && l.saida ? [{ nivel: nivel + 1, texto: `todas ${l.saida}` }] : []
        const blocos = l.blocos ? linhasDe(l.blocos, nivel + 1) : []
        return [propria, ...dentro, ...saidaDaSeta, ...blocos]
    })
}

function linhasSimples(caderno) {
    const { esquerda, saida, colunas, linhas, porSerie } = caderno
    const cabeca = { nivel: 0, texto: juntar(esquerda.quantidade, esquerda.nado, esquerda.modo, esquerda.material, saida ? `· ${saida}` : null), forte: true }
    let corpo = []
    // (a série com o nado mudando por série: no Simples, uma série por linha com os blocos embaixo)
    if (caderno.simples) corpo = linhasDe(caderno.simples.linhas, 1)
    else if (colunas) {
        corpo = (linhas ?? []).map((l) => ({
            nivel: 1,
            texto: juntar(textoDasPartes(l.partes), '—', l.celulas.map((m, k) => `${colunas[k]}: ${m}`).join(' · '), l.saida ? `· ${l.saida}` : null),
        }))
    } else if (porSerie) {
        corpo = [...linhasDe(linhas, 1), ...linhasDe(porSerie, 1)]
    } else if (linhas?.length) {
        corpo = linhasDe(linhas, 1)
    }
    // (escrito por extenso aqui mesmo: o "c/2'" no glossário já vira "intervalo de 2' entre as séries")
    const intervalo = esquerda.intervalo ? [{ nivel: 1, texto: `Intervalo de ${esquerda.intervalo.replace(/^c\/\s*/, '')} entre as séries` }] : []
    return [cabeca, ...corpo, ...intervalo].filter((l) => l.texto)
}

export const SerieSimples = ({ caderno, extenso = false, grande = false }) => (
    <div className={`${styles.caderno} ${styles.simplesLista} ${grande ? styles.grande : ''}`}>
        {linhasSimples(caderno).map((l, i) => (
            <p key={i} className={l.forte ? styles.simplesForte : undefined} style={{ paddingLeft: `${l.nivel * 14}px` }}>
                <TermText texto={l.texto} extenso={extenso} />
            </p>
        ))}
        {extenso && caderno.frase && <p className={styles.frase}>{caderno.frase}</p>}
    </div>
)
