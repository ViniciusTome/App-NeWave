// Sessão vencida no meio do uso (DEC-L40 item 2): guarda a tela e o pedido que falhou (ex.: o feedback
// do treino) para, depois do login, refazer o pedido e voltar à mesma tela
import { api } from '../services/api'

const CHAVE = 'newave:sessao-expirou'

export function guardarVolta({ method, path, body }) {
    try {
        const pedido = method && method !== 'GET' ? { method, path, body } : null
        sessionStorage.setItem(CHAVE, JSON.stringify({ tela: window.location.pathname + window.location.search, pedido }))
    } catch {
        // sem armazenamento: só volta ao início
    }
}

export function temVolta() {
    try {
        return Boolean(sessionStorage.getItem(CHAVE))
    } catch {
        return false
    }
}

// Depois do login: refaz o pedido guardado e devolve a tela para onde voltar (ou o Início)
export async function concluirVolta() {
    let volta = null
    try {
        volta = JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null')
        sessionStorage.removeItem(CHAVE)
    } catch {
        volta = null
    }
    if (volta?.pedido) {
        try {
            await api(volta.pedido.path, { method: volta.pedido.method, body: volta.pedido.body })
        } catch {
            // (o pedido já não vale: a pessoa refaz na tela)
        }
    }
    return volta?.tela && !volta.tela.startsWith('/auth') ? volta.tela : '/page/home'
}
