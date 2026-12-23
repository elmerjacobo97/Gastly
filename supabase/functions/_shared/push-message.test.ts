import { buildPushPayload, isKnownPushEndpoint } from "./push-message.ts";

Deno.test("only known push services over https are allowed", () => {
  const allowed = [
    "https://web.push.apple.com/token",
    "https://fcm.googleapis.com/fcm/send/token",
    "https://updates.push.services.mozilla.com/wpush/v2/token",
  ];
  const rejected = [
    "http://web.push.apple.com/token",
    "https://web.push.apple.com:8443/token",
    "https://push.apple.com.evil.com/token",
    "https://evilpush.apple.com.co/token",
    "https://notpush.services.mozilla.com/token",
    "https://localhost/token",
    "not a url",
  ];
  for (const endpoint of allowed) {
    if (!isKnownPushEndpoint(endpoint)) throw new Error(`Allow ${endpoint}`);
  }
  for (const endpoint of rejected) {
    if (isKnownPushEndpoint(endpoint)) throw new Error(`Reject ${endpoint}`);
  }
});

Deno.test("payload is declarative and opens an absolute url", () => {
  const payload = JSON.parse(
    buildPushPayload(
      { title: "T", body: "B", path: "/recurring-payments", tag: "x" },
      "https://gastly.example",
    ),
  );
  if (
    payload.web_push !== 8030 ||
    payload.notification.navigate !==
      "https://gastly.example/recurring-payments"
  ) {
    throw new Error("Unexpected push payload");
  }
});
