require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const customers = require("./data/customers");

const {
  applyRiskToCustomer,
  calculateDashboardMetrics
} = require("./data/services/riskEngine");

const app = express();

const PORT = Number(process.env.PORT || 3000);

const PUBLIC_DIR = path.join(
  __dirname,
  "data",
  "services",
  "public"
);

const interventions = [];
const alerts = [];

const AI_MODE = String(
  process.env.AI_MODE || "auto"
).toLowerCase();

const hasGroqKey = Boolean(
  String(process.env.GROQ_API_KEY || "").trim()
);

const aiRuntime = {
  configured:
    hasGroqKey && AI_MODE !== "demo",

  provider:
    hasGroqKey && AI_MODE !== "demo"
      ? "Groq"
      : "Deterministic fallback",

  fallback:
    !(hasGroqKey && AI_MODE !== "demo"),

  lastError: null,

  lastModel: null,

  lastSuccessfulAt: null
};

/* ============================================================
   MIDDLEWARE
============================================================ */

const FRONTEND_URLS = String(
  process.env.FRONTEND_URL ||
    "http://localhost:3000"
)
  .split(",")
  .map(url =>
    url.trim().replace(/\/+$/, "")
  )
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }

      if (FRONTEND_URLS.includes(origin)) {
        return callback(null, true);
      }

      return callback(
        new Error("CORS origin not allowed")
      );
    },
    credentials: true
  })
);

app.use(
  express.json({
    limit: "100kb"
  })
);

app.use(
  express.static(PUBLIC_DIR)
);

/* ============================================================
   INITIALIZE RISK
============================================================ */

customers.forEach(customer => {
  applyRiskToCustomer(customer);
});

/* ============================================================
   HELPERS
============================================================ */

const getCustomer = id =>
  customers.find(
    customer => customer.id === id
  );

function daysUntil(date) {
  if (!date) return 9999;

  const target =
    new Date(date).getTime();

  if (Number.isNaN(target)) {
    return 9999;
  }

  return Math.ceil(
    (target - Date.now()) /
      86400000
  );
}

function addAlert(
  title,
  detail,
  level = "warning"
) {
  const alert = {
    id:
      `alert-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`,

    title,
    detail,
    level,

    createdAt:
      new Date().toISOString(),

    read: false
  };

  alerts.unshift(alert);

  if (alerts.length > 20) {
    alerts.length = 20;
  }

  return alert;
}

function priorityScore(customer) {
  const risk =
    Number(
      customer.churnProbability || 0
    );

  const arr =
    Math.min(
      Number(customer.arr || 0) /
        10000,
      25
    );

  const usageDecline =
    Math.max(
      0,
      Number(
        customer.usageChangePercent || 0
      ) * -1
    );

  const support =
    Number(
      customer.unresolvedTickets || 0
    );

  const renewal =
    daysUntil(
      customer.renewalDate
    ) <= 30
      ? 10
      : 0;

  return (
    risk * 0.5 +
    arr +
    usageDecline * 0.2 +
    support * 3 +
    renewal
  );
}

function prioritizedCustomers() {
  return [...customers]
    .sort(
      (a, b) =>
        priorityScore(b) -
        priorityScore(a)
    )
    .slice(0, 12);
}

/* ============================================================
   LOCAL INTELLIGENCE
============================================================ */

function riskExplanation(customer) {
  const factors =
    Array.isArray(customer.riskFactors)
      ? customer.riskFactors.slice(
          0,
          5
        )
      : [];

  const evidence =
    factors.map(factor => {

      switch (factor.name) {

        case "usageDecline":
          return `product usage declined ${Math.abs(
            Number(
              customer.usageChangePercent || 0
            )
          )}%`;

        case "inactivity":
          return `${customer.daysSinceLastActivity} days of inactivity`;

        case "supportProblems":
          return `${customer.unresolvedTickets} unresolved support issues`;

        case "sentiment":
          return `${String(
            customer.sentiment || "unknown"
          ).replace(
            "_",
            " "
          )} sentiment`;

        case "nps":
          return `NPS declined from ${customer.previousNps} to ${customer.nps}`;

        case "featureAdoption":
          return `feature adoption is ${customer.featureAdoption}%`;

        case "renewalProximity":
          return `renewal in ${Math.max(
            0,
            daysUntil(customer.renewalDate)
          )} days`;

        case "engagement":
          return "engagement is weakening";

        default:
          return String(
            factor.name || "customer health"
          )
            .replace(
              /([A-Z])/g,
              " $1"
            )
            .toLowerCase()
            .trim();
      }
    });

  const summary =
    evidence.length
      ? `${customer.companyName} is ${String(
          customer.riskLevel || "unknown"
        )
          .replace(
            "_",
            " "
          )
          .toLowerCase()} at ${
          customer.churnProbability
        }% churn probability, driven by ${evidence.join(
          ", "
        )}.`
      : `${customer.companyName} currently has a ${
          customer.churnProbability
        }% churn probability based on its customer health signals.`;

  return {
    summary,
    factors
  };
}

