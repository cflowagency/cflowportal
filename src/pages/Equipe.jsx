import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast, Avatar, TrocarFoto, LinkAcesso } from '../lib/ui.jsx'
import { FUNCOES, CORES } from '../lib/constants.js'

export default function Equipe({ perfil }) {
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [equipe, clientes] = await Promise.all([api.equipe(), api.clientes()])
    return { equipe, clientes }
  }, [], 'equipe')
  const [modal, setModal] = useState(null) // {membro?}
  const admin = perfil.papel === 'admin'
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const { equipe, clientes } = data
  const nomeCli = (id) => clientes.find((c) => c.id === id)?.nome

  return (
    <>
      <div className="sec-head">
        <div><h1 className="h1">Equipe</h1><p className="sub">Quem faz parte da CFLOW e quais clientes cada pessoa acompanha</p></div>
        {admin && <button className="btn pri" onClick={() => setModal({})}><Icon name="plus" />Adicionar pessoa</button>}
      </div>
      <div className="grid">
        {equipe.map((m, i) => (
          <section key={m.id} className="card tile" style={{ minHeight: 220, cursor: 'default' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar nome={m.nome} foto={m.foto_url} cor={CORES[i % CORES.length]} size={56} />
              <div style={{ minWidth: 0 }}><h3 style={{ fontSize: 19 }}>{m.nome}</h3><div className="nicho" style={{ marginTop: 0 }}>{m.funcao}</div></div>
            </div>
            <div><span className={`chip ${m.papel === 'admin' ? 'st-agendado' : ''}`}>{m.papel === 'admin' ? 'Admin · vê tudo' : 'Equipe · só clientes marcados'}</span></div>
            <div className="meta" style={{ flexDirection: 'column', gap: 8 }}>
              <span><Icon name="folder" />{m.papel === 'admin' ? 'Todos os clientes' : `${m.clientes.length} ${m.clientes.length === 1 ? 'cliente' : 'clientes'}`}</span>
              {m.papel !== 'admin' && <div className="chips">{m.clientes.map((id) => <span key={id} className="chip">{nomeCli(id)}</span>)}</div>}
            </div>
            {m.id === perfil.id ? <Link className="btn sm ghost" to="/config">Editar meu perfil e foto</Link>
              : admin && <><button className="btn sm ghost" onClick={() => setModal({ membro: m })}>Editar acesso e foto</button><LinkAcesso pessoa={m} /></>}
          </section>
        ))}
        {admin && <button className="card tile add" style={{ minHeight: 220 }} onClick={() => setModal({})}><Icon name="plus" /><span>Adicionar pessoa</span></button>}
      </div>
      <section className="card pad box"><span className="lbl">Como funciona</span>
        <ul className="list"><li>Você adiciona a pessoa com nome, função e e-mail.</li><li>Depois, clique em Link de acesso no cartão dela e mande pelo WhatsApp. Ela clica e cria a senha.</li><li>Admin vê todos os clientes. Equipe vê só os clientes marcados.</li><li>Os clientes nunca veem a área da equipe, só o próprio espaço.</li></ul>
      </section>
      {modal && <MembroModal membro={modal.membro} clientes={clientes} onClose={() => setModal(null)} onSalvo={() => { setModal(null); recarregar() }} />}
    </>
  )
}

function MembroModal({ membro, clientes, onClose, onSalvo }) {
  const [d, setD] = useState({ nome: membro?.nome || '', email: '', funcao: membro?.funcao || FUNCOES[0], papel: membro?.papel || 'equipe', clientes: membro?.clientes || [] })
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  const marcar = (id) => setD({ ...d, clientes: d.clientes.includes(id) ? d.clientes.filter((x) => x !== id) : [...d.clientes, id] })
  const salvar = async (e) => {
    e.preventDefault(); setErro(''); setEnviando(true)
    try {
      if (membro) { await api.editarAcesso(membro.id, d); toast('Acesso atualizado') }
      else { await api.convidar(d); toast(`${d.nome} adicionada. Agora clique em Link de acesso no cartão dela e mande pelo WhatsApp.`) }
      onSalvo()
    } catch (er) { setErro(er.message) }
    setEnviando(false)
  }
  return (
    <Modal titulo={membro ? 'Editar acesso' : 'Adicionar pessoa'} onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Equipe</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{membro ? `Editar acesso de ${membro.nome}` : 'Adicionar pessoa'}</h2></div><BotaoFechar onClick={onClose} /></div>
        {membro && <fieldset className="fld"><legend>Foto</legend>
          <TrocarFoto onEnviar={async (f) => { const url = await api.enviarFoto(`perfis/${membro.id}`, f); await api.editarPerfil(membro.id, { foto_url: url }); setD((x) => ({ ...x, foto_url: url })); toast('Foto atualizada') }}>
            <Avatar nome={membro.nome} foto={d.foto_url ?? membro.foto_url} size={64} />
          </TrocarFoto></fieldset>}
        {!membro && <>
          <label className="fld"><span>Nome</span><input id="mNome" required value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} /></label>
          <label className="fld"><span>E-mail</span><input id="mEmail" type="email" required value={d.email} onChange={(e) => setD({ ...d, email: e.target.value })} placeholder="nome@email.com" /></label>
        </>}
        <label className="fld"><span>Função</span><select id="mFuncao" value={d.funcao} onChange={(e) => setD({ ...d, funcao: e.target.value })}>{[...new Set([...FUNCOES, d.funcao])].map((f) => <option key={f}>{f}</option>)}</select></label>
        <fieldset className="fld"><legend>Acesso</legend>
          <label className="opt"><input type="radio" name="papel" checked={d.papel === 'equipe'} onChange={() => setD({ ...d, papel: 'equipe' })} /> Equipe: só os clientes marcados abaixo</label>
          <label className="opt"><input type="radio" name="papel" checked={d.papel === 'admin'} onChange={() => setD({ ...d, papel: 'admin' })} /> Admin: vê todos os clientes e a equipe</label>
        </fieldset>
        {d.papel === 'equipe' && <fieldset className="fld"><legend>Clientes que essa pessoa acompanha</legend>
          {clientes.map((c) => <label className="opt" key={c.id}><input type="checkbox" checked={d.clientes.includes(c.id)} onChange={() => marcar(c.id)} /> {c.nome} <span className="note">· {c.nicho}</span></label>)}
        </fieldset>}
        {erro && <p className="err">{erro}</p>}
        <div className="actions"><button className="btn pri" disabled={enviando}><Icon name="check" />{membro ? 'Salvar' : 'Adicionar pessoa'}</button></div>
      </form>
    </Modal>
  )
}
