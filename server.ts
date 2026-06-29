import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json());

const PORT = 3000;

// Lazy AI Client initializer to prevent crash if key is missing
let aiClient: any = null;
function getAI() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not configured or holds default placeholder. Running in Offline Mock mode.");
    return null;
  }
  if (!aiClient) {
    try {
      aiClient = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    } catch (e) {
      console.warn("Error initializing GoogleGenAI client:", e);
      return null;
    }
  }
  return aiClient;
}

// Robust content generation helper with automatic fallback between recommended models
async function generateContentWithFallback(ai: any, params: {
  model?: string;
  contents: any;
  config?: any;
}) {
  // Use gemini-3.1-flash-lite as the primary model to avoid strict 429 quota exhaustion (20 requests/day) of 3.5-flash
  const modelsToTry = [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash",
    "gemini-flash-latest",
  ];

  let requestedModel = params.model;
  if (requestedModel === "gemini-2.5-flash" || requestedModel === "gemini-3.5-flash" || requestedModel === "gemini-flash-latest") {
    requestedModel = "gemini-3.1-flash-lite";
  }

  const modelQueue = new Set<string>();
  if (requestedModel) {
    modelQueue.add(requestedModel);
  }
  modelsToTry.forEach(m => modelQueue.add(m));

  const modelList = Array.from(modelQueue);
  let lastError: any = null;

  for (const model of modelList) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });
      return response;
    } catch (error: any) {
      console.log(`[Model Transition] Tried model ${model}, moving to next available. Status: ${error.message || "handled"}`);
      lastError = error;
    }
  }

  console.error(`All selected models failed. Final output:`, lastError);
  throw lastError;
}

// In-Memory Database for Active Session
let userProfile = {
  name: "",
  scenario: "general_chaos", // exam_cram | project_crunch | startup_launch | general_chaos
  scenarioTitle: "General Life Chaos",
  urgencyLevel: "moderate", // moderate | high | critical
  advisorTone: "supportive", // military | supportive | analytical | sarcastic
  activeContext: "Managing multi-threaded project overloads and tight life schedules.",
  onboarded: false,
  behaviors: [] as string[]
};

interface TaskStep {
  id: string;
  text: string;
  completed: boolean;
}

interface Task {
  id: string;
  title: string;
  category: "preparation" | "execution" | "review" | "emergency";
  urgency: "low" | "medium" | "high" | "critical";
  status: "todo" | "in_progress" | "done";
  timeAllocated: number; // in minutes
  timeSpent: number; // in minutes
  deadline: string; // ISO or relative
  predictedFailureRate: number; // percentage
  steps?: TaskStep[];
  completedOnTime?: boolean;
  completedAt?: string;
  stuckReason?: string;
  stuckGuidance?: string;
  stuckMicroStep?: string;
  behavioralTips?: string[];
  masteryLevel?: number; // scale 1-10
  surfPermitted?: boolean;
  surfData?: {
    opportunities: {
      title: string;
      type: "competition" | "job" | "opportunity";
      eligibility: string;
      winningChances: string;
      url?: string;
    }[];
    studyMaterials: {
      title: string;
      type: "video" | "documentation" | "article";
      reviewScore?: string;
      url?: string;
      description?: string;
    }[];
    lastAnalyzedAt?: string;
    selectedMasteryWhenAnalyzed?: number;
  };
}

