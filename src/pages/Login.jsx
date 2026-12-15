import { useEffect, useState } from 'react'
import { api, erroDoLink } from '../lib/api.js'
import { useToast } from '../lib/ui.jsx'
import { SenhaInput } from '../components/SenhaInput.jsx'

// traduz o erro do Supabase para algo que dê para agir
export function motivoErro(msg = '') {
  const m = msg.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha não conferem. Confira se não tem espaço ou letra maiúscula sobrando, ou use "Esqueci minha senha".'
  if (m.includes('email not confirmed')) return 'Este e-mail ainda não foi confirmado. Peça um link de acesso novo para a CFLOW.'
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes')) return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'
  if (m.includes('failed to fetch') || m.includes('network') || m.includes('load failed')) return 'Sem conexão com o servidor. Confira a internet e tente de novo.'
  if (m.includes('banned')) return 'Este acesso foi bloqueado. Fale com a CFLOW.'
  if (m.includes('multiple (or no) rows') || m.includes('0 rows') || m.includes('no rows')) return 'Seu login existe, mas o seu perfil no portal não foi encontrado. Fale com a CFLOW.'
  if (m.includes('jwt') || m.includes('refresh token') || m.includes('session')) return 'Sua sessão tinha expirado. Entre de novo.'
  return 'Não deu para entrar: ' + msg
}

export default function Login({ erroSessao = '' }) {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(erroSessao ? motivoErro(erroSessao) : '')
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  useEffect(() => { if (erroSessao) { setErro(motivoErro(erroSessao)); setEnviando(false) } }, [erroSessao])

  const entrar = async (e) => {
    e.preventDefault(); setErro(''); setEnviando(true)
    try { await api.entrar(email.trim().toLowerCase(), senha) } catch (er) { setErro(motivoErro(er?.message)) }
    setEnviando(false)
  }
  const esqueci = async () => {
    if (!email.trim()) { setErro('Digite seu e-mail primeiro.'); return }
    try { await api.esqueciSenha(email.trim().toLowerCase()); toast('Enviamos um link para criar uma nova senha') } catch (e) { setErro(motivoErro(e.message)) }
  }

  return (
    <div className="login">
      <form className="card pad" onSubmit={entrar}>
        <div className="logo" style={{ padding: 0 }}><span>C<b>FLOW</b></span></div>
        <div><h1 className="h1" style={{ fontSize: 24 }}>Entrar no portal</h1><p className="sub">Use o e-mail do seu convite.</p></div>
        <label className="fld"><span>E-mail</span><input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="fld"><span>Senha</span><SenhaInput id="senha" autoComplete="current-password" required value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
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
  const [sessao, setSessao] = useState(null) // null = verificando
  const [email, setEmail] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [salvando, setSalvando] = useState(false)
  useEffect(() => { if (erroDoLink()) setSessao(false); else api.temSessao().then(setSessao).catch(() => setSessao(false)) }, [])

  const salvar = async (e) => {
    e.preventDefault(); setErro('')
    if (senha.length < 8) { setErro('Use pelo menos 8 caracteres.'); return }
    setSalvando(true)
    try { await api.novaSenha(senha); window.location.href = '/' }
    catch (er) { if (/session/i.test(er.message)) setSessao(false); else setErro(er.message) }
    setSalvando(false)
  }
  const novoLink = async (e) => {
    e.preventDefault(); setErro('')
    try { await api.esqueciSenha(email.trim()); setEnviado(true) } catch (er) { setErro(er.message) }
  }

  if (sessao === null) return <div className="login"><div className="card pad"><p className="sub">Abrindo seu link…</p></div></div>
  if (!sessao) return (
    <div className="login">
      <form className="card pad" onSubmit={novoLink}>
        <div className="logo" style={{ padding: 0 }}><span>C<b>FLOW</b></span></div>
        <div><h1 className="h1" style={{ fontSize: 24 }}>Esse link não vale mais</h1>
          <p className="sub">Links de convite e de senha só funcionam uma vez e por pouco tempo. Às vezes o próprio e-mail abre o link antes de você. Coloque seu e-mail que mandamos um link novo na hora.</p></div>
        {enviado ? <p className="sub" style={{ color: 'var(--fg)' }}>Pronto! Abra o e-mail mais recente que enviamos e clique no link para criar sua senha.</p> : <>
          <label className="fld"><span>E-mail</span><input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          {erro && <p className="err">{erro}</p>}
          <button className="btn pri">Enviar link novo</button>
        </>}
        <a className="btn ghost sm" href="/" style={{ textDecoration: 'none', color: 'var(--fg)' }}>Voltar para entrar</a>
      </form>
    </div>
  )
  return (
    <div className="login">
      <form className="card pad" onSubmit={salvar}>
        <div className="logo" style={{ padding: 0 }}><span>C<b>FLOW</b></span></div>
        <div><h1 className="h1" style={{ fontSize: 24 }}>Crie sua senha</h1><p className="sub">Você vai usar essa senha para entrar no portal.</p></div>
        <label className="fld"><span>Nova senha</span><SenhaInput id="nova" autoComplete="new-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></label>
        {erro && <p className="err">{erro}</p>}
        <button className="btn pri" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar e entrar'}</button>
      </form>
    </div>
  )
}
