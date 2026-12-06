import { useLayoutEffect } from 'react'

// Todos os cards resumo dentro de `ref` com a mesma altura, a do maior (usuário, 2026-12-06). Refaz ao
// mudar a tela, ao chegar a fonte e quando `dep` muda (ex.: a lista de treinos)
export function useMesmaAltura(ref, dep) {
    useLayoutEffect(() => {
        const box = ref.current
        if (!box) return undefined
        const igualar = () => {
            const cards = [...box.querySelectorAll('[data-card-resumo]')]
            cards.forEach((c) => { c.style.minHeight = '' })
            const maior = Math.max(0, ...cards.map((c) => c.offsetHeight))
            cards.forEach((c) => { c.style.minHeight = `${maior}px` })
        }
        igualar()
        document.fonts?.ready.then(igualar)
        window.addEventListener('resize', igualar)
        return () => window.removeEventListener('resize', igualar)
    }, [ref, dep])
}