function recommendations(customer) {

  const output = [];

  if (
    Number(
      customer.unresolvedTickets || 0
    ) > 0
  ) {
    output.push({
      priority: 1,
      action:
        "Escalate and resolve open support issues",
      reason:
        `${customer.unresolvedTickets} unresolved issue(s) are affecting customer confidence.`,
      expectedImpact:
        "Remove immediate blockers and rebuild trust."
    });
  } else {
    output.push({
      priority: 1,
      action:
        "Schedule an executive recovery check-in",
      reason:
        `The account is currently at ${customer.churnProbability}% churn risk.`,
      expectedImpact:
        "Align stakeholders on a recovery plan."
    });
  }

  output.push({
    priority:
      output.length + 1,
    action:
      "Run a targeted product adoption session",
    reason:
      `Feature adoption is ${customer.featureAdoption}% and usage has changed ${customer.usageChangePercent}%.`,
    expectedImpact:
      "Increase adoption of high-value workflows."
  });

  if (
    Number(
      customer.daysSinceLastActivity || 0
    ) >= 7
  ) {
    output.push({
      priority:
        output.length + 1,
      action:
        "Launch a re-engagement campaign",
      reason:
        `The account has been inactive for ${customer.daysSinceLastActivity} days.`,
      expectedImpact:
        "Restore engagement before renewal."
    });
  }

  output.push({
    priority:
      output.length + 1,
    action:
      "Confirm renewal success criteria",
    reason:
      `Renewal is currently scheduled for ${customer.renewalDate}.`,
    expectedImpact:
      "Create measurable recovery milestones."
  });

  return {
    recommendations:
      output.slice(0, 4)
  };
}

function outreach(customer) {

  return {
    subject:
      `Checking in on ${customer.companyName}`,

    body:
`Hi ${customer.companyName} team,

I wanted to reach out because we've noticed some recent changes in product engagement and want to make sure your team is getting the value you expected.

Could we schedule a short working session to review current priorities, unblock any issues, and align on your upcoming goals?

Best,
${customer.accountOwner}`
  };
}

/* ============================================================
   COPILOT LOCAL FALLBACK
============================================================ */

function copilotFallback(question) {

  const normalized =
    String(question || "")
      .toLowerCase()
      .trim();

  const metrics =
    calculateDashboardMetrics(
      customers
    );

  const priority =
    prioritizedCustomers();

  if (
    normalized.includes("revenue") &&
    normalized.includes("risk")
  ) {

    return {
      answer:
        `Probability-weighted revenue at risk is $${Number(
          metrics.revenueAtRisk || 0
        ).toLocaleString()}. The highest exposures currently include ${priority
          .slice(0, 3)
          .map(
            customer =>
              `${customer.companyName} ($${Number(
                customer.arr || 0
              ).toLocaleString()} ARR, ${
                customer.churnProbability
              }% risk)`
          )
          .join(", ")}.`
    };
  }

  if (
    normalized.includes("renew")
  ) {

    const soon =
      customers
        .filter(customer => {
          const days =
            daysUntil(
              customer.renewalDate
            );

          return (
            days >= 0 &&
            days <= 30
          );
        })
        .sort(
          (a, b) =>
            daysUntil(a.renewalDate) -
            daysUntil(b.renewalDate)
        );

    return {
      answer:
        soon.length
          ? `Accounts renewing within 30 days include ${soon
              .map(
                customer =>
                  `${customer.companyName} (${daysUntil(
                    customer.renewalDate
                  )} days, ${customer.churnProbability}% risk)`
              )
              .join(", ")}.`
          : "No accounts currently renew within the next 30 days."
    };
  }

  if (
    normalized.includes("highest") ||
    normalized.includes("risk")
  ) {

    return {
      answer:
        `Your highest-priority accounts are ${priority
          .slice(0, 3)
          .map(
            customer =>
              `${customer.companyName} (${customer.churnProbability}% risk, $${Number(
                customer.arr || 0
              ).toLocaleString()} ARR)`
          )
          .join(", ")}.`
    };
  }

  const named =
    customers.find(
      customer =>
        normalized.includes(
          customer.companyName.toLowerCase()
        ) ||
        normalized.includes(
          customer.companyName
            .split(" ")[0]
            .toLowerCase()
        )
    );

  if (named) {
    return {
      answer:
        riskExplanation(
          named
        ).summary
    };
  }

  return {
    answer:
      `I recommend contacting ${priority
        .slice(0, 3)
        .map(
          customer =>
            `${customer.companyName} (${customer.churnProbability}% risk)`
        )
        .join(", ")} first. They combine elevated churn signals, meaningful ARR, and account urgency.`
  };
}

/* ============================================================
   AI
============================================================ */

const AI_SYSTEM_PROMPT = `
You are ChurnShield AI, an enterprise customer-retention intelligence assistant.

Your job is to help Customer Success teams:

- detect churn risk early
- explain customer risk
- prioritize accounts
- estimate revenue exposure
- recommend retention actions
- create practical recovery plans

Only use information provided in the supplied customer context.

NEVER invent:
- customer facts
- ARR
- dates
- usage metrics
- ticket counts
- sentiment
- probabilities

When discussing a customer, use relevant real data.

Be concise, specific, practical and useful to a Customer Success Manager.
`;

