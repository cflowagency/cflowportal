import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Icon } from '../components/Icon.jsx'

// aviso rápido no rodapé
const ToastCtx = createContext(() => {})
export const useToast = () => useContext(ToastCtx)
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(null)
  const show = useCallback((t) => { setMsg({ t, k: Date.now() }) }, [])
  useEffect(() => { if (!msg) return; const h = setTimeout(() => setMsg(null), 2800); return () => clearTimeout(h) }, [msg])
  return <ToastCtx.Provider value={show}>{children}{msg && <div className="toast" role="status" key={msg.k}>{msg.t}</div>}</ToastCtx.Provider>
}

// carrega dados e permite recarregar
export function useCarregar(fn, deps) {
  const [st, setSt] = useState({ data: null, erro: null, carregando: true })
  const [v, setV] = useState(0)
  useEffect(() => {
    let vivo = true
    setSt((s) => ({ ...s, carregando: true }))
    fn().then((data) => vivo && setSt({ data, erro: null, carregando: false }))
      .catch((e) => vivo && setSt({ data: null, erro: e.message, carregando: false }))
    return () => { vivo = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, v])
  return { ...st, recarregar: () => setV((x) => x + 1) }
}

export function Carregando({ erro }) {
  return <div className="loading">{erro ? <span className="err">Não deu para carregar: {erro}</span> : 'Carregando…'}</div>
}

export function Modal({ titulo, onClose, children, largura = 560, semGrade = true }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} style={semGrade ? { gridTemplateColumns: '1fr', width: `min(${largura}px,100%)` } : undefined}>
        {children}
      </div>
    </div>
  )
}
export const BotaoFechar = ({ onClick }) => <button type="button" className="x" onClick={onClick} aria-label="Fechar"><Icon name="x" /></button>

export function Avatar({ nome, foto, cor, size = 38 }) {
  const ini = (nome || '').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  return <div className="avatar" style={{ width: size, height: size, ...(cor ? { background: `var(--g-${cor})`, color: '#fff' } : {}) }}>{foto ? <img src={foto} alt="" /> : ini}</div>
}
