import { z } from "zod";

export const pushEndpointSchema = z.url({
  protocol: /^https$/,
  error: "El dispositivo no es válido.",
});

export const pushSubscriptionSchema = z.object({
  endpoint: pushEndpointSchema,
  keys: z.object({
    p256dh: z.string().min(1, "El dispositivo no es válido."),
    auth: z.string().min(1, "El dispositivo no es válido."),
  }),
});

export type PushSubscriptionValues = z.infer<typeof pushSubscriptionSchema>;