async function aiResponse(
  operation,
  customer,
  question
) {

  const fallback =
    operation === "risk"
      ? riskExplanation(customer)
      : operation === "recommendations"
        ? recommendations(customer)
        : operation === "outreach"
          ? outreach(customer)
          : copilotFallback(question);

  const mode =
    String(
      process.env.AI_MODE || "auto"
    ).toLowerCase();

  const apiKey =
    String(
      process.env.GROQ_API_KEY || ""
    ).trim();

  if (
    !apiKey ||
    mode === "demo"
  ) {

    aiRuntime.provider =
      "Deterministic fallback";

    aiRuntime.fallback = true;

    aiRuntime.lastError =
      !apiKey
        ? "Groq is not configured"
        : null;

    return {
      ...fallback,

      ai: {
        provider:
          "Deterministic fallback",
        fallback: true
      }
    };
  }

  const instructions = {

    risk:
      `Return JSON only in this format:
{"summary":"concise evidence-based analysis","factors":[{"name":"...","evidence":"...","impact":"..."}]}`,

    recommendations:
      `Return JSON only in this format:
{"recommendations":[{"priority":1,"action":"...","reason":"...","expectedImpact":"..."}]}`,

    outreach:
      `Return JSON only in this format:
{"subject":"...","body":"..."}`,

    copilot:
      `Return JSON only in this format:
{"answer":"concise evidence-based answer"}`
  };

  /*
   * IMPORTANT:
   * Copilot must stay compact enough for Groq's token-per-minute
   * input limit. The previous implementation serialized all
   * 50 customers plus their riskFactors, dashboard metrics and
   * priority data, which could exceed the 8k TPM limit even for
   * a tiny question such as "hello".
   */
  let context;

  if (
    operation === "copilot"
  ) {

    const metrics =
      calculateDashboardMetrics(
        customers
      );

    const topCustomers =
      prioritizedCustomers()
        .slice(0, 5)
        .map(
          item => ({
            name:
              item.companyName,

            arr:
              Number(
                item.arr || 0
              ),

            health:
              Number(
                item.healthScore || 0
              ),

            previousHealth:
              Number(
                item.previousHealthScore ||
                item.healthScore ||
                0
              ),

            churn:
              Number(
                item.churnProbability || 0
              ),

            risk:
              item.riskLevel,

            renewal:
              item.renewalDate,

            usageChange:
              Number(
                item.usageChangePercent || 0
              ),

            inactiveDays:
              Number(
                item.daysSinceLastActivity || 0
              ),

            tickets:
              Number(
                item.unresolvedTickets || 0
              ),

            sentiment:
              item.sentiment,

            featureAdoption:
              Number(
                item.featureAdoption || 0
              )
          })
        );

    context = {

      portfolio: {
        totalCustomers:
          customers.length,

        revenueAtRisk:
          Number(
            metrics.revenueAtRisk || 0
          ),

        averageHealth:
          Number(
            metrics.averageHealth || 0
          ),

        critical:
          Number(
            metrics.critical || 0
          ),

        atRisk:
          Number(
            metrics.atRisk || 0
          ),

        watch:
          Number(
            metrics.watch || 0
          ),

        healthy:
          Number(
            metrics.healthy || 0
          )
      },

      priorityCustomers:
        topCustomers
    };

  } else {

    /*
     * Keep non-Copilot operations focused on the selected
     * customer only.
     */
    context =
      customer;

  }

  const models =
    [
      process.env.GROQ_PRIMARY_MODEL,
      process.env.GROQ_FALLBACK_MODEL
    ]
      .map(model =>
        String(model || "").trim()
      )
      .filter(
        (model, index, array) =>
          model &&
          array.indexOf(model) ===
            index
      );

  if (!models.length) {

    aiRuntime.lastError =
      "No Groq model configured";

    return {
      ...fallback,

      ai: {
        provider:
          "Deterministic fallback",
        fallback: true
      }
    };
  }

  console.log(
    `[AI] ${operation} request received`
  );

  for (
    const model of models
  ) {

    try {

      console.log(
        `[AI] Provider: Groq | Mode: ${mode} | Model: ${model}`
      );

      const controller =
        new AbortController();

      const timeout =
        setTimeout(
          () =>
            controller.abort(),
          15000
        );

      /*
       * Explicitly bound serialized context and the user's
       * question. This is a second safety net against accidental
       * prompt growth.
       */
      const contextText =
        JSON.stringify(
          context
        ).slice(
          0,
          12000
        );

      const questionText =
        String(
          question || ""
        ).slice(
          0,
          2000
        );

      const response =
        await fetch(
          "https://api.groq.com/openai/v1/chat/completions",
          {
            method: "POST",

            headers: {
              Authorization:
                `Bearer ${apiKey}`,

              "Content-Type":
                "application/json"
            },

            signal:
              controller.signal,

            body: JSON.stringify({
              model,

              response_format: {
                type: "json_object"
              },

              temperature:
                0.25,

              max_tokens:
                operation ===
                "copilot"
                  ? 300
                  : 700,

              messages: [
                {
                  role:
                    "system",

                  content:
                    AI_SYSTEM_PROMPT
                },

                {
                  role:
                    "user",

                  content:
                    `${instructions[operation]}

Customer/context:
${contextText}

User question:
${questionText}`
                }
              ]
            })
          }
        );

      clearTimeout(
        timeout
      );

      if (!response.ok) {

        let detail = "";

        try {

          const errorBody =
            await response.json();

          detail =
            errorBody?.error?.message ||
            "";

        } catch {}

        throw new Error(
          `HTTP ${response.status}${detail ? ` — ${detail}` : ""}`
        );
      }

      const payload =
        await response.json();

      const raw =
        payload?.choices?.[0]
          ?.message?.content;

      if (!raw) {
        throw new Error(
          "Empty Groq response"
        );
      }

      const parsed =
        JSON.parse(raw);

      if (
        operation ===
        "recommendations" &&
        !Array.isArray(
          parsed.recommendations
        )
      ) {

        throw new Error(
          "Malformed recommendation response"
        );
      }

      if (
        operation !==
        "recommendations" &&
        !Object.values(
          parsed
        ).some(Boolean)
      ) {

        throw new Error(
          "Empty AI response"
        );
      }

      aiRuntime.provider =
        "Groq";

      aiRuntime.fallback =
        false;

      aiRuntime.lastError =
        null;

      aiRuntime.lastModel =
        model;

      aiRuntime.lastSuccessfulAt =
        new Date().toISOString();

      console.log(
        "[AI] Groq response received"
      );

      return {
        ...parsed,

        ai: {
          provider:
            "Groq",

          fallback: false,

          model
        }
      };

    } catch (error) {

      aiRuntime.lastError =
        error?.message ||
        "Groq request failed";

      console.warn(
        `[AI] Groq request failed: ${aiRuntime.lastError}`
      );

    }
  }

  aiRuntime.provider =
    "Deterministic fallback";

  aiRuntime.fallback =
    true;

  console.log(
    "[AI] Falling back to deterministic AI"
  );

  return {
    ...fallback,

    ai: {
      provider:
        "Deterministic fallback",

      fallback: true
    }
  };
}


