import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { fillGmailScript } from "@/features/payment-alerts/lib/gmail-script";
import { incomingPaymentAlertsSchema } from "@/features/payment-alerts/schemas/payment-alert-schemas";

const template = readFileSync(
  resolve(__dirname, "../../../public/integrations/gmail-payment-alerts.gs"),
  "utf8",
);

type Alert = { sourceId: string; amount: number; currency: string };
type Notice = {
  id: string;
  sender: string;
  subject: string;
  bodies: string[];
};
type Script = {
  parseNotice: (notice: Notice) => Alert[] | null;
  htmlToText: (html: string) => string;
  sync: () => void;
  setup: () => void;
};

// Apps Script has no modules: its services are globals, passed here as fakes.
function loadScript(services: Record<string, unknown> = {}): Script {
  const code = fillGmailScript(template, {
    endpoint: "https://app.test/api/payment-alerts",
    token: "test-token",
  });
  return new Function(
    ...Object.keys(services),
    `${code}; return { parseNotice, htmlToText, sync, setup };`,
  )(...Object.values(services)) as Script;
}

const BCP = "notificaciones@notificacionesbcp.com.pe";
const YAPE = "notificaciones@yape.pe";
const INTERBANK = "servicioalcliente@netinterbank.com.pe";
const PREXPE = "info@prexpe.com.pe";

