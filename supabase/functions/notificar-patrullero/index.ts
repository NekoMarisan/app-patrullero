import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {

  const payload = await req.json();

  if (payload.type !== "INSERT") {
    return new Response("ok", { status: 200 });
  }

  const { id_patrullero, id_alerta } = payload.record;

  // 1. Obtener push token del patrullero
  const { data: patrullero } = await supabase
    .from("patrullero")
    .select("push_token")
    .eq("id_patrullero", id_patrullero)
    .single();

  if (!patrullero?.push_token) {
    return new Response("sin token", { status: 200 });
  }

  // 2. Obtener datos de la alerta
  const { data: alerta } = await supabase
    .from("alerta")
    .select("codigo_alerta, categoria, ubicacion, prioridad")
    .eq("id_alerta", id_alerta)
    .single();

  if (!alerta) {
    return new Response("sin alerta", { status: 200 });
  }

  // 3. Enviar notificación push via Expo
  await fetch("https://exp.host/--/api/v2/push/send", {
    method:  "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      to:        patrullero.push_token,
      sound:     "default",
      title:     `🚨 NUEVA ASIGNACIÓN — ${alerta.prioridad?.toUpperCase()}`,
      body:      `${alerta.categoria} · ${alerta.ubicacion}`,
      data:      { id_alerta, codigo: alerta.codigo_alerta },
      priority:  "high",
      channelId: "alertas"
    })
  });

  return new Response("enviado", { status: 200 });

});