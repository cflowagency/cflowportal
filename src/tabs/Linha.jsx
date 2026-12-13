import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { iso } from '../lib/constants.js'
import Pagina from './Pagina.jsx'

// linha editorial por perfil: posicionamento, público, tom, metas, pilares (meta × realizado) e quadros fixos
export default function Linha(props) {
  const { c, contas, posts, souCliente, recarregar } = props
  const [edit, setEdit] = useState(null) // conta sendo editada, {} = nova
  const mes = iso(new Date()).slice(0, 7)
  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Linha editorial</span><h3 style={{ fontSize: 20 }}>Perfis de {c.nome}</h3>
          <p className="sub">Para cada perfil: quem queremos atingir, como falamos, quanto postamos e sobre o quê.</p></div>
        {!souCliente && <button className="btn sm pri" onClick={() => setEdit({})}><Icon name="plus" />Novo perfil</button>}
      </div>
      {!contas.length && <section className="card pad"><div className="empty"><div className="ic"><Icon name="list" /></div><b>Nenhum perfil cadastrado</b>
        <p className="sub">{souCliente ? 'A equipe CFLOW vai montar a linha editorial.' : 'Cadastre o primeiro perfil (ex.: o Instagram da marca) com pilares e quadros.'}</p></div></section>}
      {contas.map((ct) => <CartaoConta key={ct.id} ct={ct} posts={posts.filter((p) => p.conta_id === ct.id && p.data?.startsWith(mes))} souCliente={souCliente} onEditar={() => setEdit(ct)} />)}
      <Pagina aba="linha" {...props} />
      {edit && <EditarConta c={c} conta={edit} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
    </>
  )
}

function CartaoConta({ ct, posts, souCliente, onEditar }) {
  const total = posts.length
  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><h3 style={{ fontSize: 19 }}>{ct.nome} <span className="sub" style={{ fontWeight: 400, fontSize: 15 }}>{ct.arroba}</span></h3>
          <p className="sub">Meta: {ct.meta_posts_semana} posts por semana · {ct.meta_stories_dia} stories por dia</p></div>
        {!souCliente && <button className="btn sm" onClick={onEditar}>Editar</button>}
      </div>
      <div className="cols">
        {[['Posicionamento', ct.posicionamento], ['Público', ct.publico], ['Tom de voz', ct.tom]].filter(([, v]) => v).map(([k, v]) => (
          <div key={k}><span className="lbl">{k}</span><p className="prose" style={{ whiteSpace: 'pre-line', marginTop: 4 }}>{v}</p></div>
        ))}
      </div>
      {ct.pilares?.length > 0 && <div className="box" style={{ gap: 10 }}>
        <span className="lbl">Pilares · meta × realizado no mês</span>
        <div className="bars">{ct.pilares.map((pl) => {
          const feito = total ? Math.round((posts.filter((p) => p.pilar === pl.nome).length / total) * 100) : null
          return (
            <div key={pl.nome} className="pilar-row">
              <div><b>{pl.nome}</b>{pl.descricao && <span className="sub"> · {pl.descricao}</span>}</div>
              <div className="bar-row" style={{ gridTemplateColumns: '1fr 120px' }}>
                <div className="track"><div className="fill" style={{ width: (feito || 0) + '%' }} /><div className="goal" style={{ left: `calc(${Math.min(100, pl.meta || 0)}% - 1px)` }} /></div>
                <span className="val">meta {pl.meta || 0}% · {feito === null ? 'no mês —' : `no mês ${feito}%`}</span>
              </div>
            </div>
          )
        })}</div>
      </div>}
      {ct.quadros?.length > 0 && <div className="box" style={{ gap: 8 }}>
        <span className="lbl">Quadros fixos</span>
        <div className="tbl-wrap"><table><thead><tr><th>Quadro</th><th>Formato</th><th>Frequência</th></tr></thead>
          <tbody>{ct.quadros.map((q) => <tr key={q.nome}><td><b>{q.nome}</b></td><td>{q.formato}</td><td>{q.frequencia}</td></tr>)}</tbody></table></div>
      </div>}
    </section>
  )
}

const VAZIA = { nome: '', arroba: '', posicionamento: '', publico: '', tom: '', meta_posts_semana: 3, meta_stories_dia: 3, pilares: [], quadros: [] }

