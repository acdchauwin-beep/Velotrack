// Edge Function "intervals-push" : envoie des séances planifiées vers Intervals.icu
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
function json(o: unknown, s = 200) {
  return new Response(JSON.stringify(o), { status: s, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return json({ error: "non autorisé" }, 401);

    const key = Deno.env.get("INTERVALS_API_KEY");
    const aid = Deno.env.get("INTERVALS_ATHLETE_ID");
    if (!key || !aid) return json({ error: "secrets Intervals manquants" }, 500);

    const { items } = await req.json();
    if (!Array.isArray(items) || items.length === 0 || items.length > 40) return json({ error: "items invalides" }, 400);

    const base = `https://intervals.icu/api/v1/athlete/${aid}/events`;
    const headers = { Authorization: "Basic " + btoa("API_KEY:" + key), "Content-Type": "application/json" };
    const results = [];
    for (const it of items) {
      const body = JSON.stringify({
        category: "WORKOUT",
        start_date_local: `${it.date}T00:00:00`,
        type: "Ride",
        name: it.name,
        description: it.description,
        indoor: !!it.indoor,
      });
      let r = await fetch(it.event_id ? `${base}/${it.event_id}` : base, { method: it.event_id ? "PUT" : "POST", headers, body });
      if (it.event_id && r.status === 404) r = await fetch(base, { method: "POST", headers, body }); // événement supprimé côté Intervals
      const txt = await r.text();
      let j: any = null;
      try { j = JSON.parse(txt); } catch { /* ignore */ }
      results.push({ id: it.id, ok: r.ok, event_id: j?.id ?? it.event_id ?? null, status: r.status, error: r.ok ? null : txt.slice(0, 200) });
    }
    return json({ results });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
