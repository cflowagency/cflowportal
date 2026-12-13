import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { fmtData } from '../lib/constants.js'

// biblioteca de anúncios da Meta, já filtrada no Brasil
const bibliotecaMeta = (q) => `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=BR&search_type=keyword_unordered&q=${encodeURIComponent(q)}`
const insta = (a) => `https://instagram.com/${a.replace(/^@/, '').trim()}`

export default function Referencias({ c, souCliente }) {
  const { data, erro, carregando, recarregar } = useCarregar(() => api.referencias(c.id), [c.id], 'referencias')
  const [aberta, setAberta] = useState(null)
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={/referencias/.test(erro) ? 'falta rodar a atualização do banco (004_criativos.sql) no Supabase' : erro} />
  const conc = data.filter((r) => r.tipo === 'concorrente'), refs = data.filter((r) => r.tipo !== 'concorrente')
  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Referências</span><h3 style={{ fontSize: 20 }}>Concorrentes e inspirações de {c.nome}</h3>
          <p className="sub">Guarde aqui anúncios e posts que servem de base para os próximos criativos.</p></div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn sm" onClick={() => setAberta({ tipo: 'concorrente' })}><Icon name="plus" />Concorrente</button>
          <button className="btn sm pri" onClick={() => setAberta({ tipo: 'referencia' })}><Icon name="plus" />Referência</button>
        </div>
      </div>
      {!souCliente && <section className="card pad box">
        <span className="lbl">Como fazer o benchmarking</span>
        <ol className="prose" style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <li>Cadastre os concorrentes com nome e Instagram. O botão "Ver anúncios ativos" abre a Biblioteca de Anúncios da Meta já filtrada no Brasil.</li>
          <li>Priorize os anúncios no ar há mais tempo e os que têm várias versões: são os que estão dando resultado (a Meta não mostra quanto gastam).</li>
          <li>Para cada anúncio interessante, crie uma referência com o link, a data em que entrou no ar, um print e o que chamou atenção (gancho, ângulo, formato).</li>
          <li>Use a estrutura e o ângulo como base nos criativos do cliente, nunca as frases.</li>
        </ol>
      </section>}
      <section className="card pad box">
        <h3>Concorrentes ({conc.length})</h3>
        {conc.length ? <div className="cols">{conc.map((r) => (
          <div key={r.id} className="kpi" style={{ gap: 8 }}>
            <b style={{ fontSize: 17 }}>{r.nome}</b>
            {r.instagram && <span>{r.instagram}</span>}
            {r.observacoes && <p className="prose" style={{ fontSize: 14, whiteSpace: 'pre-line' }}>{r.observacoes}</p>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <a className="btn sm" style={{ textDecoration: 'none' }} href={bibliotecaMeta(r.nome)} target="_blank" rel="noreferrer">Ver anúncios ativos ↗</a>
              {r.instagram && <a className="btn sm ghost" style={{ textDecoration: 'none' }} href={insta(r.instagram)} target="_blank" rel="noreferrer">Instagram ↗</a>}
              <button className="btn sm ghost" onClick={() => setAberta(r)}>Editar</button>
            </div>
          </div>
        ))}</div> : <p className="sub">Nenhum concorrente cadastrado.</p>}
      </section>
      <section className="card pad box">
        <h3>Referências ({refs.length})</h3>
        {refs.length ? <div className="need">{refs.map((r) => (
          <button key={r.id} className="card post-card" onClick={() => setAberta(r)}>
            {r.imagem_url ? <img src={r.imagem_url} alt="" style={{ aspectRatio: '4/5', objectFit: 'cover', width: '100%' }} />
              : <div className="art textonly"><strong>{r.nome}</strong></div>}
            <div className="body"><b>{r.nome}</b>
              {r.observacoes && <span className="sub" style={{ fontSize: 13 }}>{r.observacoes.slice(0, 120)}{r.observacoes.length > 120 ? '…' : ''}</span>}
              <div className="row">{r.no_ar_desde ? <span>No ar desde {fmtData(r.no_ar_desde)}</span> : <span />}{r.link && <span style={{ color: 'var(--primary)' }}>link ↗</span>}</div>
            </div>
          </button>
        ))}</div> : <p className="sub">Nenhuma referência ainda. Guarde aqui prints e links de anúncios e posts que inspiram.</p>}
      </section>
      {aberta && <EditarRef c={c} r={aberta} onClose={() => setAberta(null)} onSalvo={() => { setAberta(null); recarregar() }} />}
    </>
  )
}

function EditarRef({ c, r, onClose, onSalvo }) {
  const [d, setD] = useState({ nome: '', instagram: '', link: '', no_ar_desde: '', observacoes: '', imagem: null, ...r })
  const [ocupado, setOcupado] = useState(false)
  const [previa, setPrevia] = useState(r.imagem_url || null)
  const toast = useToast()
  const conc = d.tipo === 'concorrente'
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const print = async (f) => {
    setOcupado(true)
    try { const caminho = await api.enviarPrint(c.id, f); setD((x) => ({ ...x, imagem: caminho })); setPrevia(URL.createObjectURL(f)) } catch (e) { toast(e.message) }
    setOcupado(false)
  }
  const salvar = async (e) => {
    e.preventDefault(); setOcupado(true)
    try { await api.salvarReferencia(c.id, { ...d, no_ar_desde: d.no_ar_desde || null }); toast('Salvo'); onSalvo() } catch (er) { toast(er.message) }
    setOcupado(false)
  }
  const excluir = async () => {
    if (!window.confirm('Excluir?')) return
    try { await api.excluirReferencia(d.id); toast('Excluído'); onSalvo() } catch (er) { toast(er.message) }
  }
  return (
    <Modal titulo={conc ? 'Concorrente' : 'Referência'} onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{d.id ? 'Editar' : 'Novo'} {conc ? 'concorrente' : 'referência'}</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>{conc ? 'Nome do concorrente' : 'Nome da referência'}</span><input required value={d.nome} onChange={set('nome')} /></label>
        {conc ? <label className="fld"><span>Instagram</span><input value={d.instagram} onChange={set('instagram')} placeholder="@perfil" /></label> : <>
          <label className="fld"><span>Link do anúncio ou post</span><input type="url" value={d.link} onChange={set('link')} placeholder="https://" /></label>
          <label className="fld"><span>No ar desde (veiculação iniciada em)</span><input type="date" value={d.no_ar_desde || ''} onChange={set('no_ar_desde')} /></label>
          <fieldset className="fld"><legend>Print</legend>
            {previa && <img src={previa} alt="" style={{ maxWidth: 180, borderRadius: 10, marginBottom: 8 }} />}
            <label className="btn sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}><Icon name="upload" />{previa ? 'Trocar print' : 'Enviar print'}
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files[0] && print(e.target.files[0])} /></label>
          </fieldset>
        </>}
        <label className="fld"><span>{conc ? 'Observações' : 'O que chamou atenção (gancho, ângulo, fala do vídeo)'}</span><textarea value={d.observacoes} onChange={set('observacoes')} /></label>
        <div className="actions"><button className="btn pri" disabled={ocupado}><Icon name="check" />Salvar</button></div>
        {d.id && <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start', color: 'var(--bad)' }} onClick={excluir}>Excluir</button>}
      </form>
    </Modal>
  )
}
