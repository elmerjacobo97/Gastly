import { createClient } from "@supabase/supabase-js";
import {
  addDays,
  dateInTimeZone,
  daysBetween,
  monthRange,
} from "../_shared/date.ts";
import { classifyMessage, transcribeAudio } from "../_shared/groq.ts";
import { matchEventByQuery, parseMessage } from "../_shared/message-intent.ts";
import { hasValidWebhookSecret } from "../_shared/webhook-auth.ts";

const HELP_TEXT =
  "Comandos disponibles:\n\n/gaste &lt;monto&gt; &lt;descripción&gt;\n/ingreso &lt;monto&gt; &lt;descripción&gt;\n/reembolso &lt;monto&gt; &lt;descripción&gt;\n/evento [nombre|resumen|off]\n/saldo\n/pagos\n/resumen\n/deshacer\n\nO escribe (o envía una nota de voz) en lenguaje natural: <i>gasté 45 en almuerzo</i>";

const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
const TELEGRAM_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const TELEGRAM_WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

async function sendMessage(chatId: number, text: string) {
  await fetch(`https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
}

async function getUserByTelegramId(telegramUserId: number) {
  const { data } = await supabase
    .from("telegram_connections")
    .select("user_id")
    .eq("telegram_user_id", telegramUserId)
    .single();
  return data?.user_id ?? null;
}

function currentMonthRange(now = new Date()) {
  const today = dateInTimeZone(now, "America/Lima");
  return monthRange(today);
}

function formatCurrency(amount: number, currency = "PEN") {
  try {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

type BotEvent = {
  id: string;
  name: string;
  budget_amount: number | null;
  currency: string;
  status: string;
};

async function getActiveEvents(userId: string): Promise<BotEvent[]> {
  const { data } = await supabase
    .from("events")
    .select("id, name, budget_amount, currency, status")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false });
  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    budget_amount:
      row.budget_amount !== null ? Number(row.budget_amount) : null,
    currency: row.currency,
    status: row.status,
  }));
}

async function getActiveEventForUser(userId: string): Promise<BotEvent | null> {
  const { data: conn } = await supabase
    .from("telegram_connections")
    .select("active_event_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (!conn?.active_event_id) return null;

  const { data: ev } = await supabase
    .from("events")
    .select("id, name, budget_amount, currency, status")
    .eq("id", conn.active_event_id)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();

  if (!ev) return null;
  return {
    id: ev.id,
    name: ev.name,
    budget_amount: ev.budget_amount !== null ? Number(ev.budget_amount) : null,
    currency: ev.currency,
    status: ev.status,
  };
}

async function getEventBudgetProgressLine(
  userId: string,
  event: BotEvent,
): Promise<string> {
  if (event.budget_amount === null) {
    return `Evento: ${escapeHtml(event.name)}`;
  }

  const { data: rows } = await supabase
    .from("transactions")
    .select("type, amount, currency")
    .eq("user_id", userId)
    .eq("event_id", event.id)
    .eq("currency", event.currency)
    .in("type", ["expense", "refund"]);

  let rawSpent = 0;
  for (const row of rows ?? []) {
    const value = Number(row.amount);
    if (row.type === "expense") rawSpent += value;
    else if (row.type === "refund") rawSpent -= value;
  }
  const spent = Math.max(0, rawSpent);
  const pct =
    event.budget_amount > 0
      ? Math.round((spent / event.budget_amount) * 100)
      : 0;
  return `Evento: ${escapeHtml(event.name)} (${formatCurrency(spent, event.currency)} / ${formatCurrency(event.budget_amount, event.currency)} · ${pct}%)`;
}

// /start <token> — link Telegram account to Eskala Cash account
async function handleStart(
  chatId: number,
  telegramUserId: number,
  telegramUsername: string | undefined,
  args: string,
) {
  const token = args.trim();
  if (!token) {
    await sendMessage(
      chatId,
      "Para vincular tu cuenta, genera un código en <b>Eskala Cash → Configuración → Telegram</b> y envíalo aquí con /start <código>",
    );
    return;
  }

  const { data: linkToken } = await supabase
    .from("telegram_link_tokens")
    .select("token, user_id, expires_at, used_at")
    .eq("token", token)
    .single();

  if (!linkToken) {
    await sendMessage(
      chatId,
      "❌ Código inválido. Genera uno nuevo en Eskala Cash → Configuración → Telegram.",
    );
    return;
  }

  if (linkToken.used_at) {
    await sendMessage(chatId, "❌ Este código ya fue usado. Genera uno nuevo.");
    return;
  }

  if (new Date(linkToken.expires_at) < new Date()) {
    await sendMessage(
      chatId,
      "❌ Código expirado (válido 10 minutos). Genera uno nuevo.",
    );
    return;
  }

  // Check if already linked
  const { data: existing } = await supabase
    .from("telegram_connections")
    .select("id")
    .eq("user_id", linkToken.user_id)
    .single();

  if (existing) {
    await supabase
      .from("telegram_connections")
      .update({
        telegram_user_id: telegramUserId,
        telegram_username: telegramUsername ?? null,
      })
      .eq("user_id", linkToken.user_id);
  } else {
    await supabase.from("telegram_connections").insert({
      user_id: linkToken.user_id,
      telegram_user_id: telegramUserId,
      telegram_username: telegramUsername ?? null,
    });
  }

  await supabase
    .from("telegram_link_tokens")
    .update({ used_at: new Date().toISOString() })
    .eq("token", token);

  await sendMessage(
    chatId,
    "✅ <b>Cuenta vinculada correctamente.</b>\n\nComandos disponibles:\n/gaste &lt;monto&gt; &lt;descripción&gt;\n/ingreso &lt;monto&gt; &lt;descripción&gt;\n/reembolso &lt;monto&gt; &lt;descripción&gt;\n/evento [nombre|resumen|off]\n/saldo\n/pagos\n/resumen",
  );
}

// /gaste 50 almuerzo → register expense
async function handleGaste(chatId: number, userId: string, args: string) {
  const parts = args.trim().split(" ");
  const amount = Number(parts[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    await sendMessage(
      chatId,
      "❌ Formato: /gaste &lt;monto&gt; &lt;descripción&gt;\nEjemplo: /gaste 50 almuerzo",
    );
    return;
  }

  const description = parts.slice(1).join(" ").trim() || "Gasto desde Telegram";

  const [{ data: categories }, activeEvent] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("user_id", userId)
      .eq("type", "expense"),
    getActiveEventForUser(userId),
  ]);

  let categoryId: string | null = null;
  if (categories && description) {
    const lower = description.toLowerCase();
    const match = categories.find((c) => lower.includes(c.name.toLowerCase()));
    if (match) categoryId = match.id;
  }

  const today = dateInTimeZone(new Date(), "America/Lima");
  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    type: "expense",
    source: "telegram",
    amount,
    description,
    category_id: categoryId,
    event_id: activeEvent?.id ?? null,
    occurred_on: today,
  });

  if (error) {
    await sendMessage(chatId, `❌ Error al registrar: ${error.message}`);
    return;
  }

  const categoryName = categories?.find((c) => c.id === categoryId)?.name;
  const eventLine = activeEvent
    ? `\n${await getEventBudgetProgressLine(userId, activeEvent)}`
    : "";
  const reply = categoryName
    ? `✅ Gasto registrado\n<b>${formatCurrency(amount)}</b> — ${escapeHtml(description)}\nCategoría: ${escapeHtml(categoryName)}${eventLine}`
    : `✅ Gasto registrado\n<b>${formatCurrency(amount)}</b> — ${escapeHtml(description)}\n<i>Sin categoría — asígnala en Eskala Cash</i>${eventLine}`;

  await sendMessage(chatId, reply);
}

// /ingreso 2500 sueldo → register income
async function handleIngreso(chatId: number, userId: string, args: string) {
  const parts = args.trim().split(" ");
  const amount = Number(parts[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    await sendMessage(
      chatId,
      "❌ Formato: /ingreso &lt;monto&gt; &lt;descripción&gt;\nEjemplo: /ingreso 2500 sueldo",
    );
    return;
  }

  const description =
    parts.slice(1).join(" ").trim() || "Ingreso desde Telegram";

  const [{ data: categories }, activeEvent] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("user_id", userId)
      .eq("type", "income"),
    getActiveEventForUser(userId),
  ]);

  let categoryId: string | null = null;
  if (categories && description) {
    const lower = description.toLowerCase();
    const match = categories.find((c) => lower.includes(c.name.toLowerCase()));
    if (match) categoryId = match.id;
  }

  const today = dateInTimeZone(new Date(), "America/Lima");
  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    type: "income",
    source: "telegram",
    amount,
    description,
    category_id: categoryId,
    event_id: activeEvent?.id ?? null,
    occurred_on: today,
  });

  if (error) {
    await sendMessage(chatId, `❌ Error al registrar: ${error.message}`);
    return;
  }

  const eventLine = activeEvent
    ? `\nEvento: ${escapeHtml(activeEvent.name)}`
    : "";
  await sendMessage(
    chatId,
    `✅ Ingreso registrado\n<b>${formatCurrency(amount)}</b> — ${escapeHtml(description)}${eventLine}`,
  );
}

// /reembolso 10 almuerzo → register refund
async function handleReembolso(chatId: number, userId: string, args: string) {
  const parts = args.trim().split(" ");
  const amount = Number(parts[0]);
  if (!Number.isFinite(amount) || amount <= 0) {
    await sendMessage(
      chatId,
      "❌ Formato: /reembolso &lt;monto&gt; &lt;descripción&gt;\nEjemplo: /reembolso 10 devolución almuerzo",
    );
    return;
  }

  const description =
    parts.slice(1).join(" ").trim() || "Reembolso desde Telegram";

  const [{ data: categories }, activeEvent] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name")
      .eq("user_id", userId)
      .eq("type", "expense"),
    getActiveEventForUser(userId),
  ]);

  let categoryId: string | null = null;
  if (categories && description) {
    const lower = description.toLowerCase();
    const match = categories.find((c) => lower.includes(c.name.toLowerCase()));
    if (match) categoryId = match.id;
  }

  const today = dateInTimeZone(new Date(), "America/Lima");
  const { error } = await supabase.from("transactions").insert({
    user_id: userId,
    type: "refund",
    source: "telegram",
    amount,
    description,
    category_id: categoryId,
    event_id: activeEvent?.id ?? null,
    occurred_on: today,
  });

  if (error) {
    await sendMessage(chatId, `❌ Error al registrar: ${error.message}`);
    return;
  }

  const categoryName = categories?.find((c) => c.id === categoryId)?.name;
  const eventLine = activeEvent
    ? `\n${await getEventBudgetProgressLine(userId, activeEvent)}`
    : "";
  const reply = categoryName
    ? `✅ Reembolso registrado\n<b>${formatCurrency(amount)}</b> — ${escapeHtml(description)}\nCategoría: ${escapeHtml(categoryName)}${eventLine}`
    : `✅ Reembolso registrado\n<b>${formatCurrency(amount)}</b> — ${escapeHtml(description)}\n<i>Sin categoría — asígnala en Eskala Cash</i>${eventLine}`;

  await sendMessage(chatId, reply);
}

// /evento [nombre|resumen|off] → manage active event mode & inspect event totals
async function handleEvento(chatId: number, userId: string, args: string) {
  const trimmed = args.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "off" || lower === "salir" || lower === "ninguno") {
    const { error } = await supabase
      .from("telegram_connections")
      .update({ active_event_id: null })
      .eq("user_id", userId);
    if (error) {
      await sendMessage(chatId, `❌ Error: ${error.message}`);
      return;
    }
    await sendMessage(
      chatId,
      "🔓 Modo evento desactivado. Tus próximos movimientos no se asociarán automáticamente a ningún evento.",
    );
    return;
  }

  const [activeEvents, activeEvent] = await Promise.all([
    getActiveEvents(userId),
    getActiveEventForUser(userId),
  ]);

  if (!trimmed) {
    const statusLine = activeEvent
      ? `🎯 Evento activo: <b>${escapeHtml(activeEvent.name)}</b>`
      : "No tienes ningún evento activo en este chat.";
    const listText =
      activeEvents.length > 0
        ? `\n\n<b>Eventos disponibles:</b>\n${activeEvents.map((e) => `• ${escapeHtml(e.name)}`).join("\n")}\n\nUsa:\n/evento &lt;nombre&gt; — activar\n/evento resumen — ver gasto\n/evento off — desactivar`
        : "\n\nCrea un evento en <b>Eskala Cash → Eventos</b> para empezar a agrupar movimientos.";
    await sendMessage(chatId, `${statusLine}${listText}`);
    return;
  }

  if (lower === "resumen" || lower.startsWith("resumen ")) {
    const targetQuery = trimmed.slice("resumen".length).trim();
    let targetEvent = activeEvent;
    if (targetQuery) {
      const { match, ambiguous } = matchEventByQuery(targetQuery, activeEvents);
      if (ambiguous.length > 0) {
        await sendMessage(
          chatId,
          `Hay varios eventos parecidos: ${ambiguous.map((e) => escapeHtml(e.name)).join(", ")}. Sé más específico.`,
        );
        return;
      }
      if (!match) {
        await sendMessage(
          chatId,
          `❌ No encontré un evento activo llamado "${escapeHtml(targetQuery)}".`,
        );
        return;
      }
      targetEvent = match;
    }

    if (!targetEvent) {
      await sendMessage(
        chatId,
        "No hay un evento activo. Usa /evento &lt;nombre&gt; o /evento resumen &lt;nombre&gt;.",
      );
      return;
    }

    const { data: rows } = await supabase
      .from("transactions")
      .select("type, amount, currency, categories(name)")
      .eq("user_id", userId)
      .eq("event_id", targetEvent.id);

    const netByCurrency = new Map<string, number>();
    const byCategory = new Map<string, number>();
    let count = 0;

    for (const row of rows ?? []) {
      count += 1;
      if (row.type !== "expense" && row.type !== "refund") continue;
      const delta =
        row.type === "expense" ? Number(row.amount) : -Number(row.amount);
      netByCurrency.set(
        row.currency,
        (netByCurrency.get(row.currency) ?? 0) + delta,
      );
      if (row.currency === targetEvent.currency) {
        const catJoin = row.categories as unknown;
        const catName = Array.isArray(catJoin)
          ? ((catJoin[0] as { name?: string } | undefined)?.name ??
            "Sin categoría")
          : ((catJoin as { name?: string } | null)?.name ?? "Sin categoría");
        byCategory.set(catName, (byCategory.get(catName) ?? 0) + delta);
      }
    }

    const totalsText =
      netByCurrency.size > 0
        ? Array.from(netByCurrency.entries())
            .map(([cur, val]) => formatCurrency(Math.max(0, val), cur))
            .join(" · ")
        : formatCurrency(0, targetEvent.currency);

    const budgetLines: string[] = [];
    if (targetEvent.budget_amount !== null) {
      const spent = Math.max(0, netByCurrency.get(targetEvent.currency) ?? 0);
      const remaining = targetEvent.budget_amount - spent;
      const pct = Math.round((spent / targetEvent.budget_amount) * 100);
      budgetLines.push(
        `Presupuesto: ${formatCurrency(targetEvent.budget_amount, targetEvent.currency)} (${pct}% usado)`,
      );
      budgetLines.push(
        remaining >= 0
          ? `Disponible: <b>${formatCurrency(remaining, targetEvent.currency)}</b>`
          : `⚠️ Excedido por <b>${formatCurrency(Math.abs(remaining), targetEvent.currency)}</b>`,
      );
    }

    const topCategories = Array.from(byCategory.entries())
      .filter(([, amount]) => amount > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(
        ([name, amount]) =>
          `• ${escapeHtml(name)}: ${formatCurrency(amount, targetEvent.currency)}`,
      );

    const sections = [
      `📌 <b>${escapeHtml(targetEvent.name)}</b>`,
      `Gastado neto: <b>${totalsText}</b> (${count} movimiento${count !== 1 ? "s" : ""})`,
      ...budgetLines,
      ...(topCategories.length > 0
        ? ["", "<b>Por categoría:</b>", ...topCategories]
        : []),
    ];

    await sendMessage(chatId, sections.join("\n"));
    return;
  }

  const { match, ambiguous } = matchEventByQuery(trimmed, activeEvents);
  if (ambiguous.length > 0) {
    await sendMessage(
      chatId,
      `Hay varios eventos parecidos: ${ambiguous.map((e) => escapeHtml(e.name)).join(", ")}. Escribe el nombre más completo.`,
    );
    return;
  }
  if (!match) {
    const hint =
      activeEvents.length > 0
        ? `\n\nEventos activos:\n${activeEvents.map((e) => `• ${escapeHtml(e.name)}`).join("\n")}`
        : "";
    await sendMessage(
      chatId,
      `❌ No encontré un evento activo llamado "${escapeHtml(trimmed)}".${hint}`,
    );
    return;
  }

  const { error } = await supabase
    .from("telegram_connections")
    .update({ active_event_id: match.id })
    .eq("user_id", userId);
  if (error) {
    await sendMessage(chatId, `❌ Error al activar evento: ${error.message}`);
    return;
  }

  await sendMessage(
    chatId,
    `🎯 Evento activo: <b>${escapeHtml(match.name)}</b>\nTodos los gastos, reembolsos e ingresos que envíes se asociarán a este evento.\nUsa /evento off para desactivarlo.`,
  );
}

// /saldo → available balance this month
async function handleSaldo(chatId: number, userId: string) {
  const { monthKey, start, endExclusive } = currentMonthRange();

  const { data: transactions } = await supabase
    .from("transactions")
    .select("type, amount")
    .eq("user_id", userId)
    .gte("occurred_on", start)
    .lt("occurred_on", endExclusive);

  let actualIncome = 0;
  let rawExpenses = 0;
  for (const transaction of transactions ?? []) {
    if (transaction.type === "income") actualIncome += transaction.amount;
    if (transaction.type === "expense") rawExpenses += transaction.amount;
    if (transaction.type === "refund") rawExpenses -= transaction.amount;
  }

  const totalExpenses = Math.max(0, rawExpenses);
  const balance = actualIncome - rawExpenses;
  const available = Math.max(balance, 0);

  await sendMessage(
    chatId,
    `📊 <b>Saldo disponible — ${monthKey}</b>\n\nIngresos reales: ${formatCurrency(actualIncome)}\nGastado: ${formatCurrency(totalExpenses)}\nBalance: ${formatCurrency(balance)}\n\n<b>Disponible: ${formatCurrency(available)}</b>`,
  );
}

// /pagos → upcoming payments next 7 days
async function handlePagos(chatId: number, userId: string) {
  const todayStr = dateInTimeZone(new Date(), "America/Lima");
  const in7DaysStr = addDays(todayStr, 7);

  const { data: expenses } = await supabase
    .from("recurring_expenses")
    .select("description, amount, currency, next_due_on")
    .eq("user_id", userId)
    .eq("is_active", true)
    .gte("next_due_on", todayStr)
    .lte("next_due_on", in7DaysStr)
    .order("next_due_on", { ascending: true });

  if (!expenses || expenses.length === 0) {
    await sendMessage(
      chatId,
      "✅ Sin pagos pendientes en los próximos 7 días.",
    );
    return;
  }

  const lines = expenses.map((e) => {
    const diffDays = daysBetween(todayStr, e.next_due_on);
    const label =
      diffDays === 0
        ? "Hoy"
        : diffDays === 1
          ? "Mañana"
          : `En ${diffDays} días`;
    return `• ${label} — ${e.description}: <b>${formatCurrency(e.amount, e.currency)}</b>`;
  });

  await sendMessage(chatId, `📅 <b>Próximos pagos</b>\n\n${lines.join("\n")}`);
}

// /resumen → monthly summary
async function handleResumen(chatId: number, userId: string) {
  const { monthKey, start, endExclusive } = currentMonthRange();

  const { data: transactions } = await supabase
    .from("transactions")
    .select("type, amount, category_id")
    .eq("user_id", userId)
    .gte("occurred_on", start)
    .lt("occurred_on", endExclusive);

  const income = (transactions ?? [])
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const rawExpenses = (transactions ?? []).reduce((sum, t) => {
    if (t.type === "expense") return sum + t.amount;
    if (t.type === "refund") return sum - t.amount;
    return sum;
  }, 0);

  const expenses = Math.max(0, rawExpenses);
  const balance = income - rawExpenses;

  const msg = `📈 <b>Resumen ${monthKey}</b>\n\nIngresos: ${formatCurrency(income)}\nGastos: ${formatCurrency(expenses)}\nBalance: <b>${formatCurrency(balance)}</b>`;

  await sendMessage(chatId, msg);
}

const UNDO_WINDOW_MS = 60 * 60 * 1000;

// /deshacer → delete the latest transaction created from Telegram in the last hour
async function handleDeshacer(chatId: number, userId: string) {
  const since = new Date(Date.now() - UNDO_WINDOW_MS).toISOString();
  const { data: last } = await supabase
    .from("transactions")
    .select("id, type, amount, description")
    .eq("user_id", userId)
    .eq("source", "telegram")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!last) {
    await sendMessage(
      chatId,
      "No hay movimientos del bot en la última hora para deshacer.",
    );
    return;
  }

  const { error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", last.id)
    .eq("user_id", userId);

  if (error) {
    await sendMessage(chatId, `❌ Error al deshacer: ${error.message}`);
    return;
  }

  await sendMessage(
    chatId,
    `↩️ Eliminado: <b>${formatCurrency(last.amount)}</b> — ${escapeHtml(last.description)}`,
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

// Any non-command text → Groq classifies it → validated items are saved directly
async function handleFreeText(chatId: number, userId: string, text: string) {
  if (!GROQ_API_KEY) {
    await sendMessage(chatId, HELP_TEXT);
    return;
  }

  const [{ data: categories }, activeEvents, activeEvent] = await Promise.all([
    supabase.from("categories").select("id, name, type").eq("user_id", userId),
    getActiveEvents(userId),
    getActiveEventForUser(userId),
  ]);

  const categoryNames = {
    expense: (categories ?? [])
      .filter((c) => c.type === "expense")
      .map((c) => c.name),
    income: (categories ?? [])
      .filter((c) => c.type === "income")
      .map((c) => c.name),
  };
  const eventNames = activeEvents.map((e) => e.name);

  let parsed;
  try {
    parsed = parseMessage(
      await classifyMessage(text, categoryNames, GROQ_API_KEY, eventNames),
      categoryNames,
      eventNames,
    );
  } catch (e) {
    console.error(e);
    await sendMessage(
      chatId,
      "❌ No pude procesar tu mensaje. Intenta de nuevo.",
    );
    return;
  }

  switch (parsed.intent) {
    case "balance":
      return handleSaldo(chatId, userId);
    case "summary":
      return handleResumen(chatId, userId);
    case "payments":
      return handlePagos(chatId, userId);
    case "missing_amount":
      return sendMessage(chatId, "¿Cuánto fue el monto?");
    case "unknown":
      return sendMessage(
        chatId,
        `No entendí tu mensaje. Prueba: <i>gasté 45 en almuerzo</i>\n\n${HELP_TEXT}`,
      );
  }

  const today = dateInTimeZone(new Date(), "America/Lima");
  const resolvedItems = parsed.items.map((item) => {
    const matchedEvent = item.event
      ? (activeEvents.find((e) => e.name === item.event) ?? null)
      : activeEvent;
    return { item, event: matchedEvent };
  });

  const rows = resolvedItems.map(({ item, event }) => {
    const categoryType = item.type === "income" ? "income" : "expense";
    return {
      user_id: userId,
      source: "telegram",
      type: item.type,
      amount: item.amount,
      description: item.description,
      category_id:
        categories?.find(
          (c) => c.type === categoryType && c.name === item.category,
        )?.id ?? null,
      event_id: event?.id ?? null,
      occurred_on: today,
    };
  });

  const { error } = await supabase.from("transactions").insert(rows);
  if (error) {
    await sendMessage(chatId, `❌ Error al registrar: ${error.message}`);
    return;
  }

  const lines = resolvedItems.map(({ item, event }) => {
    const meta = [item.category, event ? `Evento: ${event.name}` : null].filter(
      Boolean,
    );
    return `<b>${formatCurrency(item.amount)}</b> — ${escapeHtml(item.description)}${meta.length > 0 ? ` (${escapeHtml(meta.join(" · "))})` : ""}`;
  });

  const touchedEvents = Array.from(
    new Map(
      resolvedItems
        .filter((entry) => entry.event && entry.event.budget_amount !== null)
        .map((entry) => [entry.event!.id, entry.event!]),
    ).values(),
  );
  const budgetLines = await Promise.all(
    touchedEvents.map((event) => getEventBudgetProgressLine(userId, event)),
  );

  const title =
    parsed.items.length > 1
      ? `✅ ${parsed.items.length} movimientos registrados`
      : parsed.items[0].type === "expense"
        ? "✅ Gasto registrado"
        : parsed.items[0].type === "refund"
          ? "✅ Reembolso registrado"
          : "✅ Ingreso registrado";
  const footer = budgetLines.length > 0 ? `\n\n${budgetLines.join("\n")}` : "";
  await sendMessage(chatId, `${title}\n${lines.join("\n")}${footer}`);
}

const MAX_VOICE_SECONDS = 60;

async function downloadTelegramFile(fileId: string): Promise<Blob> {
  const infoResponse = await fetch(
    `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getFile?file_id=${encodeURIComponent(fileId)}`,
  );
  const info: { result?: { file_path?: string } } = await infoResponse.json();
  const filePath = info.result?.file_path;
  if (!filePath) throw new Error("Telegram getFile returned no file_path");

  const fileResponse = await fetch(
    `https://api.telegram.org/file/bot${TELEGRAM_TOKEN}/${filePath}`,
  );
  if (!fileResponse.ok) {
    throw new Error(`Telegram file download failed: ${fileResponse.status}`);
  }
  return fileResponse.blob();
}

