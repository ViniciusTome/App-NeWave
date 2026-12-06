import styles from './homepage.module.css'
import { Main } from '../../components/Main'
import { Carousel } from '../../components/Carousel'
import { Dashboard } from '../../components/Dashboard'
import { Aside } from '../../components/Aside'
import { PendingTrainings } from '../../components/PendingTrainings'
import { ProvaPassou } from '../../components/ProvaPassou'
import { SaudeDoAtleta } from '../../components/SaudeDoAtleta'
import { NivelSugerido } from '../../components/NivelSugerido'
import { TesteSugerido } from '../../components/TesteSugerido'
import { ContinuoEvoluiu } from '../../components/ContinuoEvoluiu'
import { RevisaoDaProgramacao } from '../../components/RevisaoDaProgramacao'

export const HomePage = () => {
    return (
        <div className={styles.scrollArea}>
                <Aside/>
            <Main>
                <SaudeDoAtleta />
                <NivelSugerido />
                <ContinuoEvoluiu />
                <TesteSugerido />
                <RevisaoDaProgramacao />
                <ProvaPassou />
                <Carousel />
                <Dashboard />
            </Main>
            {/* Ao abrir o app: os treinos que passaram sem resposta (fez ou não?) */}
            <PendingTrainings />
        </div>
    )
}