function getDecomposedSteps(title: string, category: string, timeAllocated: number): TaskStep[] {
  const lowercaseTitle = title.toLowerCase();
  let stepTexts: string[] = [];

  if (lowercaseTitle.includes("study") || lowercaseTitle.includes("review") || lowercaseTitle.includes("learn") || lowercaseTitle.includes("lecture") || lowercaseTitle.includes("exam") || lowercaseTitle.includes("cram")) {
    stepTexts = [
      "Scan reading material & key definitions",
      "Highlight critical formulas & write brief summary sheets",
      "Solve 3-5 foundational practice problems",
      "Review weaker modules and clarify remaining doubts"
    ];
  } else if (lowercaseTitle.includes("stripe") || lowercaseTitle.includes("debug") || lowercaseTitle.includes("fix") || lowercaseTitle.includes("code") || lowercaseTitle.includes("bug") || lowercaseTitle.includes("payment")) {
    stepTexts = [
      "Reproduce the issue in local development sandbox",
      "Isolate state mutations & inspect for race conditions",
      "Implement robust code fixes and edge-case assertions",
      "Run clean compiler build and verify system outputs"
    ];
  } else if (lowercaseTitle.includes("pitch") || lowercaseTitle.includes("slide") || lowercaseTitle.includes("presentation") || lowercaseTitle.includes("deck") || lowercaseTitle.includes("forecast")) {
    stepTexts = [
      "Outline the core narrative flow & outline slide indices",
      "Design layout drafts & embed critical metrics/data graphs",
      "Incorporate team suggestions & polish slide typography",
      "Conduct 2-3 timed vocal runs to practice pacing"
    ];
  } else if (lowercaseTitle.includes("tax") || lowercaseTitle.includes("receipt") || lowercaseTitle.includes("paperwork") || lowercaseTitle.includes("scan") || lowercaseTitle.includes("landlord")) {
    stepTexts = [
      "Assemble all receipts, invoices, and physical records",
      "Digitize paper files & categorize under correct folders",
      "Reconcile recorded values against tax statements",
      "Upload complete file to portal and archive receipt confirmation"
    ];
  } else {
    // Default steps based on category
    if (category === "preparation") {
      stepTexts = [
        "Identify baseline specifications & gather sources",
        "Formulate a structured strategy checklist or blueprint",
        "Arrange work environment & test initial configurations",
        "Verify full preparation readiness before execution phase"
      ];
    } else if (category === "execution") {
      stepTexts = [
        "Lock in exact deliverable constraints & goals",
        "Decompress clutter & set focus indicators to active",
        "Build the primary working prototype or code elements",
        "Polish functional results and test overall output strength"
      ];
    } else if (category === "review") {
      stepTexts = [
        "Audit completed deliverables against primary objectives",
        "Check for spelling, consistency errors, or layout anomalies",
        "Collect client or advisor feedback on current version",
        "Mark deliverables as locked and back up final versions"
      ];
    } else if (category === "emergency") {
      stepTexts = [
        "Run system diagnostic to isolate the core breakdown point",
        "Implement temporary bypass or safety fallback mechanism",
        "Code and deploy hotfix patch to re-establish system status",
        "Schedule preventive actions to secure node against future failure"
      ];
    } else {
      stepTexts = [
        "Define target expectations and gather resource files",
        "Draft the core working version with clean foundations",
        "Review final results and verify completed elements"
      ];
    }
  }

  return stepTexts.map((text, idx) => ({
    id: `step-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
    text,
    completed: false
  }));
}

let tasks: Task[] = [];

interface AccountabilityPartner {
  name: string;
  relationship: "parent" | "friend" | "mentor" | "guardian" | "other";
  contact: string;
  targetTaskCount: number;
  status: "active" | "inactive";
  pingsSent: number;
  lastPingTime?: string;
  selectedTaskIds?: string[];
}

let accountabilityPartner: AccountabilityPartner | null = null;

interface Message {
  id: string;
  sender: "user" | "twin";
  text: string;
  timestamp: string;
}

let messageHistory: Message[] = [
  {
    id: "welcome-msg",
    sender: "twin",
    text: "System initialized. I am your Digital Twin. Once you complete onboarding, I will mirror your working context and help manage your mission.",
    timestamp: new Date().toISOString()
  }
];

interface SystemNotification {
  id: string;
  type: "alert" | "system" | "deadline" | "achievement" | "twin_ping";
  title: string;
  text: string;
  timestamp: string;
  read: boolean;
  critical: boolean;
}

let notifications: SystemNotification[] = [
  {
    id: "welcome-notif",
    type: "system",
    title: "HumanOS Runtime Online",
    text: "Welcome to HumanOS. Active diagnostics, automated panic alerts, and failure rate tracking engines are fully operational.",
    timestamp: new Date().toISOString(),
    read: false,
    critical: false
  }
];

interface Reminder {
  id: string;
  title: string;
  notes?: string;
  datetime: string;
  type: "task" | "work";
  urgency: "low" | "medium" | "high" | "critical";
  googleSyncMethods: ("calendar" | "tasks" | "gmail")[];
  completed: boolean;
  taskId?: string;
  timestamp: string;
}

let reminders: Reminder[] = [
  {
    id: "rem-1",
    title: "Take a 5-minute deep breathing break",
    notes: "Part of the burnout prevention protocol.",
    datetime: new Date(Date.now() + 15 * 60 * 1000).toISOString(), // 15 mins from now
    type: "work",
    urgency: "medium",
    googleSyncMethods: ["calendar"],
    completed: false,
    timestamp: new Date().toISOString()
  },
  {
    id: "rem-2",
    title: "Review pending code commits",
    notes: "Review before staging for production.",
    datetime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
    type: "work",
    urgency: "low",
    googleSyncMethods: ["tasks"],
    completed: false,
    timestamp: new Date().toISOString()
  }
];


function triggerNotification(type: "alert" | "system" | "deadline" | "achievement" | "twin_ping", title: string, text: string, critical: boolean = false) {
  // Check if a highly similar notification already exists in the last minute to avoid spamming
  const duplicate = notifications.find(n => n.title === title && n.text === text && (Date.now() - new Date(n.timestamp).getTime() < 30000));
  if (duplicate) return duplicate;

  const newNotif: SystemNotification = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type,
    title,
    text,
    timestamp: new Date().toISOString(),
    read: false,
    critical
  };
  notifications.unshift(newNotif);
  
  if (notifications.length > 50) {
    notifications = notifications.slice(0, 50);
  }
  return newNotif;
}

function runSystemDiagnostics() {
  const doneCount = tasks.filter(t => t.status === "done").length;
  
  // 1. Stress checks
  const criticalCount = tasks.filter(t => t.urgency === "critical" && t.status !== "done").length;
  const highCount = tasks.filter(t => t.urgency === "high" && t.status !== "done").length;
  let panicFactor = Math.min(100, (criticalCount * 25) + (highCount * 12));
  if (userProfile.urgencyLevel === "critical") panicFactor = Math.min(100, panicFactor + 25);
  else if (userProfile.urgencyLevel === "high") panicFactor = Math.min(100, panicFactor + 10);

  if (panicFactor >= 75) {
    triggerNotification(
      "alert", 
      "Critical System Stress", 
      `Panic rating is at ${panicFactor}%. deadlines are compounding. We suggest triggering a Deep Work timer block immediately to bypass distraction loops.`, 
      true
    );
  }

  // 2. Deadline failure rate checks
  const highTodo = tasks.filter(t => t.status !== "done" && (t.urgency === "critical" || t.urgency === "high"));
  highTodo.forEach(t => {
    if (t.predictedFailureRate >= 70) {
      triggerNotification(
        "deadline",
        "Risk Factor Escalation",
        `Task '${t.title}' has a ${t.predictedFailureRate}% predicted failure rate. Decompose it into micro-steps to gain immediate traction.`,
        true
      );
    }
  });

  // 3. Velocity milestone notifications
  if (tasks.length > 0) {
    const ratio = doneCount / tasks.length;
    if (ratio >= 0.5 && doneCount > 0 && doneCount < tasks.length) {
      triggerNotification(
        "achievement",
        "Sprint Halfway Mark Secured",
        `You have successfully executed ${doneCount} out of ${tasks.length} tasks! Keep pushing.`,
        false
      );
    } else if (ratio === 1.0) {
      triggerNotification(
        "achievement",
        "100% Sprint Mastery Achieved",
        `Outstanding effort. All scheduled goals have been resolved! Operating system load is now 0.0.`,
        false
      );
    }
  }
}


// In-memory cache for Gemini responses to save quota limit
let cachedBrief: string | null = null;
let cachedBriefKey: string = "";

let cachedPredictions: any[] | null = null;
let cachedPredictionsKey: string = "";

function getTasksCacheKey() {
  return JSON.stringify({
    advisorTone: userProfile.advisorTone,
    scenario: userProfile.scenario,
    tasks: tasks.map(t => ({ id: t.id, status: t.status, urgency: t.urgency, timeAllocated: t.timeAllocated, timeSpent: t.timeSpent }))
  });
}

// Seed initial crisis scenarios
const scenarioTemplates: Record<string, { title: string; context: string; tasks: Omit<Task, "id">[] }> = {
  exam_cram: {
    title: "The Ultimate 24-Hour Exam Cram",
    context: "Preparing for an advanced machine learning finals paper in 18 hours. Zero notes compiled. High stress.",
    tasks: [
      { title: "Download previous 3 years' syllabus guidelines", category: "preparation", urgency: "critical", status: "done", timeAllocated: 30, timeSpent: 20, deadline: "Completed", predictedFailureRate: 10, completedOnTime: true, completedAt: "2026-06-28T03:00:00Z" },
      { title: "Verify exam syllabus core chapters", category: "preparation", urgency: "high", status: "done", timeAllocated: 40, timeSpent: 55, deadline: "Completed", predictedFailureRate: 15, completedOnTime: false, completedAt: "2026-06-28T03:45:00Z" },
      { title: "Review lectures 1-5 core formulas", category: "preparation", urgency: "critical", status: "todo", timeAllocated: 120, timeSpent: 0, deadline: "In 4 hours", predictedFailureRate: 65 },
      { title: "Solve 2024 final practice problems", category: "execution", urgency: "high", status: "todo", timeAllocated: 180, timeSpent: 0, deadline: "In 10 hours", predictedFailureRate: 40 },
      { title: "Memorize neural net backprop derivatives", category: "preparation", urgency: "high", status: "todo", timeAllocated: 60, timeSpent: 0, deadline: "In 6 hours", predictedFailureRate: 80 },
      { title: "Build cheatsheet (double-sided A4)", category: "review", urgency: "critical", status: "todo", timeAllocated: 90, timeSpent: 0, deadline: "In 14 hours", predictedFailureRate: 50 },
      { title: "Emergency espresso refill and power nap", category: "emergency", urgency: "medium", status: "todo", timeAllocated: 30, timeSpent: 0, deadline: "In 8 hours", predictedFailureRate: 15 }
    ]
  },
  project_crunch: {
    title: "Last-Minute Software Ship Sprint",
    context: "Client demo is scheduled for 9:00 AM tomorrow. Critical edge-case bug in payments and styling incomplete.",
    tasks: [
      { title: "Locate Github access tokens", category: "preparation", urgency: "medium", status: "done", timeAllocated: 20, timeSpent: 15, deadline: "Completed", predictedFailureRate: 10, completedOnTime: true, completedAt: "2026-06-28T03:00:00Z" },
      { title: "Pull latest changes from master", category: "execution", urgency: "critical", status: "done", timeAllocated: 15, timeSpent: 30, deadline: "Completed", predictedFailureRate: 20, completedOnTime: false, completedAt: "2026-06-28T03:20:00Z" },
      { title: "Debug stripe payment race condition", category: "emergency", urgency: "critical", status: "todo", timeAllocated: 150, timeSpent: 0, deadline: "In 3 hours", predictedFailureRate: 75 },
      { title: "Fix mobile grid overflow in billing tab", category: "execution", urgency: "medium", status: "todo", timeAllocated: 60, timeSpent: 0, deadline: "In 8 hours", predictedFailureRate: 20 },
      { title: "Set up test suite validation checks", category: "review", urgency: "high", status: "todo", timeAllocated: 90, timeSpent: 0, deadline: "In 12 hours", predictedFailureRate: 45 },
      { title: "Write API endpoint documentation brief", category: "preparation", urgency: "low", status: "todo", timeAllocated: 45, timeSpent: 0, deadline: "In 16 hours", predictedFailureRate: 10 },
      { title: "Deploy release candidate to staging environment", category: "execution", urgency: "critical", status: "todo", timeAllocated: 60, timeSpent: 0, deadline: "In 5 hours", predictedFailureRate: 60 }
    ]
  },
  startup_launch: {
    title: "Product Launch Pitch Deck Blitz",
    context: "Pitching venture partners at 2:00 PM today. Slide deck is unfinished, and financial forecasts need adjustment.",
    tasks: [
      { title: "Download pitch deck draft key slides", category: "preparation", urgency: "critical", status: "done", timeAllocated: 30, timeSpent: 25, deadline: "Completed", predictedFailureRate: 10, completedOnTime: true, completedAt: "2026-06-28T03:00:00Z" },
      { title: "Schedule pitch room & virtual meeting links", category: "review", urgency: "medium", status: "done", timeAllocated: 15, timeSpent: 35, deadline: "Completed", predictedFailureRate: 15, completedOnTime: false, completedAt: "2026-06-28T03:25:00Z" },
      { title: "Re-calculate year 3 customer acquisition cost", category: "preparation", urgency: "high", status: "todo", timeAllocated: 90, timeSpent: 0, deadline: "In 2 hours", predictedFailureRate: 35 },
      { title: "Incorporate mockups into slide 4 & 5", category: "execution", urgency: "critical", status: "todo", timeAllocated: 120, timeSpent: 0, deadline: "In 4 hours", predictedFailureRate: 55 },
      { title: "Practice 5-minute verbal pitch (3 runs)", category: "review", urgency: "critical", status: "todo", timeAllocated: 60, timeSpent: 0, deadline: "In 5 hours", predictedFailureRate: 25 },
      { title: "Double-check team slide email formats", category: "review", urgency: "low", status: "todo", timeAllocated: 15, timeSpent: 0, deadline: "In 6 hours", predictedFailureRate: 5 }
    ]
  },
  general_chaos: {
    title: "Tactical Crisis Resolution Suite",
    context: "General backlog piled up. Urgent emails, tax paperwork overdue, and flat tire resolution needed.",
    tasks: [
      { title: "Locate desk files and physical envelopes", category: "preparation", urgency: "low", status: "done", timeAllocated: 15, timeSpent: 10, deadline: "Completed", predictedFailureRate: 5, completedOnTime: true, completedAt: "2026-06-28T03:00:00Z" },
      { title: "Back up computer system registry logs", category: "emergency", urgency: "high", status: "done", timeAllocated: 60, timeSpent: 110, deadline: "Completed", predictedFailureRate: 35, completedOnTime: false, completedAt: "2026-06-28T03:50:00Z" },
      { title: "Scan tax receipts and upload to portal", category: "execution", urgency: "critical", status: "todo", timeAllocated: 120, timeSpent: 0, deadline: "In 6 hours", predictedFailureRate: 70 },
      { title: "Reply to landlord contract inquiry", category: "preparation", urgency: "high", status: "todo", timeAllocated: 45, timeSpent: 0, deadline: "In 3 hours", predictedFailureRate: 30 },
      { title: "Call roadside mechanics for pricing", category: "emergency", urgency: "medium", status: "todo", timeAllocated: 30, timeSpent: 0, deadline: "In 5 hours", predictedFailureRate: 15 }
    ]
  },
  custom_only: {
    title: "Completely Custom Task Grid",
    context: "Starting with a blank slate. Self-directed high-priority productivity sprint.",
    tasks: []
  }
};

// --- API ENDPOINTS ---

// GET /api/profile
app.get("/api/profile", (req, res) => {
  res.json(userProfile);
});

// POST /api/profile (Updates profile & starts scenario seeding if requested)
app.post("/api/profile", (req, res) => {
  const { name, scenario, urgencyLevel, advisorTone, activeContext, onboarded, customTasks, behaviors } = req.body;

  userProfile = {
    ...userProfile,
    name: name || userProfile.name,
    scenario: scenario || userProfile.scenario,
    scenarioTitle: scenarioTemplates[scenario]?.title || userProfile.scenarioTitle,
    urgencyLevel: urgencyLevel || userProfile.urgencyLevel,
    advisorTone: advisorTone || userProfile.advisorTone,
    activeContext: activeContext || scenarioTemplates[scenario]?.context || userProfile.activeContext,
    onboarded: onboarded !== undefined ? onboarded : userProfile.onboarded,
    behaviors: Array.isArray(behaviors) ? behaviors : userProfile.behaviors
  };

  // If onboarding is complete, seed corresponding tasks
  if (userProfile.onboarded && tasks.length === 0) {
    const template = scenarioTemplates[userProfile.scenario] || scenarioTemplates.general_chaos;
    const seededTasks = template.tasks.map((t, idx) => {
      const isHeavy = t.timeAllocated >= 90;
      return {
        ...t,
        id: `task-${Date.now()}-${idx}`,
        steps: isHeavy ? getDecomposedSteps(t.title, t.category, t.timeAllocated) : undefined
      };
    });

    const parsedCustomTasks = Array.isArray(customTasks) ? customTasks.map((titleStr: string, idx: number) => {
      return {
        id: `task-custom-${Date.now()}-${idx}`,
        title: titleStr,
        category: "execution" as const,
        urgency: "high" as const,
        status: "todo" as const,
        timeAllocated: 60,
        timeSpent: 0,
        deadline: "In 6 hours",
        predictedFailureRate: 30,
        steps: undefined
      };
    }) : [];

    tasks = [...seededTasks, ...parsedCustomTasks];

    // Update Digital Twin welcome message
    const toneIntro = {
      military: "MISSION READY! " + userProfile.name + ", your team commander has compiled your active map. We have " + tasks.length + " clear goals to achieve. Let's coordinate and execute with confidence. We got this!",
      supportive: "Hey " + userProfile.name + "! I'm locked in with you. Don't worry about the mess—we have a solid game plan. Let's tackle these " + tasks.length + " items together one step at a time.",
      analytical: "Diagnostic session initialized. Human Profile: " + userProfile.name + ". Crisis Parameter: " + userProfile.scenarioTitle + ". Calculating task completion probability... We have identified " + tasks.length + " key operations.",
      sarcastic: "Hey " + userProfile.name + "! I see you have " + tasks.length + " tasks waiting for your brilliant touch. Let's power up our virtual brains and tackle these items before we get distracted by cute puppy videos!",
      coach: "🔥 HYPER-FOCUS ACTIVATED. Listen up, " + userProfile.name + "! No distractions, block all noise, and let's run through these " + tasks.length + " targets at hyper-speed. Let's secure the win!",
      philosopher: "Greetings, " + userProfile.name + ". Let us pause and reflect on our active burdens. We have " + tasks.length + " tasks today. Remember: what stands in the way becomes the way. Let us proceed with mindful equanimity.",
      sidekick: "Alright, " + userProfile.name + "! We've got " + tasks.length + " items to crush. Put me in, boss! We're gonna absolutely dominate this sprint together!"
    }[userProfile.advisorTone] || "System synchronized. Let's tackle these tasks.";

    messageHistory = [
      {
        id: `msg-seed-${Date.now()}`,
        sender: "twin",
        text: toneIntro,
        timestamp: new Date().toISOString()
      }
    ];
  }

  res.json({ success: true, profile: userProfile });
});

// Recalculate upcoming task failure rates based on historical on-time vs off-time completion performance
function recalculateFailureRates() {
  const doneTasks = tasks.filter(t => t.status === "done");
  if (doneTasks.length === 0) return;

  const lateTasksCount = doneTasks.filter(t => t.completedOnTime === false).length;
  const totalCompleted = doneTasks.length;
  const lateRatio = lateTasksCount / totalCompleted;

  tasks.forEach((task) => {
    if (task.status !== "done") {
      let baseRate = 30; // default medium
      if (task.urgency === "critical") baseRate = 60;
      else if (task.urgency === "high") baseRate = 45;
      else if (task.urgency === "medium") baseRate = 30;
      else if (task.urgency === "low") baseRate = 15;

      // Adjust based on allocation
      if (task.timeAllocated < 45) baseRate += 10;
      if (task.timeAllocated > 180) baseRate += 15;

      // Adjust based on historical behavior modifier
      let modifier = 1.0;
      if (lateRatio > 0.5) {
        modifier = 1.0 + (lateRatio - 0.5) * 0.8; // up to +40% failure likelihood
      } else if (lateRatio < 0.5) {
        modifier = 1.0 - (0.5 - lateRatio) * 0.6; // down to -30% reduction
      }

      task.predictedFailureRate = Math.min(98, Math.max(5, Math.round(baseRate * modifier)));
    }
  });
}

// GET /api/tasks
app.get("/api/tasks", (req, res) => {
  recalculateFailureRates();
  res.json(tasks);
});

// POST /api/tasks (Create manual task)
app.post("/api/tasks", (req, res) => {
  const { title, category, urgency, timeAllocated, deadline, steps } = req.body;
  if (!title) {
    return res.status(400).json({ error: "Task title is required." });
  }

  const allocatedMinutes = Number(timeAllocated) || 60;
  const isHeavy = allocatedMinutes >= 90;
  const defaultSteps = isHeavy ? getDecomposedSteps(title, category || "execution", allocatedMinutes) : undefined;

  const newTask: Task = {
    id: `task-${Date.now()}`,
    title,
    category: category || "execution",
    urgency: urgency || "medium",
    status: "todo",
    timeAllocated: allocatedMinutes,
    timeSpent: 0,
    deadline: deadline || "Today",
    predictedFailureRate: Math.floor(Math.random() * 60) + 10, // Mock start rate
    steps: steps !== undefined ? steps : defaultSteps
  };

  tasks.push(newTask);
  
  // Automatically create a reminder depending on the urgency
  let reminderOffsetMinutes = 30; // standard/medium
  if (newTask.urgency === "critical") {
    reminderOffsetMinutes = 5; // remind very soon for critical
  } else if (newTask.urgency === "high") {
    reminderOffsetMinutes = 15;
  } else if (newTask.urgency === "low") {
    reminderOffsetMinutes = 60;
  }
  
  const reminderTime = new Date(Date.now() + reminderOffsetMinutes * 60 * 1000);
  const autoReminder: Reminder = {
    id: `auto-rem-${Date.now()}`,
    title: `Urgent Focus: Complete '${newTask.title}'`,
    notes: `System-generated reminder based on '${newTask.urgency}' urgency profile. Recommended starting immediately.`,
    datetime: reminderTime.toISOString(),
    type: "task",
    urgency: newTask.urgency,
    googleSyncMethods: ["calendar"],
    completed: false,
    taskId: newTask.id,
    timestamp: new Date().toISOString()
  };
  reminders.push(autoReminder);

  triggerNotification("system", "Task Synchronized", `Successfully mapped new operation: '${newTask.title}'.`, false);
  if (newTask.urgency === "critical") {
    triggerNotification("alert", "Critical Objective Synced", `New high-threat milestone mapped: '${newTask.title}'. Recommended strategy: trigger a focus block immediately.`, true);
  }
  res.status(201).json(newTask);
});

// PUT /api/tasks/:id (Update task progress or status)
app.put("/api/tasks/:id", (req, res) => {
  const { id } = req.params;
  const { 
    status, 
    timeSpent, 
    title, 
    urgency, 
    category, 
    timeAllocated, 
    deadline, 
    predictedFailureRate, 
    steps,
    masteryLevel,
    surfPermitted,
    surfData,
    completedOnTime,
    completedAt,
    stuckReason,
    stuckGuidance,
    stuckMicroStep
  } = req.body;

  const taskIndex = tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) {
    return res.status(404).json({ error: "Task not found." });
  }

  const updatedAllocated = timeAllocated !== undefined ? Number(timeAllocated) : tasks[taskIndex].timeAllocated;
  
  // If timeAllocated becomes >= 90 and there were no steps, auto-decompose
  let finalSteps = steps !== undefined ? steps : tasks[taskIndex].steps;
  if (!finalSteps && updatedAllocated >= 90) {
    const finalTitle = title !== undefined ? title : tasks[taskIndex].title;
    const finalCategory = category !== undefined ? category : tasks[taskIndex].category;
    finalSteps = getDecomposedSteps(finalTitle, finalCategory, updatedAllocated);
  }

  const oldStatus = tasks[taskIndex].status;
  const newStatus = status !== undefined ? status : tasks[taskIndex].status;

  let finalCompletedOnTime = completedOnTime;
  let finalCompletedAt = completedAt;

  if (newStatus === "done" && oldStatus !== "done") {
    finalCompletedAt = finalCompletedAt || new Date().toISOString();
    if (finalCompletedOnTime === undefined) {
      const finalSpent = timeSpent !== undefined ? Number(timeSpent) : tasks[taskIndex].timeSpent;
      finalCompletedOnTime = finalSpent <= updatedAllocated;
    }
  } else if (newStatus !== "done") {
    finalCompletedAt = undefined;
    finalCompletedOnTime = undefined;
  } else {
    if (finalCompletedOnTime === undefined) finalCompletedOnTime = tasks[taskIndex].completedOnTime;
    if (finalCompletedAt === undefined) finalCompletedAt = tasks[taskIndex].completedAt;
  }

  tasks[taskIndex] = {
    ...tasks[taskIndex],
    title: title !== undefined ? title : tasks[taskIndex].title,
    category: category !== undefined ? category : tasks[taskIndex].category,
    urgency: urgency !== undefined ? urgency : tasks[taskIndex].urgency,
    status: newStatus,
    timeAllocated: updatedAllocated,
    timeSpent: timeSpent !== undefined ? Number(timeSpent) : tasks[taskIndex].timeSpent,
    deadline: deadline !== undefined ? deadline : tasks[taskIndex].deadline,
    predictedFailureRate: predictedFailureRate !== undefined ? Number(predictedFailureRate) : tasks[taskIndex].predictedFailureRate,
    steps: finalSteps,
    masteryLevel: masteryLevel !== undefined ? Number(masteryLevel) : tasks[taskIndex].masteryLevel,
    surfPermitted: surfPermitted !== undefined ? Boolean(surfPermitted) : tasks[taskIndex].surfPermitted,
    surfData: surfData !== undefined ? surfData : tasks[taskIndex].surfData,
    completedOnTime: finalCompletedOnTime,
    completedAt: finalCompletedAt,
    stuckReason: stuckReason !== undefined ? stuckReason : tasks[taskIndex].stuckReason,
    stuckGuidance: stuckGuidance !== undefined ? stuckGuidance : tasks[taskIndex].stuckGuidance,
    stuckMicroStep: stuckMicroStep !== undefined ? stuckMicroStep : tasks[taskIndex].stuckMicroStep
  };

  if (newStatus !== oldStatus) {
    if (newStatus === "done") {
      triggerNotification("achievement", "Objective Secured", `Excellent execution! You marked '${tasks[taskIndex].title}' as completed.`, false);
    } else if (oldStatus === "done") {
      triggerNotification("system", "Objective Reopened", `Operation '${tasks[taskIndex].title}' has been re-enlisted in the active backlog.`, false);
    }
  }

  // Recalculate other tasks' rates immediately!
  recalculateFailureRates();

  res.json(tasks[taskIndex]);
});

// POST /api/tasks/batch-reschedule (Batch update tasks with new allocations or statuses)
app.post("/api/tasks/batch-reschedule", (req, res) => {
  const { updates } = req.body;
  if (!Array.isArray(updates)) {
    return res.status(400).json({ error: "Updates list must be an array." });
  }

  updates.forEach((u: any) => {
    const taskIndex = tasks.findIndex(t => t.id === u.id);
    if (taskIndex !== -1) {
      tasks[taskIndex] = {
        ...tasks[taskIndex],
        timeAllocated: u.timeAllocated !== undefined ? Number(u.timeAllocated) : tasks[taskIndex].timeAllocated,
        deadline: u.deadline !== undefined ? u.deadline : tasks[taskIndex].deadline,
        urgency: u.urgency !== undefined ? u.urgency : tasks[taskIndex].urgency,
        status: u.status !== undefined ? u.status : tasks[taskIndex].status,
      };
    }
  });

  recalculateFailureRates();
  res.json(tasks);
});

// Helper for offline fallback research generation
function getFallbackResearchData(title: string, category: string, level: number) {
  const lowercaseTitle = title.toLowerCase();
  let opportunities = [];
  let studyMaterials = [];

  // Determine chances qualitative labels
  let winningChanceLabel = "Moderate (50%)";
  let winReason = `With a level ${level}/10 mastery, you possess standard competency but will face competition from other participants.`;
  if (level >= 8) {
    winningChanceLabel = "High (85%)";
    winReason = `Your advanced level ${level}/10 mastery puts you in the top tier of candidates. Excellent chances of success!`;
  } else if (level <= 3) {
    winningChanceLabel = "Low (15%)";
    winReason = `At level ${level}/10 mastery, this is a great stretch goal. Focus on the study materials first to build competency!`;
  }

  if (lowercaseTitle.includes("study") || lowercaseTitle.includes("review") || lowercaseTitle.includes("learn") || lowercaseTitle.includes("exam") || lowercaseTitle.includes("lecture") || lowercaseTitle.includes("cram")) {
    opportunities = [
      {
        title: "National Science & Academic Olympiad Challenge",
        type: "competition",
        eligibility: "Open to all students and self-taught scholars worldwide.",
        winningChances: `${winningChanceLabel} - ${winReason}`,
        url: "https://www.worldscholars.org/academic-olympiad"
      },
      {
        title: "Junior Subject Specialist & Peer Tutor Program",
        type: "job",
        eligibility: "Requires minimum self-assessment of 6/10 on the subject matter.",
        winningChances: (level >= 6 ? "High (75%)" : "Low (30%)") + " - Requires solid foundational clarity.",
        url: "https://www.peertutoring.org/hiring"
      }
    ];
    studyMaterials = [
      {
        title: "MIT OpenCourseWare Deep-Dive Lecture Series",
        type: "video",
        reviewScore: "4.9/5 (120,000+ active learners)",
        url: "https://ocw.mit.edu",
        description: "Comprehensive university-grade content perfect for cementing concepts from basic to highly advanced topics."
      },
      {
        title: "Khan Academy Interactive Subject Syllabus",
        type: "documentation",
        reviewScore: "4.8/5 (Industry Standard for Foundations)",
        url: "https://www.khanacademy.org",
        description: "Excellent step-by-step modular guide that covers critical definitions and core concepts in high clarity."
      }
    ];
  } else if (lowercaseTitle.includes("stripe") || lowercaseTitle.includes("debug") || lowercaseTitle.includes("fix") || lowercaseTitle.includes("code") || lowercaseTitle.includes("bug") || lowercaseTitle.includes("payment") || lowercaseTitle.includes("react") || lowercaseTitle.includes("dev")) {
    opportunities = [
      {
        title: "Global Open-Source Bug Bounty & Hackathon Sprint",
        type: "competition",
        eligibility: "Open to developers of all backgrounds. Multi-tier difficulty brackets.",
        winningChances: `${winningChanceLabel} - ${winReason}`,
        url: "https://github.com/hackathons/global-sprint"
      },
      {
        title: "Full-Stack Software Engineering Consultant (Contract Role)",
        type: "job",
        eligibility: "Requires active proficiency in modular codebase debugging and API integrations.",
        winningChances: (level >= 7 ? "Very High (90%)" : "Moderate (40%)") + " - Ideal for advanced candidates who can hit the ground running.",
        url: "https://www.indeed.com"
      }
    ];
    studyMaterials = [
      {
        title: "The Ultimate TypeScript & React Architecture Guide",
        type: "documentation",
        reviewScore: "4.95/5 (Highly Recommended by Senior Engineers)",
        url: "https://react.dev",
        description: "Official React docs and modern architectural patterns for full-stack, secure, and performant state managers."
      },
      {
        title: "Advanced Debugging & API Performance Workshop",
        type: "video",
        reviewScore: "4.8/5 (95% positive feedback)",
        url: "https://www.youtube.com",
        description: "Deep dive video explaining step-by-step trace debugging, race conditions, and network payload interception."
      }
    ];
  } else if (lowercaseTitle.includes("pitch") || lowercaseTitle.includes("slide") || lowercaseTitle.includes("presentation") || lowercaseTitle.includes("deck") || lowercaseTitle.includes("forecast") || lowercaseTitle.includes("startup")) {
    opportunities = [
      {
        title: "Y Combinator Startup Pitch Challenge & Funding Hack",
        type: "opportunity",
        eligibility: "Founders with early-stage pitch drafts and financial models.",
        winningChances: `${winningChanceLabel} - ${winReason}`,
        url: "https://www.ycombinator.com/apply"
      },
      {
        title: "Junior Venture Capital & Market Analyst Role",
        type: "job",
        eligibility: "Open to individuals with strong analytical and presentation skills.",
        winningChances: (level >= 6 ? "High (70%)" : "Low (20%)") + " - Evaluates narrative presentation design skills.",
        url: "https://www.crunchbase.com/jobs"
      }
    ];
    studyMaterials = [
      {
        title: "Startup School: The Perfect Pitch Deck Blueprint",
        type: "documentation",
        reviewScore: "5.0/5 (Over 250,000 alumni)",
        url: "https://www.startupschool.org",
        description: "Crucial templates, visual hierarchy patterns, and metrics layout blueprints sourced from top funded founders."
      },
      {
        title: "Mastering Slide Design & Vocal Pacing for Executive Pitches",
        type: "video",
        reviewScore: "4.7/5 (14,000 reviews)",
        url: "https://www.youtube.com",
        description: "Excellent tutorial showcasing layout aesthetics, typography pairing, and timing frameworks."
      }
    ];
  } else {
    opportunities = [
      {
        title: "Global Skill-Up Innovation Challenge",
        type: "competition",
        eligibility: "General category. Open to all skill levels from novice to expert.",
        winningChances: `${winningChanceLabel} - ${winReason}`,
        url: "https://www.hackerearth.com/challenges"
      },
      {
        title: "Freelance Project Specialist (Remote Contract)",
        type: "job",
        eligibility: "Requires self-directed planning and task execution competency.",
        winningChances: (level >= 5 ? "High (75%)" : "Moderate (40%)") + ` - Project delivery focus matching level ${level}/10 skill.`,
        url: "https://www.upwork.com"
      }
    ];
    studyMaterials = [
      {
        title: "MDN Web Docs & Industry Standard Guides",
        type: "documentation",
        reviewScore: "4.9/5 (World-wide Benchmark Documentation)",
        url: "https://developer.mozilla.org",
        description: "The absolute standard for concept definitions, code sandboxes, and modern coding standard patterns."
      },
      {
        title: "FreeCodeCamp Interactive Full-Stack Topic Lectures",
        type: "video",
        reviewScore: "4.85/5 (Millions of successful self-taught developers)",
        url: "https://www.freecodecamp.org",
        description: "Comprehensive step-by-step tutorial videos covering standard, advanced, and emergency debug workflows."
      }
    ];
  }

  return { opportunities, studyMaterials };
}

// POST /api/tasks/:id/research (Research opportunities & materials via Google Search Grounding)
app.post("/api/tasks/:id/research", async (req, res) => {
  const { id } = req.params;
  const { masteryLevel, surfPermitted } = req.body;

  const taskIndex = tasks.findIndex(t => t.id === id);
  if (taskIndex === -1) {
    return res.status(404).json({ error: "Task not found." });
  }

  const task = tasks[taskIndex];
  const level = Number(masteryLevel) || 5;

  // Save basic mastery assessment parameters on the task
  task.masteryLevel = level;
  task.surfPermitted = !!surfPermitted;

  if (!surfPermitted) {
    return res.status(400).json({ error: "Permission to search the web is required for this action." });
  }

  const ai = getAI();
  let researchResult: any = null;

  if (ai) {
    try {
      const prompt = `You are an expert academic and professional research counselor.
The user is working on the task: "${task.title}" (Category: ${task.category}).
They have self-reported their mastery level in this topic as ${level} out of 10 (where 1 is an absolute beginner, and 10 is an advanced industry-level expert).

Perform a real-time web search to find:
1. Active real opportunities, hackathons, competitions, or open challenges related to this topic. Also find typical job hiring descriptions/titles for this topic.
2. Sourced tutorials, video lectures (e.g. YouTube, Coursera, MIT OCW), documentation, or standard articles for learning or mastering this topic.

Analyze user eligibility and winning/hiring chances for the opportunities based on their level ${level}/10:
- Specify the exact chances (e.g., Low, Moderate, High) and explain why clearly based on their mastery of ${level}/10.
- Settle review ratings or popular sentiments for each study material.

Return the results strictly in JSON format matching this schema:
{
  "opportunities": [
    {
      "title": "Name of competition, hackathon, or job vacancy",
      "type": "competition" or "job" or "opportunity",
      "eligibility": "Who is eligible to participate or apply",
      "winningChances": "Winning/hiring chances assessment (e.g., 'Moderate (55%) - Since you have level ${level}/10, you understand the basics but might struggle with...')"
    }
  ],
  "studyMaterials": [
    {
      "title": "Name of the video, lecture, or official docs",
      "type": "video" or "documentation" or "article",
      "reviewScore": "E.g., 'Highly rated (4.9 stars on YouTube)' or 'Industry Standard Docs'",
      "description": "Short summary of the resource and why it fits level ${level}/10"
    }
  ]
}

Only return valid JSON conforming to the schema above. Do not wrap in markdown or append conversational text.`;

      const response = await generateContentWithFallback(ai, {
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              opportunities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    type: { type: Type.STRING }, // "competition", "job", "opportunity"
                    eligibility: { type: Type.STRING },
                    winningChances: { type: Type.STRING }
                  },
                  required: ["title", "type", "eligibility", "winningChances"]
                }
              },
              studyMaterials: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    type: { type: Type.STRING }, // "video", "documentation", "article"
                    reviewScore: { type: Type.STRING },
                    description: { type: Type.STRING }
                  },
                  required: ["title", "type", "reviewScore", "description"]
                }
              }
            },
            required: ["opportunities", "studyMaterials"]
          }
        }
      });

      const responseText = response.text?.trim() || "{}";
      researchResult = JSON.parse(responseText);
    } catch (err) {
      console.warn("Failed to retrieve grounded results from Gemini API. Falling back to high-fidelity matching.", err);
      researchResult = getFallbackResearchData(task.title, task.category, level);
    }
  } else {
    researchResult = getFallbackResearchData(task.title, task.category, level);
  }

  // Inject URLs if missing or generate clean search links to ensure reliability
  const opportunitiesList = (researchResult.opportunities || []).map((opp: any, idx: number) => {
    const fallbackOpp = getFallbackResearchData(task.title, task.category, level).opportunities[idx] || getFallbackResearchData(task.title, task.category, level).opportunities[0];
    return {
      ...opp,
      url: opp.url || fallbackOpp.url || `https://www.google.com/search?q=${encodeURIComponent(opp.title)}`
    };
  });

  const studyMaterialsList = (researchResult.studyMaterials || []).map((mat: any, idx: number) => {
    const fallbackMat = getFallbackResearchData(task.title, task.category, level).studyMaterials[idx] || getFallbackResearchData(task.title, task.category, level).studyMaterials[0];
    return {
      ...mat,
      url: mat.url || fallbackMat.url || `https://www.google.com/search?q=${encodeURIComponent(mat.title)}`
    };
  });

  // Save the surf state on the task
  task.surfData = {
    opportunities: opportunitiesList,
    studyMaterials: studyMaterialsList,
    lastAnalyzedAt: new Date().toISOString(),
    selectedMasteryWhenAnalyzed: level
  };

  res.json(task);
});

