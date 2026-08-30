/* ============================================================
   CHURNSHIELD AI
   Frontend Application
============================================================ */

const state = {
  customers: [],
  currentCustomer: null,
  dashboard: null,
  charts: {},
  interventions: [],
  aiMode: "auto",
  aiStatus: null,
  modalReturnFocus: null,
  copilotSending: false
};

/* ============================================================
   API CONFIGURATION
   Local: same-origin when the value is blank.
   Production: set the Render API URL here.
============================================================ */

const CHURNSHIELD_API_BASE =
  String(
    window.CHURNSHIELD_API_BASE ||
      ""
  )
    .trim()
    .replace(/\/$/, "");

function buildApiUrl(url) {
  if (
    !CHURNSHIELD_API_BASE ||
    /^https?:\/\//i.test(url)
  ) {
    return url;
  }

  return `${CHURNSHIELD_API_BASE}${url.startsWith("/") ? url : `/${url}`}`;
}

/* ============================================================
   API
============================================================ */

async function api(url, options = {}) {
  const response = await fetch(
    buildApiUrl(url),
    {
      headers: {
        "Content-Type": "application/json"
      },
      credentials: "include",
      ...options
    }
  );

  if (!response.ok) {
    let message = "Request failed";

    try {
      const data = await response.json();
      message = data.error || message;
    } catch {}

    throw new Error(message);
  }

  const result =
    await response.json();

  if (
    url.startsWith("/api/ai/") &&
    url !== "/api/ai/status"
  ) {

    void refreshAIStatus();

  }

  return result;
}

/* ============================================================
   INITIALIZATION
============================================================ */

document.addEventListener(
  "DOMContentLoaded",
  async () => {

    setupNavigation();
    setupGlobalEvents();
    setupCustomerControls();
    setupCopilot();
    setupScenarioModal();
    setupModalKeyboard();
    injectModalStyles();
    setupAlerts();
    setupProfileMenu();
    setupProfileModalActions();
    setupAuthentication();

    const authenticated =
      await ensureAuthenticated();

    if (!authenticated) {
      return;
    }

    await loadApplication();

    const initialPage =
      window.location.hash.slice(1);

    if (
      [
        "dashboard",
        "customers",
        "priority",
        "insights",
        "copilot",
        "interventions",
        "settings"
      ].includes(initialPage)
    ) {

      navigateTo(
        initialPage,
        false
      );

    }

  }
);


async function loadApplication() {

  try {

    showToast(
      "Loading ChurnShield..."
    );

    const [
      dashboard,
      customerResponse,
      interventionResponse,
      aiStatus
    ] = await Promise.all([
      api("/api/dashboard"),
      api("/api/customers?sort=risk"),
      api("/api/interventions"),
      api("/api/ai/status")
    ]);

    state.dashboard = dashboard;
    state.customers =
      customerResponse.customers || [];

    state.interventions =
      interventionResponse || [];

    state.aiStatus = aiStatus;

    renderAIStatus();
    await refreshSettings();

    renderDashboard();
    renderCustomers();
    renderPriority();
    renderInsights();
    renderInterventions();

    populateFilters();

    hideToast();

  } catch (error) {

    console.error(error);

    showToast(
      "Unable to load application data.",
      true
    );

  }

}

/* ============================================================
   NAVIGATION
============================================================ */

function setupNavigation() {

  document
    .querySelectorAll(
      "[data-page]"
    )
    .forEach(button => {

      button.addEventListener(
        "click",
        () => {

          const page =
            button.dataset.page;

          navigateTo(page);

        }
      );

    });

  document
    .getElementById("mobileMenu")
    ?.addEventListener(
      "click",
      () => {

        document
          .getElementById("sidebar")
          .classList.toggle("open");

      }
    );

  window.addEventListener(
    "popstate",
    () => {

      const page =
        window.location.hash.slice(1) ||
        "dashboard";

      navigateTo(page, false);

    }
  );

}

async function refreshAIStatus() {

  try {

    state.aiStatus =
      await api(
        "/api/ai/status"
      );

    renderAIStatus();

  } catch (error) {

    console.error(error);

  }

}

function renderAIStatus() {

  const status =
    state.aiStatus;

  if (!status) return;

  const title =
    document.getElementById(
      "aiStatusTitle"
    );

  const description =
    document.getElementById(
      "aiStatusDescription"
    );

  const copilotStatus =
    document.getElementById(
      "copilotStatus"
    );

  const dot =
    document.getElementById(
      "aiStatusDot"
    );

  const connected =
    status.provider === "Groq" &&
    !status.fallback;

  const configured =
    Boolean(status.configured);

  const statusTitle =
    connected
      ? "AI CONNECTED"
      : configured
        ? "GROQ UNAVAILABLE"
        : "DEMO FALLBACK";

  const statusDescription =
    connected
      ? "Groq-powered intelligence enabled."
      : configured
        ? "Using deterministic AI fallback."
        : "Deterministic AI fallback active.";

  if (title) {

    title.textContent =
      statusTitle;

  }

  if (description) {

    description.textContent =
      statusDescription;

  }

  if (copilotStatus) {

    copilotStatus.textContent =
      connected
        ? "GROQ ONLINE"
        : "FALLBACK READY";

  }

  if (dot) {

    dot.classList.toggle(
      "online",
      connected
    );

  }

  setText(
    "settingsAiStatus",
    connected ? "Groq AI is connected and ready." : statusDescription
  );

}

function navigateTo(
  page,
  updateHistory = true
) {

  const target =
    document.getElementById(
      `page-${page}`
    );

  if (!target) return;

  document
    .querySelectorAll(".page")
    .forEach(section => {
      section.classList.remove("active");
    });

  target.classList.add("active");

  if (updateHistory) {

    window.history.pushState(
      { page },
      "",
      `#${page}`
    );

  }

  document
    .querySelectorAll(".nav-item")
    .forEach(item => {

      item.classList.toggle(
        "active",
        item.dataset.page === page
      );

    });

  const breadcrumb =
    document.getElementById(
      "breadcrumbPage"
    );

  const labels = {
    dashboard: "Dashboard",
    customers: "Customers",
    priority: "Priority Actions",
    insights: "Insights",
    copilot: "AI Copilot",
    interventions: "Interventions",
    settings: "Settings"
  };

  if (breadcrumb) {
    breadcrumb.textContent =
      labels[page] || page;
  }

  document
    .getElementById("sidebar")
    ?.classList.remove("open");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

  if (page === "dashboard") {
    refreshDashboard();
  }

  if (page === "insights") {
    renderInsights();
  }

  if (page === "priority") {
    renderPriority();
  }

  if (page === "interventions") {
    renderInterventions();
  }

}

/* ============================================================
   GLOBAL EVENTS
============================================================ */

function setupGlobalEvents() {

  document
    .getElementById("runScenarioButton")
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopPropagation();
        openScenarioModal();
      }
    );

  document
    .getElementById("toggleDemo")
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopPropagation();
        openScenarioModal();
      }
    );

  document
    .getElementById("backToCustomers")
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();
        navigateTo("customers");
      }
    );

  document
    .getElementById("alertButton")
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();
        event.stopPropagation();
        document
          .getElementById("alertPanel")
          ?.classList.toggle("open");
      }
    );

  /*
   * Event delegation makes close buttons work even for
   * dynamically-created modals.
   */
  document.addEventListener(
    "click",
    event => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const closeButton =
        target.closest("[data-close-modal], .modal-close");

      if (closeButton) {
        event.preventDefault();
        event.stopPropagation();

        const modal =
          closeButton.closest(".modal-overlay");

        const modalId =
          closeButton.dataset.closeModal ||
          modal?.id;

        if (modalId) {
          closeModal(modalId);
        }
        return;
      }

      /* Backdrop click only. */
      const overlay =
        target.closest(".modal-overlay");

      if (
        overlay &&
        target === overlay
      ) {
        event.preventDefault();
        closeModal(overlay.id);
      }
    }
  );

  document
    .querySelectorAll(".text-button")
    .forEach(button => {
      if (button.dataset.globalBound === "true") return;
      button.dataset.globalBound = "true";

      button.addEventListener(
        "click",
        () => {
          const page = button.dataset.page;
          if (page) navigateTo(page);
        }
      );
    });

  document
    .getElementById("newInterventionButton")
    ?.addEventListener(
      "click",
      () => {
        const customer =
          [...state.customers]
            .sort(
              (a, b) =>
                Number(b.churnProbability || 0) -
                Number(a.churnProbability || 0)
            )[0];

        if (customer) {
          createPriorityIntervention(customer);
        }
      }
    );

}

/* ============================================================
   AUTHENTICATION — GOOGLE WORKSPACE + DEMO LOGIN
============================================================ */

let authUser = null;

function setLoginError(message) {
  const element =
    document.getElementById(
      "loginError"
    );

  if (!element) return;

  element.textContent =
    message || "";

  element.classList.toggle(
    "show",
    Boolean(message)
  );
}

function showLoginScreen() {
  document
    .getElementById(
      "loginScreen"
    )
    ?.classList.remove(
      "hidden"
    );

  document.body.classList.add(
    "login-active"
  );
}

function hideLoginScreen() {
  document
    .getElementById(
      "loginScreen"
    )
    ?.classList.add(
      "hidden"
    );

  document.body.classList.remove(
    "login-active"
  );
}

function applyAuthenticatedUser(user) {
  if (!user) return;

  authUser =
    user;

  const name =
    document.querySelector(
      ".user-info strong"
    );

  const role =
    document.querySelector(
      ".user-info span"
    );

  const avatar =
    document.querySelector(
      ".avatar"
    );

  if (name) {
    name.textContent =
      user.name ||
      "CS Manager";
  }

  if (role) {
    role.textContent =
      user.role ||
      "Customer Success";
  }

  if (avatar) {
    const parts =
      String(
        user.name ||
          "CS Manager"
      )
        .trim()
        .split(/\s+/)
        .filter(Boolean);

    avatar.textContent =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
        : String(
            parts[0]?.slice(0, 2) ||
              "CS"
          ).toUpperCase();
  }
}

async function checkAuthSession() {
  try {
    return await api(
      "/api/auth/me"
    );
  } catch (error) {
    console.error(
      "[AUTH] Session check failed:",
      error
    );

    return {
      authenticated: false,
      user: null
    };
  }
}

async function ensureAuthenticated() {
  const session =
    await checkAuthSession();

  if (
    session.authenticated &&
    session.user
  ) {
    applyAuthenticatedUser(
      session.user
    );

    hideLoginScreen();

    return true;
  }

  showLoginScreen();

  return false;
}

function setupAuthentication() {
  const googleButton =
    document.getElementById(
      "googleLoginButton"
    );

  const demoButton =
    document.getElementById(
      "demoLoginButton"
    );

  googleButton?.addEventListener(
    "click",
    () => {
      setLoginError("");

      window.location.href =
        buildApiUrl("/auth/google");
    }
  );

  demoButton?.addEventListener(
    "click",
    async () => {

      try {

        demoButton.disabled =
          true;

        demoButton.innerHTML =
          "<span>Opening Demo Workspace…</span><span>↗</span>";

        setLoginError("");

        const result =
          await api(
            "/auth/demo",
            {
              method: "POST",
              body:
                JSON.stringify({})
            }
          );

        if (
          !result?.success
        ) {
          throw new Error(
            "Demo login failed."
          );
        }

        applyAuthenticatedUser(
          result.user
        );

        hideLoginScreen();

        await loadApplication();

        navigateTo(
          "dashboard",
          false
        );

      } catch (error) {

        console.error(
          "[AUTH] Demo login failed:",
          error
        );

        setLoginError(
          "Demo login failed. Please try again."
        );

      } finally {

        demoButton.disabled =
          false;

        demoButton.innerHTML =
          "<span>Enter Demo Workspace</span><span>→</span>";
      }
    }
  );
}

async function logoutCurrentUser() {
  try {

    await api(
      "/api/auth/logout",
      {
        method: "POST",
        body:
          JSON.stringify({})
      }
    );

  } catch (error) {

    console.error(
      "[AUTH] Logout failed:",
      error
    );

  } finally {

    authUser =
      null;

    document
      .getElementById(
        "alertPanel"
      )
      ?.classList.remove(
        "open"
      );

    window.history.replaceState(
      {},
      "",
      window.location.pathname
    );

    showLoginScreen();
  }
}


function populateProfileModal() {
  const user = authUser || null;

  const name =
    user?.name ||
    document.querySelector(
      ".user-info strong"
    )?.textContent?.trim() ||
    "CS Manager";

  const role =
    user?.role ||
    document.querySelector(
      ".user-info span"
    )?.textContent?.trim() ||
    "Customer Success";

  const email =
    user?.email ||
    "Not connected";

  const workspace =
    user?.workspace ||
    "ChurnShield";

  const provider =
    user?.provider ||
    "Session";

  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0])
    .join("")
    .toUpperCase() || "CS";

  const avatar =
    document.getElementById(
      "profileModalAvatar"
    );

  const title =
    document.getElementById(
      "profileModalTitle"
    );

  const heroRole =
    document.getElementById(
      "profileModalRole"
    );

  const nameValue =
    document.getElementById(
      "profileNameValue"
    );

  const emailValue =
    document.getElementById(
      "profileEmailValue"
    );

  const roleValue =
    document.getElementById(
      "profileRoleValue"
    );

  const workspaceValue =
    document.getElementById(
      "profileWorkspaceValue"
    );

  const providerValue =
    document.getElementById(
      "profileProviderValue"
    );

  if (avatar) avatar.textContent = initials;
  if (title) title.textContent = name;
  if (heroRole) heroRole.textContent = role;
  if (nameValue) nameValue.textContent = name;
  if (emailValue) emailValue.textContent = email;
  if (roleValue) roleValue.textContent = role;
  if (workspaceValue) workspaceValue.textContent = workspace;
  if (providerValue) providerValue.textContent = provider;
}

function openProfileDetails() {
  populateProfileModal();

  if (
    typeof openModal ===
    "function"
  ) {
    openModal(
      "profileModal",
      document.getElementById(
        "userProfileButton"
      )
    );
    return;
  }

  const modal =
    document.getElementById(
      "profileModal"
    );

  if (!modal) return;

  modal.classList.add("open");
  modal.setAttribute(
    "aria-hidden",
    "false"
  );
}

function setupProfileModalActions() {
  document
    .getElementById(
      "profileSettingsButton"
    )
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();

        if (
          typeof closeModal ===
          "function"
        ) {
          closeModal(
            "profileModal"
          );
        }

        navigateTo(
          "settings"
        );
      }
    );

  document
    .getElementById(
      "profileLogoutButton"
    )
    ?.addEventListener(
      "click",
      event => {
        event.preventDefault();

        if (
          typeof closeModal ===
          "function"
        ) {
          closeModal(
            "profileModal"
          );
        }

        if (
          typeof logoutCurrentUser ===
          "function"
        ) {
          logoutCurrentUser();
        }
      }
    );
}

/* ============================================================
   PROFILE MENU
============================================================ */