const CASES: [string, Omit<Notice, "id">, Record<string, unknown>[]][] = [
  [
    "BCP debit purchase paid with Plin",
    {
      sender: BCP,
      subject:
        "Realizaste un consumo con tu Tarjeta de Débito BCP - Servicio de Notificaciones BCP",
      bodies: [
        "Hola Ana, Realizaste un consumo de S/ 39.00 con tu Tarjeta de Débito BCP en PLIN-LUIS PRUEBA.\n*Total del consumo* | S/ 39.00\nFecha y hora 01 de enero de 2027 - 01:22 PM\nNúmero de Tarjeta de Débito ****1111\nEmpresa PLIN-LUIS PRUEBA\nNúmero de operación 100001 ¿No reconoces esta operación?",
      ],
    },
    [
      {
        provider: "bcp",
        direction: "out",
        kind: "payment",
        amount: 39,
        currency: "PEN",
        counterparty: "LUIS PRUEBA",
        operationNumber: "100001",
        occurredAt: "2027-01-01T13:22:00-05:00",
      },
    ],
  ],
  [
    "BCP yapeo sent, with the operation number as a link",
    {
      sender: BCP,
      subject: "Constancia de Yapeo a Celular - Servicio de Notificaciones BCP",
      bodies: [
        "Monto enviado S/ 1,500.00 Fecha y hora 29 de diciembre de 2026 - 12:05 AM Enviado a Ana Prueba D. *** **1 222 Destino Interbank Desde Clasica **** 3333 Moneda Soles Número de operación [ 00000002 ](#)",
      ],
    },
    [
      {
        amount: 1500,
        counterparty: "Ana Prueba D.",
        operationNumber: "00000002",
        occurredAt: "2026-12-29T00:05:00-05:00",
      },
    ],
  ],
  [
    "BCP yapeo received",
    {
      sender: BCP,
      subject:
        "Constancia de recepción de Yapeo a celular BCP - Servicio de Notificaciones BCP",
      bodies: [
        "Recibiste un yapeo de S/ 30.00 de Luis A. Prueba. Por tu seguridad te enviamos los datos. Monto recibido S/ 30.00 Fecha y hora 08 de diciembre de 2026 - 12:02 PM Enviado por Luis A. Prueba ¿No reconoces",
      ],
    },
    [
      {
        direction: "in",
        amount: 30,
        counterparty: "Luis A. Prueba",
        operationNumber: null,
        occurredAt: "2026-12-08T12:02:00-05:00",
      },
    ],
  ],
  [
    "BCP own card payment",
    {
      sender: BCP,
      subject: "Constancia de Pago de Tarjeta de Crédito Propia",
      bodies: [
        "Monto pagado S/ 812.96 Fecha y hora 29 de Diciembre de 2026 - 07:30 PM Pagado a VISA Oro **** 1111 Tipo de pago Pago total Número de operación 00000003",
      ],
    },
    [{ kind: "card_payment", amount: 812.96, counterparty: "VISA Oro" }],
  ],
  [
    "BCP transfer",
    {
      sender: BCP,
      subject: "Constancia de Transferencia a Terceros BCP",
      bodies: [
        "Monto transferido S/ 690.00 Tipo de cambio Fecha y hora 10 de Noviembre de 2026 - 06:47 PM Enviado a Prueba Luis J. **** 1111 Moneda Soles Número de operación 00000004",
      ],
    },
    [{ amount: 690, counterparty: "Prueba Luis J." }],
  ],
  [
    "BCP automatic service payment",
    {
      sender: BCP,
      subject:
        "ENVIO AUTOMATICO - CONSTANCIA DE PAGO DE SERVICIO - BANCA MOVIL BCP",
      bodies: [
        "Número de operación: 00000005 Fecha y hora: Domingo, 29 Noviembre 2026 - 07:10 P. M. Empresa: TIENDA Servicio: TIENDA SOLES Monto total: S/ 220.00 Tipo de cambio:",
      ],
    },
    [
      {
        amount: 220,
        counterparty: "TIENDA",
        operationNumber: "00000005",
        occurredAt: "2026-11-29T19:10:00-05:00",
      },
    ],
  ],
  [
    "Yape payment",
    {
      sender: YAPE,
      subject: "Por tu seguridad, te notificaremos por cada yapeo que realices",
      bodies: [
        "Monto de yapeo* S/ 21.00 Yapero ANA PRUEBA Fecha y Hora de la operación 11 diciembre 2026 - 08:46 p. m. Nombre del Beneficiario LUIS PRUEBA J. Nº de operación 1000006 Por tu seguridad",
      ],
    },
    [
      {
        provider: "yape",
        amount: 21,
        counterparty: "LUIS PRUEBA J.",
        operationNumber: "1000006",
        occurredAt: "2026-12-11T20:46:00-05:00",
      },
    ],
  ],
  [
    "Yape phone top-up",
    {
      sender: YAPE,
      subject: "Tu recarga en Yape ha sido confirmada",
      bodies: [
        "S/ 5 Número recargado: 900 000 000 Fecha: 11 jul. 2026 - 08:21 a. m. Operadora: Claro Nº de operación Yape: 00000007 Recarga Efectiva : S/ 5.0",
      ],
    },
    [
      {
        amount: 5,
        counterparty: "Claro",
        operationNumber: "00000007",
        occurredAt: "2026-07-11T08:21:00-05:00",
      },
    ],
  ],
  [
    "Interbank Plin",
    {
      sender: INTERBANK,
      subject: "Constancia de Pago Plin",
      bodies: [
        "Código de operación 10000008 Fecha y hora 01 Ene 2027 08:47 AM Cuenta cargo Simple Destinatario Luis M Prueba Destino Yape Monto y moneda S/ 500.00 Realiza más",
      ],
    },
    [{ provider: "interbank", amount: 500, counterparty: "Luis M Prueba" }],
  ],
  [
    "Interbank card purchase",
    {
      sender: INTERBANK,
      subject: "Ana, realizaste un consumo con tu Tarjeta Interbank Visa",
      bodies: [
        "Tarjeta: ****1111 Comercio: BOTICA_PRUEBA Monto: S/. 20.00 Fecha: 27/12/2026 Hora: 08:34 PM ¿Vas a comprar?",
      ],
    },
    [
      {
        amount: 20,
        counterparty: "BOTICA_PRUEBA",
        operationNumber: null,
        occurredAt: "2026-12-27T20:34:00-05:00",
      },
    ],
  ],
  [
    "Interbank service payment",
    {
      sender: INTERBANK,
      subject: "Constancia de pago",
      bodies: [
        "Código de operación 0000009 Fecha y hora 30 Dic 2026 11:06 AM Cuenta cargo Visa Soles 400000 **** 1111 Empresa AGUA Recibo 1 S/ 50.00 30/11 Moneda y monto S/ 50.00",
      ],
    },
    [{ kind: "payment", amount: 50, counterparty: "AGUA" }],
  ],
  [
    "Interbank own card payment in two currencies",
    {
      sender: INTERBANK,
      subject: "Constancia de pago",
      bodies: [
        "Código de operación 0000010 Fecha y hora 30 Dic 2026 11:10 AM Tarjeta de crédito Visa Soles 400000 **** 1111 Moneda y monto S/ 1,807.97 Moneda y monto US$ 17.27 Realiza",
      ],
    },
    [
      {
        sourceId: "message-1:PEN",
        kind: "card_payment",
        amount: 1807.97,
        currency: "PEN",
      },
      {
        sourceId: "message-1:USD",
        kind: "card_payment",
        amount: 17.27,
        currency: "USD",
      },
    ],
  ],
  [
    "Prexpe online purchase",
    {
      sender: PREXPE,
      subject: "Hiciste un consumo con tu tarjeta con crédito",
      bodies: [
        "Monto consumido USD 23.60 Cuotas 1 Comercio o empresa TIENDA* ONLINE Fecha y hora 29/12/2026 - 14:27 Nº de operación 100000011 Tarjeta",
      ],
    },
    [
      {
        amount: 23.6,
        currency: "USD",
        counterparty: "TIENDA ONLINE",
        occurredAt: "2026-12-29T14:27:00-05:00",
      },
    ],
  ],
  [
    "Prexpe transfer",
    {
      sender: PREXPE,
      subject: "Hiciste una transferencia desde tu Prexpe ⚠️",
      bodies: [
        "Total S/ 101.00 Monto enviado S/ 100.00 Comisión S/ 1.00 N° de operación 10000012 Fecha y hora 30/12/2026 11:10:02 Cuenta Destino Nombre y apellido Ana Prueba N° de celular 900000000",
      ],
    },
    [{ amount: 101, counterparty: "Ana Prueba" }],
  ],
];

