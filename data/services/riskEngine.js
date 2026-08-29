/**
 * ChurnShield Risk Engine
 *
 * The LLM is NOT responsible for calculating the numerical
 * churn probability.
 *
 * This engine is deterministic and explainable.
 */

const WEIGHTS = {
  usageDecline: 20,
  inactivity: 15,
  supportProblems: 15,
  sentiment: 15,
  nps: 10,
  featureAdoption: 10,
  renewalProximity: 10,
  engagement: 5
};

function clamp(value, min = 0, max = 100) {
  return Math.min(Math.max(value, min), max);
}

function usageDeclineScore(customer) {
  const decline = Math.max(
    0,
    Number(customer.usageChangePercent || 0) * -1
  );

  return clamp((decline / 50) * 100);
}

function inactivityScore(customer) {
  const days = Number(customer.daysSinceLastActivity || 0);

  return clamp((days / 20) * 100);
}

function supportScore(customer) {
  const unresolved = Number(customer.unresolvedTickets || 0);

  return clamp((unresolved / 5) * 100);
}

function sentimentScore(customer) {
  const sentiment = String(customer.sentiment || "").toLowerCase();

  switch (sentiment) {
    case "very_negative":
      return 100;
    case "negative":
      return 75;
    case "neutral":
      return 35;
    case "positive":
      return 5;
    default:
      return 30;
  }
}

function npsScore(customer) {
  const nps = Number(customer.nps ?? 7);

  return clamp(((10 - nps) / 10) * 100);
}

function featureAdoptionScore(customer) {
  const adoption = Number(customer.featureAdoption ?? 70);

  return clamp(100 - adoption);
}

function renewalScore(customer) {
  if (!customer.renewalDate) {
    return 0;
  }

  const renewal = new Date(customer.renewalDate);
  const now = new Date();

  const days =
    (renewal.getTime() - now.getTime()) /
    (1000 * 60 * 60 * 24);

  if (days <= 14) return 100;
  if (days <= 30) return 85;
  if (days <= 60) return 55;
  if (days <= 90) return 30;

  return 10;
}

function engagementScore(customer) {
  const monthly = Number(customer.monthlyActiveUsers || 0);
  const weekly = Number(customer.weeklyActiveUsers || 0);

  if (monthly <= 0) {
    return 100;
  }

  const ratio = weekly / monthly;

  if (ratio < 0.15) return 100;
  if (ratio < 0.25) return 70;
  if (ratio < 0.4) return 40;
  if (ratio < 0.55) return 20;

  return 5;
}

function classifyRisk(score) {
  if (score >= 80) {
    return "CRITICAL";
  }

  if (score >= 60) {
    return "AT_RISK";
  }

  if (score >= 30) {
    return "WATCH";
  }

  return "HEALTHY";
}

function calculateChurnRisk(customer) {
  const signals = {
    usageDecline: usageDeclineScore(customer),
    inactivity: inactivityScore(customer),
    supportProblems: supportScore(customer),
    sentiment: sentimentScore(customer),
    nps: npsScore(customer),
    featureAdoption: featureAdoptionScore(customer),
    renewalProximity: renewalScore(customer),
    engagement: engagementScore(customer)
  };

  let weightedScore = 0;

  for (const [signal, score] of Object.entries(signals)) {
    weightedScore +=
      (score / 100) *
      WEIGHTS[signal];
  }

  const score = Math.round(
    clamp(weightedScore)
  );

  const previousScore = calculatePreviousRisk(customer);

  const trend =
    score > previousScore + 3
      ? "up"
      : score < previousScore - 3
        ? "down"
        : "stable";

  const factors = Object.entries(signals)
    .map(([name, value]) => ({
      name,
      signalScore: Math.round(value),
      weightedImpact: Math.round(
        (value / 100) * WEIGHTS[name]
      )
    }))
    .filter(item => item.weightedImpact > 0)
    .sort(
      (a, b) =>
        b.weightedImpact -
        a.weightedImpact
    );

  return {
    score,
    probability: score,
    riskLevel: classifyRisk(score),
    trend,
    previousScore,
    signals,
    factors
  };
}