function setupProfileMenu() {
  const wrap = document.getElementById("profileMenu")?.parentElement;
  const button = document.getElementById("userProfileButton");
  const menu = document.getElementById("profileMenu");

  if (!button || !menu || !wrap) return;
  if (button.dataset.profileBound === "true") return;

  button.dataset.profileBound = "true";

  const closeProfileMenu = () => {
    menu.classList.remove("open");
    menu.setAttribute("aria-hidden", "true");
    button.setAttribute("aria-expanded", "false");
  };

  const openProfileMenu = () => {
    menu.classList.add("open");
    menu.setAttribute("aria-hidden", "false");
    button.setAttribute("aria-expanded", "true");
  };

  button.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();

    if (menu.classList.contains("open")) {
      closeProfileMenu();
    } else {
      openProfileMenu();
    }
  });

  menu.querySelectorAll("[data-profile-action]").forEach(item => {
    item.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();

      const action = item.dataset.profileAction;

      if (action === "profile") {
        closeProfileMenu();
        openProfileDetails();
        return;
      }

      if (action === "settings") {
        closeProfileMenu();
        navigateTo("settings");
        return;
      }

      if (action === "alerts") {
        closeProfileMenu();

        const alertButton =
          document.getElementById("alertButton");

        if (alertButton) {
          alertButton.click();
        }

        return;
      }

      if (action === "logout") {
        closeProfileMenu();
        logoutCurrentUser();
        return;
      }

      closeProfileMenu();
    });
  });

  document.addEventListener("click", event => {
    const target = event.target;

    if (
      target instanceof Element &&
      !wrap.contains(target)
    ) {
      closeProfileMenu();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeProfileMenu();
      button.blur();
    }
  });
}

/* ============================================================
   DASHBOARD
============================================================ */

async function refreshDashboard() {

  try {

    state.dashboard =
      await api(
        "/api/dashboard"
      );

    renderDashboard();

  } catch (error) {

    console.error(error);

  }

}

function renderDashboard() {

  const d =
    state.dashboard;

  if (!d) return;

  setText(
    "revenueAtRisk",
    formatCurrency(
      d.revenueAtRisk
    )
  );

  setText(
    "totalCustomers",
    d.totalCustomers
  );

  setText(
    "criticalCustomers",
    d.critical
  );

  setText(
    "atRiskCustomers",
    d.atRisk
  );

  setText(
    "averageHealth",
    d.averageHealth
  );

  setText(
    "upcomingRenewals",
    d.upcomingRenewals
  );

  const progress =
    document.getElementById(
      "healthProgress"
    );

  if (progress) {
    progress.style.width =
      `${d.averageHealth}%`;
  }

  setText(
    "riskCritical",
    d.critical
  );

  setText(
    "riskAtRisk",
    d.atRisk
  );

  setText(
    "riskWatch",
    d.watch
  );

  setText(
    "riskHealthy",
    d.healthy
  );

  const critical =
    state.customers
      .filter(
        c =>
          c.riskLevel ===
          "CRITICAL"
      );

  const top =
    critical[0] ||
    state.customers[0];

  if (top) {

    setText(
      "dashboardInsight",
      `${top.companyName} currently has a ${top.churnProbability}% churn risk.`
    );

  }

  renderHealthChart();
  renderPriorityTable();
  renderAISignals();
  renderSinceYesterday();

}

/* ============================================================
   AI SIGNALS & SINCE YESTERDAY
============================================================ */

function renderAISignals() {
  const container = document.getElementById("aiSignalsContainer");
  if (!container) return;

  const critical = state.customers.filter(c => c.riskLevel === "CRITICAL").slice(0, 2);
  const atRisk = state.customers.filter(c => c.riskLevel === "AT_RISK").slice(0, 1);
  const signals = [...critical, ...atRisk].slice(0, 3);

  if (signals.length === 0) {
    container.innerHTML = `
      <div style="background: rgba(255,255,255,0.08); border: 1px solid rgba(124,58,237,0.2); border-radius: 10px; padding: 14px;">
        <div style="color: #10B981; font-size: 12px; font-weight: 700;">✓ All Clear</div>
        <p style="color: #CBD5E1; font-size: 10px; line-height: 1.5; margin-top: 6px;">
          No critical signals detected. Your customer portfolio is healthy.
        </p>
      </div>
    `;
    return;
  }

  container.innerHTML = signals.map(customer => {
    const riskColor = customer.riskLevel === "CRITICAL" ? "#F43F5E" : "#F59E0B";
    const daysUntilRenewal = Math.ceil((new Date(customer.renewalDate).getTime() - Date.now()) / 86400000);
    const arrAtRisk = Math.round(customer.arr * (customer.churnProbability / 100));
    
    return `
      <div style="background: rgba(255,255,255,0.08); border: 1px solid rgba(124,58,237,0.2); border-radius: 10px; padding: 14px;">
        <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
          <strong style="color: white; font-size: 12px;">${customer.companyName}</strong>
          <span style="background: ${riskColor}; color: white; padding: 3px 6px; border-radius: 4px; font-size: 8px; font-weight: 700;">${customer.riskLevel === "CRITICAL" ? "CRITICAL" : "AT RISK"}</span>
        </div>
        <p style="color: #CBD5E1; font-size: 10px; line-height: 1.5; margin-bottom: 10px;">
          <strong>${customer.churnProbability}% churn probability</strong> • $${(arrAtRisk / 1000).toFixed(0)}K ARR at risk • Renewal in ${Math.max(0, daysUntilRenewal)} days
        </p>
        <div style="color: #94A3B8; font-size: 9px; line-height: 1.5; margin-bottom: 10px;">
          <div>• Product usage ${customer.usageChangePercent > 0 ? "↑" : "↓"} ${Math.abs(customer.usageChangePercent)}%</div>
          <div>• ${customer.unresolvedTickets} support issues</div>
          <div>• Sentiment: ${customer.sentiment.replace(/_/g, " ")}</div>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="small-button" style="flex: 1; background: rgba(124,58,237,0.2); color: white; cursor: pointer;" onclick="viewCustomerDetail('${customer.id}')">View Detail</button>
          <button class="small-button" style="flex: 1; background: rgba(124,58,237,0.2); color: white; cursor: pointer;" onclick="generateRecoveryPlan('${customer.id}')">Recovery Plan</button>
        </div>
      </div>
    `;
  }).join("");
}

function renderSinceYesterday() {
  const container = document.getElementById("sinceYesterdayContainer");
  if (!container) return;

  const d = state.dashboard;
  if (!d) return;

  const changes = d.changes || {};
  const highRiskAdded = changes.highRiskAdded || 0;
  const recovered = changes.recovered || 0;
  const arrIncrease = changes.revenueExposureChange || 0;
  const actionsRecommended = changes.actionsRecommended || 0;

  container.innerHTML = `
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid rgba(124,58,237,0.1);">
      <span style="color: #CBD5E1; font-size: 10px;">High-risk customers added</span>
      <strong style="color: #F43F5E; font-size: 16px; font-family: Space Grotesk;">${highRiskAdded}</strong>
    </div>
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid rgba(124,58,237,0.1);">
      <span style="color: #CBD5E1; font-size: 10px;">Customers recovered</span>
      <strong style="color: #10B981; font-size: 16px; font-family: Space Grotesk;">${recovered}</strong>
    </div>
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid rgba(124,58,237,0.1);">
      <span style="color: #CBD5E1; font-size: 10px;">ARR exposure increase</span>
      <strong style="color: ${arrIncrease > 0 ? "#F43F5E" : "#10B981"}; font-size: 16px; font-family: Space Grotesk;">${arrIncrease >= 0 ? "+" : "−"}${formatCurrency(Math.abs(arrIncrease))}</strong>
    </div>
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 0;">
      <span style="color: #CBD5E1; font-size: 10px;">New actions recommended</span>
      <strong style="color: #7C3AED; font-size: 16px; font-family: Space Grotesk;">${actionsRecommended}</strong>
    </div>
  `;
}

function viewCustomerDetail(customerId) {
  const customer =
    state.customers.find(
      c => c.id === customerId
    );

  if (!customer) {
    showToast(
      "Customer not found.",
      true
    );
    return;
  }

  state.currentCustomer =
    customer;

  renderCustomerDetail(
    customer
  );

  navigateTo(
    "customer-detail"
  );
}

function generateRecoveryPlan(customerId) {
  const customer =
    state.customers.find(
      c => c.id === customerId
    );

  if (!customer) {
    showToast(
      "Customer not found.",
      true
    );
    return;
  }

  state.currentCustomer =
    customer;

  /*
   * Render the actual customer detail
   * first so the user can see the
   * recovery context and available
   * actions.
   */
  renderCustomerDetail(
    customer
  );

  navigateTo(
    "customer-detail"
  );

  /*
   * Show a clear confirmation that
   * the recovery workflow was opened.
   */
  setTimeout(
    () => {
      showToast(
        `Recovery plan opened for ${customer.companyName}.`
      );
    },
    150
  );
}

/* ============================================================
   CUSTOMERS
============================================================ */

function setupCustomerControls() {

  [
    "customerSearch",
    "riskFilter",
    "industryFilter",
    "planFilter",
    "customerSort"
  ]
    .forEach(id => {

      document
        .getElementById(id)
        ?.addEventListener(
          "input",
          renderCustomers
        );

      document
        .getElementById(id)
        ?.addEventListener(
          "change",
          renderCustomers
        );

    });

}

function populateFilters() {

  const industries =
    [...new Set(
      state.customers.map(
        c => c.industry
      )
    )]
      .sort();

  const plans =
    [...new Set(
      state.customers.map(
        c => c.plan
      )
    )]
      .sort();

  populateSelect(
    "industryFilter",
    industries
  );

  populateSelect(
    "planFilter",
    plans
  );

}

function populateSelect(
  id,
  values
) {

  const select =
    document.getElementById(id);

  if (!select) return;

  const first =
    select.options[0];

  select.innerHTML = "";

  if (first) {
    select.appendChild(first);
  }

  values.forEach(value => {

    const option =
      document.createElement(
        "option"
      );

    option.value = value;
    option.textContent = value;

    select.appendChild(option);

  });

}

function getFilteredCustomers() {

  let customers =
    [...state.customers];

  const search =
    document
      .getElementById(
        "customerSearch"
      )
      ?.value
      .trim()
      .toLowerCase();

  const risk =
    document
      .getElementById(
        "riskFilter"
      )
      ?.value;

  const industry =
    document
      .getElementById(
        "industryFilter"
      )
      ?.value;

  const plan =
    document
      .getElementById(
        "planFilter"
      )
      ?.value;

  const sort =
    document
      .getElementById(
        "customerSort"
      )
      ?.value || "risk";

  if (search) {

    customers =
      customers.filter(
        customer =>
          customer.companyName
            .toLowerCase()
            .includes(search) ||
          customer.industry
            .toLowerCase()
            .includes(search) ||
          customer.accountOwner
            .toLowerCase()
            .includes(search)
      );

  }

  if (risk) {

    customers =
      customers.filter(
        c =>
          c.riskLevel ===
          risk
      );

  }

  if (industry) {

    customers =
      customers.filter(
        c =>
          c.industry ===
          industry
      );

  }

  if (plan) {

    customers =
      customers.filter(
        c =>
          c.plan ===
          plan
      );

  }

  switch (sort) {

    case "arr":

      customers.sort(
        (a, b) =>
          b.arr - a.arr
      );

      break;

    case "health":

      customers.sort(
        (a, b) =>
          a.healthScore -
          b.healthScore
      );

      break;

    case "decline":

      customers.sort(
        (a, b) =>
          (
            a.healthScore -
            a.previousHealthScore
          ) -
          (
            b.healthScore -
            b.previousHealthScore
          )
      );

      break;

    default:

      customers.sort(
        (a, b) =>
          b.churnProbability -
          a.churnProbability
      );

  }

  return customers;

}

function renderCustomers() {

  const customers =
    getFilteredCustomers();

  setText(
    "customerCount",
    customers.length
  );

  const tbody =
    document.getElementById(
      "customerTable"
    );

  if (!tbody) return;

  if (!customers.length) {

    tbody.innerHTML = `
      <tr>
        <td colspan="8">
          <div class="empty-state">
            <strong>No customers found</strong>
            <p>Try changing your filters.</p>
          </div>
        </td>
      </tr>
    `;

    return;
  }

  tbody.innerHTML =
    customers
      .map(
        customerRow
      )
      .join("");

  tbody
    .querySelectorAll(
      "[data-customer-id]"
    )
    .forEach(row => {

      row.addEventListener(
        "click",
        () =>
          openCustomer(
            row.dataset.customerId
          )
      );

    });

}

function customerRow(
  customer
) {

  const riskClass =
    riskCssClass(
      customer.riskLevel
    );

  const healthClass =
    customer.healthScore >= 75
      ? "good"
      : customer.healthScore >= 50
        ? "medium"
        : "bad";

  const trend =
    customer.healthTrend === "up"
      ? `<span class="trend-up">↑ Improving</span>`
      : customer.healthTrend === "down"
        ? `<span class="trend-down">↓ Declining</span>`
        : `<span class="trend-stable">→ Stable</span>`;

  return `
    <tr
      data-customer-id="${customer.id}"
      style="cursor:pointer"
    >

      <td>

        <div class="customer-name-cell">

          <div class="company-avatar">
            ${initials(customer.companyName)}
          </div>

          <div class="company-info">

            <strong>
              ${escapeHtml(customer.companyName)}
            </strong>

            <span>
              ${escapeHtml(customer.industry)}
            </span>

          </div>

        </div>

      </td>

      <td>
        <span class="risk-badge ${riskClass}">
          ${formatRisk(customer.riskLevel)}
          ${customer.churnProbability}%
        </span>
      </td>

      <td>
        <span class="health-number ${healthClass}">
          ${customer.healthScore}
        </span>
      </td>

      <td>
        ${trend}
      </td>

      <td>
        ${formatCurrency(customer.arr)}
      </td>

      <td>
        ${formatDate(customer.renewalDate)}
      </td>

      <td>
        <span class="sentiment ${customer.sentiment}">
          ${formatSentiment(customer.sentiment)}
        </span>
      </td>

      <td>
        ${escapeHtml(customer.accountOwner)}
      </td>

    </tr>
  `;

}

/* ============================================================
   CUSTOMER DETAIL
============================================================ */

async function openCustomer(
  customerId
) {

  try {

    const customer =
      await api(
        `/api/customers/${customerId}`
      );

    state.currentCustomer =
      customer;

    renderCustomerDetail(
      customer
    );

    document
      .querySelectorAll(".page")
      .forEach(page =>
        page.classList.remove(
          "active"
        )
      );

    document
      .getElementById(
        "page-customer-detail"
      )
      .classList.add("active");

    document
      .querySelectorAll(".nav-item")
      .forEach(item =>
        item.classList.remove(
          "active"
        )
      );

    setText(
      "breadcrumbPage",
      customer.companyName
    );

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });

  } catch (error) {

    console.error(error);

    showToast(
      "Unable to open customer.",
      true
    );

  }

}

