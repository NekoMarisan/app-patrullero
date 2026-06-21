import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-session-token",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
    const body = await req.json();
    const { accion } = body;

    // crear_sesion NO requiere token previo
    if (accion === "crear_sesion") {
      const { id_oficial, rol } = body;
      if (!id_oficial || !rol) {
        return new Response(JSON.stringify({ error: "Faltan datos" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      }

      const { data, error } = await supabase
        .from("sesion_oficial")
        .insert({ id_oficial, rol })
        .select("token")
        .single();

      if (error) throw error;

      return new Response(JSON.stringify({ token: data.token }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // Todas las demás acciones requieren token
    const sessionToken = req.headers.get("x-session-token");
    if (!sessionToken) {
      return new Response(JSON.stringify({ error: "No autorizado" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const { data: sesion, error: errSesion } = await supabase
      .from("sesion_oficial")
      .select("id_oficial, rol, expira_en")
      .eq("token", sessionToken)
      .single();

    if (errSesion || !sesion) {
      return new Response(JSON.stringify({ error: "Sesión inválida" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    if (new Date(sesion.expira_en) < new Date()) {
      return new Response(JSON.stringify({ error: "Sesión expirada" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    const { tabla, filtros } = body;

    const permisos: Record<string, string[]> = {
      admin:       ["tabulacion_caso", "alerta", "oficial", "patrullero", "log_actividad", "asignacion_patrulla"],
      tabulador:   ["tabulacion_caso", "alerta", "asignacion_patrulla"],
      despachador: ["alerta", "patrullero", "asignacion_patrulla"],
      operador:    ["alerta", "alerta_desestimada", "evidencia"],
    };

    const rolOficial = sesion.rol?.toLowerCase();
    const tablasPermitidas = permisos[rolOficial] || [];

    if (!tablasPermitidas.includes(tabla)) {
      return new Response(JSON.stringify({ error: "Acceso denegado para este rol" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    let query = supabase.from(tabla).select(filtros?.select || "*");
    if (filtros?.eq) {
      for (const [col, val] of Object.entries(filtros.eq)) {
        query = query.eq(col, val as string);
      }
    }
    if (filtros?.order) query = query.order(filtros.order.col, { ascending: filtros.order.asc });
    if (filtros?.limit) query = query.limit(filtros.limit);

    const { data, error } = await query;
    if (error) throw error;

    return new Response(JSON.stringify({ data }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" }
    });
  }
});