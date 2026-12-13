import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, FaltaBanco, useToast, Modal, BotaoFechar } from '../lib/ui.jsx'
import { trimestreDe, trimestreInfo, somarTrimestre, pctMeta } from '../lib/crescimento.js'

const n = (v) => (Number(v) || 0).toLocaleString('pt-BR')

// metas do trimestre com placar
export default function Trimestre({ c, souCliente }) {
  const [tri, setTri] = useState(trimestreDe())
  const { data, erro, carregando, recarregar } = useCarregar(() => api.metas(c.id), [c.id], 'metas')
  const [edit, setEdit] = useState(null)
  const toast = useToast()
  if (carregando && !data) return <Carregando />
  if (erro) return <FaltaBanco erro={erro} />
  const info = trimestreInfo(tri)
  const metas = data.filter((m) => m.trimestre === tri)
  const geral = metas.length ? Math.round(metas.reduce((t, m) => t + pctMeta(m), 0) / metas.length) : 0
  const batidas = metas.filter((m) => pctMeta(m) >= 100).length
  const passou = Math.max(0, Math.min(100, Math.round(((Date.now() - info.ini) / (info.fim - info.ini + 864e5)) * 100)))
  const anteriores = data.filter((m) => m.trimestre === somarTrimestre(tri, -1))
  const copiar = async () => {
    try { for (const [i, m] of anteriores.entries()) await api.salvarMeta(c.id, { trimestre: tri, titulo: m.titulo, alvo: m.alvo, atual: 0, unidade: m.unidade, ordem: i }); toast('Metas copiadas. Ajuste os números.'); recarregar() } catch (e) { toast(e.message) }
  }
  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Planejamento trimestral</span><h3 style={{ fontSize: 20 }}>{info.nome}</h3><p className="sub">{info.meses}</p></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn sm" onClick={() => setTri(somarTrimestre(tri, -1))} aria-label="Trimestre anterior"><Icon name="back" /></button>
          <button className="btn sm" onClick={() => setTri(trimestreDe())}>Atual</button>
          <button className="btn sm" onClick={() => setTri(somarTrimestre(tri, 1))} aria-label="Próximo trimestre" style={{ transform: 'scaleX(-1)' }}><Icon name="back" /></button>
          {!souCliente && <button className="btn sm pri" onClick={() => setEdit({ trimestre: tri, titulo: '', alvo: '', atual: '', unidade: '', ordem: metas.length })}><Icon name="plus" />Nova meta</button>}
        </div>
      </div>

      <div className="kpis">
        <div className="kpi"><span>Placar geral</span><b style={{ color: geral >= passou ? 'var(--good)' : 'var(--warn)' }}>{geral}%</b><div className="prog"><i style={{ width: geral + '%' }} /></div><span>média das metas</span></div>
        <div className="kpi"><span>Metas batidas</span><b>{batidas}/{metas.length}</b><span>neste trimestre</span></div>
        <div className="kpi"><span>Tempo do trimestre</span><b>{passou}%</b><div className="prog"><i style={{ width: passou + '%' }} /></div><span>{geral >= passou ? 'no ritmo certo' : 'abaixo do ritmo'}</span></div>
      </div>

      {metas.length ? <div className="cols">{metas.map((m) => {
        const p = pctMeta(m)
        return (
          <section key={m.id} className="card pad box">
            <div className="sec-head"><span className="lbl">{p >= 100 ? '✓ Meta batida' : p >= passou ? 'No ritmo' : 'Precisa de atenção'}</span>
              {!souCliente && <button className="btn sm ghost" onClick={() => setEdit(m)}>Editar</button>}</div>
            <h3>{m.titulo}</h3>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}><b style={{ fontSize: 28 }}>{n(m.atual)}</b><span className="sub">de {n(m.alvo)} {m.unidade}</span>
              <b style={{ marginLeft: 'auto', color: p >= 100 ? 'var(--good)' : p >= passou ? 'var(--primary)' : 'var(--warn)' }}>{p}%</b></div>
            <div className="prog" style={{ height: 10 }}><i style={{ width: p + '%' }} /></div>
          </section>
        )
      })}</div> : <section className="card pad"><div className="empty"><div className="ic"><Icon name="target" /></div><b>Nenhuma meta para este trimestre</b>
        <p className="sub">{souCliente ? 'A equipe CFLOW vai combinar as metas com você.' : 'Combine 3 a 5 metas com o cliente e acompanhe o placar aqui.'}</p>
        {!souCliente && anteriores.length > 0 && <button className="btn sm" onClick={copiar}>Copiar as metas do trimestre anterior</button>}</div></section>}

      {edit && <EditarMeta c={c} meta={edit} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
    </>
  )
}

function EditarMeta({ c, meta, onClose, onSalvo }) {
  const [d, setD] = useState({ ...meta, alvo: meta.alvo ?? '', atual: meta.atual ?? '' })
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const num = (v) => Number(String(v).replace(/\./g, '').replace(',', '.')) || 0
  const salvar = async (e) => {
    e.preventDefault()
    try { await api.salvarMeta(c.id, { ...d, alvo: num(d.alvo), atual: num(d.atual) }); toast('Meta salva'); onSalvo() } catch (er) { toast(er.message) }
  }
  const excluir = async () => { try { await api.excluirMeta(meta.id); onSalvo() } catch (er) { toast(er.message) } }
  return (
    <Modal titulo="Meta do trimestre" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome} · {trimestreInfo(meta.trimestre).nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{meta.id ? 'Editar meta' : 'Nova meta'}</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>Meta</span><input required value={d.titulo} onChange={set('titulo')} placeholder="Ex.: Avaliações agendadas pelo Instagram" /></label>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Alvo</span><input required inputMode="decimal" value={d.alvo} onChange={set('alvo')} /></label>
          <label className="fld"><span>Hoje está em</span><input inputMode="decimal" value={d.atual} onChange={set('atual')} /></label>
          <label className="fld"><span>Unidade</span><input value={d.unidade} onChange={set('unidade')} placeholder="seguidores, vendas…" /></label>
        </div>
        <div className="actions">
          {meta.id && <button type="button" className="btn sm ghost" onClick={excluir} style={{ marginRight: 'auto' }}>Excluir</button>}
          <button className="btn pri"><Icon name="check" />Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
