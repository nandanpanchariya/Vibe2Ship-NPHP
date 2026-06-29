// Behavior feedback engine providing opportunities, risk predictions and career path changes
export const getBehavioralDiagnostic = (selectedBehaviors: string[]) => {
  if (!selectedBehaviors || selectedBehaviors.length === 0) {
    return {
      opportunity: "Select or add custom behavioral traits to calculate potential cognitive opportunities.",
      failureRisk: "Identify your traits to evaluate predictive failure rate models on critical deadlines.",
      careerPath: "Career adaptation mapping will show potential path changes and key target adjustments here."
    };
  }

  const opps: string[] = [];
  const risks: string[] = [];
  const careers: string[] = [];

  const lower = selectedBehaviors.map(b => b.toLowerCase());

  if (lower.includes("procrastination")) {
    opps.push("⚡ High incubation creative energy: Deep background processing allows you to synthesize non-linear solutions when under sudden tight pressure.");
    risks.push("⚠️ High accomplishment failure risk: High-stakes targets can experience critical friction if complex dependencies are left for the final 5% of timeline.");
    careers.push("💼 Thrives in rapid-fire reactive fields like emergency management, security incident response, or iterative agile environments with daily cycles.");
  }
  if (lower.includes("low motivation")) {
    opps.push("🔧 Laziness-driven efficiency: Pushes you to naturally automate tedious procedures, build high-leverage scripts, or find shortcuts.");
    risks.push("⚠️ Inertia blockage: Severe task initiation drag. High probability of tasks stalling in 'Todo' without continuous accountability triggers.");
    careers.push("💼 Systems Optimization & Automation Engineering: Perfect for roles focused on building self-running infrastructure so humans don't have to manual-toil.");
  }
  if (lower.includes("high motivation")) {
    opps.push("🚀 Momentum multiplier: Capable of sustained focus sprints, easily steamrolling through large volumes of simple & medium difficulty targets.");
    risks.push("⚠️ Focus dispersion / early burnout: Prone to over-committing to unessential features, draining battery levels before completing primary objectives.");
    careers.push("💼 Early-stage Startup Founder, Venture Builder, or Sales/Growth lead where high intrinsic drive and rapid output cycles are critical.");
  }
  if (lower.includes("consistency")) {
    opps.push("📈 Exponential compound gain: Small daily habits reduce friction, leading to a massive volume of polished output without requiring intense willpower.");
    risks.push("⚠️ Change aversion: Hard-coded routines can cause discomfort or elevated anxiety when sudden crisis factors force a total shift in priorities.");
    careers.push("💼 Core Engineering Research, Long-term Asset Management, and deep technical disciplines that rely on compounding mastery over years.");
  }
  if (lower.includes("discipline")) {
    opps.push("🛡️ Absolute focus defense: Immune to standard notifications, casual sirens, and cognitive drift. High capability to deliver on commitments.");
    risks.push("⚠️ Perfection stress blocks: High-pressure standards can manifest as mental fatigue or extreme self-criticism if results are less than flawless.");
    careers.push("💼 Systems reliability auditor, High-precision medical/aerospace systems, or quantitative finance where error margins are absolutely zero.");
  }
  if (lower.includes("learning speed")) {
    opps.push("🧠 Hyper-speed context switching: Able to rapidly map complex new domains, absorb documents, and utilize unfamiliar software tools immediately.");
    risks.push("⚠️ Repetitive boredom: Rapid disengagement when forced to perform linear, low-learning mechanical updates or standard repetitive reports.");
    careers.push("💼 Tech Solutions Architect, AI Integrator, Developer Advocate, or Emerging Market consultant where mapping the 'new' daily is the job.");
  }
  if (lower.includes("focus disruption") || lower.includes("adhd") || lower.includes("distraction")) {
    opps.push("🌀 Lateral divergent thinking: Your brain easily jumps across distant categories, discovering creative connections and novelty that linear thinkers overlook.");
    risks.push("⚠️ Multi-threaded failure: High chance of leaving 5 different tasks at '70% completed' without wrapping up a single target to true delivery.");
    careers.push("💼 Multi-disciplinary Creative Lead, R&D Brainstormer, or Fast-paced Product Prototyper where changing focus rapidly is a tactical asset.");
  }
  if (lower.includes("perfectionism")) {
    opps.push("💎 Premium craftsmanship: Out-of-the-box flawless design execution, highly detailed documentation, and robust edge-case handling.");
    risks.push("⚠️ Shipping paralysis: Delaying completion because a minor aspect feels incomplete, causing you to blow past hard external deadlines.");
    careers.push("💼 Quality Assurance Lead, Lead UI Designer, Cryptography Engineer, or Brand Architect where quality must be absolutely uncompromising.");
  }

  // Handle custom behavioral types
  const stds = ["procrastination", "low motivation", "high motivation", "consistency", "discipline", "learning speed", "focus disruption", "adhd", "distraction", "perfectionism"];
  const customs = selectedBehaviors.filter(b => !stds.some(s => b.toLowerCase().includes(s)));
  
  if (customs.length > 0) {
    opps.push(`🌟 Custom edge factor (${customs.join(", ")}): Introduces a highly unique operational strategy, allowing you to bypass typical performance bottlenecks.`);
    risks.push(`⚠️ Undiagnosed risk factor: "${customs[0]}" requires custom, self-guided telemetry monitoring to avoid unexpected completion failures.`);
    careers.push(`💼 Specialized niche consulting: Roles where your specific trait of "${customs.join(" / ")}" is treated as an expert operational signature.`);
  }

  return {
    opportunity: opps.slice(0, 3).join("\n\n"),
    failureRisk: risks.slice(0, 3).join("\n\n"),
    careerPath: careers.slice(0, 3).join("\n\n")
  };
};
