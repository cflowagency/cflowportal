import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from './Icon.jsx'
import { Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { etapaNome, etapaCls, precisaCliente, ORDEM, grad, fmtData } from '../lib/constants.js'

function useArte(caminho) {
  const [url, setUrl] = useState(() => (caminho ? api.urlArquivoJa(caminho) || null : null))
  useEffect(() => { let v = true; if (caminho) api.urlArquivo(caminho).then((u) => v && setUrl(u)); else setUrl(null); return () => { v = false } }, [caminho])
  return url
}

export function PostCard({ c, p, onOpen }) {
  const semArte = p.etapa === 'texto' || p.etapa === 'design'
  const arte = useArte(semArte ? null : p.arte_url)
  return (
    <button className="card post-card" onClick={() => onOpen(p)}>
      <div className={`art ${semArte ? 'textonly' : ''}`} style={grad(c.cor)}>
        {arte && <img src={arte} alt="" />}
        <small>{p.tipo} · {fmtData(p.data)}</small><strong>{p.titulo}</strong>
        {semArte && <small style={{ opacity: 0.8 }}>Arte ainda não criada</small>}
      </div>
      <div className="body"><div className="row"><span className={`chip st-${etapaCls(p)}`}>{etapaNome(p)}</span><span>{fmtData(p.data)}</span></div></div>
    </button>
  )
}

export function PostModal({ c, post, souCliente, onClose, onMudou }) {
  const [p, setP] = useState(post)
  const [ajuste, setAjuste] = useState(null) // texto do pedido, null = fechado
  const [editando, setEditando] = useState(false)
  const [form, setForm] = useState(post)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()
  const semArte = p.etapa === 'texto' || p.etapa === 'design'
  const arte = useArte(semArte ? null : p.arte_url)
  const idx = ORDEM.indexOf(p.etapa)
  const reels = p.tipo === 'Reels'
  const oQue = p.etapa === 'texto' ? (reels ? 'o roteiro' : 'o texto') : reels ? 'o vídeo' : 'a arte'

  const rodar = async (fn, msg) => {
    setOcupado(true)
    try { const r = await fn(); if (r && r.id) setP(r); onMudou(); if (msg) toast(msg) } catch (e) { toast(e.message) }
    setOcupado(false)
  }
  const aprovar = () => rodar(async () => {
    const era = p.etapa
    const r = await api.aprovar(p.id)
    if (era === 'texto') {
      const t = await api.trello(p.id).catch(() => null)
      toast(t?.ok ? 'Texto aprovado. Card criado no Trello para o design.' : 'Texto aprovado. Foi para o design.')
    } else toast('Arte aprovada. A equipe vai agendar.')
    onClose()
    return r
  })
  const enviarAjuste = () => {
    if (!ajuste?.trim()) { toast('Escreva o que quer mudar'); return }
    rodar(async () => { const r = await api.pedirAjuste(p.id, ajuste.trim()); onClose(); return r }, 'Pedido enviado para a equipe')
  }
  const mudar = (dados, evento, msg) => rodar(async () => { const r = await api.editarPost(p.id, dados); if (evento) await api.registrar(p, evento); return r }, msg)
  const enviarArte = (file) => rodar(async () => {
    let dados = { etapa: 'arte' }
    if (file) { const a = await api.enviarArquivo(c.id, 'Artes', file); dados.arte_url = a.caminho }
    const r = await api.editarPost(p.id, dados); await api.registrar(p, 'arte_enviada'); return r
  }, 'Enviado para o cliente aprovar')
  const salvarEdicao = (e) => { e.preventDefault(); mudar({ titulo: form.titulo, legenda: form.legenda, data: form.data, tipo: form.tipo }, null, 'Post atualizado'); setEditando(false) }

  let acoes = null
  if (p.ajuste) {
    acoes = souCliente ? <p className="note">Você pediu ajuste. A equipe já está cuidando e te avisa quando voltar.</p>
      : <div className="actions"><button className="btn pri" disabled={ocupado} onClick={() => mudar({ ajuste: '' }, 'reenviou', 'Reenviado ao cliente')}><Icon name="check" />Ajuste feito, reenviar ao cliente</button></div>
  } else if (precisaCliente(p)) {
    acoes = souCliente ? <>
      <div className="actions">
        <button className="btn pri" disabled={ocupado} onClick={aprovar}><Icon name="check" />Aprovar {oQue}</button>
        <button className="btn" disabled={ocupado} onClick={() => setAjuste('')}><Icon name="msg" />Pedir ajuste</button>
      </div>
      {ajuste !== null && <div className="fld">
        <label className="lbl" htmlFor="ajusteTxt">O que você quer mudar?</label>
        <textarea id="ajusteTxt" autoFocus value={ajuste} onChange={(e) => setAjuste(e.target.value)} placeholder="Ex.: trocar a foto da capa por uma da equipe" />
        <div className="actions" style={{ marginTop: 10 }}><button className="btn pri" disabled={ocupado} onClick={enviarAjuste}>Enviar pedido</button></div>
      </div>}
    </> : <p className="note">Aguardando o cliente aprovar {oQue}.</p>
  } else if (p.etapa === 'design') {
    acoes = souCliente ? <p className="note">Seu texto foi aprovado e o design está criando a arte.</p> : <>
      {p.trello_card_url && <div className="thread"><div style={{ background: 'hsl(213 89% 81% / .08)', borderColor: 'hsl(213 89% 81% / .3)' }}><b>Trello · Design a fazer</b><br /><a href={p.trello_card_url} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>Abrir card no Trello</a></div></div>}
      <label className="btn pri" style={{ cursor: 'pointer' }}><Icon name="upload" />Enviar {reels ? 'vídeo' : 'arte'} para aprovação
        <input type="file" accept="image/*,video/*" hidden onChange={(e) => e.target.files[0] && enviarArte(e.target.files[0])} /></label>
    </>
  } else if (p.etapa === 'aprovado') {
    acoes = souCliente ? <p className="note">Tudo aprovado. A equipe vai agendar.</p>
      : <div className="actions"><button className="btn pri" disabled={ocupado} onClick={() => mudar({ etapa: 'agendado' }, 'agendou', `Agendado para ${fmtData(p.data)}`)}><Icon name="cal" />Marcar como agendado</button></div>
  } else if (p.etapa === 'agendado') {
    acoes = souCliente ? <p className="note">Agendado para {fmtData(p.data)}.</p>
      : <div className="actions"><button className="btn" disabled={ocupado} onClick={() => mudar({ etapa: 'publicado' }, 'publicou', 'Marcado como publicado')}>Marcar como publicado</button></div>
  } else acoes = <p className="note">Já publicado.</p>

  return (
    <Modal titulo={p.titulo} onClose={onClose} semGrade={false}>
      <div className={`art ${semArte ? 'textonly' : ''}`} style={grad(c.cor)}>
        {arte && <img src={arte} alt="" />}
        <small>{p.tipo} · {c.nome}</small><strong>{p.titulo}</strong>
        {semArte && <small>A arte entra depois que o texto for aprovado</small>}
      </div>
      <div className="side-r">
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}><span className="lbl">{fmtData(p.data)} · {p.tipo}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{p.titulo}</h2></div>
          <BotaoFechar onClick={onClose} />
        </div>
        <div className="steps">{(reels ? ['Roteiro', 'Edição', 'Vídeo', 'Aprovado', 'Agendado', 'No ar'] : ['Texto', 'Design', 'Arte', 'Aprovado', 'Agendado', 'No ar']).map((s, i) => (
          <span key={s} className={i < idx ? 'done' : i === idx ? 'cur' : ''}>{i < idx ? '✓ ' : ''}{s}</span>
        ))}</div>
        {p.ajuste && <div className="thread"><div><b>Pedido de ajuste:</b> {p.ajuste}</div></div>}
        {editando ? (
          <form className="side-r" style={{ padding: 0 }} onSubmit={salvarEdicao}>
            <label className="fld"><span>Título</span><input value={form.titulo} onChange={(e) => setForm({ ...form, titulo: e.target.value })} /></label>
            <div className="cols" style={{ gap: 12 }}>
              <label className="fld"><span>Data</span><input type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /></label>
              <label className="fld"><span>Formato</span><select value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}><option>Carrossel</option><option>Estático</option><option>Reels</option></select></label>
            </div>
            <label className="fld"><span>Legenda</span><textarea value={form.legenda} onChange={(e) => setForm({ ...form, legenda: e.target.value })} style={{ minHeight: 140 }} /></label>
            <div className="actions"><button className="btn pri">Salvar</button><button type="button" className="btn" onClick={() => setEditando(false)}>Cancelar</button></div>
          </form>
        ) : <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="lbl">Legenda</span>
            {!souCliente && <button className="btn sm ghost" onClick={() => { setForm(p); setEditando(true) }}>Editar</button>}</div>
          <div className="caption" style={{ marginTop: 6 }}>{p.legenda || 'Sem legenda ainda.'}</div>
        </div>}
        {!editando && acoes}
      </div>
    </Modal>
  )
}

