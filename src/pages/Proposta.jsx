import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../lib/api.js'
import { Icon } from '../components/Icon.jsx'
import { useCarregar, Carregando, Modal, BotaoFechar, useToast } from '../lib/ui.jsx'
import { iso, somarDias, MESES } from '../lib/constants.js'

const reais = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const dataLonga = (d) => { const [a, m, dd] = d.split('-').map(Number); return `${dd} de ${MESES[m - 1].toLowerCase()} de ${a}` }

// usados enquanto o banco não tem a tabela de pacotes
const PACOTES_PADRAO = [
  { id: 'p1', nome: 'Essencial', preco: 1800, ordem: 0, descricao: 'Presença organizada e constante no Instagram.', itens: 'Imersão e Base da marca\nLinha editorial\n12 posts por mês\nAprovação pelo portal\nRelatório mensal' },
  { id: 'p2', nome: 'Crescimento', preco: 2800, ordem: 1, descricao: 'Conteúdo estratégico com mais formatos e acompanhamento de perto.', itens: 'Tudo do Essencial\n16 posts por mês com Reels\nRoteiros de stories\nReunião mensal de resultados' },
  { id: 'p3', nome: 'Completo', preco: 4200, ordem: 2, descricao: 'Conteúdo e anúncios trabalhando juntos para gerar clientes.', itens: 'Tudo do Crescimento\nGestão de tráfego pago (Meta Ads)\n4 criativos de anúncio por mês\nPainel de resultados dos anúncios' },
]
const INTRO = 'Somos uma agência boutique: atendemos poucos clientes para cuidar de cada marca de perto. Antes de postar, a gente escuta, entende o seu negócio e monta uma estratégia com a sua cara. Você acompanha e aprova tudo pelo celular, no portal da CFLOW.'
const ETAPAS = ['Imersão: conversa para entender o negócio, o público e os objetivos', 'Base da marca e linha editorial', 'Calendário com aprovação no portal', 'Relatório mensal e ajuste de rota']