describe("parseNotice", () => {
  const { parseNotice, htmlToText } = loadScript();

  it.each(CASES)("reads a %s", (_name, notice, expected) => {
    const alerts = parseNotice({ id: "message-1", ...notice });

    expect(alerts).toHaveLength(expected.length);
    expect(alerts).toMatchObject(expected);
    expect(incomingPaymentAlertsSchema.safeParse({ alerts }).success).toBe(
      true,
    );
  });

  it("skips other emails from the banks and other senders", () => {
    expect(
      parseNotice({
        id: "1",
        sender: YAPE,
        subject: "Tu crédito vence mañana",
        bodies: ["Monto S/ 50.00"],
      }),
    ).toEqual([]);
    expect(
      parseNotice({
        id: "1",
        ...CASES[0][1],
        sender: "notificaciones@bcp-falso.com",
      }),
    ).toEqual([]);
  });

  it("returns null when a payment notice cannot be read", () => {
    expect(
      parseNotice({
        id: "1",
        sender: INTERBANK,
        subject: "Constancia de Pago Plin",
        bodies: ["Nuevo diseño sin datos"],
      }),
    ).toBeNull();
  });

  it("falls back to the HTML body", () => {
    const html =
      "<style>td{color:red}</style><td>C&oacute;digo de operaci&oacute;n</td><td>10000008</td><td>Fecha y hora</td><td>01 Ene 2027 08:47 AM</td><td>Destinatario</td><td>Mu&ntilde;oz &amp; Hijos</td><td>Destino</td><td>Yape</td><td>Monto y moneda</td><td>S/&nbsp;5.00</td>";

    expect(
      parseNotice({
        id: "1",
        sender: INTERBANK,
        subject: "Constancia de Pago Plin",
        bodies: ["", htmlToText(html)],
      }),
    ).toMatchObject([
      { amount: 5, counterparty: "Muñoz & Hijos", operationNumber: "10000008" },
    ]);
  });
});

