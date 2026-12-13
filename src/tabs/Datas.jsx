import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast, Modal, BotaoFechar } from '../lib/ui.jsx'
import { fmtData, iso, MESES } from '../lib/constants.js'
import { proximasDatas, temPostDaData, AVISO_DIAS } from '../lib/crescimento.js'
import Pagina from './Pagina.jsx'

const diaSemana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

// datas do nicho: comemorativas do segmento, gerais e as do próprio cliente, com aviso 3 semanas antes
export default function Datas({ c, posts, ideias, souCliente, recarregar: recarregarCliente, ...ctx }) {
  const { data, erro, carregando, recarregar } = useCarregar(() => api.datasCliente(c.id).catch(() => null), [c.id], 'datas')
  const [nova, setNova] = useState(null)
  const [criando, setCriando] = useState('')
  const toast = useToast()
  if (carregando && data === null && !erro) return <Carregando />
  const semBanco = data === null
  const datas = proximasDatas(c, data || [], 150)
  const todos = [...posts, ...ideias]
  const criarIdeia = async (d) => {
    setCriando(d.data + d.titulo)
    try {
      await api.criarPost(c.id, { etapa: 'ideia', data: null, tipo: 'Carrossel', titulo: `${d.titulo} (${fmtData(d.data)})`, legenda: d.ideia || '', referencia: `Data: ${d.titulo} ${d.data.slice(0, 4)}` })
      toast('Ideia criada. Ela aparece em Produção.'); recarregarCliente()
    } catch (e) { toast(e.message) }
    setCriando('')
  }
  const excluir = async (id) => { try { await api.excluirData(id); recarregar() } catch (e) { toast(e.message) } }
  const logo = datas.filter((d) => d.faltam <= AVISO_DIAS && !temPostDaData(todos, d))

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Datas do nicho</span><h3 style={{ fontSize: 20 }}>Próximas datas de {c.nome}</h3>
          <p className="sub">Datas do segmento ({c.nicho || 'sem nicho cadastrado'}), datas gerais e as do próprio cliente. O aviso aparece 3 semanas antes.</p></div>
        {!souCliente && !semBanco && <button className="btn sm pri" onClick={() => setNova({ data: iso(new Date()), titulo: '', ideia: '', anual: true })}><Icon name="plus" />Data do cliente</button>}
      </div>
      {semBanco && !souCliente && <div className="thread"><div><b>Falta atualizar o banco de dados</b> para cadastrar datas próprias do cliente. Rode supabase/migracoes/rodar_agora_tudo.sql no SQL Editor do Supabase.</div></div>}

      {!souCliente && logo.length > 0 && <section className="card pad box" style={{ borderColor: 'hsl(38 92% 60% / .45)' }}>
        <span className="lbl">Avisar agora · menos de 3 semanas</span>
        <h3>{logo.length === 1 ? '1 data chegando sem post planejado' : `${logo.length} datas chegando sem post planejado`}</h3>
        <ul className="list">{logo.map((d) => <li key={d.data + d.titulo}><span><b>{fmtData(d.data)}</b> · {d.titulo} · faltam {d.faltam} dias</span></li>)}</ul>
      </section>}

      <section className="card pad">
        {datas.length ? <div className="tbl-wrap"><table>
          <thead><tr><th>Data</th><th>O que é</th><th>Faltam</th><th>Origem</th>{!souCliente && <th />}</tr></thead>
          <tbody>{datas.map((d) => {
            const dt = new Date(d.data + 'T12:00'), tem = temPostDaData(todos, d)
            return (
              <tr key={d.data + d.titulo}>
                <td style={{ whiteSpace: 'nowrap' }}><b>{dt.getDate()} de {MESES[dt.getMonth()].toLowerCase()}</b><div className="sub" style={{ fontSize: 12 }}>{diaSemana[dt.getDay()]}</div></td>
                <td>{d.titulo}{d.ideia ? <div className="sub" style={{ fontSize: 12 }}>{d.ideia}</div> : null}</td>
                <td><span className={`chip ${d.faltam <= AVISO_DIAS && !tem ? 'st-texto' : 'st-publicado'}`}>{d.faltam === 0 ? 'hoje' : `${d.faltam} dias`}</span></td>
                <td className="sub">{d.origem}</td>
                {!souCliente && <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                  {tem ? <span className="sub" style={{ fontSize: 12 }}>✓ já tem post</span>
                    : <button className="btn sm" disabled={criando === d.data + d.titulo} onClick={() => criarIdeia(d)}><Icon name="plus" />Criar ideia</button>}
                  {d.id && <button className="btn sm ghost" onClick={() => excluir(d.id)} aria-label="Excluir data"><Icon name="x" /></button>}
                </td>}
              </tr>
            )
          })}</tbody>
        </table></div> : <p className="sub">Nenhuma data nos próximos meses.</p>}
      </section>

      <Pagina aba="datas" c={c} souCliente={souCliente} {...ctx} />
      {nova && <NovaData c={c} d0={nova} onClose={() => setNova(null)} onSalvo={() => { setNova(null); recarregar() }} />}
    </>
  )
}

function NovaData({ c, d0, onClose, onSalvo }) {
  const [d, setD] = useState(d0)
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const salvar = async (e) => { e.preventDefault(); try { await api.salvarData(c.id, d); toast('Data salva'); onSalvo() } catch (er) { toast(er.message) } }
  return (
    <Modal titulo="Data do cliente" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Nova data</h2></div><BotaoFechar onClick={onClose} /></div>
        <label className="fld"><span>Data</span><input type="date" required value={d.data} onChange={set('data')} /></label>
        <label className="fld"><span>O que é</span><input required value={d.titulo} onChange={set('titulo')} placeholder="Ex.: Aniversário da clínica" /></label>
        <label className="fld"><span>Ideia de conteúdo (opcional)</span><textarea rows={3} value={d.ideia} onChange={set('ideia')} /></label>
        <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={d.anual} onChange={(e) => setD({ ...d, anual: e.target.checked })} />Repete todo ano</label>
        <div className="actions"><button className="btn pri"><Icon name="check" />Salvar</button></div>
      </form>
    </Modal>
  )
}
