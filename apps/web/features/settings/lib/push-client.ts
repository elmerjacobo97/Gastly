export type PushStatus =
  "loading" | "needs-install" | "unsupported" | "blocked" | "off" | "on";

const SERVICE_WORKER_URL = "/sw.js";

export function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function isAppleMobile() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    // iPadOS identifies itself as a Mac.
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

async function getBrowserSubscription() {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function getPushStatus(
  registeredEndpoints: string[],
): Promise<PushStatus> {
  const isSupported =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  if (!isSupported) {
    const isInstalled = window.matchMedia("(display-mode: standalone)").matches;
    return isAppleMobile() && !isInstalled ? "needs-install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";

  const subscription = await getBrowserSubscription();
  return subscription && registeredEndpoints.includes(subscription.endpoint)
    ? "on"
    : "off";
}

// Returns null when the user does not grant the permission.
export async function subscribeBrowser(publicKey: string) {
  // iOS only shows the prompt right after the tap, so nothing can be awaited before.
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return null;

  await navigator.serviceWorker.register(SERVICE_WORKER_URL, {
    scope: "/",
    updateViaCache: "none",
  });
  const registration = await navigator.serviceWorker.ready;
  // A leftover subscription may belong to another account on this device.
  const previous = await registration.pushManager.getSubscription();
  await previous?.unsubscribe();

  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: decodeBase64Url(publicKey),
  });
}

// Returns the endpoint that stopped receiving notifications.
export async function unsubscribeBrowser() {
  const subscription = await getBrowserSubscription();
  await subscription?.unsubscribe();
  return subscription?.endpoint ?? null;
}
