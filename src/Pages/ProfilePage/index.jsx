import { Aside } from '../../components/Aside'
import { AthleteSummary } from '../../components/AthleteSummary'
import { CompetitionCalendar } from '../../components/CompetitionCalendar'
import { Payments } from '../../components/Payments'
import { PersonalData } from '../../components/PersonalData'
import { PlanChanges } from '../../components/PlanChanges'
import { Profile } from '../../components/Profile'
import { Support } from '../../components/Support'
import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import styles from './profilepage.module.css'

export const ProfilePage = () => {
    const { user } = useAuth()

    return (
        <div className={styles.division}>
            <Aside/>
            <div className={styles.profile}>
                
                <div className={styles.container}>
                    <h2>Perfil</h2>
                    <Profile/>
                </div>
                {/* Só o administrador (DEC-L45) vê a entrada do painel */}
                {user?.isAdmin && (
                    <div className={styles.container}>
                        <h2>Administração</h2>
                        <Link to='/page/admin' className={styles.adminLink}>Abrir o painel do administrador</Link>
                    </div>
                )}
                
                <div className={styles.container}>
                    <h2>Meu treino</h2>
                    <AthleteSummary/>
                </div>

                <div className={styles.container}>
                    <h2>O que mudou no seu planejamento</h2>
                    <PlanChanges/>
                </div>

                <div className={styles.container}>
                    <h2>Minhas provas</h2>
                    <CompetitionCalendar/>
                </div>

                <div className={styles.container}>
                    <h2>Dados pessoais</h2>
                    <PersonalData/>
                </div>
                
                <div className={styles.container}>
                    <h2>Pagamentos</h2>
                    <Payments/>
                </div>
                
                <div className={styles.container}>
                    <h2>Suporte</h2>
                    <Support/>
                </div>
            </div>
        </div>
    )
}