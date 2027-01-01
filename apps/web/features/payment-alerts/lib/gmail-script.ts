const SCRIPT_PATH = "/integrations/gmail-payment-alerts.gs";
const MANIFEST_PATH = "/integrations/appsscript.json";

export type GmailScriptFiles = { code: string; manifest: string };

export function fillGmailScript(
  template: string,
  { endpoint, token }: { endpoint: string; token: string },
): string {
  return template
    .replace("__ENDPOINT__", () => endpoint)
    .replace("__TOKEN__", () => token);
}

async function fetchText(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("No se pudo cargar el script.");
  return response.text();
}

export async function loadGmailScriptTemplate(): Promise<GmailScriptFiles> {
  const [code, manifest] = await Promise.all([
    fetchText(SCRIPT_PATH),
    fetchText(MANIFEST_PATH),
  ]);
  return { code, manifest };
}