/* ============================================================
   CHURNSHIELD AUTHENTICATION
   Google Workspace OAuth + Judge Demo Login
============================================================ */

const crypto = require("crypto");

let googleAuthLibrary = null;

try {
  googleAuthLibrary = require("google-auth-library");
} catch {
  googleAuthLibrary = null;
}

const GOOGLE_CLIENT_ID =
  String(
    process.env.GOOGLE_CLIENT_ID || ""
  ).trim();

const GOOGLE_CLIENT_SECRET =
  String(
    process.env.GOOGLE_CLIENT_SECRET || ""
  ).trim();

const GOOGLE_HOSTED_DOMAIN =
  String(
    process.env.GOOGLE_HOSTED_DOMAIN || ""
  )
    .trim()
    .toLowerCase();

const APP_BASE_URL =
  String(
    process.env.APP_BASE_URL ||
      `http://localhost:${PORT}`
  )
    .trim()
    .replace(/\/+$/, "");

const GOOGLE_REDIRECT_URI =
  String(
    process.env.GOOGLE_REDIRECT_URI ||
      `${APP_BASE_URL}/auth/google/callback`
  )
    .trim();

const AUTH_COOKIE = "churnshield_session";

const authSessions = new Map();
const oauthStates = new Map();

const DEMO_USER = {
  id: "demo-csm-001",
  name: "CS Manager",
  email: "demo@churnshield.local",
  role: "Customer Success Manager",
  workspace: "ChurnShield Demo Workspace",
  provider: "Demo"
};

let googleOAuthClient = null;

if (
  googleAuthLibrary?.OAuth2Client &&
  GOOGLE_CLIENT_ID &&
  GOOGLE_CLIENT_SECRET
) {
  googleOAuthClient =
    new googleAuthLibrary.OAuth2Client(
      GOOGLE_CLIENT_ID,
      GOOGLE_CLIENT_SECRET,
      GOOGLE_REDIRECT_URI
    );
}

function parseCookies(req) {
  const header =
    String(req.headers.cookie || "");

  const cookies = {};

  header
    .split(";")
    .map(part => part.trim())
    .filter(Boolean)
    .forEach(part => {
      const equals =
        part.indexOf("=");

      if (equals < 0) return;

      const key =
        part.slice(0, equals);

      const value =
        part.slice(equals + 1);

      try {
        cookies[key] =
          decodeURIComponent(value);
      } catch {
        cookies[key] =
          value;
      }
    });

  return cookies;
}

function getAuthSessionToken(req) {
  return (
    parseCookies(req)[AUTH_COOKIE] ||
    ""
  );
}

function getAuthUser(req) {
  const token =
    getAuthSessionToken(req);

  return (
    authSessions.get(token)?.user ||
    null
  );
}

