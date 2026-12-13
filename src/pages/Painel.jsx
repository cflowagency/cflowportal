import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import Lembretes from '../components/Lembretes.jsx'
import { precisaCliente, grad, iniciais, baseInfo, fmtData, CORES } from '../lib/constants.js'

export default function Painel() {
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [clientes, posts, pend, bases, criativos] = await Promise.all([api.clientes(), api.todosPosts(), api.todasPendencias(), api.todasBases(), api.todosCriativos().catch(() => [])])
    return { clientes, posts, pend, bases, criativos }
  }, [], 'painel')
  const [novo, setNovo] = useState(false)
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const { clientes, posts, pend, bases, criativos } = data
  const nome = (cid) => clientes.find((c) => c.id === cid)
  const baseDe = (cid) => Object.fromEntries(bases.filter((b) => b.cliente_id === cid).map((b) => [b.bloco, b.campos]))

  const fila = posts.flatMap((p) => {
    if (p.ajuste) return [{ p, t: 'Ajuste pedido pelo cliente', o: 0 }]
    if (p.etapa === 'aprovado') return [{ p, t: 'Aprovado, falta agendar', o: 1 }]
    if (p.etapa === 'design') return [{ p, t: 'No design', o: 2 }]
    return []
  }).sort((a, b) => a.o - b.o || a.p.data.localeCompare(b.p.data))

  return (
    <>
      <section className="card pad today">
        <div className="sec-head">
          <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>O que a equipe precisa fazer</h2><p className="sub">Ajustes pedidos, posts aprovados para agendar e artes no design.</p></div>
          <span className="pill">{fila.length} itens</span>
        </div>
        {fila.length ? fila.slice(0, 6).map(({ p, t }) => {
          const c = nome(p.cliente_id)
          return (
            <div className="today-row" key={p.id}>
              <div style={{ ...grad(c?.cor), width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 14, flex: 'none' }}>{iniciais(c?.nome)}</div>
              <div className="txt"><b>{p.titulo}</b><span>{c?.nome} · {p.tipo} · {fmtData(p.data)} · {t}</span></div>
              <Link className="btn sm" to={`/c/${p.cliente_id}/calendario?post=${p.id}`}>Abrir</Link>
            </div>
          )
        }) : <div className="empty"><div className="ic"><Icon name="check" /></div><b>Tudo em dia</b><p className="sub">Nenhum post esperando a equipe.</p></div>}
      </section>

      <Lembretes clientes={clientes} posts={posts} criativos={criativos} />

      <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="sec-head"><div><h1 className="h1">Clientes</h1><p className="sub">Selecione um cliente para abrir o espaço dele</p></div><span className="pill">{clientes.filter((c) => !c.interno).length} ativos</span></div>
        <div className="grid">
          {[...clientes].sort((x, y) => (y.interno ? 1 : 0) - (x.interno ? 1 : 0)).map((c) => {
            const a = posts.filter((p) => p.cliente_id === c.id && precisaCliente(p)).length
            const pa = pend.filter((p) => p.cliente_id === c.id && !p.feito).length
            const bi = baseInfo(baseDe(c.id))
            const pct = c.meta_alvo ? Math.min(100, Math.round(((c.meta_atual || 0) / c.meta_alvo) * 100)) : 0
            return (
              <Link key={c.id} className="card tile" to={`/c/${c.id}/inicio`} style={{ textDecoration: 'none' }}>
                {a > 0 && <span className="badge-alert" title="Aguardando aprovação">{a}</span>}
                <div className="icon" style={grad(c.cor)}>{c.logo_url ? <img src={c.logo_url} alt="" /> : <Icon name="folder" />}</div>
                <h3>{c.nome}</h3><div className="nicho">{c.nicho}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 'auto' }}>
                  <div className="note">{bi.pronta ? '✓ Base completa' : `⚠ Base: ${bi.ok} de ${bi.total} blocos`}{c.meta_label ? ` · Meta: ${c.meta_label}` : ''}</div>
                  {c.meta_alvo ? <div className="prog"><i style={{ width: pct + '%' }} /></div> : null}
                </div>
                <div className="meta" style={{ marginTop: 0 }}><span><Icon name="clock" />{a} aguardando cliente</span><span><Icon name="check" />{pa} pendências</span></div>
              </Link>
            )
          })}
          <button className="card tile add" onClick={() => setNovo(true)}><Icon name="plus" /><span>Adicionar cliente</span></button>
        </div>
      </section>
      {novo && <NovoCliente onClose={() => setNovo(false)} onSalvo={() => { setNovo(false); recarregar() }} />}
    </>
  )
}

function NovoCliente({ onClose, onSalvo }) {
  const [d, setD] = useState({ nome: '', nicho: '', contato: '', cor: 'purple', meta_label: '', meta_alvo: '', meta_atual: '' })
  const [erro, setErro] = useState('')
  const toast = useToast()
  const nav = useNavigate()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const salvar = async (e) => {
    e.preventDefault()
    try {
      const c = await api.criarCliente({ ...d, meta_alvo: d.meta_alvo ? +d.meta_alvo : null, meta_atual: d.meta_atual ? +d.meta_atual : null })
      toast(`${d.nome} adicionado. Comece pela base da marca.`); onSalvo(); nav(`/c/${c.id}/base`)
    } catch (er) { setErro(er.message) }
  }
  return (
    <Modal titulo="Adicionar cliente" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Clientes</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Adicionar cliente</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>Nome da marca</span><input id="cNome" required value={d.nome} onChange={set('nome')} /></label>
        <label className="fld"><span>Nicho</span><input id="cNicho" value={d.nicho} onChange={set('nicho')} placeholder="Ex.: Estética" /></label>
        <label className="fld"><span>Pessoa de contato</span><input id="cContato" value={d.contato} onChange={set('contato')} /></label>
        <fieldset className="fld"><legend>Cor do cartão</legend>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{CORES.map((c) => (
            <button type="button" key={c} onClick={() => setD({ ...d, cor: c })} aria-label={c} style={{ ...grad(c), width: 36, height: 36, borderRadius: 10, border: d.cor === c ? '2px solid var(--fg)' : '2px solid transparent' }} />
          ))}</div>
        </fieldset>
        <label className="fld"><span>Meta (texto)</span><input id="cMeta" value={d.meta_label} onChange={set('meta_label')} placeholder="Ex.: 3.200 seguidores até março" /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Meta em número</span><input id="cAlvo" inputMode="numeric" value={d.meta_alvo} onChange={set('meta_alvo')} /></label>
          <label className="fld"><span>Número atual</span><input id="cAtual" inputMode="numeric" value={d.meta_atual} onChange={set('meta_atual')} /></label>
        </div>
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri"><Icon name="check" />Adicionar cliente</button></div>
      </form>
    </Modal>
  )
}