// Voice note → Whisper transcript → same flow as free text
async function handleVoice(
  chatId: number,
  userId: string,
  voice: { file_id: string; duration: number },
) {
  if (!GROQ_API_KEY) {
    await sendMessage(chatId, HELP_TEXT);
    return;
  }
  if (voice.duration > MAX_VOICE_SECONDS) {
    await sendMessage(
      chatId,
      `El audio es muy largo (máximo ${MAX_VOICE_SECONDS} segundos).`,
    );
    return;
  }

  let text: string;
  try {
    text = await transcribeAudio(
      await downloadTelegramFile(voice.file_id),
      GROQ_API_KEY,
    );
  } catch (e) {
    console.error(e);
    await sendMessage(
      chatId,
      "❌ No pude procesar el audio. Intenta de nuevo.",
    );
    return;
  }

  if (!text) {
    await sendMessage(chatId, "No escuché nada en el audio.");
    return;
  }

  await sendMessage(chatId, `🎤 <i>${escapeHtml(text)}</i>`);
  await handleFreeText(chatId, userId, text);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!TELEGRAM_WEBHOOK_SECRET) {
    console.error("TELEGRAM_WEBHOOK_SECRET is not configured");
    return new Response("Webhook not configured", { status: 503 });
  }
  if (
    !hasValidWebhookSecret(
      req,
      "x-telegram-bot-api-secret-token",
      TELEGRAM_WEBHOOK_SECRET,
    )
  ) {
    return new Response("Unauthorized", { status: 401 });
  }

  try {
    const update = await req.json();
    const message = update.message;
    if (
      (!message?.text && !message?.voice) ||
      !message?.chat?.id ||
      !message?.from?.id
    ) {
      return new Response("OK");
    }

    const chatId: number = message.chat.id;
    const telegramUserId: number = message.from.id;
    const telegramUsername: string | undefined = message.from.username;
    const text: string = message.text?.trim() ?? "";

    const [command, ...argParts] = text.split(" ");
    const args = argParts.join(" ");

    if (command === "/start") {
      await handleStart(chatId, telegramUserId, telegramUsername, args);
      return new Response("OK");
    }

    const userId = await getUserByTelegramId(telegramUserId);
    if (!userId) {
      await sendMessage(
        chatId,
        "❌ Cuenta no vinculada. Ve a <b>Eskala Cash → Configuración → Telegram</b> y genera un código de vinculación.",
      );
      return new Response("OK");
    }

    if (message.voice) {
      await handleVoice(chatId, userId, message.voice);
      return new Response("OK");
    }

    switch (command) {
      case "/gaste":
        await handleGaste(chatId, userId, args);
        break;
      case "/ingreso":
        await handleIngreso(chatId, userId, args);
        break;
      case "/reembolso":
        await handleReembolso(chatId, userId, args);
        break;
      case "/evento":
        await handleEvento(chatId, userId, args);
        break;
      case "/saldo":
        await handleSaldo(chatId, userId);
        break;
      case "/pagos":
        await handlePagos(chatId, userId);
        break;
      case "/resumen":
        await handleResumen(chatId, userId);
        break;
      case "/deshacer":
        await handleDeshacer(chatId, userId);
        break;
      default:
        if (text.startsWith("/")) {
          await sendMessage(chatId, HELP_TEXT);
        } else {
          await handleFreeText(chatId, userId, text);
        }
    }
  } catch (e) {
    console.error(e);
  }

  return new Response("OK");
});