function setAuthCookie(res, token) {
  const isProduction =
    String(
      process.env.APP_BASE_URL || ""
    )
      .trim()
      .startsWith("https://");

  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE}=${encodeURIComponent(
      token
    )}; Path=/; HttpOnly; SameSite=${
      isProduction ? "None" : "Lax"
    }; Max-Age=86400${
      isProduction
        ? "; Secure"
        : ""
    }`
  );
}

function clearAuthCookie(res) {
  const isProduction =
    String(
      process.env.APP_BASE_URL || ""
    )
      .trim()
      .startsWith("https://");

  res.setHeader(
    "Set-Cookie",
    `${AUTH_COOKIE}=; Path=/; HttpOnly; SameSite=${
      isProduction ? "None" : "Lax"
    }; Max-Age=0${
      isProduction
        ? "; Secure"
        : ""
    }`
  );
}

function createAuthSession(user) {
  const token =
    crypto.randomBytes(32).toString("hex");

  authSessions.set(
    token,
    {
      user,
      createdAt: Date.now()
    }
  );

  return token;
}

function validateGoogleWorkspaceUser(payload) {
  if (!payload) {
    return {
      allowed: false,
      reason:
        "Google did not return account information."
    };
  }

  const email =
    String(payload.email || "")
      .trim()
      .toLowerCase();

  const verified =
    payload.email_verified === true ||
    payload.email_verified === "true";

  if (!email || !verified) {
    return {
      allowed: false,
      reason:
        "The Google account email is not verified."
    };
  }

  /*
   * When an organization domain is configured, require
   * Google's hosted-domain claim or an exact email domain.
   */
  if (GOOGLE_HOSTED_DOMAIN) {
    const emailDomain =
      email.split("@").pop() || "";

    const hostedDomain =
      String(payload.hd || "")
        .trim()
        .toLowerCase();

    if (
      hostedDomain !== GOOGLE_HOSTED_DOMAIN &&
      emailDomain !== GOOGLE_HOSTED_DOMAIN
    ) {
      return {
        allowed: false,
        reason:
          "This Google account is outside the allowed organization."
      };
    }
  }

  return {
    allowed: true,
    email
  };
}

/* ------------------------------------------------------------
   Google OAuth start
------------------------------------------------------------ */

app.get(
  "/auth/google",
  (req, res) => {

    if (!googleOAuthClient) {
      return res
        .status(503)
        .send(`
          <h2>Google Workspace login is not configured.</h2>
          <p>Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.</p>
        `);
    }

    const state =
      crypto.randomBytes(24).toString("hex");

    oauthStates.set(
      state,
      Date.now()
    );

    const authorizationUrl =
      googleOAuthClient.generateAuthUrl({
        access_type: "online",
        scope: [
          "openid",
          "email",
          "profile"
        ],
        include_granted_scopes: true,
        prompt: "select_account",
        state,
        hd:
          GOOGLE_HOSTED_DOMAIN ||
          undefined
      });

    res.redirect(
      authorizationUrl
    );
  }
);

/* ------------------------------------------------------------
   Google OAuth callback
------------------------------------------------------------ */

app.get(
  "/auth/google/callback",
  async (req, res) => {

    try {

      const code =
        String(
          req.query?.code || ""
        ).trim();

      const state =
        String(
          req.query?.state || ""
        ).trim();

      const createdAt =
        oauthStates.get(state);

      oauthStates.delete(state);

      if (
        !code ||
        !state ||
        !createdAt ||
        Date.now() -
          createdAt >
          10 * 60 * 1000
      ) {
        return res
          .status(400)
          .send(
            "Invalid or expired Google sign-in request."
          );
      }

      if (!googleOAuthClient) {
        return res
          .status(503)
          .send(
            "Google Workspace login is not configured."
          );
      }

      const { tokens } =
        await googleOAuthClient.getToken(
          code
        );

      if (!tokens.id_token) {
        throw new Error(
          "Google did not return an ID token."
        );
      }

      const ticket =
        await googleOAuthClient.verifyIdToken({
          idToken:
            tokens.id_token,
          audience:
            GOOGLE_CLIENT_ID
        });

      const payload =
        ticket.getPayload();

      const validation =
        validateGoogleWorkspaceUser(
          payload
        );

      if (!validation.allowed) {
        return res
          .status(403)
          .send(`
            <h2>Organization access denied</h2>
            <p>${validation.reason}</p>
            <p>Please use your organization's Google Workspace account or choose Demo Login.</p>
          `);
      }

      const user = {
        id:
          payload.sub,
        name:
          payload.name ||
          payload.given_name ||
          "Google User",
        email:
          validation.email,
        picture:
          payload.picture || "",
        role:
          "Customer Success Manager",
        workspace:
          GOOGLE_HOSTED_DOMAIN ||
          payload.hd ||
          "Google Workspace",
        provider:
          "Google Workspace"
      };

      const sessionToken =
        createAuthSession(user);

      setAuthCookie(
        res,
        sessionToken
      );

      res.redirect(
        `${APP_BASE_URL}/#dashboard`
      );

    } catch (error) {

      console.error(
        "[AUTH] Google OAuth error:",
        error
      );

      res
        .status(500)
        .send(`
          <h2>Google sign-in failed</h2>
          <p>Please try again, or use Demo Login.</p>
        `);
    }
  }
);

/* ------------------------------------------------------------
   Judge-friendly demo login
------------------------------------------------------------ */

app.post(
  "/auth/demo",
  (req, res) => {

    const sessionToken =
      createAuthSession(
        DEMO_USER
      );

    setAuthCookie(
      res,
      sessionToken
    );

    res.json({
      success: true,
      demo: true,
      user:
        DEMO_USER
    });
  }
);

/* ------------------------------------------------------------
   Current session
------------------------------------------------------------ */

app.get(
  "/api/auth/me",
  (req, res) => {

    const user =
      getAuthUser(req);

    res.json({
      authenticated:
        Boolean(user),
      user
    });
  }
);

/* ------------------------------------------------------------
   Logout
------------------------------------------------------------ */

app.post(
  "/api/auth/logout",
  (req, res) => {

    const token =
      getAuthSessionToken(req);

    if (token) {
      authSessions.delete(
        token
      );
    }

    clearAuthCookie(res);

    res.json({
      success: true
    });
  }
);

/* Periodic cleanup for the in-memory hackathon sessions. */
setInterval(
  () => {

    const sessionCutoff =
      Date.now() -
      24 * 60 * 60 * 1000;

    for (
      const [
        token,
        session
      ] of authSessions
    ) {
      if (
        session.createdAt <
        sessionCutoff
      ) {
        authSessions.delete(
          token
        );
      }
    }

    const stateCutoff =
      Date.now() -
      10 * 60 * 1000;

    for (
      const [
        state,
        createdAt
      ] of oauthStates
    ) {
      if (
        createdAt <
        stateCutoff
      ) {
        oauthStates.delete(
          state
        );
      }
    }

  },
  15 * 60 * 1000
).unref();


/* ============================================================
   HEALTH
============================================================ */

app.get(
  "/api/health",
  (req, res) => {

    res.json({
      backend:
        "Render/Express",
      frontendUrl:
        FRONTEND_URL,
      googleConfigured:
        Boolean(
          GOOGLE_CLIENT_ID &&
          GOOGLE_CLIENT_SECRET
        ),
      status: "ok",

      product:
        "ChurnShield AI",

      aiMode:
        String(
          process.env.AI_MODE ||
          "auto"
        ),

      groqConfigured:
        hasGroqKey,

      port: PORT
    });
  }
);

/* ============================================================
   AI STATUS
============================================================ */