function renderCustomerDetail(
  customer
) {

  const container =
    document.getElementById(
      "customerDetailContent"
    );

  if (!container) return;

  const factors =
    customer.riskFactors || [];

  const topFactors =
    factors.slice(0, 5);

  const timeline =
    customer.timeline || [];

  container.innerHTML = `

    <div class="customer-hero">

      <div class="customer-hero-main">

        <div class="customer-company-header">

          <div class="large-company-avatar">
            ${initials(customer.companyName)}
          </div>

          <div>

            <h1>
              ${escapeHtml(customer.companyName)}
            </h1>

            <p>
              ${escapeHtml(customer.industry)}
              ·
              ${escapeHtml(customer.plan)}
              ·
              Owner:
              ${escapeHtml(customer.accountOwner)}
            </p>

          </div>

        </div>

        <div class="customer-meta-row">

          <span class="meta-pill">
            ARR ${formatCurrency(customer.arr)}
          </span>

          <span class="meta-pill">
            Renewal ${formatDate(customer.renewalDate)}
          </span>

          <span class="meta-pill">
            NPS ${customer.nps}
          </span>

          <span class="meta-pill">
            ${formatSentiment(customer.sentiment)}
          </span>

        </div>

      </div>

      <div class="risk-hero">

        <div class="risk-hero-label">
          CHURN PROBABILITY
        </div>

        <div class="risk-hero-score">
          ${customer.churnProbability}
          <span>%</span>
        </div>

        <span class="risk-badge ${riskCssClass(customer.riskLevel)}">
          ${formatRisk(customer.riskLevel)}
        </span>

      </div>

    </div>

    <div class="metric-grid panel">

      ${detailMetric(
        "Health Score",
        customer.healthScore
      )}

      ${detailMetric(
        "Usage Change",
        `${customer.usageChangePercent}%`
      )}

      ${detailMetric(
        "Feature Adoption",
        `${customer.featureAdoption}%`
      )}

      ${detailMetric(
        "Days Inactive",
        customer.daysSinceLastActivity
      )}

    </div>

    <div class="detail-grid">

      <div class="panel">

        <div class="panel-header">
          <div>
            <h2>Risk Factors</h2>
            <p>
              Explainable signals contributing to churn risk.
            </p>
          </div>
        </div>

        <div class="factor-list">

          ${topFactors.length
            ? topFactors
                .map(
                  factor => `
                    <div class="factor-row">

                      <div class="factor-row-top">

                        <strong>
                          ${formatFactorName(factor.name)}
                        </strong>

                        <span>
                          ${factor.weightedImpact}
                          pts impact
                        </span>

                      </div>

                      <div class="factor-bar">
                        <span
                          style="width:${Math.min(
                            factor.signalScore,
                            100
                          )}%"
                        ></span>
                      </div>

                    </div>
                  `
                )
                .join("")
            : `
              <div class="empty-state">
                <strong>No major risk signals</strong>
                <p>This account appears healthy.</p>
              </div>
            `
          }

        </div>

      </div>

      <div class="panel ai-panel">

        <div class="ai-panel-header">

          <div class="ai-icon">
            ✦
          </div>

          <div>
            <strong>AI Risk Analysis</strong>
            <span>
              Evidence-based customer intelligence
            </span>
          </div>

        </div>

        <div
          class="ai-explanation"
          id="aiExplanation"
        >
          ${buildLocalRiskExplanation(customer)}
        </div>

        <div class="ai-factors">

          ${topFactors
            .map(
              factor => `
                <div class="ai-factor">
                  <span class="ai-factor-dot"></span>
                  <span>
                    ${formatFactorName(factor.name)}
                    contributed
                    ${factor.weightedImpact}
                    points.
                  </span>
                </div>
              `
            )
            .join("")
          }

        </div>

        <button
          class="primary-button"
          style="margin-top:17px"
          id="analyzeCustomerButton"
        >
          ✦ Analyze with AI
        </button>

      </div>

      <div class="panel">

        <div class="panel-header">

          <div>
            <h2>Usage & Engagement</h2>
            <p>
              Product engagement signals.
            </p>
          </div>

        </div>

        <div class="metric-grid">

          ${detailMetric(
            "Monthly Users",
            customer.monthlyActiveUsers
          )}

          ${detailMetric(
            "Weekly Users",
            customer.weeklyActiveUsers
          )}

          ${detailMetric(
            "Login Frequency",
            customer.loginFrequency
          )}

          ${detailMetric(
            "Unused Features",
            customer.unusedFeatures.length
          )}

        </div>

      </div>

      <div class="panel">

        <div class="panel-header">

          <div>
            <h2>Support Health</h2>
            <p>
              Current customer support signals.
            </p>
          </div>

        </div>

        <div class="metric-grid">

          ${detailMetric(
            "Open Tickets",
            customer.openTickets
          )}

          ${detailMetric(
            "Unresolved",
            customer.unresolvedTickets
          )}

          ${detailMetric(
            "Resolved",
            customer.resolvedTickets
          )}

          ${detailMetric(
            "Avg Resolution",
            `${customer.averageResolutionTime}h`
          )}

        </div>

      </div>

      <div class="panel">

        <div class="panel-header">

          <div>
            <h2>Customer Timeline</h2>
            <p>
              Important account events.
            </p>
          </div>

        </div>

        <div class="timeline">

          ${timeline
            .map(
              event => `
                <div class="timeline-item">

                  <div class="timeline-date">
                    ${formatDate(event.date)}
                  </div>

                  <div class="timeline-title">
                    ${escapeHtml(event.title)}
                  </div>

                  <div class="timeline-description">
                    ${escapeHtml(event.description)}
                  </div>

                </div>
              `
            )
            .join("")
          }

        </div>

      </div>

      <div class="panel">

        <div class="panel-header">

          <div>
            <h2>Retention Strategy</h2>
            <p>
              Recommended next actions.
            </p>
          </div>

        </div>

        <div
          class="recommendation-list"
          id="recommendationList"
        >

          ${buildLocalRecommendations(customer)}

        </div>

        <button
          class="primary-button"
          style="margin-top:15px"
          id="generateRecommendationsButton"
        >
          Generate AI Strategy
        </button>

        <button
          class="primary-button"
          style="margin-top:8px;width:100%"
          id="generateOutreachButton"
        >
          Generate Retention Message
        </button>

      </div>

    </div>

  `;

  document
    .getElementById(
      "analyzeCustomerButton"
    )
    ?.addEventListener(
      "click",
      () =>
        generateAIAnalysis(
          customer
        )
    );

  document
    .getElementById(
      "generateRecommendationsButton"
    )
    ?.addEventListener(
      "click",
      () =>
        generateRecommendations(
          customer
        )
    );

  document
    .getElementById(
      "generateOutreachButton"
    )
    ?.addEventListener(
      "click",
      () =>
        generateOutreach(
          customer
        )
    );

}

/* ============================================================
   AI
============================================================ */

async function generateAIAnalysis(
  customer
) {

  const target =
    document.getElementById(
      "aiExplanation"
    );

  if (!target) return;

  target.innerHTML =
    "Analyzing customer signals...";

  try {

    const result =
      await api(
        "/api/ai/risk-explanation",
        {
          method: "POST",
          body: JSON.stringify({
            customer
          })
        }
      );

    target.innerHTML =
      escapeHtml(
        result.summary ||
        result.explanation ||
        buildLocalRiskExplanation(
          customer
        )
      );

    showToast(
      "AI risk analysis complete."
    );

  } catch (error) {

    console.error(error);

    target.innerHTML =
      buildLocalRiskExplanation(
        customer
      );

    showToast(
      "Using local AI fallback."
    );

  }

}

async function generateRecommendations(
  customer
) {

  const container =
    document.getElementById(
      "recommendationList"
    );

  if (!container) return;

  container.innerHTML =
    `<div class="empty-state">
      <strong>Generating retention strategy...</strong>
      <p>Analyzing customer signals.</p>
    </div>`;

  try {

    const result =
      await api(
        "/api/ai/recommendations",
        {
          method: "POST",
          body: JSON.stringify({
            customer
          })
        }
      );

    const recommendations =
      result.recommendations ||
      [];

    if (!recommendations.length) {
      container.innerHTML =
        buildLocalRecommendations(
          customer
        );

      return;
    }

    container.innerHTML =
      recommendations
        .map(
          (item, index) => `
            <div class="recommendation">

              <div class="recommendation-header">

                <span class="priority-label">
                  PRIORITY ${item.priority || index + 1}
                </span>

              </div>

              <strong>
                ${escapeHtml(item.action || "Recommended action")}
              </strong>

              <p>
                ${escapeHtml(item.reason || "")}
              </p>

              <p class="recommendation-impact">
                Expected impact:
                ${escapeHtml(item.expectedImpact || "Improve customer health")}
              </p>

            </div>
          `
        )
        .join("");

    showToast(
      "AI retention strategy generated."
    );

  } catch (error) {

    console.error(error);

    container.innerHTML =
      buildLocalRecommendations(
        customer
      );

    showToast(
      "AI unavailable — using local strategy."
    );

  }

}

async function generateOutreach(
  customer
) {

  showToast(
    "Drafting personalized outreach..."
  );

  try {

    const result =
      await api(
        "/api/ai/outreach",
        {
          method: "POST",
          body: JSON.stringify({
            customer
          })
        }
      );

    const subject =
      result.subject ||
      "Checking in";

    const body =
      result.body ||
      `Hi, we wanted to check in and make sure your team is getting the most value from the platform.`;

    showOutreachModal(
      subject,
      body
    );

  } catch (error) {

    console.error(error);

    showOutreachModal(
      `Checking in with ${customer.companyName}`,
      buildLocalOutreach(
        customer
      )
    );

  }

}

/* ============================================================
   COPILOT
============================================================ */

function setupCopilot() {

  const copilotInput =
  document.getElementById("copilotInput");

if (copilotInput) {
  copilotInput.disabled = false;
  copilotInput.readOnly = false;

  copilotInput.addEventListener(
    "pointerdown",
    event => {
      event.stopPropagation();
    }
  );

  copilotInput.addEventListener(
    "click",
    event => {
      event.stopPropagation();
      copilotInput.focus();
    }
  );
}

  document
    .getElementById(
      "copilotSend"
    )
    ?.addEventListener(
      "click",
      sendCopilotMessage
    );

  document
    .getElementById(
      "copilotInput"
    )
    ?.addEventListener(
      "keydown",
      event => {

        if (event.key === "Enter") {
          sendCopilotMessage();
        }

      }
    );

  document
    .querySelectorAll(
      "[data-question]"
    )
    .forEach(button => {

      button.addEventListener(
        "click",
        () => {

          const question =
            button.dataset.question;

          if (
            button.classList.contains(
              "suggestion"
            ) ||
            button.classList.contains(
              "command-item"
            )
          ) {

            const input =
              document.getElementById(
                "copilotInput"
              );

            if (input) {
              input.value =
                question;
            }

            sendCopilotMessage(
              question
            );

          }

        }
      );

    });

}

async function sendCopilotMessage(
  providedQuestion
) {

  const input =
    document.getElementById(
      "copilotInput"
    );

  const question =
    providedQuestion ||
    input?.value.trim();

  if (!question || state.copilotSending) return;

  state.copilotSending = true;
  const sendButton = document.getElementById("copilotSend");
  if (sendButton) sendButton.disabled = true;

  if (input) {
    input.value = "";
  }

  appendChatMessage(
    "user",
    question
  );

  appendChatMessage(
    "assistant",
    "Analyzing your customer data..."
  );

  try {

    const result =
      await api(
        "/api/ai/copilot",
        {
          method: "POST",
          body: JSON.stringify({
            question,
            customers:
              state.customers
          })
        }
      );

    removeTypingMessage();

    appendChatMessage(
      "assistant",
      result.answer ||
        buildLocalCopilotAnswer(
          question
        )
    );

  } catch (error) {

    console.error(error);

    removeTypingMessage();

    appendChatMessage(
      "assistant",
      buildLocalCopilotAnswer(
        question
      )
    );

  } finally {

    state.copilotSending = false;
    if (sendButton) sendButton.disabled = false;

  }

}

function appendChatMessage(
  role,
  text
) {

  const container =
    document.getElementById(
      "chatMessages"
    );

  if (!container) return;

  const wrapper =
    document.createElement(
      "div"
    );

  wrapper.className =
    `chat-message ${role}`;

  wrapper.innerHTML = `

    <div class="message-avatar">
      ${role === "assistant" ? "✦" : "SB"}
    </div>

    <div class="message-content">

      <strong>
        ${role === "assistant"
          ? "ChurnShield AI"
          : "You"}
      </strong>

      <p>
        ${escapeHtml(text)}
      </p>

    </div>

  `;

  container.appendChild(
    wrapper
  );

  container.scrollTop =
    container.scrollHeight;

}

function removeTypingMessage() {

  const container =
    document.getElementById(
      "chatMessages"
    );

  if (!container) return;

  const messages =
    container.querySelectorAll(
      ".chat-message"
    );

  const last =
    messages[messages.length - 1];

  if (
    last &&
    last.textContent.includes(
      "Analyzing your customer data"
    )
  ) {

    last.remove();

  }

}

/* ============================================================
   PRIORITY
============================================================ */

async function renderPriority() {

  const container =
    document.getElementById(
      "priorityList"
    );

  if (!container) return;

  try {

    const customers =
      await api(
        "/api/priority"
      );

    container.innerHTML =
      customers
        .map(
          (customer, index) => `
            <div
              class="priority-card"
              data-customer-id="${customer.id}"
              style="cursor:pointer"
            >

              <div class="priority-rank">
                #${index + 1}
              </div>

              <div class="priority-company">

                <strong>
                  ${escapeHtml(customer.companyName)}
                </strong>

                <span>
                  ${escapeHtml(customer.industry)}
                </span>

              </div>

              <div class="priority-value">

                <span>Risk</span>

                <strong class="${riskTextClass(customer.riskLevel)}">
                  ${customer.churnProbability}%
                </strong>

              </div>

              <div class="priority-value">

                <span>ARR</span>

                <strong>
                  ${formatCurrency(customer.arr)}
                </strong>

              </div>

              <div class="priority-value">

                <span>Renewal</span>

                <strong>
                  ${formatDate(customer.renewalDate)}
                </strong>

              </div>

              <div class="priority-company">

                <span>Primary signal</span>

                <strong>
                  ${formatFactorName(
                    customer.riskFactors?.[0]?.name ||
                    "Customer health"
                  )}
                </strong>

              </div>

              <div>

                <span class="risk-badge ${riskCssClass(customer.riskLevel)}">
                  ${formatRisk(customer.riskLevel)}
                </span>

                <div class="priority-actions">
                  <button
                    class="small-button"
                    data-priority-action="open"
                    data-customer-id="${customer.id}"
                  >
                    Open
                  </button>

                  <button
                    class="small-button"
                    data-priority-action="create"
                    data-customer-id="${customer.id}"
                  >
                    Create action
                  </button>

                  <button
                    class="small-button"
                    data-priority-action="snooze"
                    data-customer-id="${customer.id}"
                  >
                    Snooze
                  </button>
                </div>

              </div>

            </div>
          `
        )
        .join("");

    container
      .querySelectorAll(
        "[data-customer-id]"
      )
      .forEach(card => {

        card.addEventListener(
          "click",
          () =>
            openCustomer(
              card.dataset.customerId
            )
        );

      });

    container
      .querySelectorAll(
        "[data-priority-action]"
      )
      .forEach(button => {

        button.addEventListener(
          "click",
          event => {

            event.stopPropagation();

            const customer =
              customers.find(
                item =>
                  item.id ===
                  button.dataset.customerId
              );

            if (!customer) return;

            if (
              button.dataset.priorityAction ===
              "open"
            ) {

              openCustomer(customer.id);
              return;

            }

            createPriorityIntervention(
              customer,
              button.dataset.priorityAction ===
              "snooze"
            );

          }
        );

      });

  } catch (error) {

    console.error(error);

  }

}

