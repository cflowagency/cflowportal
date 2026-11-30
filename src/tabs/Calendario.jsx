import { useEffect, useMemo, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { Icon } from '../components/Icon.jsx'
import { PostModal, NovoPost } from '../components/Post.jsx'
import { ETAPAS, etapaNome, etapaCls, precisaCliente, baseInfo, fmtData } from '../lib/constants.js'

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']
const DOWS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

export default function Calendario({ c, posts, base, souCliente, recarregar }) {
  const [qs, setQs] = useSearchParams()
  const hoje = new Date()
  const [mes, setMes] = useState({ y: hoje.getFullYear(), m: hoje.getMonth() })
  const [aberto, setAberto] = useState(null)
  const [novo, setNovo] = useState(false)
  const [filtro, setFiltro] = useState('todos')
  const bi = baseInfo(base)

  useEffect(() => { // abrir post vindo do painel
    const pid = qs.get('post'); if (!pid) return
    const p = posts.find((x) => x.id === pid)
    if (p) { setAberto(p); const [y, m] = p.data.split('-'); setMes({ y: +y, m: +m - 1 }) }
    setQs({}, { replace: true })
  }, [qs, posts, setQs])

  const prefixo = `${mes.y}-${String(mes.m + 1).padStart(2, '0')}`
  const doMes = useMemo(() => posts.filter((p) => p.data.startsWith(prefixo)), [posts, prefixo])
  const first = new Date(mes.y, mes.m, 1).getDay()
  const dias = new Date(mes.y, mes.m + 1, 0).getDate()
  const ehHoje = (d) => hoje.getFullYear() === mes.y && hoje.getMonth() === mes.m && hoje.getDate() === d
  const mover = (n) => setMes(({ y, m }) => { const t = new Date(y, m + n, 1); return { y: t.getFullYear(), m: t.getMonth() } })

  const lista = doMes.filter((p) => filtro === 'todos' || (filtro === 'cliente' && precisaCliente(p)) ||
    (filtro === 'equipe' && (p.ajuste || p.etapa === 'design' || p.etapa === 'aprovado')) || (filtro === 'pronto' && ['agendado', 'publicado'].includes(p.etapa)))

  const Ev = ({ p, grande }) => (
    <button className={`ev e-${etapaCls(p)}`} style={grande ? { padding: '12px 14px', fontSize: 14 } : undefined} onClick={() => setAberto(p)}>
      {grande && <small>{fmtData(p.data)} · {p.tipo}</small>}
      <span style={grande ? { fontWeight: 600 } : undefined}>{p.titulo}</span>
      <small>{grande ? '' : p.tipo + ' · '}{etapaNome(p)}</small>
    </button>
  )

  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><span className="lbl">Calendário de postagens</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-only" onClick={() => mover(-1)} aria-label="Mês anterior"><Icon name="back" /></button>
            <h3 style={{ fontSize: 20, minWidth: 170, textAlign: 'center' }}>{MESES[mes.m]} {mes.y}</h3>
            <button className="icon-only" onClick={() => mover(1)} aria-label="Próximo mês" style={{ transform: 'scaleX(-1)' }}><Icon name="back" /></button>
          </div>
        </div>
        {!souCliente && <button className="btn pri sm" disabled={!bi.pronta} title={bi.pronta ? '' : 'Complete a base da marca primeiro'} onClick={() => setNovo(true)}><Icon name="plus" />Novo post</button>}
      </div>
      {!bi.pronta && <div className="thread"><div><b>Base da marca incompleta.</b> Faltam {bi.total - bi.ok} blocos. Novos conteúdos só entram depois que a base estiver completa. <Link className="btn sm" to={`/c/${c.id}/base`} style={{ marginLeft: 6 }}>Ver base</Link></div></div>}
      <div className="legend">{Object.entries(ETAPAS).map(([k, v]) => <span key={k} className={`chip st-${k}`}>{v}</span>)}<span className="chip st-ajuste">Ajuste pedido</span></div>
      <p className="note">Estático e carrossel: o cliente aprova o texto, o design cria a arte e o cliente aprova a arte. Depois a equipe agenda.</p>
      <div className="cal-wrap"><div className="cal">
        {DOWS.map((d) => <div key={d} className="dow">{d}</div>)}
        {Array.from({ length: first }, (_, i) => <div key={'o' + i} className="day off" />)}
        {Array.from({ length: dias }, (_, i) => i + 1).map((d) => (
          <div key={d} className={`day ${ehHoje(d) ? 'today-d' : ''}`}>
            <div className="n"><b>{d}</b></div>
            {doMes.filter((p) => +p.data.slice(8) === d).map((p) => <Ev key={p.id} p={p} />)}
          </div>
        ))}
      </div></div>
      <div className="cal-list">
        <div className="tabs">{[['todos', 'Todos'], ['cliente', 'Precisa do cliente'], ['equipe', 'Com a equipe'], ['pronto', 'Agendados']].map(([k, l]) => <button key={k} className={filtro === k ? 'on' : ''} onClick={() => setFiltro(k)}>{l}</button>)}</div>
        {lista.length ? lista.map((p) => <Ev key={p.id} p={p} grande />) : <p className="sub">Nenhum post neste filtro.</p>}
      </div>
      {aberto && <PostModal c={c} post={aberto} souCliente={souCliente} onClose={() => setAberto(null)} onMudou={recarregar} />}
      {novo && <NovoPost c={c} onClose={() => setNovo(false)} onSalvo={() => { setNovo(false); recarregar() }} />}
    </section>
  )
}