export default function Proposta() {
  const [qs] = useSearchParams()
  const toast = useToast()
  const { data, erro, carregando, recarregar } = useCarregar(async () => {
    const [pacotes, propostas] = await Promise.all([api.pacotes().catch(() => null), api.propostas().catch(() => [])])
    return { pacotes, propostas }
  }, [], 'proposta')
  const [d, setD] = useState({ para: qs.get('para') || '', contato: '', nicho: qs.get('nicho') || '', escolhidos: [], desconto: '', validade: 15, intro: INTRO, observacoes: '', id: null })
  const [gerenciar, setGerenciar] = useState(false)
  if (carregando && !data) return <Carregando />
  if (erro) return <Carregando erro={erro} />
  const semBanco = data.pacotes === null
  const pacotes = semBanco ? PACOTES_PADRAO : data.pacotes.length ? data.pacotes : PACOTES_PADRAO
  const set = (k) => (e) => setD({ ...d, [k]: e.target.value })
  const alternar = (id) => setD({ ...d, escolhidos: d.escolhidos.includes(id) ? d.escolhidos.filter((x) => x !== id) : [...d.escolhidos, id] })
  const esc = pacotes.filter((p) => d.escolhidos.includes(p.id))
  const subtotal = esc.reduce((t, p) => t + Number(p.preco || 0), 0)
  const desc = Math.min(100, Math.max(0, Number(String(d.desconto).replace(',', '.')) || 0))
  const total = subtotal * (1 - desc / 100)
  const hoje = iso(new Date())
  const valida = iso(somarDias(new Date(), Number(d.validade) || 15))

  const texto = [
    `Oi${d.contato ? ', ' + d.contato.split(' ')[0] : ''}! Aqui está a proposta da CFLOW para ${d.para || 'a sua marca'}:`, '',
    ...esc.map((p) => `*${p.nome}* · ${reais(p.preco)}/mês\n${p.itens.split('\n').filter(Boolean).map((i) => `• ${i}`).join('\n')}`), '',
    desc ? `Investimento: de ${reais(subtotal)} por *${reais(total)}/mês* (${desc}% de desconto)` : `Investimento: *${reais(total)}/mês*`,
    `Proposta válida até ${dataLonga(valida)}.`,
    d.observacoes ? `\n${d.observacoes}` : null,
    '\nQualquer dúvida, é só me chamar. 💙',
  ].filter((x) => x !== null).join('\n')

  const salvar = async () => {
    if (semBanco) { toast('Rode o SQL novo no Supabase para guardar as propostas.'); return }
    if (!d.para.trim()) { toast('Escreva para quem é a proposta'); return }
    try {
      const { id, para, contato, nicho, ...resto } = d
      const r = await api.salvarProposta({ id, para, contato, nicho, dados: { ...resto, pacotes: esc, subtotal, total, valida } })
      setD({ ...d, id: r.id }); toast('Proposta salva'); recarregar()
    } catch (e) { toast(e.message) }
  }
  const abrir = (p) => setD({ ...p.dados, id: p.id, para: p.para, contato: p.contato, nicho: p.nicho, escolhidos: p.dados.escolhidos || [] })

  return (
    <>
      <div className="sec-head no-print">
        <div><span className="lbl">Só você vê esta página</span><h1 className="h1">Gerador de proposta</h1>
          <p className="sub">Escolha o pacote, ajuste o texto e salve em PDF ou mande pelo WhatsApp.</p></div>
        <button className="btn sm" onClick={() => setGerenciar(true)}><Icon name="settings" />Pacotes e preços</button>
      </div>
      {semBanco && <div className="thread no-print"><div><b>Falta atualizar o banco de dados</b> para salvar pacotes e propostas. Dá para gerar a proposta com os pacotes de exemplo. Rode supabase/migracoes/rodar_agora_tudo.sql.</div></div>}

      <div className="prop-grid">
        <section className="card pad box no-print">
          <label className="fld"><span>Para (empresa ou marca)</span><input value={d.para} onChange={set('para')} placeholder="Ex.: Clínica Sorriso" /></label>
          <div className="cols" style={{ gap: 12 }}>
            <label className="fld"><span>Pessoa de contato</span><input value={d.contato} onChange={set('contato')} /></label>
            <label className="fld"><span>Nicho</span><input value={d.nicho} onChange={set('nicho')} /></label>
          </div>
          <fieldset className="fld"><legend>Pacotes</legend>
            {pacotes.map((p) => (
              <label key={p.id} className={`pac ${d.escolhidos.includes(p.id) ? 'on' : ''}`}>
                <input type="checkbox" checked={d.escolhidos.includes(p.id)} onChange={() => alternar(p.id)} />
                <div><b>{p.nome}</b> · {reais(p.preco)}/mês<div className="sub" style={{ fontSize: 13 }}>{p.descricao}</div></div>
              </label>
            ))}
          </fieldset>
          <div className="cols" style={{ gap: 12 }}>
            <label className="fld"><span>Desconto (%)</span><input inputMode="decimal" value={d.desconto} onChange={set('desconto')} placeholder="0" /></label>
            <label className="fld"><span>Validade (dias)</span><input type="number" min="1" value={d.validade} onChange={set('validade')} /></label>
          </div>
          <label className="fld"><span>Apresentação</span><textarea rows={4} value={d.intro} onChange={set('intro')} /></label>
          <label className="fld"><span>Observações (opcional)</span><textarea rows={3} value={d.observacoes} onChange={set('observacoes')} placeholder="Ex.: Início em janeiro, contrato de 6 meses." /></label>
          <div className="actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
            <button className="btn sm pri" disabled={!esc.length} onClick={() => window.print()}><Icon name="upload" />Salvar em PDF</button>
            <button className="btn sm" disabled={!esc.length} onClick={() => navigator.clipboard.writeText(texto).then(() => toast('Texto copiado para o WhatsApp')).catch(() => toast('Não deu para copiar'))}><Icon name="msg" />Copiar para WhatsApp</button>
            <button className="btn sm" onClick={salvar}><Icon name="check" />{d.id ? 'Salvar alterações' : 'Guardar proposta'}</button>
          </div>
        </section>

        <article className="proposta-doc">
          <header><div className="pd-logo">C<b>FLOW</b></div><span>Proposta comercial · {dataLonga(hoje)}</span></header>
          <div className="pd-body">
            <span className="pd-lbl">Proposta para</span>
            <h2>{d.para || 'Nome da marca'}</h2>
            {(d.contato || d.nicho) && <p className="pd-mut">{[d.contato && `A/C ${d.contato}`, d.nicho].filter(Boolean).join(' · ')}</p>}
            <p style={{ whiteSpace: 'pre-line' }}>{d.intro}</p>
            <span className="pd-lbl">Como trabalhamos</span>
            <ol>{ETAPAS.map((e) => <li key={e}>{e}</li>)}</ol>
            <span className="pd-lbl">{esc.length > 1 ? 'Pacotes escolhidos' : 'Pacote'}</span>
            {esc.length ? esc.map((p) => (
              <div key={p.id} className="pd-pac">
                <div className="pd-pac-h"><b>{p.nome}</b><b>{reais(p.preco)}/mês</b></div>
                {p.descricao && <p className="pd-mut">{p.descricao}</p>}
                <ul>{p.itens.split('\n').filter(Boolean).map((i) => <li key={i}>{i}</li>)}</ul>
              </div>
            )) : <p className="pd-mut">Escolha um pacote ao lado.</p>}
            <div className="pd-total">
              {desc ? <span className="pd-mut">De <s>{reais(subtotal)}</s> com {desc}% de desconto</span> : <span className="pd-mut">Investimento mensal</span>}
              <b>{reais(total)}<small>/mês</small></b>
            </div>
            {d.observacoes && <p style={{ whiteSpace: 'pre-line' }}>{d.observacoes}</p>}
            <p className="pd-mut">Proposta válida até {dataLonga(valida)}.</p>
          </div>
          <footer>CFLOW · marketing boutique · cflowportal.vercel.app</footer>
        </article>
      </div>

      {data.propostas.length > 0 && <section className="card pad box no-print">
        <span className="lbl">Propostas guardadas</span>
        <div className="tbl-wrap"><table><tbody>{data.propostas.map((p) => (
          <tr key={p.id}>
            <td><b>{p.para}</b><div className="sub" style={{ fontSize: 12 }}>{p.nicho}</div></td>
            <td className="sub">{new Date(p.criado_em).toLocaleDateString('pt-BR')}</td>
            <td>{(p.dados?.pacotes || []).map((x) => x.nome).join(' + ')}</td>
            <td>{reais(p.dados?.total)}/mês</td>
            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}><button className="btn sm" onClick={() => abrir(p)}>Abrir</button>
              <button className="btn sm ghost" aria-label="Excluir proposta" onClick={async () => { await api.excluirProposta(p.id); recarregar() }}><Icon name="x" /></button></td>
          </tr>
        ))}</tbody></table></div>
      </section>}

      {gerenciar && <Pacotes pacotes={pacotes} semBanco={semBanco} vazio={!semBanco && !data.pacotes.length} onClose={() => setGerenciar(false)} onSalvo={recarregar} />}
    </>
  )
}