app.get(
  "/api/ai/status",
  (req, res) => {

    const mode =
      String(
        process.env.AI_MODE ||
        "auto"
      ).toLowerCase();

    const configured =
      Boolean(
        String(
          process.env.GROQ_API_KEY ||
          ""
        ).trim()
      ) &&
      mode !== "demo";

    res.json({

      configured,

      mode,

      provider:
        configured
          ? aiRuntime.provider
          : "Deterministic fallback",

      fallback:
        configured
          ? aiRuntime.fallback
          : true,

      model:
        aiRuntime.lastModel,

      lastError:
        aiRuntime.lastError,

      lastSuccessfulAt:
        aiRuntime.lastSuccessfulAt
    });
  }
);

/* ============================================================
   DASHBOARD
============================================================ */

app.get(
  "/api/dashboard",
  (req, res) => {

    res.json({
      ...calculateDashboardMetrics(
        customers
      ),

      alerts:
        alerts.slice(0, 6)
    });
  }
);

/* ============================================================
   CUSTOMERS
============================================================ */

app.get(
  "/api/customers",
  (req, res) => {

    const {
      search = "",
      risk,
      industry,
      plan,
      owner,
      sentiment,
      sort = "risk"
    } = req.query;

    const query =
      String(search)
        .trim()
        .toLowerCase();

    let result =
      customers.filter(customer => {

        const searchable = [
          customer.companyName,
          customer.industry,
          customer.accountOwner,
          customer.plan
        ]
          .filter(Boolean)
          .map(value =>
            String(value)
              .toLowerCase()
          );

        return (

          (
            !query ||
            searchable.some(
              value =>
                value.includes(
                  query
                )
            )
          ) &&

          (
            !risk ||
            customer.riskLevel ===
              String(
                risk
              ).toUpperCase()
          ) &&

          (
            !industry ||
            customer.industry ===
              industry
          ) &&

          (
            !plan ||
            customer.plan ===
              plan
          ) &&

          (
            !owner ||
            customer.accountOwner ===
              owner
          ) &&

          (
            !sentiment ||
            customer.sentiment ===
              sentiment
          )
        );
      });

    const sorters = {

      risk: (a, b) =>
        b.churnProbability -
        a.churnProbability,

      arr: (a, b) =>
        b.arr - a.arr,

      health: (a, b) =>
        a.healthScore -
        b.healthScore,

      decline: (a, b) =>
        (
          a.healthScore -
          a.previousHealthScore
        ) -
        (
          b.healthScore -
          b.previousHealthScore
        )
    };

    result.sort(
      sorters[sort] ||
      sorters.risk
    );

    res.json({
      customers: result,
      total: result.length
    });
  }
);

/* ============================================================
   CUSTOMER
============================================================ */

app.get(
  "/api/customers/:id",
  (req, res) => {

    const customer =
      getCustomer(
        req.params.id
      );

    if (!customer) {

      return res
        .status(404)
        .json({
          error:
            "Customer not found"
        });
    }

    applyRiskToCustomer(
      customer
    );

    res.json(
      customer
    );
  }
);

app.get(
  "/api/customers/:id/risk",
  (req, res) => {

    const customer =
      getCustomer(
        req.params.id
      );

    if (!customer) {

      return res
        .status(404)
        .json({
          error:
            "Customer not found"
        });
    }

    applyRiskToCustomer(
      customer
    );

    res.json({
      customerId:
        customer.id,

      churnProbability:
        customer.churnProbability,

      riskLevel:
        customer.riskLevel,

      riskFactors:
        customer.riskFactors,

      trend:
        customer.healthTrend
    });
  }
);

app.get(
  "/api/customers/:id/timeline",
  (req, res) => {

    const customer =
      getCustomer(
        req.params.id
      );

    if (!customer) {

      return res
        .status(404)
        .json({
          error:
            "Customer not found"
        });
    }

    res.json(
      customer.timeline || []
    );
  }
);

/* ============================================================
   PRIORITY
============================================================ */

app.get(
  "/api/priority",
  (req, res) => {

    res.json(
      prioritizedCustomers()
    );
  }
);

app.get(
  "/api/actions",
  (req, res) => {

    res.json(
      prioritizedCustomers()
        .map(customer => ({

          customerId:
            customer.id,

          customer:
            customer.companyName,

          risk:
            customer.churnProbability,

          arrAtRisk:
            Math.round(
              customer.arr *
                customer.churnProbability /
                100
            ),

          owner:
            customer.accountOwner,

          renewalDate:
            customer.renewalDate,

          urgency:
            customer.riskLevel,

          reason:
            riskExplanation(
              customer
            ).summary,

          recommendation:
            recommendations(
              customer
            )
              .recommendations[0]
              .action
        }))
    );
  }
);

/* ============================================================
   INSIGHTS
============================================================ */

app.get(
  "/api/insights",
  (req, res) => {

    const metrics =
      calculateDashboardMetrics(
        customers
      );

    const groups =
      customers.reduce(
        (acc, customer) => {

          const key =
            customer.industry;

          if (!acc[key]) {

            acc[key] = {
              industry: key,
              customers: 0,
              revenueAtRisk: 0,
              averageRisk: 0
            };
          }

          acc[key].customers += 1;

          acc[key].revenueAtRisk +=
            customer.arr *
            customer.churnProbability /
            100;

          acc[key].averageRisk +=
            customer.churnProbability;

          return acc;

        },
        {}
      );

    const byIndustry =
      Object.values(groups)
        .map(group => ({

          ...group,

          revenueAtRisk:
            Math.round(
              group.revenueAtRisk
            ),

          averageRisk:
            Math.round(
              group.averageRisk /
                group.customers
            )
        }));

    const topDrivers =
      customers
        .flatMap(
          customer =>
            customer.riskFactors || []
        )
        .reduce(
          (counts, factor) => {

            counts[
              factor.name
            ] =
              (
                counts[
                  factor.name
                ] || 0
              ) + 1;

            return counts;

          },
          {}
        );

    res.json({

      metrics,

      byIndustry,

      topDrivers,

      summary:
        `Portfolio health is ${metrics.averageHealth}/100. ${
          metrics.critical +
          metrics.atRisk
        } accounts require active retention work, representing $${metrics.revenueAtRisk.toLocaleString()} in probability-weighted exposure.`
    });
  }
);

