import { useEffect, useMemo, useRef, useState } from 'react'
import { api } from '../../services/api'
import styles from './admin.module.css'

// Biblioteca nova de séries (usuário, 2026-12-01): o treinador cadastra cada série completa. O app só
// calcula os tempos, só diminui o volume e só tira material por segurança (Etapa 2). Enquanto ele não
// disser que terminou, os treinos continuam com a biblioteca atual.

const BLOCO_VAZIO = { repeticoes: '', porTempo: false, minutos: '', distancia: '', modo: '', nado: 'crawl', como: 'nadando', doMeio: false, deCima: false, trechos: null, troca: null, descanso: '', comFaixa: false, faixa: '', intervaloDepois: '' }
const numero = (v) => Number(String(v).replace(',', '.'))
const trechosParaEnvio = (t) => (t ? t.map((x) => ({ ...x, metros: numero(x.metros), nado: x.nado || null, como: x.como || null })) : null)
// Divide a repetição em 2 trechos (ex.: 75 = 50 + 25), para começar
const doisTrechos = (dist, modo) => {
    const d = numero(dist) || 50
    const a = d >= 50 ? d - 25 : d / 2
    return [{ metros: String(a), modo: '' }, { metros: String(d - a), modo: modo || 'forte' }]
}
const medidaDo = (b) => (b.porTempo ? (b.minutos ? `${b.minutos}'` : '?') : b.distancia || '?')
const MEDLEY = ['borboleta', 'costas', 'peito', 'crawl']
const NOVA = { objetivos: ['treino'], modelos: ['geral'], partes: [], fases: [], provas: [], niveis: [], outrosPublicos: [], tipo: '', vezes: 1, intervaloSeries: '', piramide: false, fixa: false, parametro: false, observacao: '', blocos: [{ ...BLOCO_VAZIO }], variacoes: [{ equipamentos: [[]] }] }

const celulaParaEnvio = (c, b) => (c && !Array.isArray(c) && typeof c === 'object'
    ? { alterna: c.alterna.map((x) => ({ ...x, vezes: Number(x.vezes ?? 1) || 1, trechos: b.porTempo ? null : trechosParaEnvio(x.trechos) })) } : c)
const paraEnvio = (f) => ({
    ...f,
    vezes: Number(f.vezes),
    intervaloSeries: f.intervaloSeries === '' || f.intervaloSeriesACada ? null : Number(f.intervaloSeries),
    nadosPorSerie: f.nadosPorSerie && Number(f.vezes) > 1
        ? Array.from({ length: Number(f.vezes) }, (_, k) => f.blocos.map((b, i) => celulaParaEnvio(f.nadosPorSerie[k]?.[i] ?? b.nado, b))) : null,
    blocos: f.blocos.map((b) => ({
        ...b, repeticoes: Number(b.repeticoes), distancia: b.porTempo ? null : Number(b.distancia),
        troca: b.porTempo ? null : b.troca ?? null,
        trechos: b.porTempo || b.alterna ? null : trechosParaEnvio(b.trechos),
        alterna: b.alterna ? b.alterna.map((x) => ({ ...x, vezes: Number(x.vezes ?? 1) || 1, trechos: b.porTempo ? null : trechosParaEnvio(x.trechos) })) : null,
        tempo: b.porTempo ? Math.round(Number(String(b.minutos).replace(',', '.')) * 60) : null, descanso: b.descanso === '' ? null : Number(b.descanso),
        faixa: b.comFaixa && !b.porTempo && Number(b.distancia) >= 150 ? Number(b.faixa) : null, comFaixa: undefined,
        intervaloDepois: b.intervaloDepois === '' || b.intervaloDepois === undefined ? null : Number(b.intervaloDepois),
    })),
})

const doServidor = (s) => ({
    id: s.id, objetivos: s.objetivos ?? [s.objetivo ?? 'treino'], partes: s.partes ?? [s.parte], fases: s.fases ?? [], provas: s.provas ?? [], niveis: s.niveis ?? [], outrosPublicos: s.outrosPublicos ?? [], tipo: s.tipo, vezes: s.vezes, intervaloSeries: s.intervaloSeries ?? '', intervaloSeriesACada: Boolean(s.intervaloSeriesACada), nadosPorSerie: s.nadosPorSerie ?? null,
    piramide: s.piramide, fixa: s.fixa, travada: Boolean(s.travada), modelos: s.modelos ?? ['geral'], parametro: s.parametro, observacao: s.observacao ?? '',
    blocos: s.blocos.map((b, i) => ({
        ...b, descanso: b.descanso ?? '', comFaixa: b.faixa != null, faixa: b.faixa ?? '', porTempo: Boolean(b.tempo), minutos: b.tempo ? String(b.tempo / 60) : '', distancia: b.distancia ?? '',
        intervaloDepois: b.intervaloDepois ?? (i < s.blocos.length - 1 ? s.intervaloBlocos ?? s.intervaloDegraus ?? '' : ''),
    })),
    variacoes: s.variacoes,
})

