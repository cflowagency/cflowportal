import { useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { api } from './lib/api.js'
import { ToastProvider, Carregando, esquecer } from './lib/ui.jsx'
import { Sidebar, Topbar } from './components/Shell.jsx'
import Login, { NovaSenha } from './pages/Login.jsx'
import Painel from './pages/Painel.jsx'
import Equipe from './pages/Equipe.jsx'
import Cliente from './pages/Cliente.jsx'
import Config from './pages/Config.jsx'
import Mestre from './pages/Mestre.jsx'
import Financeiro from './pages/Financeiro.jsx'
import Capacidade from './pages/Capacidade.jsx'
import Proposta from './pages/Proposta.jsx'

export default function App() {
  const [perfil, setPerfil] = useState(undefined)
  const [erroSessao, setErroSessao] = useState('')
  const [menu, setMenu] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()

  // se a sessão guardada estiver quebrada (ex.: expirou) ou o perfil não carregar, limpa e mostra o motivo
  // na tela de entrar, em vez de voltar em silêncio para o login
  const carregar = () => api.sessao().then((p) => { if (p) setErroSessao(''); setPerfil(p) }).catch(async (e) => {
    await api.limparSessao?.()
    setErroSessao(e?.message || 'erro desconhecido')
    setPerfil(null)
  })
  useEffect(() => { carregar(); const s = api.onAuth(() => { esquecer(); carregar() }); return () => s?.unsubscribe?.() }, [])
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [loc.pathname])

  if (perfil === undefined) return <Carregando />
  if (loc.pathname === '/nova-senha') return <ToastProvider><Bg /><NovaSenha /></ToastProvider>
  if (!perfil) return <ToastProvider><Bg /><Login erroSessao={erroSessao} /></ToastProvider>

  const cliente = perfil.papel === 'cliente'
  const inicio = cliente ? `/c/${perfil.cliente_id}/inicio` : '/'

  return (
    <ToastProvider>
      <Bg />
      <div className="app">
        <Sidebar perfil={perfil} aberto={menu} onTrocar={(p) => { api.trocarPapel?.(p); nav('/') }} />
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <Topbar onMenu={() => setMenu(true)} />
          <main className="main">
            {api.modo === 'demo' && <div className="demo">Modo demonstração: dados de exemplo, nada é salvo</div>}
            <Routes>
              <Route path="/" element={cliente ? <Navigate to={inicio} replace /> : <Painel />} />
              <Route path="/equipe" element={cliente ? <Navigate to={inicio} replace /> : <Equipe perfil={perfil} />} />
              <Route path="/c/:cid/:aba" element={<Cliente perfil={perfil} />} />
              <Route path="/mestre" element={perfil.mestre ? <Mestre /> : <Navigate to={inicio} replace />} />
              <Route path="/financeiro" element={perfil.mestre ? <Financeiro /> : <Navigate to={inicio} replace />} />
              <Route path="/capacidade" element={perfil.papel === 'admin' ? <Capacidade perfil={perfil} /> : <Navigate to={inicio} replace />} />
              <Route path="/proposta" element={perfil.mestre ? <Proposta /> : <Navigate to={inicio} replace />} />
              <Route path="/config" element={<Config key={perfil.id} perfil={perfil} onPerfil={carregar} />} />
              <Route path="*" element={<Navigate to={inicio} replace />} />
            </Routes>
          </main>
        </div>
      </div>
      {menu && <div className="side-scrim" onClick={() => setMenu(false)} />}
    </ToastProvider>
  )
}

const Bg = () => <div className="bgfx" aria-hidden="true"><b /><i /><i /><i /></div>
