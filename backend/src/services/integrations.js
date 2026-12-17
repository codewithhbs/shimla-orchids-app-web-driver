import crypto from "node:crypto";
import { queues } from "../queues/index.js";
import { onCacheFlush } from "./cache.js";
import { S3Client } from "@aws-sdk/client-s3";
import Razorpay from "razorpay";
import nodemailer from "nodemailer";
import { Setting } from "../models/index.js";
import { logger } from "../config/logger.js";
import { redis } from "../config/redis.js";

/*
  Third-party keys managed from admin (Setting "integrations.<name>", never public).
  .env values are fallbacks, so old deployments keep working.
  Cached 30s per process (API + worker), cleared locally on save.
*/
const e = process.env;
export const INTEGRATIONS = {
  razorpay: {
    secrets: ["keySecret", "webhookSecret"],
    defaults: () => ({
      enabled: true,
      mode: "test",
      keyId: e.RAZORPAY_KEY_ID || "",
      keySecret: e.RAZORPAY_KEY_SECRET || "",
      webhookSecret: e.RAZORPAY_WEBHOOK_SECRET || "",
      businessName: "Shimla Orchards",
      themeColor: "#1f5a2e",
    }),
  },
  r2: {
    secrets: ["secretAccessKey"],
    defaults: () => ({
      accountId: "",
      endpoint: e.R2_ENDPOINT || "",
      accessKeyId: e.R2_ACCESS_KEY_ID || "",
      secretAccessKey: e.R2_SECRET_ACCESS_KEY || "",
      publicBucket: e.R2_PUBLIC_BUCKET || "",
      privateBucket: e.R2_PRIVATE_BUCKET || e.R2_PUBLIC_BUCKET || "",
      publicUrl: e.R2_PUBLIC_URL || "",
      signedUrlExpires: Number(e.R2_SIGNED_URL_EXPIRES || 300),
    }),
  },
  smtp: {
    secrets: ["pass"],
    defaults: () => ({
      enabled: Boolean(e.SMTP_HOST),
      host: e.SMTP_HOST || "",
      port: Number(e.SMTP_PORT || 587),
      secure: e.SMTP_SECURE === "true",
      user: e.SMTP_USER || "",
      pass: e.SMTP_PASS || "",
      fromName: e.SMTP_FROM_NAME || "Shimla Orchards",
      fromEmail: e.SMTP_FROM_EMAIL || "",
      notifyEmail: "",
    }),
  },
  whatsapp: {
    secrets: ["accessToken"],
    defaults: () => ({
      enabled: false,
      apiVersion: "v21.0",
      phoneNumberId: e.WA_PHONE_NUMBER_ID || "",
      businessAccountId: e.WA_BUSINESS_ACCOUNT_ID || "",
      accessToken: e.WA_ACCESS_TOKEN || "",
      otpTemplate: "otp_verify",
      otpLanguage: "en",
      otpCopyButton: true,
    }),
  },
  hoverchat: {
    secrets: ["apiKey", "apiSecret"],
    defaults: () => ({
      enabled: Boolean(e.HOVERCHAT_API_KEY),
      baseUrl: e.HOVERCHAT_BASE_URL || "https://hoverchat.hovermessage.com",
      apiKey: e.HOVERCHAT_API_KEY || "",
      apiSecret: e.HOVERCHAT_API_SECRET || "",
      channelId: e.HOVERCHAT_CHANNEL_ID || "",
      otpTemplate: "otp_verify",
      otpLanguage: "en_US",
      otpCopyButton: false,
      sendPath: "/api/v1/messages/send", // confirm against HoverChat API docs
    }),
  },
  sms: {
    secrets: ["authKey"],
    defaults: () => ({
      provider: "msg91",
      authKey: e.MSG91_AUTH_KEY || "",
      templateId: e.MSG91_TEMPLATE_ID || "",
      otpChannel: "hoverchat",
    }), // hoverchat | sms | whatsapp | both
  },
};
export const NAMES = Object.keys(INTEGRATIONS);
const keyOf = (name) => `integrations.${name}`;
const cache = new Map();
onCacheFlush(() => {
  cache.clear();
  clients.clear();
});
const clean = (o) =>
  Object.fromEntries(
    Object.entries(o || {}).filter(([, v]) => v !== "" && v != null),
  );

