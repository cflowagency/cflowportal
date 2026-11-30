import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'

const PASTAS = ['Produtos e serviços', 'Bastidores', 'Equipe', 'Antes e depois', 'Eventos', 'Artes', 'Geral']
const CORES = ['purple', 'blue', 'red', 'pink', 'orange', 'green', 'cyan']

export default function Fotos({ c }) {
  const { data, erro, carregando, recarregar } = useCarregar(() => api.arquivos(c.id), [c.id], 'fotos')
  const [pasta, setPasta] = useState('Geral')
  const [aberta, setAberta] = useState(null)
  const [over, setOver] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const toast = useToast()
  const enviar = async (files) => {
    if (!files?.length) return
    setEnviando(true)
    try { for (const f of files) await api.enviarArquivo(c.id, pasta, f); toast(`${files.length} arquivo(s) enviado(s) para ${pasta}`); recarregar() } catch (e) { toast(e.message) }
    setEnviando(false)
  }
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const lista = aberta ? data.filter((a) => a.pasta === aberta) : data.slice(0, 12)
  return (
    <>
      <section className="card pad box"><span className="lbl">Enviar fotos e vídeos</span>
        <label className="fld"><span>Pasta</span><select id="pasta" value={pasta} onChange={(e) => setPasta(e.target.value)}>{PASTAS.map((p) => <option key={p}>{p}</option>)}</select></label>
        <label className={`drop ${over ? 'over' : ''}`} htmlFor="file"
          onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); enviar([...e.dataTransfer.files]) }}>
          <Icon name="upload" /><b style={{ color: 'var(--fg)' }}>{enviando ? 'Enviando…' : 'Toque para escolher ou arraste aqui'}</b><span>Vai para a pasta {pasta}.</span>
        </label>
        <input id="file" type="file" accept="image/*,video/*" multiple hidden onChange={(e) => enviar([...e.target.files])} />
      </section>
      <div className="grid">
        {PASTAS.map((p, i) => (
          <button key={p} className="card tile" style={{ minHeight: 170, ...(aberta === p ? { borderColor: 'hsl(213 89% 81% / .5)' } : {}) }} onClick={() => setAberta(aberta === p ? null : p)}>
            <div className="icon" style={{ background: `var(--g-${CORES[i % CORES.length]})` }}><Icon name="folder" /></div>
            <h3 style={{ fontSize: 19 }}>{p}</h3>
            <div className="meta"><span><Icon name="image" />{data.filter((a) => a.pasta === p).length} arquivos</span></div>
          </button>
        ))}
      </div>
      <section className="card pad box"><span className="lbl">{aberta ? `Pasta ${aberta}` : 'Enviados por último'}</span>
        {lista.length ? <div className="thumbs">{lista.map((a) => a.url && /\.(png|jpe?g|gif|webp|heic)$/i.test(a.nome)
          ? <a key={a.id} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome} /></a>
          : <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="ph" style={{ background: 'var(--g-cyan)' }}>{a.nome}</a>)}</div>
          : <p className="sub">Nenhum arquivo ainda.</p>}
      </section>
    </>
  )
}
