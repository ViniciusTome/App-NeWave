import { useState } from 'react'
import { useAccount } from '../../hooks/useAccount'
import { ChangePassword, EditPersonalData } from '../AccountForms'
import { Modal } from '../Modal'
import { GoogleButton } from '../GoogleButton'
import { api, ACCOUNT_CHANGED } from '../../services/api'
import styles from './personaldata.module.css'

// Dados pessoais do atleta: nome, email, nascimento e senha (pode editar)
export const PersonalData = () => {
    const { data, error } = useAccount()
    const [aberto, setAberto] = useState(null) // 'dados' | 'senha'
    const conta = data?.account
    const [googleErro, setGoogleErro] = useState('')
    // "Conectar Google" (DEC-L33 item 4): liga a conta Google a esta conta, logado
    const conectarGoogle = async (credential) => {
        setGoogleErro('')
        try {
            await api('/account/google', { method: 'POST', body: { credential } })
            window.dispatchEvent(new Event(ACCOUNT_CHANGED))
        } catch (err) {
            setGoogleErro(err.message)
        }
    }

    if (error) return <p className={styles.message} role='alert'>{error}</p>
    if (!conta) return <p className={styles.message}>Carregando...</p>

    return (
        <div className={styles.profile}>
            <div className={styles.description}>
                <div className={styles.name}>
                    <label>Nome</label>
                    <p>{conta.name}</p>
                </div>
                <div className={styles.email}>
                    <label>Email</label>
                    <p>{conta.email}{conta.google && <span className={styles.empty}> · conta Google</span>}</p>
                </div>
                <div className={styles.password}>
                    <label>Senha</label>
                    <p>{conta.hasPassword ? '••••••••' : <span className={styles.empty}>sem senha (você entra com o Google)</span>}</p>
                </div>
            </div>
            {!conta.google && (
                <div className={styles.password}>
                    <GoogleButton onCredential={conectarGoogle} antes={(
                        <>
                            <label>Conectar Google</label>
                            <p className={styles.empty}>Toque no G para entrar também com a sua conta Google.</p>
                        </>
                    )} />
                    {googleErro && <p className={styles.message} role='alert'>{googleErro}</p>}
                </div>
            )}
            <div className={styles.buttons}>
                <button type='button' className={styles.edit} onClick={() => setAberto('dados')}>Editar dados</button>
                <button type='button' className={styles.edit} onClick={() => setAberto('senha')}>
                    {conta.hasPassword ? 'Trocar senha' : 'Criar senha'}
                </button>
            </div>
            <Modal open={aberto === 'dados'} onClose={() => setAberto(null)} title='Editar dados pessoais'>
                {aberto === 'dados' && <EditPersonalData account={conta} onDone={() => setAberto(null)} />}
            </Modal>
            <Modal open={aberto === 'senha'} onClose={() => setAberto(null)} title={conta.hasPassword ? 'Trocar senha' : 'Criar senha'}>
                {aberto === 'senha' && <ChangePassword temSenha={conta.hasPassword} onDone={() => setAberto(null)} />}
            </Modal>
        </div>
    )
}
