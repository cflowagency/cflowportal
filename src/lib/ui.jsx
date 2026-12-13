import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Icon } from '../components/Icon.jsx'
import { api } from './api.js'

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
const memoria = new Map()
export const esquecer = () => memoria.clear()
export function useCarregar(fn, deps, chave) {
  const k = chave ? chave + '|' + deps.join('|') : null
  const [st, setSt] = useState(() => ({ data: k ? memoria.get(k) ?? null : null, erro: null, carregando: true }))
  const [v, setV] = useState(0)
  useEffect(() => {
    let vivo = true
    setSt((s) => ({ data: k ? memoria.get(k) ?? null : s.data, erro: null, carregando: true }))
    fn().then((data) => { if (k) memoria.set(k, data); vivo && setSt({ data, erro: null, carregando: false }) })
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

// escolher e enviar uma foto nova (perfil ou logo)
export function TrocarFoto({ children, onEnviar, rotulo = 'Trocar foto' }) {
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  const escolher = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) { toast('Escolha uma imagem (JPG ou PNG)'); return }
    setEnviando(true)
    try { await onEnviar(f) } catch (er) { toast(er.message) }
    setEnviando(false)
  }
  return (
    <div className="foto-edit">
      {children}
      <label className={`btn sm ${enviando ? 'busy' : ''}`}><Icon name="upload" />{enviando ? 'Enviando…' : rotulo}
        <input type="file" accept="image/*" hidden disabled={enviando} onChange={escolher} /></label>
    </div>
  )
}

// gera o link de acesso de alguém (criar/trocar senha) para mandar pelo WhatsApp
export function LinkAcesso({ pessoa }) {
  const [msg, setMsg] = useState('')
  const [gerando, setGerando] = useState(false)
  const toast = useToast()
  const gerar = async () => {
    setGerando(true)
    try {
      const link = await api.linkAcesso(pessoa.id)
      const primeiro = (pessoa.nome || '').split(' ')[0]
      const texto = `Oi${primeiro ? ', ' + primeiro : ''}! Aqui está seu acesso ao portal da CFLOW: ${link}\n\nÉ só clicar e criar sua senha. O link funciona uma vez e vale por 1 hora.`
      setMsg(texto)
      try { await navigator.clipboard.writeText(texto); toast('Link copiado. É só colar no WhatsApp.') } catch { /* sem permissão: a pessoa copia pela caixa */ }
    } catch (e) { toast(e.message) }
    setGerando(false)
  }
  return (
    <div className="link-acesso">
      <button type="button" className="btn sm" disabled={gerando} onClick={gerar}><Icon name="msg" />{gerando ? 'Gerando…' : msg ? 'Gerar outro link' : 'Link de acesso'}</button>
      {msg && <>
        <textarea readOnly value={msg} onFocus={(e) => e.target.select()} rows={4} />
        <div className="actions">
          <button type="button" className="btn sm" onClick={() => navigator.clipboard.writeText(msg).then(() => toast('Copiado')).catch(() => toast('Selecione o texto e copie'))}>Copiar</button>
          <a className="btn sm pri" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>Abrir no WhatsApp</a>
        </div>
      </>}
    </div>
  )
}

// aviso quando falta rodar o SQL novo no Supabase
export function FaltaBanco({ erro }) {
  return (
    <section className="card pad"><div className="empty"><div className="ic"><Icon name="settings" /></div><b>Falta atualizar o banco de dados</b>
      <p className="sub">Rode o arquivo supabase/migracoes/rodar_agora_tudo.sql no SQL Editor do Supabase e abra esta página de novo.</p>
      {erro && <p className="sub" style={{ fontSize: 12 }}>{erro}</p>}</div></section>
  )
}