export const SeriesAdmin = () => {
    const [dados, setDados] = useState(null)
    const [filtro, setFiltro] = useState('')
    const [nivelFiltro, setNivelFiltro] = useState('')
    const [tipoFiltro, setTipoFiltro] = useState('')
    const [objetivo, setObjetivo] = useState('treino')
    const [editando, setEditando] = useState(null) // formulário aberto (nova ou existente)
    const [erro, setErro] = useState('')

    const carregar = () => api('/admin/series').then(setDados).catch((err) => setErro(err.message))
    useEffect(() => {
        carregar()
    }, [])

    if (!dados) return erro ? <p className={styles.erro} role='alert'>{erro}</p> : <p>Carregando…</p>
    const nomeDa = Object.fromEntries(dados.opcoes.partes)
    // Filtros para achar a série (usuário, 2026-12-04): parte do treino, nível (grupo) e tipo
    const doNivel = (s) => !nivelFiltro || [s, ...(s.outrosPublicos ?? [])].some((p) => (nivelFiltro === 'sem' ? !p.niveis?.length : (p.niveis ?? []).some((n) => n.startsWith(nivelFiltro))))
    const lista = dados.series.filter((s) => (s.objetivos ?? [s.objetivo ?? 'treino']).includes(objetivo) && (!filtro || (s.partes ?? [s.parte]).includes(filtro)) &&
        doNivel(s) && (!tipoFiltro || s.tipo === tipoFiltro))
    // Cada série no seu lugar: separadas pela parte do treino, como na biblioteca atual
    const grupos = (filtro ? [filtro] : dados.opcoes.partes.map(([p]) => p))
        .map((p) => [p, lista.filter((s) => (s.partes ?? [s.parte]).includes(p))]).filter(([, itens]) => itens.length)

    const ativar = async (s) => {
        await api(`/admin/series/${s.id}`, { method: 'PATCH', body: { ativa: !s.ativa } }).catch((err) => setErro(err.message))
        carregar()
    }
    const apagar = async (s) => {
        if (!window.confirm('Apagar esta série? (para só tirar dos treinos, use "Desativar")')) return
        await api(`/admin/series/${s.id}`, { method: 'DELETE' }).catch((err) => setErro(err.message))
        carregar()
    }

    if (editando) {
        return <FormDaSerie opcoes={dados.opcoes} inicial={editando} onCancelar={() => setEditando(null)} onSalvo={() => { setEditando(null); carregar() }} onSalvoContinua={carregar} />
    }
    return (
        <section className={styles.bloco}>
            <div className={styles.topoSeries}>
                <h3>Biblioteca nova ({dados.series.length} {dados.series.length === 1 ? 'série' : 'séries'} no total)</h3>
                <button type='button' className={styles.botao} onClick={() => setEditando({ ...NOVA, objetivos: [objetivo] })}>Nova série</button>
            </div>
            <p className={styles.vazio}>Os treinos ainda usam a biblioteca atual. A troca acontece quando você disser que esta terminou.</p>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            <div className={styles.abas}>
                {dados.opcoes.objetivos.map(([v, n]) => (
                    <button key={v} type='button' aria-pressed={objetivo === v} onClick={() => setObjetivo(v)}>{n}</button>
                ))}
            </div>
            <label className={styles.campo}>
                Parte do treino
                <select value={filtro} onChange={(e) => setFiltro(e.target.value)}>
                    <option value=''>Todas</option>
                    {dados.opcoes.partes.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
            </label>
            <label className={styles.campo}>
                Nível
                <select value={nivelFiltro} onChange={(e) => setNivelFiltro(e.target.value)}>
                    <option value=''>Todos</option>
                    <option value='iniciante'>Iniciante</option>
                    <option value='intermediario'>Intermediário</option>
                    <option value='avancado'>Avançado</option>
                    <option value='elite'>Elite</option>
                    <option value='sem'>Sem nível marcado (vale para todos)</option>
                </select>
            </label>
            <label className={styles.campo}>
                Tipo
                <select value={tipoFiltro} onChange={(e) => setTipoFiltro(e.target.value)}>
                    <option value=''>Todos</option>
                    {dados.opcoes.tipos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
            </label>
            {lista.length === 0 && <p className={styles.vazio}>Nenhuma série aqui ainda.</p>}
            {grupos.map(([parte, itens]) => (
            <div key={parte}>
            <h4>{nomeDa[parte]} ({itens.length})</h4>
            <ul className={styles.lista}>
                {itens.map((s) => (
                    <ItemDaSerie key={s.id} s={s} opcoes={dados.opcoes} onEditar={() => setEditando(doServidor(s))} onAtivar={() => ativar(s)} onApagar={() => apagar(s)} />
                ))}
            </ul>
            </div>
            ))}
        </section>
    )
}

// Público (usuário, 2026-12-05): fases, níveis e provas; a série pode ter mais de um (a mesma série para
// outro grupo de atletas)

// Editar uma série vinda do servidor (aba Buscar séries)
export const EditarSerie = ({ opcoes, serie, onFechar, onAtualizar }) => (
    <FormDaSerie opcoes={opcoes} inicial={doServidor(serie)} onCancelar={onFechar} onSalvo={onFechar} onSalvoContinua={onAtualizar} />
)

// Uma série na lista (aba Séries e aba Buscar séries)
export const ItemDaSerie = ({ s, opcoes, onEditar, onAtivar, onApagar }) => {
    const nomeDa = Object.fromEntries(opcoes.partes)
    const tipoDa = Object.fromEntries(opcoes.tipos)
    const faseDa = Object.fromEntries(opcoes.fases ?? [])
    const provaDa = Object.fromEntries(opcoes.provas ?? [])
    const nivelDa = Object.fromEntries(opcoes.niveis ?? [])
    return (
        <li className={s.ativa ? '' : styles.inativa}>
            <p className={styles.quem}>
                nº {s.id} · {(s.partes ?? [s.parte]).map((p) => nomeDa[p]).join(' + ')} · {tipoDa[s.tipo]}{s.metros ? ` · ${s.metros} m` : ''}{s.minutos ? ` · ${s.minutos} min` : ''}
                {s.fases?.length ? ` · ${s.fases.map((x) => faseDa[x]).join(' + ')}` : ''}
                {s.niveis?.length ? ` · ${s.niveis.map((x) => nivelDa[x]).join(', ')}` : ''}
                {s.provas?.length ? ` · provas de ${s.provas.map((x) => provaDa[x]).join(' + ')}` : ''}
                {(s.outrosPublicos ?? []).map((p) => ` · ou: ${[p.fases.map((x) => faseDa[x]).join(' + '), p.niveis.map((x) => nivelDa[x]).join(', '), p.provas.length ? `provas de ${p.provas.map((x) => provaDa[x]).join(' + ')}` : ''].filter(Boolean).join(' · ') || 'todos'}`).join('')}
                {s.piramide ? ' · pirâmide' : ''}{s.fixa ? ' · fixa' : ''}{s.travada ? ' · 🔒' : ''}{s.parametro ? ' · parâmetro' : ''}{(s.modelos ?? ['geral']).join() === 'geral' ? '' : (s.modelos ?? []).includes('geral') ? ' · Geral e Específico' : ' · só Específico'}{s.ativa ? '' : ' · desativada'}
            </p>
            <pre className={styles.texto}>{s.texto}</pre>
            {s.variacoes.length > 1 && <p className={styles.vazio}>{s.variacoes.length} variações de equipamento</p>}
            {s.observacao && <p>{s.observacao}</p>}
            <div className={styles.acoes}>
                <button type='button' onClick={onEditar}>Editar</button>
                <button type='button' onClick={onAtivar}>{s.ativa ? 'Desativar' : 'Ativar'}</button>
                <button type='button' className={styles.excluir} onClick={onApagar}>Apagar</button>
            </div>
        </li>
    )
}

const Publico = ({ titulo, opcoes, valor, onChange, onTirar }) => {
    const troca = (campo, v) => onChange({ [campo]: valor[campo].includes(v) ? valor[campo].filter((x) => x !== v) : [...valor[campo], v] })
    const grupo = (campo, legenda, lista) => (
        <fieldset className={styles.grupo}>
            <legend>{legenda}</legend>
            <div className={styles.opcoes}>
                {lista.map(([v, n]) => (
                    <label key={v} className={styles.marca}><input type='checkbox' checked={valor[campo].includes(v)} onChange={() => troca(campo, v)} /> {n}</label>
                ))}
            </div>
        </fieldset>
    )
    const campos = (
        <>
            {grupo('fases', 'Fases em que é usada com prioridade (uma ou mais; nenhuma = qualquer fase)', opcoes.fases)}
            {grupo('niveis', 'Níveis (um ou mais; nenhum = todos os níveis)', opcoes.niveis ?? [])}
            {grupo('provas', 'Para provas de (uma ou mais; nenhuma = qualquer prova; no condicionamento todas valem)', opcoes.provas ?? [])}
        </>
    )
    if (!titulo) return campos
    return (
        <div className={styles.variacao}>
            <p className={styles.quem}>{titulo}{onTirar && <button type='button' className={styles.excluir} onClick={onTirar}>Tirar</button>}</p>
            {campos}
        </div>
    )
}

// Alternar modo e nado a cada repetição (no bloco, ou num bloco de uma série): itens com repetições,
// modo, como, nado, troca de nado e trechos
const EditorAlterna = ({ lista, bloco, opcoes, onde, onChange }) => {
    const muda = (k, campo, valor) => onChange(lista.map((y, m) => (m === k ? { ...y, [campo]: valor } : y)))
    return (
        <>
            {lista.map((x, k) => (
                <div key={k} className={styles.trocaNados}>
                    <span className={styles.numero}>{k + 1}º</span>
                    <label className={styles.trocaNados}>
                        <input type='number' min='1' className={styles.curto} aria-label={`Quantas repetições no ${k + 1}º item ${onde}`} value={x.vezes ?? 1} onChange={(e) => muda(k, 'vezes', e.target.value)} /> rep.
                    </label>
                    {!x.trechos && (
                        <select aria-label={`Modo da ${k + 1}ª repetição ${onde}`} value={x.modo} onChange={(e) => muda(k, 'modo', e.target.value)}>
                            {opcoes.modos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                        </select>
                    )}
                    <select aria-label={`Como na ${k + 1}ª repetição ${onde}`} value={x.como ?? 'nadando'} onChange={(e) => muda(k, 'como', e.target.value)}>
                        {(opcoes.comos ?? [['nadando', 'Nadando']]).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                    </select>
                    {!x.troca && (
                        <select aria-label={`Nado da ${k + 1}ª repetição ${onde}`} value={x.nado} onChange={(e) => muda(k, 'nado', e.target.value)}>
                            {opcoes.nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                        </select>
                    )}
                    {!bloco.porTempo && (
                        <select aria-label={`Troca de nado da ${k + 1}ª repetição ${onde}`} value={x.troca?.aCada ?? ''}
                            onChange={(e) => muda(k, 'troca', e.target.value ? { aCada: Number(e.target.value), nados: x.troca?.nados ?? [x.nado === 'medley' ? 'borboleta' : x.nado, 'crawl'] } : null)}>
                            <option value=''>Sem troca</option>
                            <option value='25'>Ida e volta (25 m)</option>
                            <option value='50'>Troca a cada 50 m</option>
                            <option value='100'>Troca a cada 100 m</option>
                        </select>
                    )}
                    {x.troca && !bloco.porTempo && x.troca.nados.map((nd, m) => (
                        <select key={m} aria-label={`${m + 1}º nado da ${k + 1}ª repetição ${onde}`} value={nd}
                            onChange={(e) => muda(k, 'troca', { ...x.troca, nados: x.troca.nados.map((y, z) => (z === m ? e.target.value : y)) })}>
                            {opcoes.nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                        </select>
                    ))}
                    {x.troca && !bloco.porTempo && x.troca.nados.length < 4 && <button type='button' onClick={() => muda(k, 'troca', { ...x.troca, nados: [...x.troca.nados, 'crawl'] })}>+ Nado</button>}
                    {x.troca && !bloco.porTempo && x.troca.nados.length > 2 && <button type='button' onClick={() => muda(k, 'troca', { ...x.troca, nados: x.troca.nados.slice(0, -1) })}>− Nado</button>}
                    {!bloco.porTempo && (
                        <label className={styles.marca}><input type='checkbox' checked={Boolean(x.trechos)} onChange={(e) => muda(k, 'trechos', e.target.checked ? doisTrechos(bloco.distancia, x.modo) : null)} /> Trechos</label>
                    )}
                    {x.trechos && !bloco.porTempo && <Trechos trechos={x.trechos} opcoes={opcoes} rotulo={`do ${k + 1}º item ${onde}`} onChange={(t) => muda(k, 'trechos', t)} />}
                </div>
            ))}
            <div className={styles.trocaNados}>
                {lista.length < 20 && <button type='button' onClick={() => onChange([...lista, { ...lista.at(-1) }])}>+ Repetição</button>}
                {lista.length > 2 && <button type='button' onClick={() => onChange(lista.slice(0, -1))}>− Repetição</button>}
            </div>
            <small>Cada item vale para o nº de repetições dele (ex.: 4 rep. de A1, depois 4 de A2). Se a soma for menor que as repetições do bloco, a sequência se repete até fechar.</small>
        </>
    )
}

// Nado de um bloco numa série (usuário, 2026-12-05): um nado, ou alternando a cada repetição (crawl / estilo)
const NadoDaSerie = ({ rotulo, aria, nados, valor, onChange, bloco, opcoes }) => {
    // Alternando modo e nado a cada repetição só nesta série (usuário, 2026-12-05): { alterna: [...] }
    if (valor && !Array.isArray(valor) && typeof valor === 'object') {
        return (
            <div className={`${styles.campo} ${styles.intervaloDepois}`}>
                <span>{rotulo}: alternando modo e nado <button type='button' onClick={() => onChange(valor.alterna[0]?.nado ?? 'crawl')}>Desfazer</button></span>
                <EditorAlterna lista={valor.alterna} bloco={bloco} opcoes={opcoes} onde={aria} onChange={(alterna) => onChange({ alterna })} />
            </div>
        )
    }
    const lista = Array.isArray(valor) ? valor : [valor]
    const opcoesDeNado = nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)
    const item = (nado) => ({ modo: bloco.alterna?.[0]?.modo ?? bloco.modo ?? '', nado, como: 'nadando', vezes: 1 })
    return (
        <div className={styles.campo}>
            <span>{rotulo}</span>
            <div className={styles.trocaNados}>
                {lista.map((nd, m) => (
                    <select key={m} aria-label={lista.length > 1 ? `${m + 1}º nado ${aria}` : `Nado ${aria}`} value={nd}
                        onChange={(e) => onChange(lista.length > 1 ? lista.map((y, z) => (z === m ? e.target.value : y)) : e.target.value)}>
                        {opcoesDeNado}
                    </select>
                ))}
                {lista.length < 6 && <button type='button' onClick={() => onChange([...lista, 'crawl'])}>{lista.length === 1 ? 'Alternar' : '+ Nado'}</button>}
                {lista.length > 1 && <button type='button' onClick={() => onChange(lista.length === 2 ? lista[0] : lista.slice(0, -1))}>− Nado</button>}
                <button type='button' onClick={() => onChange({ alterna: (lista.length > 1 ? lista : [lista[0], lista[0]]).map(item) })}>Alternar modo e nado</button>
            </div>
        </div>
    )
}

// Trechos dentro da repetição (usuário, 2026-12-05): ex.: 75 = 50 nadando + 25 forte
// (cada trecho com nado e "como" próprios, opcionais: ex.: 50 borboleta + 25 costas; 25 Forte + 25 perna de costas)
const Trechos = ({ trechos, opcoes, rotulo, onChange }) => (
    <div className={`${styles.trocaNados} ${styles.trechos}`}>
        {trechos.map((t, m) => (
            <span key={m} className={styles.trecho}>
                {m > 0 && '+'}
                <input type='number' min='5' step='2.5' className={styles.curto} aria-label={`Metros do ${m + 1}º trecho ${rotulo}`} value={t.metros}
                    onChange={(e) => onChange(trechos.map((y, z) => (z === m ? { ...y, metros: e.target.value } : y)))} />
                <select aria-label={`Modo do ${m + 1}º trecho ${rotulo}`} value={t.modo} onChange={(e) => onChange(trechos.map((y, z) => (z === m ? { ...y, modo: e.target.value } : y)))}>
                    {opcoes.modos.map(([v, n]) => <option key={v} value={v}>{v ? n : 'Nadando'}</option>)}
                </select>
                <select aria-label={`Como do ${m + 1}º trecho ${rotulo}`} value={t.como ?? ''} onChange={(e) => onChange(trechos.map((y, z) => (z === m ? { ...y, como: e.target.value || null } : y)))}>
                    <option value=''>Como a repetição</option>
                    {(opcoes.comos ?? []).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
                <select aria-label={`Nado do ${m + 1}º trecho ${rotulo}`} value={t.nado ?? ''} onChange={(e) => onChange(trechos.map((y, z) => (z === m ? { ...y, nado: e.target.value || null } : y)))}>
                    <option value=''>Nado da repetição</option>
                    {opcoes.nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
            </span>
        ))}
        {trechos.length < 6 && <button type='button' onClick={() => onChange([...trechos, { metros: '25', modo: '' }])}>+ Trecho</button>}
        {trechos.length > 2 && <button type='button' onClick={() => onChange(trechos.slice(0, -1))}>− Trecho</button>}
    </div>
)

export const FormDaSerie = ({ opcoes, inicial, onCancelar, onSalvo, onSalvoContinua }) => {
    const [f, setF] = useState(inicial)
    const [conferencia, setConferencia] = useState(null)
    const [erro, setErro] = useState('')
    const [salvando, setSalvando] = useState(false)
    const espera = useRef(null)
    const muda = (campo, valor) => setF((x) => ({ ...x, [campo]: valor }))
    const envio = useMemo(() => paraEnvio(f), [f])
    // Metragem de 5 em 5 m: provas de 50 ou 100 m, ou série de velocidade
    const livre = [f, ...(f.outrosPublicos ?? [])].some((x) => x.provas.some((p) => p === '50' || p === '100')) || f.tipo === 'velocidade' || f.partes.includes('velocidade')

    // Enquanto escreve: confere (erros, texto, metros e séries iguais), sem salvar
    useEffect(() => {
        clearTimeout(espera.current)
        espera.current = setTimeout(() => {
            api('/admin/series/conferir', { method: 'POST', body: envio }).then(setConferencia).catch(() => {})
        }, 400)
        return () => clearTimeout(espera.current)
    }, [envio])

    const mudaBloco = (i, campo, valor) => setF((x) => ({ ...x, blocos: x.blocos.map((b, k) => (k === i ? { ...b, [campo]: valor } : b)) }))
    // Troca de nado (ida borboleta e volta crawl; medley a cada 25, 50 ou 100 m)
    const mudaTroca = (i, aCada) => setF((x) => ({
        ...x, blocos: x.blocos.map((b, k) => (k !== i ? b : !aCada ? { ...b, troca: null }
            : { ...b, troca: { aCada: Number(aCada), nados: b.troca?.nados ?? [b.nado === 'medley' ? 'borboleta' : b.nado, 'crawl'] } })),
    }))
    const mudaNadoDaTroca = (i, k, nado) => setF((x) => ({
        ...x, blocos: x.blocos.map((b, j) => {
            if (j !== i) return b
            const nados = [...b.troca.nados]
            if (nado === null) nados.splice(k, 1)
            else nados[k] = nado
            return { ...b, troca: { ...b.troca, nados } }
        }),
    }))
    const addBloco = () => setF((x) => ({
        ...x, blocos: [...x.blocos, { ...BLOCO_VAZIO, modo: x.blocos.at(-1)?.modo ?? '', nado: x.blocos.at(-1)?.nado ?? 'crawl' }],
        variacoes: x.variacoes.map((v) => (v.porSerie ? { porSerie: v.porSerie.map((s) => [...s, []]) } : { ...v, equipamentos: [...(v.equipamentos ?? []), []] })),
    }))
    const tiraBloco = (i) => setF((x) => ({
        ...x, blocos: x.blocos.filter((_, k) => k !== i),
        nadosPorSerie: x.nadosPorSerie ? x.nadosPorSerie.map((s) => s.filter((_, k) => k !== i)) : null,
        variacoes: x.variacoes.map((v) => (v.porSerie ? { porSerie: v.porSerie.map((s) => s.filter((_, k) => k !== i)) } : {
            equipamentos: (v.equipamentos ?? []).filter((_, k) => k !== i),
            // (o material por repetição acompanha o bloco: os de depois descem uma posição)
            porRepeticao: Object.fromEntries(Object.entries(v.porRepeticao ?? {}).filter(([k]) => Number(k) !== i).map(([k, m]) => [Number(k) > i ? Number(k) - 1 : Number(k), m])),
        })),
    }))
    // Material de um bloco: na variação vi, série si (com material diferente em cada série) ou em todas
    const alterna = (lista = [], eq) => (lista.includes(eq) ? lista.filter((e) => e !== eq) : [...lista, eq])
    const trocaEquip = (vi, bi, eq, si = null) => setF((x) => ({
        ...x,
        variacoes: x.variacoes.map((v, k) => {
            if (k !== vi) return v
            if (si !== null) {
                return { porSerie: Array.from({ length: Number(x.vezes) }, (_, sk) => x.blocos.map((_, b) => (sk === si && b === bi ? alterna(v.porSerie?.[sk]?.[b], eq) : v.porSerie?.[sk]?.[b] ?? []))) }
            }
            return { equipamentos: x.blocos.map((_, b) => (b === bi ? alterna(v.equipamentos?.[b], eq) : v.equipamentos?.[b] ?? [])) }
        }),
    }))
    // Equipamento diferente em cada série (usuário, 2026-12-01): liga copiando o material para cada série
    const porSerie = f.variacoes.some((v) => v.porSerie)
    const trocaPorSerie = (ligar) => setF((x) => ({
        ...x,
        variacoes: x.variacoes.map((v) => (ligar
            ? { porSerie: Array.from({ length: Number(x.vezes) }, () => x.blocos.map((_, b) => [...(v.equipamentos?.[b] ?? [])])) }
            : { equipamentos: x.blocos.map((_, b) => [...(v.porSerie?.[0]?.[b] ?? [])]) })),
    }))
    // Material diferente em cada repetição do bloco (usuário, 2026-12-01): liga copiando o material do bloco
    const trocaPorRepeticao = (vi, bi, ligar) => setF((x) => ({
        ...x,
        variacoes: x.variacoes.map((v, k) => {
            if (k !== vi) return v
            const porRepeticao = { ...(v.porRepeticao ?? {}) }
            if (ligar) porRepeticao[bi] = Array.from({ length: Number(x.blocos[bi].repeticoes) }, () => [...(v.equipamentos?.[bi] ?? [])])
            else delete porRepeticao[bi]
            return { ...v, porRepeticao }
        }),
    }))
    const trocaEquipRep = (vi, bi, r, eq) => setF((x) => ({
        ...x,
        variacoes: x.variacoes.map((v, k) => (k !== vi ? v : {
            ...v, porRepeticao: { ...v.porRepeticao, [bi]: v.porRepeticao[bi].map((m, rr) => (rr === r ? alterna(m, eq) : m)) },
        })),
    }))
    const addVariacao = () => setF((x) => ({
        ...x,
        variacoes: [...x.variacoes, porSerie
            ? { porSerie: Array.from({ length: Number(x.vezes) }, () => x.blocos.map(() => [])) }
            : { equipamentos: x.blocos.map(() => []) }],
    }))
    const tiraVariacao = (vi) => setF((x) => ({ ...x, variacoes: x.variacoes.filter((_, k) => k !== vi) }))
    const trocaParte = (p) => muda('partes', f.partes.includes(p) ? f.partes.filter((x) => x !== p) : [...f.partes, p])

    // Salvar e fazer outra versão (usuário, 2026-12-05): salva e deixa o formulário preenchido, como uma série
    // nova, para trocar só o nado (crawl, estilo, misto) sem abrir outra aba
    const [salva, setSalva] = useState('')
    const salvar = async (continuar = false) => {
        setSalvando(true)
        setErro('')
        setSalva('')
        try {
            const r = await api(f.id ? `/admin/series/${f.id}` : '/admin/series', { method: f.id ? 'PUT' : 'POST', body: envio })
            if (!continuar) return onSalvo()
            setF((x) => ({ ...x, id: undefined }))
            setSalva(`Série nº ${r?.serie?.id ?? f.id} salva. Troque o nado (ou o que quiser) e salve a próxima versão.`)
            onSalvoContinua?.()
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    // Igual a outra, só muda o equipamento: junta as variações nela (sem criar outra série)
    const juntar = async (id) => {
        setSalvando(true)
        setErro('')
        try {
            await api(`/admin/series/${id}/variacoes`, { method: 'POST', body: envio })
            onSalvo()
        } catch (err) {
            setErro(err.message)
        } finally {
            setSalvando(false)
        }
    }

    const iguais = conferencia?.iguais ?? []
    return (
        <section className={styles.bloco}>
            <h3>{f.id ? `Editar a série nº ${f.id}` : 'Nova série'}</h3>

            <fieldset className={styles.grupo}>
                <legend>Para quem</legend>
                <div className={styles.opcoes}>
                    {opcoes.objetivos.map(([v, n]) => (
                        <label key={v} className={styles.marca}><input type='checkbox' checked={f.objetivos.includes(v)} onChange={() => muda('objetivos', f.objetivos.includes(v) ? f.objetivos.filter((x) => x !== v) : [...f.objetivos, v])} /> {n}</label>
                    ))}
                </div>
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Modelo da preparação (um ou os dois)</legend>
                <div className={styles.opcoes}>
                    {(opcoes.modelos ?? []).map(([v, n]) => {
                        const atuais = f.modelos ?? ['geral']
                        return <label key={v} className={styles.marca}><input type='checkbox' checked={atuais.includes(v)} onChange={() => muda('modelos', atuais.includes(v) ? atuais.filter((x) => x !== v) : [...atuais, v])} /> {n}</label>
                    })}
                </div>
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Rótulo: onde a série entra (uma ou mais partes)</legend>
                <div className={styles.opcoes}>
                    {opcoes.partes.map(([v, n]) => (
                        <label key={v} className={styles.marca}><input type='checkbox' checked={f.partes.includes(v)} onChange={() => trocaParte(v)} /> {n}</label>
                    ))}
                </div>
            </fieldset>

            <Publico titulo={f.outrosPublicos?.length ? 'Público 1' : null} opcoes={opcoes} valor={f} onChange={(x) => setF((y) => ({ ...y, ...x }))} />
            {(f.outrosPublicos ?? []).map((pub, k) => (
                <Publico key={k} titulo={`Público ${k + 2}`} opcoes={opcoes} valor={pub}
                    onChange={(x) => muda('outrosPublicos', f.outrosPublicos.map((y, z) => (z === k ? { ...y, ...x } : y)))}
                    onTirar={() => muda('outrosPublicos', f.outrosPublicos.filter((_, z) => z !== k))} />
            ))}
            {(f.outrosPublicos ?? []).length < 4 && (
                <p><button type='button' onClick={() => muda('outrosPublicos', [...(f.outrosPublicos ?? []), { fases: [], niveis: [], provas: [] }])}>+ Outro público</button>{' '}
                    <small>A mesma série (idêntica) para outro grupo de atletas, com fases, níveis e provas próprios.</small></p>
            )}

            <div className={styles.linha}>
                <label className={styles.campo}>Tipo
                    <select value={f.tipo} onChange={(e) => muda('tipo', e.target.value)}>
                        <option value=''>Escolha</option>
                        {opcoes.tipos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                    </select>
                </label>
                <label className={styles.campo}>Nº de séries
                    <input type='number' min='1' max='20' value={f.vezes} onChange={(e) => muda('vezes', e.target.value)} />
                </label>
                {Number(f.vezes) > 1 && (
                    <label className={styles.campo}>Intervalo entre as séries
                        <select value={f.intervaloSeriesACada ? 'acada' : 'seg'} onChange={(e) => muda('intervaloSeriesACada', e.target.value === 'acada')}>
                            <option value='seg'>Em segundos</option>
                            <option value='acada'>Igual ao a cada (saída)</option>
                        </select>
                    </label>
                )}
                {!(f.intervaloSeriesACada && Number(f.vezes) > 1) && (
                    <label className={styles.campo}>Intervalo entre as séries (seg, opcional)
                        <input type='number' min='5' value={f.intervaloSeries} onChange={(e) => muda('intervaloSeries', e.target.value)} />
                    </label>
                )}
            </div>

            <div className={styles.opcoes}>
                <label className={styles.marca}><input type='checkbox' checked={f.piramide} onChange={(e) => muda('piramide', e.target.checked)} /> Pirâmide</label>
                <label className={styles.marca}><input type='checkbox' checked={f.fixa} onChange={(e) => muda('fixa', e.target.checked)} /> Série fixa (o app nunca diminui: entra inteira ou escolhe outra)</label>
                <label className={styles.marca}><input type='checkbox' checked={Boolean(f.travada)} onChange={(e) => muda('travada', e.target.checked)} /> 🔒 Travar repetições e metragem (o app só muda o nº de séries)</label>
                <label className={styles.marca}><input type='checkbox' checked={f.parametro} onChange={(e) => muda('parametro', e.target.checked)} /> Parâmetro de evolução (série de referência: o atleta repete para comparar)</label>
            </div>

            <fieldset className={styles.grupo}>
                <legend>{f.piramide ? 'Degraus (na ordem)' : 'Blocos'}</legend>
                {f.blocos.map((b, i) => (
                    <div key={i} className={styles.blocoSerie}>
                        <span className={styles.numero}>{i + 1}</span>
                        <label className={styles.campo}>Repetições<input type='number' min='1' value={b.repeticoes} onChange={(e) => mudaBloco(i, 'repeticoes', e.target.value)} /></label>
                        <label className={styles.campo}>Por
                            <select value={b.porTempo ? 'tempo' : 'metros'} onChange={(e) => mudaBloco(i, 'porTempo', e.target.value === 'tempo')}>
                                <option value='metros'>Metragem</option>
                                <option value='tempo'>Tempo</option>
                            </select>
                        </label>
                        {b.porTempo
                            ? <label className={styles.campo}>Tempo (min)<input type='number' min='0.5' step='0.5' value={b.minutos} onChange={(e) => mudaBloco(i, 'minutos', e.target.value)} /></label>
                            : <label className={styles.campo}>Metragem (m)<input type='number' min={livre ? 5 : 25} step={livre ? 2.5 : 25} value={b.distancia} onChange={(e) => mudaBloco(i, 'distancia', e.target.value)} /></label>}
                        {!b.alterna && !b.trechos && <label className={styles.campo}>Modo
                            <select value={b.modo} onChange={(e) => mudaBloco(i, 'modo', e.target.value)}>
                                {opcoes.modos.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                            </select>
                        </label>}
                        {(!b.troca || b.porTempo) && !b.alterna && (
                            <label className={styles.campo}>Nado
                                <select value={b.nado} onChange={(e) => mudaBloco(i, 'nado', e.target.value)}>
                                    {opcoes.nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                                </select>
                            </label>
                        )}
                        {!b.alterna && (
                            <label className={styles.campo}>Como
                                <select value={b.como ?? 'nadando'} onChange={(e) => mudaBloco(i, 'como', e.target.value)}>
                                    {(opcoes.comos ?? [['nadando', 'Nadando']]).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                                </select>
                            </label>
                        )}
                        {!b.porTempo && (
                            <>
                                <label className={styles.marca}><input type='checkbox' checked={Boolean(b.doMeio)} onChange={(e) => { mudaBloco(i, 'doMeio', e.target.checked); if (e.target.checked) mudaBloco(i, 'deCima', false) }} /> Saída do meio da piscina</label>
                                <label className={styles.marca}><input type='checkbox' checked={Boolean(b.deCima)} onChange={(e) => { mudaBloco(i, 'deCima', e.target.checked); if (e.target.checked) mudaBloco(i, 'doMeio', false) }} /> Saída de cima</label>
                            </>
                        )}
                        {!b.porTempo && !b.alterna && (
                            <div className={`${styles.campo} ${styles.intervaloDepois}`}>
                                <label className={styles.marca}>
                                    <input type='checkbox' checked={Boolean(b.trechos)} onChange={(e) => mudaBloco(i, 'trechos', e.target.checked ? doisTrechos(b.distancia, b.modo) : null)} /> Dividir a repetição em trechos (ex.: 50 nadando + 25 forte)
                                </label>
                                {b.trechos && <Trechos trechos={b.trechos} opcoes={opcoes} rotulo={`do bloco ${i + 1}`} onChange={(t) => mudaBloco(i, 'trechos', t)} />}
                            </div>
                        )}
                        {!b.porTempo && !b.alterna && (
                        <label className={styles.campo}>Troca de nado a cada
                            <select value={b.troca?.aCada ?? ''} onChange={(e) => mudaTroca(i, e.target.value)}>
                                <option value=''>Não troca</option>
                                <option value='25'>25 m (ida e volta)</option>
                                <option value='50'>50 m</option>
                                <option value='100'>100 m</option>
                            </select>
                        </label>
                        )}
                        {b.troca && !b.porTempo && !b.alterna && (
                            <div className={`${styles.campo} ${styles.intervaloDepois}`}>
                                <span>Nados, na ordem da troca</span>
                                <div className={styles.trocaNados}>
                                    {b.troca.nados.map((nd, k) => (
                                        <select key={k} aria-label={`${k + 1}º nado do bloco ${i + 1}`} value={nd} onChange={(e) => mudaNadoDaTroca(i, k, e.target.value)}>
                                            {opcoes.nados.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                                        </select>
                                    ))}
                                    {b.troca.nados.length < 4 && <button type='button' onClick={() => mudaNadoDaTroca(i, b.troca.nados.length, 'crawl')}>+ Nado</button>}
                                    {b.troca.nados.length > 2 && <button type='button' onClick={() => mudaNadoDaTroca(i, b.troca.nados.length - 1, null)}>− Nado</button>}
                                    <button type='button' onClick={() => mudaBloco(i, 'troca', { ...b.troca, nados: [...MEDLEY] })}>Medley</button>
                                </div>
                            </div>
                        )}
                        <div className={`${styles.campo} ${styles.intervaloDepois}`}>
                            <label className={styles.marca}>
                                <input type='checkbox' checked={Boolean(b.alterna)} onChange={(e) => mudaBloco(i, 'alterna', e.target.checked ? [{ modo: b.modo, nado: b.nado === 'medley' ? 'crawl' : b.nado }, { modo: b.modo, nado: b.nado === 'medley' ? 'crawl' : b.nado }] : null)} /> Alternar modo e nado a cada repetição (ex.: 1 de 5 AC, 1 de NEG; ou em grupos: 1ª–4ª, 5ª–8ª)
                            </label>
                            {b.alterna && (
                                <>
                                    <EditorAlterna lista={b.alterna} bloco={b} opcoes={opcoes} onde={`do bloco ${i + 1}`} onChange={(l) => mudaBloco(i, 'alterna', l)} />
                                </>
                            )}
                        </div>
                        <label className={styles.campo}>Descanso entre as repetições (seg, opcional)<input type='number' min='5' value={b.descanso} onChange={(e) => mudaBloco(i, 'descanso', e.target.value)} /></label>
                        {!b.porTempo && Number(b.distancia) >= 150 && (
                            <div className={`${styles.campo} ${styles.intervaloDepois}`}>
                                <label className={styles.marca}><input type='checkbox' checked={Boolean(b.comFaixa)} onChange={(e) => mudaBloco(i, 'comFaixa', e.target.checked)} /> Tempo em faixa (de cima = saída do atleta − descanso mínimo; de baixo = 10" a menos)</label>
                                {b.comFaixa && <label className={styles.campo}>Descanso mínimo (seg)<input type='number' min='5' value={b.faixa} onChange={(e) => mudaBloco(i, 'faixa', e.target.value)} /></label>}
                            </div>
                        )}
                        {f.blocos.length > 1 && <button type='button' className={styles.excluir} onClick={() => tiraBloco(i)} aria-label={`Tirar o bloco ${i + 1}`}>Tirar</button>}
                        {i < f.blocos.length - 1 && (
                            <label className={`${styles.campo} ${styles.intervaloDepois}`}>Intervalo até o bloco {i + 2} (seg, opcional; vazio = sem intervalo)
                                <input type='number' min='5' value={b.intervaloDepois ?? ''} onChange={(e) => mudaBloco(i, 'intervaloDepois', e.target.value)} />
                            </label>
                        )}
                    </div>
                ))}
                <button type='button' onClick={addBloco}>+ {f.piramide ? 'Degrau' : 'Bloco'}</button>
                {Number(f.vezes) > 1 && (
                    <label className={styles.marca}>
                        <input type='checkbox' checked={Boolean(f.nadosPorSerie)} onChange={(e) => muda('nadosPorSerie', e.target.checked ? [] : null)} /> Nado diferente em cada série
                    </label>
                )}
                {f.nadosPorSerie && Number(f.vezes) > 1 && Array.from({ length: Number(f.vezes) }, (_, k) => (
                    <div key={k} className={styles.variacao}>
                        <p className={styles.quem}>{k + 1}ª série</p>
                        <div className={styles.trocaNados}>
                            {f.blocos.map((b, i) => (
                                <NadoDaSerie key={i} rotulo={`${b.repeticoes || '?'}×${medidaDo(b)}`} aria={`do bloco ${i + 1} na ${k + 1}ª série`} nados={opcoes.nados} bloco={b} opcoes={opcoes}
                                    valor={f.nadosPorSerie[k]?.[i] ?? b.nado}
                                    onChange={(valor) => setF((x) => ({
                                        ...x, nadosPorSerie: Array.from({ length: Number(x.vezes) }, (_, kk) => x.blocos.map((bb, ii) =>
                                            (kk === k && ii === i ? valor : x.nadosPorSerie?.[kk]?.[ii] ?? bb.nado))),
                                    }))} />
                            ))}
                        </div>
                    </div>
                ))}
            </fieldset>

            <fieldset className={styles.grupo}>
                <legend>Equipamento (cada variação é uma opção da mesma série)</legend>
                {Number(f.vezes) > 1 && (
                    <label className={styles.marca}>
                        <input type='checkbox' checked={porSerie} onChange={(e) => trocaPorSerie(e.target.checked)} /> Equipamento diferente em cada série
                    </label>
                )}
                {f.variacoes.map((v, vi) => (
                    <div key={vi} className={styles.variacao}>
                        <p className={styles.quem}>Variação {vi + 1}{vi === 0 ? ' (principal)' : ''}
                            {vi > 0 && <button type='button' className={styles.excluir} onClick={() => tiraVariacao(vi)}>Tirar</button>}
                        </p>
                        {(v.porSerie && Number(f.vezes) > 1 ? Array.from({ length: Number(f.vezes) }, (_, si) => si) : [null]).map((si) => (
                            <div key={si ?? 'todas'} className={styles.variacao}>
                                {si !== null && <p className={styles.quem}>{si + 1}ª série</p>}
                                {f.blocos.map((b, bi) => {
                                    const atual = (si !== null ? v.porSerie?.[si]?.[bi] : v.equipamentos?.[bi]) ?? []
                                    const reps = Number(b.repeticoes) || 0
                                    const porRep = si === null ? v.porRepeticao?.[bi] : null
                                    return (
                                        <div key={bi} className={styles.variacao}>
                                            {!porRep && (
                                                <div className={styles.opcoes}>
                                                    <span className={styles.numero}>{b.repeticoes || '?'}×{medidaDo(b)}</span>
                                                    {opcoes.equipamentos.map(([eq, n]) => (
                                                        <label key={eq} className={styles.marca}>
                                                            <input type='checkbox' checked={atual.includes(eq)} onChange={() => trocaEquip(vi, bi, eq, si)} /> {n}
                                                        </label>
                                                    ))}
                                                </div>
                                            )}
                                            {si === null && reps > 1 && reps <= 20 && (
                                                <label className={styles.marca}>
                                                    <input type='checkbox' checked={Boolean(porRep)} onChange={(e) => trocaPorRepeticao(vi, bi, e.target.checked)} /> Material diferente em cada repetição ({b.repeticoes}×{medidaDo(b)})
                                                </label>
                                            )}
                                            {porRep && porRep.map((m, r) => (
                                                <div key={r} className={styles.opcoes}>
                                                    <span className={styles.numero}>{r + 1}º {medidaDo(b)}</span>
                                                    {opcoes.equipamentos.map(([eq, n]) => (
                                                        <label key={eq} className={styles.marca}>
                                                            <input type='checkbox' checked={m.includes(eq)} onChange={() => trocaEquipRep(vi, bi, r, eq)} /> {n}
                                                        </label>
                                                    ))}
                                                </div>
                                            ))}
                                        </div>
                                    )
                                })}
                            </div>
                        ))}
                    </div>
                ))}
                <button type='button' onClick={addVariacao}>+ Variação de equipamento</button>
            </fieldset>

            <label className={styles.campo}>Observação (opcional)
                <input maxLength={300} value={f.observacao} onChange={(e) => muda('observacao', e.target.value)} />
            </label>

            <div className={styles.previa}>
                <p className={styles.quem}>Como fica{conferencia?.metros ? ` · ${conferencia.metros} m` : ''}{conferencia?.minutos ? ` · ${conferencia.minutos} min` : ''}</p>
                {conferencia?.texto && <pre className={styles.texto}>{conferencia.texto}</pre>}
                {iguais.map((s) => (
                    <p key={s.id} className={styles.aviso} role='alert'>
                        {s.nivel === 3 ? `Idêntica à série nº ${s.id} (não dá para salvar).`
                            : s.nivel === 2 ? `Igual à série nº ${s.id}, só muda o equipamento (pode pôr como variação dela).`
                                : `Parecida com a série nº ${s.id}: mesma série, modo diferente.`}
                        {s.nivel === 2 && s.id !== f.id && (
                            <button type='button' disabled={salvando} onClick={() => juntar(s.id)}>Adicionar este equipamento como variação da série nº {s.id}</button>
                        )}
                    </p>
                ))}
                {conferencia?.erros?.length > 0 && <ul className={styles.pendencias}>{conferencia.erros.map((e) => <li key={e}>{e}</li>)}</ul>}
            </div>
            {erro && <p className={styles.erro} role='alert'>{erro}</p>}
            {salva && <p role='status' className={styles.quem}>✓ {salva}</p>}
            <div className={styles.acoes}>
                <button type='button' className={styles.botao} onClick={() => salvar()} disabled={salvando || iguais.some((s) => s.nivel === 3) || conferencia?.erros?.length > 0}>{salvando ? 'Salvando…' : 'Salvar série'}</button>
                <button type='button' onClick={() => salvar(true)} disabled={salvando || iguais.some((s) => s.nivel === 3) || conferencia?.erros?.length > 0}>Salvar e fazer outra versão</button>
                <button type='button' onClick={onCancelar}>Cancelar</button>
            </div>
        </section>
    )
}
