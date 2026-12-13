import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon.jsx'
import { PostCard, PostModal } from '../components/Post.jsx'
import { precisaCliente, baseInfo, etapaNome, fmtData } from '../lib/constants.js'
import Satisfacao from '../components/Satisfacao.jsx'
import { useOnboarding } from './Primeiros.jsx'

export default function Inicio({ c, posts, base, contas, souCliente, recarregar }) {
  const onb = useOnboarding(c, posts, base, contas, souCliente).info
  const [aberto, setAberto] = useState(null)
  const need = posts.filter(precisaCliente)
  const prox = posts.filter((p) => p.etapa === 'agendado' || p.etapa === 'aprovado')
  const bi = baseInfo(base)
  const pct = c.meta_alvo ? Math.min(100, Math.round(((c.meta_atual || 0) / c.meta_alvo) * 100)) : null
  return (
    <>
      {!bi.pronta && <section className="card pad box" style={{ borderColor: 'hsl(0 84% 66% / .4)' }}>
        <span className="lbl">Antes de começar</span>
        <h3>{souCliente ? 'Complete a base da sua marca' : 'Base da marca incompleta'}</h3>
        <p className="sub">Faltam {bi.total - bi.ok} blocos. A criação de conteúdo começa quando a base estiver completa.</p>
        <Link className="btn pri sm" to={`/c/${c.id}/base`} style={{ alignSelf: 'flex-start' }}>Ir para a base</Link>
      </section>}
      {onb && onb.pct < 100 && !c.interno && <section className="card pad box">
        <div className="sec-head"><div><span className="lbl">Primeiros passos</span><h3>{onb.ok} de {onb.total} passos concluídos</h3></div><b style={{ fontSize: 22, color: 'var(--primary)' }}>{onb.pct}%</b></div>
        <div className="prog" style={{ height: 8 }}><i style={{ width: onb.pct + '%' }} /></div>
        <p className="sub">Falta: {onb.itens.filter((i) => !i.feito).map((i) => i.t.toLowerCase()).slice(0, 3).join(', ')}{onb.total - onb.ok > 3 ? '…' : ''}</p>
        <Link className="btn sm" to={`/c/${c.id}/primeiros`} style={{ alignSelf: 'flex-start' }}>Ver o checklist</Link>
      </section>}
      {!c.interno && <Satisfacao c={c} souCliente={souCliente} />}
      <section className="card pad box">
        <div className="sec-head">
          <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>{souCliente ? 'Precisa de você' : 'Aguardando o cliente'}</h2><p className="sub">Toque no post para aprovar ou pedir ajuste.</p></div>
          <span className="pill">{need.length} para aprovar</span>
        </div>
        {need.length ? <div className="need">{need.map((p) => <PostCard key={p.id} c={c} p={p} onOpen={setAberto} />)}</div>
          : <div className="empty"><div className="ic"><Icon name="check" /></div><b>Nada para aprovar agora</b><p className="sub">Avisamos quando chegar o próximo post.</p></div>}
      </section>
      <div className="cols">
        {pct !== null && <section className="card pad box"><span className="lbl">Meta</span><h3>{c.meta_label}</h3><div className="prog"><i style={{ width: pct + '%' }} /></div><p className="sub">{(c.meta_atual || 0).toLocaleString('pt-BR')} hoje · {pct}% da meta</p></section>}
        <section className="card pad box"><span className="lbl">Próximos no ar</span>
          {prox.length ? <ul className="list">{prox.map((p) => <li key={p.id}><span><b>{fmtData(p.data)}</b> · {p.titulo} <span className={`chip st-${p.etapa}`} style={{ marginLeft: 4 }}>{etapaNome(p)}</span></span></li>)}</ul> : <p className="sub">Nada agendado ainda.</p>}
        </section>
      </div>
      {aberto && <PostModal c={c} post={aberto} souCliente={souCliente} onClose={() => setAberto(null)} onMudou={recarregar} />}
    </>
  )
}