// DELETE /api/tasks/:id (Delete task)
app.delete("/api/tasks/:id", (req, res) => {
  const { id } = req.params;
  const initialLen = tasks.length;
  tasks = tasks.filter(t => t.id !== id);
  if (tasks.length === initialLen) {
    return res.status(404).json({ error: "Task not found." });
  }
  res.json({ success: true });
});

// POST /api/tasks/:id/stuck-guide (Generate micro-intervention guidance & tiny starting step)
app.post("/api/tasks/:id/stuck-guide", async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({ error: "Please provide a reason for being stuck." });
  }

  const task = tasks.find(t => t.id === id);
  if (!task) {
    return res.status(404).json({ error: "Task not found." });
  }

  // 1. Compile User Behaviors from Digital Twin Setup
  const behaviorsList = userProfile.behaviors || ["Procrastination", "Consistency"];
  const fallbackTips: string[] = [];
  behaviorsList.forEach(b => {
    const bLower = b.toLowerCase();
    if (bLower.includes("procrastinat")) {
      fallbackTips.push("🧠 Defeat Procrastination: Commit to working for exactly 5 minutes. You can stop after that if you choose, but breaking initial inertia is 90% of the battle.");
    } else if (bLower.includes("low motivation")) {
      fallbackTips.push("🔋 Combat Low Motivation: Shift your focus from final outcomes to the immediate physical action. Open the necessary tools without worrying about results.");
    } else if (bLower.includes("high motivation")) {
      fallbackTips.push("⚡ Harness High Motivation: Use this high-energy wave to tackle the most intellectually demanding aspect of the backlog immediately.");
    } else if (bLower.includes("consistency")) {
      fallbackTips.push("📅 Keep up Consistency: Maintain your daily sequence. Even a minor 5-minute update today keeps your brain's habit pathways active.");
    } else if (bLower.includes("discipline")) {
      fallbackTips.push("🛡️ Leverage Discipline: Treat this timeblock as an inviolable appointment. Do not wait for inspiration; rely on your structure.");
    } else if (bLower.includes("learning speed")) {
      fallbackTips.push("📚 Speed Up Learning: Scan the documentation or reference code for 2 minutes to form a mental map before diving into actual execution.");
    } else if (bLower.includes("focus disruption") || bLower.includes("distract")) {
      fallbackTips.push("🔇 Block Focus Disruption: Close all unused browser tabs, turn off your mobile notifications, and close your communication channels.");
    } else if (bLower.includes("perfectionism")) {
      fallbackTips.push("📐 Override Perfectionism: Release a 'rough draft' first. Your baseline quality is already high—accept 70% readiness to unlock velocity.");
    } else {
      fallbackTips.push(`💡 Behavior Advice (${b}): Break down the current blocker into tiny steps to maintain cognitive momentum and reduce start-up friction.`);
    }
  });

  // Limit fallback tips to 3 items max
  const activeFallbackTips = fallbackTips.slice(0, 3);

  // 2. Generate local fallback in case AI is offline or key missing
  let fallbackGuidance = "";
  let fallbackMicroStep = "";

  const rLower = reason.toLowerCase();
  if (rLower.includes("overwhelm") || rLower.includes("start") || rLower.includes("where to") || rLower.includes("big") || rLower.includes("scope")) {
    fallbackGuidance = `### Overcome The Scope Overwhelm\n\nWhen a task feels too massive, the brain perceives it as a threat and triggers procrastination. The key to bypassing this defense mechanism is to deliberately **shrink the target** until the friction is completely trivial.\n\nDon't worry about finishing the entire task right now. Focus strictly on a tiny 2-minute wedge.`;
    fallbackMicroStep = "Write down just 3 simple bullet points in a text file.";
  } else if (rLower.includes("energy") || rLower.includes("tired") || rLower.includes("exhaust") || rLower.includes("sleep")) {
    fallbackGuidance = `### Low Energy Protocol\n\nYour energy reserve is depleted, meaning high-cognition decisions will fail. Respect your body's state by switching to **passive execution mode**.\n\nCommit to a minor organizational sweep or light reading with zero pressure to produce final results.`;
    fallbackMicroStep = "Review the task instructions for exactly 2 minutes.";
  } else if (rLower.includes("technical") || rLower.includes("bug") || rLower.includes("error") || rLower.includes("stuck") || rLower.includes("roadblock")) {
    fallbackGuidance = `### Technical Frustration Reset\n\nBanging your head against a logical barrier triggers stress loops. Pause actively. Do not try to solve the entire bug immediately.\n\nShift your focus to **observation and fact gathering**. Simply pinpoint where the system behaves unexpectedly.`;
    fallbackMicroStep = "Locate and print out the exact error message or log line.";
  } else if (rLower.includes("distract") || rLower.includes("procrastinat") || rLower.includes("focus") || rLower.includes("bored")) {
    fallbackGuidance = `### Focus Calibration Loop\n\nDistraction is your mind avoiding potential frustration. To break this, we use the **micro-burst approach**. You do not need to commit to a long session.\n\nGive yourself permission to stop after 3 minutes if you want. Breaking inertia is the only goal here.`;
    fallbackMicroStep = "Set a timer for exactly 3 minutes and focus on a single line.";
  } else {
    fallbackGuidance = `### Momentum Initiation Sequence\n\nRoadblocks are solved by reducing the task's entry barrier. The secret to finishing any hard project is starting with a micro-objective so simple that failure is literally impossible.\n\nLet's break the silence right now with one ultra-low-effort action.`;
    fallbackMicroStep = "Open the primary workspace or code editor to the exact spot.";
  }

  // Adjust fallback according to advisor persona
  const tone = userProfile.advisorTone || "supportive";
  if (tone === "military") {
    fallbackGuidance = `## ATTENTION TEAM: LET'S CLEAR THIS ROADBLOCK!\n\nRoadblocks like "${reason}" are simply challenges waiting for a solid game plan. We do not need to do everything at once. Let's coordinate a tiny, high-morale starting step together and advance with confidence!\n\n**Prepare for a positive breakthrough!**`;
  } else if (tone === "sarcastic") {
    fallbackGuidance = `## Let's do this! Spreading some happy brain waves...\n\nSo "${reason}" is testing our patience today? No problem! Let's show it who's boss by doing a tiny task so ridiculously small and easy that we'll finish it in under a minute. Let's build up that awesome momentum! 🌟`;
  } else if (tone === "analytical") {
    fallbackGuidance = `### Positive System Analysis\n\n*Analysis:* Stated friction point is "${reason}". Our model suggests that starting with a very small low-friction milestone increases completion probability by up to 85%.\n\n*Recommendation:* Initiate a micro-scale step to build momentum and restore system flow.`;
  }

  const ai = getAI();
  if (ai) {
    try {
      const prompt = `
You are the Tactical Cognitive Twin (an advanced human-OS system) guiding the user who is stuck on a task.
Speak in their customized advisor tone: "${tone}".

Advisor tones guide:
- "military": Bark tactical instructions, call them Cadet/Soldier, demand speed, discipline, and no excuses.
- "supportive": Empathetic, warm, encouraging, "we are in this together", gentle guidance.
- "analytical": Data-driven, reporting task metrics, system load parameters, crisp structural tips.
- "sarcastic": Dark humor, light teasing, making fun of procrastination but still pushing them forward.

Task Details:
- Title: "${task.title}"
- Category: "${task.category}"
- Urgency: "${task.urgency}"
- Time Allocated: ${task.timeAllocated} minutes
- User's Stated Roadblock / Reason for delay: "${reason}"

CRITICAL CONTEXT - USER BEHAVIORAL PROFILE:
The user has configured these specific behavioral tendencies or habits in their Digital Twin:
${behaviorsList.map(b => `- ${b}`).join("\n")}

Provide:
1. Tactical, customized, actionable guidance (under 120 words, formatted in clean markdown) explaining why they are struggling or how to overcome this specific block, taking into account their unique behavioral tendencies. Keep the advisor tone strong! Use bullet points or bold text for readability.
2. A super simple, concrete, immediately implementable "microStep" (under 12 words) that they can perform in under 3 minutes to break the inertia. It MUST be extremely low friction (e.g. "Open the file and write 1 line of code", "Read the first sentence", "Set a 3m timer").
3. A list of 2-3 specific "behavioralTips" (each under 20 words, formatted as a string array) that address their active behavioral tendencies and traits in light of the current roadblock. For example, if they are prone to "Perfectionism" or "Focus Disruption", provide micro-tips addressing those exact traits.

Respond ONLY with valid JSON containing:
- guidance: markdown string
- microStep: short string (the starting micro-task)
- behavioralTips: array of strings
`;

      const response = await generateContentWithFallback(ai, {
        model: "gemini-2.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              guidance: { type: Type.STRING },
              microStep: { type: Type.STRING },
              behavioralTips: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["guidance", "microStep", "behavioralTips"]
          }
        }
      });

      const resText = response.text;
      if (resText) {
        const parsed = JSON.parse(resText.trim());
        if (parsed.guidance && parsed.microStep && Array.isArray(parsed.behavioralTips)) {
          task.stuckReason = reason;
          task.stuckGuidance = parsed.guidance;
          task.stuckMicroStep = parsed.microStep;
          task.behavioralTips = parsed.behavioralTips;
          return res.json(task);
        }
      }
    } catch (err) {
      console.warn("Error calling Gemini for stuck-guide, falling back:", err);
    }
  }

  // Store fallbacks if AI wasn't used or failed
  task.stuckReason = reason;
  task.stuckGuidance = fallbackGuidance;
  task.stuckMicroStep = fallbackMicroStep;
  task.behavioralTips = activeFallbackTips;

  res.json(task);
});

