import { useState } from 'react'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useToast } from '../lib/ui.jsx'
import { useSocial, nomeConta } from '../components/Post.jsx'
import { Medidor } from '../components/Social.jsx'
import { MESES, engajamento, naGrade } from '../lib/constants.js'
import Pagina from './Pagina.jsx'

const n = (v) => (v == null || v === '' ? '—' : Number(v).toLocaleString('pt-BR'))

// indicadores do orgânico por perfil (lançados à mão) + página de análise da equipe
export default function Indicadores(props) {
  const { c, posts, souCliente, recarregar } = props
  const { contas } = useSocial()
  const hoje = new Date()
  const [mes, setMes] = useState({ y: hoje.getFullYear(), m: hoje.getMonth() })
  const chave = `${mes.y}-${String(mes.m + 1).padStart(2, '0')}`
  const mover = (k) => setMes(({ y, m }) => { const t = new Date(y, m + k, 1); return { y: t.getFullYear(), m: t.getMonth() } })
  const doMes = posts.filter((p) => p.data?.startsWith(chave))
  const lista = contas.length ? contas : [{ id: null, nome: c.nome, meta_posts_semana: 0 }]
  const top = doMes.filter((p) => p.etapa === 'publicado').map((p) => ({ ...p, eng: engajamento(p.metricas) }))
    .sort((a, b) => b.eng - a.eng || (b.metricas?.alcance || 0) - (a.metricas?.alcance || 0)).slice(0, 10)
  return (
    <>
      <div className="sec-head">
        <div><span className="lbl">Indicadores</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-only" onClick={() => mover(-1)} aria-label="Mês anterior"><Icon name="back" /></button>
            <h3 style={{ fontSize: 20, minWidth: 170, textAlign: 'center' }}>{MESES[mes.m]} {mes.y}</h3>
            <button className="icon-only" onClick={() => mover(1)} aria-label="Próximo mês" style={{ transform: 'scaleX(-1)' }}><Icon name="back" /></button>
          </div>
          <p className="sub">Os números do Instagram são lançados à mão em cada post publicado (alcance, curtidas, salvos…).</p></div>
      </div>
      <div className="cols">{lista.map((ct) => {
        const meus = doMes.filter((p) => !ct.id || p.conta_id === ct.id)
        return (
          <section key={ct.id || 'todos'} className="card pad box">
            <h3>{ct.nome} <span className="sub" style={{ fontWeight: 400 }}>{ct.arroba}</span></h3>
            <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))' }}>
              <div className="kpi"><span>Planejados</span><b>{meus.length}</b></div>
              <Medidor rotulo="Publicados / meta" feito={meus.filter((p) => p.etapa === 'publicado' && naGrade(p)).length} meta={(ct.meta_posts_semana || 0) * 4} />
              {ct.id && <Seguidores key={chave} ct={ct} chave={chave} souCliente={souCliente} onSalvo={recarregar} />}
            </div>
          </section>
        )
      })}</div>
      <section className="card pad box">
        <h3>Top conteúdos do mês (por engajamento)</h3>
        {top.length ? <div className="tbl-wrap"><table>
          <thead><tr><th>Conteúdo</th>{contas.length > 1 && <th>Perfil</th>}<th>Formato</th><th>Alcance</th><th>Engajamento</th><th>Salvos</th></tr></thead>
          <tbody>{top.map((p) => <tr key={p.id}>
            <td><b>{p.titulo}</b>{p.link_publicado && <> · <a href={p.link_publicado} target="_blank" rel="noreferrer" style={{ color: 'var(--primary)' }}>ver</a></>}</td>
            {contas.length > 1 && <td>{nomeConta(contas, p.conta_id)}</td>}<td>{p.tipo}</td><td>{n(p.metricas?.alcance)}</td><td>{p.eng ? n(p.eng) : '—'}</td><td>{n(p.metricas?.salvos)}</td>
          </tr>)}</tbody>
        </table></div> : <p className="sub">Nenhum post publicado neste mês ainda. Lance os resultados abrindo o post publicado no calendário.</p>}
      </section>
      <Pagina aba="analises" {...props} />
    </>
  )
}

function Seguidores({ ct, chave, souCliente, onSalvo }) {
  const atual = ct.seguidores?.[chave]
  const [v, setV] = useState(atual ?? '')
  const toast = useToast()
  const salvar = async () => {
    const num = v === '' ? null : Number(String(v).replace(/[^\d-]/g, ''))
    if (num === (atual ?? null)) return
    try { await api.salvarConta(null, { id: ct.id, seguidores: { ...(ct.seguidores || {}), [chave]: num } }); toast('Seguidores salvos'); onSalvo() } catch (e) { toast(e.message) }
  }
  return (
    <div className="kpi"><span>Seguidores ganhos</span>
      {souCliente ? <b>{n(atual)}</b>
        : <input key={chave} aria-label="Seguidores ganhos no mês" inputMode="numeric" defaultValue={atual ?? ''} onChange={(e) => setV(e.target.value)} onBlur={salvar}
          style={{ fontSize: 22, fontWeight: 700, width: '100%', background: 'none', border: 0, borderBottom: '1px dashed var(--border)', padding: 0 }} placeholder="—" />}
    </div>
  )
}