/* ============================================================
   INTERVENTIONS
============================================================ */

app.get(
  "/api/interventions",
  (req, res) => {

    res.json(
      interventions
    );
  }
);

app.post(
  "/api/interventions",
  (req, res) => {

    const customer =
      getCustomer(
        req.body?.customerId
      );

    if (!customer) {

      return res
        .status(404)
        .json({
          error:
            "Customer not found"
        });
    }

    const intervention = {

      id:
        `int-${Date.now()}`,

      customerId:
        customer.id,

      customer:
        customer.companyName,

      type:
        req.body.type ||
        "Customer Call",

      title:
        req.body.title ||
        "Recovery action",

      owner:
        req.body.owner ||
        customer.accountOwner,

      status:
        "recommended",

      createdAt:
        new Date().toISOString(),

      expectedImpact:
        req.body.expectedImpact ||
        "Restore engagement and reduce renewal risk."
    };

    interventions.unshift(
      intervention
    );

    if (
      !Array.isArray(
        customer.interventions
      )
    ) {
      customer.interventions = [];
    }

    customer.interventions.unshift(
      intervention
    );

    if (
      !Array.isArray(
        customer.timeline
      )
    ) {
      customer.timeline = [];
    }

    customer.timeline.unshift({
      id:
        `timeline-${Date.now()}`,

      date:
        new Date()
          .toISOString()
          .slice(0, 10),

      type:
        "intervention",

      title:
        "Intervention created",

      description:
        intervention.title
    });

    res
      .status(201)
      .json(
        intervention
      );
  }
);

app.patch(
  "/api/interventions/:id",
  (req, res) => {

    const intervention =
      interventions.find(
        item =>
          item.id ===
          req.params.id
      );

    if (!intervention) {

      return res
        .status(404)
        .json({
          error:
            "Intervention not found"
        });
    }

    const allowed =
      new Set([
        "recommended",
        "in_progress",
        "completed",
        "snoozed"
      ]);

    const newStatus =
      req.body?.status;

    if (
      newStatus &&
      !allowed.has(
        newStatus
      )
    ) {

      return res
        .status(400)
        .json({
          error:
            "Invalid intervention status"
        });
    }

    intervention.status =
      newStatus ||
      intervention.status;

    if (
      intervention.status ===
        "completed" &&
      !intervention.completedAt
    ) {

      const customer =
        getCustomer(
          intervention.customerId
        );

      if (customer) {

        customer.previousHealthScore =
          customer.healthScore;

        customer.healthScore =
          Math.min(
            100,
            customer.healthScore +
              18
          );

        customer.usageChangePercent +=
          12;

        customer.unresolvedTickets =
          Math.max(
            0,
            customer.unresolvedTickets -
              2
          );

        customer.sentiment =
          "neutral";

        applyRiskToCustomer(
          customer
        );

        intervention.completedAt =
          new Date().toISOString();

        intervention.revenueProtected =
          Math.round(
            customer.arr *
              0.23
          );

        customer.timeline.unshift({
          id:
            `timeline-${Date.now()}`,

          date:
            intervention.completedAt
              .slice(0, 10),

          type:
            "recovery",

          title:
            "Intervention completed",

          description:
            `Risk reduced after ${intervention.title}.`
        });

        addAlert(
          "Customer recovery detected",
          `${customer.companyName} intervention completed. Estimated $${intervention.revenueProtected.toLocaleString()} ARR protected.`,
          "success"
        );
      }
    }

    res.json(
      intervention
    );
  }
);

/* ============================================================
   DEMO SCENARIOS
============================================================ */

