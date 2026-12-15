import { useState } from 'react'
import { Link, NavLink, useParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast, TrocarFoto, LinkAcesso, Avatar } from '../lib/ui.jsx'
import { tabsDe, grad, iniciais, precisaCliente, CORES } from '../lib/constants.js'
import Inicio from '../tabs/Inicio.jsx'
import Base from '../tabs/Base.jsx'
import Calendario from '../tabs/Calendario.jsx'
import Fotos from '../tabs/Fotos.jsx'
import Pendencias from '../tabs/Pendencias.jsx'
import Pagina from '../tabs/Pagina.jsx'
import Linha from '../tabs/Linha.jsx'
import Producao from '../tabs/Producao.jsx'
import Feed from '../tabs/Feed.jsx'
import Frequencia from '../tabs/Frequencia.jsx'
import Indicadores from '../tabs/Indicadores.jsx'
import Trafego from '../tabs/Trafego.jsx'
import Textos from '../tabs/Textos.jsx'
import Criativos from '../tabs/Criativos.jsx'
import Referencias from '../tabs/Referencias.jsx'
import Benchmarking from '../tabs/Benchmarking.jsx'
import Primeiros from '../tabs/Primeiros.jsx'
import Relatorio from '../tabs/Relatorio.jsx'
import Trimestre from '../tabs/Trimestre.jsx'
import Historia from '../tabs/Historia.jsx'
import Datas from '../tabs/Datas.jsx'
import { SocialCtx } from '../components/Post.jsx'

export default function Cliente({ perfil }) {
  const { cid, aba } = useParams()
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const equipe = perfil.papel !== 'cliente'
    const [cliente, todos, base, contas, pessoas] = await Promise.all([api.cliente(cid), api.posts(cid), api.base(cid), api.contas(cid).catch(() => null),
      equipe ? api.pessoasEquipe().catch(() => []) : []])
    // ideias (sem data, só da equipe) ficam fora do calendário
    return { cliente, semMigracao: contas === null, contas: contas || [], posts: todos.filter((p) => p.etapa !== 'ideia' && p.data), ideias: todos.filter((p) => p.etapa === 'ideia' || !p.data), base, pessoas }
  }, [cid, perfil.papel], 'cliente')
  const [convite, setConvite] = useState(false)
  const [config, setConfig] = useState(false)
  const souCliente = perfil.papel === 'cliente'
  if (carregando && !data) return <Carregando />
  if (erro || !data?.cliente) return <Carregando erro={erro || 'cliente não encontrado'} />
  const { cliente: c, posts, ideias, base, contas, pessoas, semMigracao } = data
  const ctx = { c, posts, ideias, base, contas, perfil, souCliente, recarregar }
  const aguardando = posts.filter(precisaCliente).length

  const tabs = (
    <div className="tabs" role="tablist">
      {tabsDe(souCliente).map(([k, l, i]) => <NavLink key={k} role="tab" to={`/c/${cid}/${k}`} className={({ isActive }) => (isActive ? 'on' : '')}><Icon name={i} />{l}</NavLink>)}
    </div>
  )
  const conteudo = {
    inicio: <Inicio {...ctx} />, primeiros: <Primeiros {...ctx} />, relatorio: <Relatorio {...ctx} />,
    trimestre: <Trimestre {...ctx} />, historia: <Historia {...ctx} />, datas: <Datas {...ctx} />, base: <Base {...ctx} />, calendario: <Calendario {...ctx} />,
    fotos: <Fotos {...ctx} />, pendencias: <Pendencias {...ctx} />,
    linha: <Linha {...ctx} />, feed: <Feed {...ctx} />, frequencia: <Frequencia {...ctx} />, analises: <Indicadores {...ctx} />,
    trafego: <Trafego {...ctx} />, textos: souCliente ? <Inicio {...ctx} /> : <Textos {...ctx} />,
    criativos: <Criativos {...ctx} />, referencias: <Referencias {...ctx} />,
    benchmarking: souCliente ? <Inicio {...ctx} /> : <Benchmarking {...ctx} />,
    producao: souCliente ? <Inicio {...ctx} /> : <Producao {...ctx} />,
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
          <button className="btn sm" onClick={() => setConfig(true)}><Icon name="settings" />Configurações</button>
          {perfil.papel === 'admin' && !c.interno && <button className="btn sm" onClick={() => setConvite(true)}><Icon name="users" />Acesso do cliente</button>}
        </>}
      </div>
      <div className={souCliente ? 'mob-only' : ''}>{tabs}</div>
      {semMigracao && !souCliente && ['linha', 'producao', 'feed', 'frequencia', 'analises'].includes(aba) && <div className="thread"><div><b>Falta atualizar o banco de dados.</b> Rode o arquivo supabase/migracoes/003_social_media.sql no SQL Editor do Supabase para esta parte funcionar.</div></div>}
      <SocialCtx.Provider value={{ contas, pessoas, admin: perfil.papel === 'admin' }}>{conteudo}</SocialCtx.Provider>
      {convite && <ConviteCliente c={c} onClose={() => setConvite(false)} />}
      {config && <ConfigCliente c={c} admin={perfil.papel === 'admin'} onClose={() => setConfig(false)} onSalvo={() => { setConfig(false); recarregar() }} />}
    </>
  )
}

