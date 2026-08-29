const industries = [
  "SaaS",
  "FinTech",
  "Healthcare",
  "E-commerce",
  "Logistics",
  "EdTech",
  "Manufacturing",
  "Retail",
  "Cybersecurity",
  "Media"
];

const plans = [
  "Starter",
  "Growth",
  "Professional",
  "Enterprise"
];

const owners = [
  "Ava Morgan",
  "Daniel Reed",
  "Maya Patel",
  "Ryan Cooper",
  "Sophia Chen",
  "Ethan Brooks",
  "Olivia Turner",
  "Noah Williams"
];

const companies = [
  "Acme Analytics",
  "NovaTech",
  "Vertex Systems",
  "BluePeak",
  "CloudForge",
  "Northstar Labs",
  "BrightOps",
  "Atlas Commerce",
  "Quantum Retail",
  "Orbit Financial",
  "NexaHealth",
  "Summit Logistics",
  "PulseWorks",
  "DataVista",
  "Ironwood Systems",
  "Skyline Digital",
  "Apex Dynamics",
  "ClearPath AI",
  "Vantage Cloud",
  "Lumina Software",
  "Evergreen Data",
  "CoreStack",
  "Titan Commerce",
  "Pioneer Health",
  "Redwood Systems",
  "OmniScale",
  "FusionWorks",
  "BlueOrbit",
  "Elevate Labs",
  "Gridline Technologies",
  "Cobalt Digital",
  "Stratus Solutions",
  "Horizon Analytics",
  "Beacon Systems",
  "NextWave",
  "PrimeLogic",
  "Silverline Tech",
  "Velocity Labs",
  "Oakridge Software",
  "Zenith Systems",
  "MetroCloud",
  "ArcPoint",
  "Helix Digital",
  "TrueNorth AI",
  "Crestview",
  "Monarch Systems",
  "VertexOne",
  "Greenfield Labs",
  "SignalWorks",
  "RedPeak"
];

const sentiments = [
  "positive",
  "neutral",
  "negative",
  "very_negative"
];

function randomFrom(array, index) {
  return array[index % array.length];
}

function dateFromToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

function generateFeatures(index, riskProfile) {
  const featurePool = [
    "Analytics",
    "Automation",
    "Integrations",
    "Reporting",
    "AI Insights",
    "Team Collaboration",
    "API Access",
    "Advanced Security"
  ];

  const adoptionCount =
    riskProfile === "critical"
      ? 2 + (index % 2)
      : riskProfile === "high"
        ? 3 + (index % 3)
        : riskProfile === "medium"
          ? 4 + (index % 2)
          : 6 + (index % 2);

  const adoptedFeatures = featurePool.slice(0, adoptionCount);
  const unusedFeatures = featurePool.slice(adoptionCount);

  return {
    adoptedFeatures,
    unusedFeatures,
    featureAdoption: Math.round(
      (adoptedFeatures.length / featurePool.length) * 100
    )
  };
}