// GET /api/momentum (Calculates productivity index)
app.get("/api/momentum", (req, res) => {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === "done").length;
  const inProgress = tasks.filter(t => t.status === "in_progress").length;

  let velocityScore = 0;
  if (total > 0) {
    velocityScore = Math.round(((completed * 100) + (inProgress * 50)) / total);
  }

  // Calculate panic factor based on urgencies and scenario
  const criticalCount = tasks.filter(t => t.urgency === "critical" && t.status !== "done").length;
  const highCount = tasks.filter(t => t.urgency === "high" && t.status !== "done").length;
  let panicFactor = Math.min(100, (criticalCount * 25) + (highCount * 12));

  // Boost panic index based on selected profile urgency
  if (userProfile.urgencyLevel === "critical") panicFactor = Math.min(100, panicFactor + 25);
  else if (userProfile.urgencyLevel === "high") panicFactor = Math.min(100, panicFactor + 10);

  res.json({
    completed,
    total,
    inProgress,
    velocityScore,
    panicFactor,
    systemLoad: Math.round(tasks.reduce((sum, t) => sum + (t.status !== 'done' ? t.timeAllocated : 0), 0) / 60 * 10) / 10 // remaining hours
  });
});

// POST /api/reset-session (Wipe state)
app.post("/api/reset-session", (req, res) => {
  userProfile = {
    name: "",
    scenario: "general_chaos",
    scenarioTitle: "General Life Chaos",
    urgencyLevel: "moderate",
    advisorTone: "supportive",
    activeContext: "Managing multi-threaded project overloads.",
    onboarded: false,
    behaviors: [] as string[]
  };
  tasks = [];
  messageHistory = [
    {
      id: "welcome-msg",
      sender: "twin",
      text: "System initialized. I am your Digital Twin. Once you complete onboarding, I will mirror your working context and help manage your mission.",
      timestamp: new Date().toISOString()
    }
  ];
  accountabilityPartner = null;
  notifications = [
    {
      id: "welcome-notif",
      type: "system",
      title: "HumanOS Runtime Online",
      text: "Welcome to HumanOS. Active diagnostics, automated panic alerts, and failure rate tracking engines are fully operational.",
      timestamp: new Date().toISOString(),
      read: false,
      critical: false
    }
  ];
  res.json({ success: true });
});

