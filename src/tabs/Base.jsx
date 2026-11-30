import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { BASE_SECOES, baseInfo, blocoCompleto } from '../lib/constants.js'

export default function Base({ c, base, souCliente, recarregar }) {
  const [edit, setEdit] = useState(null)
  const bi = baseInfo(base)
  return (
    <>
      <section className="card pad box">
        <div className="sec-head">
          <div><span className="lbl">Base da marca</span><h3 style={{ fontSize: 20 }}>Tudo que precisamos saber antes de criar qualquer conteúdo</h3></div>
          {bi.pronta ? <span className="chip st-aprovado"><Icon name="check" /> Base completa, conteúdo liberado</span> : <span className="chip st-ajuste">Faltam {bi.total - bi.ok} blocos</span>}
        </div>
        <div className="prog"><i style={{ width: (bi.ok / bi.total) * 100 + '%' }} /></div>
        <p className="sub">{bi.ok} de {bi.total} blocos completos. {bi.pronta ? 'Toda legenda, arte e roteiro segue o que está aqui.' : 'A criação de conteúdo começa quando a base estiver completa.'}</p>
        <div className="chips">{BASE_SECOES.map(([k, l]) => <a key={k} href={`#b-${k}`} className={`chip ${blocoCompleto(base[k]) ? 'st-aprovado' : 'st-ajuste'}`} style={{ textDecoration: 'none' }}>{blocoCompleto(base[k]) ? '✓ ' : ''}{l}</a>)}</div>
      </section>
      <div className="cols">
        {BASE_SECOES.map(([k, l, i], n) => {
          const d = base[k], ok = blocoCompleto(d)
          return (
            <section className="card pad box" id={`b-${k}`} key={k} style={{ scrollMarginTop: 90 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <span className="lbl" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon name={i} />Bloco {n + 1}</span>
                <span className={`chip ${ok ? 'st-aprovado' : 'st-ajuste'}`}>{ok ? 'Completo' : 'Falta preencher'}</span>
              </div>
              <h3>{l}</h3>
              {ok ? <dl className="fields">{d.filter(([, v]) => String(v || '').trim()).map(([t, v], j) => <div key={j}><dt>{t}</dt><dd style={{ whiteSpace: 'pre-line' }}>{v}</dd></div>)}</dl> : <p className="sub">Ainda não preenchido.</p>}
              <button className={`btn sm ${ok ? 'ghost' : 'pri'}`} onClick={() => setEdit(k)}>{ok ? 'Editar' : souCliente ? 'Responder agora' : 'Preencher'}</button>
            </section>
          )
        })}
      </div>
      {edit && <EditarBloco c={c} chave={edit} campos={base[edit]} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
    </>
  )
}

function EditarBloco({ c, chave, campos, onClose, onSalvo }) {
  const [, titulo, , modelo] = BASE_SECOES.find(([k]) => k === chave)
  const inicial = campos?.length ? campos : modelo.map((t) => [t, ''])
  const [rows, setRows] = useState(inicial)
  const toast = useToast()
  const set = (i, j, v) => setRows(rows.map((r, x) => (x === i ? (j === 0 ? [v, r[1]] : [r[0], v]) : r)))
  const salvar = async (e) => {
    e.preventDefault()
    try { await api.salvarBloco(c.id, chave, rows.filter(([t, v]) => t.trim() || v.trim())); toast('Bloco salvo'); onSalvo() } catch (er) { toast(er.message) }
  }
  return (
    <Modal titulo={titulo} onClose={onClose} largura={720}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Base da marca</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{titulo}</h2></div><BotaoFechar onClick={onClose} /></div>
        {rows.map(([t, v], i) => (
          <div className="edit-row" key={i}>
            <input aria-label="Pergunta" value={t} onChange={(e) => set(i, 0, e.target.value)} />
            <textarea aria-label="Resposta" value={v} onChange={(e) => set(i, 1, e.target.value)} rows={2} />
            <button type="button" className="icon-only" aria-label="Remover" onClick={() => setRows(rows.filter((_, x) => x !== i))}><Icon name="x" /></button>
          </div>
        ))}
        <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setRows([...rows, ['', '']])}><Icon name="plus" />Adicionar campo</button>
        <div className="actions"><button className="btn pri"><Icon name="check" />Salvar bloco</button></div>
      </form>
    </Modal>
  )
}