function renderPriorityTable() {

  const tbody =
    document.getElementById(
      "priorityTable"
    );

  if (!tbody) return;

  const customers =
    [...state.customers]
      .sort(
        (a, b) =>
          b.churnProbability -
          a.churnProbability
      )
      .slice(0, 6);

  tbody.innerHTML =
    customers
      .map(
        customer => `
          <tr
            data-customer-id="${customer.id}"
            style="cursor:pointer"
          >

            <td>

              <div class="customer-name-cell">

                <div class="company-avatar">
                  ${initials(customer.companyName)}
                </div>

                <div class="company-info">

                  <strong>
                    ${escapeHtml(customer.companyName)}
                  </strong>

                  <span>
                    ${escapeHtml(customer.industry)}
                  </span>

                </div>

              </div>

            </td>

            <td>
              <span class="risk-badge ${riskCssClass(customer.riskLevel)}">
                ${customer.churnProbability}%
              </span>
            </td>

            <td>
              <span class="health-number ${healthClass(customer.healthScore)}">
                ${customer.healthScore}
              </span>
            </td>

            <td>
              ${formatCurrency(customer.arr)}
            </td>

            <td>
              ${formatDate(customer.renewalDate)}
            </td>

            <td>
              ${formatFactorName(
                customer.riskFactors?.[0]?.name ||
                "Engagement"
              )}
            </td>

            <td>
              →
            </td>

          </tr>
        `
      )
      .join("");

  tbody
    .querySelectorAll(
      "[data-customer-id]"
    )
    .forEach(row => {

      row.addEventListener(
        "click",
        () =>
          openCustomer(
            row.dataset.customerId
          )
      );

    });

}

/* ============================================================
   INSIGHTS
============================================================ */

function renderInsights() {

  if (!state.dashboard) return;

  const d =
    state.dashboard;

  const critical =
    state.customers.filter(
      c =>
        c.riskLevel ===
        "CRITICAL"
    ).length;

  const atRisk =
    state.customers.filter(
      c =>
        c.riskLevel ===
        "AT_RISK"
    ).length;

  const declining =
    state.customers.filter(
      c =>
        c.healthScore <
        c.previousHealthScore
    ).length;

  setText(
    "executiveSummary",
    `Your portfolio currently has ${critical} critical and ${atRisk} at-risk accounts, with approximately ${formatCurrency(d.revenueAtRisk)} in expected revenue exposure. ${declining} customers are showing declining health.`
  );

  renderFactors();
  renderMomentum();
  renderRevenueChart();

}

function renderFactors() {

  const container =
    document.getElementById(
      "factorList"
    );

  if (!container) return;

  const counts = {};

  state.customers
    .forEach(customer => {

      (customer.riskFactors || [])
        .slice(0, 3)
        .forEach(factor => {

          counts[factor.name] =
            (counts[factor.name] || 0) + 1;

        });

    });

  const sorted =
    Object.entries(counts)
      .sort(
        (a, b) =>
          b[1] - a[1]
      )
      .slice(0, 5);

  const max =
    sorted[0]?.[1] || 1;

  container.innerHTML =
    sorted
      .map(
        ([name, count]) => `
          <div class="factor-row">

            <div class="factor-row-top">
              <strong>
                ${formatFactorName(name)}
              </strong>

              <span>
                ${count} accounts
              </span>
            </div>

            <div class="factor-bar">
              <span
                style="width:${(count / max) * 100}%"
              ></span>
            </div>

          </div>
        `
      )
      .join("");

}

function renderMomentum() {

  const container =
    document.getElementById(
      "momentumCard"
    );

  if (!container) return;

  const improving =
    state.customers.filter(
      c =>
        c.healthScore >
        c.previousHealthScore
    ).length;

  const declining =
    state.customers.filter(
      c =>
        c.healthScore <
        c.previousHealthScore
    ).length;

  const stable =
    state.customers.length -
    improving -
    declining;

  container.innerHTML = `

    <div class="momentum-stat">
      <span>Improving</span>
      <strong class="trend-up">
        ↑ ${improving}
      </strong>
    </div>

    <div class="momentum-stat">
      <span>Declining</span>
      <strong class="trend-down">
        ↓ ${declining}
      </strong>
    </div>

    <div class="momentum-stat">
      <span>Stable</span>
      <strong>
        → ${stable}
      </strong>
    </div>

  `;

}

/* ============================================================
   CHARTS
============================================================ */

function renderHealthChart() {

  const canvas =
    document.getElementById(
      "healthChart"
    );

  if (!canvas) return;

  if (typeof Chart === "undefined") {

    canvas.parentElement.innerHTML = `
      <div class="empty-state">
        <strong>Chart unavailable</strong>
        <p>Portfolio metrics remain available in the surrounding views.</p>
      </div>
    `;

    return;

  }

  const counts = {
    Healthy:
      state.customers.filter(
        c =>
          c.riskLevel ===
          "HEALTHY"
      ).length,

    Watch:
      state.customers.filter(
        c =>
          c.riskLevel ===
          "WATCH"
      ).length,

    "At Risk":
      state.customers.filter(
        c =>
          c.riskLevel ===
          "AT_RISK"
      ).length,

    Critical:
      state.customers.filter(
        c =>
          c.riskLevel ===
          "CRITICAL"
      ).length
  };

  destroyChart(
    "health"
  );

  state.charts.health =
    new Chart(
      canvas,
      {
        type: "bar",

        data: {
          labels:
            Object.keys(counts),

          datasets: [
            {
              data:
                Object.values(counts),

              borderRadius: 6,

              backgroundColor: [
                "#47d7a4",
                "#f5b74f",
                "#ff8a65",
                "#ff5d73"
              ],

              borderWidth: 0
            }
          ]
        },

        options: chartOptions()
      }
    );

}

function renderRevenueChart() {

  const canvas =
    document.getElementById(
      "revenueChart"
    );

  if (!canvas) return;

  if (typeof Chart === "undefined") {

    canvas.parentElement.innerHTML = `
      <div class="empty-state">
        <strong>Chart unavailable</strong>
        <p>Revenue exposure remains available in the KPI and insights views.</p>
      </div>
    `;

    return;

  }

  const segments = {};

  state.customers
    .forEach(customer => {

      const industry =
        customer.industry;

      segments[industry] =
        (segments[industry] || 0) +
        customer.arr *
        (
          customer.churnProbability /
          100
        );

    });

  const sorted =
    Object.entries(
      segments
    )
      .sort(
        (a, b) =>
          b[1] - a[1]
      )
      .slice(0, 8);

  destroyChart(
    "revenue"
  );

  state.charts.revenue =
    new Chart(
      canvas,
      {
        type: "bar",

        data: {

          labels:
            sorted.map(
              item => item[0]
            ),

          datasets: [
            {
              data:
                sorted.map(
                  item => Math.round(item[1])
                ),

              backgroundColor:
                "#8b7cff",

              borderRadius: 6,

              borderWidth: 0
            }
          ]

        },

        options: {
          ...chartOptions(),

          indexAxis: "y"
        }

      }
    );

}

function chartOptions() {

  return {

    responsive: true,

    maintainAspectRatio: false,

    plugins: {
      legend: {
        display: false
      }
    },

    scales: {

      x: {
        grid: {
          color:
            "rgba(255,255,255,0.04)"
        },

        ticks: {
          color: "#7f8998",
          font: {
            size: 9
          }
        }
      },

      y: {
        grid: {
          display: false
        },

        ticks: {
          color: "#aeb6c3",
          font: {
            size: 9
          }
        }
      }

    }

  };

}

function destroyChart(
  name
) {

  if (
    state.charts[name]
  ) {

    state.charts[name].destroy();

    state.charts[name] =
      null;

  }

}

/* ============================================================
   DEMO SCENARIOS
============================================================ */

function setupScenarioModal() {

  const modal =
    document.getElementById("scenarioModal");

  if (!modal) return;

  /* The modal is hidden by default. */
  modal.classList.remove("open", "closing");
  modal.setAttribute("aria-hidden", "true");
  modal.style.pointerEvents = "none";

  /* Bind exactly once. */
  if (modal.dataset.bound === "true") {
    return;
  }

  modal.dataset.bound = "true";

  modal
    .querySelectorAll("[data-scenario]")
    .forEach(button => {
      button.type = "button";
      button.addEventListener(
        "click",
        event => {
          event.preventDefault();
          event.stopPropagation();
          runScenario(button.dataset.scenario);
        }
      );
    });

  /* Defensive direct close binding. */
  modal
    .querySelectorAll(".modal-close, [data-close-modal]")
    .forEach(button => {
      button.type = "button";
      button.addEventListener(
        "click",
        event => {
          event.preventDefault();
          event.stopPropagation();
          closeModal(modal.id);
        }
      );
    });

  /* Clicking the actual backdrop closes the modal. */
  modal.addEventListener(
    "click",
    event => {
      if (event.target === modal) {
        closeModal(modal.id);
      }
    }
  );

}

function setupModalKeyboard() {

  if (window.__churnShieldModalKeyboardReady) {
    return;
  }

  window.__churnShieldModalKeyboardReady = true;

  document.addEventListener(
    "keydown",
    event => {
      if (event.key !== "Escape") {
        return;
      }

      const openModals = [
        ...document.querySelectorAll(
          ".modal-overlay.open"
        )
      ];

      if (!openModals.length) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      const modal =
        openModals[openModals.length - 1];

      closeModal(modal.id);
    },
    true
  );

}

function injectModalStyles() {

  if (
    document.getElementById(
      "churnshield-modal-safety"
    )
  ) {
    return;
  }

  const style =
    document.createElement("style");

  style.id =
    "churnshield-modal-safety";

  style.textContent = `
    body.modal-open {
      overflow: hidden !important;
    }

    .modal-overlay {
      pointer-events: none;
      z-index: 9999;
    }

    .modal-overlay.open {
      pointer-events: auto !important;
    }

    .modal-overlay.closing {
      pointer-events: none !important;
      opacity: 0 !important;
      visibility: hidden !important;
    }

    .modal-overlay .modal {
      position: relative;
      z-index: 10000;
      pointer-events: auto !important;
    }

    .modal-overlay .modal-close {
      position: absolute !important;
      top: 12px !important;
      right: 12px !important;
      z-index: 10001 !important;
      pointer-events: auto !important;
      cursor: pointer !important;
    }

    @media (prefers-reduced-motion: reduce) {
      .modal-overlay,
      .modal-overlay .modal {
        transition: none !important;
      }
    }
  `;

  document.head.appendChild(style);

}

function openScenarioModal() {

  const modal =
    document.getElementById("scenarioModal");

  if (!modal) {
    return;
  }

  state.modalReturnFocus =
    document.activeElement;

  modal.classList.remove("closing");
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  modal.style.pointerEvents = "auto";

  document.body.classList.add("modal-open");

  requestAnimationFrame(() => {
    modal
      .querySelector(".modal-close")
      ?.focus();
  });

}

function closeModal(id) {

  const modal =
    document.getElementById(id);

  if (!modal) {
    return;
  }

  modal.classList.remove("open");
  modal.classList.add("closing");
  modal.setAttribute("aria-hidden", "true");
  modal.style.pointerEvents = "none";

  document.body.classList.remove("modal-open");

  const previous =
    state.modalReturnFocus;

  state.modalReturnFocus = null;

  if (
    previous &&
    typeof previous.focus === "function" &&
    document.contains(previous)
  ) {
    requestAnimationFrame(() => {
      try {
        previous.focus();
      } catch {}
    });
  }

  window.setTimeout(() => {
    modal.classList.remove("closing");
    modal.style.pointerEvents = "none";
  }, 240);

}

function closeAllModals() {

  document
    .querySelectorAll(".modal-overlay.open")
    .forEach(modal => {
      closeModal(modal.id);
    });

  document.body.classList.remove("modal-open");

}

async function runScenario(
  scenario
) {

  closeModal("scenarioModal");

  showToast(
    "Running demo scenario..."
  );

  try {

    const result =
      await api(
        "/api/demo/scenario",
        {
          method: "POST",
          body: JSON.stringify({
            scenario
          })
        }
      );

    if (
      Array.isArray(result.customers)
    ) {
      state.customers =
        result.customers;
    }

    if (
      result.customer
    ) {
      state.currentCustomer =
        result.customer;
    }

    if (
      result.intervention
    ) {
      state.interventions = [
        result.intervention,
        ...state.interventions.filter(
          item =>
            item.id !==
            result.intervention.id
        )
      ];
    }

    await refreshDashboard();

    renderCustomers();
    renderPriority();
    renderInsights();
    renderInterventions();
    populateFilters();

    await refreshAIStatus();

    showToast(
      result.message ||
      "Scenario completed."
    );

  } catch (error) {

    console.error(
      "[DEMO SCENARIO]",
      error
    );

    showToast(
      error.message ||
      "Demo scenario failed.",
      true
    );

  }

}

/* ============================================================
   INTERVENTIONS
============================================================ */

function renderInterventions() {

  const todo =
    document.getElementById(
      "todoInterventions"
    );

  const progress =
    document.getElementById(
      "progressInterventions"
    );

  const completed =
    document.getElementById(
      "completedInterventions"
    );

  if (!todo) return;

  const groups = {
    todo: [],
    progress: [],
    completed: []
  };

  state.interventions
    .forEach(item => {

      if (
        item.status ===
        "completed"
      ) {
        groups.completed.push(item);
      } else if (
        item.status ===
        "in_progress"
      ) {
        groups.progress.push(item);
      } else {
        groups.todo.push(item);
      }

    });

  todo.innerHTML =
    renderInterventionCards(
      groups.todo
    );

  progress.innerHTML =
    renderInterventionCards(
      groups.progress
    );

  completed.innerHTML =
    renderInterventionCards(
      groups.completed
    );

  setText(
    "todoCount",
    groups.todo.length
  );

  setText(
    "progressCount",
    groups.progress.length
  );

  setText(
    "completedCount",
    groups.completed.length
  );

  document
    .querySelectorAll(
      "[data-intervention-status]"
    )
    .forEach(button => {

      button.addEventListener(
        "click",
        () =>
          updateInterventionStatus(
            button.dataset.interventionId,
            button.dataset.interventionStatus
          )
      );

    });

}

async function createPriorityIntervention(
  customer,
  snooze = false
) {

  try {

    const recommendation =
      await api(
        "/api/ai/recommendations",
        {
          method: "POST",
          body: JSON.stringify({ customer })
        }
      );

    const first =
      recommendation.recommendations?.[0] ||
      {
        action: "Schedule customer recovery call",
        expectedImpact: "Restore engagement."
      };

    let intervention =
      await api(
        "/api/interventions",
        {
          method: "POST",
          body: JSON.stringify({
            customerId: customer.id,
            title: first.action,
            type: "AI Recommendation",
            owner: customer.accountOwner,
            expectedImpact: first.expectedImpact
          })
        }
      );

    if (snooze) {

      intervention =
        await api(
          `/api/interventions/${intervention.id}`,
          {
            method: "PATCH",
            body: JSON.stringify({ status: "snoozed" })
          }
        );

    }

    state.interventions = [
      intervention,
      ...state.interventions.filter(
        item => item.id !== intervention.id
      )
    ];

    renderInterventions();

    showToast(
      snooze
        ? "Action snoozed for follow-up."
        : "AI-recommended intervention created."
    );

  } catch (error) {

    console.error(error);
    showToast("Unable to create action.", true);

  }

}

