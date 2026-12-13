import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, useToast } from '../lib/ui.jsx'
import { useSocial } from '../components/Post.jsx'
import { Medidor } from '../components/Social.jsx'
import { iso, segundaDe, somarDias, naGrade, fmtData } from '../lib/constants.js'

const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

// checklist da semana: posts × meta e stories lançados por dia
export default function Frequencia({ c, posts }) {
  const { contas } = useSocial()
  const [seg, setSeg] = useState(() => segundaDe(new Date()))
  const dom = somarDias(seg, 6)
  const ini = new Date(seg.getFullYear(), seg.getMonth(), 1)
  const fim = new Date(seg.getFullYear(), seg.getMonth() + 1, 0)
  const de = iso(ini < seg ? ini : seg), ate = iso(fim > dom ? fim : dom)
  const st = useCarregar(() => api.stories(c.id, de, ate), [c.id, de, ate])
  const [local, setLocal] = useState({}) // lançamentos feitos agora, antes de recarregar
  const toast = useToast()
  const qtd = (conta, dia) => local[conta + dia] ?? st.data?.find((s) => s.conta_id === conta && s.dia === dia)?.qtd ?? ''
  const lancar = async (conta, dia, v) => {
    const antes = st.data?.find((s) => s.conta_id === conta && s.dia === dia)?.qtd
    if (String(antes ?? '') === v || (antes == null && v === '')) return
    const n = v === '' ? 0 : Number(v)
    setLocal((x) => ({ ...x, [conta + dia]: v }))
    try { await api.salvarStories(c.id, conta, dia, n) } catch (e) { toast(e.message) }
  }
  const dias = DIAS.map((_, i) => iso(somarDias(seg, i)))
  const hoje = iso(new Date())

  if (!contas.length) return <section className="card pad"><div className="empty"><div className="ic"><Icon name="clock" /></div><b>Cadastre os perfis primeiro</b>
    <p className="sub">A frequência usa as metas de cada perfil (posts por semana e stories por dia).</p><Link className="btn sm" to={`/c/${c.id}/linha`}>Ir para a linha editorial</Link></div></section>
  if (st.carregando && !st.data) return <Carregando />

  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Frequência</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-only" onClick={() => setSeg(somarDias(seg, -7))} aria-label="Semana anterior"><Icon name="back" /></button>
            <h3 style={{ fontSize: 20, minWidth: 210, textAlign: 'center' }}>Semana de {fmtData(iso(seg))} a {fmtData(iso(dom))}</h3>
            <button className="icon-only" onClick={() => setSeg(somarDias(seg, 7))} aria-label="Próxima semana" style={{ transform: 'scaleX(-1)' }}><Icon name="back" /></button>
          </div>
          <p className="sub">Posts contam pela data no calendário. Os stories são lançados à mão, por dia.</p></div>
      </div>
      {contas.map((ct) => {
        const meus = posts.filter((p) => p.conta_id === ct.id && naGrade(p))
        const naSemana = meus.filter((p) => p.data >= dias[0] && p.data <= dias[6]).length
        const mes = iso(seg).slice(0, 7)
        const noMes = meus.filter((p) => p.data.startsWith(mes)).length
        const metaDia = ct.meta_stories_dia || 0
        const bateu = (d) => metaDia > 0 && Number(qtd(ct.id, d) || 0) >= metaDia
        const diasMes = Array.from({ length: fim.getDate() }, (_, i) => iso(new Date(fim.getFullYear(), fim.getMonth(), i + 1))).filter((d) => d <= hoje)
        const okMes = diasMes.filter(bateu).length
        return (
          <section key={ct.id} className="card pad box">
            <h3 style={{ fontSize: 18 }}>{ct.nome} <span className="sub" style={{ fontWeight: 400 }}>{ct.arroba}</span></h3>
            <div className="kpis">
              <Medidor rotulo="Posts na semana" feito={naSemana} meta={ct.meta_posts_semana} />
              <Medidor rotulo="Dias com stories na meta" feito={dias.filter(bateu).length} meta={7} />
              <Medidor rotulo="Posts no mês" feito={noMes} meta={(ct.meta_posts_semana || 0) * 4} />
              <div className="kpi"><span>Stories na meta no mês</span><b>{diasMes.length ? Math.round((okMes / diasMes.length) * 100) : 0}%</b><span>{okMes} de {diasMes.length} dias</span></div>
            </div>
            <div className="tbl-wrap"><table className="semana">
              <thead><tr><th></th>{DIAS.map((d, i) => <th key={d}>{d} {fmtData(dias[i]).slice(0, 2)}</th>)}</tr></thead>
              <tbody>
                <tr><td>Posts</td>{dias.map((d) => <td key={d}>{meus.filter((p) => p.data === d).length || '·'}</td>)}</tr>
                <tr><td>Stories <span className="sub">/{metaDia}</span></td>{dias.map((d) => (
                  <td key={d}><input aria-label={`Stories em ${fmtData(d)}`} inputMode="numeric" value={qtd(ct.id, d)} placeholder="0"
                    onChange={(e) => setLocal((x) => ({ ...x, [ct.id + d]: e.target.value.replace(/\D/g, '') }))}
                    onBlur={(e) => lancar(ct.id, d, e.target.value.replace(/\D/g, ''))} /></td>
                ))}</tr>
                <tr><td>Meta do dia</td>{dias.map((d) => <td key={d}>{d > hoje ? '' : bateu(d) ? <span className="ok-dia">✓</span> : <span className="nao-dia">✗</span>}</td>)}</tr>
              </tbody>
            </table></div>
          </section>
        )
      })}
    </>
  )
}
