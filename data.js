/* Chatterdesk — Realistic Indian SME & B2B Seed Data */
(function (global) {
  "use strict";

  const COMMERCIAL_CONFIG = {
    usdRate: 84, // 1 USD = ₹84 fixed display conversion
    pilot: {
      priceInr: 25000,
      durationDays: 30,
      includedConversations: 1000,
      label: "30-Day Paid Pilot",
      deliverables: [
        "1,000 AI-handled WhatsApp conversations",
        "Official WhatsApp Business API onboarding",
        "Custom sales playbook & qualification flows",
        "Human handoff desk with confidence guardrails",
        "Weekly pilot ROI & conversion review"
      ]
    },
    subscription: {
      platformFeeInr: 12000,
      includedConversations: 1000,
      extraConversationInr: 0.85,
      label: "Monthly Subscription + Usage"
    },
    addons: [
      {
        id: "voice_ai",
        name: "Voice AI Calling Agent",
        priceInr: 18000,
        badge: "Expansion",
        shortDesc: "Automated outbound qualification & missed-call follow-ups in English & Hinglish.",
        highlights: [
          "Instant callback for high-intent WhatsApp leads",
          "Call transcripts synced to lead timeline",
          "Live warm transfer to account executives"
        ]
      },
      {
        id: "crm_sync",
        name: "Native CRM Sync",
        priceInr: 6500,
        badge: "Expansion",
        shortDesc: "Two-way sync of contacts, conversation summaries, and deal stages.",
        options: ["HubSpot", "Zoho CRM", "Salesforce"],
        highlights: [
          "Auto-creates qualified leads with score & intent",
          "Logs WhatsApp summaries directly on deal timeline",
          "Triggers stage updates without manual copy-paste"
        ]
      },
      {
        id: "sales_analytics",
        name: "Sales Analytics & Attribution",
        priceInr: 5500,
        badge: "Expansion",
        shortDesc: "End-to-end campaign attribution, rep response SLAs, and conversion cohorts.",
        highlights: [
          "Track revenue per broadcast & Click-to-WhatsApp ad",
          "Monitor AI containment vs. human takeover rates",
          "Export executive board summaries in one click"
        ]
      }
    ],
    broadcastRateInr: {
      marketing: 0.88,
      utility: 0.14,
      authentication: 0.13
    }
  };

  const PIPELINE_STAGES = [
    { id: "new", label: "New Inquiry", probability: 0.2 },
    { id: "qualified", label: "Qualified", probability: 0.45 },
    { id: "demo", label: "Demo Booked", probability: 0.7 },
    { id: "won", label: "Pilot Won", probability: 1.0 }
  ];

  const SEED_CONVERSATIONS = [
    {
      id: "conv_aarav",
      name: "Aarav Mehta",
      company: "Kora Furnishings",
      role: "Head of Sales",
      phone: "+91 98450 22194",
      email: "aarav@korafurnishings.in",
      city: "Bengaluru",
      industry: "D2C & Retail Furnishings",
      avatarInitials: "AM",
      avatarTone: "emerald",
      status: "qualified",
      aiActive: true,
      unread: 0,
      leadScore: 88,
      dealValueInr: 25000,
      monthlyVolume: 4200,
      source: "Click-to-WhatsApp Ad",
      crmTool: "Zoho CRM",
      tags: ["Pilot Ready", "Zoho CRM", "High Intent"],
      commercialFit: "Pilot + CRM Expansion",
      notes: "Runs 6 Bengaluru/Pune showrooms. Currently loses ~35% after-hours WhatsApp inquiries. Confirmed budget for ₹25,000 30-day pilot; wants Zoho CRM sync scoped during week 3.",
      lastActivity: "10:18 AM",
      messages: [
        {
          id: "m_101",
          sender: "customer",
          text: "Hi, we saw Chatterdesk on LinkedIn. We get around 4,000 WhatsApp inquiries a month for modular sofas and want to know how your pilot works.",
          time: "10:09 AM",
          status: "read"
        },
        {
          id: "m_102",
          sender: "ai",
          text: "Hi Aarav! Welcome to Chatterdesk. Our 30-day Paid Pilot is ₹25,000 all-inclusive — it covers WhatsApp Business API setup, a custom sales playbook for Kora Furnishings, and 1,000 AI conversations. After the pilot, it's ₹12,000/mo platform + ₹0.85 per extra AI conversation.",
          time: "10:09 AM",
          status: "read",
          confidence: 96,
          ruleMatched: "Pilot & Pricing"
        },
        {
          id: "m_103",
          sender: "customer",
          text: "That pricing is clear. At 4,000 conversations/month, roughly what would our monthly bill look like? Also, do you integrate with Zoho CRM?",
          time: "10:14 AM",
          status: "read"
        },
        {
          id: "m_104",
          sender: "ai",
          text: "For 4,000 AI conversations: ₹12,000 platform (includes 1,000) + 3,000 × ₹0.85 = ₹14,550/mo. Yes, we offer Native CRM Sync for Zoho CRM, HubSpot, and Salesforce as an expansion add-on once you validate the pilot. Shall I mark this for our Thursday onboarding slot?",
          time: "10:14 AM",
          status: "read",
          confidence: 94,
          ruleMatched: "Monthly Pricing & CRM"
        },
        {
          id: "m_105",
          sender: "customer",
          text: "Yes please! Thursday 3 PM works for me and my ops manager. Can you send the pilot checklist?",
          time: "10:18 AM",
          status: "read"
        }
      ],
      quickReplies: [
        "Sending the 30-day pilot checklist & WABA requirements now.",
        "Confirmed for Thursday at 3:00 PM IST. Calendar invite sent!",
        "I've shared a Zoho CRM field-mapping guide for your ops manager."
      ]
    },
    {
      id: "conv_priya",
      name: "Priya Nair",
      company: "Bloom Diagnostics",
      role: "VP Operations",
      phone: "+91 98951 44018",
      email: "priya.nair@bloomdiagnostics.in",
      city: "Kochi",
      industry: "Healthcare Diagnostics",
      avatarInitials: "PN",
      avatarTone: "amber",
      status: "needs_human",
      aiActive: false,
      unread: 2,
      leadScore: 82,
      dealValueInr: 43000,
      monthlyVolume: 9500,
      source: "Website Inquiry",
      crmTool: "HubSpot",
      tags: ["Needs Human", "Multi-Branch", "Compliance"],
      commercialFit: "Pilot + Voice AI",
      handoffReason: "Customer requested custom DPDP compliance addendum & multi-branch SLA review (confidence 54% < 72% threshold).",
      notes: "14 diagnostic centers across Kerala. Wants AI for home-collection booking and voice AI callbacks for missed bookings. Escalated to human lead for DPDP/DPA legal addendum.",
      lastActivity: "10:04 AM",
      messages: [
        {
          id: "m_201",
          sender: "customer",
          text: "Hello, we handle ~9,500 WhatsApp messages monthly across 14 diagnostic labs. Can your AI schedule home sample collections and follow up on missed calls?",
          time: "09:52 AM",
          status: "read"
        },
        {
          id: "m_202",
          sender: "ai",
          text: "Hi Priya! Yes — our WhatsApp AI agent qualifies booking requests, confirms pin codes, and collects preferred time slots. For missed-call callbacks, we offer our Voice AI Calling Agent expansion add-on.",
          time: "09:52 AM",
          status: "read",
          confidence: 91,
          ruleMatched: "Expansion Add-ons"
        },
        {
          id: "m_203",
          sender: "customer",
          text: "Good to know. Before starting the pilot, our legal team needs your India DPDP compliance addendum, data retention SLA, and a bespoke multi-branch rollout clause. Can a human solution architect review this?",
          time: "10:04 AM",
          status: "read"
        },
        {
          id: "m_204",
          sender: "system",
          text: "AI paused & handed off to human team · Reason: Low confidence (54%) + compliance keyword detected (\"SLA\", \"human\").",
          time: "10:04 AM",
          status: "delivered"
        }
      ],
      quickReplies: [
        "Hi Priya, stepping in here. I'll send our DPDP addendum & retention SLA PDF shortly.",
        "Happy to join a 20-min review with your legal lead today at 4 PM IST.",
        "We support multi-branch routing under a single ₹25,000 pilot workspace."
      ]
    },
    {
      id: "conv_rohan",
      name: "Rohan Kulkarni",
      company: "Deccan Logistics",
      role: "Director of Commercials",
      phone: "+91 97650 88321",
      email: "rohan@deccanlogistics.co.in",
      city: "Pune",
      industry: "B2B Freight & Supply Chain",
      avatarInitials: "RK",
      avatarTone: "slate",
      status: "ai_active",
      aiActive: true,
      unread: 1,
      leadScore: 74,
      dealValueInr: 30500,
      monthlyVolume: 6500,
      source: "Outbound Broadcast",
      crmTool: "HubSpot",
      tags: ["B2B Freight", "High Volume"],
      commercialFit: "Monthly + Analytics",
      notes: "Dispatches FTL/PTL loads across western India. Looking to replace manual broker follow-ups on WhatsApp and track quote conversion attribution.",
      lastActivity: "09:47 AM",
      messages: [
        {
          id: "m_301",
          sender: "customer",
          text: "We broadcast rate sheets to 600 distributors every Monday and answer quote follow-ups. How does extra conversation pricing work?",
          time: "09:43 AM",
          status: "read"
        },
        {
          id: "m_302",
          sender: "ai",
          text: "Hi Rohan! Your ₹12,000/mo platform subscription includes 1,000 AI conversations. Every additional AI conversation beyond 1,000 is billed transparently at ₹0.85/conversation. You can also add Sales Analytics & Attribution to track quote-to-dispatch conversion per broadcast.",
          time: "09:43 AM",
          status: "read",
          confidence: 95,
          ruleMatched: "Monthly Pricing & CRM"
        },
        {
          id: "m_303",
          sender: "customer",
          text: "Got it. Do we get a GST invoice for India entities, and how fast is onboarding?",
          time: "09:47 AM",
          status: "read"
        },
        {
          id: "m_304",
          sender: "ai",
          text: "Yes, every pilot and monthly plan includes a GST-compliant tax invoice (18% GST applicable). Most teams go live within 5 business days of Meta Business verification.",
          time: "09:47 AM",
          status: "delivered",
          confidence: 93,
          ruleMatched: "GST & Setup Timeline"
        }
      ],
      quickReplies: [
        "I can calculate exact monthly costs for 6,500 conversations — ~₹16,675/mo.",
        "Want to schedule a quick 15-min freight-quote demo this afternoon?",
        "We also import your existing HubSpot distributor list automatically."
      ]
    },
    {
      id: "conv_meera",
      name: "Meera Deshmukh",
      company: "Satori Wellness",
      role: "Co-founder",
      phone: "+91 98201 77412",
      email: "meera@satoriwellness.in",
      city: "Mumbai",
      industry: "Boutique Wellness Studios",
      avatarInitials: "MD",
      avatarTone: "sage",
      status: "ai_active",
      aiActive: true,
      unread: 0,
      leadScore: 69,
      dealValueInr: 25000,
      monthlyVolume: 2200,
      source: "Referral",
      crmTool: "None / Sheets",
      tags: ["SMB", "Trial Renewals"],
      commercialFit: "Pilot Ready",
      notes: "3 studios in Bandra, Powai, and Lower Parel. Wants to automate trial class booking and renewal nudges. Referred by Kora Furnishings.",
      lastActivity: "09:15 AM",
      messages: [
        {
          id: "m_401",
          sender: "customer",
          text: "Aarav from Kora mentioned Chatterdesk. We run 3 pilates & recovery studios in Mumbai. Can the AI book trial classes and remind members before renewal?",
          time: "09:11 AM",
          status: "read"
        },
        {
          id: "m_402",
          sender: "ai",
          text: "Lovely to hear from you, Meera! Yes — Chatterdesk handles inbound trial class qualification, shares slot availability, and runs automated renewal reminders via approved WhatsApp utility templates. Would you like to start with our 30-day pilot (₹25,000, 1,000 AI conversations)?",
          time: "09:12 AM",
          status: "read",
          confidence: 92,
          ruleMatched: "Pilot & Pricing"
        },
        {
          id: "m_403",
          sender: "customer",
          text: "Nice! Can it handle Hinglish messages too? Lots of our members reply casually.",
          time: "09:15 AM",
          status: "read"
        },
        {
          id: "m_404",
          sender: "ai",
          text: "Absolutely — our AI agent understands and replies naturally in English, Hinglish, and mixed-script queries while keeping your brand tone warm and concise.",
          time: "09:15 AM",
          status: "read",
          confidence: 90,
          ruleMatched: "Multilingual Support"
        }
      ],
      quickReplies: [
        "Happy to show a live Hinglish conversation demo with studio bookings!",
        "Since you came via Aarav's referral, we'll waive template copywriting setup.",
        "Shall I send the 30-day pilot proposal for your 3 Mumbai studios?"
      ]
    },
    {
      id: "conv_vikram",
      name: "Vikramaditya Rao",
      company: "Verdant Solar",
      role: "Chief Revenue Officer",
      phone: "+91 98490 55109",
      email: "vikram@verdantsolar.in",
      city: "Hyderabad",
      industry: "Commercial Rooftop Solar",
      avatarInitials: "VR",
      avatarTone: "amber",
      status: "needs_human",
      aiActive: false,
      unread: 1,
      leadScore: 91,
      dealValueInr: 49500,
      monthlyVolume: 12000,
      source: "Direct Demo",
      crmTool: "Salesforce",
      tags: ["Needs Human", "Contract Ready", "Salesforce"],
      commercialFit: "Pilot Won / Enterprise",
      handoffReason: "Customer asked for founder sign-off on Salesforce sandbox access & GST proforma invoice for immediate pilot kickoff.",
      notes: "Strongest close this week. Wants to start the ₹25,000 30-day pilot immediately and pre-approve Voice AI + Salesforce sync for month 2.",
      lastActivity: "Yesterday",
      messages: [
        {
          id: "m_501",
          sender: "agent",
          text: "Hi Vikram, thanks for the great demo yesterday! Sharing our recap: ₹25,000 30-day pilot covering 1,000 AI site-survey qualification chats, followed by ₹12,000/mo + ₹0.85/extra conversation.",
          time: "Yesterday · 05:18 PM",
          status: "read"
        },
        {
          id: "m_502",
          sender: "customer",
          text: "Team loved it. We're ready to kick off Monday. Please send the GST proforma invoice and speak to me once about Salesforce sandbox permissions before our IT admin joins.",
          time: "Yesterday · 06:02 PM",
          status: "read"
        },
        {
          id: "m_503",
          sender: "system",
          text: "Flagged for human owner · Reason: Contract & billing handoff requested (\"proforma invoice\", \"speak to me\").",
          time: "Yesterday · 06:02 PM",
          status: "delivered"
        }
      ],
      quickReplies: [
        "Proforma invoice #CD-2026-0148 sent to vikram@verdantsolar.in!",
        "Calling you in 5 mins to walk through Salesforce OAuth scopes.",
        "Excited to kick off Verdant Solar's pilot this Monday."
      ]
    },
    {
      id: "conv_ananya",
      name: "Ananya Chatterjee",
      company: "CraftBazaar B2B",
      role: "Growth Lead",
      phone: "+91 98300 61248",
      email: "ananya@craftbazaarb2b.com",
      city: "Kolkata",
      industry: "Wholesale Handicrafts Marketplace",
      avatarInitials: "AC",
      avatarTone: "emerald",
      status: "qualified",
      aiActive: true,
      unread: 0,
      leadScore: 79,
      dealValueInr: 36500,
      monthlyVolume: 5000,
      source: "LinkedIn Campaign",
      crmTool: "HubSpot",
      tags: ["HubSpot", "Attribution"],
      commercialFit: "Platform + CRM + Analytics",
      notes: "Manages 1,800 boutique buyers across India and UAE. Interested in Sales Analytics & Attribution to measure WhatsApp broadcast ROI against HubSpot deals.",
      lastActivity: "Yesterday",
      messages: [
        {
          id: "m_601",
          sender: "customer",
          text: "Hi team, we use HubSpot today. Can Chatterdesk attribute WhatsApp broadcast replies back to closed-won wholesale orders?",
          time: "Yesterday · 03:40 PM",
          status: "read"
        },
        {
          id: "m_602",
          sender: "ai",
          text: "Hi Ananya! Yes — pairing Native CRM Sync (HubSpot) with Sales Analytics & Attribution lets you see reply rates, qualified pipeline, and closed revenue per broadcast campaign directly inside Chatterdesk and HubSpot.",
          time: "Yesterday · 03:41 PM",
          status: "read",
          confidence: 94,
          ruleMatched: "Expansion Add-ons"
        },
        {
          id: "m_603",
          sender: "customer",
          text: "That's exactly what our board asked for. Please mark us down for a demo next week.",
          time: "Yesterday · 03:49 PM",
          status: "read"
        }
      ],
      quickReplies: [
        "Great — booking a HubSpot + Attribution walkthrough for Tuesday 11 AM IST.",
        "Sending our sample wholesale attribution report deck.",
        "Would you like USD billing options for your UAE buyer entity?"
      ]
    },
    {
      id: "conv_karthik",
      name: "Karthik Subramanian",
      company: "Madras Roasters",
      role: "Founder",
      phone: "+91 98400 39815",
      email: "karthik@madrasroasters.in",
      city: "Chennai",
      industry: "Specialty Coffee Wholesale",
      avatarInitials: "KS",
      avatarTone: "slate",
      status: "ai_active",
      aiActive: true,
      unread: 0,
      leadScore: 58,
      dealValueInr: 25000,
      monthlyVolume: 1400,
      source: "Click-to-WhatsApp Ad",
      crmTool: "None / Sheets",
      tags: ["New Inquiry", "Reorders"],
      commercialFit: "Pilot Candidate",
      notes: "Supplies specialty coffee beans to 90+ cafes in South India. Explores automated fortnightly reorder pings via WhatsApp.",
      lastActivity: "2 days ago",
      messages: [
        {
          id: "m_701",
          sender: "customer",
          text: "Hey! Do you help cafes place repeat wholesale orders over WhatsApp without calling our dispatch desk?",
          time: "2 days ago",
          status: "read"
        },
        {
          id: "m_702",
          sender: "ai",
          text: "Hi Karthik! Yes — Chatterdesk sends scheduled reorder nudges, confirms roast quantities and delivery dates in chat, and hands off edge cases straight to your dispatch team. Most SMEs start with our ₹25,000 30-day pilot (1,000 AI conversations included).",
          time: "2 days ago",
          status: "read",
          confidence: 89,
          ruleMatched: "Pilot & Pricing"
        }
      ],
      quickReplies: [
        "Happy to mock up a 3-step reorder flow for Madras Roasters cafes.",
        "At ~1,400 convs/mo, your post-pilot spend is just ₹12,340/mo.",
        "Want to hop on a quick 10-min intro call this week?"
      ]
    }
  ];

  const SEED_LEADS = [
    {
      id: "lead_karthik",
      conversationId: "conv_karthik",
      name: "Karthik Subramanian",
      company: "Madras Roasters",
      phone: "+91 98400 39815",
      city: "Chennai",
      stage: "new",
      valueInr: 25000,
      source: "Click-to-WhatsApp Ad",
      expansionInterest: "Pilot Only",
      owner: "AI Agent",
      nextStep: "Send sample reorder flow",
      updatedAt: "2026-12-25"
    },
    {
      id: "lead_meera",
      conversationId: "conv_meera",
      name: "Meera Deshmukh",
      company: "Satori Wellness",
      phone: "+91 98201 77412",
      city: "Mumbai",
      stage: "new",
      valueInr: 25000,
      source: "Referral",
      expansionInterest: "Pilot + Voice AI",
      owner: "AI Agent",
      nextStep: "Share Hinglish booking demo",
      updatedAt: "2026-12-27"
    },
    {
      id: "lead_rohan",
      conversationId: "conv_rohan",
      name: "Rohan Kulkarni",
      company: "Deccan Logistics",
      phone: "+91 97650 88321",
      city: "Pune",
      stage: "qualified",
      valueInr: 30500,
      source: "Outbound Broadcast",
      expansionInterest: "Sales Analytics",
      owner: "Neha Verma",
      nextStep: "Share volume cost worksheet",
      updatedAt: "2026-12-27"
    },
    {
      id: "lead_priya",
      conversationId: "conv_priya",
      name: "Priya Nair",
      company: "Bloom Diagnostics",
      phone: "+91 98951 44018",
      city: "Kochi",
      stage: "qualified",
      valueInr: 43000,
      source: "Website Inquiry",
      expansionInterest: "Voice AI Calling",
      owner: "Siddharth Menon",
      nextStep: "Legal DPDP addendum review",
      updatedAt: "2026-12-27"
    },
    {
      id: "lead_aarav",
      conversationId: "conv_aarav",
      name: "Aarav Mehta",
      company: "Kora Furnishings",
      phone: "+91 98450 22194",
      city: "Bengaluru",
      stage: "demo",
      valueInr: 31500,
      source: "Click-to-WhatsApp Ad",
      expansionInterest: "Zoho CRM Sync",
      owner: "Neha Verma",
      nextStep: "Demo Thu 3:00 PM IST",
      updatedAt: "2026-12-27"
    },
    {
      id: "lead_ananya",
      conversationId: "conv_ananya",
      name: "Ananya Chatterjee",
      company: "CraftBazaar B2B",
      phone: "+91 98300 61248",
      city: "Kolkata",
      stage: "demo",
      valueInr: 36500,
      source: "LinkedIn Campaign",
      expansionInterest: "HubSpot + Analytics",
      owner: "Siddharth Menon",
      nextStep: "Attribution demo Tue 11 AM",
      updatedAt: "2026-12-26"
    },
    {
      id: "lead_vikram",
      conversationId: "conv_vikram",
      name: "Vikramaditya Rao",
      company: "Verdant Solar",
      phone: "+91 98490 55109",
      city: "Hyderabad",
      stage: "won",
      valueInr: 49500,
      source: "Direct Demo",
      expansionInterest: "Voice AI + Salesforce",
      owner: "Founders Desk",
      nextStep: "Pilot kickoff Monday",
      updatedAt: "2026-12-26"
    }
  ];

  const SEED_TEMPLATES = [
    {
      id: "tpl_pilot_invite",
      name: "pilot_launch_invite",
      title: "30-Day Pilot Launch Invite",
      category: "marketing",
      status: "Approved",
      language: "en_IN",
      body: "Hi {{name}}, ready to automate inbound WhatsApp inquiries at {{company}}? Start a 30-day Chatterdesk pilot for ₹25,000 (1,000 AI conversations + setup included). Reply YES for this week's onboarding slot."
    },
    {
      id: "tpl_demo_reminder",
      name: "demo_slot_reminder",
      title: "Demo Reminder (24h)",
      category: "utility",
      status: "Approved",
      language: "en_IN",
      body: "Hi {{name}}, gentle reminder for your Chatterdesk walkthrough for {{company}} tomorrow. We'll cover your live WhatsApp playbook, handoff guardrails, and CRM sync options. Reply 1 to confirm or 2 to reschedule."
    },
    {
      id: "tpl_roi_followup",
      name: "q4_revenue_followup",
      title: "After-Hours Lead Recovery",
      category: "marketing",
      status: "Approved",
      language: "en_IN",
      body: "Hello {{name}}, most B2B teams lose 30–40% of evening WhatsApp leads. With Chatterdesk (₹12,000/mo + ₹0.85/extra conv after your pilot), {{company}} replies in under 5 seconds 24×7. Want a live preview?"
    },
    {
      id: "tpl_reorder_nudge",
      name: "wholesale_reorder_nudge",
      title: "Monthly Reorder Nudge",
      category: "utility",
      status: "Approved",
      language: "en_IN",
      body: "Hi {{name}}, it's time to restock for {{company}}! Reply with your preferred SKU quantities or tap below to repeat last month's order with zero wait time."
    },
    {
      id: "tpl_voice_expansion",
      name: "voice_ai_beta_access",
      title: "Voice AI Add-on Announcement",
      category: "marketing",
      status: "Pending",
      language: "en_IN",
      body: "Hi {{name}}, expanding beyond chat at {{company}}? Our Voice AI Calling Agent now calls back missed WhatsApp inquiries automatically and logs summaries to HubSpot, Zoho, or Salesforce. Reply VOICE to try a sample call."
    }
  ];

  const SEED_CAMPAIGNS = [
    {
      id: "cmp_01",
      name: "Q4 SME Pilot Invite — Bengaluru & Pune",
      templateName: "pilot_launch_invite",
      category: "marketing",
      segment: "Qualified Leads",
      sentAt: "24 Dec 2026",
      sent: 480,
      delivered: 468,
      read: 356,
      replied: 68,
      costInr: 422.4,
      status: "Completed"
    },
    {
      id: "cmp_02",
      name: "Weekly Demo Confirmations",
      templateName: "demo_slot_reminder",
      category: "utility",
      segment: "All Contacts",
      sentAt: "26 Dec 2026",
      sent: 142,
      delivered: 140,
      read: 129,
      replied: 44,
      costInr: 19.88,
      status: "Completed"
    },
    {
      id: "cmp_03",
      name: "After-Hours Recovery — Inbound Leads",
      templateName: "q4_revenue_followup",
      category: "marketing",
      segment: "Inactive > 7 Days",
      sentAt: "27 Dec 2026",
      sent: 310,
      delivered: 299,
      read: 204,
      replied: 31,
      costInr: 272.8,
      status: "Simulated"
    }
  ];

  const SEED_PLAYBOOK_RULES = [
    {
      id: "rule_pilot",
      title: "Pilot & Pricing",
      category: "Pricing",
      keywords: "pilot, price, pricing, cost, 25000, 30 day, trial, start, plan",
      response: "Our 30-day Paid Pilot is ₹25,000 all-inclusive — covering official WhatsApp Business API setup, a custom sales playbook, and 1,000 AI conversations. Afterward, plans move to ₹12,000/mo platform + ₹0.85 per extra AI conversation.",
      confidence: 96,
      active: true,
      matches: 148
    },
    {
      id: "rule_usage",
      title: "Monthly Pricing & CRM",
      category: "Pricing",
      keywords: "monthly, subscription, extra, 0.85, overage, zoho, hubspot, salesforce, crm",
      response: "The monthly subscription is ₹12,000/mo (includes 1,000 AI conversations) plus ₹0.85 per extra conversation. Native two-way CRM Sync for HubSpot, Zoho CRM, and Salesforce is available as an expansion add-on at ₹6,500/mo.",
      confidence: 94,
      active: true,
      matches: 92
    },
    {
      id: "rule_expansion",
      title: "Expansion Add-ons",
      category: "Expansion",
      keywords: "voice, call, calling, callback, analytics, attribution, report, dashboard",
      response: "Beyond WhatsApp chat, teams expand with our Voice AI Calling Agent (₹18,000/mo), Native CRM Sync (₹6,500/mo), and Sales Analytics & Attribution (₹5,500/mo). We typically enable these after the 30-day pilot proves ROI.",
      confidence: 92,
      active: true,
      matches: 64
    },
    {
      id: "rule_gst",
      title: "GST & Setup Timeline",
      category: "Onboarding",
      keywords: "gst, invoice, tax, setup, onboarding, timeline, live, days, meta",
      response: "All Chatterdesk invoices are GST-compliant for Indian entities (18% GST). Onboarding typically takes 5 business days after Meta Business verification, and our team configures your playbook before launch.",
      confidence: 93,
      active: true,
      matches: 77
    },
    {
      id: "rule_demo",
      title: "Demo Booking",
      category: "Sales",
      keywords: "demo, walkthrough, meeting, slot, schedule, thursday, tuesday, calendar",
      response: "I'd be happy to book a 20-minute live walkthrough! We have slots open Tue–Fri between 11:00 AM and 5:00 PM IST. Share your preferred time and work email, and our team will send a calendar invite.",
      confidence: 91,
      active: true,
      matches: 113
    },
    {
      id: "rule_lang",
      title: "Multilingual Support",
      category: "Capabilities",
      keywords: "hinglish, hindi, tamil, language, regional, multilingual, casual",
      response: "Yes — Chatterdesk handles English, Hinglish, and mixed-script WhatsApp messages natively while preserving your brand tone and escalating nuanced queries cleanly.",
      confidence: 90,
      active: true,
      matches: 51
    },
    {
      id: "rule_broadcast",
      title: "Broadcast Campaigns",
      category: "Capabilities",
      keywords: "broadcast, bulk, template, campaign, whatsapp rate, utility, marketing",
      response: "In production, Chatterdesk supports approved Meta marketing and utility broadcasts (indicative rates near ₹0.14/msg utility, ₹0.88/msg marketing) with delivery, read, and reply attribution. This demo simulates those campaign metrics locally.",
      confidence: 88,
      active: true,
      matches: 43
    },
    {
      id: "rule_security",
      title: "Security & DPDP Review",
      category: "Compliance",
      keywords: "dpdp, compliance, privacy, security, encryption, legal, sla",
      response: "In production deployments, Chatterdesk is designed for India DPDP alignment with encrypted storage and tenant isolation. This interactive demo runs locally in your browser; for custom legal addendums or SLAs, a human solution architect reviews requirements.",
      confidence: 68,
      active: false,
      matches: 19
    }
  ];

  const SEED_GUARDRAILS = {
    confidenceThreshold: 72,
    businessHoursOnly: false,
    hoursStart: "09:30",
    hoursEnd: "19:00",
    timezone: "Asia/Kolkata (IST)",
    escalationKeywords: "refund, lawyer, cancel, speak to human, human, proforma invoice, contract, urgent, sla",
    fallbackMessage: "Good question — I want to make sure you get an exact answer. I've paused AI autopilot and looped in our revenue team, who will respond shortly."
  };

  const SEED_PILOT_REQUESTS = [
    {
      id: "pilot_001",
      name: "Vikramaditya Rao",
      company: "Verdant Solar",
      email: "vikram@verdantsolar.in",
      phone: "+91 98490 55109",
      monthlyVolume: 12000,
      crm: "Salesforce",
      addons: ["Voice AI Calling Agent", "Native CRM Sync"],
      estimatedMonthlyInr: 45850,
      submittedAt: "26 Dec 2026, 06:05 PM"
    }
  ];

  const SIMULATED_CUSTOMER_MESSAGES = [
    { text: "What is the price of your 30-day pilot and how many conversations are included?", hint: "pricing" },
    { text: "If we scale to 6,000 conversations a month, how does the extra ₹0.85 pricing work with Zoho CRM?", hint: "usage" },
    { text: "Do you offer a Voice AI calling agent or sales analytics attribution later?", hint: "expansion" },
    { text: "How fast is Meta onboarding and do you issue a GST invoice?", hint: "onboarding" },
    { text: "Can we speak to human sales right now? We need an urgent refund policy & contract review.", hint: "escalate" },
    { text: "Can your agent handle Hinglish replies from customers on Instagram ads?", hint: "language" },
    { text: "Can we book a demo slot for Tuesday at 11 AM IST?", hint: "demo" }
  ];

  global.CHATTERDESK_SEED = {
    COMMERCIAL_CONFIG,
    PIPELINE_STAGES,
    SEED_CONVERSATIONS,
    SEED_LEADS,
    SEED_TEMPLATES,
    SEED_CAMPAIGNS,
    SEED_PLAYBOOK_RULES,
    SEED_GUARDRAILS,
    SEED_PILOT_REQUESTS,
    SIMULATED_CUSTOMER_MESSAGES
  };
})(window);
