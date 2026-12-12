// Supabase Edge Function: send-push
// يرسل إشعارات Web Push لكل المستخدمين أو للاعب برقمه. مسموح للأدمن فقط.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // 1) تحقق إن المرسل أدمن
    const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: u, error: ue } = await sb.auth.getUser(jwt);
    if (ue || !u?.user) return json({ error: "غير مصرح" }, 401);
    const { data: prof } = await sb.from("profiles").select("role").eq("id", u.user.id).single();
    if (prof?.role !== "admin") return json({ error: "للأدمن فقط" }, 403);

    // 2) البيانات
    const b = await req.json();
    const title = String(b.title || "").slice(0, 120).trim();
    const body = String(b.body || "").slice(0, 300).trim();
    const image = /^https:\/\//i.test(String(b.image || "")) ? String(b.image) : undefined;
    if (!title) return json({ error: "العنوان مطلوب" }, 400);

    webpush.setVapidDetails(
      Deno.env.get("VAPID_SUBJECT") || "mailto:admin@example.com",
      Deno.env.get("VAPID_PUBLIC_KEY")!,
      Deno.env.get("VAPID_PRIVATE_KEY")!,
    );

    // 3) الهدف: لاعب برقمه أو الكل
    let userIds: string[] | null = null;
    const digits = String(b.phone || "").replace(/\D/g, "");
    if (digits) {
      const { data: ps } = await sb.from("profiles").select("id").in("phone", ["+" + digits, digits]);
      userIds = (ps || []).map((p: { id: string }) => p.id);
      if (!userIds.length) return json({ sent: 0, failed: 0, total: 0, note: "لاعب غير موجود" });
    }

    // 4) الاشتراكات
    const subs: { endpoint: string; p256dh: string; auth: string }[] = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from("gz_push_subs").select("endpoint,p256dh,auth").range(from, from + 999);
      if (userIds) q = q.in("user_id", userIds);
      const { data, error } = await q;
      if (error) return json({ error: error.message }, 500);
      subs.push(...(data || []));
      if (!data || data.length < 1000) break;
    }

    const payload = JSON.stringify({
      title, body, image,
      url: b.url || "./",
      tag: b.tag || undefined,
    });

    // 5) الإرسال على دفعات
    let sent = 0, failed = 0;
    const dead: string[] = [];
    for (let i = 0; i < subs.length; i += 100) {
      const chunk = subs.slice(i, i + 100);
      const res = await Promise.allSettled(chunk.map((s) =>
        webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" })
      ));
      res.forEach((r, k) => {
        if (r.status === "fulfilled") sent++;
        else {
          failed++;
          const code = (r.reason as { statusCode?: number })?.statusCode;
          if (code === 404 || code === 410) dead.push(chunk[k].endpoint);
        }
      });
    }
    // 6) تنظيف الاشتراكات الميتة
    for (let i = 0; i < dead.length; i += 100) {
      await sb.from("gz_push_subs").delete().in("endpoint", dead.slice(i, i + 100));
    }
    return json({ sent, failed, total: subs.length, removed: dead.length });
  } catch (e) {
    return json({ error: String((e as Error)?.message || e) }, 500);
  }
});
