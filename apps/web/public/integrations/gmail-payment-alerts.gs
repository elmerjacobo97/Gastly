/**
 * Eskala Cash: reads bank payment notices in Gmail and sends them to the
 * "Por confirmar" inbox. Only the payment data leaves this account, never the
 * email itself. Run `setup` once to start, `stop` to turn it off.
 */
const ENDPOINT = "__ENDPOINT__";
const TOKEN = "__TOKEN__";

const CHECK_EVERY_MINUTES = 10; // Apps Script accepts 1, 5, 10, 15 or 30.
const OVERLAP_SECONDS = 60 * 60; // Look back a bit: emails can arrive late.
const MAX_ALERTS_PER_REQUEST = 50; // The API rejects bigger batches.
const MAX_REMEMBERED_MESSAGES = 300; // A script property holds up to 9 KB.

const SENDERS = {
  "notificaciones@notificacionesbcp.com.pe": "bcp",
  "notificaciones@yape.pe": "yape",
  "servicioalcliente@netinterbank.com.pe": "interbank",
  "info@prexpe.com.pe": "prexpe",
};

const AMOUNT = "(S/\\.?|US\\$|USD)\\s*(\\d[\\d,]*(?:\\.\\d+)?)";

function amountAfter(label) {
  return new RegExp(label + "\\s*:?\\s*" + AMOUNT, "gi");
}

// Each notice type: how to recognize it and where its data is. Subjects that
// match no template (promotions, statements, reminders) are skipped.
const TEMPLATES = [
  {
    provider: "bcp",
    subject: /consumo con tu Tarjeta de (Débito|Crédito) BCP/i,
    amount: amountAfter("Total del consumo"),
    counterparty: /Empresa (?:PLIN-)?(.{1,120}?) Número de operación/i,
  },
  {
    provider: "bcp",
    subject: /Constancia de Yapeo a Celular/i,
    amount: amountAfter("Monto enviado"),
    counterparty: /Enviado a (.{1,120}?) [\d ]*Destino /i,
  },
  {
    provider: "bcp",
    subject: /Constancia de recepción de Yapeo/i,
    direction: "in",
    amount: amountAfter("Monto recibido"),
    counterparty: /Recibiste un yapeo de \S+ [\d.,]+ de (.{1,120}?)\. Por tu/i,
  },
  {
    provider: "bcp",
    subject: /Constancia de Pago de Tarjeta de Crédito Propia/i,
    kind: "card_payment",
    amount: amountAfter("Monto pagado"),
    counterparty: /Pagado a (.{1,120}?) \d{4} /i,
  },
  {
    provider: "bcp",
    subject: /Constancia de Transferencia/i,
    amount: amountAfter("Monto transferido"),
    counterparty: /Enviado a (.{1,120}?) \d{4} /i,
  },
  {
    provider: "bcp",
    subject: /CONSTANCIA DE PAGO DE SERVICIO/i,
    amount: amountAfter("Monto total"),
    counterparty: /Empresa: (.{1,120}?) Servicio:/i,
  },
  {
    provider: "yape",
    subject: /por cada yapeo que realices/i,
    amount: amountAfter("Monto de yapeo"),
    counterparty: /Nombre del Beneficiario (.{1,120}?) N[º°] de operación/i,
  },
  {
    provider: "yape",
    subject: /Tu recarga en Yape ha sido confirmada/i,
    amount: new RegExp(AMOUNT + " Número recargado", "gi"),
    counterparty: /Operadora: (.{1,120}?) N[º°] de operación/i,
  },
  {
    provider: "interbank",
    subject: /Constancia de Pago Plin/i,
    amount: amountAfter("Monto y moneda"),
    counterparty: /Destinatario (.{1,120}?) Destino /i,
  },
  {
    provider: "interbank",
    subject: /consumo con tu Tarjeta|pago recurrente a tu Tarjeta/i,
    dateLabel: /Fecha:/i,
    amount: amountAfter("Monto"),
    counterparty: /Comercio: (.{1,120}?) Monto:/i,
  },
  {
    provider: "interbank",
    subject: /^Constancia de pago$/i,
    kind: "card_payment",
    amount: amountAfter("Moneda y monto"),
    counterparty: /(Tarjeta de crédito .{1,100}?) \d[\d ]*Moneda y monto/i,
  },
  {
    provider: "interbank",
    subject: /^Constancia de pago$/i,
    amount: amountAfter("Moneda y monto"),
    counterparty: /Empresa (.{1,120}?) Recibo /i,
  },
  {
    provider: "prexpe",
    subject: /Hiciste un consumo con tu tarjeta/i,
    amount: amountAfter("Monto consumido"),
    counterparty: /Comercio o empresa (.{1,120}?) Fecha y hora/i,
  },
  {
    provider: "prexpe",
    subject: /Hiciste una transferencia desde tu Prexpe/i,
    amount: amountAfter("Total"),
    counterparty:
      /Nombre y apellido (.{1,120}?) (?:N[º°] de|Destino |Banco |CCI )/i,
  },
];