function renderInterventionCards(
  items
) {

  if (!items.length) {

    return `
      <div class="empty-state">
        <strong>Nothing here</strong>
        <p>No interventions.</p>
      </div>
    `;

  }

  return items
    .map(
      item => `
        <div class="intervention-card">

          <strong>
            ${escapeHtml(
              item.title ||
              "Customer intervention"
            )}
          </strong>

          <p>
            ${escapeHtml(
              item.description ||
              ""
            )}
          </p>

          <span class="intervention-tag">
            ${escapeHtml(
              item.type ||
              "Action"
            )}
          </span>

          <p>
            Status: ${escapeHtml(
              formatSentiment(item.status || "recommended")
            )}
          </p>

          <div class="intervention-actions">
            ${item.status !== "completed" ? `
              <button
                class="small-button"
                data-intervention-id="${item.id}"
                data-intervention-status="in_progress"
              >
                Start
              </button>
              <button
                class="small-button"
                data-intervention-id="${item.id}"
                data-intervention-status="completed"
              >
                Complete
              </button>
            ` : `
              <span class="intervention-tag">ARR protected: ${formatCurrency(item.revenueProtected || 0)}</span>
            `}
          </div>

        </div>
      `
    )
    .join("");

}

async function updateInterventionStatus(
  interventionId,
  status
) {

  try {

    const updated =
      await api(
        `/api/interventions/${interventionId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status })
        }
      );

    state.interventions =
      state.interventions.map(
        item =>
          item.id === updated.id
            ? updated
            : item
      );

    await refreshDashboard();
    renderInterventions();

    showToast(
      status === "completed"
        ? `Intervention completed. ${formatCurrency(updated.revenueProtected || 0)} protected.`
        : "Intervention moved to In Progress."
    );

  } catch (error) {

    console.error(error);
    showToast("Unable to update intervention.", true);

  }

}

/* ============================================================
   ALERTS
============================================================ */

function setupAlerts() {

  document
    .getElementById(
      "closeAlerts"
    )
    ?.addEventListener(
      "click",
      () => {
        document
          .getElementById("alertPanel")
          ?.classList.remove("open");
      }
    );

  document
    .getElementById("markAllAlertsRead")
    ?.addEventListener("click", markAllAlertsRead);

  document
    .getElementById("settingsOpenAlerts")
    ?.addEventListener("click", () => {
      document
        .getElementById("alertPanel")
        ?.classList.add("open");
      renderLiveAlerts();
    });

  document
    .getElementById("settingsOpenCopilot")
    ?.addEventListener("click", () => {
      document
        .getElementById("alertPanel")
        ?.classList.remove("open");
      navigateTo("copilot");
    });

  document
    .getElementById("refreshSettingsButton")
    ?.addEventListener("click", refreshSettings);

  renderLiveAlerts();

}

async function renderLiveAlerts() {

  const list =
    document.getElementById("alertList");

  const badge =
    document.getElementById("notificationBadge");

  if (!list && !badge) return;

  try {

    const response =
      await api("/api/dashboard");

    const alerts =
      Array.isArray(response.alerts)
        ? response.alerts
        : [];

    const unread =
      alerts.filter(item => !item.read);

    if (badge) {
      badge.textContent = String(unread.length);
      badge.style.display = unread.length ? "grid" : "none";
    }

    if (!list) return;

    if (!alerts.length) {
      list.innerHTML = `
        <div class="alert-empty">
          <strong>All clear</strong>
          <p>No active retention alerts right now.</p>
        </div>`;
      return;
    }

    list.innerHTML = alerts
      .slice(0, 8)
      .map(alert => `
        <button
          type="button"
          class="alert-item ${alert.level === "critical" ? "critical-alert" : ""} ${alert.read ? "read-alert" : ""}"
          data-alert-id="${escapeHtml(alert.id)}"
        >
          <span>${alert.level === "success" ? "✓" : alert.level === "critical" ? "⚠" : "◇"}</span>
          <div>
            <strong>${escapeHtml(alert.title || "Retention signal")}</strong>
            <p>${escapeHtml(alert.detail || "New customer signal detected.")}</p>
            <small>${formatDate(alert.createdAt)}</small>
          </div>
          ${alert.read ? "<em>Read</em>" : "<em>New</em>"}
        </button>
      `)
      .join("");

    list
      .querySelectorAll("[data-alert-id]")
      .forEach(button => {
        button.addEventListener("click", async () => {
          const alert = alerts.find(
            item => item.id === button.dataset.alertId
          );

          if (!alert) return;

          await api("/api/alerts/read", {
            method: "POST",
            body: JSON.stringify({ ids: [alert.id] })
          }).catch(() => {});

          document
            .getElementById("alertPanel")
            ?.classList.remove("open");

          const customer =
            state.customers.find(c =>
              alert.detail?.includes(c.companyName)
            );

          if (customer) {
            viewCustomerDetail(customer.id);
          }

          renderLiveAlerts();
        });
      });

  } catch (error) {
    console.error("[ALERTS]", error);
    if (list) {
      list.innerHTML = `
        <div class="alert-empty">
          <strong>Unable to load alerts</strong>
          <p>Try refreshing the status.</p>
        </div>`;
    }
  }
}

async function markAllAlertsRead() {

  try {
    await api("/api/alerts/read", {
      method: "POST",
      body: JSON.stringify({ all: true })
    });

    await renderLiveAlerts();
    showToast("All alerts marked as read.");

  } catch (error) {
    console.error(error);
    showToast("Unable to update alerts.", true);
  }

}

async function refreshSettings() {

  const button =
    document.getElementById("refreshSettingsButton");

  if (button) button.disabled = true;

  try {

    const [status, dashboard, interventions] =
      await Promise.all([
        api("/api/ai/status"),
        api("/api/dashboard"),
        api("/api/interventions")
      ]);

    state.aiStatus = status;

    setText("settingsProvider", status.provider || "—");
    setText("settingsMode", status.mode || state.aiMode || "auto");
    setText("settingsModel", status.model || "—");
    setText(
      "settingsLastSuccess",
      status.lastSuccessfulAt
        ? formatDate(status.lastSuccessfulAt)
        : "No successful call yet"
    );
    setText("settingsCustomers", dashboard.totalCustomers ?? state.customers.length);
    setText("settingsInterventions", Array.isArray(interventions) ? interventions.length : 0);
    setText(
      "settingsAlerts",
      Array.isArray(dashboard.alerts)
        ? dashboard.alerts.filter(item => !item.read).length
        : 0
    );

    const connected =
      status.provider === "Groq" && !status.fallback;

    const badge =
      document.getElementById("settingsProviderBadge");

    if (badge) {
      badge.textContent = connected ? "CONNECTED" : "FALLBACK";
      badge.classList.toggle("healthy", connected);
    }

    setText(
      "settingsAiStatus",
      connected
        ? "Groq AI is connected and ready."
        : status.lastError
          ? `Groq unavailable: ${status.lastError}`
          : "Deterministic AI fallback is active."
    );

    renderLiveAlerts();
    showToast("Settings refreshed.");

  } catch (error) {
    console.error("[SETTINGS]", error);
    showToast("Unable to refresh settings.", true);
  } finally {
    if (button) button.disabled = false;
  }

}


/* ============================================================
   LOCAL FALLBACK INTELLIGENCE
============================================================ */

function buildLocalRiskExplanation(
  customer
) {

  const factors =
    customer.riskFactors || [];

  if (
    customer.riskLevel ===
    "HEALTHY"
  ) {

    return `
      ${customer.companyName} appears healthy with a
      ${customer.churnProbability}% estimated churn probability.
      Product engagement, feature adoption and customer sentiment
      currently provide positive retention signals.
    `;

  }

  const explanations = [];

  if (
    customer.usageChangePercent < -15
  ) {

    explanations.push(
      `product usage has declined ${Math.abs(customer.usageChangePercent)}%`
    );

  }

  if (
    customer.daysSinceLastActivity >= 7
  ) {

    explanations.push(
      `the account has been inactive for ${customer.daysSinceLastActivity} days`
    );

  }

  if (
    customer.unresolvedTickets > 0
  ) {

    explanations.push(
      `${customer.unresolvedTickets} support issue(s) remain unresolved`
    );

  }

  if (
    customer.nps <
    customer.previousNps
  ) {

    explanations.push(
      `NPS has fallen from ${customer.previousNps} to ${customer.nps}`
    );

  }

  if (
    customer.featureAdoption < 60
  ) {

    explanations.push(
      `feature adoption is only ${customer.featureAdoption}%`
    );

  }

  if (!explanations.length) {

    explanations.push(
      "multiple customer health signals have weakened"
    );

  }

  return `
    ${customer.companyName} currently has a
    ${customer.churnProbability}% churn probability.
    The strongest warning signals are ${explanations.join(
      ", "
    )}.
    These signals indicate that the account deserves
    proactive customer-success attention.
  `;

}

function buildLocalRecommendations(
  customer
) {

  const recommendations = [];

  if (
    customer.usageChangePercent < -15
  ) {

    recommendations.push({
      priority: 1,
      action:
        "Schedule a product adoption review",
      reason:
        `Usage has declined ${Math.abs(customer.usageChangePercent)}%.`,
      impact:
        "Identify adoption blockers before they become churn drivers."
    });

  }

  if (
    customer.unresolvedTickets > 0
  ) {

    recommendations.push({
      priority:
        recommendations.length + 1,

      action:
        "Escalate unresolved support issues",

      reason:
        `${customer.unresolvedTickets} unresolved issue(s) are affecting the account.`,

      impact:
        "Reduce customer frustration and restore confidence."
    });

  }

  if (
    customer.nps <
    customer.previousNps
  ) {

    recommendations.push({
      priority:
        recommendations.length + 1,

      action:
        "Run an executive customer check-in",

      reason:
        `NPS declined from ${customer.previousNps} to ${customer.nps}.`,

      impact:
        "Understand sentiment drivers and rebuild executive alignment."
    });

  }

  if (
    customer.daysSinceLastActivity >= 7
  ) {

    recommendations.push({
      priority:
        recommendations.length + 1,

      action:
        "Launch a re-engagement campaign",

      reason:
        `The account has been inactive for ${customer.daysSinceLastActivity} days.`,

      impact:
        "Restore product engagement before renewal."
    });

  }

  if (
    !recommendations.length
  ) {

    recommendations.push({
      priority: 1,

      action:
        "Maintain proactive relationship cadence",

      reason:
        "The account currently shows healthy signals.",

      impact:
        "Protect customer health and identify future opportunities."
    });

  }

  return recommendations
    .slice(0, 4)
    .map(
      item => `
        <div class="recommendation">

          <div class="recommendation-header">
            <span class="priority-label">
              PRIORITY ${item.priority}
            </span>
          </div>

          <strong>
            ${escapeHtml(item.action)}
          </strong>

          <p>
            ${escapeHtml(item.reason)}
          </p>

          <p class="recommendation-impact">
            Expected impact:
            ${escapeHtml(item.impact)}
          </p>

        </div>
      `
    )
    .join("");

}

function buildLocalOutreach(
  customer
) {

  return `Hi ${customer.accountOwner},

I wanted to reach out because we've noticed some changes in ${customer.companyName}'s recent product engagement.

We'd love to understand how your team's experience is going and whether there are any blockers we can help resolve.

Would you be open to a quick conversation this week?

Best,
Customer Success Team`;

}

function buildLocalCopilotAnswer(
  question
) {

  const q =
    question.toLowerCase();

  if (
    q.includes("revenue") &&
    q.includes("risk")
  ) {

    return `
      Based on the current customer portfolio,
      approximately ${formatCurrency(
        state.dashboard?.revenueAtRisk || 0
      )} is exposed to churn risk.
      The exposure is concentrated among the highest-risk
      accounts.
    `;

  }

  if (
    q.includes("highest churn") ||
    q.includes("highest risk")
  ) {

    const customer =
      [...state.customers]
        .sort(
          (a, b) =>
            b.churnProbability -
            a.churnProbability
        )[0];

    if (!customer) {
      return "I couldn't find any customers.";
    }

    return `
      ${customer.companyName} currently has the highest
      churn probability at ${customer.churnProbability}%.
      Its primary warning signal is
      ${formatFactorName(
        customer.riskFactors?.[0]?.name ||
        "customer health"
      )}.
    `;

  }

  if (
    q.includes("contact") ||
    q.includes("attention")
  ) {

    const customers =
      [...state.customers]
        .sort(
          (a, b) =>
            b.churnProbability -
            a.churnProbability
        )
        .slice(0, 3);

    return `
      Your highest-priority accounts are:
      ${customers
        .map(
          (c, index) =>
            `${index + 1}. ${c.companyName} (${c.churnProbability}% risk)`
        )
        .join("; ")}.
      Start with the highest-risk account and prioritize
      customers with significant ARR and near-term renewals.
    `;

  }

  return `
    I found ${state.customers.length} customers in the
    current portfolio. I can help you identify high-risk
    accounts, analyze customer health, estimate revenue at
    risk, or prioritize retention actions.
  `;

}

/* ============================================================
   OUTREACH MODAL
============================================================ */

function showOutreachModal(
  subject,
  body
) {

  const existing =
    document.getElementById(
      "outreachModal"
    );

  if (existing) {
    existing.remove();
  }

  const modal =
    document.createElement(
      "div"
    );

  modal.id =
    "outreachModal";

  modal.className =
    "modal-overlay open";

  modal.innerHTML = `

    <div class="modal">

      <button
        class="modal-close"
        id="closeOutreach"
      >
        ×
      </button>

      <div class="modal-icon">
        ✦
      </div>

      <div class="eyebrow">
        AI RETENTION OUTREACH
      </div>

      <h2>
        Personalized message
      </h2>

      <p>
        Generated using the customer's current health,
        engagement and risk signals.
      </p>

      <div class="panel"
        style="margin-top:15px;background:#0b1017"
      >

        <div class="eyebrow">
          SUBJECT
        </div>

        <strong
          id="outreachSubject"
          style="font-size:11px"
        >
          ${escapeHtml(subject)}
        </strong>

        <div
          style="
            height:1px;
            background:var(--border);
            margin:15px 0;
          "
        ></div>

        <div class="eyebrow">
          MESSAGE
        </div>

        <p
          id="outreachBody"
          style="
            color:var(--muted-light);
            font-size:10px;
            line-height:1.7;
            white-space:pre-line;
          "
        >
          ${escapeHtml(body)}
        </p>

      </div>

      <button
        class="primary-button"
        id="copyOutreach"
        style="margin-top:8px;width:100%"
      >
        Copy Message
      </button>

    </div>

  `;

  document.body.appendChild(
    modal
  );

  document
    .getElementById(
      "closeOutreach"
    )
    ?.addEventListener(
      "click",
      () => modal.remove()
    );

  document
    .getElementById(
      "copyOutreach"
    )
    ?.addEventListener(
      "click",
      async () => {

        const text =
          `Subject: ${subject}\n\n${body}`;

        try {

          await navigator.clipboard.writeText(
            text
          );

          showToast(
            "Message copied."
          );

        } catch {

          showToast(
            "Unable to copy message.",
            true
          );

        }

      }
    );

}

/* ============================================================
   HELPERS
============================================================ */

function setText(
  id,
  value
) {

  const element =
    document.getElementById(id);

  if (element) {
    element.textContent =
      value;
  }

}

function formatCurrency(
  value
) {

  const number =
    Number(value || 0);

  if (
    number >= 1000000
  ) {

    return `$${(
      number / 1000000
    ).toFixed(1)}M`;

  }

  if (
    number >= 1000
  ) {

    return `$${Math.round(
      number / 1000
    )}K`;

  }

  return `$${Math.round(
    number
  )}`;

}

function formatDate(
  value
) {

  if (!value) return "—";

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return value;
  }

  return date.toLocaleDateString(
    "en-US",
    {
      month: "short",
      day: "numeric"
    }
  );

}

function initials(
  name
) {

  return String(name)
    .split(" ")
    .slice(0, 2)
    .map(
      part =>
        part[0]
    )
    .join("")
    .toUpperCase();

}

function riskCssClass(
  risk
) {

  switch (
    String(risk).toUpperCase()
  ) {

    case "CRITICAL":
      return "critical";

    case "AT_RISK":
      return "at-risk";

    case "WATCH":
      return "watch";

    default:
      return "healthy";

  }

}

function riskTextClass(
  risk
) {

  switch (
    String(risk).toUpperCase()
  ) {

    case "CRITICAL":
    case "AT_RISK":
      return "danger-text";

    case "WATCH":
      return "warning-text";

    default:
      return "trend-up";

  }

}

function healthClass(
  score
) {

  if (score >= 75) {
    return "good";
  }

  if (score >= 50) {
    return "medium";
  }

  return "bad";

}

function formatRisk(
  risk
) {

  return String(
    risk || "UNKNOWN"
  )
    .replace(
      "_",
      " "
    );

}

function formatSentiment(
  sentiment
) {

  return String(
    sentiment || ""
  )
    .replace(
      "_",
      " "
    )
    .replace(
      /\b\w/g,
      char =>
        char.toUpperCase()
    );

}

function formatFactorName(
  name
) {

  const names = {

    usageDecline:
      "Usage Decline",

    inactivity:
      "Inactivity",

    supportProblems:
      "Support Problems",

    sentiment:
      "Negative Sentiment",

    nps:
      "NPS",

    featureAdoption:
      "Feature Adoption",

    renewalProximity:
      "Renewal Proximity",

    engagement:
      "Engagement"

  };

  return (
    names[name] ||
    String(name || "")
      .replace(
        /([A-Z])/g,
        " $1"
      )
      .replace(
        /^./,
        char =>
          char.toUpperCase()
      )
  );

}

function detailMetric(
  label,
  value
) {

  return `
    <div class="detail-metric">

      <span>
        ${escapeHtml(label)}
      </span>

      <strong>
        ${escapeHtml(String(value))}
      </strong>

    </div>
  `;

}

function escapeHtml(
  value
) {

  return String(
    value ?? ""
  )
    .replace(
      /&/g,
      "&amp;"
    )
    .replace(
      /</g,
      "&lt;"
    )
    .replace(
      />/g,
      "&gt;"
    )
    .replace(
      /"/g,
      "&quot;"
    )
    .replace(
      /'/g,
      "&#039;"
    );

}

function showToast(
  message,
  error = false
) {

  const toast =
    document.getElementById(
      "toast"
    );

  const messageEl =
    document.getElementById(
      "toastMessage"
    );

  const icon =
    document.getElementById(
      "toastIcon"
    );

  if (!toast) return;

  messageEl.textContent =
    message;

  icon.textContent =
    error ? "!" : "✓";

  icon.style.color =
    error
      ? "var(--danger)"
      : "var(--success)";

  toast.classList.add(
    "show"
  );

  clearTimeout(
    showToast.timer
  );

  showToast.timer =
    setTimeout(
      () => {
        toast.classList.remove(
          "show"
        );
      },
      2600
    );

}

function hideToast() {

  const toast =
    document.getElementById(
      "toast"
    );

  toast?.classList.remove(
    "show"
  );

}

/* ============================================================
   CHURNSHIELD FINAL UI + FUNCTIONALITY HOTFIX
   Appended patch: safe overrides for the live build.
============================================================ */

(function churnShieldFinalHotfix() {
  "use strict";

  function textNorm(value) {
    return String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function firstLeafContaining(text) {
    const wanted = textNorm(text);

    return [...document.querySelectorAll("body *")]
      .find(element => {
        if (element.children.length > 0) return false;
        return textNorm(element.textContent) === wanted;
      });
  }

  function findPanelByHeading(text) {
    const wanted = textNorm(text);

    const heading = [...document.querySelectorAll(
      "h1,h2,h3,h4,h5,h6,[role='heading']"
    )].find(element =>
      textNorm(element.textContent) === wanted
    );

    if (!heading) return null;

    return (
      heading.closest(
        ".panel,.card,.insight-card,.section-card,section,article"
      ) ||
      heading.parentElement?.parentElement ||
      heading.parentElement
    );
  }

  function riskColor(level) {
    const normalized = textNorm(level);

    if (normalized.includes("critical")) return "#F43F5E";
    if (normalized.includes("at risk")) return "#F59E0B";
    if (normalized.includes("watch")) return "#FBBF24";
    return "#10B981";
  }

  function highestPriorityCustomers() {
    return [...(state.customers || [])]
      .sort((a, b) => {
        const scoreA =
          Number(a.churnProbability || 0) * 0.72 +
          Number(a.arr || 0) / 500000 +
          Math.max(
            0,
            Number(a.unresolvedTickets || 0) * 2
          );

        const scoreB =
          Number(b.churnProbability || 0) * 0.72 +
          Number(b.arr || 0) / 500000 +
          Math.max(
            0,
            Number(b.unresolvedTickets || 0) * 2
          );

        return scoreB - scoreA;
      })
      .slice(0, 3);
  }

  /* ------------------------------------------------------------
     AI SIGNAL CENTER — never leave the demo placeholder stuck.
  ------------------------------------------------------------ */

  function renderAISignalsFinal() {
    const customersList = highestPriorityCustomers();

    let container =
      document.getElementById("aiSignalsContainer") ||
      document.querySelector("[data-ai-signals]");

    const loadingNode = firstLeafContaining(
      "Loading AI signals..."
    );

    if (!container && loadingNode) {
      const candidate =
        loadingNode.closest(
          ".ai-signal-card,.signal-card,.alert-card,.insight-card"
        ) || loadingNode.parentElement;

      if (candidate) {
        container = document.createElement("div");
        container.id = "aiSignalsContainer";
        candidate.replaceChildren(container);
      }
    }

    if (!container) return;

    if (!customersList.length) {
      container.innerHTML = `
        <div class="cs-ai-empty">
          <div class="cs-ai-status">✓ ALL CLEAR</div>
          <strong>No emerging churn signals</strong>
          <p>The portfolio currently has no high-priority accounts.</p>
        </div>
      `;
      return;
    }

    const customer = customersList[0];
    const risk = Number(customer.churnProbability || 0);
    const arrAtRisk = Math.round(
      Number(customer.arr || 0) * risk / 100
    );
    const days = Number(
      customer.daysToRenewal ??
      Math.ceil(
        (new Date(customer.renewalDate).getTime() - Date.now()) /
          86400000
      )
    );

    const drivers = [];

    if (Number(customer.usageChangePercent || 0) < -10) {
      drivers.push(
        `Product usage ↓ ${Math.abs(Number(customer.usageChangePercent))}%`
      );
    }

    if (Number(customer.unresolvedTickets || 0) > 0) {
      drivers.push(
        `${customer.unresolvedTickets} unresolved support issue(s)`
      );
    }

    if (
      String(customer.sentiment || "")
        .toLowerCase()
        .includes("negative")
    ) {
      drivers.push("Negative customer sentiment");
    }

    if (Number.isFinite(days) && days <= 30) {
      drivers.push(`Renewal in ${Math.max(0, days)} days`);
    }

    const renderedDrivers =
      (drivers.length
        ? drivers
        : ["Customer health signals require monitoring"]
      )
        .slice(0, 4)
        .map(driver => `<div>• ${escapeHtml(driver)}</div>`)
        .join("");

    container.innerHTML = `
      <div class="cs-ai-signal">
        <div class="cs-ai-signal-head">
          <div>
            <span class="cs-eyebrow">AI SIGNAL DETECTED</span>
            <h3>${escapeHtml(customer.companyName)}</h3>
          </div>
          <span
            class="cs-risk-badge"
            style="--risk:${riskColor(customer.riskLevel)}"
          >
            ${escapeHtml(formatRisk(customer.riskLevel))}
          </span>
        </div>

        <div class="cs-signal-metrics">
          <div>
            <span>CHURN PROBABILITY</span>
            <strong>${risk}%</strong>
          </div>
          <div>
            <span>ARR AT RISK</span>
            <strong>${formatCurrency(arrAtRisk)}</strong>
          </div>
          <div>
            <span>RENEWAL</span>
            <strong>${Number.isFinite(days) ? `${Math.max(0, days)}d` : "—"}</strong>
          </div>
        </div>

        <div class="cs-signal-drivers">
          ${renderedDrivers}
        </div>

        <div class="cs-ai-signal-actions">
          <button
            type="button"
            class="small-button cs-action-primary"
            data-cs-view-customer="${escapeHtml(customer.id)}"
          >
            View Detail
          </button>
          <button
            type="button"
            class="small-button"
            data-cs-recovery="${escapeHtml(customer.id)}"
          >
            Recovery Plan
          </button>
        </div>
      </div>
    `;

    container
      .querySelector("[data-cs-view-customer]")
      ?.addEventListener("click", () => {
        viewCustomerDetail(customer.id);
      });

    container
      .querySelector("[data-cs-recovery]")
      ?.addEventListener("click", () => {
        generateRecoveryPlan(customer.id);
      });
  }

  /* ------------------------------------------------------------
     INSIGHTS — replace placeholder/static cards with live data.
  ------------------------------------------------------------ */

  function renderInsightsFinal() {
    if (!state.dashboard || !state.customers?.length) return;

    const dashboard = state.dashboard;
    const customerList = [...state.customers];

    const critical = customerList.filter(
      c => String(c.riskLevel || "").toUpperCase() === "CRITICAL"
    ).length;

    const atRisk = customerList.filter(
      c => String(c.riskLevel || "").toUpperCase() === "AT_RISK"
        || String(c.riskLevel || "").toUpperCase() === "AT RISK"
    ).length;

    const declining = customerList.filter(
      c => Number(c.healthScore || 0) < Number(c.previousHealthScore || c.healthScore || 0)
    ).length;

    const executiveText =
      `Your portfolio has ${critical} critical and ${atRisk} at-risk accounts, with ` +
      `${formatCurrency(dashboard.revenueAtRisk || 0)} in probability-weighted revenue exposure. ` +
      `${declining} customers are showing declining health.`;

    const executiveSummary =
      document.getElementById("executiveSummary") ||
      firstLeafContaining("Analyzing your customer portfolio...");

    if (executiveSummary) {
      executiveSummary.innerHTML = `
        <div class="cs-executive-summary">
          <span class="cs-eyebrow">AI EXECUTIVE SUMMARY</span>
          <strong>${escapeHtml(executiveText)}</strong>
          <div class="cs-summary-grid">
            <span><b>${critical}</b> Critical</span>
            <span><b>${atRisk}</b> At Risk</span>
            <span><b>${declining}</b> Declining</span>
            <span><b>${formatCurrency(dashboard.revenueAtRisk || 0)}</b> Exposure</span>
          </div>
        </div>
      `;
    }

    /* Top Risk Drivers */
    const factorCounts = {};

    customerList.forEach(customer => {
      (customer.riskFactors || [])
        .slice(0, 4)
        .forEach(factor => {
          const key = factor.name || "Customer health signal";
          factorCounts[key] =
            (factorCounts[key] || 0) + 1;
        });
    });

    const topDrivers = Object.entries(factorCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const driversPanel = findPanelByHeading(
      "Top Risk Drivers"
    );

    if (driversPanel) {
      driversPanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Top Risk Drivers</h2>
            <p>Signals appearing most frequently across your portfolio.</p>
          </div>
          <span class="cs-live-pill">LIVE</span>
        </div>

        <div class="cs-driver-list">
          ${topDrivers.length
            ? topDrivers.map(([name, count]) => {
                const width =
                  Math.max(
                    12,
                    (count / Math.max(1, topDrivers[0][1])) * 100
                  );

                return `
                  <div class="cs-driver-row">
                    <div>
                      <strong>${escapeHtml(formatFactorName(name))}</strong>
                      <span>${count} account${count === 1 ? "" : "s"}</span>
                    </div>
                    <div class="cs-driver-track">
                      <span style="width:${width}%"></span>
                    </div>
                  </div>
                `;
              }).join("")
            : `<div class="cs-empty-copy">No risk drivers detected.</div>`}
        </div>
      `;
    }

    /* Revenue at Risk */
    const segmentPanel = findPanelByHeading(
      "Revenue at Risk"
    );

    if (segmentPanel) {
      const segments = Array.isArray(dashboard.segments)
        ? dashboard.segments
        : [];

      const rows = segments.length
        ? segments
            .slice()
            .sort(
              (a, b) =>
                Number(
                  b.value || b.revenueAtRisk || 0
                ) -
                Number(
                  a.value || a.revenueAtRisk || 0
                )
            )
            .slice(0, 6)
        : [{
            industry: "Portfolio",
            value: Number(dashboard.revenueAtRisk || 0)
          }];

      const max = Math.max(
        1,
        ...rows.map(
          row => Number(row.value || row.revenueAtRisk || 0)
        )
      );

      segmentPanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Revenue at Risk</h2>
            <p>Probability-weighted exposure across the portfolio.</p>
          </div>
          <strong class="cs-big-money">
            ${formatCurrency(dashboard.revenueAtRisk || 0)}
          </strong>
        </div>

        <div class="cs-revenue-list">
          ${rows.map(row => {
            const value = Number(
              row.value || row.revenueAtRisk || 0
            );

            return `
              <div class="cs-revenue-row">
                <div class="cs-revenue-label">
                  <span>${escapeHtml(row.industry || "Portfolio")}</span>
                  <b>${formatCurrency(value)}</b>
                </div>
                <div class="cs-revenue-track">
                  <span style="width:${Math.max(4, (value / max) * 100)}%"></span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    /* Health Momentum */
    const momentumPanel = findPanelByHeading(
      "Health Momentum"
    );

    if (momentumPanel) {
      const improving = customerList.filter(
        c => Number(c.healthScore || 0) > Number(c.previousHealthScore || c.healthScore || 0)
      ).length;

      const decliningCount = customerList.filter(
        c => Number(c.healthScore || 0) < Number(c.previousHealthScore || c.healthScore || 0)
      ).length;

      const stable = Math.max(
        0,
        customerList.length - improving - decliningCount
      );

      momentumPanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Health Momentum</h2>
            <p>Customers improving vs declining.</p>
          </div>
          <span class="cs-live-pill">LIVE</span>
        </div>

        <div class="cs-momentum-grid">
          <div class="cs-momentum good">
            <span>Improving</span>
            <strong>${improving}</strong>
          </div>
          <div class="cs-momentum bad">
            <span>Declining</span>
            <strong>${decliningCount}</strong>
          </div>
          <div class="cs-momentum neutral">
            <span>Stable</span>
            <strong>${stable}</strong>
          </div>
        </div>

        <div class="cs-momentum-bar">
          <span
            class="good"
            style="width:${customerList.length ? (improving / customerList.length) * 100 : 0}%"
          ></span>
          <span
            class="neutral"
            style="width:${customerList.length ? (stable / customerList.length) * 100 : 0}%"
          ></span>
          <span
            class="bad"
            style="width:${customerList.length ? (decliningCount / customerList.length) * 100 : 0}%"
          ></span>
        </div>
      `;
    }
  }

  /* ------------------------------------------------------------
     INTERVENTIONS — make page data render robustly and remove
     raw-looking/incomplete presentation.
  ------------------------------------------------------------ */

  function renderInterventionsFinal() {
    const todo =
      document.getElementById("todoInterventions");

    const progress =
      document.getElementById("progressInterventions");

    const completed =
      document.getElementById("completedInterventions");

    if (!todo && !progress && !completed) return;

    const groups = {
      todo: [],
      progress: [],
      completed: []
    };

    (state.interventions || []).forEach(item => {
      const status =
        String(item.status || "recommended")
          .toLowerCase();

      if (status === "completed") {
        groups.completed.push(item);
      } else if (status === "in_progress") {
        groups.progress.push(item);
      } else {
        groups.todo.push(item);
      }
    });

    if (todo) {
      todo.innerHTML = renderInterventionCardsFinal(
        groups.todo
      );
    }

    if (progress) {
      progress.innerHTML = renderInterventionCardsFinal(
        groups.progress
      );
    }

    if (completed) {
      completed.innerHTML = renderInterventionCardsFinal(
        groups.completed
      );
    }

    setText("todoCount", groups.todo.length);
    setText("progressCount", groups.progress.length);
    setText("completedCount", groups.completed.length);

    document
      .querySelectorAll(
        "[data-intervention-status]"
      )
      .forEach(button => {
        if (button.dataset.csBound === "true") return;

        button.dataset.csBound = "true";

        button.addEventListener("click", () => {
          updateInterventionStatus(
            button.dataset.interventionId,
            button.dataset.interventionStatus
          );
        });
      });
  }

  function renderInterventionCardsFinal(items) {
    if (!items.length) {
      return `
        <div class="cs-empty-state">
          <div class="cs-empty-icon">✓</div>
          <strong>Nothing here yet</strong>
          <p>Recommended retention actions will appear in this lane.</p>
        </div>
      `;
    }

    return items
      .map(item => {
        const status =
          String(item.status || "recommended")
            .toLowerCase();

        return `
          <article class="cs-intervention-card">

            <div class="cs-intervention-head">
              <div>
                <span class="cs-eyebrow">
                  ${escapeHtml(item.type || "RETENTION ACTION")}
                </span>
                <h3>
                  ${escapeHtml(
                    item.title ||
                    item.action ||
                    "Customer recovery action"
                  )}
                </h3>
                <p>
                  ${escapeHtml(
                    item.customer ||
                    item.description ||
                    "Customer account"
                  )}
                </p>
              </div>

              <span class="cs-status ${status}">
                ${escapeHtml(
                  status.replace(/_/g, " ")
                )}
              </span>
            </div>

            <div class="cs-intervention-body">
              <div>
                <span>OWNER</span>
                <strong>
                  ${escapeHtml(item.owner || "Unassigned")}
                </strong>
              </div>

              <div>
                <span>EXPECTED IMPACT</span>
                <strong>
                  ${escapeHtml(
                    item.expectedImpact ||
                    "Reduce churn exposure"
                  )}
                </strong>
              </div>
            </div>

            <div class="cs-intervention-actions">
              ${
                status !== "completed"
                  ? `
                    <button
                      type="button"
                      class="cs-button secondary"
                      data-intervention-id="${escapeHtml(item.id)}"
                      data-intervention-status="in_progress"
                    >
                      Start
                    </button>

                    <button
                      type="button"
                      class="cs-button primary"
                      data-intervention-id="${escapeHtml(item.id)}"
                      data-intervention-status="completed"
                    >
                      Complete
                    </button>
                  `
                  : `
                    <span class="cs-completed-note">
                      ✓ Recovery action completed
                    </span>
                  `
              }
            </div>

          </article>
        `;
      })
      .join("");
  }

  /* ------------------------------------------------------------
     OUTREACH MODAL — consistent styling + robust closing.
  ------------------------------------------------------------ */

  const originalShowOutreachModal =
    window.showOutreachModal;

  function showOutreachModalFinal(
    subject,
    body
  ) {
    const existing =
      document.getElementById("outreachModal");

    existing?.remove();

    const modal =
      document.createElement("div");

    modal.id =
      "outreachModal";

    modal.className =
      "modal-overlay open cs-outreach-overlay";

    modal.setAttribute(
      "aria-hidden",
      "false"
    );

    modal.innerHTML = `
      <div
        class="cs-outreach-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csOutreachTitle"
      >

        <button
          type="button"
          class="cs-modal-close"
          data-close-modal="outreachModal"
          aria-label="Close personalized retention message"
        >
          ×
        </button>

        <div class="cs-outreach-top">
          <div class="cs-outreach-icon">✦</div>
          <div>
            <span class="cs-eyebrow">AI-GENERATED OUTREACH</span>
            <h2 id="csOutreachTitle">
              Personalized retention message
            </h2>
            <p>
              Generated from the customer's current health,
              engagement and risk signals.
            </p>
          </div>
        </div>

        <div class="cs-message-block">
          <label>SUBJECT</label>
          <div class="cs-message-subject">
            ${escapeHtml(subject || "Customer retention follow-up")}
          </div>
        </div>

        <div class="cs-message-block">
          <div class="cs-message-label-row">
            <label>MESSAGE</label>
            <button
              type="button"
              class="cs-copy-mini"
              id="csCopyOutreach"
            >
              Copy
            </button>
          </div>

          <textarea
            id="csOutreachBody"
            readonly
          >${escapeHtml(body || "")}</textarea>
        </div>

        <div class="cs-modal-footer">
          <span>
            AI-assisted draft · Review before sending
          </span>
          <button
            type="button"
            class="cs-button secondary"
            data-close-modal="outreachModal"
          >
            Close
          </button>
        </div>

      </div>
    `;

    document.body.appendChild(modal);
    document.body.classList.add("modal-open");

    modal.addEventListener("click", event => {
      if (event.target === modal) {
        closeModal("outreachModal");
      }
    });

    modal
      .querySelectorAll("[data-close-modal], .cs-modal-close")
      .forEach(button => {
        button.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          closeModal("outreachModal");
        });
      });

    modal
      .querySelector("#csCopyOutreach")
      ?.addEventListener("click", async () => {
        const text =
          `Subject: ${subject || ""}\n\n${body || ""}`;

        try {
          await navigator.clipboard.writeText(text);
          showToast("Message copied.");
        } catch {
          const textarea =
            modal.querySelector("#csOutreachBody");

          textarea?.focus();
          textarea?.select();

          showToast(
            "Message selected — press Ctrl+C to copy."
          );
        }
      });

    requestAnimationFrame(() => {
      modal
        .querySelector(".cs-modal-close")
        ?.focus();
    });
  }

  /* Expose override for callers in this file. */
  window.showOutreachModal =
    showOutreachModalFinal;

  void originalShowOutreachModal;

  /* ------------------------------------------------------------
     SETTINGS DUPLICATION / SIDEBAR SAFETY.
  ------------------------------------------------------------ */

  function fixSidebarSettings() {
    const nav =
      document.getElementById("nav") ||
      document.querySelector("nav");

    if (!nav) return;

    const settingsButtons = [
      ...nav.querySelectorAll(
        '[data-page="settings"], [data-view="settings"]'
      )
    ];

    if (settingsButtons.length > 1) {
      settingsButtons
        .slice(1)
        .forEach(button => button.remove());
    }

    nav.classList.add("cs-fixed-nav");
  }

  /* ------------------------------------------------------------
     FORCE A FINAL RENDER AFTER THE EXISTING APP FINISHES LOADING.
  ------------------------------------------------------------ */

  function runFinalUIRepair() {
    try {
      fixSidebarSettings();
      renderAISignalsFinal();
      renderInsightsFinal();
      renderInterventionsFinal();
      renderHealthDistribution();
      renderMomentum();
      renderFactors();
      renderRevenueChart();
      renderAIStatus();
      renderSidebarStatus?.();
    } catch (error) {
      console.error(
        "[ChurnShield UI repair]",
        error
      );
    }
  }

  document.addEventListener(
    "DOMContentLoaded",
    () => {
      window.setTimeout(
        runFinalUIRepair,
        250
      );

      window.setTimeout(
        runFinalUIRepair,
        1200
      );

      window.setTimeout(
        runFinalUIRepair,
        2500
      );
    },
    { once: true }
  );

  window.addEventListener(
    "hashchange",
    () => {
      window.setTimeout(
        runFinalUIRepair,
        150
      );
    }
  );

  /*
   * Re-apply on the next explicit page navigation when the
   * application changes the active page without hashchange.
   */

  const originalNavigateTo =
    window.navigateTo;

  if (typeof originalNavigateTo === "function") {
    window.navigateTo = function patchedNavigateTo(
      page,
      updateHistory = true
    ) {
      const result =
        originalNavigateTo.call(
          this,
          page,
          updateHistory
        );

      window.setTimeout(
        runFinalUIRepair,
        100
      );

      return result;
    };
  }

})();

