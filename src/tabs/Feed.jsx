import { useState } from 'react'
import { Icon } from '../components/Icon.jsx'
import { PostModal, useSocial, useArte } from '../components/Post.jsx'
import { FiltroConta } from '../components/Social.jsx'
import { grad, naGrade, etapaNome } from '../lib/constants.js'

// simulação da grade do Instagram: mais recentes primeiro, stories ficam fora
export default function Feed({ c, posts, souCliente, recarregar }) {
  const { contas } = useSocial()
  const [conta, setConta] = useState(contas[0]?.id || '')
  const [aberto, setAberto] = useState(null)
  const ct = contas.find((x) => x.id === conta)
  const grade = posts.filter((p) => naGrade(p) && (!ct || p.conta_id === ct.id))
    .sort((a, b) => (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || ''))).slice(0, 30)
  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><span className="lbl">Prévia do feed</span><h3 style={{ fontSize: 20 }}>{ct ? `${ct.nome} ${ct.arroba}` : c.nome}</h3>
          <p className="sub">Como a grade vai ficar com os posts planejados. Mais recentes primeiro, como no Instagram. Stories ficam fora.</p></div>
      </div>
      <FiltroConta contas={contas} valor={conta} onChange={setConta} todos={false} />
      {grade.length ? <div className="feed">{grade.map((p) => <Celula key={p.id} c={c} p={p} onOpen={setAberto} />)}</div>
        : <div className="empty"><div className="ic"><Icon name="image" /></div><b>Sem posts no período</b><p className="sub">Os posts aparecem aqui assim que entram no calendário.</p></div>}
      {aberto && <PostModal c={c} post={aberto} souCliente={souCliente} onClose={() => setAberto(null)} onMudou={recarregar} />}
    </section>
  )
}

function Celula({ c, p, onOpen }) {
  const semArte = p.etapa === 'texto' || p.etapa === 'design'
  const arte = useArte(semArte ? null : p.arte_url)
  return (
    <button className="cel" style={grad(c.cor)} onClick={() => onOpen(p)} title={p.titulo}>
      {arte && !/\.(mp4|mov|webm)$/i.test(p.arte_url || '') && <img src={arte} alt="" />}
      {p.etapa !== 'publicado' && <em>{etapaNome(p)}</em>}
      {!arte && <span>{p.titulo}</span>}
    </button>
  )
}
