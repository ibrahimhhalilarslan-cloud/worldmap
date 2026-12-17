import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const PROJECT_URL = Deno.env.get("SUPABASE_URL")!;
const PUBLISHABLE_KEYS = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
const LEGACY_PUBLISHABLE = Deno.env.get("SUPABASE_ANON_KEY");
const SECRET_KEYS = Deno.env.get("SUPABASE_SECRET_KEYS");
const LEGACY_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

function keyFromEnv(raw: string | undefined, legacy?: string): string {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.default) return parsed.default;
    } catch {
      // Ignore malformed optional key map and try the legacy variable.
    }
  }
  return legacy || "";
}
const PUBLISHABLE_KEY = keyFromEnv(PUBLISHABLE_KEYS, LEGACY_PUBLISHABLE);
const SERVICE_KEY = keyFromEnv(SECRET_KEYS, LEGACY_SERVICE);

const allowedOrigins = new Set([
  "https://ibrahimhhalilarslan-cloud.github.io",
  "http://localhost:3000",
  "http://127.0.0.1:5500",
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && allowedOrigins.has(origin) ? origin : "https://ibrahimhhalilarslan-cloud.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
}

function response(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(origin) });
}

function b64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromB64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function hmac(value: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(SERVICE_KEY),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

async function makeChallenge(): Promise<string> {
  const random = new Uint8Array(24);
  crypto.getRandomValues(random);
  const payload = b64url(new TextEncoder().encode(`${Date.now() + 5 * 60 * 1000}.${b64url(random)}`));
  const signature = b64url(await hmac(payload));
  return `${payload}.${signature}`;
}

async function verifyChallenge(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  let expected: Uint8Array;
  let decoded: string;
  try {
    expected = await hmac(payload);
    decoded = new TextDecoder().decode(fromB64url(payload));
  } catch {
    return false;
  }
  const supplied = fromB64url(signature);
  if (expected.length !== supplied.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected[i] ^ supplied[i];
  if (diff !== 0) return false;
  const expiry = Number(decoded.split(".")[0]);
  return Number.isFinite(expiry) && expiry > Date.now() && expiry < Date.now() + 6 * 60 * 1000;
}

async function validProof(token: string, nonce: string): Promise<boolean> {
  if (!/^\d{1,12}$/.test(nonce)) return false;
  const digest = new Uint8Array(await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${token}:${nonce}`),
  ));
  // 16 leading zero bits: a modest proof-of-work for browsers, costly to spam at scale.
  return digest[0] === 0 && digest[1] === 0;
}

function clientIp(req: Request): string {
  return req.headers.get("cf-connecting-ip")?.trim()
    || req.headers.get("x-real-ip")?.trim()
    || "";
}

async function rpc(name: string, args: Record<string, unknown>): Promise<{ok: boolean; data: unknown; error?: string}> {
  const result = await fetch(`${PROJECT_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      "apikey": SERVICE_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const text = await result.text();
  if (!result.ok) return { ok: false, data: null, error: text.slice(0, 400) };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: true, data: text };
  }
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(origin) });
  if (origin && !allowedOrigins.has(origin)) return response({ error: "Origin not allowed" }, 403, origin);

  if (!PROJECT_URL || !PUBLISHABLE_KEY || !SERVICE_KEY) {
    console.error("Reservation protection is missing required Supabase environment keys.");
    return response({ error: "Reservation service is not configured" }, 503, origin);
  }
  if (req.headers.get("apikey") !== PUBLISHABLE_KEY) {
    return response({ error: "Invalid public API key" }, 401, origin);
  }

  const url = new URL(req.url);
  if (req.method === "GET" && url.searchParams.get("action") === "challenge") {
    return response({ challenge: await makeChallenge(), difficulty: 16 }, 200, origin);
  }
  if (req.method !== "POST") return response({ error: "Method not allowed" }, 405, origin);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return response({ error: "Invalid request body" }, 400, origin);
  }

  const challenge = typeof body.challenge === "string" ? body.challenge : "";
  const nonce = typeof body.nonce === "string" ? body.nonce : "";
  if (typeof body.website === "string" && body.website.length > 0) {
    return response({ error: "Request rejected" }, 400, origin);
  }
  if (!await verifyChallenge(challenge) || !await validProof(challenge, nonce)) {
    return response({ error: "Bot protection check failed. Please try again." }, 400, origin);
  }

  const ip = clientIp(req);
  if (!ip || ip.length > 100) return response({ error: "Client network could not be verified" }, 400, origin);
  const ipHashBytes = await hmac(`worldmap-ip:${ip}`);
  const ipHash = Array.from(ipHashBytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const limit = await rpc("consume_worldmap_reservation_rate_limit", { p_ip_hash: ipHash });
  if (!limit.ok || limit.data !== true) {
    return response({ error: limit.ok ? "Too many reservation attempts. Please wait and try again." : "Rate limiter unavailable" }, limit.ok ? 429 : 503, origin);
  }

  const args = {
    p_region_id: body.p_region_id,
    p_region_name: body.p_region_name,
    p_x0: body.p_x0,
    p_y0: body.p_y0,
    p_x1: body.p_x1,
    p_y1: body.p_y1,
  };
  const reserved = await rpc("reserve_pixel_block", args);
  if (!reserved.ok) {
    console.warn("Reservation rejected:", reserved.error);
    return response({ error: "This area is unavailable or the selection is invalid." }, 409, origin);
  }
  return response({ reservation_id: reserved.data }, 200, origin);
});
