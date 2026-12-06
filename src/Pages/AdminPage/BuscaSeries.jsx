import { useEffect, useMemo, useState } from 'react'
import { api } from '../../services/api'
import { filtrarSeries } from '../../utils/buscaSeries'
import { EditarSerie, ItemDaSerie } from './Series'
import styles from './admin.module.css'

// Aba "Buscar séries" (pendência 22, usuário, 2026-12-05): achar séries da biblioteca nova por texto
// ("6 de 150", "pirâmide") e por volume, fase, prova, modo, nado e equipamento. A aba Séries fica para criar.
const VAZIO = { objetivo: '', texto: '', metrosMin: '', metrosMax: '', fase: '', prova: '', modo: '', nado: '', equipamento: '', parametro: '' }
const PASSO = 25

export const BuscaSeries = () => {
    const [dados, setDados] = useState(null)
    const [f, setF] = useState(VAZIO)
    const [editando, setEditando] = useState(null)
    const [erro, setErro] = useState('')

    const carregar = () => api('/admin/series').then(setDados).catch((err) => setErro(err.message))
    useEffect(() => {
        carregar()
    }, [])

    const maior = useMemo(() => Math.ceil(Math.max(0, ...(dados?.series ?? []).map((s) => s.metros || 0)) / PASSO) * PASSO, [dados])
    const nomes = useMemo(() => dados && { tipo: Object.fromEntries(dados.opcoes.tipos), parte: Object.fromEntries(dados.opcoes.partes) }, [dados])
    const lista = useMemo(() => (dados ? filtrarSeries(dados.series, f, nomes) : []), [dados, f, nomes])

    if (!dados) return erro ? <p className={styles.erro} role='alert'>{erro}</p> : <p>Carregando…</p>
    if (editando) {
        return <EditarSerie opcoes={dados.opcoes} serie={editando} onFechar={() => { setEditando(null); carregar() }} onAtualizar={carregar} />
    }
    const muda = (campo, valor) => setF((x) => ({ ...x, [campo]: valor }))
    const min = f.metrosMin === '' ? 0 : Number(f.metrosMin)
    const max = f.metrosMax === '' ? maior : Number(f.metrosMax)
    const ativar = async (s) => {
        await api(`/admin/series/${s.id}`, { method: 'PATCH', body: { ativa: !s.ativa } }).catch((err) => setErro(err.message))
        carregar()
    }
    const apagar = async (s) => {
        if (!window.confirm('Apagar esta série? (para só tirar dos treinos, use "Desativar")')) return
        await api(`/admin/series/${s.id}`, { method: 'DELETE' }).catch((err) => setErro(err.message))
        carregar()
    }
    const opcoesDe = (lista) => lista.filter(([v]) => v).map(([v, n]) => <option key={v} value={v}>{n}</option>)
    const filtrando = Object.entries(f).some(([k, v]) => v !== VAZIO[k])

    return (
        <section className={styles.bloco}>
            <h3>Buscar séries</h3>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            <div className={styles.abas}>
                {[['', 'Todas'], ...dados.opcoes.objetivos].map(([v, n]) => (
                    <button key={v} type='button' aria-pressed={f.objetivo === v} onClick={() => muda('objetivo', v)}>{n}</button>
                ))}
            </div>
            <label className={styles.campo}>
                Texto da série
                <input type='search' value={f.texto} placeholder='ex.: 6 de 150, pirâmide, 5 AC' onChange={(e) => muda('texto', e.target.value)} />
            </label>
            <fieldset className={styles.volume}>
                <legend>Volume da série: {min} a {max} m</legend>
                <div className={styles.volumeLinha}>
                    <label className={styles.campo}>Mínimo (m)
                        <input type='number' min='0' step={PASSO} value={f.metrosMin} placeholder='0' onChange={(e) => muda('metrosMin', e.target.value)} />
                    </label>
                    <label className={styles.campo}>Máximo (m)
                        <input type='number' min='0' step={PASSO} value={f.metrosMax} placeholder={String(maior)} onChange={(e) => muda('metrosMax', e.target.value)} />
                    </label>
                </div>
                <input type='range' aria-label='Volume mínimo' min='0' max={maior} step={PASSO} value={min}
                    onChange={(e) => muda('metrosMin', Math.min(Number(e.target.value), max) || '')} />
                <input type='range' aria-label='Volume máximo' min='0' max={maior} step={PASSO} value={max}
                    onChange={(e) => muda('metrosMax', Math.max(Number(e.target.value), min) === maior ? '' : Math.max(Number(e.target.value), min))} />
            </fieldset>
            <div className={styles.filtros}>
                <label className={styles.campo}>Fase
                    <select value={f.fase} onChange={(e) => muda('fase', e.target.value)}>
                        <option value=''>Todas</option>
                        {opcoesDe(dados.opcoes.fases)}
                        <option value='sem'>Sem fase marcada</option>
                    </select>
                </label>
                <label className={styles.campo}>Prova
                    <select value={f.prova} onChange={(e) => muda('prova', e.target.value)}>
                        <option value=''>Todas</option>
                        {opcoesDe(dados.opcoes.provas)}
                        <option value='sem'>Sem prova marcada</option>
                    </select>
                </label>
                <label className={styles.campo}>Modo
                    <select value={f.modo} onChange={(e) => muda('modo', e.target.value)}>
                        <option value=''>Todos</option>
                        {opcoesDe(dados.opcoes.modos)}
                    </select>
                </label>
                <label className={styles.campo}>Nado
                    <select value={f.nado} onChange={(e) => muda('nado', e.target.value)}>
                        <option value=''>Todos</option>
                        {opcoesDe(dados.opcoes.nados)}
                    </select>
                </label>
                <label className={styles.campo}>Equipamento
                    <select value={f.equipamento} onChange={(e) => muda('equipamento', e.target.value)}>
                        <option value=''>Todos</option>
                        <option value='nenhum'>Sem material</option>
                        {opcoesDe(dados.opcoes.equipamentos)}
                    </select>
                </label>
                {/* (as séries de referência, que servem de balizadoras — usuário, 2026-12-06) */}
                <label className={styles.campo}>Balizadora
                    <select value={f.parametro} onChange={(e) => muda('parametro', e.target.value)}>
                        <option value=''>Todas</option>
                        <option value='sim'>Só parâmetro de evolução</option>
                        <option value='nao'>Sem parâmetro de evolução</option>
                    </select>
                </label>
            </div>
            <div className={styles.topoSeries}>
                <p className={styles.vazio}>{lista.length} de {dados.series.length} séries</p>
                {filtrando && <div className={styles.acoes}><button type='button' onClick={() => setF(VAZIO)}>Limpar filtros</button></div>}
            </div>
            <ul className={styles.lista}>
                {lista.map((s) => (
                    <ItemDaSerie key={s.id} s={s} opcoes={dados.opcoes} onEditar={() => setEditando(s)} onAtivar={() => ativar(s)} onApagar={() => apagar(s)} />
                ))}
            </ul>
        </section>
    )
}
