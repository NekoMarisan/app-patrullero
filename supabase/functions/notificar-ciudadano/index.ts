import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const MENSAJES: Record<number, { titulo: string; cuerpo: string }> = {
  1: {
    titulo: "🔍 Alerta en verificación",
    cuerpo:  "Tu alerta está siendo revisada por nuestra central. Te mantendremos informado."
  },
  2: {
    titulo: "🚔 Oficial en camino",
    cuerpo:  "Un oficial ha sido despachado a tu ubicación. Por favor permanece en el lugar y mantén la calma."
  },
  3: {
    titulo: "✅ Caso atendido",
    cuerpo:  "Tu caso fue atendido correctamente."
  },
  4: {
    titulo: "⚠️ Alerta desestimada",
    cuerpo:  "Tu alerta no pudo ser procesada por falta de información o datos incorrectos. Recuerda que el uso indebido del sistema puede tener consecuencias legales."
  }
};

Deno.serve(async (req) => {
  try {
    const payload = await req.json();
    const { type, record, old_record } = payload;

    if (type !== "UPDATE") return new Response("ok", { status: 200 });

    const estadoNuevo  = record?.id_estado_actual;
    const estadoAntes  = old_record?.id_estado_actual;
    const idUsuario    = record?.id_usuario;
    const codigoAlerta = record?.codigo_alerta || `#${record?.id_alerta}`;

    if (estadoNuevo === estadoAntes) return new Response("sin cambio", { status: 200 });

    const mensaje = MENSAJES[estadoNuevo];
    if (!mensaje) return new Response("estado sin mensaje", { status: 200 });

    const { data: usuario } = await supabase
      .from("usuario_ciudadano")
      .select("push_token")
      .eq("id_usuario", idUsuario)
      .single();

    if (!usuario?.push_token) return new Response("sin token", { status: 200 });

    await fetch("https://exp.host/--/api/v2/push/send", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to:        usuario.push_token,
        title:     mensaje.titulo,
        body:      `${mensaje.cuerpo} (${codigoAlerta})`,
        data:      { id_alerta: record?.id_alerta, id_estado: estadoNuevo },
        sound:     "default",
        priority:  "high",
        channelId: "alertas_ciudadano"
      })
    });

    return new Response("enviado", { status: 200 });

  } catch (err) {
    console.error(err);
    return new Response("error", { status: 500 });
  }
});