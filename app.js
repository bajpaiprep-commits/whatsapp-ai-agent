/* Chatterdesk — WhatsApp AI Revenue Agent Application */
(function () {
  "use strict";

  const STORAGE_KEY = "chatterdesk_state_v1";
  const SEED = window.CHATTERDESK_SEED;
  const CFG = SEED.COMMERCIAL_CONFIG;

  const AUDIENCE_SEGMENTS = [
    { id: "All Contacts", label: "All Contacts", count: 1240 },
    { id: "Qualified Leads", label: "Qualified Leads", count: 420 },
    { id: "Pilot Customers", label: "Pilot Customers", count: 95 },
    { id: "Needs Follow-up", label: "Needs Follow-up", count: 285 },
    { id: "Inactive > 7 Days", label: "Inactive > 7 Days", count: 310 }
  ];

  const VALID_VIEWS = ["inbox", "pipeline", "broadcasts", "playbook", "pricing"];

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createInitialState() {
    return {
      activeView: "inbox",
      currency: "INR",
      searchQuery: "",
      inboxFilter: "all",
      selectedConvId: SEED.SEED_CONVERSATIONS[0].id,
      composerMode: "agent",
      mobileShowChat: false,
      contextDrawerOpen: false,
      simIndex: 0,
      calc: {
        conversations: 4000,
        addons: {
          voice_ai: false,
          crm_sync: true,
          sales_analytics: false
        },
        crm: "Zoho CRM"
      },
      conversations: deepClone(SEED.SEED_CONVERSATIONS),
      leads: deepClone(SEED.SEED_LEADS),
      templates: deepClone(SEED.SEED_TEMPLATES),
      campaigns: deepClone(SEED.SEED_CAMPAIGNS),
      playbookRules: deepClone(SEED.SEED_PLAYBOOK_RULES),
      guardrails: deepClone(SEED.SEED_GUARDRAILS),
      pilotRequests: deepClone(SEED.SEED_PILOT_REQUESTS)
    };
  }

  function loadState() {
    const fallback = createInitialState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.conversations) || !Array.isArray(parsed.leads)) {
        return fallback;
      }
      return Object.assign({}, fallback, parsed, {
        calc: Object.assign({}, fallback.calc, parsed.calc || {}, {
          addons: Object.assign({}, fallback.calc.addons, (parsed.calc && parsed.calc.addons) || {})
        }),
        guardrails: Object.assign({}, fallback.guardrails, parsed.guardrails || {})
      });
    } catch (err) {
      console.warn("Could not read saved Chatterdesk state:", err);
      return fallback;
    }
  }

  let state = loadState();
  let lastRuleTestResult = null;
  let draggedLeadId = null;

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Could not persist Chatterdesk state:", err);
    }
  }

  /* -------------------------------------------------------
     Formatting & Utility Helpers
  ------------------------------------------------------- */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatMoney(inrAmount, decimals) {
    const val = Number(inrAmount) || 0;
    if (state.currency === "USD") {
      const usd = val / CFG.usdRate;
      const d = typeof decimals === "number" ? decimals : usd < 10 ? 2 : 0;
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: d,
        maximumFractionDigits: d
      }).format(usd);
    }
    const d = typeof decimals === "number" ? decimals : Math.abs(val % 1) > 0.001 ? 2 : 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: d,
      maximumFractionDigits: d
    }).format(val);
  }

  function formatNumber(n) {
    return new Intl.NumberFormat(state.currency === "INR" ? "en-IN" : "en-US").format(Number(n) || 0);
  }

  function nowTimeLabel() {
    try {
      return new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    } catch (_e) {
      return "Just now";
    }
  }

  function todayIso() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${day}`;
  }

  function shortDateLabel() {
    try {
      return new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
    } catch (_e) {
      return todayIso();
    }
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function initialsFromName(name) {
    const parts = String(name || "?").trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function getSelectedConversation() {
    return (
      state.conversations.find((c) => c.id === state.selectedConvId) ||
      state.conversations[0] ||
      null
    );
  }

  function getStageMeta(stageId) {
    return SEED.PIPELINE_STAGES.find((s) => s.id === stageId) || SEED.PIPELINE_STAGES[0];
  }

  function showToast(message, tone) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = `toast ${tone === "emerald" ? "toast-emerald" : tone === "amber" ? "toast-amber" : ""}`;
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  /* -------------------------------------------------------
     Playbook Rule Matching Engine
  ------------------------------------------------------- */
  function matchPlaybookMessage(text) {
    const clean = String(text || "").trim().toLowerCase();
    const g = state.guardrails;
    const escKeywords = String(g.escalationKeywords || "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    const hitEsc = escKeywords.find((kw) => kw && clean.includes(kw));
    if (hitEsc) {
      return {
        escalate: true,
        confidence: 52,
        rule: null,
        reason: `Escalation keyword detected ("${hitEsc}")`,
        reply: g.fallbackMessage
      };
    }

    let bestRule = null;
    let bestScore = 0;

    state.playbookRules.forEach((rule) => {
      if (!rule.active) return;
      const keywords = String(rule.keywords || "")
        .split(",")
        .map((k) => k.trim().toLowerCase())
        .filter(Boolean);
      let hits = 0;
      keywords.forEach((kw) => {
        if (kw && clean.includes(kw)) hits += 1;
      });
      if (hits > bestScore) {
        bestScore = hits;
        bestRule = rule;
      }
    });

    if (bestRule) {
      const confidence = Math.min(98, Number(bestRule.confidence || 85) + (bestScore - 1) * 2);
      if (confidence < g.confidenceThreshold) {
        return {
          escalate: true,
          confidence,
          rule: bestRule,
          reason: `Confidence ${confidence}% is below guardrail threshold (${g.confidenceThreshold}%)`,
          reply: g.fallbackMessage
        };
      }
      return {
        escalate: false,
        confidence,
        rule: bestRule,
        reason: `Matched rule "${bestRule.title}" (${bestScore} keyword${bestScore === 1 ? "" : "s"})`,
        reply: bestRule.response
      };
    }

    // No explicit rule matched
    const fallbackConfidence = 62;
    if (fallbackConfidence < g.confidenceThreshold) {
      return {
        escalate: true,
        confidence: fallbackConfidence,
        rule: null,
        reason: `No active rule matched (confidence ${fallbackConfidence}% < ${g.confidenceThreshold}%)`,
        reply: g.fallbackMessage
      };
    }

    return {
      escalate: false,
      confidence: fallbackConfidence,
      rule: null,
      reason: "General sales qualification fallback",
      reply:
        "Thanks for reaching out! Our 30-day Paid Pilot is ₹25,000 (1,000 AI conversations + setup included). Could you share your monthly WhatsApp volume and whether you use HubSpot, Zoho, or Salesforce?"
    };
  }

  /* -------------------------------------------------------
     Commercial Calculator Helpers
  ------------------------------------------------------- */
  function calculateQuote() {
    const convs = Math.max(500, Number(state.calc.conversations) || 1000);
    const included = CFG.subscription.includedConversations;
    const extraConvs = Math.max(0, convs - included);
    const platformInr = CFG.subscription.platformFeeInr;
    const usageInr = extraConvs * CFG.subscription.extraConversationInr;

    const selectedAddons = CFG.addons.filter((a) => Boolean(state.calc.addons[a.id]));
    const addonsInr = selectedAddons.reduce((sum, a) => sum + a.priceInr, 0);

    const monthlyTotalInr = platformInr + usageInr + addonsInr;
    const costPerConvInr = convs > 0 ? monthlyTotalInr / convs : 0;
    const year1Inr = CFG.pilot.priceInr + monthlyTotalInr * 11;
    const hoursSaved = Math.round((convs * 2.5) / 60);

    return {
      convs,
      included,
      extraConvs,
      platformInr,
      usageInr,
      selectedAddons,
      addonsInr,
      monthlyTotalInr,
      costPerConvInr,
      year1Inr,
      hoursSaved
    };
  }

  /* -------------------------------------------------------
     Chrome / Shell Updates
  ------------------------------------------------------- */
  function updateChrome() {
    // Active nav item
    document.querySelectorAll(".nav-item").forEach((btn) => {
      const isActive = btn.dataset.nav === state.activeView;
      btn.classList.toggle("active", isActive);
      if (isActive) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    // Badges
    const handoffCount = state.conversations.filter((c) => c.status === "needs_human").length;
    const handoffBadge = document.getElementById("nav-handoff-badge");
    if (handoffBadge) {
      handoffBadge.textContent = String(handoffCount);
      handoffBadge.style.display = handoffCount > 0 ? "inline-flex" : "none";
    }
    const pipeBadge = document.getElementById("nav-pipeline-badge");
    if (pipeBadge) pipeBadge.textContent = String(state.leads.length);
    const brBadge = document.getElementById("nav-broadcasts-badge");
    if (brBadge) brBadge.textContent = String(state.campaigns.length);

    // Currency buttons
    document.querySelectorAll(".currency-btn").forEach((btn) => {
      const active = btn.dataset.currency === state.currency;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    // Commercial copy synced with currency
    const pilotStr = formatMoney(CFG.pilot.priceInr);
    const platStr = formatMoney(CFG.subscription.platformFeeInr);
    const extraStr = formatMoney(CFG.subscription.extraConversationInr, 2);

    const sidebarPilot = document.getElementById("sidebar-pilot-summary");
    if (sidebarPilot) sidebarPilot.textContent = `Pilot: ${pilotStr} / 30 days`;
    const sidebarPlan = document.getElementById("sidebar-plan-summary");
    if (sidebarPlan) sidebarPlan.textContent = `1,000 AI convs · then ${platStr}/mo + ${extraStr}/extra`;
    const topbarPill = document.getElementById("topbar-commercial-text");
    if (topbarPill) topbarPill.textContent = `Pilot ${pilotStr} · ${platStr}/mo`;

    // Global search input value sync
    const searchInput = document.getElementById("global-search");
    if (searchInput && searchInput.value !== state.searchQuery) {
      searchInput.value = state.searchQuery;
    }
  }

  function setView(viewName) {
    if (!VALID_VIEWS.includes(viewName)) viewName = "inbox";
    state.activeView = viewName;
    if (window.location.hash !== `#${viewName}`) {
      history.replaceState(null, "", `#${viewName}`);
    }
    closeMobileSidebar();
    saveState();
    render();
  }

  function openMobileSidebar() {
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("mobile-menu-btn");
    if (sb) sb.classList.add("open");
    if (bd) bd.hidden = false;
    if (btn) btn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    const sb = document.getElementById("sidebar");
    const bd = document.getElementById("sidebar-backdrop");
    const btn = document.getElementById("mobile-menu-btn");
    if (sb) sb.classList.remove("open");
    if (bd) bd.hidden = true;
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  /* -------------------------------------------------------
     CSV Export
  ------------------------------------------------------- */
  function csvCell(val) {
    const s = String(val ?? "");
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function exportLeadsCsv() {
    const headers = [
      "Lead ID",
      "Name",
      "Company",
      "Phone",
      "City",
      "Stage",
      "Value (INR)",
      "Value (USD)",
      "Source",
      "Expansion Interest",
      "Owner",
      "Next Step",
      "Updated At"
    ];
    const rows = state.leads.map((l) => {
      const stageLabel = getStageMeta(l.stage).label;
      return [
        l.id,
        l.name,
        l.company,
        l.phone,
        l.city,
        stageLabel,
        l.valueInr,
        (Number(l.valueInr) / CFG.usdRate).toFixed(2),
        l.source,
        l.expansionInterest,
        l.owner,
        l.nextStep,
        l.updatedAt
      ]
        .map(csvCell)
        .join(",");
    });

    const csv = [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chatterdesk-leads-${todayIso()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${state.leads.length} leads to CSV`, "emerald");
  }

  /* -------------------------------------------------------
     Modal System
  ------------------------------------------------------- */
  function openModal({ title, subtitle, bodyHtml, footerHtml, wide = false, onMount }) {
    const root = document.getElementById("modal-root");
    if (!root) return;
    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop" role="presentation">
        <div class="modal-card ${wide ? "modal-card-wide" : ""}" role="dialog" aria-modal="true" aria-labelledby="modal-heading">
          <div class="modal-header">
            <div>
              <h2 class="modal-title" id="modal-heading">${escapeHtml(title)}</h2>
              ${subtitle ? `<div class="modal-subtitle">${escapeHtml(subtitle)}</div>` : ""}
            </div>
            <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
          ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ""}
        </div>
      </div>
    `;
    const closeBtn = document.getElementById("modal-close-btn");
    const backdrop = document.getElementById("active-modal-backdrop");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (backdrop) {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
      });
    }
    if (typeof onMount === "function") onMount(root);
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  /* -------------------------------------------------------
     Modals: Start 30-Day Pilot, Reset Demo, Add Lead, Campaign, Rule
  ------------------------------------------------------- */
  function openStartPilotModal() {
    const q = calculateQuote();
    const checkedVoice = state.calc.addons.voice_ai ? "checked" : "";
    const checkedCrm = state.calc.addons.crm_sync ? "checked" : "";
    const checkedAnalytics = state.calc.addons.sales_analytics ? "checked" : "";

    openModal({
      title: "Start 30-Day Paid Pilot",
      subtitle: `${formatMoney(CFG.pilot.priceInr)} all-inclusive · 1,000 AI conversations & WABA setup`,
      bodyHtml: `
        <form id="pilot-request-form">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="pilot-name">Full name *</label>
              <input class="form-input" id="pilot-name" required placeholder="e.g. Rohan Mehta" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pilot-company">Company *</label>
              <input class="form-input" id="pilot-company" required placeholder="e.g. Kora Furnishings" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pilot-email">Work email *</label>
              <input class="form-input" type="email" id="pilot-email" required placeholder="you@company.in" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pilot-phone">WhatsApp phone *</label>
              <input class="form-input mono" id="pilot-phone" required placeholder="+91 98450 00000" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pilot-volume">Est. monthly conversations</label>
              <input class="form-input mono" type="number" id="pilot-volume" min="500" max="50000" step="100" value="${q.convs}" />
            </div>
            <div class="form-field">
              <label class="form-label" for="pilot-crm">Primary CRM</label>
              <select class="form-select" id="pilot-crm">
                <option value="Zoho CRM" ${state.calc.crm === "Zoho CRM" ? "selected" : ""}>Zoho CRM</option>
                <option value="HubSpot" ${state.calc.crm === "HubSpot" ? "selected" : ""}>HubSpot</option>
                <option value="Salesforce" ${state.calc.crm === "Salesforce" ? "selected" : ""}>Salesforce</option>
                <option value="None / Sheets">None / Spreadsheets</option>
              </select>
            </div>
            <div class="form-field form-field-full">
              <span class="form-label">Future expansion interests (optional)</span>
              <div class="checkbox-row">
                <label class="checkbox-pill"><input type="checkbox" name="pilot-addon" value="Voice AI Calling Agent" ${checkedVoice} /> Voice AI Calling</label>
                <label class="checkbox-pill"><input type="checkbox" name="pilot-addon" value="Native CRM Sync" ${checkedCrm} /> Native CRM Sync</label>
                <label class="checkbox-pill"><input type="checkbox" name="pilot-addon" value="Sales Analytics & Attribution" ${checkedAnalytics} /> Sales Analytics</label>
              </div>
            </div>
          </div>
          <div class="quote-year1" style="margin-bottom:0">
            <div><strong>Commercial Summary:</strong> ${formatMoney(CFG.pilot.priceInr)} for 30 days (1,000 AI convs + setup).</div>
            <div>Post-pilot projection at ${formatNumber(q.convs)} convs/mo: <span class="mono">${formatMoney(q.monthlyTotalInr)}/mo</span></div>
            <div style="margin-top:4px;font-size:11.5px;color:var(--ink-muted);">Demo note: this request is saved locally in your browser (not emailed or sent to a server).</div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="pilot-cancel-btn">Cancel</button>
        <button type="submit" form="pilot-request-form" class="btn btn-primary">Confirm Pilot Request</button>
      `,
      onMount: () => {
        document.getElementById("pilot-cancel-btn").addEventListener("click", closeModal);
        document.getElementById("pilot-request-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = document.getElementById("pilot-name").value.trim();
          const company = document.getElementById("pilot-company").value.trim();
          const email = document.getElementById("pilot-email").value.trim();
          const phone = document.getElementById("pilot-phone").value.trim();
          const monthlyVolume = Number(document.getElementById("pilot-volume").value) || 1000;
          const crm = document.getElementById("pilot-crm").value;
          const addons = Array.from(document.querySelectorAll('input[name="pilot-addon"]:checked')).map(
            (el) => el.value
          );

          if (!name || !company || !email || !phone) return;

          const extra = Math.max(0, monthlyVolume - CFG.subscription.includedConversations);
          const addonCost = CFG.addons
            .filter((a) => addons.includes(a.name))
            .reduce((s, a) => s + a.priceInr, 0);
          const estimatedMonthlyInr =
            CFG.subscription.platformFeeInr + extra * CFG.subscription.extraConversationInr + addonCost;

          const req = {
            id: uid("pilot"),
            name,
            company,
            email,
            phone,
            monthlyVolume,
            crm,
            addons,
            estimatedMonthlyInr,
            submittedAt: `${shortDateLabel()}, ${nowTimeLabel()}`
          };

          state.pilotRequests.unshift(req);
          saveState();
          closeModal();
          showToast(`Pilot request saved locally for ${company}`, "emerald");
          if (state.activeView === "pricing") render();
        });
      }
    });
  }

  function openResetConfirmModal() {
    openModal({
      title: "Reset demo data?",
      subtitle: "This restores all 7 sample WhatsApp threads, pipeline leads, broadcasts, playbook rules, and pilot requests.",
      bodyHtml: `<p style="margin:0;color:var(--ink-secondary);font-size:13px;">Any custom notes, messages, campaigns, rules, or pilot requests stored in this browser's <span class="mono">localStorage</span> will be cleared.</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="reset-cancel-btn">Cancel</button>
        <button type="button" class="btn btn-danger" id="reset-confirm-btn">Reset Demo Data</button>
      `,
      onMount: () => {
        document.getElementById("reset-cancel-btn").addEventListener("click", closeModal);
        document.getElementById("reset-confirm-btn").addEventListener("click", () => {
          localStorage.removeItem(STORAGE_KEY);
          state = createInitialState();
          lastRuleTestResult = null;
          closeModal();
          render();
          showToast("Demo workspace restored", "emerald");
        });
      }
    });
  }

  function openAddLeadModal() {
    openModal({
      title: "Add New Pipeline Lead",
      subtitle: "Creates a lead in the Kanban board and links a fresh WhatsApp inbox thread.",
      bodyHtml: `
        <form id="add-lead-form">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="lead-name">Contact name *</label>
              <input class="form-input" id="lead-name" required placeholder="e.g. Kabir Sharma" />
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-company">Company *</label>
              <input class="form-input" id="lead-company" required placeholder="e.g. Apex Packaging" />
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-phone">WhatsApp phone *</label>
              <input class="form-input mono" id="lead-phone" required placeholder="+91 98100 12345" />
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-city">City</label>
              <input class="form-input" id="lead-city" placeholder="e.g. Delhi NCR" />
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-value">Deal value (INR) *</label>
              <input class="form-input mono" type="number" id="lead-value" required min="1000" step="500" value="25000" />
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-stage">Stage</label>
              <select class="form-select" id="lead-stage">
                ${SEED.PIPELINE_STAGES.map((s) => `<option value="${s.id}">${escapeHtml(s.label)}</option>`).join("")}
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-source">Lead source</label>
              <select class="form-select" id="lead-source">
                <option>Click-to-WhatsApp Ad</option>
                <option>Website Inquiry</option>
                <option>Referral</option>
                <option>Outbound Broadcast</option>
                <option>Direct Demo</option>
              </select>
            </div>
            <div class="form-field">
              <label class="form-label" for="lead-expansion">Expansion interest</label>
              <select class="form-select" id="lead-expansion">
                <option>Pilot Only</option>
                <option>Zoho CRM Sync</option>
                <option>HubSpot + Analytics</option>
                <option>Voice AI Calling</option>
                <option>Voice AI + Salesforce</option>
              </select>
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="lead-next">Next step</label>
              <input class="form-input" id="lead-next" placeholder="e.g. Share 30-day pilot checklist" />
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="lead-cancel-btn">Cancel</button>
        <button type="submit" form="add-lead-form" class="btn btn-primary">Add Lead</button>
      `,
      onMount: () => {
        document.getElementById("lead-cancel-btn").addEventListener("click", closeModal);
        document.getElementById("add-lead-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = document.getElementById("lead-name").value.trim();
          const company = document.getElementById("lead-company").value.trim();
          const phone = document.getElementById("lead-phone").value.trim();
          const city = document.getElementById("lead-city").value.trim() || "India";
          const valueInr = Math.max(1000, Number(document.getElementById("lead-value").value) || 25000);
          const stage = document.getElementById("lead-stage").value;
          const source = document.getElementById("lead-source").value;
          const expansionInterest = document.getElementById("lead-expansion").value;
          const nextStep = document.getElementById("lead-next").value.trim() || "Qualify via WhatsApp AI";

          if (!name || !company || !phone) return;

          const convId = uid("conv");
          const newLead = {
            id: uid("lead"),
            conversationId: convId,
            name,
            company,
            phone,
            city,
            stage,
            valueInr,
            source,
            expansionInterest,
            owner: stage === "new" ? "AI Agent" : "Revenue Desk",
            nextStep,
            updatedAt: todayIso()
          };

          const newConv = {
            id: convId,
            name,
            company,
            role: "Lead Contact",
            phone,
            email: `${name.toLowerCase().replace(/[^a-z0-9]/g, ".")}@${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.in`,
            city,
            industry: "B2B / SME",
            avatarInitials: initialsFromName(name),
            avatarTone: "sage",
            status: stage === "qualified" || stage === "demo" || stage === "won" ? "qualified" : "ai_active",
            aiActive: true,
            unread: 0,
            leadScore: stage === "won" ? 95 : stage === "demo" ? 84 : stage === "qualified" ? 76 : 55,
            dealValueInr: valueInr,
            monthlyVolume: 2000,
            source,
            crmTool: expansionInterest.includes("Zoho")
              ? "Zoho CRM"
              : expansionInterest.includes("HubSpot")
              ? "HubSpot"
              : expansionInterest.includes("Salesforce")
              ? "Salesforce"
              : "None / Sheets",
            tags: [getStageMeta(stage).label, expansionInterest],
            commercialFit: expansionInterest,
            notes: `Added from Leads Pipeline. Next step: ${nextStep}.`,
            lastActivity: nowTimeLabel(),
            messages: [
              {
                id: uid("m"),
                sender: "system",
                text: `Lead created in ${getStageMeta(stage).label} stage · Ready for WhatsApp outreach.`,
                time: nowTimeLabel(),
                status: "delivered"
              }
            ],
            quickReplies: [
              `Hi ${name.split(" ")[0]}! Sharing details on our ₹25,000 30-day pilot for ${company}.`,
              "Would you like a 15-min live walkthrough this week?"
            ]
          };

          state.leads.unshift(newLead);
          state.conversations.unshift(newConv);
          saveState();
          closeModal();
          render();
          showToast(`Added ${name} (${company}) to pipeline`, "emerald");
        });
      }
    });
  }

  function openNewCampaignModal(preselectedTemplateId) {
    const initialTpl =
      state.templates.find((t) => t.id === preselectedTemplateId) || state.templates[0];

    openModal({
      title: "New Broadcast Campaign",
      subtitle: "Send an approved WhatsApp template to a targeted audience segment.",
      wide: true,
      bodyHtml: `
        <form id="new-campaign-form">
          <div class="campaign-composer-grid">
            <div>
              <div class="form-field">
                <label class="form-label" for="cmp-name">Campaign name *</label>
                <input class="form-input" id="cmp-name" required value="${escapeHtml(initialTpl.title)} — Dec Wave" />
              </div>
              <div class="form-grid">
                <div class="form-field">
                  <label class="form-label" for="cmp-segment">Audience segment</label>
                  <select class="form-select" id="cmp-segment">
                    ${AUDIENCE_SEGMENTS.map((seg) => `<option value="${escapeHtml(seg.id)}" data-count="${seg.count}">${escapeHtml(seg.label)} (${seg.count.toLocaleString("en-IN")})</option>`).join("")}
                  </select>
                </div>
                <div class="form-field">
                  <label class="form-label" for="cmp-template">Template</label>
                  <select class="form-select" id="cmp-template">
                    ${state.templates.map((t) => `<option value="${escapeHtml(t.id)}" ${t.id === initialTpl.id ? "selected" : ""}>${escapeHtml(t.title)} (${t.category})</option>`).join("")}
                  </select>
                </div>
              </div>
              <div class="form-field">
                <label class="form-label" for="cmp-body">Message copy (supports <span class="mono">{{name}}</span> &amp; <span class="mono">{{company}}</span>)</label>
                <textarea class="form-textarea" id="cmp-body" style="min-height:110px;">${escapeHtml(initialTpl.body)}</textarea>
              </div>
              <div class="quote-year1" id="cmp-cost-box" style="margin-bottom:0"></div>
            </div>

            <div>
              <div class="context-title" style="margin-bottom:8px;">Simulated WhatsApp Preview</div>
              <div class="phone-frame">
                <div class="phone-notch" aria-hidden="true"></div>
                <div class="phone-header">
                  <span class="avatar avatar-emerald" style="width:28px;height:28px;font-size:10px;">CD</span>
                  <div>
                    <div class="phone-header-name">Chatterdesk</div>
                    <div class="phone-header-sub">Sample Business Account</div>
                  </div>
                </div>
                <div class="phone-bubble" id="cmp-preview-bubble"></div>
                <div class="phone-meta">${nowTimeLabel()} · Sample: Aarav / Kora Furnishings</div>
              </div>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="cmp-cancel-btn">Cancel</button>
        <button type="submit" form="new-campaign-form" class="btn btn-primary">Simulate Campaign</button>
      `,
      onMount: () => {
        const segEl = document.getElementById("cmp-segment");
        const tplEl = document.getElementById("cmp-template");
        const bodyEl = document.getElementById("cmp-body");
        const bubbleEl = document.getElementById("cmp-preview-bubble");
        const costBox = document.getElementById("cmp-cost-box");

        function updatePreview() {
          const tpl = state.templates.find((t) => t.id === tplEl.value) || initialTpl;
          const seg = AUDIENCE_SEGMENTS.find((s) => s.id === segEl.value) || AUDIENCE_SEGMENTS[0];
          const rendered = bodyEl.value
            .replace(/\{\{\s*name\s*\}\}/gi, "Aarav")
            .replace(/\{\{\s*company\s*\}\}/gi, "Kora Furnishings");
          bubbleEl.textContent = rendered;

          const rateInr = CFG.broadcastRateInr[tpl.category] || 0.88;
          const totalInr = seg.count * rateInr;
          costBox.innerHTML = `
            <div><strong>Estimated Campaign Cost:</strong> <span class="mono">${formatMoney(totalInr, 2)}</span></div>
            <div>${seg.count.toLocaleString("en-IN")} recipients × <span class="mono">${formatMoney(rateInr, 2)}</span>/msg (${escapeHtml(tpl.category)} template rate)</div>
          `;
        }

        tplEl.addEventListener("change", () => {
          const tpl = state.templates.find((t) => t.id === tplEl.value);
          if (tpl) bodyEl.value = tpl.body;
          updatePreview();
        });
        segEl.addEventListener("change", updatePreview);
        bodyEl.addEventListener("input", updatePreview);
        updatePreview();

        document.getElementById("cmp-cancel-btn").addEventListener("click", closeModal);
        document.getElementById("new-campaign-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const name = document.getElementById("cmp-name").value.trim();
          const tpl = state.templates.find((t) => t.id === tplEl.value) || initialTpl;
          const seg = AUDIENCE_SEGMENTS.find((s) => s.id === segEl.value) || AUDIENCE_SEGMENTS[0];
          if (!name) return;

          const rateInr = CFG.broadcastRateInr[tpl.category] || 0.88;
          const delivered = Math.round(seg.count * (0.96 + Math.random() * 0.025));
          const read = Math.round(delivered * (0.68 + Math.random() * 0.14));
          const replied = Math.round(read * (0.12 + Math.random() * 0.1));

          state.campaigns.unshift({
            id: uid("cmp"),
            name,
            templateName: tpl.name,
            category: tpl.category,
            segment: seg.id,
            sentAt: shortDateLabel(),
            sent: seg.count,
            delivered,
            read,
            replied,
            costInr: Number((seg.count * rateInr).toFixed(2)),
            status: "Simulated"
          });

          saveState();
          closeModal();
          render();
          showToast(`Simulated campaign added for ${seg.count.toLocaleString("en-IN")} sample contacts`, "emerald");
        });
      }
    });
  }

  function openRuleModal(existingRule) {
    const isEdit = Boolean(existingRule);
    openModal({
      title: isEdit ? "Edit Playbook Rule" : "Add Playbook Rule",
      subtitle: "Configure trigger keywords, AI response copy, and expected confidence score.",
      bodyHtml: `
        <form id="rule-modal-form">
          <div class="form-grid">
            <div class="form-field">
              <label class="form-label" for="rule-title">Rule title *</label>
              <input class="form-input" id="rule-title" required value="${escapeHtml(isEdit ? existingRule.title : "")}" placeholder="e.g. Discount Policy" />
            </div>
            <div class="form-field">
              <label class="form-label" for="rule-category">Category</label>
              <select class="form-select" id="rule-category">
                ${["Pricing", "Onboarding", "Expansion", "Sales", "Capabilities", "Compliance", "Support"]
                  .map((c) => `<option ${isEdit && existingRule.category === c ? "selected" : ""}>${c}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="rule-keywords">Trigger keywords (comma-separated) *</label>
              <input class="form-input mono" id="rule-keywords" required value="${escapeHtml(isEdit ? existingRule.keywords : "")}" placeholder="discount, offer, annual, yearly" />
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="rule-response">Approved AI response *</label>
              <textarea class="form-textarea" id="rule-response" required style="min-height:110px;" placeholder="Write a concise, warm, accurate reply...">${escapeHtml(isEdit ? existingRule.response : "")}</textarea>
            </div>
            <div class="form-field form-field-full">
              <label class="form-label" for="rule-confidence">Base confidence score: <span class="mono" id="rule-conf-val">${isEdit ? existingRule.confidence : 90}%</span></label>
              <input type="range" class="emerald-range" id="rule-confidence" min="50" max="98" value="${isEdit ? existingRule.confidence : 90}" />
              <div class="form-hint">If below your escalation threshold (${state.guardrails.confidenceThreshold}%), the thread pauses for human review.</div>
            </div>
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="rule-cancel-btn">Cancel</button>
        <button type="submit" form="rule-modal-form" class="btn btn-primary">${isEdit ? "Save Changes" : "Create Rule"}</button>
      `,
      onMount: () => {
        const range = document.getElementById("rule-confidence");
        const valEl = document.getElementById("rule-conf-val");
        range.addEventListener("input", () => {
          valEl.textContent = `${range.value}%`;
        });
        document.getElementById("rule-cancel-btn").addEventListener("click", closeModal);
        document.getElementById("rule-modal-form").addEventListener("submit", (e) => {
          e.preventDefault();
          const title = document.getElementById("rule-title").value.trim();
          const category = document.getElementById("rule-category").value;
          const keywords = document.getElementById("rule-keywords").value.trim();
          const response = document.getElementById("rule-response").value.trim();
          const confidence = Number(range.value) || 88;
          if (!title || !keywords || !response) return;

          if (isEdit) {
            existingRule.title = title;
            existingRule.category = category;
            existingRule.keywords = keywords;
            existingRule.response = response;
            existingRule.confidence = confidence;
            showToast(`Updated rule "${title}"`, "emerald");
          } else {
            state.playbookRules.unshift({
              id: uid("rule"),
              title,
              category,
              keywords,
              response,
              confidence,
              active: true,
              matches: 0
            });
            showToast(`Added rule "${title}"`, "emerald");
          }
          saveState();
          closeModal();
          render();
        });
      }
    });
  }

  /* -------------------------------------------------------
     Shared Render Helpers
  ------------------------------------------------------- */
  function statusBadgeHtml(conv) {
    if (conv.status === "needs_human") {
      return `<span class="badge badge-amber">Needs Human</span>`;
    }
    if (conv.status === "qualified") {
      return `<span class="badge badge-emerald">Qualified</span>`;
    }
    if (conv.aiActive) {
      return `<span class="badge badge-neutral">AI Active</span>`;
    }
    return `<span class="badge badge-neutral">Manual</span>`;
  }

  function filteredConversations() {
    const q = state.searchQuery.trim().toLowerCase();
    return state.conversations.filter((c) => {
      if (state.inboxFilter === "ai_active" && !c.aiActive) return false;
      if (state.inboxFilter === "needs_human" && c.status !== "needs_human") return false;
      if (state.inboxFilter === "qualified" && c.status !== "qualified") return false;
      if (!q) return true;
      const hay = `${c.name} ${c.company} ${c.phone} ${c.city} ${c.tags.join(" ")} ${c.messages.map((m) => m.text).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }

  /* -------------------------------------------------------
     VIEW 1: LIVE INBOX (3-PANE OPERATIONS DESK)
  ------------------------------------------------------- */
  function renderInboxView(container) {
    const list = filteredConversations();
    const activeConv = getSelectedConversation();
    const counts = {
      all: state.conversations.length,
      ai_active: state.conversations.filter((c) => c.aiActive).length,
      needs_human: state.conversations.filter((c) => c.status === "needs_human").length,
      qualified: state.conversations.filter((c) => c.status === "qualified").length
    };

    const pilotStr = formatMoney(CFG.pilot.priceInr);
    const platStr = formatMoney(CFG.subscription.platformFeeInr);
    const extraStr = formatMoney(CFG.subscription.extraConversationInr, 2);

    container.innerHTML = `
      <div class="inbox-overview-bar">
        <div class="inbox-heading-group">
          <h1 class="inbox-h1">Inbox</h1>
          <span class="inbox-h1-meta">${counts.ai_active} on simulated AI autopilot · ${counts.needs_human} awaiting human handoff</span>
        </div>
        <div class="commercial-strip">
          <span><strong>Paid Pilot:</strong> <span class="mono">${pilotStr}</span> / 30d (1,000 AI convs)</span>
          <span class="strip-sep" aria-hidden="true">|</span>
          <span><strong>Recurring:</strong> <span class="mono">${platStr}/mo</span> + <span class="mono">${extraStr}</span>/extra</span>
          <span class="strip-sep" aria-hidden="true">|</span>
          <button type="button" class="strip-link" id="inbox-pricing-link">Voice AI · CRM · Analytics →</button>
        </div>
      </div>

      <div class="inbox-layout ${state.mobileShowChat ? "mobile-show-chat" : ""}" id="inbox-layout">
        <!-- Pane 1: Conversations -->
        <section class="inbox-list-pane" aria-label="Conversations list">
          <div class="filter-pills" role="tablist" aria-label="Filter conversations">
            <button type="button" class="filter-pill ${state.inboxFilter === "all" ? "active" : ""}" data-filter="all">All (${counts.all})</button>
            <button type="button" class="filter-pill ${state.inboxFilter === "ai_active" ? "active" : ""}" data-filter="ai_active">AI Active (${counts.ai_active})</button>
            <button type="button" class="filter-pill ${state.inboxFilter === "needs_human" ? "active" : ""}" data-filter="needs_human">Needs Human (${counts.needs_human})</button>
            <button type="button" class="filter-pill ${state.inboxFilter === "qualified" ? "active" : ""}" data-filter="qualified">Qualified (${counts.qualified})</button>
          </div>
          <div class="conv-list" id="conv-list">
            ${
              list.length === 0
                ? `<div class="empty-state"><strong>No matching threads</strong>Try clearing your search or switching filter pills.</div>`
                : list
                    .map((c) => {
                      const lastMsg = c.messages[c.messages.length - 1];
                      const preview = lastMsg ? lastMsg.text : "No messages yet";
                      const selected = activeConv && c.id === activeConv.id;
                      return `
                        <button type="button" class="conv-item ${selected ? "active" : ""}" data-conv-id="${escapeHtml(c.id)}">
                          <span class="avatar avatar-${escapeHtml(c.avatarTone || "emerald")}" aria-hidden="true">${escapeHtml(c.avatarInitials)}</span>
                          <span class="conv-body">
                            <span class="conv-top">
                              <span class="conv-name">${escapeHtml(c.name)}</span>
                              <span class="conv-time">${escapeHtml(c.lastActivity)}</span>
                            </span>
                            <div class="conv-company">${escapeHtml(c.company)} · ${escapeHtml(c.city)}</div>
                            <div class="conv-preview">${escapeHtml(preview)}</div>
                            <div class="conv-meta-row">
                              ${statusBadgeHtml(c)}
                              ${c.unread > 0 ? `<span class="unread-dot">${c.unread}</span>` : `<span class="mono" style="font-size:10.5px;color:var(--ink-muted)">Score ${c.leadScore}</span>`}
                            </div>
                          </span>
                        </button>
                      `;
                    })
                    .join("")
            }
          </div>
        </section>

        <!-- Pane 2: Active Chat Thread -->
        <section class="inbox-chat-pane" aria-label="Chat thread">
          ${
            !activeConv
              ? `<div class="empty-state"><strong>Select a conversation</strong>Choose a WhatsApp thread from the left pane.</div>`
              : `
                <div class="chat-header">
                  <div class="chat-header-left">
                    <button type="button" class="icon-btn chat-back-btn" id="chat-back-btn" aria-label="Back to conversations">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="m15 18-6-6 6-6" />
                      </svg>
                    </button>
                    <span class="avatar avatar-${escapeHtml(activeConv.avatarTone || "emerald")}" aria-hidden="true">${escapeHtml(activeConv.avatarInitials)}</span>
                    <div class="chat-contact-info">
                      <div class="chat-contact-name">
                        <span>${escapeHtml(activeConv.name)}</span>
                        ${statusBadgeHtml(activeConv)}
                      </div>
                      <div class="chat-contact-sub">${escapeHtml(activeConv.company)} · <span class="mono">${escapeHtml(activeConv.phone)}</span></div>
                    </div>
                  </div>
                  <div class="chat-header-actions">
                    <button
                      type="button"
                      class="btn btn-sm ${activeConv.aiActive ? "btn-amber" : "btn-primary"}"
                      id="toggle-ai-btn"
                      title="${activeConv.aiActive ? "Pause AI autopilot and take over manually" : "Re-enable AI autopilot for this thread"}"
                    >
                      ${activeConv.aiActive ? "Take Over" : "AI Autopilot"}
                    </button>
                    <button type="button" class="icon-btn context-toggle-btn" id="context-toggle-btn" aria-label="Toggle contact context panel">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 16v-4M12 8h.01" />
                      </svg>
                    </button>
                  </div>
                </div>

                ${
                  activeConv.status === "needs_human"
                    ? `
                      <div class="handoff-banner" role="alert">
                        <div><strong>Human handoff required:</strong> ${escapeHtml(activeConv.handoffReason || "Flagged by AI guardrails for review.")}</div>
                        <button type="button" class="btn btn-xs btn-secondary" id="resolve-handoff-btn">Resume AI</button>
                      </div>
                    `
                    : ""
                }

                <div class="chat-messages" id="chat-messages">
                  ${activeConv.messages
                    .map((m) => {
                      if (m.sender === "system") {
                        return `
                          <div class="msg-row msg-row-system">
                            <div class="msg-system-pill">${escapeHtml(m.text)}</div>
                          </div>
                        `;
                      }
                      const checks =
                        m.sender === "ai" || m.sender === "agent"
                          ? `<span class="msg-checks" aria-label="${escapeHtml(m.status || "read")}">✓✓</span>`
                          : "";
                      const aiTag =
                        m.sender === "ai" && m.confidence
                          ? `<span class="msg-ai-tag" title="Matched playbook: ${escapeHtml(m.ruleMatched || "Auto")}">AI · ${m.confidence}%</span>`
                          : "";
                      const senderLabel =
                        m.sender === "agent"
                          ? `<span class="msg-sender-label">Agent</span>`
                          : m.sender === "ai"
                          ? `<span class="msg-sender-label">Chatterdesk AI</span>`
                          : "";
                      return `
                        <div class="msg-row msg-row-${escapeHtml(m.sender)}">
                          <div class="msg-bubble">${escapeHtml(m.text)}</div>
                          <div class="msg-meta">
                            ${senderLabel}
                            ${aiTag}
                            <span class="msg-time">${escapeHtml(m.time)}</span>
                            ${checks}
                          </div>
                        </div>
                      `;
                    })
                    .join("")}
                </div>

                <div class="chat-composer-area">
                  ${
                    activeConv.quickReplies && activeConv.quickReplies.length > 0
                      ? `
                        <div class="quick-replies" aria-label="Quick reply suggestions">
                          ${activeConv.quickReplies
                            .map((qr) => `<button type="button" class="quick-chip" data-quick-reply="${escapeHtml(qr)}">${escapeHtml(qr)}</button>`)
                            .join("")}
                        </div>
                      `
                      : ""
                  }

                  <div class="composer-toolbar">
                    <div class="composer-mode-group" role="group" aria-label="Message sender mode">
                      <button type="button" class="composer-mode-btn ${state.composerMode === "agent" ? "active" : ""}" data-mode="agent">Agent Reply</button>
                      <button type="button" class="composer-mode-btn ${state.composerMode === "customer" ? "active" : ""}" data-mode="customer">Customer Query</button>
                    </div>
                    <button type="button" class="btn btn-xs btn-secondary" id="simulate-customer-btn" title="Insert a realistic customer question and trigger keyword-aware AI reply">
                      Simulate Customer Reply
                    </button>
                  </div>

                  <form class="composer-form" id="chat-composer-form">
                    <textarea
                      id="composer-input"
                      class="composer-input"
                      rows="1"
                      placeholder="${
                        state.composerMode === "customer"
                          ? "Type a customer message to test AI playbook & guardrails…"
                          : "Write a simulated reply as agent…"
                      }"
                      aria-label="Message composer"
                    ></textarea>
                    <button type="submit" class="btn btn-primary" id="composer-send-btn">
                      ${state.composerMode === "customer" ? "Test Query" : "Send"}
                    </button>
                  </form>
                </div>
              `
          }
        </section>

        <!-- Pane 3: Contact & Deal Context -->
        <aside class="inbox-context-pane ${state.contextDrawerOpen ? "open" : ""}" id="inbox-context-pane" aria-label="Contact and deal context">
          ${
            !activeConv
              ? ""
              : `
                <div class="context-section">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:10px;">
                    <div class="context-profile">
                      <span class="avatar avatar-${escapeHtml(activeConv.avatarTone || "emerald")}" style="width:42px;height:42px;font-size:13px;" aria-hidden="true">${escapeHtml(activeConv.avatarInitials)}</span>
                      <div>
                        <div class="context-name">${escapeHtml(activeConv.name)}</div>
                        <div class="context-role">${escapeHtml(activeConv.role)} · ${escapeHtml(activeConv.company)}</div>
                      </div>
                    </div>
                    ${
                      state.contextDrawerOpen
                        ? `<button type="button" class="icon-btn" id="close-context-btn" aria-label="Close context panel" style="width:28px;height:28px;">×</button>`
                        : ""
                    }
                  </div>
                  <div class="context-kv">
                    <div class="context-kv-row"><span class="context-kv-label">Phone</span><span class="context-kv-val mono">${escapeHtml(activeConv.phone)}</span></div>
                    <div class="context-kv-row"><span class="context-kv-label">City</span><span class="context-kv-val">${escapeHtml(activeConv.city)}</span></div>
                    <div class="context-kv-row"><span class="context-kv-label">Source</span><span class="context-kv-val">${escapeHtml(activeConv.source)}</span></div>
                    <div class="context-kv-row"><span class="context-kv-label">CRM</span><span class="context-kv-val">${escapeHtml(activeConv.crmTool || "None")}</span></div>
                    <div class="context-kv-row"><span class="context-kv-label">Est. Volume</span><span class="context-kv-val mono">${formatNumber(activeConv.monthlyVolume)}/mo</span></div>
                  </div>
                </div>

                <div class="context-section">
                  <div class="context-title">Deal &amp; Lead Score</div>
                  <div class="score-header">
                    <span style="font-size:12.5px;color:var(--ink-secondary);">Qualification Fit</span>
                    <span class="score-value">${activeConv.leadScore}/100</span>
                  </div>
                  <div class="score-track" role="progressbar" aria-valuenow="${activeConv.leadScore}" aria-valuemin="0" aria-valuemax="100">
                    <div class="score-fill ${activeConv.leadScore < 65 ? "score-fill-amber" : ""}" style="width:${activeConv.leadScore}%"></div>
                  </div>
                  <div class="context-kv" style="margin-top:10px;">
                    <div class="context-kv-row"><span class="context-kv-label">Deal Value</span><span class="context-kv-val mono">${formatMoney(activeConv.dealValueInr)}</span></div>
                    <div class="context-kv-row"><span class="context-kv-label">Commercial Fit</span><span class="context-kv-val">${escapeHtml(activeConv.commercialFit)}</span></div>
                  </div>
                  <div style="margin-top:12px;">
                    <button
                      type="button"
                      class="btn ${activeConv.status === "qualified" ? "btn-secondary" : "btn-primary"} btn-sm btn-full"
                      id="move-to-qualified-btn"
                      ${activeConv.status === "qualified" ? "disabled" : ""}
                    >
                      ${activeConv.status === "qualified" ? "✓ Qualified in Pipeline" : "Move to Qualified"}
                    </button>
                  </div>
                </div>

                <div class="context-section">
                  <div class="context-title">Tags</div>
                  <div class="tag-list">
                    ${activeConv.tags
                      .map(
                        (tag, idx) => `
                          <span class="tag-chip">
                            ${escapeHtml(tag)}
                            <button type="button" class="tag-remove" data-remove-tag-idx="${idx}" aria-label="Remove tag ${escapeHtml(tag)}">×</button>
                          </span>
                        `
                      )
                      .join("")}
                  </div>
                  <form class="tag-add-form" id="tag-add-form">
                    <input type="text" class="tag-add-input" id="tag-add-input" placeholder="Add tag…" maxlength="24" aria-label="Add new tag" />
                    <button type="submit" class="btn btn-xs btn-secondary">Add</button>
                  </form>
                </div>

                <div class="context-section">
                  <div class="context-title">Internal Notes</div>
                  <textarea class="notes-textarea" id="contact-notes-input" placeholder="Add sales context, pricing notes, or next steps…">${escapeHtml(activeConv.notes || "")}</textarea>
                  <div class="notes-status" id="notes-save-status">Auto-saved locally</div>
                </div>
              `
          }
        </aside>
      </div>
    `;

    // Bind events
    const pricingLink = document.getElementById("inbox-pricing-link");
    if (pricingLink) pricingLink.addEventListener("click", () => setView("pricing"));

    document.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.inboxFilter = pill.dataset.filter;
        saveState();
        render();
      });
    });

    document.querySelectorAll(".conv-item").forEach((item) => {
      item.addEventListener("click", () => {
        const id = item.dataset.convId;
        state.selectedConvId = id;
        const found = state.conversations.find((c) => c.id === id);
        if (found) found.unread = 0;
        state.mobileShowChat = true;
        saveState();
        render();
        scrollChatToBottom();
      });
    });

    const backBtn = document.getElementById("chat-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        state.mobileShowChat = false;
        render();
      });
    }

    const ctxToggle = document.getElementById("context-toggle-btn");
    if (ctxToggle) {
      ctxToggle.addEventListener("click", () => {
        state.contextDrawerOpen = !state.contextDrawerOpen;
        render();
      });
    }

    const ctxClose = document.getElementById("close-context-btn");
    if (ctxClose) {
      ctxClose.addEventListener("click", () => {
        state.contextDrawerOpen = false;
        render();
      });
    }

    if (!activeConv) return;

    const toggleAiBtn = document.getElementById("toggle-ai-btn");
    if (toggleAiBtn) {
      toggleAiBtn.addEventListener("click", () => {
        activeConv.aiActive = !activeConv.aiActive;
        if (activeConv.aiActive && activeConv.status === "needs_human") {
          activeConv.status = "ai_active";
          delete activeConv.handoffReason;
        }
        activeConv.messages.push({
          id: uid("m"),
          sender: "system",
          text: activeConv.aiActive
            ? "AI Autopilot resumed for this conversation."
            : "Human agent took over — AI Autopilot paused.",
          time: nowTimeLabel(),
          status: "delivered"
        });
        saveState();
        render();
        scrollChatToBottom();
        showToast(activeConv.aiActive ? "AI Autopilot enabled" : "You took over this chat", activeConv.aiActive ? "emerald" : "amber");
      });
    }

    const resolveBtn = document.getElementById("resolve-handoff-btn");
    if (resolveBtn) {
      resolveBtn.addEventListener("click", () => {
        activeConv.aiActive = true;
        activeConv.status = "ai_active";
        delete activeConv.handoffReason;
        activeConv.messages.push({
          id: uid("m"),
          sender: "system",
          text: "Handoff resolved · AI Autopilot resumed.",
          time: nowTimeLabel(),
          status: "delivered"
        });
        saveState();
        render();
        scrollChatToBottom();
        showToast("Handoff resolved — AI resumed", "emerald");
      });
    }

    // Quick reply chips
    document.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.composerMode = "agent";
        const input = document.getElementById("composer-input");
        if (input) {
          input.value = chip.dataset.quickReply;
          input.focus();
        }
        document.querySelectorAll(".composer-mode-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.mode === "agent");
        });
        const sendBtn = document.getElementById("composer-send-btn");
        if (sendBtn) sendBtn.textContent = "Send";
      });
    });

    // Composer mode toggle
    document.querySelectorAll(".composer-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.composerMode = btn.dataset.mode;
        document.querySelectorAll(".composer-mode-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.mode === state.composerMode);
        });
        const input = document.getElementById("composer-input");
        const sendBtn = document.getElementById("composer-send-btn");
        if (input) {
          input.placeholder =
            state.composerMode === "customer"
              ? "Type a customer message to test AI playbook & guardrails…"
              : "Write a simulated reply as agent…";
          input.focus();
        }
        if (sendBtn) {
          sendBtn.textContent = state.composerMode === "customer" ? "Test Query" : "Send";
        }
      });
    });

    function runCustomerMessageFlow(text) {
      activeConv.messages.push({
        id: uid("m"),
        sender: "customer",
        text,
        time: nowTimeLabel(),
        status: "read"
      });
      activeConv.lastActivity = nowTimeLabel();

      const match = matchPlaybookMessage(text);
      if (match.rule) {
        match.rule.matches = (Number(match.rule.matches) || 0) + 1;
      }

      if (match.escalate) {
        activeConv.aiActive = false;
        activeConv.status = "needs_human";
        activeConv.handoffReason = match.reason;
        activeConv.messages.push({
          id: uid("m"),
          sender: "ai",
          text: match.reply,
          time: nowTimeLabel(),
          status: "delivered",
          confidence: match.confidence,
          ruleMatched: "Guardrail Fallback"
        });
        activeConv.messages.push({
          id: uid("m"),
          sender: "system",
          text: `AI paused & handed off · ${match.reason}`,
          time: nowTimeLabel(),
          status: "delivered"
        });
        showToast("Escalated to human queue", "amber");
      } else {
        activeConv.aiActive = true;
        if (activeConv.status === "needs_human") activeConv.status = "ai_active";
        activeConv.messages.push({
          id: uid("m"),
          sender: "ai",
          text: match.reply,
          time: nowTimeLabel(),
          status: "delivered",
          confidence: match.confidence,
          ruleMatched: match.rule ? match.rule.title : "AI Qualifier"
        });
        activeConv.leadScore = Math.min(98, activeConv.leadScore + 2);
        showToast(`AI replied (${match.confidence}% confidence)`, "emerald");
      }

      saveState();
      render();
      scrollChatToBottom();
    }

    const composerForm = document.getElementById("chat-composer-form");
    const composerInput = document.getElementById("composer-input");
    if (composerForm && composerInput) {
      composerInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          composerForm.requestSubmit();
        }
      });

      composerForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = composerInput.value.trim();
        if (!text) return;
        composerInput.value = "";

        if (state.composerMode === "customer") {
          runCustomerMessageFlow(text);
        } else {
          activeConv.messages.push({
            id: uid("m"),
            sender: "agent",
            text,
            time: nowTimeLabel(),
            status: "delivered"
          });
          activeConv.lastActivity = nowTimeLabel();
          activeConv.aiActive = false;
          if (activeConv.status === "needs_human") {
            activeConv.status = "ai_active";
            delete activeConv.handoffReason;
          }
          saveState();
          render();
          scrollChatToBottom();
          showToast("Simulated reply added", "emerald");
        }
      });
    }

    const simBtn = document.getElementById("simulate-customer-btn");
    if (simBtn) {
      simBtn.addEventListener("click", () => {
        const bank = SEED.SIMULATED_CUSTOMER_MESSAGES;
        const picked = bank[state.simIndex % bank.length];
        state.simIndex += 1;
        runCustomerMessageFlow(picked.text);
      });
    }

    // Move to Qualified
    const qualBtn = document.getElementById("move-to-qualified-btn");
    if (qualBtn) {
      qualBtn.addEventListener("click", () => {
        activeConv.status = "qualified";
        activeConv.leadScore = Math.max(activeConv.leadScore, 82);
        delete activeConv.handoffReason;
        if (!activeConv.tags.includes("Qualified")) activeConv.tags.push("Qualified");

        const linkedLead = state.leads.find((l) => l.conversationId === activeConv.id);
        if (linkedLead && linkedLead.stage === "new") {
          linkedLead.stage = "qualified";
          linkedLead.updatedAt = todayIso();
        }
        saveState();
        render();
        showToast(`${activeConv.name} moved to Qualified`, "emerald");
      });
    }

    // Tags add/remove
    document.querySelectorAll("[data-remove-tag-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.removeTagIdx);
        activeConv.tags.splice(idx, 1);
        saveState();
        render();
      });
    });

    const tagForm = document.getElementById("tag-add-form");
    if (tagForm) {
      tagForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = document.getElementById("tag-add-input");
        const tag = input.value.trim();
        if (!tag) return;
        if (!activeConv.tags.includes(tag)) activeConv.tags.push(tag);
        input.value = "";
        saveState();
        render();
      });
    }

    // Notes auto-save
    const notesInput = document.getElementById("contact-notes-input");
    const notesStatus = document.getElementById("notes-save-status");
    if (notesInput) {
      let timer = null;
      notesInput.addEventListener("input", () => {
        activeConv.notes = notesInput.value;
        if (notesStatus) notesStatus.textContent = "Saving…";
        clearTimeout(timer);
        timer = setTimeout(() => {
          saveState();
          if (notesStatus) notesStatus.textContent = `Saved · ${nowTimeLabel()}`;
        }, 250);
      });
    }

    scrollChatToBottom();
  }

  function scrollChatToBottom() {
    const el = document.getElementById("chat-messages");
    if (el) el.scrollTop = el.scrollHeight;
  }

  /* -------------------------------------------------------
     VIEW 2: LEADS PIPELINE (KANBAN)
  ------------------------------------------------------- */
  function renderPipelineView(container) {
    const q = state.searchQuery.trim().toLowerCase();
    const visibleLeads = state.leads.filter((l) => {
      if (!q) return true;
      return `${l.name} ${l.company} ${l.city} ${l.source} ${l.expansionInterest} ${l.phone}`
        .toLowerCase()
        .includes(q);
    });

    const totalValue = visibleLeads.reduce((s, l) => s + Number(l.valueInr || 0), 0);
    const weightedValue = visibleLeads.reduce(
      (s, l) => s + Number(l.valueInr || 0) * getStageMeta(l.stage).probability,
      0
    );
    const wonLeads = visibleLeads.filter((l) => l.stage === "won");
    const wonValue = wonLeads.reduce((s, l) => s + Number(l.valueInr || 0), 0);

    container.innerHTML = `
      <div class="view-page">
        <div class="view-header">
          <div>
            <h1 class="view-title">Leads Pipeline</h1>
            <p class="view-subtitle">Move WhatsApp prospects from initial inquiry to 30-day pilot won. Drag cards or use quick arrows.</p>
          </div>
          <div class="view-actions">
            <button type="button" class="btn btn-secondary" id="pipeline-export-csv-btn">Export CSV</button>
            <button type="button" class="btn btn-primary" id="add-lead-btn">+ Add Lead</button>
          </div>
        </div>

        <div class="summary-strip">
          <div class="stat-card">
            <div class="stat-label">Total Pipeline Value</div>
            <div class="stat-value">${formatMoney(totalValue)}</div>
            <div class="stat-foot">${visibleLeads.length} active opportunities</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Weighted Forecast</div>
            <div class="stat-value">${formatMoney(weightedValue)}</div>
            <div class="stat-foot">Stage-probability adjusted</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pilot Won</div>
            <div class="stat-value">${formatMoney(wonValue)}</div>
            <div class="stat-foot">${wonLeads.length} closed pilot${wonLeads.length === 1 ? "" : "s"}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Standard Pilot Price</div>
            <div class="stat-value">${formatMoney(CFG.pilot.priceInr)}</div>
            <div class="stat-foot">30 days · 1,000 AI convs</div>
          </div>
        </div>

        <div class="kanban-board" id="kanban-board">
          ${SEED.PIPELINE_STAGES.map((stage, stageIdx) => {
            const stageLeads = visibleLeads.filter((l) => l.stage === stage.id);
            const sum = stageLeads.reduce((s, l) => s + Number(l.valueInr || 0), 0);
            return `
              <section class="kanban-col" data-stage-id="${stage.id}" aria-label="${escapeHtml(stage.label)} column">
                <div class="kanban-col-header">
                  <div class="kanban-col-title">
                    <span>${escapeHtml(stage.label)}</span>
                    <span class="badge badge-neutral">${stageLeads.length}</span>
                  </div>
                  <span class="kanban-col-sum">${formatMoney(sum)}</span>
                </div>
                <div class="kanban-cards">
                  ${
                    stageLeads.length === 0
                      ? `<div class="empty-state" style="padding:18px 8px;font-size:12px;">Drop a lead here</div>`
                      : stageLeads
                          .map((lead) => {
                            const canBack = stageIdx > 0;
                            const canNext = stageIdx < SEED.PIPELINE_STAGES.length - 1;
                            return `
                              <article class="lead-card" draggable="true" data-lead-id="${escapeHtml(lead.id)}">
                                <div class="lead-card-top">
                                  <div>
                                    <div class="lead-card-name">${escapeHtml(lead.name)}</div>
                                    <div class="lead-card-company">${escapeHtml(lead.company)} · ${escapeHtml(lead.city)}</div>
                                  </div>
                                  <div class="lead-card-value">${formatMoney(lead.valueInr)}</div>
                                </div>
                                <div class="lead-card-meta">
                                  <span class="badge badge-emerald">${escapeHtml(lead.expansionInterest)}</span>
                                  <span class="badge badge-neutral">${escapeHtml(lead.source)}</span>
                                </div>
                                <div class="lead-card-next">Next: ${escapeHtml(lead.nextStep)}</div>
                                <div class="lead-card-actions">
                                  <div class="lead-move-group">
                                    <button type="button" class="btn btn-xs btn-secondary" data-move-lead="${escapeHtml(lead.id)}" data-dir="-1" ${canBack ? "" : "disabled"} aria-label="Move ${escapeHtml(lead.name)} to previous stage">←</button>
                                    <button type="button" class="btn btn-xs btn-secondary" data-move-lead="${escapeHtml(lead.id)}" data-dir="1" ${canNext ? "" : "disabled"} aria-label="Move ${escapeHtml(lead.name)} to next stage">${stageIdx === 2 ? "Won →" : "→"}</button>
                                  </div>
                                  ${
                                    lead.conversationId
                                      ? `<button type="button" class="btn btn-xs btn-ghost" data-open-conv="${escapeHtml(lead.conversationId)}">Open Chat</button>`
                                      : ""
                                  }
                                </div>
                              </article>
                            `;
                          })
                          .join("")
                  }
                </div>
              </section>
            `;
          }).join("")}
        </div>
      </div>
    `;

    function moveLeadToStage(leadId, newStageId) {
      const lead = state.leads.find((l) => l.id === leadId);
      if (!lead || lead.stage === newStageId) return;
      lead.stage = newStageId;
      lead.updatedAt = todayIso();

      const conv = state.conversations.find((c) => c.id === lead.conversationId);
      if (conv && (newStageId === "qualified" || newStageId === "demo" || newStageId === "won")) {
        conv.status = "qualified";
        conv.leadScore = Math.max(conv.leadScore, newStageId === "won" ? 95 : newStageId === "demo" ? 86 : 80);
      }

      saveState();
      render();
      showToast(`Moved ${lead.name} to ${getStageMeta(newStageId).label}`, "emerald");
    }

    document.getElementById("pipeline-export-csv-btn").addEventListener("click", exportLeadsCsv);
    document.getElementById("add-lead-btn").addEventListener("click", openAddLeadModal);

    document.querySelectorAll("[data-move-lead]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const lead = state.leads.find((l) => l.id === btn.dataset.moveLead);
        if (!lead) return;
        const idx = SEED.PIPELINE_STAGES.findIndex((s) => s.id === lead.stage);
        const nextIdx = idx + Number(btn.dataset.dir);
        if (nextIdx >= 0 && nextIdx < SEED.PIPELINE_STAGES.length) {
          moveLeadToStage(lead.id, SEED.PIPELINE_STAGES[nextIdx].id);
        }
      });
    });

    document.querySelectorAll("[data-open-conv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedConvId = btn.dataset.openConv;
        state.mobileShowChat = true;
        setView("inbox");
      });
    });

    // Drag & Drop
    document.querySelectorAll(".lead-card").forEach((card) => {
      card.addEventListener("dragstart", () => {
        draggedLeadId = card.dataset.leadId;
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => {
        draggedLeadId = null;
        card.classList.remove("dragging");
        document.querySelectorAll(".kanban-col").forEach((c) => c.classList.remove("drag-over"));
      });
    });

    document.querySelectorAll(".kanban-col").forEach((col) => {
      col.addEventListener("dragover", (e) => {
        e.preventDefault();
        col.classList.add("drag-over");
      });
      col.addEventListener("dragleave", () => {
        col.classList.remove("drag-over");
      });
      col.addEventListener("drop", (e) => {
        e.preventDefault();
        col.classList.remove("drag-over");
        if (draggedLeadId) moveLeadToStage(draggedLeadId, col.dataset.stageId);
      });
    });
  }

  /* -------------------------------------------------------
     VIEW 3: BROADCASTS
  ------------------------------------------------------- */
  function renderBroadcastsView(container) {
    const q = state.searchQuery.trim().toLowerCase();
    const campaigns = state.campaigns.filter((c) => {
      if (!q) return true;
      return `${c.name} ${c.templateName} ${c.segment} ${c.category}`.toLowerCase().includes(q);
    });

    const totalSent = state.campaigns.reduce((s, c) => s + c.sent, 0);
    const totalDelivered = state.campaigns.reduce((s, c) => s + c.delivered, 0);
    const totalRead = state.campaigns.reduce((s, c) => s + c.read, 0);
    const totalSpend = state.campaigns.reduce((s, c) => s + c.costInr, 0);
    const delRate = totalSent > 0 ? Math.round((totalDelivered / totalSent) * 100) : 0;
    const readRate = totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0;

    container.innerHTML = `
      <div class="view-page">
        <div class="view-header">
          <div>
            <h1 class="view-title">Broadcasts</h1>
            <p class="view-subtitle">Manage sample WhatsApp templates and simulate segmented outbound campaigns with cost estimates.</p>
          </div>
          <div class="view-actions">
            <button type="button" class="btn btn-primary" id="new-campaign-btn">+ New Campaign</button>
          </div>
        </div>

        <div class="summary-strip">
          <div class="stat-card">
            <div class="stat-label">Messages Sent</div>
            <div class="stat-value">${formatNumber(totalSent)}</div>
            <div class="stat-foot">${state.campaigns.length} campaigns tracked</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Delivery Rate</div>
            <div class="stat-value">${delRate}%</div>
            <div class="stat-foot">${formatNumber(totalDelivered)} delivered</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Read Rate</div>
            <div class="stat-value">${readRate}%</div>
            <div class="stat-foot">${formatNumber(totalRead)} opened</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Est. Template Spend</div>
            <div class="stat-value">${formatMoney(totalSpend, 2)}</div>
            <div class="stat-foot">Utility &amp; marketing rates</div>
          </div>
        </div>

        <div class="broadcast-grid">
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Campaign History</h2>
                <div class="panel-sub">Simulated delivery, read, and reply metrics (sample data)</div>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Campaign</th>
                    <th>Segment</th>
                    <th>Sent</th>
                    <th>Delivered</th>
                    <th>Read</th>
                    <th>Replied</th>
                    <th>Cost</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  ${
                    campaigns.length === 0
                      ? `<tr><td colspan="8" style="text-align:center;color:var(--ink-muted);padding:24px;">No campaigns match your search.</td></tr>`
                      : campaigns
                          .map((c) => {
                            const dPct = c.sent ? Math.round((c.delivered / c.sent) * 100) : 0;
                            const rPct = c.delivered ? Math.round((c.read / c.delivered) * 100) : 0;
                            const repPct = c.read ? Math.round((c.replied / c.read) * 100) : 0;
                            const displayStatus = c.status === "Live" ? "Simulated" : c.status;
                            return `
                              <tr>
                                <td>
                                  <div style="font-weight:600;color:var(--ink-primary);">${escapeHtml(c.name)}</div>
                                  <div class="mono" style="font-size:11px;color:var(--ink-muted);margin-top:2px;">${escapeHtml(c.templateName)} · ${escapeHtml(c.sentAt)}</div>
                                </td>
                                <td>${escapeHtml(c.segment)}</td>
                                <td class="mono">${formatNumber(c.sent)}</td>
                                <td class="mono">${dPct}%</td>
                                <td class="mono">${rPct}%</td>
                                <td class="mono">${c.replied} <span style="color:var(--ink-muted);font-size:11px;">(${repPct}%)</span></td>
                                <td class="mono">${formatMoney(c.costInr, 2)}</td>
                                <td><span class="badge ${displayStatus === "Simulated" ? "badge-emerald" : "badge-neutral"}">${escapeHtml(displayStatus)}</span></td>
                              </tr>
                            `;
                          })
                          .join("")
                  }
                </tbody>
              </table>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">WhatsApp Templates</h2>
                <div class="panel-sub">${state.templates.length} sample templates (simulated locally)</div>
              </div>
            </div>
            <div class="template-list">
              ${state.templates
                .map((t) => {
                  const rate = CFG.broadcastRateInr[t.category] || 0.88;
                  return `
                    <div class="template-item">
                      <div class="template-top">
                        <div>
                          <div class="template-name">${escapeHtml(t.title)}</div>
                          <div class="template-code">${escapeHtml(t.name)} · ${escapeHtml(t.language)}</div>
                        </div>
                        <span class="badge ${t.status === "Approved" ? "badge-emerald" : "badge-amber"}">${escapeHtml(t.status)}</span>
                      </div>
                      <div class="template-body-preview">${escapeHtml(t.body)}</div>
                      <div class="template-foot">
                        <span class="badge badge-neutral" style="text-transform:capitalize;">${escapeHtml(t.category)} · ${formatMoney(rate, 2)}/msg</span>
                        <button type="button" class="btn btn-xs btn-secondary" data-use-template="${escapeHtml(t.id)}">Use Template</button>
                      </div>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </section>
        </div>
      </div>
    `;

    document.getElementById("new-campaign-btn").addEventListener("click", () => openNewCampaignModal());
    document.querySelectorAll("[data-use-template]").forEach((btn) => {
      btn.addEventListener("click", () => openNewCampaignModal(btn.dataset.useTemplate));
    });
  }

  /* -------------------------------------------------------
     VIEW 4: AI PLAYBOOK
  ------------------------------------------------------- */
  function renderPlaybookView(container) {
    const q = state.searchQuery.trim().toLowerCase();
    const rules = state.playbookRules.filter((r) => {
      if (!q) return true;
      return `${r.title} ${r.category} ${r.keywords} ${r.response}`.toLowerCase().includes(q);
    });
    const activeCount = state.playbookRules.filter((r) => r.active).length;

    container.innerHTML = `
      <div class="view-page">
        <div class="view-header">
          <div>
            <h1 class="view-title">AI Playbook</h1>
            <p class="view-subtitle">Edit auto-reply knowledge rules and configure confidence thresholds for safe human escalation.</p>
          </div>
          <div class="view-actions">
            <button type="button" class="btn btn-primary" id="add-rule-btn">+ Add Rule</button>
          </div>
        </div>

        <div class="playbook-layout">
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Knowledge Base Rules</h2>
                <div class="panel-sub">${activeCount} of ${state.playbookRules.length} rules active</div>
              </div>
            </div>
            <div class="rule-list">
              ${
                rules.length === 0
                  ? `<div class="empty-state"><strong>No rules found</strong>Clear your search or add a new knowledge rule.</div>`
                  : rules
                      .map(
                        (r) => `
                          <article class="rule-item ${r.active ? "" : "paused"}">
                            <div class="rule-top">
                              <div>
                                <div class="rule-title-row">
                                  <span class="rule-title">${escapeHtml(r.title)}</span>
                                  <span class="badge badge-neutral">${escapeHtml(r.category)}</span>
                                  <span class="badge ${r.confidence >= state.guardrails.confidenceThreshold ? "badge-emerald" : "badge-amber"} mono">${r.confidence}% conf</span>
                                </div>
                                <div class="rule-keywords">Triggers: ${escapeHtml(r.keywords)}</div>
                              </div>
                              <label class="switch" title="${r.active ? "Pause rule" : "Activate rule"}">
                                <input type="checkbox" data-toggle-rule="${escapeHtml(r.id)}" ${r.active ? "checked" : ""} aria-label="Toggle ${escapeHtml(r.title)}" />
                                <span class="switch-slider"></span>
                              </label>
                            </div>
                            <div class="rule-response">${escapeHtml(r.response)}</div>
                            <div class="rule-bottom">
                              <span class="mono">${r.matches} matched replies</span>
                              <div class="rule-actions">
                                <button type="button" class="btn btn-xs btn-secondary" data-edit-rule="${escapeHtml(r.id)}">Edit</button>
                                <button type="button" class="btn btn-xs btn-danger" data-delete-rule="${escapeHtml(r.id)}">Delete</button>
                              </div>
                            </div>
                          </article>
                        `
                      )
                      .join("")
              }
            </div>
          </section>

          <div style="display:flex;flex-direction:column;gap:18px;">
            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Escalation Guardrails</h2>
                  <div class="panel-sub">Keep high-stakes deals safe for human takeover</div>
                </div>
              </div>
              <form class="panel-body" id="guardrails-form">
                <div class="form-field">
                  <label class="form-label" for="gr-threshold">Confidence threshold: <span class="mono" id="gr-threshold-val">${state.guardrails.confidenceThreshold}%</span></label>
                  <input type="range" class="emerald-range" id="gr-threshold" min="50" max="95" value="${state.guardrails.confidenceThreshold}" />
                  <div class="form-hint">Messages scoring below this threshold pause AI and alert your inbox in amber.</div>
                </div>

                <div class="form-field" style="flex-direction:row;align-items:center;justify-content:space-between;padding:8px 0;border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
                  <div>
                    <div class="form-label">Business hours only</div>
                    <div class="form-hint">${escapeHtml(state.guardrails.timezone)}</div>
                  </div>
                  <label class="switch">
                    <input type="checkbox" id="gr-hours-toggle" ${state.guardrails.businessHoursOnly ? "checked" : ""} aria-label="Restrict AI to business hours" />
                    <span class="switch-slider"></span>
                  </label>
                </div>

                <div class="form-grid" style="margin-top:10px;">
                  <div class="form-field">
                    <label class="form-label" for="gr-start">Start time</label>
                    <input class="form-input mono" type="time" id="gr-start" value="${escapeHtml(state.guardrails.hoursStart)}" />
                  </div>
                  <div class="form-field">
                    <label class="form-label" for="gr-end">End time</label>
                    <input class="form-input mono" type="time" id="gr-end" value="${escapeHtml(state.guardrails.hoursEnd)}" />
                  </div>
                </div>

                <div class="form-field">
                  <label class="form-label" for="gr-keywords">Always escalate on keywords</label>
                  <textarea class="form-textarea" id="gr-keywords" style="min-height:66px;">${escapeHtml(state.guardrails.escalationKeywords)}</textarea>
                </div>

                <div class="form-field">
                  <label class="form-label" for="gr-fallback">Fallback handoff message</label>
                  <textarea class="form-textarea" id="gr-fallback" style="min-height:76px;">${escapeHtml(state.guardrails.fallbackMessage)}</textarea>
                </div>

                <button type="submit" class="btn btn-primary btn-full">Save Guardrails</button>
              </form>
            </section>

            <section class="panel">
              <div class="panel-header">
                <div>
                  <h2 class="panel-title">Interactive Rule Tester</h2>
                  <div class="panel-sub">Test how the agent responds to any phrase</div>
                </div>
              </div>
              <div class="panel-body">
                <form id="rule-tester-form" style="display:flex;gap:8px;">
                  <input class="form-input" id="rule-tester-input" placeholder="e.g. Do you support Zoho CRM?" value="${lastRuleTestResult ? escapeHtml(lastRuleTestResult.query) : ""}" />
                  <button type="submit" class="btn btn-secondary">Test</button>
                </form>
                ${
                  lastRuleTestResult
                    ? `
                      <div class="tester-result ${lastRuleTestResult.escalate ? "escalated" : "matched"}">
                        <div style="font-weight:700;margin-bottom:4px;">
                          ${lastRuleTestResult.escalate ? "Escalates to Human" : `Auto-replies (${lastRuleTestResult.confidence}% confidence)`}
                        </div>
                        <div style="font-size:11.5px;margin-bottom:6px;opacity:0.9;">${escapeHtml(lastRuleTestResult.reason)}</div>
                        <div style="color:var(--ink-primary);">${escapeHtml(lastRuleTestResult.reply)}</div>
                      </div>
                    `
                    : ""
                }
              </div>
            </section>
          </div>
        </div>
      </div>
    `;

    document.getElementById("add-rule-btn").addEventListener("click", () => openRuleModal(null));

    document.querySelectorAll("[data-toggle-rule]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const r = state.playbookRules.find((x) => x.id === cb.dataset.toggleRule);
        if (!r) return;
        r.active = cb.checked;
        saveState();
        render();
        showToast(`${r.title} ${r.active ? "activated" : "paused"}`);
      });
    });

    document.querySelectorAll("[data-edit-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const r = state.playbookRules.find((x) => x.id === btn.dataset.editRule);
        if (r) openRuleModal(r);
      });
    });

    document.querySelectorAll("[data-delete-rule]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const r = state.playbookRules.find((x) => x.id === btn.dataset.deleteRule);
        if (!r) return;
        openModal({
          title: "Delete playbook rule?",
          subtitle: `"${r.title}" will be permanently removed from your auto-reply knowledge base.`,
          bodyHtml: `<p style="margin:0;color:var(--ink-secondary);font-size:13px;">You can recreate it anytime or restore defaults using Reset Demo.</p>`,
          footerHtml: `
            <button type="button" class="btn btn-secondary" id="del-rule-cancel">Cancel</button>
            <button type="button" class="btn btn-danger" id="del-rule-confirm">Delete Rule</button>
          `,
          onMount: () => {
            document.getElementById("del-rule-cancel").addEventListener("click", closeModal);
            document.getElementById("del-rule-confirm").addEventListener("click", () => {
              state.playbookRules = state.playbookRules.filter((x) => x.id !== r.id);
              saveState();
              closeModal();
              render();
              showToast(`Deleted rule "${r.title}"`);
            });
          }
        });
      });
    });

    const thr = document.getElementById("gr-threshold");
    const thrVal = document.getElementById("gr-threshold-val");
    thr.addEventListener("input", () => {
      thrVal.textContent = `${thr.value}%`;
    });

    document.getElementById("guardrails-form").addEventListener("submit", (e) => {
      e.preventDefault();
      state.guardrails.confidenceThreshold = Number(thr.value) || 72;
      state.guardrails.businessHoursOnly = document.getElementById("gr-hours-toggle").checked;
      state.guardrails.hoursStart = document.getElementById("gr-start").value || "09:30";
      state.guardrails.hoursEnd = document.getElementById("gr-end").value || "19:00";
      state.guardrails.escalationKeywords = document.getElementById("gr-keywords").value.trim();
      state.guardrails.fallbackMessage = document.getElementById("gr-fallback").value.trim();
      saveState();
      render();
      showToast("Escalation guardrails saved", "emerald");
    });

    document.getElementById("rule-tester-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const query = document.getElementById("rule-tester-input").value.trim();
      if (!query) return;
      const res = matchPlaybookMessage(query);
      lastRuleTestResult = Object.assign({ query }, res);
      render();
    });
  }

  /* -------------------------------------------------------
     VIEW 5: PRICING & PILOT (COMMERCIAL ENGINE)
  ------------------------------------------------------- */
  function buildQuoteLinesHtml(q) {
    return `
      <div class="quote-line">
        <span class="quote-line-label">Platform fee (includes 1,000 convs)</span>
        <span class="quote-line-val">${formatMoney(q.platformInr)}</span>
      </div>
      <div class="quote-line">
        <span class="quote-line-label">Extra usage (${formatNumber(q.extraConvs)} × ${formatMoney(CFG.subscription.extraConversationInr, 2)})</span>
        <span class="quote-line-val">${formatMoney(q.usageInr, 2)}</span>
      </div>
      ${
        q.selectedAddons.length === 0
          ? `<div class="quote-line"><span class="quote-line-label">Expansion add-ons</span><span class="quote-line-val">${formatMoney(0)}</span></div>`
          : q.selectedAddons
              .map(
                (a) => `
                  <div class="quote-line">
                    <span class="quote-line-label">${escapeHtml(a.name)}${a.id === "crm_sync" ? ` (${escapeHtml(state.calc.crm)})` : ""}</span>
                    <span class="quote-line-val">${formatMoney(a.priceInr)}</span>
                  </div>
                `
              )
              .join("")
      }
    `;
  }

  function updatePricingQuoteDOM() {
    const q = calculateQuote();
    const badge = document.getElementById("calc-conv-badge");
    if (badge) badge.textContent = `${formatNumber(q.convs)} convs/mo`;
    const lines = document.getElementById("quote-lines-box");
    if (lines) lines.innerHTML = buildQuoteLinesHtml(q);
    const total = document.getElementById("quote-monthly-total");
    if (total) total.textContent = formatMoney(q.monthlyTotalInr);
    const cpc = document.getElementById("quote-cpc");
    if (cpc) cpc.textContent = formatMoney(q.costPerConvInr, 2);
    const y1 = document.getElementById("quote-year1-total");
    if (y1) y1.textContent = formatMoney(q.year1Inr);
    const hrs = document.getElementById("quote-hours-saved");
    if (hrs) hrs.textContent = `~${formatNumber(q.hoursSaved)} hrs`;
  }

  function renderPricingView(container) {
    const q = calculateQuote();
    const rateNote = state.currency === "USD" ? `Converted at 1 USD = ₹${CFG.usdRate}` : "Billed in INR · 18% GST applicable for India entities";

    container.innerHTML = `
      <div class="view-page">
        <div class="view-header">
          <div>
            <h1 class="view-title">Pricing &amp; Pilot</h1>
            <p class="view-subtitle">Transparent land-and-expand commercial model for WhatsApp AI revenue teams. ${escapeHtml(rateNote)}.</p>
          </div>
          <div class="view-actions">
            <button type="button" class="btn btn-primary" id="pricing-start-pilot-btn">Start 30-Day Pilot</button>
          </div>
        </div>

        <!-- 3-Stage Commercial Journey -->
        <section class="journey-grid" aria-label="Commercial journey stages">
          <article class="stage-card stage-card-featured">
            <div class="stage-step">Stage 01 · Initial Sales Model</div>
            <h2 class="stage-title">30-Day Paid Pilot</h2>
            <div class="stage-price">${formatMoney(CFG.pilot.priceInr)}</div>
            <div class="stage-price-note">One-time · 30 days · 1,000 AI conversations &amp; setup</div>
            <ul class="stage-list">
              ${CFG.pilot.deliverables.map((d) => `<li><span class="stage-check">✓</span><span>${escapeHtml(d)}</span></li>`).join("")}
            </ul>
            <button type="button" class="btn btn-primary btn-sm btn-full" style="margin-top:14px;" id="stage1-pilot-btn">Start 30-Day Pilot</button>
          </article>

          <article class="stage-card">
            <div class="stage-step">Stage 02 · Recurring Model</div>
            <h2 class="stage-title">Monthly Subscription + Usage</h2>
            <div class="stage-price">${formatMoney(CFG.subscription.platformFeeInr)}<span style="font-size:13px;color:var(--ink-secondary);font-weight:400;">/mo</span></div>
            <div class="stage-price-note">+ ${formatMoney(CFG.subscription.extraConversationInr, 2)} per extra AI conversation beyond 1,000</div>
            <ul class="stage-list">
              <li><span class="stage-check">✓</span><span>1,000 AI conversations included monthly</span></li>
              <li><span class="stage-check">✓</span><span>Unlimited team seats &amp; live handoff desk</span></li>
              <li><span class="stage-check">✓</span><span>WhatsApp broadcasts &amp; Kanban pipeline</span></li>
              <li><span class="stage-check">✓</span><span>Custom playbook rules &amp; confidence guardrails</span></li>
            </ul>
          </article>

          <article class="stage-card">
            <div class="stage-step">Stage 03 · Expansion Opportunity</div>
            <h2 class="stage-title">Voice, CRM &amp; Analytics</h2>
            <div class="stage-price">Modular Add-ons</div>
            <div class="stage-price-note">Enable once the WhatsApp pilot proves ROI</div>
            <ul class="stage-list">
              ${CFG.addons
                .map(
                  (a) => `
                    <li>
                      <span class="stage-check">+</span>
                      <span><strong>${escapeHtml(a.name)}</strong> (${formatMoney(a.priceInr)}/mo)${a.options ? ` — ${a.options.join(" / ")}` : ""}</span>
                    </li>
                  `
                )
                .join("")}
            </ul>
          </article>
        </section>

        <!-- Interactive Pricing Calculator -->
        <section class="calc-grid" aria-label="Interactive pricing calculator">
          <div class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Interactive Monthly Calculator</h2>
                <div class="panel-sub">Model post-pilot spend as your conversation volume and expansion stack grow</div>
              </div>
              <span class="badge badge-emerald mono" id="calc-conv-badge">${formatNumber(q.convs)} convs/mo</span>
            </div>
            <div class="panel-body">
              <div class="form-field" style="margin-bottom:4px;">
                <label class="form-label" for="calc-conv-slider">Monthly AI conversations</label>
                <div class="range-wrap">
                  <input type="range" class="emerald-range" id="calc-conv-slider" min="500" max="25000" step="250" value="${q.convs}" />
                </div>
                <div class="range-ticks">
                  <span>500</span>
                  <span>1,000 incl.</span>
                  <span>10,000</span>
                  <span>25,000</span>
                </div>
              </div>

              <div class="context-title" style="margin-top:20px;">Expansion Add-ons</div>
              <div class="addon-list">
                ${CFG.addons
                  .map((addon) => {
                    const enabled = Boolean(state.calc.addons[addon.id]);
                    return `
                      <div class="addon-row ${enabled ? "enabled" : ""}">
                        <div style="flex:1;">
                          <div class="addon-name">${escapeHtml(addon.name)}</div>
                          <div class="addon-desc">${escapeHtml(addon.shortDesc)}</div>
                          ${
                            addon.id === "crm_sync" && enabled
                              ? `
                                <div class="crm-picker" role="group" aria-label="Select CRM platform">
                                  ${addon.options
                                    .map(
                                      (opt) => `
                                        <button type="button" class="crm-chip ${state.calc.crm === opt ? "active" : ""}" data-crm-opt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>
                                      `
                                    )
                                    .join("")}
                                </div>
                              `
                              : ""
                          }
                        </div>
                        <div class="addon-right">
                          <span class="addon-price">${formatMoney(addon.priceInr)}/mo</span>
                          <label class="switch">
                            <input type="checkbox" data-addon-toggle="${escapeHtml(addon.id)}" ${enabled ? "checked" : ""} aria-label="Toggle ${escapeHtml(addon.name)}" />
                            <span class="switch-slider"></span>
                          </label>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            </div>
          </div>

          <aside class="quote-panel" aria-live="polite">
            <div class="context-title" style="margin-bottom:4px;">Estimated Recurring Quote</div>
            <div style="font-size:12.5px;color:var(--ink-secondary);">Post-pilot monthly subscription + usage</div>

            <div class="quote-lines" id="quote-lines-box">
              ${buildQuoteLinesHtml(q)}
            </div>

            <div class="quote-total-row">
              <span class="quote-total-label">Monthly Total</span>
              <span class="quote-total-val" id="quote-monthly-total">${formatMoney(q.monthlyTotalInr)}</span>
            </div>
            <div class="quote-meta-note">Effective cost: <span class="mono" id="quote-cpc">${formatMoney(q.costPerConvInr, 2)}</span> / AI conversation</div>

            <div class="quote-year1">
              <div class="quote-line">
                <span>Year-1 Est. (30d Pilot + 11 mos)</span>
                <strong class="mono" id="quote-year1-total" style="color:var(--ink-primary);">${formatMoney(q.year1Inr)}</strong>
              </div>
              <div class="quote-line">
                <span>Est. team hours saved / mo</span>
                <strong class="mono" id="quote-hours-saved" style="color:var(--emerald-ink);">~${formatNumber(q.hoursSaved)} hrs</strong>
              </div>
            </div>

            <button type="button" class="btn btn-primary btn-full" id="quote-start-pilot-btn">Start 30-Day Pilot (${formatMoney(CFG.pilot.priceInr)})</button>
          </aside>
        </section>

        <!-- Saved Pilot Requests -->
        <section class="panel" aria-label="Saved pilot requests">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">Pilot Requests</h2>
              <div class="panel-sub">Persisted locally in your browser via <span class="mono">localStorage</span></div>
            </div>
            <span class="badge badge-neutral mono">${state.pilotRequests.length} saved</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Company &amp; Contact</th>
                  <th>Phone</th>
                  <th>Volume / mo</th>
                  <th>CRM</th>
                  <th>Expansion Stack</th>
                  <th>Est. Post-Pilot</th>
                  <th>Submitted</th>
                </tr>
              </thead>
              <tbody>
                ${
                  state.pilotRequests.length === 0
                    ? `<tr><td colspan="7" style="text-align:center;color:var(--ink-muted);padding:24px;">No pilot requests yet. Click "Start 30-Day Pilot" above to record one.</td></tr>`
                    : state.pilotRequests
                        .map(
                          (req) => `
                            <tr>
                              <td>
                                <div style="font-weight:600;color:var(--ink-primary);">${escapeHtml(req.company)}</div>
                                <div style="font-size:12px;color:var(--ink-secondary);">${escapeHtml(req.name)} · ${escapeHtml(req.email)}</div>
                              </td>
                              <td class="mono">${escapeHtml(req.phone)}</td>
                              <td class="mono">${formatNumber(req.monthlyVolume)}</td>
                              <td>${escapeHtml(req.crm)}</td>
                              <td>${req.addons && req.addons.length > 0 ? req.addons.map((a) => `<span class="badge badge-emerald" style="margin:2px 2px 2px 0;">${escapeHtml(a)}</span>`).join("") : `<span style="color:var(--ink-muted);font-size:12px;">Pilot only</span>`}</td>
                              <td class="mono">${formatMoney(req.estimatedMonthlyInr)}/mo</td>
                              <td class="mono" style="font-size:11.5px;color:var(--ink-muted);">${escapeHtml(req.submittedAt)}</td>
                            </tr>
                          `
                        )
                        .join("")
                }
              </tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    document.getElementById("pricing-start-pilot-btn").addEventListener("click", openStartPilotModal);
    document.getElementById("stage1-pilot-btn").addEventListener("click", openStartPilotModal);
    document.getElementById("quote-start-pilot-btn").addEventListener("click", openStartPilotModal);

    const slider = document.getElementById("calc-conv-slider");
    slider.addEventListener("input", () => {
      state.calc.conversations = Number(slider.value);
      saveState();
      updatePricingQuoteDOM();
    });

    document.querySelectorAll("[data-addon-toggle]").forEach((cb) => {
      cb.addEventListener("change", () => {
        state.calc.addons[cb.dataset.addonToggle] = cb.checked;
        saveState();
        render();
      });
    });

    document.querySelectorAll("[data-crm-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.calc.crm = btn.dataset.crmOpt;
        saveState();
        render();
      });
    });
  }

  /* -------------------------------------------------------
     Master Render
  ------------------------------------------------------- */
  function render() {
    updateChrome();
    const main = document.getElementById("main-view");
    if (!main) return;

    switch (state.activeView) {
      case "pipeline":
        renderPipelineView(main);
        break;
      case "broadcasts":
        renderBroadcastsView(main);
        break;
      case "playbook":
        renderPlaybookView(main);
        break;
      case "pricing":
        renderPricingView(main);
        break;
      case "inbox":
      default:
        renderInboxView(main);
        break;
    }
  }

  /* -------------------------------------------------------
     Global Shell Event Listeners & Boot
  ------------------------------------------------------- */
  function init() {
    // Respect hash route on load
    const hash = window.location.hash.replace("#", "").trim().toLowerCase();
    if (VALID_VIEWS.includes(hash)) {
      state.activeView = hash;
    }

    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        setView(el.dataset.nav);
      });
    });

    document.getElementById("mobile-menu-btn").addEventListener("click", openMobileSidebar);
    document.getElementById("sidebar-close-btn").addEventListener("click", closeMobileSidebar);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeMobileSidebar);

    const appShell = document.getElementById("app-shell");
    const demoDismissBtn = document.getElementById("demo-banner-dismiss");
    const DEMO_BANNER_KEY = "chatterdesk_demo_banner_dismissed";
    try {
      if (appShell && sessionStorage.getItem(DEMO_BANNER_KEY) === "1") {
        appShell.classList.add("demo-banner-hidden");
      }
    } catch (_err) {
      // Ignore storage restrictions
    }
    if (demoDismissBtn && appShell) {
      demoDismissBtn.addEventListener("click", () => {
        appShell.classList.add("demo-banner-hidden");
        try {
          sessionStorage.setItem(DEMO_BANNER_KEY, "1");
        } catch (_err) {
          // Ignore storage restrictions
        }
      });
    }

    document.getElementById("sidebar-start-pilot-btn").addEventListener("click", () => {
      closeMobileSidebar();
      openStartPilotModal();
    });

    document.getElementById("topbar-commercial-pill").addEventListener("click", () => setView("pricing"));
    document.getElementById("sidebar-export-csv-btn").addEventListener("click", exportLeadsCsv);
    document.getElementById("reset-demo-btn").addEventListener("click", () => {
      closeMobileSidebar();
      openResetConfirmModal();
    });

    document.querySelectorAll(".currency-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.currency = btn.dataset.currency;
        saveState();
        render();
      });
    });

    const searchInput = document.getElementById("global-search");
    searchInput.addEventListener("input", () => {
      state.searchQuery = searchInput.value;
      render();
    });

    window.addEventListener("hashchange", () => {
      const next = window.location.hash.replace("#", "").trim().toLowerCase();
      if (VALID_VIEWS.includes(next) && next !== state.activeView) {
        state.activeView = next;
        render();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeMobileSidebar();
      }
    });

    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
