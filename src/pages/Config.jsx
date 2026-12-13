import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { SenhaInput } from '../components/SenhaInput.jsx'
import { Avatar, TrocarFoto, useToast } from '../lib/ui.jsx'
import { FUNCOES } from '../lib/constants.js'

export default function Config({ perfil, onPerfil }) {
  const cliente = perfil.papel === 'cliente'
  const [d, setD] = useState({ nome: perfil.nome || '', funcao: perfil.funcao || '' })
  const [senha, setSenha] = useState({ a: '', b: '' })
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()

  const trocarFoto = async (f) => {
    const url = await api.enviarFoto(`perfis/${perfil.id}`, f)
    await api.editarPerfil(perfil.id, { foto_url: url })
    await onPerfil(); toast('Foto atualizada')
  }
  const tirarFoto = async () => { await api.editarPerfil(perfil.id, { foto_url: null }); await onPerfil(); toast('Foto removida') }
  const salvar = async (e) => {
    e.preventDefault(); setSalvando(true)
    try { await api.editarPerfil(perfil.id, cliente ? { nome: d.nome } : d); await onPerfil(); toast('Dados salvos') } catch (er) { toast(er.message) }
    setSalvando(false)
  }
  const mudarSenha = async (e) => {
    e.preventDefault()
    if (senha.a.length < 8) { toast('A senha precisa ter pelo menos 8 caracteres'); return }
    if (senha.a !== senha.b) { toast('As duas senhas não são iguais'); return }
    try { await api.novaSenha(senha.a); setSenha({ a: '', b: '' }); toast('Senha alterada') } catch (er) { toast(er.message) }
  }

  return (
    <>
      <div className="sec-head"><div><h1 className="h1">Configurações</h1><p className="sub">Sua foto, seus dados e sua senha</p></div></div>
      <div className="cols">
        <section className="card pad box">
          <span className="lbl">Meu perfil</span>
          <TrocarFoto onEnviar={trocarFoto} rotulo={perfil.foto_url ? 'Trocar foto' : 'Colocar foto'}>
            <Avatar nome={perfil.nome} foto={perfil.foto_url} size={84} />
          </TrocarFoto>
          {perfil.foto_url && <button className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={tirarFoto}>Remover foto</button>}
          <form className="formcol" onSubmit={salvar}>
            <label className="fld"><span>Nome</span><input required value={d.nome} onChange={(e) => setD({ ...d, nome: e.target.value })} /></label>
            {!cliente && <label className="fld"><span>Função</span>
              <input list="funcoes" value={d.funcao} onChange={(e) => setD({ ...d, funcao: e.target.value })} placeholder="Ex.: Designer" />
              <datalist id="funcoes">{FUNCOES.map((f) => <option key={f} value={f} />)}</datalist></label>}
            <div className="actions"><button className="btn pri" disabled={salvando}><Icon name="check" />Salvar</button></div>
          </form>
        </section>
        <section className="card pad box">
          <span className="lbl">Senha</span>
          <form className="formcol" onSubmit={mudarSenha}>
            <label className="fld"><span>Nova senha</span><SenhaInput autoComplete="new-password" value={senha.a} onChange={(e) => setSenha({ ...senha, a: e.target.value })} /></label>
            <label className="fld"><span>Repita a nova senha</span><SenhaInput autoComplete="new-password" value={senha.b} onChange={(e) => setSenha({ ...senha, b: e.target.value })} /></label>
            <div className="actions"><button className="btn">Trocar senha</button></div>
          </form>
          <span className="lbl" style={{ marginTop: 8 }}>Conta</span>
          <p className="sub">{cliente ? 'Cliente' : perfil.papel === 'admin' ? 'Admin · vê todos os clientes' : 'Equipe CFLOW'}</p>
          {api.modo === 'real' && <div className="actions"><button className="btn ghost" onClick={() => api.sair()}><Icon name="back" />Sair do portal</button></div>}
        </section>
      </div>
    </>
  )
}
