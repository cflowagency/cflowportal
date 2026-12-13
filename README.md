# CFLOW Portal

Portal do cliente da CFLOW: base da marca, calendário com aprovação de texto e arte pelo celular, fotos, pendências, análises e área da equipe.

- **Código:** React + Vite (`src/`)
- **Dados, login e fotos:** Supabase (`supabase/schema.sql`)
- **Hospedagem:** Vercel
- **Automação:** card no Trello quando o cliente aprova o texto (`supabase/functions/trello-card`)

Sem as chaves do Supabase o portal abre em **modo demonstração**, com dados de exemplo.

## Como colocar no ar (uma vez só)

### 1. Supabase (banco de dados)
1. Crie uma conta em supabase.com e um projeto novo chamado `cflow-portal` (região São Paulo).
2. Abra **SQL Editor**, cole todo o conteúdo de `supabase/schema.sql` e clique em **Run**.
3. Em **Authentication → Users → Add user**, crie o seu usuário (e-mail e senha).
4. No **SQL Editor**, rode para virar admin:
   ```sql
   update perfis set papel = 'admin', nome = 'Carol', funcao = 'Founder · Estrategista'
   where id = (select id from auth.users where email = 'SEU-EMAIL');
   ```
5. Em **Project Settings → API**, copie a **Project URL** e a chave **anon public**.
6. Em **Authentication → URL Configuration**, coloque o endereço do portal (o da Vercel) em **Site URL**.

### 2. Vercel (site no ar)
1. Entre em vercel.com com a conta do GitHub e clique em **Add New → Project**.
2. Escolha o repositório `cflowportal`.
3. Em **Environment Variables**, cadastre:
   - `VITE_SUPABASE_URL` = Project URL do passo 1.5
   - `VITE_SUPABASE_ANON_KEY` = chave anon do passo 1.5
4. Clique em **Deploy**. Cada mudança enviada ao GitHub entra no ar sozinha.

### 3. Convites por e-mail e Trello (funções do Supabase)
Precisa da [CLI do Supabase](https://supabase.com/docs/guides/cli):
```bash
supabase login
supabase link --project-ref SEU-PROJETO
supabase functions deploy convidar
supabase functions deploy trello-card
# Trello: chave e token em https://trello.com/power-ups/admin
supabase secrets set TRELLO_KEY=... TRELLO_TOKEN=... TRELLO_LIST_ID=...
```
`TRELLO_LIST_ID` é a lista "Design a fazer". Cada cliente pode ter a própria lista no campo `trello_list_id`.

## Rodar no computador
```bash
npm install
cp .env.example .env.local   # preencha as chaves, ou deixe vazio para o modo demonstração
npm run dev
```

## Como funciona o acesso
- **Admin:** vê todos os clientes e a equipe, convida pessoas e clientes.
- **Equipe:** vê só os clientes marcados para ela.
- **Cliente:** vê só o próprio espaço. Aprova texto e arte, completa a base, envia fotos.

As regras ficam no próprio banco (Row Level Security), então ninguém vê o que não pode, mesmo fora do site.

## Atualizações do banco
Quando um PR trouxer um arquivo novo em `supabase/migracoes/`, rode esse arquivo uma vez no **SQL Editor** do Supabase antes (ou logo depois) do merge.
- `002_fotos_e_config.sql`: fotos de perfil e logos
- `003_social_media.sql`: perfis do Instagram, linha editorial, ideias, produção, frequência de stories e resultados dos posts
- `004_criativos.sql`: criativos de anúncio, referências e concorrentes, antes e depois autorizados
- `005_trafego_e_ia.sql`: tráfego pago (Meta Ads) e textos com IA
- `006_cflow_propria.sql`: cria o espaço da própria CFLOW, que funciona como um cliente (social media, criativos, tráfego e IA da nossa marca)
- `007_financeiro.sql`: contratos e financeiro (só login mestre)
- `008_benchmarking.sql`: relatórios do agente de benchmarking
- `009_crescimento.sql`: relatório do mês, linha do tempo, satisfação (NPS), metas do trimestre, primeiros passos, datas do cliente, capacidade da equipe, lembretes de aprovação parada e gerador de proposta
- `rodar_agora_tudo.sql`: tudo de 004 a 009 junto, para rodar de uma vez (pode rodar de novo sem problema)

## Tráfego pago (Meta Ads) e textos com IA
Duas funções do Supabase, publicadas como as outras (Edge Functions → Deploy a new function, ou `supabase functions deploy meta-sync` e `supabase functions deploy ia`), com "Verify JWT" desligado (elas conferem o login sozinhas).

Segredos (Edge Functions → Secrets):
- `META_TOKEN`: token de um usuário do sistema do Business Manager da CFLOW, com permissão `ads_read` e acesso às contas de anúncio dos clientes. Opcional: `META_API_VERSION` (padrão `v25.0`).
- `ANTHROPIC_API_KEY`: chave da API da Anthropic (console.anthropic.com → API Keys). A IA usa o modelo Claude Opus 5.5, com troca automática de modelo se ele recusar um pedido.

A mesma função `ia` roda o agente da aba **Benchmarking**: ele lê o nicho, a Base da marca e os concorrentes cadastrados em Referências, pesquisa na internet (busca na web da API da Anthropic) e salva o relatório na tabela `benchmarks`. Leva de 1 a 3 minutos e roda em segundo plano.

Em cada cliente, coloque o número da conta de anúncios em Configurações do cliente (ou na aba Tráfego pago).

## Fluxo de um post
Ideia (só a equipe vê, pode ficar sem data) → 
Texto em aprovação → (cliente aprova) → No design + card no Trello → Arte em aprovação → (cliente aprova) → Pronto para agendar → Agendado → Publicado.
Se o cliente pede ajuste, o post volta para a equipe com o comentário, e tudo fica no histórico da aba Pendências.
Novo post só pode ser criado quando a **base da marca** do cliente estiver completa.

## Painel mestre e Financeiro (só o login mestre)

- O login mestre é o admin com o e-mail da CFLOW (`VITE_MESTRE_EMAIL`, padrão: o e-mail da CFLOW). Só ele vê "Painel mestre" e "Financeiro" no menu.
- O Financeiro precisa do arquivo `supabase/migracoes/007_financeiro.sql` rodado uma vez no SQL Editor do Supabase. O banco só deixa o login mestre ler ou mudar contratos e lançamentos.
