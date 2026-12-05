import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Aside } from '../../components/Aside'
import { useAuth } from '../../hooks/useAuth'
import { api } from '../../services/api'
import { BuscaSeries } from './BuscaSeries'
import { SeriesAdmin } from './Series'
import styles from './admin.module.css'

const data = (iso) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '')

// Painel do administrador (DEC-L45): contagens, atletas (só nome, email e números) e as mensagens de
// suporte; exclui a conta a pedido do atleta. Sem anamnese, lesões nem PAR-Q (LGPD)
export const AdminPage = () => {
    const { user } = useAuth()
    const [resumo, setResumo] = useState(null)
    const [atletas, setAtletas] = useState([])
    const [mensagens, setMensagens] = useState([])
    const [busca, setBusca] = useState('')
    const [erro, setErro] = useState('')
    const [aba, setAba] = useState('painel') // painel | series | busca

    const carregar = useCallback(async (termo = '') => {
        try {
            const [r, a, m] = await Promise.all([
                api('/admin/resumo'), api(`/admin/atletas?busca=${encodeURIComponent(termo)}`), api('/admin/suporte'),
            ])
            setResumo(r)
            setAtletas(a.atletas)
            setMensagens(m.mensagens)
            setErro('')
        } catch (err) {
            setErro(err.message)
        }
    }, [])

    useEffect(() => {
        if (user?.isAdmin) carregar()
    }, [user, carregar])

    if (!user?.isAdmin) return <Navigate to='/page/home' replace />

    const excluir = async (atleta) => {
        const email = window.prompt(`Excluir a conta de ${atleta.name}? Isso apaga tudo dela e não tem volta.\n\nPara confirmar, escreva o email da conta:`)
        if (email === null) return
        try {
            await api(`/admin/atletas/${atleta.id}`, { method: 'DELETE', body: { confirmEmail: email } })
            carregar(busca)
        } catch (err) {
            setErro(err.message)
        }
    }

    return (
        <div className={styles.division}>
            <Aside />
            <div className={styles.pagina}>
                <h2 className={styles.titulo}>Administração</h2>
                <div className={styles.abas}>
                    <button type='button' aria-pressed={aba === 'painel'} onClick={() => setAba('painel')}>Painel</button>
                    <button type='button' aria-pressed={aba === 'series'} onClick={() => setAba('series')}>Séries</button>
                    <button type='button' aria-pressed={aba === 'busca'} onClick={() => setAba('busca')}>Buscar séries</button>
                </div>
                {aba === 'series' ? <SeriesAdmin /> : aba === 'busca' ? <BuscaSeries /> : <>
                {erro && <p className={styles.erro} role='alert'>{erro}</p>}
                {resumo && (
                    <div className={styles.numeros}>
                        <div><strong>{resumo.atletas}</strong><span>atletas</span></div>
                        <div><strong>{resumo.treinosFeitos}</strong><span>treinos feitos</span></div>
                        <div><strong>{resumo.treinos}</strong><span>treinos montados</span></div>
                        <div><strong>{resumo.mensagens}</strong><span>mensagens</span></div>
                    </div>
                )}

                <section className={styles.bloco}>
                    <h3>Mensagens de suporte</h3>
                    {mensagens.length === 0 && <p className={styles.vazio}>Nenhuma mensagem.</p>}
                    <ul className={styles.lista}>
                        {mensagens.map((m) => (
                            <li key={m.id}>
                                <p className={styles.quem}>{m.name} · {m.email} · {data(m.createdAt)}</p>
                                <p>{m.message}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className={styles.bloco}>
                    <h3>Atletas</h3>
                    <form className={styles.busca} onSubmit={(e) => { e.preventDefault(); carregar(busca) }}>
                        <input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder='Nome ou email' aria-label='Buscar atleta' />
                        <button type='submit'>Buscar</button>
                    </form>
                    <ul className={styles.lista}>
                        {atletas.map((a) => (
                            <li key={a.id} className={styles.atleta}>
                                <div>
                                    <p className={styles.quem}>{a.name}</p>
                                    <p>{a.email} · desde {data(a.createdAt)} · {a.feitos} de {a.treinos} treinos feitos</p>
                                </div>
                                {a.id !== user.id && (
                                    <button type='button' className={styles.excluir} onClick={() => excluir(a)}>Excluir conta</button>
                                )}
                            </li>
                        ))}
                    </ul>
                </section>
                </>}
            </div>
        </div>
    )
}