function buildCustomer(index) {
  /*
   * Deliberately create several different customer profiles.
   * This gives the application realistic healthy, watch,
   * at-risk and critical accounts.
   */

  let riskProfile;

  if (index === 0) {
    riskProfile = "critical";
  } else if (index === 1 || index === 2 || index === 3) {
    riskProfile = "high";
  } else if (index % 5 === 0) {
    riskProfile = "medium";
  } else {
    riskProfile = "low";
  }

  const features = generateFeatures(index, riskProfile);

  let usageChangePercent;
  let daysSinceLastActivity;
  let nps;
  let previousNps;
  let unresolvedTickets;
  let sentiment;
  let healthScore;
  let previousHealthScore;
  let monthlyActiveUsers;
  let weeklyActiveUsers;
  let arr;

  if (riskProfile === "critical") {
    usageChangePercent = -42;
    daysSinceLastActivity = 11;
    nps = 4;
    previousNps = 8;
    unresolvedTickets = 3;
    sentiment = "very_negative";
    healthScore = 31;
    previousHealthScore = 69;
    monthlyActiveUsers = 83;
    weeklyActiveUsers = 18;
    arr = 120000;
  } else if (riskProfile === "high") {
    usageChangePercent = -(22 + (index % 12));
    daysSinceLastActivity = 6 + (index % 7);
    nps = 5 + (index % 3);
    previousNps = nps + 2;
    unresolvedTickets = 2 + (index % 3);
    sentiment = index % 2 === 0 ? "negative" : "neutral";
    healthScore = 42 + (index % 20);
    previousHealthScore = healthScore + 12 + (index % 8);
    monthlyActiveUsers = 100 + (index * 13) % 180;
    weeklyActiveUsers = 35 + (index * 7) % 70;
    arr = 70000 + (index * 17000) % 180000;
  } else if (riskProfile === "medium") {
    usageChangePercent = -(8 + (index % 12));
    daysSinceLastActivity = 3 + (index % 5);
    nps = 7 + (index % 3);
    previousNps = nps + 1;
    unresolvedTickets = index % 3;
    sentiment = index % 3 === 0 ? "neutral" : "positive";
    healthScore = 62 + (index % 16);
    previousHealthScore = healthScore + 3 + (index % 6);
    monthlyActiveUsers = 220 + (index * 11) % 250;
    weeklyActiveUsers = 90 + (index * 5) % 100;
    arr = 50000 + (index * 11000) % 130000;
  } else {
    usageChangePercent = 3 + (index % 18);
    daysSinceLastActivity = index % 3;
    nps = 8 + (index % 3);
    previousNps = Math.max(7, nps - 1);
    unresolvedTickets = index % 2;
    sentiment = "positive";
    healthScore = 78 + (index % 22);
    previousHealthScore = Math.max(72, healthScore - 5);
    monthlyActiveUsers = 300 + (index * 17) % 400;
    weeklyActiveUsers = 140 + (index * 11) % 180;
    arr = 35000 + (index * 13000) % 160000;
  }

  const featureAdoption = features.featureAdoption;

  const supportTickets =
    unresolvedTickets + 2 + (index % 6);

  const resolvedTickets =
    8 + (index * 3) % 22;

  const contactFrequency =
    riskProfile === "critical"
      ? "Low"
      : riskProfile === "high"
        ? "Medium"
        : "High";

  const renewalDays =
    riskProfile === "critical"
      ? 18
      : riskProfile === "high"
        ? 20 + (index % 40)
        : riskProfile === "medium"
          ? 45 + (index % 60)
          : 60 + (index % 180);

  const timeline = [
    {
      id: `${index}-1`,
      date: dateFromToday(-35),
      type: "usage",
      title: "Product usage recorded",
      description:
        usageChangePercent < 0
          ? "Product engagement began trending downward."
          : "Product engagement remained healthy."
    },
    {
      id: `${index}-2`,
      date: dateFromToday(-22),
      type: "support",
      title: "Support activity",
      description: `${supportTickets} support tickets recorded recently.`
    },
    {
      id: `${index}-3`,
      date: dateFromToday(-12),
      type: "sentiment",
      title: "Customer sentiment updated",
      description: `Current sentiment is ${sentiment.replace("_", " ")}.`
    }
  ];

  if (riskProfile === "critical" || riskProfile === "high") {
    timeline.push({
      id: `${index}-4`,
      date: dateFromToday(-6),
      type: "risk",
      title: "Customer health declined",
      description: `Health score moved from ${previousHealthScore} to ${healthScore}.`
    });
  }

  return {
    id: `cust-${String(index + 1).padStart(3, "0")}`,
    companyName: companies[index],
    industry: randomFrom(industries, index),
    plan: randomFrom(plans, index + 1),
    accountOwner: randomFrom(owners, index),

    arr,

    renewalDate: dateFromToday(renewalDays),

    healthScore,
    previousHealthScore,

    healthTrend:
      healthScore > previousHealthScore
        ? "up"
        : healthScore < previousHealthScore
          ? "down"
          : "stable",

    churnProbability: 0,
    riskLevel: "UNKNOWN",

    nps,
    previousNps,

    sentiment,

    monthlyActiveUsers,
    weeklyActiveUsers,

    usageTrend:
      usageChangePercent > 0
        ? "up"
        : usageChangePercent < 0
          ? "down"
          : "stable",

    usageChangePercent,

    loginFrequency:
      daysSinceLastActivity === 0
        ? "Daily"
        : daysSinceLastActivity <= 3
          ? "Several times/week"
          : daysSinceLastActivity <= 7
            ? "Weekly"
            : "Rare",

    daysSinceLastActivity,

    featureAdoption,

    adoptedFeatures: features.adoptedFeatures,

    unusedFeatures: features.unusedFeatures,

    supportTickets,

    openTickets:
      unresolvedTickets + (index % 2),

    resolvedTickets,

    unresolvedTickets,

    averageResolutionTime:
      8 + (index * 3) % 42,

    lastContactDate: dateFromToday(-(index % 12 + 1)),

    contactFrequency,

    recentInteractions: [
      {
        date: dateFromToday(-3),
        channel: "Email",
        sentiment
      },
      {
        date: dateFromToday(-8),
        channel: "Product",
        sentiment
      }
    ],

    riskFactors: [],

    recommendations: [],

    timeline,

    interventions: []
  };
}

const customers = Array.from(
  { length: 50 },
  (_, index) => buildCustomer(index)
);

module.exports = customers;