/* ============================================================
   END FINAL UI + FUNCTIONALITY HOTFIX
============================================================ */

/* ============================================================
   CHURNSHIELD AI — FINAL LIVE UI HOTFIX
   Fixes:
   - AI Signal Center stuck on loading
   - Insights placeholder/static sections
   - raw/incomplete intervention styling hooks
   - outreach modal styling/closing
   - duplicate/overlapping Settings nav
   - resilient startup and navigation refresh
============================================================ */
(function installChurnShieldHotfix() {
  "use strict";

  const textNorm = value =>
    String(value || "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();

  function leafWithExactText(text) {
    const target = textNorm(text);
    return [...document.querySelectorAll("body *")]
      .find(el =>
        el.children.length === 0 &&
        textNorm(el.textContent) === target
      );
  }

  function panelForHeading(text) {
    const target = textNorm(text);
    const heading = [...document.querySelectorAll(
      "h1,h2,h3,h4,h5,h6,[role='heading']"
    )].find(el => textNorm(el.textContent) === target);

    if (!heading) return null;

    return (
      heading.closest(
        ".panel,.card,.insight-card,.section-card,section,article"
      ) ||
      heading.parentElement?.parentElement ||
      heading.parentElement
    );
  }

  function normalizeRisk(value) {
    return String(value || "")
      .toUpperCase()
      .replace(/\s+/g, "_");
  }

  function riskColor(level) {
    switch (normalizeRisk(level)) {
      case "CRITICAL":
        return "#F43F5E";
      case "AT_RISK":
        return "#F59E0B";
      case "WATCH":
        return "#FBBF24";
      default:
        return "#10B981";
    }
  }

  function priorityCustomers() {
    return [...(state.customers || [])]
      .sort((a, b) => {
        const scoreA =
          Number(a.churnProbability || 0) * 0.72 +
          Number(a.arr || 0) / 500000 +
          Number(a.unresolvedTickets || 0) * 2;

        const scoreB =
          Number(b.churnProbability || 0) * 0.72 +
          Number(b.arr || 0) / 500000 +
          Number(b.unresolvedTickets || 0) * 2;

        return scoreB - scoreA;
      })
      .slice(0, 3);
  }

  /* AI SIGNAL CENTER*/
  function renderAISignalsHotfix() {
    const list = priorityCustomers();

    let container =
      document.getElementById("aiSignalsContainer") ||
      document.querySelector("[data-ai-signals]");

    const loading =
      leafWithExactText("Loading AI signals...");

    if (!container && loading) {
      const card =
        loading.closest(
          ".ai-signal-card,.signal-card,.alert-card,.insight-card"
        ) || loading.parentElement;

      if (card) {
        container = document.createElement("div");
        container.id = "aiSignalsContainer";
        card.replaceChildren(container);
      }
    }

    if (!container) return;

    if (!list.length) {
      container.innerHTML = `
        <div class="cs-ai-empty">
          <span class="cs-ai-status">✓ ALL CLEAR</span>
          <strong>No emerging churn signals</strong>
          <p>Your portfolio currently has no high-priority accounts.</p>
        </div>
      `;
      return;
    }

    const customer = list[0];
    const risk = Number(customer.churnProbability || 0);
    const arr = Number(customer.arr || 0);
    const arrAtRisk = Math.round(arr * risk / 100);

    const days = Number.isFinite(Number(customer.daysToRenewal))
      ? Number(customer.daysToRenewal)
      : Math.max(
          0,
          Math.ceil(
            (new Date(customer.renewalDate).getTime() - Date.now()) /
              86400000
          )
        );

    const drivers = [];

    if (Number(customer.usageChangePercent || 0) < -10) {
      drivers.push(
        `Product usage ↓ ${Math.abs(Number(customer.usageChangePercent))}%`
      );
    }

    if (Number(customer.unresolvedTickets || 0) > 0) {
      drivers.push(
        `${customer.unresolvedTickets} unresolved support issue(s)`
      );
    }

    const sentiment = String(customer.sentiment || "").toLowerCase();
    if (sentiment.includes("negative")) {
      drivers.push("Negative customer sentiment");
    }

    if (days <= 30) {
      drivers.push(`Renewal in ${days} days`);
    }

    if (!drivers.length) {
      drivers.push("Customer health requires continued monitoring");
    }

    container.innerHTML = `
      <article class="cs-ai-signal">
        <div class="cs-ai-signal-head">
          <div>
            <span class="cs-eyebrow">AI SIGNAL DETECTED</span>
            <h3>${escapeHtml(customer.companyName)}</h3>
          </div>
          <span class="cs-risk-badge" style="--risk:${riskColor(customer.riskLevel)}">
            ${escapeHtml(formatRisk(customer.riskLevel))}
          </span>
        </div>

        <div class="cs-signal-metrics">
          <div>
            <span>CHURN PROBABILITY</span>
            <strong>${risk}%</strong>
          </div>
          <div>
            <span>ARR AT RISK</span>
            <strong>${formatCurrency(arrAtRisk)}</strong>
          </div>
          <div>
            <span>RENEWAL</span>
            <strong>${days}d</strong>
          </div>
        </div>

        <div class="cs-signal-drivers">
          ${drivers
            .slice(0, 4)
            .map(driver => `<div>• ${escapeHtml(driver)}</div>`)
            .join("")}
        </div>

        <div class="cs-ai-signal-actions">
          <button
            type="button"
            class="small-button cs-action-primary"
            data-cs-view-customer="${escapeHtml(customer.id)}"
          >
            View Detail
          </button>
          <button
            type="button"
            class="small-button"
            data-cs-recovery-customer="${escapeHtml(customer.id)}"
          >
            Recovery Plan
          </button>
        </div>
      </article>
    `;

    container
      .querySelector("[data-cs-view-customer]")
      ?.addEventListener("click", () => {
        viewCustomerDetail(customer.id);
      });

    container
      .querySelector("[data-cs-recovery-customer]")
      ?.addEventListener("click", () => {
        generateRecoveryPlan(customer.id);
      });
  }

  /* INSIGHTS */
  function renderInsightsHotfix() {
    if (!state.dashboard || !state.customers?.length) return;

    const d = state.dashboard;
    const list = state.customers;

    const critical = list.filter(
      c => normalizeRisk(c.riskLevel) === "CRITICAL"
    ).length;

    const atRisk = list.filter(
      c => normalizeRisk(c.riskLevel) === "AT_RISK"
    ).length;

    const declining = list.filter(
      c => Number(c.healthScore || 0) < Number(c.previousHealthScore || c.healthScore || 0)
    ).length;

    const summary =
      `Your portfolio has ${critical} critical and ${atRisk} at-risk accounts, ` +
      `with ${formatCurrency(d.revenueAtRisk || 0)} in probability-weighted exposure. ` +
      `${declining} customers are showing declining health.`;

    const executive =
      document.getElementById("executiveSummary") ||
      leafWithExactText("Analyzing your customer portfolio...");

    if (executive) {
      executive.innerHTML = `
        <div class="cs-executive-summary">
          <span class="cs-eyebrow">AI EXECUTIVE SUMMARY</span>
          <strong>${escapeHtml(summary)}</strong>
          <div class="cs-summary-grid">
            <span><b>${critical}</b> Critical</span>
            <span><b>${atRisk}</b> At Risk</span>
            <span><b>${declining}</b> Declining</span>
            <span><b>${formatCurrency(d.revenueAtRisk || 0)}</b> Exposure</span>
          </div>
        </div>
      `;
    }

    const counts = {};

    list.forEach(customer => {
      (customer.riskFactors || [])
        .slice(0, 4)
        .forEach(factor => {
          const key = factor.name || "Customer health signal";
          counts[key] = (counts[key] || 0) + 1;
        });
    });

    const topDrivers = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    const driverPanel = panelForHeading("Top Risk Drivers");

    if (driverPanel) {
      driverPanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Top Risk Drivers</h2>
            <p>Signals appearing most frequently across your portfolio.</p>
          </div>
          <span class="cs-live-pill">LIVE</span>
        </div>

        <div class="cs-driver-list">
          ${topDrivers.length
            ? topDrivers.map(([name, count]) => `
                <div class="cs-driver-row">
                  <div>
                    <strong>${escapeHtml(formatFactorName(name))}</strong>
                    <span>${count} account${count === 1 ? "" : "s"}</span>
                  </div>
                  <div class="cs-driver-track">
                    <span style="width:${Math.max(
                      10,
                      (count / Math.max(1, topDrivers[0][1])) * 100
                    )}%"></span>
                  </div>
                </div>
              `).join("")
            : `<div class="cs-empty-copy">No risk drivers detected.</div>`}
        </div>
      `;
    }

    const revenuePanel = panelForHeading("Revenue at Risk");

    if (revenuePanel) {
      const segments = Array.isArray(d.segments)
        ? d.segments
        : [];

      const rows = segments.length
        ? segments.slice().sort(
            (a, b) =>
              Number(b.value || b.revenueAtRisk || 0) -
              Number(a.value || a.revenueAtRisk || 0)
          ).slice(0, 7)
        : [{
            industry: "Portfolio",
            value: Number(d.revenueAtRisk || 0)
          }];

      const max = Math.max(
        1,
        ...rows.map(row =>
          Number(row.value || row.revenueAtRisk || 0)
        )
      );

      revenuePanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Revenue at Risk</h2>
            <p>Estimated exposure across the portfolio.</p>
          </div>
          <strong class="cs-big-money">
            ${formatCurrency(d.revenueAtRisk || 0)}
          </strong>
        </div>

        <div class="cs-revenue-list">
          ${rows.map(row => {
            const value = Number(
              row.value || row.revenueAtRisk || 0
            );

            return `
              <div class="cs-revenue-row">
                <div class="cs-revenue-label">
                  <span>${escapeHtml(row.industry || "Portfolio")}</span>
                  <b>${formatCurrency(value)}</b>
                </div>
                <div class="cs-revenue-track">
                  <span style="width:${Math.max(4, (value / max) * 100)}%"></span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    const momentumPanel = panelForHeading("Health Momentum");

    if (momentumPanel) {
      const improving = list.filter(
        c => Number(c.healthScore || 0) > Number(c.previousHealthScore || c.healthScore || 0)
      ).length;

      const decliningCount = list.filter(
        c => Number(c.healthScore || 0) < Number(c.previousHealthScore || c.healthScore || 0)
      ).length;

      const stable = Math.max(
        0,
        list.length - improving - decliningCount
      );

      momentumPanel.innerHTML = `
        <div class="panel-header cs-panel-header">
          <div>
            <h2>Health Momentum</h2>
            <p>Customers improving vs declining.</p>
          </div>
          <span class="cs-live-pill">LIVE</span>
        </div>

        <div class="cs-momentum-grid">
          <div class="cs-momentum good">
            <span>Improving</span>
            <strong>${improving}</strong>
          </div>
          <div class="cs-momentum bad">
            <span>Declining</span>
            <strong>${decliningCount}</strong>
          </div>
          <div class="cs-momentum neutral">
            <span>Stable</span>
            <strong>${stable}</strong>
          </div>
        </div>

        <div class="cs-momentum-bar">
          <span class="good" style="width:${list.length ? improving / list.length * 100 : 0}%"></span>
          <span class="neutral" style="width:${list.length ? stable / list.length * 100 : 0}%"></span>
          <span class="bad" style="width:${list.length ? decliningCount / list.length * 100 : 0}%"></span>
        </div>
      `;
    }
  }

  /* INTERVENTION STYLING / DATA RENDER */
  function renderInterventionsHotfix() {
    const todo = document.getElementById("todoInterventions");
    const progress = document.getElementById("progressInterventions");
    const completed = document.getElementById("completedInterventions");

    if (!todo && !progress && !completed) return;

    const groups = {
      todo: [],
      progress: [],
      completed: []
    };

    (state.interventions || []).forEach(item => {
      const status = String(item.status || "recommended")
        .toLowerCase();

      if (status === "completed") {
        groups.completed.push(item);
      } else if (status === "in_progress") {
        groups.progress.push(item);
      } else {
        groups.todo.push(item);
      }
    });

    const cards = items => {
      if (!items.length) {
        return `
          <div class="cs-empty-state">
            <div class="cs-empty-icon">✓</div>
            <strong>Nothing here yet</strong>
            <p>Retention actions will appear here.</p>
          </div>
        `;
      }

      return items.map(item => {
        const status = String(item.status || "recommended").toLowerCase();

        return `
          <article class="cs-intervention-card">
            <div class="cs-intervention-head">
              <div>
                <span class="cs-eyebrow">
                  ${escapeHtml(item.type || "RETENTION ACTION")}
                </span>
                <h3>
                  ${escapeHtml(
                    item.title ||
                    item.action ||
                    "Customer recovery action"
                  )}
                </h3>
                <p>
                  ${escapeHtml(
                    item.customer ||
                    item.description ||
                    "Customer account"
                  )}
                </p>
              </div>
              <span class="cs-status ${status}">
                ${escapeHtml(status.replace(/_/g, " "))}
              </span>
            </div>

            <div class="cs-intervention-body">
              <div>
                <span>OWNER</span>
                <strong>
                  ${escapeHtml(item.owner || "Unassigned")}
                </strong>
              </div>
              <div>
                <span>EXPECTED IMPACT</span>
                <strong>
                  ${escapeHtml(
                    item.expectedImpact ||
                    "Reduce churn exposure"
                  )}
                </strong>
              </div>
            </div>

            <div class="cs-intervention-actions">
              ${status !== "completed"
                ? `
                    <button
                      type="button"
                      class="cs-button secondary"
                      data-intervention-id="${escapeHtml(item.id)}"
                      data-intervention-status="in_progress"
                    >Start</button>

                    <button
                      type="button"
                      class="cs-button primary"
                      data-intervention-id="${escapeHtml(item.id)}"
                      data-intervention-status="completed"
                    >Complete</button>
                  `
                : `
                    <span class="cs-completed-note">
                      ✓ Recovery action completed
                    </span>
                  `}
            </div>
          </article>
        `;
      }).join("");
    };

    if (todo) todo.innerHTML = cards(groups.todo);
    if (progress) progress.innerHTML = cards(groups.progress);
    if (completed) completed.innerHTML = cards(groups.completed);

    setText("todoCount", groups.todo.length);
    setText("progressCount", groups.progress.length);
    setText("completedCount", groups.completed.length);

    document
      .querySelectorAll("[data-intervention-status]")
      .forEach(button => {
        if (button.dataset.csBound === "true") return;

        button.dataset.csBound = "true";

        button.addEventListener("click", () => {
          updateInterventionStatus(
            button.dataset.interventionId,
            button.dataset.interventionStatus
          );
        });
      });
  }

  /* OUTREACH MODAL */
  function showOutreachModalHotfix(subject, body) {
    document
      .getElementById("outreachModal")
      ?.remove();

    const overlay =
      document.createElement("div");

    overlay.id = "outreachModal";
    overlay.className = "modal-overlay open cs-outreach-overlay";
    overlay.setAttribute("aria-hidden", "false");

    overlay.innerHTML = `
      <div
        class="cs-outreach-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="csOutreachTitle"
      >
        <button
          type="button"
          class="cs-modal-close"
          aria-label="Close personalized retention message"
        >×</button>

        <div class="cs-outreach-top">
          <div class="cs-outreach-icon">✦</div>
          <div>
            <span class="cs-eyebrow">
              AI-GENERATED OUTREACH
            </span>
            <h2 id="csOutreachTitle">
              Personalized retention message
            </h2>
            <p>
              Generated from current customer health and risk signals.
            </p>
          </div>
        </div>

        <div class="cs-message-block">
          <label>SUBJECT</label>
          <div class="cs-message-subject">
            ${escapeHtml(subject || "Customer retention follow-up")}
          </div>
        </div>

        <div class="cs-message-block">
          <div class="cs-message-label-row">
            <label>MESSAGE</label>
            <button
              type="button"
              class="cs-copy-mini"
              id="csCopyOutreach"
            >Copy</button>
          </div>
          <textarea id="csOutreachBody" readonly>${escapeHtml(body || "")}</textarea>
        </div>

        <div class="cs-modal-footer">
          <span>AI-assisted draft · Review before sending</span>
          <button type="button" class="cs-button secondary cs-outreach-close">
            Close
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    document.body.classList.add("modal-open");

    const close = () =>
      closeModal("outreachModal");

    overlay
      .querySelector(".cs-modal-close")
      ?.addEventListener("click", close);

    overlay
      .querySelector(".cs-outreach-close")
      ?.addEventListener("click", close);

    overlay.addEventListener("click", event => {
      if (event.target === overlay) {
        close();
      }
    });

    overlay
      .querySelector("#csCopyOutreach")
      ?.addEventListener("click", async () => {
        const text =
          `Subject: ${subject || ""}\n\n${body || ""}`;

        try {
          await navigator.clipboard.writeText(text);
          showToast("Message copied.");
        } catch {
          const area = overlay.querySelector("#csOutreachBody");
          area?.focus();
          area?.select();
          showToast("Message selected — press Ctrl+C to copy.");
        }
      });

    requestAnimationFrame(() =>
      overlay
        .querySelector(".cs-modal-close")
        ?.focus()
    );
  }

  /* DUPLICATE SETTINGS / NAV SAFETY*/
  function fixSettingsNavigation() {
    const nav =
      document.getElementById("nav") ||
      document.querySelector("nav");

    if (!nav) return;

    const settings = [
      ...nav.querySelectorAll(
        '[data-page="settings"], [data-view="settings"]'
      )
    ];

    settings
      .slice(1)
      .forEach(node => node.remove());

    nav.classList.add("cs-fixed-nav");
  }

  /* RESILIENT STARTUP / NAVIGATION */
  const originalRenderAISignals = renderAISignals;
  renderAISignals = function patchedRenderAISignals(...args) {
    const result = originalRenderAISignals.apply(this, args);
    renderAISignalsHotfix();
    return result;
  };

  const originalRenderInsights = renderInsights;
  renderInsights = function patchedRenderInsights(...args) {
    const result = originalRenderInsights.apply(this, args);
    renderInsightsHotfix();
    return result;
  };

  const originalRenderInterventions = renderInterventions;
  renderInterventions = function patchedRenderInterventions(...args) {
    const result = originalRenderInterventions.apply(this, args);
    renderInterventionsHotfix();
    return result;
  };

  showOutreachModal =
    showOutreachModalHotfix;

  const originalLoadApplication = loadApplication;
  loadApplication = async function patchedLoadApplication(...args) {
    try {
      return await originalLoadApplication.apply(this, args);
    } finally {
      window.setTimeout(
        () => {
          fixSettingsNavigation();
          renderAISignalsHotfix();
          renderInsightsHotfix();
          renderInterventionsHotfix();
        },
        250
      );
    }
  };

  const originalNavigateTo = navigateTo;
  navigateTo = function patchedNavigateTo(...args) {
    const result = originalNavigateTo.apply(this, args);

    window.setTimeout(() => {
      fixSettingsNavigation();
      renderAISignalsHotfix();
      renderInsightsHotfix();
      renderInterventionsHotfix();
    }, 100);

    return result;
  };

  document.addEventListener(
    "DOMContentLoaded",
    () => {
      fixSettingsNavigation();
      window.setTimeout(
        () => {
          renderAISignalsHotfix();
          renderInsightsHotfix();
          renderInterventionsHotfix();
          fixSettingsNavigation();
        },
        300
      );

      window.setTimeout(
        () => {
          renderAISignalsHotfix();
          renderInsightsHotfix();
          renderInterventionsHotfix();
          fixSettingsNavigation();
        },
        1200
      );
    },
    { once: true }
  );

})();

/* ============================================================
   SETTINGS NAVIGATION — HARD FIX
============================================================ */

(function fixSettingsNavigation() {

  function cleanupSettings() {

    /*
     * Find every possible Settings navigation item.
     */
    const settingsItems = [
      ...document.querySelectorAll(
        '[data-page="settings"], [data-view="settings"]'
      )
    ];

    if (!settingsItems.length) {
      return;
    }

    /*
     * Keep ONLY the first Settings button.
     * Remove accidental duplicate Settings elements.
     */
    const primary = settingsItems[0];

    settingsItems
      .slice(1)
      .forEach(item => {
        item.remove();
      });

    /*
     * Rebuild the contents of the surviving button
     * so "SettingsSettings" or duplicated nested labels
     * cannot remain.
     */
    primary.innerHTML = `
      <span class="nav-settings-icon" aria-hidden="true">⚙</span>
      <span class="nav-settings-label">Settings</span>
    `;

    /*
     * Make sure it behaves like the other navigation buttons.
     */
    primary.type = "button";

    primary.style.position = "relative";
    primary.style.display = "flex";
    primary.style.alignItems = "center";
    primary.style.justifyContent = "flex-start";
    primary.style.width = "100%";
    primary.style.height = "44px";
    primary.style.minHeight = "44px";
    primary.style.margin = "0";
    primary.style.padding = "0 14px";
    primary.style.boxSizing = "border-box";
    primary.style.flex = "0 0 44px";
    primary.style.whiteSpace = "nowrap";
    primary.style.overflow = "hidden";

    /*
     * Prevent accidental duplicated click handlers from
     * causing navigation twice.
     */
    if (!primary.dataset.settingsFixBound) {

      primary.dataset.settingsFixBound = "true";

      primary.addEventListener(
        "click",
        event => {

          event.preventDefault();
          event.stopPropagation();

          if (
            typeof navigateTo ===
            "function"
          ) {

            navigateTo(
              "settings"
            );

          } else {

            window.location.hash =
              "settings";

          }

        }
      );

    }

  }

  /*
   * Run after the DOM exists.
   */
  if (
    document.readyState ===
    "loading"
  ) {

    document.addEventListener(
      "DOMContentLoaded",
      cleanupSettings,
      {
        once: true
      }
    );

  } else {

    cleanupSettings();

  }

})();

document.addEventListener("DOMContentLoaded", () => {
  const alertPanel = document.getElementById("alertPanel");
  if (!alertPanel) return;

  const markReadButton = [...alertPanel.querySelectorAll("button")]
    .find(button =>
      button.textContent
        .trim()
        .toLowerCase()
        .includes("mark all as read")
    );

  if (markReadButton) {
    markReadButton.classList.add("cs-mark-all-read");
  }
});