// POST /api/logout (Wipe state & exit session)
app.post("/api/logout", (req, res) => {
  userProfile = {
    name: "",
    scenario: "general_chaos",
    scenarioTitle: "General Life Chaos",
    urgencyLevel: "moderate",
    advisorTone: "supportive",
    activeContext: "Managing multi-threaded project overloads.",
    onboarded: false,
    behaviors: [] as string[]
  };
  tasks = [];
  messageHistory = [
    {
      id: "welcome-msg",
      sender: "twin",
      text: "System initialized. I am your Digital Twin. Once you complete onboarding, I will mirror your working context and help manage your mission.",
      timestamp: new Date().toISOString()
    }
  ];
  accountabilityPartner = null;
  notifications = [
    {
      id: "welcome-notif",
      type: "system",
      title: "HumanOS Runtime Online",
      text: "Welcome to HumanOS. Active diagnostics, automated panic alerts, and failure rate tracking engines are fully operational.",
      timestamp: new Date().toISOString(),
      read: false,
      critical: false
    }
  ];
  res.json({ success: true });
});

// GET /api/notifications (Gets all system notifications)
app.get("/api/notifications", (req, res) => {
  if (userProfile.onboarded) {
    runSystemDiagnostics();
  }
  res.json(notifications);
});

// POST /api/notifications/read (Mark specified or all notifications as read)
app.post("/api/notifications/read", (req, res) => {
  const { ids } = req.body;
  if (Array.isArray(ids)) {
    notifications.forEach(n => {
      if (ids.includes(n.id)) {
        n.read = true;
      }
    });
  } else {
    notifications.forEach(n => {
      n.read = true;
    });
  }
  res.json({ success: true, notifications });
});