export async function getIntegration(name) {
  const def = INTEGRATIONS[name];
  if (!def) throw new Error(`Unknown integration ${name}`);
  const hit = cache.get(name);
  if (hit && hit.at > Date.now() - 30000) return hit.value;
  const row = await Setting.findOne({ key: keyOf(name), store: null }).lean();
  const value = { ...def.defaults(), ...clean(row?.value) };
  if (name === "r2" && value.accountId && !row?.value?.endpoint)
    value.endpoint = `https://${value.accountId}.r2.cloudflarestorage.com`;
  cache.set(name, { at: Date.now(), value });
  return value;
}

const mask = (s) => (s ? `${s.slice(0, 4)}••••••${s.slice(-4)}` : "");
// for admin: secrets masked + has<Secret> flags
export async function getIntegrationMasked(name) {
  const v = await getIntegration(name);
  const out = { ...v };
  for (const s of INTEGRATIONS[name].secrets) {
    out[s] = mask(v[s]);
    out[`has_${s}`] = Boolean(v[s]);
  }
  return out;
}

export async function saveIntegration(name, body, userId) {
  const row = await Setting.findOne({ key: keyOf(name), store: null }).lean();
  const value = { ...(row?.value || {}), ...body };
  for (const s of INTEGRATIONS[name].secrets) {
    if (body[`clear_${s}`]) value[s] = "";
    else if (!body[s] || String(body[s]).includes("••"))
      value[s] = row?.value?.[s] || "";
    delete value[`clear_${s}`];
  }
  await Setting.findOneAndUpdate(
    { key: keyOf(name), store: null },
    { value, group: "app", isPublic: false, updatedBy: userId },
    { upsert: true, runValidators: true },
  );
  cache.delete(name);
  clients.clear();
  if (name === "razorpay") await redis.del("cache:site-config").catch(() => {});
  return getIntegrationMasked(name);
}

/* ---------- Clients (rebuilt when keys change) ---------- */
const clients = new Map();
const sig = (o) =>
  crypto.createHash("sha1").update(JSON.stringify(o)).digest("hex");
function memo(kind, cfg, make) {
  const k = `${kind}:${sig(cfg)}`;
  if (!clients.has(k)) clients.set(k, make());
  return clients.get(k);
}

export async function razorpay() {
  const c = await getIntegration("razorpay");
  if (!c.keyId || !c.keySecret)
    throw Object.assign(new Error("Razorpay keys not configured"), {
      statusCode: 503,
    });
  return memo(
    "rzp",
    [c.keyId, c.keySecret],
    () => new Razorpay({ key_id: c.keyId, key_secret: c.keySecret }),
  );
}

export async function getR2() {
  const cfg = await getIntegration("r2");
  const client = memo(
    "r2",
    [cfg.endpoint, cfg.accessKeyId, cfg.secretAccessKey],
    () =>
      new S3Client({
        region: "auto",
        endpoint: cfg.endpoint || undefined,
        credentials: {
          accessKeyId: cfg.accessKeyId || "",
          secretAccessKey: cfg.secretAccessKey || "",
        },
        requestChecksumCalculation: "WHEN_REQUIRED",
      }),
  );
  return { client, cfg };
}

export async function mailer() {
  const c = await getIntegration("smtp");
  if (!c.enabled || !c.host) return null;
  const transport = memo(
    "smtp",
    [c.host, c.port, c.secure, c.user, c.pass],
    () =>
      nodemailer.createTransport({
        host: c.host,
        port: Number(c.port),
        secure: Boolean(c.secure),
        auth: c.user ? { user: c.user, pass: c.pass } : undefined,
        connectionTimeout: 10000,
      }),
  );
  return { transport, cfg: c };
}

export async function sendMail({ to, subject, html, text, replyTo }) {
  const m = await mailer();
  if (!m)
    throw Object.assign(new Error("SMTP not enabled"), { statusCode: 503 });
  return m.transport.sendMail({
    from: `"${m.cfg.fromName}" <${m.cfg.fromEmail || m.cfg.user}>`,
    to,
    subject,
    html,
    text,
    replyTo,
  });
}

