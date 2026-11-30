// Convida uma pessoa da equipe ou um cliente por e-mail. Só admin pode chamar.
// Deploy: supabase functions deploy convidar
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = Deno.env.get("SUPABASE_URL")!;
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // quem está chamando?
  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return json({ erro: "Faça login de novo." }, 401);
  const { data: eu } = await admin.from("perfis").select("papel").eq("id", user.id).single();
  if (eu?.papel !== "admin") return json({ erro: "Só admin pode convidar." }, 403);

  const { email, nome, funcao, papel, cliente_id, clientes, redirect } = await req.json();
  if (!email || !nome) return json({ erro: "Nome e e-mail são obrigatórios." }, 400);

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    data: { nome, funcao: funcao ?? "", papel: papel ?? "equipe", cliente_id: cliente_id ?? "" },
    redirectTo: redirect,
  });
  if (error) return json({ erro: error.message }, 400);

  if (papel === "equipe" && Array.isArray(clientes) && clientes.length) {
    await admin.from("equipe_clientes").insert(clientes.map((c: string) => ({ perfil_id: data.user.id, cliente_id: c })));
  }
  return json({ ok: true, id: data.user.id });
});

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
