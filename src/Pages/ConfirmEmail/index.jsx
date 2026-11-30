import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import styles from '../Login/login.module.css'
import { api } from '../../services/api'

// Link do email de confirmação (DEC-L33 item 1): confirma a conta e leva ao login
export const ConfirmEmail = () => {
    const [searchParams] = useSearchParams()
    const token = searchParams.get('token')
    const [estado, setEstado] = useState('confirmando') // confirmando | ok | erro
    const [erro, setErro] = useState('')

    useEffect(() => {
        let cancelado = false
        api('/auth/confirm-email', { method: 'POST', body: { token } })
            .then(() => !cancelado && setEstado('ok'))
            .catch((err) => {
                if (cancelado) return
                setErro(err.message)
                setEstado('erro')
            })
        return () => { cancelado = true }
    }, [token])

    return (
        <div className={styles.background}>
            <div className={styles.boxLogin}>
                <div className={styles.container}>
                    <h4 className={styles.title}>Confirmar email</h4>
                    {estado === 'confirmando' && <p className={styles.description}>Confirmando o seu email...</p>}
                    {estado === 'ok' && <p className={styles.success} role='status'>Email confirmado! Agora é só entrar.</p>}
                    {estado === 'erro' && <p className={styles.error} role='alert'>{erro}</p>}
                    <footer className={styles.cadaster}>
                        <Link to='/auth/login'>Ir para o login</Link>
                    </footer>
                </div>
            </div>
        </div>
    )
}
