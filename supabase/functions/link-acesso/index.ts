// Gera um link de acesso (criar/trocar senha) para alguém do portal, sem mandar e-mail.
// A admin copia e manda pelo WhatsApp. Só admin pode chamar.
// Deploy: supabase functions deploy link-acesso --no-verify-jwt
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const jwt = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return json({ erro: "Faça login de novo." }, 401);
  const { data: eu } = await admin.from("perfis").select("papel").eq("id", user.id).single();
  if (eu?.papel !== "admin") return json({ erro: "Só admin pode gerar link de acesso." }, 403);

  const { perfil_id, redirect } = await req.json();
  const { data: alvo, error: e1 } = await admin.auth.admin.getUserById(perfil_id);
  if (e1 || !alvo?.user?.email) return json({ erro: "Pessoa não encontrada." }, 404);

  const { data, error } = await admin.auth.admin.generateLink({
    type: "recovery", email: alvo.user.email, options: { redirectTo: redirect },
  });
  if (error) return json({ erro: error.message }, 400);
  return json({ link: data.properties.action_link, email: alvo.user.email });
});

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
