import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from './Icon.jsx'
import { useToast } from '../lib/ui.jsx'
import { grad, iniciais } from '../lib/constants.js'
import { paradosDoCliente, textoLembrete, linkWhats, tempoParado, HORAS_PARADO } from '../lib/crescimento.js'

// aprovações paradas há mais de 48 h, por cliente, com o lembrete pronto para o WhatsApp
export default function Lembretes({ clientes, posts, criativos }) {
  const [aberto, setAberto] = useState(null)
  const toast = useToast()
  const grupos = clientes.filter((c) => !c.interno).map((c) => ({ c, itens: paradosDoCliente(c.id, posts, criativos) })).filter((g) => g.itens.length)
    .sort((a, b) => b.itens[0].horas - a.itens[0].horas)
  const total = grupos.reduce((t, g) => t + g.itens.length, 0)
  return (
    <section className="card pad box">
      <div className="sec-head">
        <div><h2 style={{ fontSize: 18, fontWeight: 600 }}>Aprovações paradas há mais de {HORAS_PARADO} h</h2>
          <p className="sub">Posts e criativos esperando o cliente. Toque em Lembrar para abrir o WhatsApp com a mensagem pronta.</p></div>
        <span className="pill">{total} {total === 1 ? 'item' : 'itens'}</span>
      </div>
      {grupos.length ? grupos.map(({ c, itens }) => {
        const texto = textoLembrete(c, itens, window.location.origin)
        return (
          <div key={c.id} className="today-row" style={{ flexWrap: 'wrap' }}>
            <div style={{ ...grad(c.cor), width: 40, height: 40, borderRadius: 10, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 14, flex: 'none', overflow: 'hidden' }}>
              {c.logo_url ? <img src={c.logo_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : iniciais(c.nome)}</div>
            <div className="txt"><b>{c.nome} · {itens.length} {itens.length === 1 ? 'aprovação parada' : 'aprovações paradas'}</b>
              <span>{itens.slice(0, 3).map((i) => `${i.titulo} (${tempoParado(i.horas)})`).join(' · ')}{itens.length > 3 ? ' …' : ''}</span></div>
            <button className="btn sm ghost" onClick={() => setAberto(aberto === c.id ? null : c.id)}>{aberto === c.id ? 'Fechar' : 'Ver mensagem'}</button>
            <a className="btn sm pri" href={linkWhats(c.whatsapp, texto)} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}><Icon name="msg" />Lembrar</a>
            {aberto === c.id && <div style={{ flexBasis: '100%', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea readOnly rows={8} value={texto} className="txt-area" onFocus={(e) => e.target.select()} />
              <div className="actions" style={{ justifyContent: 'flex-start' }}>
                <button className="btn sm" onClick={() => navigator.clipboard.writeText(texto).then(() => toast('Copiado')).catch(() => toast('Selecione o texto e copie'))}>Copiar</button>
                <Link className="btn sm ghost" to={`/c/${c.id}/inicio`}>Abrir o cliente</Link>
                {!c.whatsapp && <span className="note">Cadastre o WhatsApp do cliente em Configurações para abrir a conversa direto.</span>}
              </div>
            </div>}
          </div>
        )
      }) : <div className="empty"><div className="ic"><Icon name="check" /></div><b>Nenhuma aprovação parada</b><p className="sub">Todos os clientes estão respondendo em menos de {HORAS_PARADO} h.</p></div>}
    </section>
  )
}