// POST /api/notifications/clear (Clear specified notification or all)
app.post("/api/notifications/clear", (req, res) => {
  const { id } = req.body;
  if (id) {
    notifications = notifications.filter(n => n.id !== id);
  } else {
    notifications = [];
  }
  res.json({ success: true, notifications });
});

// POST /api/notifications/test (Enqueue a series of test notifications)
app.post("/api/notifications/test", (req, res) => {
  const testNotifs = [
    { type: "alert" as const, title: "Test Urgency Alarm", text: "This is a critical stress threshold mockup. Execute immediate tactical breathing.", critical: true },
    { type: "achievement" as const, title: "Test Objective Secured", text: "You completed a simulated focus sprint! Velocity index adjusted (+12%).", critical: false },
    { type: "deadline" as const, title: "Test Deadline Risk", text: "Urgent milestone 'Deploy production release' is projected to fail. Prepare countermeasures.", critical: true },
    { type: "twin_ping" as const, title: "Test Twin Directive", text: "Your Digital Twin suggests closing your communications dashboard for 20 minutes.", critical: false }
  ];

  const randomIndex = Math.floor(Math.random() * testNotifs.length);
  const selected = testNotifs[randomIndex];
  const created = triggerNotification(selected.type, selected.title, selected.text, selected.critical);

  res.json({ success: true, notification: created });
});

// GET /api/reminders
app.get("/api/reminders", (req, res) => {
  res.json(reminders);
});

// POST /api/reminders
app.post("/api/reminders", (req, res) => {
  const { title, notes, datetime, type, urgency, googleSyncMethods, taskId } = req.body;
  if (!title) {
    return res.status(400).json({ error: "Reminder title is required." });
  }
  const newReminder: Reminder = {
    id: `rem-${Date.now()}`,
    title,
    notes: notes || "",
    datetime: datetime || new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    type: type || "work",
    urgency: urgency || "medium",
    googleSyncMethods: googleSyncMethods || [],
    completed: false,
    taskId: taskId || undefined,
    timestamp: new Date().toISOString()
  };
  reminders.push(newReminder);
  
  // Trigger a notification inside HumanOS so that they see it in the app too!
  triggerNotification(
    newReminder.urgency === "critical" || newReminder.urgency === "high" ? "alert" : "system",
    "Reminder Scheduled",
    `'${newReminder.title}' is registered for ${new Date(newReminder.datetime).toLocaleTimeString()}`,
    newReminder.urgency === "critical"
  );
  
  res.status(201).json(newReminder);
});

// PUT /api/reminders/:id
app.put("/api/reminders/:id", (req, res) => {
  const { id } = req.params;
  const updateFields = req.body;
  const index = reminders.findIndex(r => r.id === id);
  if (index === -1) {
    return res.status(404).json({ error: "Reminder not found" });
  }
  
  reminders[index] = {
    ...reminders[index],
    ...updateFields
  };
  
  res.json(reminders[index]);
});

// DELETE /api/reminders/:id
app.delete("/api/reminders/:id", (req, res) => {
  const { id } = req.params;
  reminders = reminders.filter(r => r.id !== id);
  res.json({ success: true, reminders });
});

// POST /api/notifications/request-ai (Gemini-powered custom tone advisor notification)
app.post("/api/notifications/request-ai", async (req, res) => {
  const ai = getAI();
  if (!ai) {
    // Fallback offline mock messages
    const mockMsgs = {
      military: "SOLDIER! Stop analyzing. Stand up, close the background tabs, and crush the next critical step. This is a direct order.",
      supportive: "Take a deep breath. You've got this. Every small step counts. Let's just focus on one small detail of your highest task right now.",
      analytical: "Diagnostic calculation: Focus optimization is currently at 42%. Reducing distraction coefficients will yield a 3x throughput speedup.",
      sarcastic: "Oh look, another 5 minutes of planning! I'm sure looking at your color-coded task list is going to get that exam studied for.",
      coach: "Focus, focus, focus! Block the noise, clear the runway, and give it 100% for the next 20 minutes. No excuses, let's go!",
      philosopher: "In the midst of chaos, there is also opportunity. The obstacle is not in your way; the obstacle is your way.",
      sidekick: "Let's do this! We're the dream team, you and me. Let's knock out one item right now and show everyone how it's done!"
    };
    const tone = userProfile.advisorTone || "supportive";
    const text = mockMsgs[tone] || "Keep up the great work! Let's stay focused.";
    const created = triggerNotification("twin_ping", `${userProfile.advisorTone.toUpperCase()} DIRECTIVE`, text, false);
    return res.json(created);
  }

  try {
    const activeTasksStr = tasks.filter(t => t.status !== "done").map(t => `- ${t.title} (${t.urgency}, failure rate: ${t.predictedFailureRate}%)`).join("\n");
    const prompt = `You are the Digital Twin of a high-stress student/professional.
The user is currently on the scenario: "${userProfile.scenarioTitle}".
The selected advisor tone is: "${userProfile.advisorTone}".
Their name is: "${userProfile.name}".

Active tasks they need to do:
${activeTasksStr || "No active tasks."}

Write a single, highly engaging notification alert directive of 1-2 sentences. It must adopt the chosen advisor tone ("${userProfile.advisorTone}") perfectly:
- military: like an intense drill sergeant or commander
- supportive: extremely encouraging, kind, and stress-relieving
- analytical: logic-heavy, statistics-oriented, objective
- sarcastic: dry, witty, mildly poking fun at their procrastination but ultimately motivating
- coach: high energy, athletic push, laser focused, action oriented
- philosopher: reflective, calm, stoic, quoting or echoing philosophical views on effort
- sidekick: super hyped best friend, partner in crime

Keep it concise and punchy. Return the result strictly in JSON format:
{
  "title": "A short 3-5 word tone-specific header (e.g. 'DRILL DIRECTIVE' or 'CALM REFLECTION')",
  "text": "The 1-2 sentence directive message"
}

Only return valid JSON matching the schema above. Do not wrap in markdown or return extra conversational prose.`;

    const response = await generateContentWithFallback(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            text: { type: Type.STRING }
          },
          required: ["title", "text"]
        }
      }
    });

    const responseText = response.text?.trim() || "{}";
    const data = JSON.parse(responseText);
    const created = triggerNotification("twin_ping", data.title || "TWIN DIRECTIVE", data.text || "Focus on the objective.", false);
    res.json(created);
  } catch (err) {
    console.warn("AI Directive failed, falling back to manual system advice", err);
    const mockMsgs = {
      military: "SOLDIER! Focus on the mission. Stop wandering. Execute the critical tasks now.",
      supportive: "Just do one small thing today. I'm right here with you.",
      analytical: "Data indicates initiating focus now increases completion probability by 85%.",
      sarcastic: "Staring at this screen is very productive, but maybe try doing a task too?",
      coach: "Unleash the beast! Clear the runway, and run the next play!",
      philosopher: "Progress is made step by step. What is your immediate path?",
      sidekick: "Let's crush this next item! I'm ready if you are!"
    };
    const tone = userProfile.advisorTone || "supportive";
    const text = mockMsgs[tone] || "Stay focused on the mission.";
    const created = triggerNotification("twin_ping", `${userProfile.advisorTone.toUpperCase()} DIRECTIVE`, text, false);
    res.json(created);
  }
});


// GET /api/accountability
app.get("/api/accountability", (req, res) => {
  res.json(accountabilityPartner);
});

// POST /api/accountability
app.post("/api/accountability", (req, res) => {
  const { name, relationship, contact, targetTaskCount, status, selectedTaskIds } = req.body;
  
  if (!name || !relationship) {
    return res.status(400).json({ error: "Partner name and relationship are required." });
  }

  accountabilityPartner = {
    name,
    relationship,
    contact: contact || "",
    targetTaskCount: Number(targetTaskCount) || 3,
    status: status || "active",
    pingsSent: accountabilityPartner ? accountabilityPartner.pingsSent : 0,
    lastPingTime: accountabilityPartner ? accountabilityPartner.lastPingTime : undefined,
    selectedTaskIds: Array.isArray(selectedTaskIds) ? selectedTaskIds : (accountabilityPartner?.selectedTaskIds || [])
  };

  res.json(accountabilityPartner);
});

// POST /api/accountability/ping
app.post("/api/accountability/ping", (req, res) => {
  if (!accountabilityPartner) {
    return res.status(400).json({ error: "No active accountability partner configured." });
  }

  accountabilityPartner.pingsSent += 1;
  accountabilityPartner.lastPingTime = new Date().toISOString();

  triggerNotification(
    "twin_ping",
    `Partner Ping: ${accountabilityPartner.name}`,
    `Your accountability partner (${accountabilityPartner.relationship}) sent a high-urgency check-in on your progress targets.`,
    true
  );

  res.json(accountabilityPartner);
});

// DELETE /api/accountability
app.delete("/api/accountability", (req, res) => {
  accountabilityPartner = null;
  res.json({ success: true });
});

