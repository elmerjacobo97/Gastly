import { createClient } from "@supabase/supabase-js";

import { sendPushToUser } from "../_shared/push.ts";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const token = req.headers.get("Authorization")?.replace(/^Bearer /, "");
  if (!token) return new Response("Unauthorized", { status: 401 });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return new Response("Unauthorized", { status: 401 });

  try {
    const sent = await sendPushToUser(supabase, user.id, {
      title: "Eskala Cash",
      body: "Las notificaciones funcionan en este dispositivo.",
      path: "/",
      tag: "test",
    });
    return Response.json({ sent });
  } catch (sendError) {
    console.error("Test push failed:", sendError);
    return Response.json({ error: "Push failed" }, { status: 500 });
  }
});
