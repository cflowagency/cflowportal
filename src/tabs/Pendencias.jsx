import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'
import { fmtData } from '../lib/constants.js'

const EVENTO = { aprovou_texto: 'Aprovou o texto', aprovou_arte: 'Aprovou a arte', pediu_ajuste: 'Pediu ajuste', reenviou: 'Equipe reenviou', arte_enviada: 'Arte enviada', arte_antecipada: 'Arte subida antes do texto', agendou: 'Agendado', publicou: 'Publicado' }

export default function Pendencias({ c, souCliente }) {
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [pend, ev] = await Promise.all([api.pendencias(c.id), api.eventos(c.id)])
    return { pend, ev }
  }, [c.id], 'pend')
  const [d, setD] = useState({ texto: '', com_quem: souCliente ? 'CFLOW' : 'Cliente', prazo: '' })
  const toast = useToast()
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const { pend, ev } = data
  const abertas = pend.filter((p) => !p.feito).length
  const add = async (e) => {
    e.preventDefault(); if (!d.texto.trim()) return
    try { await api.criarPendencia(c.id, { ...d, prazo: d.prazo || null }); setD({ ...d, texto: '', prazo: '' }); recarregar() } catch (er) { toast(er.message) }
  }
  const alternar = async (p) => { await api.editarPendencia(p.id, { feito: !p.feito }); recarregar() }
  return (
    <>
      <section className="card pad box">
        <div className="sec-head"><div><span className="lbl">Pendências</span><h3>O que ficou em aberto</h3></div><span className="pill">{abertas} abertas</span></div>
        <form className="edit-row" onSubmit={add} style={{ gridTemplateColumns: 'minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) auto' }}>
          <input aria-label="Nova pendência" placeholder="Nova pendência" value={d.texto} onChange={(e) => setD({ ...d, texto: e.target.value })} />
          <select aria-label="Com quem" value={d.com_quem} onChange={(e) => setD({ ...d, com_quem: e.target.value })} style={{ background: 'hsl(217 33% 8%)', border: '1px solid var(--border)', borderRadius: 10, padding: '10px 12px' }}><option>Cliente</option><option>CFLOW</option></select>
          <input aria-label="Prazo" type="date" value={d.prazo} onChange={(e) => setD({ ...d, prazo: e.target.value })} />
          <button className="btn pri sm"><Icon name="plus" />Adicionar</button>
        </form>
        <div className="tbl-wrap"><table><thead><tr><th>Pendência</th><th>Com quem</th><th>Prazo</th><th style={{ width: 60 }}>Feito</th></tr></thead><tbody>
          {pend.map((p) => (
            <tr key={p.id} className={p.feito ? 'done' : ''}>
              <td>{p.texto}</td>
              <td><span className={`chip ${p.com_quem === 'Cliente' ? 'st-texto' : 'st-agendado'}`}>{p.com_quem}</span></td>
              <td style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtData(p.prazo)}</td>
              <td><button className={`chk ${p.feito ? 'on' : ''}`} onClick={() => alternar(p)} aria-label="Marcar como feito">{p.feito && <Icon name="check" />}</button></td>
            </tr>
          ))}
        </tbody></table></div>
      </section>
      <section className="card pad box"><span className="lbl">Histórico de aprovações e ajustes</span>
        {ev.length ? <div className="tbl-wrap"><table><tbody>{ev.slice(0, 40).map((e) => (
          <tr key={e.id}><td style={{ whiteSpace: 'nowrap', color: 'var(--muted)' }}>{new Date(e.criado_em).toLocaleDateString('pt-BR')}</td><td><b>{e.posts?.titulo}</b> · {EVENTO[e.tipo] || e.tipo}{e.texto ? <><br /><span className="sub">{e.texto}</span></> : null}</td></tr>
        ))}</tbody></table></div> : <p className="sub">As aprovações e os pedidos de ajuste aparecem aqui.</p>}
      </section>
    </>
  )
}