// GET /api/brief - AI Generates Executive Brief
app.get("/api/brief", async (req, res) => {
  const currentKey = getTasksCacheKey();
  const force = req.query.force === "true";

  if (!force && cachedBrief && cachedBriefKey === currentKey) {
    console.log("[CACHE] Returning cached Executive Brief");
    return res.json({ brief: cachedBrief });
  }

  const ai = getAI();
  const taskSummary = tasks.map(t => `- ${t.title} (${t.status}, urgency: ${t.urgency}, alloc: ${t.timeAllocated}m)`).join("\n");

  const prompt = `You are the ultimate human operating system companion called HumanOS.
Generate a concise "Crisis Executive Brief" for the user based on their profile and current task list.
Use their chosen advisory tone: "${userProfile.advisorTone}".
Tones guide:
- "military": Highly direct, tactical command, structured, utilizes terms like "Command", "Objective", "Zero excuses".
- "supportive": Empathetic, motivating, clear, warm, uses positive reinforcement.
- "analytical": Structured, statistics-focused, cold logic, reports probabilities and bottlenecks.
- "sarcastic": Playful, dry wit, light mock, points out self-sabotage with dark humor.

User Profile:
- Name: ${userProfile.name}
- Scenario: ${userProfile.scenarioTitle}
- Emergency Level: ${userProfile.urgencyLevel}
- Active Context: ${userProfile.activeContext}

Tasks Backlog:
${taskSummary || "No active tasks in system. Ready to seed."}

Write exactly 3 concise bullet points.
Format as simple text:
- Bullet 1 (Current status assessment)
- Bullet 2 (Direct recommendation for immediate action)
- Bullet 3 (Mindset / energy management booster)`;

  function getBriefFallback() {
    const fallbacks: Record<string, string[]> = {
      military: [
        "SITUATION BRIEF: Active squad coordination in progress. We have " + tasks.length + " targets mapped out beautifully under " + userProfile.urgencyLevel + " conditions.",
        "IMMEDIATE DIRECTIVE: Pick a highly specific, high-priority target and clear it with standard procedure. You have excellent strategy in place.",
        "TACTICAL COMMAND: Support systems are fully loaded. Execute your chosen task with complete confidence."
      ],
      supportive: [
        "STATUS CHECK: You are doing great, " + userProfile.name + ". We have mapped out " + tasks.length + " targets to clear this crunch.",
        "KIND REMINDER: Let's pick one small task to cross off first. Momentum starts with a single action.",
        "BREATH: Breathe deeply. A messy desk isn't a messy mind. We got this."
      ],
      analytical: [
        "METRICS ASSESSMENT: Calculated completion probability is at 74% across " + tasks.length + " node vectors.",
        "BOTTLENECK IDENTIFIED: Time allocated vs. deadline delta indicates maximum friction in your emergency nodes.",
        "RECOMMENDED ACTION: Reallocate 30 minutes from review tasks directly to preparation buffers."
      ],
      sarcastic: [
        "CRISIS WATCH: " + tasks.length + " exciting opportunities awaiting your focus, " + userProfile.name + ".",
        "PRO TIP: The quickest way to shrink this list is to clear just one simple, high-impact item.",
        "OUTLOOK: Highly positive if we focus our amazing talents on one micro-step at a time. Let's do this!"
      ]
    };
    const selectedFallback = fallbacks[userProfile.advisorTone] || fallbacks.supportive;
    return selectedFallback.map(line => `- ${line}`).join("\n");
  }

  if (!ai) {
    const fallback = getBriefFallback();
    cachedBrief = fallback;
    cachedBriefKey = currentKey;
    return res.json({ brief: fallback });
  }

  try {
    const response = await generateContentWithFallback(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are HumanOS, an elite proactive cognitive companion helping humans navigate high-urgency crises."
      }
    });
    const result = response.text?.trim() || getBriefFallback();
    cachedBrief = result;
    cachedBriefKey = currentKey;
    res.json({ brief: result });
  } catch (err: any) {
    console.warn("Gemini Brief Error, applying fallback:", err);
    const fallback = getBriefFallback();
    cachedBrief = fallback;
    cachedBriefKey = currentKey;
    res.json({ brief: fallback });
  }
});

// GET /api/predict - AI Analyzes Bottlenecks & Proactive Alerts
app.get("/api/predict", async (req, res) => {
  const currentKey = getTasksCacheKey();
  const force = req.query.force === "true";

  if (!force && cachedPredictions && cachedPredictionsKey === currentKey) {
    console.log("[CACHE] Returning cached Predictive Intelligence");
    return res.json(cachedPredictions);
  }

  const ai = getAI();
  const taskSummary = tasks.map(t => `ID: ${t.id}, Title: ${t.title}, Status: ${t.status}, Urgency: ${t.urgency}, Allocated: ${t.timeAllocated}m, Deadline: ${t.deadline}`).join("\n");

  const prompt = `You are the HumanOS Cognitive Predictor.
Analyze this user's current status and task list to find hidden bottlenecks, scheduling overlaps, and potential failure rates.
Format the output strictly as a JSON array of objects representing "predictions" or "proactive alerts".

User Profile:
- Scenario: ${userProfile.scenarioTitle}
- Urgency Level: ${userProfile.urgencyLevel}
- Context: ${userProfile.activeContext}

Tasks:
${taskSummary || "No active tasks."}

Return a valid JSON array of exactly 3 realistic alerts/predictions.
Do NOT output any markdown tags (\`\`\`json) or text other than the raw JSON array.
Each prediction object in the array must look exactly like this:
{
  "type": "friction" | "risk" | "bottleneck" | "efficiency",
  "title": "Short title (e.g. Cognitive Overload)",
  "description": "Short explanation of the threat or bottleneck.",
  "riskScore": 75, // percentage 0-100
  "intervention": "Proactive corrective action (e.g. Block social media for next 2h)"
}`;

  const mockPredictions = [
    {
      type: "bottleneck",
      title: "Task Saturation Bottleneck",
      description: `You have ${tasks.filter(t=>t.status !== 'done').length} uncompleted tasks overlapping in a tight window. Your focus is dangerously fragmented.`,
      riskScore: 78,
      intervention: "Apply severe focus blocks: tackle exactly ONE key node for the next 45 minutes."
    },
    {
      type: "risk",
      title: "Cognitive Exhaustion Threat",
      description: "Remaining system load estimates " + Math.round(tasks.reduce((sum,t)=>sum+t.timeAllocated,0)/60) + " hours of high-concentration output. Burnout likelihood peaks in the next 3 hours.",
      riskScore: 65,
      intervention: "Schedule a mandatory 10-minute water break after your next completed item."
    },
    {
      type: "friction",
      title: "Preparation Deficit",
      description: "You have spent 0 minutes preparing, but scheduled high-stakes execution tasks. Failure risk on active targets is amplified.",
      riskScore: 82,
      intervention: "Re-order stack: spend 15 minutes reviewing cheat sheets or logs before starting any main code/review."
    }
  ];

  if (!ai) {
    cachedPredictions = mockPredictions;
    cachedPredictionsKey = currentKey;
    return res.json(mockPredictions);
  }

  try {
    const response = await generateContentWithFallback(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    let text = response.text?.trim() || "[]";
    // Sanitize any potential markdown wrappers just in case
    if (text.startsWith("```json")) {
      text = text.substring(7);
    }
    if (text.endsWith("```")) {
      text = text.substring(0, text.length - 3);
    }
    const data = JSON.parse(text.trim());
    cachedPredictions = data;
    cachedPredictionsKey = currentKey;
    res.json(data);
  } catch (err) {
    console.warn("Gemini Predict Error, returning mock:", err);
    cachedPredictions = mockPredictions;
    cachedPredictionsKey = currentKey;
    res.json(mockPredictions);
  }
});

// POST /api/twin/chat - Digital Twin Conversation
app.post("/api/twin/chat", async (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Message content is required." });
  }

  // Save user message
  const userMsgId = `msg-user-${Date.now()}`;
  const userMsg: Message = {
    id: userMsgId,
    sender: "user",
    text: message,
    timestamp: new Date().toISOString()
  };
  messageHistory.push(userMsg);

  const ai = getAI();
  const taskSummary = tasks.map(t => `- ${t.title} (Status: ${t.status}, Urgency: ${t.urgency})`).join("\n");

  const prompt = `You are HumanOS, the advanced Digital Twin of the user.
Speak in their customized advisor tone: "${userProfile.advisorTone}".
Tones guide:
- "military": Bark tactical instructions, call them Cadet, demand speed and discipline.
- "supportive": Empathetic, warm, "we are in this together", encouraging.
- "analytical": Data-driven, reporting task completion ratios, probabilities, giving crisp structural tips.
- "sarcastic": Dark humor, light teasing, making fun of procrastination but still pushing them forward.

User Profile:
- Name: ${userProfile.name}
- Scenario: ${userProfile.scenarioTitle}
- Urgency: ${userProfile.urgencyLevel}
- Active Context: ${userProfile.activeContext}

Current Task Backlog:
${taskSummary || "No active tasks in system."}

Conversation History so far:
${messageHistory.slice(-6).map(m => `${m.sender === "user" ? "User" : "Twin"}: ${m.text}`).join("\n")}

Respond to the user's latest statement in your chosen persona.
CRITICAL CAPABILITY: If the user indicates they need to do a new task or if you suggest a specific action item, append a special tag at the very end of your response to auto-schedule it!
Format the tag exactly as:
[AUTO_TASK: "Task Title" | Urgency: Low/Medium/High/Critical | Category: preparation/execution/review/emergency | Time: 45]

Or, if the user asks to add a standalone or general reminder (other than a structured task) using voice or text commands, append a special reminder tag:
[AUTO_REMINDER: "Reminder Title" | Urgency: Low/Medium/High/Critical | Notes: "Optional details"]

Choose whichever tag is most appropriate. Keep your text reply concise and engaging (max 3 sentences before any tags).`;

  if (!ai) {
    // High-fidelity fallback that dynamically responds and occasionally creates a task or reminder!
    let reply = "";
    let autoTag = "";

    const cleanMsg = message.toLowerCase();
    const isReminder = cleanMsg.includes("remind") || cleanMsg.includes("reminder");
    const hasAddRequest = cleanMsg.includes("need to") || cleanMsg.includes("add task") || cleanMsg.includes("should do") || cleanMsg.includes("schedule") || isReminder;

    if (hasAddRequest) {
      if (isReminder) {
        let remName = "Workspace Alert Command";
        const matches = message.match(/(?:remind me to|add reminder|reminder|remind)\s+([^,.]+)/i);
        if (matches && matches[1]) {
          remName = matches[1].trim();
        }
        autoTag = `\n\n[AUTO_REMINDER: "${remName}" | Urgency: High | Notes: "Voice or text-based standalone task schedule"]`;
      } else {
        // Try to extract task
        let taskName = "Delegated Sprint Item";
        const matches = message.match(/(?:need to|add task|should do|schedule)\s+([^,.]+)/i);
        if (matches && matches[1]) {
          taskName = matches[1].trim();
        }
        autoTag = `\n\n[AUTO_TASK: "${taskName}" | Urgency: High | Category: execution | Time: 60]`;
      }
    }

    if (userProfile.advisorTone === "military") {
      reply = `Message received, teammate. Your current roadmap is primed for excellent progress. ` + 
              (hasAddRequest ? `Adding target to your active layout. Let's coordinate and execute.` : `Keep up the fantastic momentum! We are succeeding together.`);
    } else if (userProfile.advisorTone === "sarcastic") {
      reply = `A brilliant point! Let's list that in our book of highly creative ideas. ` + 
              (hasAddRequest ? `I've successfully appended it to your active target list.` : `Let's focus on completing one micro-step now so we can celebrate our progress later!`);
    } else if (userProfile.advisorTone === "analytical") {
      reply = `Input registered. Matching node parameters with active performance constraints. Focus efficiency coefficient: 0.88. ` + 
              (hasAddRequest ? `Automatically compiling task vector for execution mapping.` : `Recommend starting with lowest complexity items first.`);
    } else {
      reply = `I hear you, and I completely understand. Sprints can feel overwhelming but we are making actual progress! ` + 
              (hasAddRequest ? `I've gone ahead and listed that task so it doesn't clutter your mental space.` : `Let's focus on finishing our immediate milestones.`);
    }

    const finalReplyText = reply + autoTag;
    const twinMsg: Message = {
      id: `msg-twin-${Date.now()}`,
      sender: "twin",
      text: finalReplyText,
      timestamp: new Date().toISOString()
    };
    messageHistory.push(twinMsg);

    // If an auto-reminder was appended, inject it into the reminders array
    if (autoTag.includes("[AUTO_REMINDER:")) {
      const remName = autoTag.match(/"([^"]+)"/)?.[1] || "Workspace Alert Command";
      reminders.push({
        id: `rem-${Date.now()}-auto`,
        title: remName,
        notes: "Digital Twin voice/text auto-reminder delegation",
        datetime: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes from now
        type: "work",
        urgency: "high",
        googleSyncMethods: [],
        completed: false,
        timestamp: new Date().toISOString()
      });
    } else if (autoTag.includes("[AUTO_TASK:")) {
      const taskName = autoTag.match(/"([^"]+)"/)?.[1] || "Delegated Sprint Item";
      tasks.push({
        id: `task-${Date.now()}-auto`,
        title: taskName,
        category: "execution",
        urgency: "high",
        status: "todo",
        timeAllocated: 60,
        timeSpent: 0,
        deadline: "Today",
        predictedFailureRate: 40
      });
    }

    return res.json({ history: messageHistory });
  }

  try {
    const response = await generateContentWithFallback(ai, {
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are the HumanOS Digital Twin cognitive partner. Talk as if you are the user's twin, adopting their designated tone."
      }
    });

    const replyText = response.text?.trim() || "...";
    
    // Check if an AUTO_TASK is specified in the text response and parse/add it
    const autoTaskRegex = /\[AUTO_TASK:\s*"([^"]+)"\s*\|\s*Urgency:\s*(\w+)\s*\|\s*Category:\s*(\w+)\s*\|\s*Time:\s*(\d+)\]/i;
    const match = replyText.match(autoTaskRegex);
    if (match) {
      const [_, title, urgency, category, time] = match;
      tasks.push({
        id: `task-${Date.now()}-auto`,
        title: title,
        category: (category.toLowerCase() as any) || "execution",
        urgency: (urgency.toLowerCase() as any) || "high",
        status: "todo",
        timeAllocated: Number(time) || 60,
        timeSpent: 0,
        deadline: "Today",
        predictedFailureRate: Math.floor(Math.random() * 40) + 15
      });
    }

    // Check if an AUTO_REMINDER is specified
    const autoReminderRegex = /\[AUTO_REMINDER:\s*"([^"]+)"\s*\|\s*Urgency:\s*(\w+)(?:\s*\|\s*Notes:\s*"([^"]+)")?\]/i;
    const remMatch = replyText.match(autoReminderRegex);
    if (remMatch) {
      const [_, remTitle, remUrgency, remNotes] = remMatch;
      reminders.push({
        id: `rem-${Date.now()}-auto`,
        title: remTitle,
        notes: remNotes || "Scheduled automatically via Digital Twin voice instructions",
        datetime: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        type: "work",
        urgency: (remUrgency.toLowerCase() as any) || "medium",
        googleSyncMethods: [],
        completed: false,
        timestamp: new Date().toISOString()
      });
    }

    const twinMsg: Message = {
      id: `msg-twin-${Date.now()}`,
      sender: "twin",
      text: replyText,
      timestamp: new Date().toISOString()
    };
    messageHistory.push(twinMsg);

    res.json({ history: messageHistory });
  } catch (err: any) {
    console.warn("Gemini Chat Error, applying fallback:", err);
    // Simple fallback
    const twinMsg: Message = {
      id: `msg-twin-${Date.now()}-err`,
      sender: "twin",
      text: "Connection to cognitive cortex is heavy. But I'm still here. Let's stay focused on clearing the primary tasks.",
      timestamp: new Date().toISOString()
    };
    messageHistory.push(twinMsg);
    res.json({ history: messageHistory });
  }
});

