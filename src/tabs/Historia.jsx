import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, FaltaBanco, useToast, Modal, BotaoFechar } from '../lib/ui.jsx'
import { naGrade, iso, MESES } from '../lib/constants.js'
import { nomeMes, trimestreInfo, pctMeta } from '../lib/crescimento.js'

const TIPOS = { marco: ['Marco', 'flag', 'st-agendado'], conquista: ['Conquista', 'spark', 'st-aprovado'], entrega: ['Entrega', 'check', 'st-design'] }
const dataLonga = (d) => { const [a, m, dd] = d.split('-').map(Number); return `${dd} de ${MESES[m - 1].toLowerCase()} de ${a}` }

// linha do tempo da parceria: marcos lançados pela equipe + o que o portal já sabe
export default function Historia({ c, posts, souCliente }) {
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [marcos, nps, metas] = await Promise.all([api.marcos(c.id), api.nps(c.id).catch(() => []), api.metas(c.id).catch(() => [])])
    return { marcos, nps, metas }
  }, [c.id], 'historia')
  const [edit, setEdit] = useState(null)
  if (carregando && !data) return <Carregando />
  if (erro) return <FaltaBanco erro={erro} />
  const { marcos, nps, metas } = data
  const hoje = iso(new Date())

  const inicio = c.inicio_parceria || (c.criado_em || '').slice(0, 10) || hoje
  const pub = posts.filter((p) => p.etapa === 'publicado' && p.data && naGrade(p)).sort((a, b) => a.data.localeCompare(b.data))
  const itens = [{ data: inicio, titulo: c.interno ? 'Começo do espaço da CFLOW no portal' : `Começo da parceria com a CFLOW`, tipo: 'marco', auto: true }]
  if (pub[0]) itens.push({ data: pub[0].data, titulo: 'Primeiro post publicado', descricao: pub[0].titulo, tipo: 'entrega', auto: true })
  // resumo de cada mês que já terminou
  const porMes = {}
  pub.forEach((p) => { const m = p.data.slice(0, 7); porMes[m] = (porMes[m] || 0) + 1 })
  Object.entries(porMes).filter(([m]) => m < hoje.slice(0, 7)).forEach(([m, q]) => {
    const [a, mm] = m.split('-').map(Number)
    itens.push({ data: iso(new Date(a, mm, 0)), titulo: `${q} posts publicados em ${nomeMes(m).toLowerCase()}`, tipo: 'entrega', auto: true })
  })
  nps.filter((x) => x.nota >= 9).forEach((x) => {
    const [a, mm] = x.mes.split('-').map(Number)
    itens.push({ data: iso(new Date(a, mm, 0)), titulo: `Nota ${x.nota} na satisfação`, descricao: x.comentario, tipo: 'conquista', auto: true })
  })
  metas.filter((m) => pctMeta(m) >= 100).forEach((m) => {
    const fim = iso(trimestreInfo(m.trimestre).fim)
    itens.push({ data: fim < hoje ? fim : hoje, titulo: `Meta batida: ${m.titulo}`, descricao: `${Number(m.atual).toLocaleString('pt-BR')} ${m.unidade}`, tipo: 'conquista', auto: true })
  })
  marcos.forEach((m) => itens.push(m))
  itens.sort((a, b) => b.data.localeCompare(a.data))

  const meses = Math.max(0, Math.floor((Date.now() - new Date(inicio + 'T12:00')) / (864e5 * 30.44)))
  const conquistas = itens.filter((i) => i.tipo === 'conquista').length

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Linha do tempo</span><h3 style={{ fontSize: 20 }}>{souCliente ? 'Nossa história juntos' : `História de ${c.nome} com a CFLOW`}</h3></div>
        {!souCliente && <button className="btn sm pri" onClick={() => setEdit({ data: hoje, titulo: '', descricao: '', tipo: 'conquista' })}><Icon name="plus" />Novo marco</button>}
      </div>
      <div className="kpis">
        <div className="kpi"><span>Tempo de parceria</span><b>{meses < 1 ? 'Começando' : `${meses} ${meses === 1 ? 'mês' : 'meses'}`}</b><span>desde {dataLonga(inicio)}</span></div>
        <div className="kpi"><span>Posts publicados</span><b>{pub.length}</b><span>no total</span></div>
        <div className="kpi"><span>Conquistas</span><b>{conquistas}</b><span>registradas</span></div>
      </div>
      <section className="card pad">
        <ol className="timeline">
          {itens.map((i, k) => {
            const [nome, icone, cls] = TIPOS[i.tipo] || TIPOS.marco
            return (
              <li key={i.id || k}>
                <span className={`tl-dot ${cls}`}><Icon name={icone} /></span>
                <div className="tl-txt">
                  <span className="sub" style={{ fontSize: 12 }}>{dataLonga(i.data)} · {nome}</span>
                  <b>{i.titulo}</b>
                  {i.descricao ? <p className="sub" style={{ whiteSpace: 'pre-line' }}>{i.descricao}</p> : null}
                </div>
                {!souCliente && !i.auto && <button className="btn sm ghost" onClick={() => setEdit(i)}>Editar</button>}
              </li>
            )
          })}
        </ol>
      </section>
      {edit && <EditarMarco c={c} marco={edit} onClose={() => setEdit(null)} onSalvo={() => { setEdit(null); recarregar() }} />}
    </>
  )
}

function EditarMarco({ c, marco, onClose, onSalvo }) {
  const [d, setD] = useState(marco)
  const toast = useToast()
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const salvar = async (e) => { e.preventDefault(); try { await api.salvarMarco(c.id, d); toast('Salvo na linha do tempo'); onSalvo() } catch (er) { toast(er.message) } }
  const excluir = async () => { try { await api.excluirMarco(marco.id); onSalvo() } catch (er) { toast(er.message) } }
  return (
    <Modal titulo="Marco da parceria" onClose={onClose}>
      <form className="side-r" onSubmit={salvar}>
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">{c.nome}</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>{marco.id ? 'Editar marco' : 'Novo marco'}</h2></div><BotaoFechar onClick={onClose} /></div>
        <div className="cols" style={{ gap: 12 }}>
          <label className="fld"><span>Data</span><input type="date" required value={d.data} onChange={set('data')} /></label>
          <label className="fld"><span>Tipo</span><select value={d.tipo} onChange={set('tipo')}>{Object.entries(TIPOS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></label>
        </div>
        <label className="fld"><span>Título</span><input required value={d.titulo} onChange={set('titulo')} placeholder="Ex.: Bateu 5 mil seguidores" /></label>
        <label className="fld"><span>Detalhes (opcional)</span><textarea rows={3} value={d.descricao} onChange={set('descricao')} /></label>
        <div className="actions">
          {marco.id && <button type="button" className="btn sm ghost" onClick={excluir} style={{ marginRight: 'auto' }}>Excluir</button>}
          <button className="btn pri"><Icon name="check" />Salvar</button>
        </div>
      </form>
    </Modal>
  )
}