const MONTHS = {
  ene: 1,
  feb: 2,
  mar: 3,
  abr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  ago: 8,
  set: 9,
  sep: 9,
  oct: 10,
  nov: 11,
  dic: 12,
};

function normalizeText(text) {
  return text
    .normalize("NFC")
    .replace(/[*|\[\]\u00a0\u200b-\u200f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function htmlToText(html) {
  return html
    .replace(/<(style|script|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&([a-z])acute;/gi, "$1\u0301")
    .replace(/&([a-z])tilde;/gi, "$1\u0303")
    .replace(/&nbsp;/gi, " ")
    .replace(/&deg;/gi, "°")
    .replace(/&ordm;/gi, "º")
    .replace(/&quot;/gi, '"')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/gi, "&");
}

// The banks write dates in Peru time, which has no daylight saving.
function toLimaIso(year, month, day, hour, minute, meridiem) {
  let hours = Number(hour);
  if (meridiem) {
    hours = (hours % 12) + (meridiem.toLowerCase() === "p" ? 12 : 0);
  }
  const pad = (value) => String(value).padStart(2, "0");
  return `${year}-${pad(month)}-${pad(day)}T${pad(hours)}:${pad(minute)}:00-05:00`;
}

function parseDate(text, label) {
  const start = text.search(label);
  if (start === -1) return null;
  const nearby = text.slice(start, start + 100);

  const named = nearby.match(
    /(\d{1,2}) (?:de )?([a-zé]{3,10})\.? (?:de )?(\d{4})(?: -)? (\d{1,2}):(\d{2}) ?([ap])\.? ?m/i,
  );
  if (named) {
    const month = MONTHS[named[2].slice(0, 3).toLowerCase()];
    if (!month) return null;
    return toLimaIso(named[3], month, named[1], named[4], named[5], named[6]);
  }

  const numeric = nearby.match(
    /(\d{1,2})\/(\d{1,2})\/(\d{4})(?: -)?(?: Hora:)? (\d{1,2}):(\d{2})(?::\d{2})?(?: ?([ap])\.? ?m)?/i,
  );
  if (!numeric) return null;
  return toLimaIso(
    numeric[3],
    numeric[2],
    numeric[1],
    numeric[4],
    numeric[5],
    numeric[6],
  );
}

function parseAmounts(text, pattern) {
  const byCurrency = {};
  for (const match of text.matchAll(pattern)) {
    const currency = match[1].toUpperCase().startsWith("S") ? "PEN" : "USD";
    const amount = Number(match[2].replace(/,/g, ""));
    if (amount > 0 && !(currency in byCurrency)) byCurrency[currency] = amount;
  }
  return Object.entries(byCurrency);
}

function parseWithTemplate(text, template, messageId) {
  const amounts = parseAmounts(text, template.amount);
  const counterparty = text.match(template.counterparty);
  const occurredAt = parseDate(
    text,
    template.dateLabel || /Fecha(?: y hora)?\b/i,
  );
  if (amounts.length === 0 || !counterparty || !occurredAt) return null;

  const operation = text.match(
    /(?:N[º°]|Número|Código) de operación(?: Yape)?:? (\d{4,40})/i,
  );

  // Paying a card can settle soles and dollars in the same email.
  return amounts.map(([currency, amount]) => ({
    sourceId: amounts.length > 1 ? `${messageId}:${currency}` : messageId,
    provider: template.provider,
    direction: template.direction || "out",
    kind: template.kind || "payment",
    amount,
    currency,
    counterparty: counterparty[1].trim(),
    operationNumber: operation ? operation[1] : null,
    occurredAt,
  }));
}

/**
 * Returns the alerts of a notice, an empty list when the email is not a payment
 * notice, or null when it is one but its data could not be read.
 */
function parseNotice({ id, sender, subject, bodies }) {
  const templates = TEMPLATES.filter(
    (template) =>
      template.provider === SENDERS[sender] &&
      template.subject.test(subject.trim()),
  );
  if (templates.length === 0) return [];

  for (const body of bodies) {
    const text = normalizeText(body);
    for (const template of templates) {
      const alerts = parseWithTemplate(text, template, id);
      if (alerts) return alerts;
    }
  }
  return null;
}

function decodeBody(data) {
  const bytes =
    typeof data === "string" ? Utilities.base64DecodeWebSafe(data) : data;
  return Utilities.newBlob(bytes).getDataAsString("UTF-8");
}

function collectBodies(part, bodies = { plain: [], html: [] }) {
  if (part.body && part.body.data) {
    if (part.mimeType === "text/plain") {
      bodies.plain.push(decodeBody(part.body.data));
    }
    if (part.mimeType === "text/html") {
      bodies.html.push(htmlToText(decodeBody(part.body.data)));
    }
  }
  (part.parts || []).forEach((child) => collectBodies(child, bodies));
  return bodies;
}

function readMessage(id) {
  const { payload } = Gmail.Users.Messages.get("me", id, { format: "full" });
  const header = (name) => {
    const found = payload.headers.find(
      (item) => item.name.toLowerCase() === name,
    );
    return found ? found.value : "";
  };
  const from = header("from");
  const address = from.match(/<([^>]+)>/);
  const bodies = collectBodies(payload);

  return {
    id,
    sender: (address ? address[1] : from).trim().toLowerCase(),
    subject: header("subject"),
    bodies: [...bodies.plain, ...bodies.html],
  };
}

function findMessageIds(sinceSeconds) {
  const query = `from:(${Object.keys(SENDERS).join(" OR ")}) after:${sinceSeconds}`;
  const ids = [];
  let pageToken;
  do {
    const page = Gmail.Users.Messages.list("me", { q: query, pageToken });
    (page.messages || []).forEach((message) => ids.push(message.id));
    pageToken = page.nextPageToken;
  } while (pageToken);
  return ids;
}

function sendAlerts(alerts) {
  const response = UrlFetchApp.fetch(ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: `Bearer ${TOKEN}` },
    payload: JSON.stringify({ alerts }),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  if (status === 401) {
    throw new Error(
      "Eskala Cash rejected the key. Generate the script again in Ajustes > Integraciones.",
    );
  }
  if (status !== 200) throw new Error(`Eskala Cash answered ${status}.`);
}

function sync() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;

  try {
    const properties = PropertiesService.getScriptProperties();
    const startedAt = Number(properties.getProperty("startedAt"));
    if (!startedAt) throw new Error("Run setup first.");

    const checkedAt = Math.floor(Date.now() / 1000);
    const cursor = Number(properties.getProperty("cursor")) || startedAt;
    const since = Math.max(startedAt, cursor - OVERLAP_SECONDS);
    const remembered = JSON.parse(properties.getProperty("handled") || "[]");

    const messageIds = findMessageIds(since).filter(
      (id) => !remembered.includes(id),
    );
    const alerts = [];
    const unreadable = [];
    for (const id of messageIds) {
      const message = readMessage(id);
      const parsed = parseNotice(message);
      if (parsed) alerts.push(...parsed);
      else unreadable.push(message.subject);
    }

    // An empty request still tells the app that the connection works.
    for (
      let index = 0;
      index === 0 || index < alerts.length;
      index += MAX_ALERTS_PER_REQUEST
    ) {
      sendAlerts(alerts.slice(index, index + MAX_ALERTS_PER_REQUEST));
    }

    properties.setProperties({
      cursor: String(checkedAt),
      handled: JSON.stringify(
        [...messageIds, ...remembered].slice(0, MAX_REMEMBERED_MESSAGES),
      ),
    });

    // Google emails the account owner when a scheduled run fails, so a bank
    // changing its format does not go unnoticed.
    if (unreadable.length > 0) {
      throw new Error(
        `Payments not sent, add them by hand: ${unreadable.join("; ")}`,
      );
    }
  } finally {
    lock.releaseLock();
  }
}

function stop() {
  ScriptApp.getProjectTriggers().forEach((trigger) =>
    ScriptApp.deleteTrigger(trigger),
  );
}

function setup() {
  const properties = PropertiesService.getScriptProperties();
  if (!properties.getProperty("startedAt")) {
    properties.setProperty("startedAt", String(Math.floor(Date.now() / 1000)));
  }
  stop();
  sync();
  ScriptApp.newTrigger("sync")
    .timeBased()
    .everyMinutes(CHECK_EVERY_MINUTES)
    .create();
}