function Pacotes({ pacotes, semBanco, vazio, onClose, onSalvo }) {
  const [lista, setLista] = useState(pacotes.map((p) => ({ ...p, novo: vazio })))
  const [salvando, setSalvando] = useState(false)
  const toast = useToast()
  const set = (i, k, v) => setLista(lista.map((p, x) => (x === i ? { ...p, [k]: v } : p)))
  const salvar = async () => {
    if (semBanco) { toast('Rode o SQL novo no Supabase para salvar os pacotes.'); return }
    setSalvando(true)
    try {
      for (const [i, p] of lista.entries()) {
        const { novo, ...d } = p
        if (novo) delete d.id
        await api.salvarPacote({ ...d, preco: Number(String(d.preco).replace(',', '.')) || 0, ordem: i })
      }
      toast('Pacotes salvos'); onSalvo(); onClose()
    } catch (e) { toast(e.message) }
    setSalvando(false)
  }
  const remover = async (i) => {
    const p = lista[i]
    if (p.id && !p.novo && !semBanco) { try { await api.excluirPacote(p.id) } catch (e) { toast(e.message); return } }
    setLista(lista.filter((_, x) => x !== i))
  }
  return (
    <Modal titulo="Pacotes e preços" onClose={onClose} largura={720}>
      <div className="side-r">
        <div style={{ display: 'flex', gap: 10 }}><div><span className="lbl">Gerador de proposta</span><h2 style={{ fontSize: 20, fontWeight: 700 }}>Pacotes e preços</h2></div><BotaoFechar onClick={onClose} /></div>
        {lista.map((p, i) => (
          <fieldset key={p.id || i} className="fld" style={{ gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input aria-label="Nome do pacote" value={p.nome} onChange={(e) => set(i, 'nome', e.target.value)} style={{ flex: 2 }} />
              <input aria-label="Preço por mês" inputMode="decimal" value={p.preco} onChange={(e) => set(i, 'preco', e.target.value)} style={{ flex: 1 }} />
              <button type="button" className="icon-only" aria-label="Remover pacote" onClick={() => remover(i)}><Icon name="x" /></button>
            </div>
            <input aria-label="Descrição" value={p.descricao} onChange={(e) => set(i, 'descricao', e.target.value)} placeholder="Uma frase sobre o pacote" />
            <textarea aria-label="O que inclui" rows={4} value={p.itens} onChange={(e) => set(i, 'itens', e.target.value)} placeholder="Um item por linha" />
          </fieldset>
        ))}
        <button type="button" className="btn sm ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setLista([...lista, { nome: 'Novo pacote', preco: 0, descricao: '', itens: '', novo: true }])}><Icon name="plus" />Adicionar pacote</button>
        <div className="actions"><button className="btn pri" disabled={salvando} onClick={salvar}><Icon name="check" />{salvando ? 'Salvando…' : 'Salvar pacotes'}</button></div>
      </div>
    </Modal>
  )
}