app.post(
  "/api/demo/scenario",
  (req, res) => {

    const scenario =
      String(
        req.body?.scenario ||
          "usage-collapse"
      );

    const customer =
      scenario ===
        "healthy-recovery"
        ? getCustomer("cust-001")
        : prioritizedCustomers()[0];

    if (!customer) {

      return res
        .status(500)
        .json({
          error:
            "No customer available for demo."
        });
    }

    customer.previousHealthScore =
      customer.healthScore;

    if (
      scenario ===
      "healthy-recovery"
    ) {

      customer.healthScore =
        Math.min(
          100,
          customer.healthScore +
            25
        );

      customer.usageChangePercent +=
        25;

      customer.unresolvedTickets =
        0;

      customer.daysSinceLastActivity =
        1;

      customer.sentiment =
        "positive";

    } else if (
      scenario ===
      "support-crisis"
    ) {

      customer.openTickets +=
        4;

      customer.unresolvedTickets =
        Math.max(
          4,
          customer.unresolvedTickets +
            3
        );

      customer.sentiment =
        "very_negative";

      customer.healthScore =
        Math.max(
          10,
          customer.healthScore -
            15
        );

    } else if (
      scenario ===
      "renewal-risk"
    ) {

      customer.renewalDate =
        new Date(
          Date.now() +
            12 *
              86400000
        )
          .toISOString()
          .slice(0, 10);

      customer.usageChangePercent =
        Math.min(
          -25,
          customer.usageChangePercent -
            15
        );

      customer.healthScore =
        Math.max(
          10,
          customer.healthScore -
            12
        );

    } else {

      customer.usageChangePercent =
        -45;

      customer.daysSinceLastActivity =
        14;

      customer.unresolvedTickets =
        Math.max(
          3,
          customer.unresolvedTickets
        );

      customer.sentiment =
        "very_negative";

      customer.healthScore =
        Math.max(
          10,
          customer.healthScore -
            18
        );
    }

    applyRiskToCustomer(
      customer
    );

    customer.timeline.unshift({
      id:
        `timeline-${Date.now()}`,

      date:
        new Date()
          .toISOString()
          .slice(0, 10),

      type:
        "risk",

      title:
        "Churn signal detected",

      description:
        `${scenario.replace(
          /-/g,
          " "
        )} changed risk to ${customer.churnProbability}%.`
    });

    const intervention = {

      id:
        `int-${Date.now()}`,

      customerId:
        customer.id,

      customer:
        customer.companyName,

      type:
        "AI Recommendation",

      title:
        recommendations(
          customer
        )
          .recommendations[0]
          .action,

      owner:
        customer.accountOwner,

      status:
        "recommended",

      createdAt:
        new Date().toISOString(),

      expectedImpact:
        "Reduce churn exposure through immediate customer action."
    };

    interventions.unshift(
      intervention
    );

    addAlert(
      "New churn signal detected",

      `${customer.companyName} moved to ${String(
        customer.riskLevel
      ).replace(
        "_",
        " "
      )} risk. $${Math.round(
        customer.arr *
          customer.churnProbability /
          100
      ).toLocaleString()} ARR now at risk.`,

      customer.riskLevel ===
        "CRITICAL"
        ? "critical"
        : "warning"
    );

    res.json({

      customers,

      customer,

      intervention,

      message:
        `AI detected a new churn signal for ${customer.companyName}. Intervention recommended.`
    });
  }
);

/* ============================================================
   AI ENDPOINTS
============================================================ */

const requestCustomer =
  body =>
    getCustomer(
      body?.customer?.id ||
      body?.customerId
    ) ||
    customers[0];

app.post(
  "/api/ai/risk-explanation",
  async (req, res) => {

    try {

      const customer =
        requestCustomer(
          req.body
        );

      const result =
        await aiResponse(
          "risk",
          customer,
          req.body?.question
        );

      res.json(result);

    } catch (error) {

      console.error(
        "[AI] Risk endpoint error:",
        error
      );

      res.status(500).json({
        error:
          "AI risk analysis failed."
      });
    }
  }
);

app.post(
  "/api/ai/recommendations",
  async (req, res) => {

    try {

      const customer =
        requestCustomer(
          req.body
        );

      const result =
        await aiResponse(
          "recommendations",
          customer,
          req.body?.question
        );

      res.json(result);

    } catch (error) {

      console.error(
        "[AI] Recommendation endpoint error:",
        error
      );

      res.status(500).json({
        error:
          "AI recommendations failed."
      });
    }
  }
);

app.post(
  "/api/ai/outreach",
  async (req, res) => {

    try {

      const customer =
        requestCustomer(
          req.body
        );

      const result =
        await aiResponse(
          "outreach",
          customer,
          req.body?.question
        );

      res.json(result);

    } catch (error) {

      console.error(
        "[AI] Outreach endpoint error:",
        error
      );

      res.status(500).json({
        error:
          "AI outreach generation failed."
      });
    }
  }
);

app.post(
  "/api/ai/chat",
  async (req, res) => {

    try {

      const result =
        await aiResponse(
          "copilot",
          customers[0],
          req.body?.question
        );

      res.json(result);

    } catch (error) {

      console.error(
        "[AI] Chat endpoint error:",
        error
      );

      res.status(500).json({
        error:
          "AI Copilot request failed."
      });
    }
  }
);

app.post(
  "/api/ai/copilot",
  async (req, res) => {

    try {

      const result =
        await aiResponse(
          "copilot",
          customers[0],
          req.body?.question
        );

      res.json(result);

    } catch (error) {

      console.error(
        "[AI] Copilot endpoint error:",
        error
      );

      res.status(500).json({
        error:
          "AI Copilot request failed."
      });
    }
  }
);

/* ============================================================
   ALERTS
============================================================ */

app.get(
  "/api/alerts",
  (req, res) => {
    res.json({
      alerts
    });
  }
);

app.post(
  "/api/alerts/read",
  (req, res) => {

    const ids =
      Array.isArray(req.body?.ids)
        ? new Set(req.body.ids)
        : null;

    alerts.forEach(alert => {
      if (!ids || req.body?.all || ids.has(alert.id)) {
        alert.read = true;
      }
    });

    res.json({
      success: true,
      alerts
    });
  }
);

/* ============================================================
   FRONTEND FALLBACK
============================================================ */

app.get(
  "*",
  (req, res) => {

    res.sendFile(
      path.join(
        PUBLIC_DIR,
        "index.html"
      )
    );
  }
);

/* ============================================================
   START
============================================================ */

app.listen(
  PORT,
  () => {

    console.log(
      "\n=================================================="
    );

    console.log(
      "🛡️  CHURNSHIELD AI"
    );

    console.log(
      "=================================================="
    );

    console.log(
      `🌐 http://localhost:${PORT}`
    );

    console.log(
      `👥 Customers loaded: ${customers.length}`
    );

    console.log(
      `🤖 AI mode: ${
        process.env.AI_MODE || "auto"
      }`
    );

    console.log(
      `🔐 Groq configured: ${
        hasGroqKey
          ? "YES"
          : "NO"
      }`
    );

    console.log(
      "==================================================\n"
    );
  }
);