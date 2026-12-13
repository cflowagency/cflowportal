import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Icon } from './Icon.jsx'
import { api } from '../lib/api.js'
import { Avatar } from '../lib/ui.jsx'
import { tabsDe } from '../lib/constants.js'

const Logo = () => <div className="logo"><span>C<b>FLOW</b></span></div>

export function Sidebar({ perfil, aberto, onTrocar }) {
  const cliente = perfil.papel === 'cliente'
  const loc = useLocation()
  const cls = ({ isActive }) => (isActive ? 'on' : '')
  const [nossa, setNossa] = useState(null) // espaço da própria CFLOW
  useEffect(() => { if (!cliente) api.clientes().then((cs) => setNossa(cs.find((c) => c.interno) || null)).catch(() => {}) }, [cliente])
  const naNossa = nossa && loc.pathname.startsWith(`/c/${nossa.id}/`)
  return (
    <aside className={`side ${aberto ? 'open' : ''}`}>
      <Logo />
      <div className="menu-lbl">{cliente ? 'Seu espaço' : 'Menu'}</div>
      <nav className="nav">
        {cliente
          ? tabsDe(true).map(([k, l, i]) => (
              <NavLink key={k} to={`/c/${perfil.cliente_id}/${k}`} className={cls}><Icon name={i} />{l}</NavLink>
            ))
          : <>
              {perfil.mestre && <NavLink to="/mestre" className={cls}><Icon name="chart" />Painel mestre</NavLink>}
              {perfil.mestre && <NavLink to="/financeiro" className={cls}><Icon name="money" />Financeiro</NavLink>}
              <NavLink to="/" end className={cls}><Icon name="home" />Painel</NavLink>
              <NavLink to="/" className={() => (loc.pathname.startsWith('/c/') && !naNossa ? 'on' : '')}><Icon name="folder" />Clientes</NavLink>
              {nossa && <NavLink to={`/c/${nossa.id}/inicio`} className={() => (naNossa ? 'on' : '')}><Icon name="spark" />CFLOW (nossa marca)</NavLink>}
              <NavLink to="/equipe" className={cls}><Icon name="users" />Equipe</NavLink>
              {perfil.papel === 'admin' && <NavLink to="/capacidade" className={cls}><Icon name="clock" />Capacidade da equipe</NavLink>}
              {perfil.mestre && <NavLink to="/proposta" className={cls}><Icon name="spark" />Gerar proposta</NavLink>}
            </>}
        <NavLink to="/config" className={cls}><Icon name="settings" />Configurações</NavLink>
      </nav>
      <div className="side-foot">
        {api.modo === 'demo' && <>
          <div className="menu-lbl" style={{ padding: '0 4px' }}>Ver como</div>
          <div className="role" role="group" aria-label="Ver como">
            <button className={!cliente ? 'on' : ''} onClick={() => onTrocar('admin')}>Equipe</button>
            <button className={cliente ? 'on' : ''} onClick={() => onTrocar('cliente')}>Cliente</button>
          </div>
        </>}
        <div className="user">
          <Link to="/config" className="user-link" title="Configurações">
            <Avatar nome={perfil.nome} foto={perfil.foto_url} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontWeight: 600 }}>{perfil.nome}</div>
              <small>{cliente ? 'Cliente' : perfil.funcao || 'Equipe CFLOW'}</small>
            </div>
          </Link>
          {api.modo === 'real' && <button className="icon-only" onClick={() => api.sair()} aria-label="Sair" title="Sair"><Icon name="back" /></button>}
        </div>
      </div>
    </aside>
  )
}

export function Topbar({ onMenu }) {
  return (
    <header className="topbar">
      <button className="icon-btn" onClick={onMenu} aria-label="Abrir menu"><Icon name="menu" /></button>
      <Logo />
      <span style={{ width: 40 }} />
    </header>
  )
}