function EditarConta({ c, conta, onClose, onSalvo }) {
  const [d, setD] = useState({ ...VAZIA, ...conta })
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const lista = (k) => ({
    mudar: (i, campo, v) => setD({ ...d, [k]: d[k].map((x, j) => (j === i ? { ...x, [campo]: v } : x)) }),
    tirar: (i) => setD({ ...d, [k]: d[k].filter((_, j) => j !== i) }),
    por: (novo) => setD({ ...d, [k]: [...d[k], novo] }),
  })
  const pil = lista('pilares'), qua = lista('quadros')
  const soma = d.pilares.reduce((t, p) => t + (Number(p.meta) || 0), 0)
  const salvar = async (e) => {
    e.preventDefault(); setSalvando(true)
    try {
      await api.salvarConta(c.id, {
        ...d, meta_posts_semana: Number(d.meta_posts_semana) || 0, meta_stories_dia: Number(d.meta_stories_dia) || 0,
        pilares: d.pilares.filter((p) => p.nome.trim()).map((p) => ({ ...p, meta: Number(p.meta) || 0 })),
        quadros: d.quadros.filter((q) => q.nome.trim()),
      })
      toast('Perfil salvo'); onSalvo()
    } catch (er) { toast(er.message) }
    setSalvando(false)
  }
  const excluir = async () => {
    if (!window.confirm(`Excluir o perfil ${d.nome}? Os posts continuam, só ficam sem perfil.`)) return
    try { await api.excluirConta(d.id); toast('Perfil excluído'); onSalvo() } catch (er) { toast(er.message) }
  }
  const inp = { background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '9px 10px', minWidth: 0 }
  return (
    <Modal titulo="Perfil e linha editorial" onClose={onClose} largura={760}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{d.id ? 'Editar perfil' : 'Novo perfil'}</h2></div><BotaoFechar onClick={onClose} /></div>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Nome do perfil</span><input required value={d.nome} onChange={set('nome')} placeholder="Ex.: Clínica Bella" /></label>
          <label className="fld"><span>@ no Instagram</span><input value={d.arroba} onChange={set('arroba')} placeholder="@perfil" /></label>
        </div>
        <label className="fld"><span>Posicionamento</span><textarea value={d.posicionamento} onChange={set('posicionamento')} placeholder="Para quem, o que entrega e por que é diferente" /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Público</span><textarea value={d.publico} onChange={set('publico')} /></label>
          <label className="fld"><span>Tom de voz</span><textarea value={d.tom} onChange={set('tom')} /></label>
        </div>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Meta de posts por semana</span><input type="number" min="0" value={d.meta_posts_semana} onChange={set('meta_posts_semana')} /></label>
          <label className="fld"><span>Meta de stories por dia</span><input type="number" min="0" value={d.meta_stories_dia} onChange={set('meta_stories_dia')} /></label>
        </div>
        <fieldset className="fld"><legend>Pilares (soma das metas: {soma}%{soma !== 100 && d.pilares.length ? ', o ideal é 100%' : ''})</legend>
          {d.pilares.map((p, i) => (
            <div key={i} className="linha-edit">
              <input aria-label="Pilar" style={inp} value={p.nome} onChange={(e) => pil.mudar(i, 'nome', e.target.value)} placeholder="Nome do pilar" />
              <input aria-label="Meta %" style={{ ...inp, width: 70 }} inputMode="numeric" value={p.meta} onChange={(e) => pil.mudar(i, 'meta', e.target.value.replace(/\D/g, ''))} placeholder="%" />
              <input aria-label="Descrição" style={{ ...inp, flex: 2 }} value={p.descricao || ''} onChange={(e) => pil.mudar(i, 'descricao', e.target.value)} placeholder="O que entra e para quê" />
              <button type="button" className="icon-only" aria-label="Remover pilar" onClick={() => pil.tirar(i)}><Icon name="x" /></button>
            </div>
          ))}
          <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => pil.por({ nome: '', meta: '', descricao: '' })}><Icon name="plus" />Adicionar pilar</button>
        </fieldset>
        <fieldset className="fld"><legend>Quadros fixos</legend>
          {d.quadros.map((q, i) => (
            <div key={i} className="linha-edit">
              <input aria-label="Quadro" style={inp} value={q.nome} onChange={(e) => qua.mudar(i, 'nome', e.target.value)} placeholder="Nome do quadro" />
              <input aria-label="Formato" style={inp} value={q.formato || ''} onChange={(e) => qua.mudar(i, 'formato', e.target.value)} placeholder="Reels + carrossel" />
              <input aria-label="Frequência" style={inp} value={q.frequencia || ''} onChange={(e) => qua.mudar(i, 'frequencia', e.target.value)} placeholder="semanal (ter)" />
              <button type="button" className="icon-only" aria-label="Remover quadro" onClick={() => qua.tirar(i)}><Icon name="x" /></button>
            </div>
          ))}
          <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => qua.por({ nome: '', formato: '', frequencia: '' })}><Icon name="plus" />Adicionar quadro</button>
        </fieldset>
        <div className="actions"><button className="btn pri" disabled={salvando}><Icon name="check" />{salvando ? 'Salvando…' : 'Salvar'}</button></div>
        {d.id && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start', color: 'var(--bad)' }} onClick={excluir}>Excluir perfil</button>}
      </form>
    </Modal>
  )
}
