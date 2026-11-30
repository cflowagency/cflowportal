import { useState } from 'react'
import { api } from '../lib/api.js'
import { useToast } from '../lib/ui.jsx'

export default function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()

  const entrar = async (e) => {
    e.preventDefault(); setErro(''); setEnviando(true)
    try { await api.entrar(email.trim(), senha) } catch { setErro('E-mail ou senha não conferem.') }
    setEnviando(false)
  }
  const esqueci = async () => {
    if (!email.trim()) { setErro('Digite seu e-mail primeiro.'); return }
    try { await api.esqueciSenha(email.trim()); toast('Enviamos um link para criar uma nova senha') } catch (e) { setErro(e.message) }
  }

  return (
    <div className="login">
      <form className="card pad" onSubmit={entrar}>
        <div className="logo" style={{ padding: 0 }}><span>C<b>FLOW</b></span></div>
        <div><h1 className="h1" style={{ fontSize: 24 }}>Entrar no portal</h1><p className="sub">Use o e-mail do seu convite.</p></div>
        <label className="fld"><span>E-mail</span><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="fld"><span>Senha</span><input id="senha" type="password" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn pri" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        <button type="button" className="btn ghost sm" onClick={esqueci}>Esqueci minha senha</button>
      </form>
    </div>
  )
}

export function NovaSenha() {
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const salvar = async (e) => {
    e.preventDefault()
    if (senha.length < 8) { setErro('Use pelo menos 8 caracteres.'); return }
    try { await api.novaSenha(senha); window.location.href = '/' } catch (er) { setErro(er.message) }
  }
  return (
    <div className="login">
      <form className="card pad" onSubmit={salvar}>
        <div className="logo" style={{ padding: 0 }}><span>C<b>FLOW</b></span></div>
        <div><h1 className="h1" style={{ fontSize: 24 }}>Crie sua senha</h1><p className="sub">Você vai usar essa senha para entrar no portal.</p></div>
        <label className="fld"><span>Nova senha</span><input id="nova" type="password" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn pri">Salvar e entrar</button>
      </form>
    </div>
  )
}
