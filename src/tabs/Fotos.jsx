import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'

const PASTAS = ['Produtos e serviços', 'Bastidores', 'Equipe', 'Antes e depois', 'Eventos', 'Artes', 'Geral']
const CORES = ['purple', 'blue', 'red', 'pink', 'orange', 'green', 'cyan']

export default function Fotos({ c, souCliente }) {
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
  const soltos = data.filter((a) => !a.criativo_id)
  const lista = aberta ? soltos.filter((a) => a.pasta === aberta) : soltos.slice(0, 12)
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
      {aberta === 'Antes e depois' ? <AntesDepois lista={lista} souCliente={souCliente} onMudou={recarregar} /> :
      <section className="card pad box"><span className="lbl">{aberta ? `Pasta ${aberta}` : 'Enviados por último'}</span>
        {lista.length ? <div className="thumbs">{lista.map((a) => a.url && /\.(png|jpe?g|gif|webp|heic)$/i.test(a.nome)
          ? <a key={a.id} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome} /></a>
          : <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="ph" style={{ background: 'var(--g-cyan)' }}>{a.nome}</a>)}</div>
          : <p className="sub">Nenhum arquivo ainda.</p>}
      </section>}
    </>
  )
}

// antes e depois: só vai para o marketing o que tem autorização de imagem
function AntesDepois({ lista, souCliente, onMudou }) {
  const [so, setSo] = useState(false)
  const [busca, setBusca] = useState('')
  const [local, setLocal] = useState({})
  const toast = useToast()
  const val = (a, k) => local[a.id + k] ?? a[k]
  const salvar = async (a, d) => {
    setLocal((x) => ({ ...x, ...Object.fromEntries(Object.entries(d).map(([k, v]) => [a.id + k, v])) }))
    try { await api.editarArquivo(a.id, d) } catch (e) { toast(e.message); onMudou() }
  }
  const itens = lista.filter((a) => (!so || val(a, 'autorizado')) && (!busca || (val(a, 'descricao') + ' ' + a.nome).toLowerCase().includes(busca.toLowerCase())))
  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><span className="lbl">Antes e depois</span><h3>Biblioteca de antes e depois</h3>
          <p className="sub">Marque como autorizado só quando houver termo de imagem assinado. No marketing, use apenas os autorizados.</p></div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <div className="tabs"><button className={!so ? 'on' : ''} onClick={() => setSo(false)}>Todos</button><button className={so ? 'on' : ''} onClick={() => setSo(true)}>Só autorizados para divulgar</button></div>
        <input aria-label="Buscar" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar procedimento ou nome" style={{ flex: 1, minWidth: 200, background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '9px 12px' }} />
      </div>
      {itens.length ? <div className="need">{itens.map((a) => (
        <div key={a.id} className="card post-card" style={{ cursor: 'default' }}>
          {a.url && /\.(png|jpe?g|gif|webp|heic)$/i.test(a.nome) ? <a href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.nome} style={{ aspectRatio: '1', objectFit: 'cover', width: '100%' }} /></a>
            : <a href={a.url} target="_blank" rel="noreferrer" className="art textonly" style={{ aspectRatio: '1' }}><strong>{a.nome}</strong></a>}
          <div className="body">
            {souCliente ? <b>{val(a, 'descricao') || a.nome}</b>
              : <input aria-label="Procedimento" defaultValue={val(a, 'descricao')} placeholder="Procedimento (ex.: limpeza de pele)" onBlur={(e) => e.target.value !== (a.descricao || '') && salvar(a, { descricao: e.target.value })}
                style={{ background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 8, padding: '7px 10px', width: '100%' }} />}
            {souCliente ? <span className={`chip ${val(a, 'autorizado') ? 'st-aprovado' : 'st-ajuste'}`} style={{ alignSelf: 'flex-start' }}>{val(a, 'autorizado') ? 'Autorizado para divulgar' : 'Sem autorização'}</span>
              : <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}><input type="checkbox" checked={!!val(a, 'autorizado')} onChange={(e) => salvar(a, { autorizado: e.target.checked })} />Autorizado para divulgar (termo assinado)</label>}
          </div>
        </div>
      ))}</div> : <p className="sub">{so ? 'Nenhuma foto autorizada para divulgação ainda.' : 'Nenhum antes e depois ainda. Envie escolhendo a pasta Antes e depois.'}</p>}
    </section>
  )
}
