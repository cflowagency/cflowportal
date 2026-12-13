import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'
import { iso, somarDias } from '../lib/constants.js'

const TESTES = ['Ganchos novos (mesmo corpo e CTA)', 'Corpo novo (mesmo gancho)', 'Só o CTA', 'Copies completas novas']
const FORMATOS = ['Vídeo curto (Reels/Stories)', 'Imagem estática', 'Carrossel', 'Vídeo depoimento', 'Vídeo da pessoa falando para a câmera']
const STATUS = [['ideia', 'Ideia'], ['aprovada', 'Aprovada'], ['em_teste', 'Em teste'], ['vencedora', 'Vencedora 🏆'], ['descartada', 'Descartada']]
const campo = { background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', width: '100%' }

// textos de anúncio com IA: variações a partir do que performa e checagem das regras de publicidade (só a equipe vê)
export default function Textos({ c }) {
  const [qs] = useSearchParams()
  const dados = useCarregar(async () => {
    const hoje = new Date()
    const [copies, anuncios, rows, refs] = await Promise.all([
      api.copies(c.id), api.anuncios(c.id).catch(() => []), api.trafego(c.id, iso(somarDias(hoje, -29)), iso(hoje)).catch(() => []), api.referencias(c.id).catch(() => []),
    ])
    return { copies, anuncios, rows, refs }
  }, [c.id], 'textos')
  if (dados.carregando && !dados.data) return <Carregando />
  if (dados.erro) return <Carregando erro={/copies/.test(dados.erro) ? 'falta rodar a atualização do banco (005_trafego_e_ia.sql) no Supabase' : dados.erro} />
  return (
    <>
      <div className="sec-head"><div><span className="lbl">Textos com IA</span><h3 style={{ fontSize: 20 }}>Copies de anúncio de {c.nome}</h3>
        <p className="sub">A IA usa a base da marca e a linha editorial do cliente. Só a equipe CFLOW vê esta aba.</p></div></div>
      <div className="cols">
        <Gerar c={c} {...dados.data} baseInicial={qs.get('base')} onSalvo={dados.recarregar} />
        <Checar c={c} />
      </div>
      <Lista c={c} copies={dados.data.copies} onMudou={dados.recarregar} />
    </>
  )
}

function Gerar({ c, anuncios, rows, refs, baseInicial, onSalvo }) {
  const [d, setD] = useState({ teste: TESTES[3], formato: FORMATOS[0], quantidade: 3, pedido: '' })
  const [base, setBase] = useState(() => (baseInicial ? ['ad:' + baseInicial] : []))
  const [gerando, setGerando] = useState(false)
  const [saida, setSaida] = useState([])
  const toast = useToast()
  // campeões: anúncios com menor custo por contato nos últimos 30 dias + referências e concorrentes
  const opcoes = useMemo(() => {
    const m = new Map()
    rows.forEach((r) => { const x = m.get(r.ad_id) || { inv: 0, ct: 0, nome: r.ad_nome }; x.inv += +r.investido; x.ct += (+r.leads) + (+r.conversas); m.set(r.ad_id, x) })
    const ads = [...m].filter(([, x]) => x.ct > 0).sort((a, b) => a[1].inv / a[1].ct - b[1].inv / b[1].ct).slice(0, 12)
      .map(([id, x]) => ({ k: 'ad:' + id, rotulo: `${x.nome} · R$ ${(x.inv / x.ct).toFixed(2).replace('.', ',')} por contato`, texto: `Nosso anúncio "${x.nome}" (custo por contato R$ ${(x.inv / x.ct).toFixed(2)}): ${anuncios.find((a) => a.ad_id === id)?.texto || 'sem texto salvo'}` }))
    if (baseInicial && !ads.some((a) => a.k === 'ad:' + baseInicial)) {
      const a = anuncios.find((x) => x.ad_id === baseInicial)
      if (a) ads.unshift({ k: 'ad:' + a.ad_id, rotulo: a.nome, texto: `Nosso anúncio "${a.nome}": ${a.texto}` })
    }
    const rf = refs.map((r) => ({ k: 'ref:' + r.id, rotulo: `${r.tipo === 'concorrente' ? 'Concorrente' : 'Referência'}: ${r.nome}`, texto: `${r.tipo === 'concorrente' ? 'Concorrente' : 'Referência'} "${r.nome}"${r.no_ar_desde ? ` (no ar desde ${r.no_ar_desde})` : ''}: ${r.observacoes}` }))
    return [...ads, ...rf]
  }, [rows, anuncios, refs, baseInicial])
  const gerar = async (e) => {
    e.preventDefault(); setGerando(true)
    try {
      const r = await api.ia(c.id, { acao: 'variacoes', ...d, base: opcoes.filter((o) => base.includes(o.k)).map((o) => o.texto) })
      setSaida(r.copies || [])
    } catch (er) { toast(er.message) }
    setGerando(false)
  }
  const salvar = async (cp, i) => {
    try {
      await api.salvarCopy(c.id, { ...cp, teste: d.teste, formato: d.formato, base: opcoes.filter((o) => base.includes(o.k)).map((o) => o.rotulo).join(' · ') })
      setSaida((s) => s.filter((_, j) => j !== i)); toast('Copy salva na lista'); onSalvo()
    } catch (er) { toast(er.message) }
  }
  return (
    <section className="card pad box">
      <h3>Gerar variações</h3>
      <form className="box" onSubmit={gerar}>
        <label className="fld"><span>O que testar</span><select value={d.teste} onChange={(e) => setD({ ...d, teste: e.target.value })}>{TESTES.map((x) => <option key={x}>{x}</option>)}</select></label>
        <p className="note">Uma variável por vez: primeiro o gancho, o CTA por último.</p>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Formato</span><select value={d.formato} onChange={(e) => setD({ ...d, formato: e.target.value })}>{FORMATOS.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="fld"><span>Quantidade</span><input type="number" min="1" max="8" value={d.quantidade} onChange={(e) => setD({ ...d, quantidade: e.target.value })} /></label>
        </div>
        <fieldset className="fld"><legend>Criativos de base</legend>
          {opcoes.length ? <div className="box" style={{ gap: 6, maxHeight: 200, overflow: 'auto' }}>{opcoes.map((o) => (
            <label key={o.k} style={{ display: 'flex', gap: 8, fontSize: 13, alignItems: 'flex-start' }}><input type="checkbox" checked={base.includes(o.k)} onChange={(e) => setBase(e.target.checked ? [...base, o.k] : base.filter((x) => x !== o.k))} />{o.rotulo}</label>
          ))}</div> : <p className="note">Sem anúncios com contatos nem referências ainda. A IA usa só a base da marca.</p>}
          <p className="note">Escolha os campeões: os seus com menor custo e os de concorrentes há mais tempo no ar.</p>
        </fieldset>
        <label className="fld"><span>Pedido para a IA (opcional)</span><textarea value={d.pedido} onChange={(e) => setD({ ...d, pedido: e.target.value })} placeholder="Ex.: foco em quem tem medo do procedimento; tom de bastidor; promoção de dezembro." /></label>
        <div className="actions"><button className="btn pri" disabled={gerando}><Icon name="spark" />{gerando ? 'Gerando…' : 'Gerar variações'}</button></div>
      </form>
      {saida.map((cp, i) => (
        <div key={i} className="kpi" style={{ gap: 6 }}>
          <CopyView cp={cp} />
          <div className="actions"><button className="btn sm pri" onClick={() => salvar(cp, i)}>Salvar na lista</button><button className="btn sm ghost" onClick={() => setSaida(saida.filter((_, j) => j !== i))}>Descartar</button></div>
        </div>
      ))}
    </section>
  )
}

function Checar({ c }) {
  const [texto, setTexto] = useState('')
  const [r, setR] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()
  const checar = async (e) => {
    e.preventDefault(); if (!texto.trim()) return
    setOcupado(true)
    try { setR(await api.ia(c.id, { acao: 'checar', texto })) } catch (er) { toast(er.message) }
    setOcupado(false)
  }
  return (
    <section className="card pad box">
      <h3>Checador de regras de publicidade</h3>
      <p className="sub">Cole qualquer copy, roteiro ou legenda, inclusive feita fora daqui. A IA aponta o que fere as regras do nicho do cliente ({c.nicho || 'nicho não informado'}), como as do conselho profissional em saúde, e sugere a versão corrigida. Não substitui a revisão do responsável técnico.</p>
      <form className="box" onSubmit={checar}>
        <textarea aria-label="Texto para checar" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole o texto aqui" style={{ ...campo, minHeight: 140 }} />
        <div className="actions"><button className="btn pri" disabled={ocupado}><Icon name="check" />{ocupado ? 'Checando…' : 'Checar'}</button></div>
      </form>
      {r && <div className="box" style={{ gap: 8 }}>
        {r.resumo && <p className="prose">{r.resumo}</p>}
        <Alertas alertas={r.alertas} />
        {r.versao_corrigida && <><span className="lbl">Versão corrigida</span><div className="caption">{r.versao_corrigida}</div>
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => { navigator.clipboard?.writeText(r.versao_corrigida); toast('Copiado') }}>Copiar versão corrigida</button></>}
      </div>}
    </section>
  )
}

const Alertas = ({ alertas }) => (alertas?.length ? <div className="thread">{alertas.map((a, i) => <div key={i}><b>⚠ “{a.trecho}”</b><br />{a.problema}<br /><span style={{ color: 'var(--good)' }}>Sugestão: {a.sugestao}</span></div>)}</div>
  : <p className="note" style={{ color: 'var(--good)' }}>Nenhum alerta de regra de publicidade.</p>)

function CopyView({ cp }) {
  return <>
    {cp.angulo && <span className="lbl">Ângulo: {cp.angulo}</span>}
    {[['Gancho', cp.gancho], ['Corpo', cp.corpo], ['CTA', cp.cta], ['Roteiro', cp.roteiro]].filter(([, v]) => v).map(([k, v]) => <div key={k}><span className="lbl">{k}</span><div className="caption" style={{ marginTop: 4 }}>{v}</div></div>)}
    {cp.justificativa && <p className="note">💡 {cp.justificativa}</p>}
    <Alertas alertas={cp.alertas} />
  </>
}

function Lista({ c, copies, onMudou }) {
  const [filtro, setFiltro] = useState('')
  const [nova, setNova] = useState(null)
  const toast = useToast()
  const lista = copies.filter((x) => !filtro || x.status === filtro)
  const mudar = async (cp, d, msg) => { try { await api.salvarCopy(c.id, { id: cp.id, ...d }); if (msg) toast(msg); onMudou() } catch (e) { toast(e.message) } }
  const texto = (cp) => [cp.gancho, cp.corpo, cp.cta].filter(Boolean).join('\n\n')
  const ideia = async (cp) => {
    try { await api.salvarCriativo(c.id, { nome: `Copy: ${(cp.gancho || cp.angulo || 'nova copy').slice(0, 60)}`, etapa: 'ideia', copy: texto(cp) + (cp.roteiro ? `\n\nRoteiro:\n${cp.roteiro}` : ''), briefing: cp.angulo ? `Ângulo: ${cp.angulo}` : '', formatos: [] }); toast('Ideia criada na esteira de criativos') } catch (e) { toast(e.message) }
  }
  const salvarNova = async (e) => { e.preventDefault(); try { await api.salvarCopy(c.id, { ...nova, teste: 'Escrita à mão' }); setNova(null); toast('Copy salva'); onMudou() } catch (er) { toast(er.message) } }
  return (
    <section className="card pad box">
      <div className="sec-head"><h3>Copies ({copies.length})</h3><button className="btn sm" onClick={() => setNova(nova ? null : { angulo: '', gancho: '', corpo: '', cta: '' })}><Icon name="plus" />Escrever à mão</button></div>
      {nova && <form className="box" onSubmit={salvarNova}>
        {['angulo', 'gancho', 'corpo', 'cta'].map((k) => <label key={k} className="fld"><span>{{ angulo: 'Ângulo', gancho: 'Gancho', corpo: 'Corpo', cta: 'CTA' }[k]}</span>
          {k === 'corpo' ? <textarea value={nova[k]} onChange={(e) => setNova({ ...nova, [k]: e.target.value })} /> : <input value={nova[k]} onChange={(e) => setNova({ ...nova, [k]: e.target.value })} />}</label>)}
        <div className="actions"><button className="btn pri">Salvar copy</button></div>
      </form>}
      <div className="tabs"><button className={!filtro ? 'on' : ''} onClick={() => setFiltro('')}>Todas</button>{STATUS.map(([k, l]) => <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{l}</button>)}</div>
      {!lista.length && <p className="sub">Nenhuma copy neste filtro.</p>}
      <div className="cols">{lista.map((cp) => (
        <div key={cp.id} className="kpi" style={{ gap: 6 }}>
          <span style={{ fontSize: 12 }}>{new Date(cp.criado_em).toLocaleDateString('pt-BR')} · {cp.teste}{cp.formato ? ' · ' + cp.formato : ''}{cp.base ? ' · base: ' + cp.base : ''}</span>
          <CopyView cp={cp} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select aria-label="Status" value={cp.status} onChange={(e) => mudar(cp, { status: e.target.value })} style={{ background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 8, padding: '5px 8px' }}>{STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <button className="btn sm ghost" onClick={() => { navigator.clipboard?.writeText(texto(cp)); toast('Copiado') }}>Copiar</button>
            <button className="btn sm ghost" onClick={() => ideia(cp)}><Icon name="spark" />Esteira</button>
            <button className="btn sm ghost" style={{ color: 'var(--bad)' }} onClick={() => window.confirm('Excluir esta copy?') && api.excluirCopy(cp.id).then(onMudou)}>Excluir</button>
          </div>
        </div>
      ))}</div>
    </section>
  )
}