function ConviteCliente({ c, onClose }) {
  const acessos = useCarregar(() => api.acessosDoCliente(c.id), [c.id])
  const [d, setD] = useState({ nome: c.contato || '', email: '' })
  const [erro, setErro] = useState('')
  const toast = useToast()
  const enviar = async (e) => {
    e.preventDefault(); setErro('')
    try { await api.convidar({ ...d, papel: 'cliente', cliente_id: c.id, funcao: '' }); toast(`${d.nome} adicionada. Agora gere o link de acesso e mande pelo WhatsApp.`); setD({ nome: '', email: '' }); acessos.recarregar() }
    catch (er) { setErro(er.message) }
  }
  return (
    <Modal titulo="Acesso do cliente" onClose={onClose}>
      <form className="side-r" onSubmit={enviar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Acesso do cliente ao portal</h2></div><BotaoFechar onClick={onClose} /></div>
        {acessos.data?.length ? <fieldset className="fld"><legend>Quem já tem acesso</legend>
          {acessos.data.map((p) => (
            <div key={p.id} className="acesso-row"><div style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Avatar nome={p.nome} foto={p.foto_url} size={32} /><b>{p.nome}</b></div><LinkAcesso pessoa={p} /></div>
          ))}
          <p className="note">O link de acesso serve para criar ou trocar a senha. Mande pelo WhatsApp.</p>
        </fieldset> : null}
        <span className="lbl" style={{ marginTop: 4 }}>Adicionar pessoa do cliente</span>
        <p className="sub">Ela só vê o espaço de {c.nome}. Depois de adicionar, gere o link de acesso e mande pelo WhatsApp.</p>
        <label className="fld"><span>Nome</span><input id="ccNome" required value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} /></label>
        <label className="fld"><span>E-mail</span><input id="ccEmail" type="email" required value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} /></label>
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri"><Icon name="check" />Adicionar pessoa</button></div>
      </form>
    </Modal>
  )
}

