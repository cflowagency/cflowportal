import { useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { TABS, grad, iniciais, precisaCliente } from '../lib/constants.js'
import Inicio from '../tabs/Inicio.jsx'
import Base from '../tabs/Base.jsx'
import Calendario from '../tabs/Calendario.jsx'
import Fotos from '../tabs/Fotos.jsx'
import Pendencias from '../tabs/Pendencias.jsx'
import Pagina from '../tabs/Pagina.jsx'

export default function Cliente({ perfil }) {
  const { cid, aba } = useParams()
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [cliente, posts, base] = await Promise.all([api.cliente(cid), api.posts(cid), api.base(cid)])
    return { cliente, posts, base }
  }, [cid])
  const [convite, setConvite] = useState(false)
  const souCliente = perfil.papel === 'cliente'
  if (carregando && !data) return <Carregando />
  if (erro || !data?.cliente) return <Carregando erro={erro || 'cliente não encontrado'} />
  const { cliente: c, posts, base } = data
  const ctx = { c, posts, base, perfil, souCliente, recarregar }
  const aguardando = posts.filter(precisaCliente).length

  const tabs = (
    <div className="tabs" role="tablist">
      {TABS.map(([k, l, i]) => <NavLink key={k} role="tab" to={`/c/${cid}/${k}`} className={({ isActive }) => (isActive ? 'on' : '')}><Icon name={i} />{l}</NavLink>)}
    </div>
  )
  const conteudo = {
    inicio: <Inicio {...ctx} />, base: <Base {...ctx} />, calendario: <Calendario {...ctx} />,
    fotos: <Fotos {...ctx} />, pendencias: <Pendencias {...ctx} />,
  }[aba] ?? <Pagina key={aba} aba={aba} {...ctx} />

  return (
    <>
      {!souCliente && <Link className="back" to="/"><Icon name="back" />Todos os clientes</Link>}
      <div className="client-head">
        <div className="icon" style={grad(c.cor)}>{c.logo_url ? <img src={c.logo_url} alt="" /> : iniciais(c.nome)}</div>
        <div className="grow">
          <h1 className="h1">{souCliente && aba === 'inicio' ? `Olá, ${perfil.nome}` : c.nome}</h1>
          <p className="sub">{c.nicho}{souCliente ? ' · seu espaço com a CFLOW' : ''}</p>
        </div>
        {!souCliente && <>
          <span className="pill">{aguardando} aguardando cliente</span>
          {perfil.papel === 'admin' && <button className="btn sm" onClick={() => setConvite(true)}><Icon name="users" />Convidar cliente</button>}
        </>}
      </div>
      <div className={souCliente ? 'mob-only' : ''}>{tabs}</div>
      {conteudo}
      {convite && <ConviteCliente c={c} onClose={() => setConvite(false)} />}
    </>
  )
}

function ConviteCliente({ c, onClose }) {
  const [d, setD] = useState({ nome: c.contato || '', email: '' })
  const [erro, setErro] = useState('')
  const toast = useToast()
  const enviar = async (e) => {
    e.preventDefault(); setErro('')
    try { await api.convidar({ ...d, papel: 'cliente', cliente_id: c.id, funcao: '' }); toast(`Convite enviado para ${d.email}`); onClose() }
    catch (er) { setErro(er.message) }
  }
  return (
    <Modal titulo="Convidar cliente" onClose={onClose}>
      <form className="side-r" onSubmit={enviar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Convidar cliente para o portal</h2></div><BotaoFechar onClick={onClose} /></div>
        <p className="sub">A pessoa recebe um e-mail para criar a senha e só vê o espaço de {c.nome}.</p>
        <label className="fld"><span>Nome</span><input id="ccNome" required value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} /></label>
        <label className="fld"><span>E-mail</span><input id="ccEmail" type="email" required value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} /></label>
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri"><Icon name="check" />Enviar convite</button></div>
      </form>
    </Modal>
  )
}