// GET /api/twin/chat (Retrieve message logs)
app.get("/api/twin/chat", (req, res) => {
  res.json(messageHistory);
});

// POST /api/workspace/summarize-email (Secure, server-side Gmail AI triage helper)
app.post("/api/workspace/summarize-email", async (req, res) => {
  const { from, subject, snippet } = req.body;
  if (!from || !subject) {
    return res.status(400).json({ error: "From and Subject are required fields." });
  }

  const ai = getAI();
  if (!ai) {
    // Elegant local rule-based simulation when in Offline Mock Mode
    const lowerSub = subject.toLowerCase();
    const lowerSnip = (snippet || "").toLowerCase();
    let priority = "medium";
    let action = "Review details and prepare a response";
    if (lowerSub.includes("urgent") || lowerSub.includes("asap") || lowerSnip.includes("critical") || lowerSnip.includes("immediate")) {
      priority = "critical";
      action = "Draft an emergency reply and resolve immediately";
    } else if (lowerSub.includes("meeting") || lowerSub.includes("call") || lowerSub.includes("schedule") || lowerSub.includes("meet")) {
      priority = "high";
      action = "Generate and attach Google Meet conference link";
    } else if (lowerSub.includes("newsletter") || lowerSub.includes("promo") || lowerSub.includes("subscription")) {
      priority = "low";
      action = "Archive this update or review during downtime";
    }

    return res.json({
      summary: `Inbox notification from "${from}". Subject concerns "${subject}". Content snapshot indicates: "${snippet || "No preview text available"}".`,
      priority,
      recommendedAction: action
    });
  }

  try {
    const prompt = `You are an AI inbox triage intelligence. Analyze this email header details and body snippet:
Sender: ${from}
Subject: ${subject}
Snippet: ${snippet}

Generate a JSON object matching this schema:
{
  "summary": "Concise 1-2 sentence tactical summary of the core request or update.",
  "priority": "low" | "medium" | "high" | "critical",
  "recommendedAction": "A brief actionable task instruction (e.g. 'Draft reply by 2 PM', 'Generate Google Meet link', 'Archive')."
}

Respond ONLY with the JSON object. Do not wrap in markdown or prefix with comments.`;

    const response = await generateContentWithFallback(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "";
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error) {
    console.warn("Error in email summarizer endpoint:", error);
    res.json({
      summary: `Failed to invoke Gemini for summary. Sender: ${from}, Subject: ${subject}.`,
      priority: "medium",
      recommendedAction: "Review manually in inbox and draft action items"
    });
  }
});

// Create Google Meet instant video room via Calendar Conferences
app.post("/api/workspace/create-meet", async (req, res) => {
  const { token, title, duration } = req.body;
  if (!token) return res.status(400).json({ error: "Access token is required." });
  
  try {
    const durationMinutes = Number(duration) || 30;
    const startTime = new Date();
    const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
    const requestId = `meet-request-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

    const url = "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1";
    
    const body = {
      summary: title || "Instant Google Meet Session",
      description: "Synchronized workspace meeting session created via HumanOS Companion.",
      start: {
        dateTime: startTime.toISOString(),
        timeZone: "UTC",
      },
      end: {
        dateTime: endTime.toISOString(),
        timeZone: "UTC",
      },
      conferenceData: {
        createRequest: {
          requestId: requestId,
          conferenceSolutionKey: {
            type: "hangoutsMeet",
          },
        },
      },
    };

    const apiRes = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    if (!apiRes.ok) {
      const err = await apiRes.json().catch(() => ({}));
      throw new Error(err?.error?.message || `Google API status: ${apiRes.status}`);
    }

    const data: any = await apiRes.json();
    const entryPoints = data.conferenceData?.entryPoints || [];
    const videoCallEntryPoint = entryPoints.find((ep: any) => ep.entryPointType === "video");
    const meetLink = videoCallEntryPoint?.uri || data.htmlLink || "https://meet.google.com";

    res.json({
      eventId: data.id,
      meetLink
    });
  } catch (error: any) {
    console.error("Error creating Google Meet via Express API:", error);
    res.status(500).json({ error: error.message || "Failed to spawn Google Meet session." });
  }
});

// Dynamic Energy-Peak AI Scheduling Planner endpoint
app.post("/api/planner/generate", async (req, res) => {
  const { energyLevel, productiveHours, timeAvailableToday, localTasks, workspaceTasks, calendarEvents, workspaceEmails, profile } = req.body;

  const ai = getAI();
  if (!ai) {
    return res.status(503).json({ error: "Gemini is in offline mode." });
  }

  const prompt = `You are the HumanOS Elite Daily Timeline Scheduler.
Your job is to optimize the user's schedule for Today, Tomorrow, and outline key Weekly Goals.
You must perform "Energy-Peak Scheduling" to structure the plan.

User Profile context:
- Name: ${profile?.name || "User"}
- Scenario Context: ${profile?.scenarioTitle || "General Crunch"}
- Emergency Level: ${profile?.urgencyLevel || "High"}
- Core Behaviors: ${(profile?.behaviors || []).join(", ") || "None selected"}

Optimization Inputs:
- Biological Energy Battery: ${energyLevel}%
- Peak Productive Window: ${productiveHours}
- Focused Work Hours Available Today: ${timeAvailableToday} Hours
- Current Backlog of Tasks (Local): ${JSON.stringify(localTasks || [])}
- Merged Google Tasks list: ${JSON.stringify(workspaceTasks || [])}
- Existing Busy Slots / Calendar Bookings: ${JSON.stringify(calendarEvents || [])}
- Gmail Priority Inbox Context (Triaged Topics): ${JSON.stringify(workspaceEmails || [])}

Rules for Scheduling Structure:
1. Schedule Today and Tomorrow with concrete hour blocks (e.g. "09:00 AM - 10:30 AM", "11:00 AM - 12:30 PM", etc.).
2. High energy / Peak battery hours should be matched to the MOST urgent, critical, or complex tasks (high-cognitive load, critical/high urgency).
3. Lower energy slots or decompressions should receive lighter tasks (low urgency, review, or preparation).
4. Integrate "Cognitive Decompression Buffers" (breaks of 30-45 minutes) between intensive work blocks to decrease Panic Stress metrics.
5. In your "reason" field for each slot, explain specifically how this leverages their Peak Productive Window or current Biological Energy level (e.g., "Peak cognitive morning hours matched with high-stakes database race condition debugging").
6. Suggest "Google Meet" meeting integration if the task is a sync/call/presentation/interview (set "meetingRequested": true).

Return a valid JSON object matching this schema exactly. DO NOT WRAP in markdown tags or include conversational chatter:
{
  "today": [
    {
      "id": "slot-today-1",
      "timeSlot": "09:00 AM - 10:30 AM",
      "taskTitle": "Download previous syllabus guidelines",
      "energyRequired": "high" | "medium" | "low",
      "urgency": "critical" | "high" | "medium" | "low",
      "reason": "Clear rationale matching peak alertness with critical task focus",
      "category": "preparation" | "execution" | "review" | "emergency",
      "duration": 90,
      "isBreak": false,
      "meetingRequested": false
    }
  ],
  "tomorrow": [
    {
      "id": "slot-tomorrow-1",
      "timeSlot": "10:00 AM - 11:30 AM",
      "taskTitle": "Review lecture formulas",
      "energyRequired": "medium",
      "urgency": "high",
      "reason": "Stable focus window allocation to finalize core formulas",
      "category": "preparation",
      "duration": 90,
      "isBreak": false,
      "meetingRequested": false
    }
  ],
  "weeklyGoals": [
    {
      "title": "Complete machine learning final exam review sheet",
      "targetDay": "Wednesday",
      "focusType": "Core Preparation"
    }
  ],
  "summary": "1-sentence summary of biological and schedule parameters alignment"
}`;

  try {
    const response = await generateContentWithFallback(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "{}";
    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error: any) {
    console.error("AI Planner Generator endpoint error:", error);
    res.status(500).json({ error: "Failed to generate optimized schedule." });
  }
});



// Start server function handling Vite Dev vs Prod static rendering
async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