function ConfigCliente({ c, admin, onClose, onSalvo }) {
  const [d, setD] = useState({
    nome: c.nome || '', nicho: c.nicho || '', contato: c.contato || '', cor: c.cor || 'purple', logo_url: c.logo_url || null,
    meta_label: c.meta_label || '', meta_alvo: c.meta_alvo ?? '', meta_atual: c.meta_atual ?? '', trello_list_id: c.trello_list_id || '',
    ...('meta_conta_id' in c ? { meta_conta_id: c.meta_conta_id || '' } : {}),
    ...('whatsapp' in c ? { whatsapp: c.whatsapp || '', inicio_parceria: c.inicio_parceria || '' } : {}),
  })
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const num = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(/\D/g, '')))
  const trocarLogo = async (f) => { const url = await api.enviarFoto(`clientes/${c.id}`, f); setD((x) => ({ ...x, logo_url: url })) }
  const salvar = async (e) => {
    e.preventDefault(); setErro(''); setSalvando(true)
    try {
      const dados = { ...d, meta_alvo: num(d.meta_alvo), meta_atual: num(d.meta_atual), trello_list_id: d.trello_list_id.trim() || null }
      if (!admin) delete dados.trello_list_id
      if ('inicio_parceria' in dados) dados.inicio_parceria = dados.inicio_parceria || null
      if ('meta_conta_id' in dados) dados.meta_conta_id = String(dados.meta_conta_id).replace(/\D/g, '') || null
      await api.editarCliente(c.id, dados); toast('Cliente atualizado'); onSalvo()
    } catch (er) { setErro(er.message) }
    setSalvando(false)
  }
  return (
    <Modal titulo="Configurações do cliente" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Configurações do cliente</h2></div><BotaoFechar onClick={onClose} /></div>
        <fieldset className="fld"><legend>Logo</legend>
          <TrocarFoto onEnviar={trocarLogo} rotulo={d.logo_url ? 'Trocar logo' : 'Colocar logo'}>
            <div className="icon" style={grad(d.cor)}>{d.logo_url ? <img src={d.logo_url} alt="" /> : iniciais(d.nome)}</div>
          </TrocarFoto>
          {d.logo_url && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={() => setD({ ...d, logo_url: null })}>Remover logo</button>}
        </fieldset>
        <label className="fld"><span>Nome da marca</span><input required value={d.nome} onChange={set('nome')} /></label>
        <label className="fld"><span>Nicho</span><input value={d.nicho} onChange={set('nicho')} /></label>
        <label className="fld"><span>Pessoa de contato</span><input value={d.contato} onChange={set('contato')} /></label>
        {'whatsapp' in d && <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>WhatsApp do cliente</span><input inputMode="tel" value={d.whatsapp} onChange={set('whatsapp')} placeholder="(21) 99999-0000" /></label>
          <label className="fld"><span>Começo da parceria</span><input type="date" value={d.inicio_parceria} onChange={set('inicio_parceria')} /></label>
        </div>}
        <fieldset className="fld"><legend>Cor do cartão</legend>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{CORES.map((k) => (
            <button type="button" key={k} onClick={() => setD({ ...d, cor: k })} aria-label={k} style={{ ...grad(k), width: 36, height: 36, borderRadius: 10, border: d.cor === k ? '2px solid var(--fg)' : '2px solid transparent' }} />
          ))}</div>
        </fieldset>
        <label className="fld"><span>Meta (texto)</span><input value={d.meta_label} onChange={set('meta_label')} placeholder="Ex.: 3.200 seguidores até março" /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Meta em número</span><input inputMode="numeric" value={d.meta_alvo} onChange={set('meta_alvo')} /></label>
          <label className="fld"><span>Número atual</span><input inputMode="numeric" value={d.meta_atual} onChange={set('meta_atual')} /></label>
        </div>
        {'meta_conta_id' in d && <label className="fld"><span>Conta de anúncios da Meta (número, sem act_)</span><input value={d.meta_conta_id} onChange={set('meta_conta_id')} placeholder="123456789" /></label>}
        {admin && <label className="fld"><span>Lista do Trello deste cliente (opcional)</span><input value={d.trello_list_id} onChange={set('trello_list_id')} placeholder="Deixe vazio para usar a lista padrão Design a fazer" /></label>}
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri" disabled={salvando}><Icon name="check" />{salvando ? 'Salvando…' : 'Salvar'}</button></div>
      </form>
    </Modal>
  )
}
