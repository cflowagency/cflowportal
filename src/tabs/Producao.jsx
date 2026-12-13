import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon.jsx'
import { PostModal, NovoPost, useSocial, nomeConta } from '../components/Post.jsx'
import { FiltroConta } from '../components/Social.jsx'
import { baseInfo, fmtData, iso, somarDias } from '../lib/constants.js'

// quadro de produção: cada conteúdo anda da ideia até publicado (só a equipe vê)
const COLUNAS = [
  ['ideia', 'Ideias', (p) => p.etapa === 'ideia'],
  ['texto', 'Texto / roteiro com o cliente', (p) => p.etapa === 'texto' && !p.ajuste],
  ['ajuste', 'Ajuste pedido', (p) => !!p.ajuste && p.etapa !== 'ideia'],
  ['design', 'Design / edição', (p) => p.etapa === 'design' && !p.ajuste],
  ['arte', 'Arte / vídeo com o cliente', (p) => p.etapa === 'arte' && !p.ajuste],
  ['aprovado', 'Pronto p/ agendar', (p) => p.etapa === 'aprovado'],
  ['agendado', 'Agendado', (p) => p.etapa === 'agendado'],
  ['publicado', 'Publicado (30 dias)', (p) => p.etapa === 'publicado'],
]

export default function Producao({ c, posts, ideias, base, souCliente, recarregar }) {
  const { contas, pessoas } = useSocial()
  const [conta, setConta] = useState('')
  const [resp, setResp] = useState('')
  const [aberto, setAberto] = useState(null)
  const [novo, setNovo] = useState(false)
  const bi = baseInfo(base)
  const corte = iso(somarDias(new Date(), -30))
  const todos = [...ideias, ...posts].filter((p) => (!conta || p.conta_id === conta) && (!resp || p.responsavel_id === resp))
    .filter((p) => p.etapa !== 'publicado' || (p.data || '') >= corte)
  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><span className="lbl">Produção</span><h3 style={{ fontSize: 20 }}>Do banco de ideias ao post publicado</h3>
          <p className="sub">Só a equipe CFLOW vê esta aba. Ideias podem ficar sem data até irem para o cliente.</p></div>
        <button className="btn pri sm" disabled={!bi.pronta} title={bi.pronta ? '' : 'Complete a base da marca primeiro'} onClick={() => setNovo(true)}><Icon name="plus" />Novo conteúdo</button>
      </div>
      {!bi.pronta && <div className="thread"><div><b>Base da marca incompleta.</b> Novos conteúdos só entram depois que a base estiver completa. <Link className="btn sm" to={`/c/${c.id}/base`} style={{ marginLeft: 6 }}>Ver base</Link></div></div>}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <FiltroConta contas={contas} valor={conta} onChange={setConta} />
        {pessoas.length > 1 && <label className="fld" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><span style={{ margin: 0 }}>Responsável</span>
          <select value={resp} onChange={(e) => setResp(e.target.value)} style={{ width: 'auto', padding: '6px 10px' }}><option value="">Todos</option>{pessoas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
      </div>
      <div className="kanban">
        {COLUNAS.map(([k, titulo, regra]) => {
          const itens = todos.filter(regra)
          return (
            <div key={k} className="kan-col">
              <h4><span className={`chip st-${k}`}>{titulo}</span><span className="sub">{itens.length}</span></h4>
              {itens.map((p) => (
                <button key={p.id} className="kan-card" onClick={() => setAberto(p)}>
                  <small>{[contas.length > 1 && nomeConta(contas, p.conta_id), p.tipo, p.data ? fmtData(p.data) : 'sem data'].filter(Boolean).join(' · ')}</small>
                  <b style={{ fontWeight: 600 }}>{p.titulo}</b>
                  {(p.pilar || p.responsavel_id) && <small>{[p.pilar, pessoas.find((x) => x.id === p.responsavel_id)?.nome].filter(Boolean).join(' · ')}</small>}
                  {p.ajuste && <small style={{ color: 'var(--bad)' }}>“{p.ajuste.slice(0, 80)}{p.ajuste.length > 80 ? '…' : ''}”</small>}
                </button>
              ))}
            </div>
          )
        })}
      </div>
      {aberto && <PostModal c={c} post={aberto} souCliente={souCliente} onClose={() => setAberto(null)} onMudou={recarregar} />}
      {novo && <NovoPost c={c} inicial={{ conta_id: conta, data: '' }} onClose={() => setNovo(false)} onSalvo={() => { setNovo(false); recarregar() }} />}
    </section>
  )
}
