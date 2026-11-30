import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../services/api'
import styles from './googlebutton.module.css'
import { concluirVolta } from '../../utils/session'

const SCRIPT = 'https://accounts.google.com/gsi/client'
let carregando = null // o script do Google, carregado uma vez só

function carregarScript() {
    carregando ??= new Promise((resolve, reject) => {
        const tag = document.createElement('script')
        tag.src = SCRIPT
        tag.async = true
        tag.onload = resolve
        tag.onerror = () => {
            carregando = null
            reject(new Error('Não foi possível carregar o login do Google.'))
        }
        document.head.appendChild(tag)
    })
    return carregando
}

// "Entrar com o Google" (botão oficial do Google). Só aparece quando o servidor tem o
// client ID configurado (GOOGLE_CLIENT_ID).
// `adult`: a caixa "Declaro ter 18 anos ou mais" do cadastro (conta nova precisa dela)
// `onCredential` (opcional): outro uso do token do Google (ex.: "Conectar Google" no Perfil)
export const GoogleButton = ({ texto = 'continue_with', adult = false, onCredential = null, antes = null }) => {
    const { loginGoogle } = useAuth()
    const navigate = useNavigate()
    const lugar = useRef(null)
    // (o Google chama a função que foi passada na primeira vez: lê a caixa na hora)
    const adultRef = useRef(adult)
    useEffect(() => { adultRef.current = adult }, [adult])
    const [clientId, setClientId] = useState(null)
    const [erro, setErro] = useState('')
    // Conta com o mesmo email ainda não confirmada (DEC-L33 item 6): a dona escolhe
    const [escolher, setEscolher] = useState(null) // o token do Google, esperando a escolha
    const onCredentialRef = useRef(onCredential)
    useEffect(() => { onCredentialRef.current = onCredential }, [onCredential])

    const entrar = async (credential, escolha = null) => {
        setErro('')
        const resposta = await loginGoogle(credential, adultRef.current, escolha)
        if (resposta.success) {
            setEscolher(null)
            navigate(await concluirVolta())
        } else if (resposta.code === 'CONTA_NAO_CONFIRMADA') setEscolher(credential)
        else setErro(resposta.error)
    }
    const entrarRef = useRef(entrar)
    entrarRef.current = entrar

    useEffect(() => {
        let cancelado = false
        api('/auth/config').then(({ googleClientId }) => !cancelado && setClientId(googleClientId)).catch(() => {})
        return () => { cancelado = true }
    }, [])

    useEffect(() => {
        if (!clientId) return
        let cancelado = false
        carregarScript()
            .then(() => {
                if (cancelado || !lugar.current) return
                window.google.accounts.id.initialize({
                    client_id: clientId,
                    callback: async ({ credential }) => {
                        if (onCredentialRef.current) return onCredentialRef.current(credential)
                        return entrarRef.current(credential)
                    },
                })
                // Só o ícone do Google (o "G" num círculo), sem a barra com texto
                window.google.accounts.id.renderButton(lugar.current, {
                    type: 'icon', theme: 'outline', size: 'large', shape: 'circle', text: texto, locale: 'pt-BR',
                })
            })
            .catch((err) => !cancelado && setErro(err.message))
        return () => { cancelado = true }
    }, [clientId, loginGoogle, navigate, texto])

    if (!clientId) return null
    return (
        <div className={styles.wrapper}>
            {antes}
            {/* O "G" do Google desenhado aqui (sempre aparece); por cima, invisível, o botão
                oficial do Google, que é quem recebe o toque e faz o login */}
            <div className={styles.icone} title='Entrar com o Google'>
                <svg width='22' height='22' viewBox='0 0 48 48' aria-hidden='true'>
                    <path fill='#EA4335' d='M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z' />
                    <path fill='#4285F4' d='M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z' />
                    <path fill='#FBBC05' d='M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z' />
                    <path fill='#34A853' d='M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z' />
                </svg>
                <div ref={lugar} className={styles.oficial} aria-label='Entrar com o Google' />
            </div>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            {escolher && (
                <div className={styles.escolha} role='dialog' aria-label='Conta com o mesmo email'>
                    <p>Já existe uma conta com esse email, ainda não confirmada. Como o Google confirmou que o email é seu, você escolhe:</p>
                    <button type='button' onClick={() => entrar(escolher, 'assumir')}>Assumir essa conta</button>
                    <p className={styles.nota}>Fica com os treinos dela; a senha antiga deixa de valer.</p>
                    <button type='button' onClick={() => entrar(escolher, 'zerar')}>Começar do zero</button>
                    <p className={styles.nota}>A conta antiga é apagada e nasce uma nova.</p>
                    <button type='button' className={styles.cancelar} onClick={() => setEscolher(null)}>Cancelar</button>
                </div>
            )}
        </div>
    )
}
