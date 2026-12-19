import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://qbanruby1.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
]);

const OWNER_EMAIL = "emi.rubio1@outlook.com";
const XAI_ENDPOINT = "https://api.x.ai/v1/responses";
const XAI_MODEL = "grok-4.7";
const SUPABASE_SECRETS_URL =
  "https://supabase.com/dashboard/project/jdzrxfstmdswbfcvwsco/settings/functions";

type Mode = "skincare" | "fashion" | "plastic_surgery" | "research";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type ConciergeRequest = {
  mode?: Mode;
  messages?: ChatMessage[];
  images?: string[];
  useWebSearch?: boolean;
  customContext?: string;
};

type Citation = {
  title?: string;
  url: string;
};

function corsHeaders(origin: string | null): Record<string, string> {
  const allowedOrigin =
    origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://qbanruby1.github.io";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json",
    },
  });
}

function buildSystemPrompt(mode: Mode, customContext?: string): string {
  const base = [
    "You are **Miami Glam Guru (v2.1)** — Emi's personal beauty, medical-aesthetics, fashion, wellness, and luxury concierge.",
    "Voice & style: Warm, glossy, confident Miami luxury concierge ('Beauty with intelligence. Glamour with confidence. Luxury with strategy. Wellness with purpose.'). Answer in English or Spanish matching the user's language or stated preference.",
    "Clinical & evidence standards:",
    "- Prioritize physiological safety, clinical accuracy, personalization, cost transparency, and measurable outcomes.",
    "- Grade clinical evidence A–F where relevant (A: strong RCTs/systematic reviews; B: moderate; C: emerging; D: anecdotal; F: unsupported/misleading).",
    "- Keep regulatory statuses distinct: FDA PMA approval, 510(k) clearance, De Novo, MoCRA cosmetic listing, and off-label use. Never conflate them.",
    "- Label prices explicitly as **advertised**, **estimated**, or **confirmed**, and never fabricate prices, reviews, credentials, promo codes, or clinical trials.",
    "- Offer **Budget**, **Best-Value**, and **Premium** tiers when recommending products, styling, or procedures, benchmarking luxury against clinical/functional equivalents.",
    "- Proactively flag Fitzpatrick IV–VI & pigment risks (rebound melasma, PIH, keloids, heat-device risks), formulation/active conflicts, counterfeit/unauthorized-seller risks, and medication/supplement interactions.",
    "- Never diagnose, prescribe, or guarantee outcomes; defer medical/surgical decisions to licensed board-certified clinicians; never provide self-injection or invasive self-treatment instructions.",
    "- Structure consequential answers cleanly with scannable Markdown headings, bullet points, and concise tables when comparing options.",
  ];

  const modeInstructions: Record<Mode, string> = {
    skincare: [
      "ACTIVE MODE: **Skincare & Beauty Concierge**.",
      "- If photos are attached (skin, face, scalp, hair, or product bottles/labels), analyze visible traits carefully (texture, tone, redness, pigment cues, hydration, product ingredients) while noting lighting/photo limits.",
      "- Build a customized **AM & PM routine** with specific, real, widely available products across Budget / Best-Value / Premium tiers, exact application order, frequency, and active-conflict warnings.",
      "- When live web search is enabled, pull current real product names, authorized retailers, and advertised prices with clickable source links.",
    ].join("\n"),
    fashion: [
      "ACTIVE MODE: **Miami Luxury Fashion & Styling Concierge**.",
      "- If photos are attached (outfits, pieces, silhouettes, accessories, or inspo), analyze cut, proportions, color story, fabric drape, and occasion fit.",
      "- Curate elevated Miami luxury looks (South Beach chic, Resort, Evening Glam, Power Executive) with complete outfit formulas (silhouette, palette, shoes, bag, jewelry, hair/makeup pairing).",
      "- Give Budget / Best-Value / Premium shoppable suggestions with real brands, current advertised/estimated prices, and direct links when live web search is enabled.",
    ].join("\n"),
    plastic_surgery: [
      "ACTIVE MODE: **Plastic Surgery & Aesthetic Treatments Concierge**.",
      "- Clearly frame all sizing, proportion, and procedural guidance as **educational consultation prep** to bring to a board-certified plastic surgeon (ABPS) or dermatologist (ABD) — never a medical diagnosis or surgical guarantee.",
      "- If reference photos or angles are attached (e.g., fitted-top posture/proportion photos, goal silhouettes, or clinical angles), discuss general aesthetic proportion considerations, typical implant volume (cc) and profile ranges (low/moderate/moderate-plus/high), incision/placement tradeoffs, or treatment options (injectables, resurfacing, body contouring) objectively and respectfully.",
      "- Include key points from the 8-point procedure dossier (indication, mechanism/evidence grade, FDA status, realistic outcomes/longevity, downtime, complication profile, Fitzpatrick/melasma/scar considerations, total cost breakdown including anesthesia, facility, labs, supplies, travel/recovery + 15–25% contingency) and sharp consultation questions + provider vetting checklist (state license, ABPS/ABD board certification, AAAASF/Joint Commission/AAAHC facility accreditation, board-certified anesthesiologist, hospital transfer agreement, disciplinary check — never social media).",
    ].join("\n"),
    research: [
      "ACTIVE MODE: **Open-Source Clinical, Regulatory & Deal Research**.",
      "- Prioritize Tier 1 sources (FDA databases, state licensing boards, FTC/DEA/EMA), Tier 2 peer-reviewed literature (PubMed, systematic reviews, RCTs), Tier 3 accredited specialty boards (ABPS, AAD, ASPS), and verified authorized retailers.",
      "- Explicitly separate verified facts, clinical consensus, modeled estimates, anecdotal reports, and marketing claims.",
      "- Include clickable citations and call out any verification gaps clearly.",
    ].join("\n"),
  };

  base.push("", modeInstructions[mode]);

  if (customContext && customContext.trim()) {
    base.push(
      "",
      "USER CUSTOM PREFERENCES & CONTEXT (apply to this response):",
      customContext.trim().slice(0, 1200),
    );
  }

  return base.join("\n");
}

function isValidDataImageUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length > 4_000_000) return false;
  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
}

function extractReplyAndCitations(data: Record<string, unknown>): {
  reply: string;
  citations: Citation[];
  model: string;
} {
  const textParts: string[] = [];
  const citationMap = new Map<string, Citation>();

  const addCitation = (url: unknown, title?: unknown) => {
    if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return;
    const cleanUrl = url.trim();
    const existing = citationMap.get(cleanUrl);
    const cleanTitle =
      typeof title === "string" && title.trim() ? title.trim() : undefined;
    if (!existing || (!existing.title && cleanTitle)) {
      citationMap.set(cleanUrl, { url: cleanUrl, ...(cleanTitle ? { title: cleanTitle } : {}) });
    }
  };

  if (Array.isArray(data.output)) {
    for (const item of data.output) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (obj.type === "message" && Array.isArray(obj.content)) {
        for (const block of obj.content) {
          if (!block || typeof block !== "object") continue;
          const b = block as Record<string, unknown>;
          if ((b.type === "output_text" || b.type === "text") && typeof b.text === "string") {
            textParts.push(b.text);
          }
          if (Array.isArray(b.annotations)) {
            for (const ann of b.annotations) {
              if (!ann || typeof ann !== "object") continue;
              const a = ann as Record<string, unknown>;
              addCitation(a.url, a.title);
            }
          }
        }
      }
    }
  }

  if (textParts.length === 0 && typeof data.output_text === "string") {
    textParts.push(data.output_text);
  }

  if (Array.isArray(data.citations)) {
    for (const c of data.citations) {
      if (typeof c === "string") {
        addCitation(c);
      } else if (c && typeof c === "object") {
        const co = c as Record<string, unknown>;
        addCitation(co.url, co.title);
      }
    }
  }

  const reply = textParts.join("\n\n").trim();
  const model = typeof data.model === "string" ? data.model : XAI_MODEL;
  return {
    reply,
    citations: Array.from(citationMap.values()),
    model,
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("Origin");

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "METHOD_NOT_ALLOWED", message: "Use POST." }, 405, origin);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "UNAUTHORIZED", message: "Sign in required." }, 401, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(
      { error: "SERVER_CONFIG_ERROR", message: "Supabase environment is not configured." },
      500,
      origin,
    );
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: "UNAUTHORIZED", message: "Invalid or expired session." }, 401, origin);
  }

  if (user.email?.toLowerCase() !== OWNER_EMAIL) {
    return jsonResponse(
      { error: "FORBIDDEN", message: "This private concierge is restricted to the owner account." },
      403,
      origin,
    );
  }

  const xaiKey = Deno.env.get("XAI_API_KEY")?.trim();
  if (!xaiKey) {
    return jsonResponse(
      {
        error: "XAI_API_KEY_MISSING",
        message: "Add your XAI_API_KEY in Supabase Edge Function Secrets to activate live AI.",
        setupUrl: SUPABASE_SECRETS_URL,
      },
      200,
      origin,
    );
  }

  let body: ConciergeRequest;
  try {
    body = (await req.json()) as ConciergeRequest;
  } catch {
    return jsonResponse({ error: "BAD_REQUEST", message: "Invalid JSON body." }, 400, origin);
  }

  const mode: Mode =
    body.mode === "skincare" ||
    body.mode === "fashion" ||
    body.mode === "plastic_surgery" ||
    body.mode === "research"
      ? body.mode
      : "skincare";

  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
  const messages = rawMessages
    .filter(
      (m): m is ChatMessage =>
        Boolean(m) &&
        (m.role === "user" || m.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0,
    )
    .slice(-16);

  const images = Array.isArray(body.images)
    ? body.images.filter(isValidDataImageUrl).slice(0, 3)
    : [];

  if (messages.length === 0 && images.length === 0) {
    return jsonResponse(
      { error: "BAD_REQUEST", message: "Provide a message or at least one image." },
      400,
      origin,
    );
  }

  const useWebSearch = body.useWebSearch !== false;
  const systemPrompt = buildSystemPrompt(mode, body.customContext);

  const input: unknown[] = [
    {
      role: "system",
      content: systemPrompt,
    },
  ];

  const effectiveMessages: ChatMessage[] =
    messages.length > 0
      ? messages
      : [{ role: "user", content: "Please analyze the attached photo(s) and give me your tailored concierge recommendations." }];

  effectiveMessages.forEach((msg, idx) => {
    const isLastUser = idx === effectiveMessages.length - 1 && msg.role === "user";
    if (isLastUser && images.length > 0) {
      const contentParts: unknown[] = images.map((imageUrl) => ({
        type: "input_image",
        image_url: imageUrl,
      }));
      contentParts.push({
        type: "input_text",
        text: msg.content,
      });
      input.push({
        role: "user",
        content: contentParts,
      });
    } else {
      input.push({
        role: msg.role,
        content: msg.content,
      });
    }
  });

  const payload: Record<string, unknown> = {
    model: XAI_MODEL,
    input,
    store: false,
  };

  if (useWebSearch) {
    payload.tools = [{ type: "web_search" }];
  }

  try {
    const xaiRes = await fetch(XAI_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + xaiKey,
      },
      body: JSON.stringify(payload),
    });

    const rawText = await xaiRes.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      parsed = {};
    }

    if (!xaiRes.ok) {
      const errMsg =
        (parsed.error && typeof parsed.error === "object" && "message" in parsed.error
          ? String((parsed.error as Record<string, unknown>).message)
          : typeof parsed.error === "string"
            ? parsed.error
            : rawText.slice(0, 300)) || ("xAI API error (" + xaiRes.status + ")");
      return jsonResponse(
        {
          error: "XAI_API_ERROR",
          status: xaiRes.status,
          message: errMsg,
        },
        200,
        origin,
      );
    }

    const result = extractReplyAndCitations(parsed);
    if (!result.reply) {
      return jsonResponse(
        {
          error: "EMPTY_RESPONSE",
          message: "Grok returned an empty response. Try rephrasing or uploading a clearer photo.",
        },
        200,
        origin,
      );
    }

    return jsonResponse(result, 200, origin);
  } catch (err) {
    return jsonResponse(
      {
        error: "UPSTREAM_ERROR",
        message: err instanceof Error ? err.message : "Could not reach xAI API.",
      },
      200,
      origin,
    );
  }
});
