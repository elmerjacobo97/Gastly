export type PushMessage = {
  title: string;
  body: string;
  path: string;
  tag: string;
};

// Endpoints come from users, so only known push services may be called.
const PUSH_SERVICE_HOSTS = [
  "push.apple.com",
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "notify.windows.com",
];

export function isKnownPushEndpoint(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, hostname, port } = new URL(endpoint);
  return (
    protocol === "https:" &&
    port === "" &&
    PUSH_SERVICE_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    )
  );
}

// Declarative Web Push format: Safari 18.4+ can show it without the service
// worker, and older browsers read the same JSON from `sw.js`.
export function buildPushPayload(message: PushMessage, appUrl: string): string {
  return JSON.stringify({
    web_push: 8030,
    notification: {
      title: message.title,
      body: message.body,
      navigate: new URL(message.path, appUrl).href,
      tag: message.tag,
      lang: "es-PE",
    },
  });
}