function calculatePreviousRisk(customer) {
  const previousCustomer = {
    ...customer,
    usageChangePercent:
      customer.usageChangePercent < 0
        ? customer.usageChangePercent + 10
        : customer.usageChangePercent - 5,

    daysSinceLastActivity:
      Math.max(
        0,
        Number(customer.daysSinceLastActivity || 0) - 3
      ),

    nps: customer.previousNps,

    healthScore: customer.previousHealthScore
  };

  const signals = {
    usageDecline: usageDeclineScore(previousCustomer),
    inactivity: inactivityScore(previousCustomer),
    supportProblems: supportScore(previousCustomer),
    sentiment: sentimentScore(previousCustomer),
    nps: npsScore(previousCustomer),
    featureAdoption: featureAdoptionScore(previousCustomer),
    renewalProximity: renewalScore(previousCustomer),
    engagement: engagementScore(previousCustomer)
  };

  let score = 0;

  for (const [signal, value] of Object.entries(signals)) {
    score +=
      (value / 100) *
      WEIGHTS[signal];
  }

  return Math.round(clamp(score));
}

function getRiskFactors(customer) {
  const result = calculateChurnRisk(customer);

  return result.factors.map(factor => ({
    ...factor,
    severity:
      factor.weightedImpact >= 12
        ? "high"
        : factor.weightedImpact >= 6
          ? "medium"
          : "low"
  }));
}

function applyRiskToCustomer(customer) {
  const result = calculateChurnRisk(customer);

  customer.churnProbability =
    result.probability;

  customer.previousChurnProbability =
    result.previousScore;

  customer.riskLevel =
    result.riskLevel;

  customer.healthTrend =
    customer.healthScore >
    customer.previousHealthScore
      ? "up"
      : customer.healthScore <
          customer.previousHealthScore
        ? "down"
        : "stable";

  customer.riskFactors =
    getRiskFactors(customer);

  return customer;
}

function calculateRevenueAtRisk(customers) {
  return customers.reduce(
    (total, customer) => {
      const probability =
        Number(customer.churnProbability || 0) /
        100;

      return (
        total +
        Number(customer.arr || 0) *
          probability
      );
    },
    0
  );
}

function calculateDashboardMetrics(customers) {
  const totalCustomers =
    customers.length;

  const healthy =
    customers.filter(
      c => c.riskLevel === "HEALTHY"
    ).length;

  const watch =
    customers.filter(
      c => c.riskLevel === "WATCH"
    ).length;

  const atRisk =
    customers.filter(
      c => c.riskLevel === "AT_RISK"
    ).length;

  const critical =
    customers.filter(
      c => c.riskLevel === "CRITICAL"
    ).length;

  const averageHealth =
    totalCustomers === 0
      ? 0
      : Math.round(
          customers.reduce(
            (sum, c) =>
              sum +
              Number(c.healthScore || 0),
            0
          ) / totalCustomers
        );

  const improving =
    customers.filter(
      c =>
        c.healthScore >
        c.previousHealthScore
    ).length;

  const declining =
    customers.filter(
      c =>
        c.healthScore <
        c.previousHealthScore
    ).length;

  const upcomingRenewals =
    customers.filter(customer => {
      const renewal =
        new Date(customer.renewalDate);

      const days =
        (renewal.getTime() -
          Date.now()) /
        (1000 * 60 * 60 * 24);

      return days >= 0 && days <= 30;
    }).length;

  return {
    totalCustomers,
    healthy,
    watch,
    atRisk,
    critical,
    averageHealth,
    improving,
    declining,
    upcomingRenewals,
    revenueAtRisk:
      Math.round(
        calculateRevenueAtRisk(
          customers
        )
      ),
    changes: {
      highRiskAdded: customers.filter(c => c.churnProbability >= 60 && Number(c.previousChurnProbability || 0) < 60).length,
      recovered: customers.filter(c => c.churnProbability < 60 && Number(c.previousChurnProbability || 0) >= 60).length,
      revenueExposureChange: Math.round(customers.reduce((sum, customer) => sum + Number(customer.arr || 0) * ((Number(customer.churnProbability || 0) - Number(customer.previousChurnProbability || 0)) / 100), 0)),
      actionsRecommended: critical + atRisk
    }
  };
}

module.exports = {
  WEIGHTS,
  calculateChurnRisk,
  getRiskFactors,
  applyRiskToCustomer,
  calculateRevenueAtRisk,
  calculateDashboardMetrics
};
