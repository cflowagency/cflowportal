import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { TABS, PAGINAS_MODELO } from '../lib/constants.js'

// abas de texto: estratégia, linha editorial, datas, stories, análises, identidade
export default function Pagina({ c, aba, souCliente }) {
  const { data, erro, carregando, recarregar } = useCarregar(() => api.pagina(c.id, aba), [c.id, aba], 'pagina')
  const [edit, setEdit] = useState(false)
  const titulo = TABS.find(([k]) => k === aba)?.[1] || aba
  if (!PAGINAS_MODELO[aba]) return <Carregando erro="aba não encontrada" />
  if (carregando && data === null && !erro) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const secoes = data?.length ? data : null
  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">{titulo}</span><h3 style={{ fontSize: 20 }}>{titulo} de {c.nome}</h3></div>
        {!souCliente && <button className="btn sm" onClick={() => setEdit(true)}><Icon name="spark" />{secoes ? 'Editar' : 'Preencher'}</button>}
      </div>
      {secoes ? <div className="cols">{secoes.map((s, i) => (
        <section key={i} className="card pad box"><span className="lbl">{s.titulo}</span><p className="prose" style={{ whiteSpace: 'pre-line' }}>{s.texto}</p></section>
      ))}</div> : <section className="card pad"><div className="empty"><div className="ic"><Icon name="book" /></div><b>Ainda não preenchido</b><p className="sub">{souCliente ? 'A equipe CFLOW vai preencher esta parte.' : 'Clique em Preencher para começar.'}</p></div></section>}
      {edit && <Editar c={c} aba={aba} titulo={titulo} secoes={secoes || PAGINAS_MODELO[aba].map((t) => ({ titulo: t, texto: '' }))} onClose={() => setEdit(false)} onSalvo={() => { setEdit(false); recarregar() }} />}
    </>
  )
}

function Editar({ c, aba, titulo, secoes, onClose, onSalvo }) {
  const [rows, setRows] = useState(secoes)
  const toast = useToast()
  const set = (i, k, v) => setRows(rows.map((r, x) => (x === i ? { ...r, [k]: v } : r)))
  const salvar = async (e) => {
    e.preventDefault()
    try { await api.salvarPagina(c.id, aba, rows.filter((r) => r.titulo.trim() || r.texto.trim())); toast('Salvo'); onSalvo() } catch (er) { toast(er.message) }
  }
  return (
    <Modal titulo={titulo} onClose={onClose} largura={760}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{titulo}</h2></div><BotaoFechar onClick={onClose} /></div>
        {rows.map((r, i) => (
          <div className="fld" key={i} style={{ gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input aria-label="Título da seção" value={r.titulo} onChange={(e) => set(i, 'titulo', e.target.value)} style={{ flex: 1, background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px', fontWeight: 600 }} />
              <button type="button" className="icon-only" aria-label="Remover seção" onClick={() => setRows(rows.filter((_, x) => x !== i))}><Icon name="x" /></button>
            </div>
            <textarea aria-label="Texto" value={r.texto} onChange={(e) => set(i, 'texto', e.target.value)} />
          </div>
        ))}
        <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setRows([...rows, { titulo: '', texto: '' }])}><Icon name="plus" />Adicionar seção</button>
        <div className="actions"><button className="btn pri"><Icon name="check" />Salvar</button></div>
      </form>
    </Modal>
  )
}