describe("sync", () => {
  const stored: Record<string, string> = {};
  const fetchApp = vi.fn();
  let inbox: { id: string; subject: string; body: string }[] = [];
  const list = vi.fn(() => ({ messages: inbox.map(({ id }) => ({ id })) }));
  const createTrigger = vi.fn();

  const script = loadScript({
    Gmail: {
      Users: {
        Messages: {
          list,
          get: (_user: string, id: string) => {
            const message = inbox.find((item) => item.id === id)!;
            return {
              payload: {
                mimeType: "multipart/alternative",
                headers: [
                  { name: "From", value: `Interbank <${INTERBANK}>` },
                  { name: "Subject", value: message.subject },
                ],
                parts: [
                  {
                    mimeType: "text/plain",
                    body: { data: [...Buffer.from(message.body)] },
                  },
                ],
              },
            };
          },
        },
      },
    },
    Utilities: {
      newBlob: (bytes: number[]) => ({
        getDataAsString: () => Buffer.from(bytes).toString("utf8"),
      }),
    },
    UrlFetchApp: { fetch: fetchApp },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }),
    },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key: string) => stored[key] ?? null,
        setProperty: (key: string, value: string) => {
          stored[key] = value;
        },
        setProperties: (values: Record<string, string>) =>
          Object.assign(stored, values),
      }),
    },
    ScriptApp: {
      getProjectTriggers: () => [],
      newTrigger: () => ({
        timeBased: () => ({
          everyMinutes: () => ({ create: createTrigger }),
        }),
      }),
    },
  });

  const plin = {
    id: "plin-1",
    subject: "Constancia de Pago Plin",
    body: CASES[8][1].bodies[0],
  };

  function sentAlerts(call = 0) {
    return JSON.parse(fetchApp.mock.calls[call][1].payload).alerts;
  }

  beforeEach(() => {
    for (const key of Object.keys(stored)) delete stored[key];
    vi.clearAllMocks();
    fetchApp.mockReturnValue({ getResponseCode: () => 200 });
    inbox = [];
  });

  it("starts from now and tells the app it is connected", () => {
    script.setup();

    expect(sentAlerts()).toEqual([]);
    expect(fetchApp.mock.calls[0][1].headers.Authorization).toBe(
      "Bearer test-token",
    );
    expect(list).toHaveBeenCalledWith(
      "me",
      expect.objectContaining({
        q: expect.stringContaining(`after:${stored.startedAt}`),
      }),
    );
    expect(createTrigger).toHaveBeenCalledOnce();
  });

  it("sends each notice once, without the email text", () => {
    script.setup();
    inbox = [plin];
    script.sync();
    script.sync();

    expect(sentAlerts(1)).toHaveLength(1);
    expect(fetchApp.mock.calls[1][1].payload).not.toContain("Cuenta cargo");
    expect(sentAlerts(2)).toEqual([]);
  });

  it("tries again when the app does not answer", () => {
    script.setup();
    inbox = [plin];
    fetchApp.mockReturnValueOnce({ getResponseCode: () => 503 });

    expect(() => script.sync()).toThrow("503");
    script.sync();
    expect(sentAlerts(2)).toHaveLength(1);
  });

  it("reports an unreadable notice once and still sends the rest", () => {
    script.setup();
    inbox = [{ ...plin, id: "broken", body: "Nuevo diseño" }, plin];

    expect(() => script.sync()).toThrow("Constancia de Pago Plin");
    expect(sentAlerts(1)).toHaveLength(1);
    expect(() => script.sync()).not.toThrow();
  });
});
