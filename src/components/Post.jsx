import { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from './Icon.jsx'
import { Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { etapaNome, etapaCls, precisaCliente, ORDEM, grad, fmtData, FORMATOS, ehVideo, engajamento } from '../lib/constants.js'

// perfis de rede social e pessoas da equipe do cliente aberto
export const SocialCtx = createContext({ contas: [], pessoas: [] })
export const useSocial = () => useContext(SocialCtx)
export const nomeConta = (contas, id) => contas.find((x) => x.id === id)?.nome || ''
const hhmm = (h) => (h ? String(h).slice(0, 5) : '')

export function useArte(caminho) {
  const [url, setUrl] = useState(() => (caminho ? api.urlArquivoJa(caminho) || null : null))
  useEffect(() => { let v = true; if (caminho) api.urlArquivo(caminho).then((u) => v && setUrl(u)); else setUrl(null); return () => { v = false } }, [caminho])
  return url
}

export function PostCard({ c, p, onOpen }) {
  const { contas } = useSocial()
  const semArte = !p.arte_url && (p.etapa === 'texto' || p.etapa === 'design')
  const arte = useArte(p.arte_url || null)
  return (
    <button className="card post-card" onClick={() => onOpen(p)}>
      <div className={`art ${semArte ? 'textonly' : ''}`} style={grad(c.cor)}>
        {arte && <img src={arte} alt="" />}
        <small>{p.tipo} · {fmtData(p.data)}{contas.length > 1 ? ' · ' + nomeConta(contas, p.conta_id) : ''}</small><strong>{p.titulo}</strong>
        {semArte && <small style={{ opacity: 0.8 }}>Arte ainda não criada</small>}
      </div>
      <div className="body"><div className="row"><span className={`chip st-${etapaCls(p)}`}>{etapaNome(p)}</span><span>{fmtData(p.data)}</span></div></div>
    </button>
  )
}

export function PostModal({ c, post, souCliente, onClose, onMudou }) {
  const { contas, admin } = useSocial()
  const [p, setP] = useState(post)
  const [ajuste, setAjuste] = useState(null) // texto do pedido, null = fechado
  const [editando, setEditando] = useState(false)
  const [form, setForm] = useState(post)
  const [ocupado, setOcupado] = useState(false)
  const toast = useToast()
  const semArte = !p.arte_url && (p.etapa === 'texto' || p.etapa === 'design')
  const arte = useArte(p.arte_url || null)
  const antecipada = !!p.arte_url && (p.etapa === 'ideia' || p.etapa === 'texto')
  const idx = ORDEM.indexOf(p.etapa)
  const reels = ehVideo(p.tipo)
  const oQue = p.etapa === 'texto' ? (reels ? 'o roteiro' : 'o texto') : reels ? 'o vídeo' : 'a arte'

  const rodar = async (fn, msg) => {
    setOcupado(true)
    try { const r = await fn(); if (r && r.id) setP(r); onMudou(); if (msg) toast(msg) } catch (e) { toast(e.message) }
    setOcupado(false)
  }
  const aprovar = () => rodar(async () => {
    const era = p.etapa
    const r = await api.aprovar(p.id)
    if (era === 'texto' && r?.etapa === 'arte') {
      toast(`Texto aprovado. ${reels ? 'O vídeo' : 'A arte'} já está pronta: agora é só aprovar.`)
      onClose(); return r
    }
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
  // admin pode subir a arte antes do cliente aprovar o texto; a etapa não muda.
  // quando o cliente aprovar o texto, o post pula o design e vai direto para aprovar a arte
  const subirAntes = (file) => rodar(async () => {
    const a = await api.enviarArquivo(c.id, 'Artes', file)
    const r = await api.editarPost(p.id, { arte_url: a.caminho }); await api.registrar(p, 'arte_antecipada'); return r
  }, `${reels ? 'Vídeo' : 'Arte'} guardada. Quando o texto for aprovado, ela vai direto para o cliente aprovar.`)
  const tirarAntes = () => mudar({ arte_url: null }, null, `${reels ? 'Vídeo' : 'Arte'} removida`)
  const salvarEdicao = (e) => { e.preventDefault(); mudar(limpar(form), null, 'Post atualizado'); setEditando(false) }
  const enviarIdeia = () => {
    if (!p.data) { toast('Coloque a data do post antes de enviar'); setForm(p); setEditando(true); return }
    rodar(async () => { const r = await api.editarPost(p.id, { etapa: 'texto' }); await api.registrar(p, 'enviou_aprovacao'); onClose(); return r }, `Enviado ao cliente para aprovar ${reels ? 'o roteiro' : 'o texto'}`)
  }
  const excluir = () => {
    if (!window.confirm('Excluir este conteúdo? Não dá para desfazer.')) return
    rodar(async () => { await api.excluirPost(p.id); onClose() }, 'Conteúdo excluído')
  }

  const botaoAntes = admin && !souCliente && (p.etapa === 'ideia' || p.etapa === 'texto') && <div className="actions">
    <label className="btn" style={{ cursor: 'pointer' }}><Icon name="upload" />{p.arte_url ? `Trocar ${reels ? 'vídeo' : 'arte'}` : `Subir ${reels ? 'vídeo' : 'arte'} antes da aprovação do texto`}
      <input type="file" accept="image/*,video/*" hidden disabled={ocupado} onChange={(e) => e.target.files[0] && subirAntes(e.target.files[0])} /></label>
    {p.arte_url && <button className="btn ghost sm" disabled={ocupado} onClick={tirarAntes}>Remover</button>}
  </div>

  let acoes = null
  if (p.etapa === 'ideia') {
    acoes = <div className="actions"><button className="btn pri" disabled={ocupado} onClick={enviarIdeia}><Icon name="check" />Enviar ao cliente para aprovar</button></div>
  } else if (p.ajuste) {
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
      {p.arte_url && <button className="btn pri" disabled={ocupado} onClick={() => enviarArte(null)}><Icon name="check" />Enviar {reels ? 'o vídeo' : 'a arte'} que já subi</button>}
      <label className={`btn ${p.arte_url ? '' : 'pri'}`} style={{ cursor: 'pointer' }}><Icon name="upload" />{p.arte_url ? `Trocar e enviar ${reels ? 'outro vídeo' : 'outra arte'}` : `Enviar ${reels ? 'vídeo' : 'arte'} para aprovação`}
        <input type="file" accept="image/*,video/*" hidden onChange={(e) => e.target.files[0] && enviarArte(e.target.files[0])} /></label>
    </>
  } else if (p.etapa === 'aprovado') {
    acoes = souCliente ? <p className="note">Tudo aprovado. A equipe vai agendar.</p>
      : <div className="actions"><button className="btn pri" disabled={ocupado} onClick={() => mudar({ etapa: 'agendado' }, 'agendou', `Agendado para ${fmtData(p.data)}`)}><Icon name="cal" />Marcar como agendado</button></div>
  } else if (p.etapa === 'agendado') {
    acoes = souCliente ? <p className="note">Agendado para {fmtData(p.data)}.</p>
      : <div className="actions"><button className="btn" disabled={ocupado} onClick={() => mudar({ etapa: 'publicado' }, 'publicou', 'Marcado como publicado')}>Marcar como publicado</button></div>
  } else acoes = souCliente ? <p className="note">Já publicado.</p> : <Metricas p={p} onSalvar={(d) => mudar(d, null, 'Resultados salvos')} ocupado={ocupado} />

  return (
    <Modal titulo={p.titulo} onClose={onClose} semGrade={false}>
      <div className={`art ${semArte ? 'textonly' : ''}`} style={grad(c.cor)}>
        {arte && <img src={arte} alt="" />}
        <small>{p.tipo} · {nomeConta(contas, p.conta_id) || c.nome}</small><strong>{p.titulo}</strong>
        {semArte && <small>{p.etapa === 'ideia' ? 'Ideia: ainda não foi para o cliente' : 'A arte entra depois que o texto for aprovado'}</small>}
        {antecipada && <small style={{ opacity: 0.85 }}>{souCliente ? 'Prévia da arte: primeiro aprove o texto' : 'Arte subida antes da aprovação do texto'}</small>}
      </div>
      <div className="side-r">
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <div style={{ minWidth: 0 }}><span className="lbl">{p.data ? fmtData(p.data) : 'Sem data'}{p.hora ? ' ' + hhmm(p.hora) : ''} · {p.tipo}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{p.titulo}</h2></div>
          <BotaoFechar onClick={onClose} />
        </div>
        {p.etapa !== 'ideia' && <div className="steps">{(reels ? ['Roteiro', 'Edição', 'Vídeo', 'Aprovado', 'Agendado', 'No ar'] : ['Texto', 'Design', 'Arte', 'Aprovado', 'Agendado', 'No ar']).map((s, i) => (
          <span key={s} className={i < idx ? 'done' : i === idx ? 'cur' : ''}>{i < idx ? '✓ ' : ''}{s}</span>
        ))}</div>}
        <Detalhes p={p} souCliente={souCliente} />
        {p.ajuste && <div className="thread"><div><b>Pedido de ajuste:</b> {p.ajuste}</div></div>}
        {editando ? (
          <form className="side-r" style={{ padding: 0 }} onSubmit={salvarEdicao}>
            <CamposPost d={form} setD={setForm} />
            <div className="actions"><button className="btn pri">Salvar</button><button type="button" className="btn" onClick={() => setEditando(false)}>Cancelar</button></div>
            <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start', color: 'var(--bad)' }} onClick={excluir}>Excluir conteúdo</button>
          </form>
        ) : <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="lbl">{p.roteiro ? 'Roteiro' : 'Legenda'}</span>
            {!souCliente && <button className="btn sm ghost" onClick={() => { setForm(p); setEditando(true) }}>Editar</button>}</div>
          {p.roteiro && <div className="caption" style={{ marginTop: 6 }}>{p.roteiro}</div>}
          {p.roteiro && <span className="lbl" style={{ display: 'block', marginTop: 12 }}>Legenda</span>}
          <div className="caption" style={{ marginTop: 6 }}>{p.legenda || 'Sem legenda ainda.'}</div>
          {p.hashtags && <p className="note" style={{ marginTop: 8 }}>{p.hashtags}</p>}
        </div>}
        {!editando && acoes}
        {!editando && botaoAntes}
      </div>
    </Modal>
  )
}

export const POST_VAZIO = { titulo: '', legenda: '', roteiro: '', data: '', hora: '', tipo: 'Carrossel', conta_id: '', pilar: '', quadro: '', responsavel_id: '', hashtags: '', referencia: '', drive_url: '', link_publicado: '' }

// tira campos vazios que o banco guarda como nulo
function limpar(d) {
  const campos = ['titulo', 'legenda', 'roteiro', 'data', 'hora', 'tipo', 'conta_id', 'pilar', 'quadro', 'responsavel_id', 'hashtags', 'referencia', 'drive_url', 'link_publicado']
  const r = Object.fromEntries(campos.map((k) => [k, d[k] ?? '']))
  ;['data', 'hora', 'conta_id', 'responsavel_id'].forEach((k) => { if (!r[k]) r[k] = null })
  return r
}

// todos os campos de um conteúdo, usados no novo e no editar
export function CamposPost({ d, setD }) {
  const { contas, pessoas } = useSocial()
  const conta = contas.find((x) => x.id === d.conta_id) || (contas.length === 1 ? contas[0] : null)
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  useEffect(() => { if (!d.conta_id && contas.length === 1) setD((x) => ({ ...x, conta_id: contas[0].id })) }, [contas, d.conta_id, setD])
  const video = ehVideo(d.tipo)
  return <>
    {contas.length > 0 && <div className="cols" style={{ gap: 12 }}>
      <label className="fld"><span>Perfil</span><select value={d.conta_id || ''} onChange={(e) => setD({ ...d, conta_id: e.target.value, pilar: '', quadro: '' })}>
        {contas.length > 1 && <option value="">Escolha o perfil</option>}{contas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
      <label className="fld"><span>Pilar</span><select value={d.pilar || ''} onChange={set('pilar')}><option value="">—</option>{(conta?.pilares || []).map((x) => <option key={x.nome}>{x.nome}</option>)}</select></label>
      <label className="fld"><span>Quadro</span><select value={d.quadro || ''} onChange={set('quadro')}><option value="">avulso</option>{(conta?.quadros || []).map((x) => <option key={x.nome}>{x.nome}</option>)}</select></label>
    </div>}
    <label className="fld"><span>Título / gancho</span><input id="pTitulo" required value={d.titulo} onChange={set('titulo')} placeholder="A primeira frase que prende" /></label>
    <div className="cols" style={{ gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }}>
      <label className="fld"><span>Formato</span><select id="pTipo" value={d.tipo} onChange={set('tipo')}>{FORMATOS.map((f) => <option key={f}>{f}</option>)}</select></label>
      <label className="fld"><span>Data</span><input id="pData" type="date" value={d.data || ''} onChange={set('data')} /></label>
      <label className="fld"><span>Hora</span><input type="time" value={hhmm(d.hora)} onChange={set('hora')} /></label>
    </div>
    {pessoas.length > 0 && <label className="fld"><span>Responsável</span><select value={d.responsavel_id || ''} onChange={set('responsavel_id')}><option value="">—</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
    {video && <label className="fld"><span>Roteiro</span><textarea value={d.roteiro || ''} onChange={set('roteiro')} style={{ minHeight: 140 }} /></label>}
    <label className="fld"><span>Legenda <small style={{ fontWeight: 400 }}>{(d.legenda || '').length}/2.200</small></span><textarea id="pLegenda" maxLength={2200} value={d.legenda || ''} onChange={set('legenda')} style={{ minHeight: video ? 100 : 160 }} /></label>
    <label className="fld"><span>Hashtags</span><input value={d.hashtags || ''} onChange={set('hashtags')} /></label>
    <div className="cols" style={{ gap: 12 }}>
      <label className="fld"><span>Referência (link de inspiração)</span><input type="url" value={d.referencia || ''} onChange={set('referencia')} placeholder="https://" /></label>
      <label className="fld"><span>Pasta no Drive (brutos)</span><input type="url" value={d.drive_url || ''} onChange={set('drive_url')} placeholder="https://" /></label>
    </div>
    {d.etapa === 'publicado' && <label className="fld"><span>Link do post publicado</span><input type="url" value={d.link_publicado || ''} onChange={set('link_publicado')} placeholder="https://instagram.com/p/…" /></label>}
  </>
}

// informações extras do conteúdo (perfil, pilar, quadro, responsável, links)
function Detalhes({ p, souCliente }) {
  const { contas, pessoas } = useSocial()
  const itens = [
    ['Perfil', nomeConta(contas, p.conta_id)], ['Pilar', p.pilar], ['Quadro', p.quadro],
    ['Responsável', !souCliente && pessoas.find((x) => x.id === p.responsavel_id)?.nome],
  ].filter(([, v]) => v)
  const links = [['Referência', p.referencia], ['Pasta no Drive', !souCliente && p.drive_url], ['Ver post publicado', p.link_publicado]].filter(([, v]) => v)
  if (!itens.length && !links.length) return null
  return <div className="chips">
    {itens.map(([k, v]) => <span key={k} className="chip"><span style={{ color: 'var(--muted)', fontWeight: 500 }}>{k}:</span> {v}</span>)}
    {links.map(([k, v]) => <a key={k} className="chip" href={v} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)', textDecoration: 'none' }}>{k} ↗</a>)}
  </div>
}

// resultados lançados à mão depois de publicado
const METRICAS = [['alcance', 'Alcance'], ['curtidas', 'Curtidas'], ['comentarios', 'Comentários'], ['salvos', 'Salvos'], ['compartilhamentos', 'Compartilhamentos']]
function Metricas({ p, onSalvar, ocupado }) {
  const [m, setM] = useState(p.metricas || {})
  const [link, setLink] = useState(p.link_publicado || '')
  const salvar = (e) => {
    e.preventDefault()
    const n = Object.fromEntries(METRICAS.map(([k]) => [k, m[k] === '' || m[k] == null ? null : Number(String(m[k]).replace(/\D/g, ''))]))
    onSalvar({ metricas: n, link_publicado: link.trim() })
  }
  return <form className="box" onSubmit={salvar} style={{ gap: 10 }}>
    <span className="lbl">Resultado do post</span>
    <div className="cols" style={{ gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(110px,1fr))' }}>
      {METRICAS.map(([k, l]) => <label key={k} className="fld"><span>{l}</span><input inputMode="numeric" value={m[k] ?? ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} /></label>)}
    </div>
    <label className="fld"><span>Link do post publicado</span><input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://instagram.com/p/…" /></label>
    <p className="note">Engajamento: {engajamento(m).toLocaleString('pt-BR')} (curtidas + comentários + salvos + compartilhamentos)</p>
    <div className="actions"><button className="btn pri" disabled={ocupado}><Icon name="check" />Salvar resultado</button></div>
  </form>
}

// novo conteúdo: guardar como ideia (só a equipe vê) ou mandar direto para o cliente aprovar
export function NovoPost({ c, onClose, onSalvo, inicial }) {
  const [d, setD] = useState({ ...POST_VAZIO, data: new Date().toISOString().slice(0, 10), ...inicial })
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const video = ehVideo(d.tipo)
  const salvar = async (etapa) => {
    if (!d.titulo.trim()) { toast('Escreva o título'); return }
    if (etapa === 'texto' && !d.data) { toast('Coloque a data para enviar ao cliente'); return }
    if (etapa === 'texto' && !(video ? d.roteiro || d.legenda : d.legenda).trim()) { toast(video ? 'Escreva o roteiro' : 'Escreva o texto'); return }
    setSalvando(true)
    try {
      await api.criarPost(c.id, { ...limpar(d), etapa })
      toast(etapa === 'ideia' ? 'Ideia guardada na produção' : `Enviado ao cliente para aprovar ${video ? 'o roteiro' : 'o texto'}`)
      onSalvo()
    } catch (er) { toast(er.message) }
    setSalvando(false)
  }
  return (
    <Modal titulo="Novo conteúdo" onClose={onClose} largura={640}>
      <form className="side-r" onSubmit={(e) => { e.preventDefault(); salvar('texto') }}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Novo conteúdo</h2></div><BotaoFechar onClick={onClose} /></div>
        <CamposPost d={d} setD={setD} />
        <p className="note">Guardar como ideia: fica só com a equipe, pode ficar sem data. Enviar: o cliente recebe para aprovar {video ? 'o roteiro' : 'o texto'}, depois vai para {video ? 'a edição' : 'o design'}.</p>
        <div className="actions">
          <button type="button" className="btn" disabled={salvando} onClick={() => salvar('ideia')}><Icon name="spark" />Guardar como ideia</button>
          <button className="btn pri" disabled={salvando}><Icon name="check" />Enviar para aprovação</button>
        </div>
      </form>
    </Modal>
  )
}