export function NovoPost({ c, onClose, onSalvo }) {
  const hoje = new Date().toISOString().slice(0, 10)
  const [d, setD] = useState({ titulo: '', legenda: '', data: hoje, tipo: 'Carrossel' })
  const toast = useToast()
  const salvar = async (e) => {
    e.preventDefault()
    try { await api.criarPost(c.id, { ...d, etapa: 'texto' }); toast('Post criado e enviado ao cliente para aprovar o texto'); onSalvo() } catch (er) { toast(er.message) }
  }
  return (
    <Modal titulo="Novo post" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Novo post</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>Título</span><input id="pTitulo" required value={d.titulo} onChange={(e) => setD({ ...d, titulo: e.target.value })} /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Data</span><input id="pData" type="date" required value={d.data} onChange={(e) => setD({ ...d, data: e.target.value })} /></label>
          <label className="fld"><span>Formato</span><select id="pTipo" value={d.tipo} onChange={(e) => setD({ ...d, tipo: e.target.value })}><option>Carrossel</option><option>Estático</option><option>Reels</option></select></label>
        </div>
        <label className="fld"><span>{d.tipo === 'Reels' ? 'Roteiro' : 'Texto / legenda'}</span><textarea id="pLegenda" required value={d.legenda} onChange={(e) => setD({ ...d, legenda: e.target.value })} style={{ minHeight: 160 }} /></label>
        <p className="note">O cliente recebe para aprovar o {d.tipo === 'Reels' ? 'roteiro' : 'texto'}. Depois vai para o design.</p>
        <div className="actions"><button className="btn pri"><Icon name="check" />Criar e enviar para aprovação</button></div>
      </form>
    </Modal>
  )
}