// Queued (BullMQ "email" queue, retried 5x with backoff by workers/email.worker.js). Never blocks the request.
export function sendMailSafe(opts) {
  queues.email
    .add("send", opts, {
      attempts: 5,
      backoff: { type: "exponential", delay: 30000 },
      removeOnComplete: 500,
      removeOnFail: 1000,
    })
    .catch((err) =>
      logger.error({ err: err.message, to: opts.to }, "Mail not queued"),
    );
}

/* ---------- WhatsApp Cloud API ---------- */
async function graph(c, path, init = {}) {
  const res = await fetch(
    `https://graph.facebook.com/${c.apiVersion}/${path}`,
    {
      ...init,
      headers: {
        Authorization: `Bearer ${c.accessToken}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
      signal: AbortSignal.timeout(10000),
    },
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(
      `WhatsApp ${res.status}: ${body.error?.message || "request failed"}`,
    );
  return body;
}

const waNumber = (m) => {
  const d = String(m).replace(/\D/g, "");
  return d.length === 10 ? `91${d}` : d;
};

export async function sendWhatsAppTemplate(
  to,
  template,
  language,
  params = [],
  { otpButton } = {},
) {
  const c = await getIntegration("whatsapp");
  if (!c.enabled || !c.phoneNumberId || !c.accessToken)
    throw new Error("WhatsApp not configured");
  const components = [];
  if (params.length)
    components.push({
      type: "body",
      parameters: params.map((p) => ({ type: "text", text: String(p) })),
    });
  if (otpButton)
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: String(otpButton) }],
    });
  return graph(c, `${c.phoneNumberId}/messages`, {
    method: "POST",
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: waNumber(to),
      type: "template",
      template: {
        name: template,
        language: { code: language },
        ...(components.length && { components }),
      },
    }),
  });
}

export async function sendWhatsAppOtp(mobile, otp) {
  const c = await getIntegration("whatsapp");
  if (!c.otpTemplate) throw new Error("WhatsApp OTP template not set");
  return sendWhatsAppTemplate(mobile, c.otpTemplate, c.otpLanguage, [otp], {
    otpButton: c.otpCopyButton ? otp : null,
  });
}

/* ---------- HoverChat (WhatsApp) ---------- */
async function hoverchat(c, path, init = {}) {
  const res = await fetch(`${c.baseUrl.replace(/\/$/, "")}${path}`, {
    ...init,
    headers: {
      "X-API-Key": c.apiKey,
      "X-API-Secret": c.apiSecret,
      "X-Channel-Id": c.channelId,
      "Content-Type": "application/json",
      ...init.headers,
    },
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false)
    throw new Error(
      `HoverChat ${res.status}: ${body.error?.message || body.message || body.error || "request failed"}`,
    );
  return body;
}

async function hoverchatConfig() {
  const c = await getIntegration("hoverchat");
  if (!c.enabled || !c.apiKey || !c.apiSecret || !c.channelId)
    throw new Error("HoverChat not configured");
  return c;
}

export async function listHoverchatTemplates(status = "APPROVED") {
  const c = await hoverchatConfig();
  return hoverchat(c, `/api/v1/templates?status=${encodeURIComponent(status)}`);
}

export async function sendHoverchatOtp(mobile, otp) {
  const c = await hoverchatConfig();
  const components = [
    { type: "body", parameters: [{ type: "text", text: String(otp) }] },
  ];
  if (c.otpCopyButton)
    components.push({
      type: "button",
      sub_type: "url",
      index: "0",
      parameters: [{ type: "text", text: String(otp) }],
    });
  return hoverchat(c, c.sendPath || "/api/v1/messages/send", {
    method: "POST",
    body: JSON.stringify({
      to: waNumber(mobile),
      type: "template",
      template: {
        name: c.otpTemplate || "otp_verify",
        language: { code: c.otpLanguage || "en_US" },
        components,
      },
    }),
  });
}

export async function sendSmsOtp(mobile, otp) {
  const c = await getIntegration("sms");
  if (!c.authKey || !c.templateId) throw new Error("MSG91 not configured");
  const params = new URLSearchParams({
    template_id: c.templateId,
    mobile: `91${mobile}`,
    otp,
  });
  const res = await fetch(`https://control.msg91.com/api/v5/otp?${params}`, {
    method: "POST",
    headers: { authkey: c.authKey, "content-type": "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.type !== "success")
    throw new Error(`MSG91 failed: ${res.status} ${body.message || ""}`);
  return body;
}

// OTP via channel chosen in admin
export async function deliverOtp(mobile, otp) {
  const { otpChannel } = await getIntegration("sms");
  if (otpChannel === "hoverchat") return sendHoverchatOtp(mobile, otp);
  if (otpChannel === "whatsapp") return sendWhatsAppOtp(mobile, otp);
  if (otpChannel === "both") {
    const r = await Promise.allSettled([
      sendSmsOtp(mobile, otp),
      sendWhatsAppOtp(mobile, otp),
    ]);
    if (r.every((x) => x.status === "rejected"))
      throw new Error(r.map((x) => x.reason.message).join(" | "));
    return r;
  }
  return sendSmsOtp(mobile, otp);
}

/* ---------- Admin tests ---------- */
export async function testIntegration(name, { to } = {}) {
  const t = Date.now();
  const done = (data) => ({ ok: true, ms: Date.now() - t, ...data });
  if (name === "razorpay") {
    const r = await (await razorpay()).orders.all({ count: 1 });
    return done({
      message: `Connected (${(await getIntegration("razorpay")).keyId.startsWith("rzp_live") ? "LIVE" : "TEST"} mode). ${r.count ?? r.items?.length ?? 0} recent order(s) visible.`,
    });
  }
  if (name === "r2") {
    const { PutObjectCommand, DeleteObjectCommand, HeadBucketCommand } =
      await import("@aws-sdk/client-s3");
    const { client, cfg } = await getR2();
    if (!cfg.publicBucket) throw new Error("Public bucket not set");
    const key = `healthcheck/${Date.now()}.txt`;
    await client.send(
      new PutObjectCommand({
        Bucket: cfg.publicBucket,
        Key: key,
        Body: "ok",
        ContentType: "text/plain",
      }),
    );
    await client.send(
      new DeleteObjectCommand({ Bucket: cfg.publicBucket, Key: key }),
    );
    if (cfg.privateBucket)
      await client.send(new HeadBucketCommand({ Bucket: cfg.privateBucket }));
    return done({
      message: `Upload + delete OK on ${cfg.publicBucket}${cfg.privateBucket ? `, private bucket ${cfg.privateBucket} reachable` : ""}`,
    });
  }
  if (name === "smtp") {
    const m = await mailer();
    if (!m) throw new Error("Enable SMTP and set host first");
    await m.transport.verify();
    if (to)
      await sendMail({
        to,
        subject: "Test email from Shimla Orchards admin",
        html: "<p>SMTP is working ✅</p>",
        text: "SMTP is working",
      });
    return done({
      message: to ? `Login OK, test mail sent to ${to}` : "SMTP login OK",
    });
  }
  if (name === "whatsapp") {
    const c = await getIntegration("whatsapp");
    if (!c.phoneNumberId || !c.accessToken)
      throw new Error("Phone number ID and access token required");
    const info = await graph(
      c,
      `${c.phoneNumberId}?fields=display_phone_number,verified_name,quality_rating`,
    );
    if (to) await sendWhatsAppTemplate(to, "hello_world", "en_US");
    return done({
      message: `${info.verified_name || "Number"} (${info.display_phone_number}) · quality ${info.quality_rating || "—"}${to ? ` · hello_world sent to ${to}` : ""}`,
    });
  }
  if (name === "hoverchat") {
    const r = await listHoverchatTemplates("APPROVED");
    const names = (r.data || []).map((t) => t.name);
    const t = (await getIntegration("hoverchat")).otpTemplate;
    if (to) await sendHoverchatOtp(to, "123456");
    return done({
      message: `Connected. ${names.length} approved template(s)${names.includes(t) ? `, "${t}" found` : `, WARNING: "${t}" not approved/found`}${to ? ` · test OTP sent to ${to}` : ""}`,
    });
  }
  if (name === "sms") {
    if (!to) throw new Error("Enter a mobile number to receive test OTP");
    await deliverOtp(to, "123456");
    return done({ message: `Test OTP 123456 sent to ${to}` });
  }
  throw new Error("Unknown integration");
}
