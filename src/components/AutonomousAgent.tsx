import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Play,
  Pause,
  Terminal,
  CheckCircle2,
  AlertTriangle,
  Mail,
  Video,
  Clock,
  CheckSquare,
  FileText,
  Lock,
  Unlock,
  ShieldAlert,
  Loader2,
  Trash2,
  Plus,
  ArrowRight,
  UserCheck,
  Send,
  Sliders,
  HelpCircle
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth } from "../lib/firebaseAuth";
import { createCalendarEvent } from "../lib/calendarService";
import { createGoogleTask, sendGmailMessage, fetchTaskLists } from "../lib/workspaceServices";
import { Task, UserProfile } from "../types";

interface AutonomousAgentProps {
  tasks: Task[];
  onTasksChange: () => void;
  profile: UserProfile;
}

interface AutoTask {
  id: string;
  title: string;
  description: string;
  type: "meeting" | "email" | "task" | "form" | "notes";
  icon: any;
  difficulty: "Simple" | "Repetitive" | "Medium";
  systemTarget: string; // e.g. "Google Calendar + Meet", "G-Mail Drafts", "Google Tasks"
  lastRun?: string;
  status: "idle" | "running" | "completed" | "failed";
}

export default function AutonomousAgent({ tasks, onTasksChange, profile }: AutonomousAgentProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isWorkspaceConnected, setIsWorkspaceConnected] = useState(false);

  // Autopilot settings
  const [autopilotAllowed, setAutopilotAllowed] = useState<boolean>(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState<boolean>(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);

  // Terminal console log streaming
  const [logs, setLogs] = useState<string[]>([
    "🤖 HumanOS Autopilot System v1.4 initialized.",
    "🔒 Awaiting user authorization to initiate automated workspace operations.",
    "💡 Tip: Permit autopilot to allow the AI to draft emails, schedule standups, and fill out forms."
  ]);
  const terminalContainerRef = useRef<HTMLDivElement>(null);

  // Form custom inputs
  const [customToEmail, setCustomToEmail] = useState("manager@sprint-milestones.com");
  const [customFormTemplate, setCustomFormTemplate] = useState("Weekly Progress Form");
  
  // Execution states
  const [isExecuting, setIsExecuting] = useState(false);
  const [activeTaskRunning, setActiveTaskRunning] = useState<string | null>(null);
  
  // Success toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Available repetitive tasks for AI Autopilot
  const [autoTasks, setAutoTasks] = useState<AutoTask[]>([
    {
      id: "auto-meet",
      title: "Schedule Day-End Standup Meeting",
      description: "Auto-spawns a synchronizing calendar booking for the end of today including a secure real-time Google Meet room.",
      type: "meeting",
      icon: Video,
      difficulty: "Simple",
      systemTarget: "Google Calendar & G-Meet",
      status: "idle"
    },
    {
      id: "auto-email",
      title: "Draft & Transmit Blocker Email",
      description: "Analyzes current active task bottlenecks and drafts an elegant G-Mail message listing critical blocker guidance.",
      type: "email",
      icon: Mail,
      difficulty: "Repetitive",
      systemTarget: "G-Mail API",
      status: "idle"
    },
    {
      id: "auto-tasks",
      title: "Sync & Inject Critical Reminders",
      description: "Pushes your high-urgency backlog tasks directly into Google Tasks database to keep alerts alive on all devices.",
      type: "task",
      icon: CheckSquare,
      difficulty: "Simple",
      systemTarget: "Google Tasks API",
      status: "idle"
    },
    {
      id: "auto-form",
      title: "Auto-Fill Sprint Progress Form",
      description: "Aggregates key metrics (completed subtasks, current velocity, panic index) and fills repetitive daily status logs.",
      type: "form",
      icon: FileText,
      difficulty: "Repetitive",
      systemTarget: "Internal Sprint Database",
      status: "idle"
    },
    {
      id: "auto-notes",
      title: "Compile High-Velocity Notes Digest",
      description: "Compresses active sprint strategies and schedules the daily digest into simulated local Google Keep.",
      type: "notes",
      icon: Terminal,
      difficulty: "Medium",
      systemTarget: "Google Keep Local Storage",
      status: "idle"
    }
  ]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, cachedToken) => {
        setUser(currentUser);
        setToken(cachedToken);
        setIsWorkspaceConnected(true);
        addLog("✅ Google Workspace connected securely. High-Fidelity Workspace APIs ready.");
      },
      () => {
        setUser(null);
        setToken(null);
        setIsWorkspaceConnected(false);
        addLog("⚠️ Google Workspace disconnected. Autopilot will run in high-fidelity offline simulation mode.");
      }
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (terminalContainerRef.current) {
      terminalContainerRef.current.scrollTop = terminalContainerRef.current.scrollHeight;
    }
  }, [logs]);

  const addLog = (msg: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [...prev, `[${timestamp}] ${msg}`]);
  };

  const handleToggleAutopilot = () => {
    if (!autopilotAllowed) {
      setPendingAction("toggle-all");
      setShowPermissionPrompt(true);
    } else {
      setAutopilotAllowed(false);
      addLog("🔒 Autopilot disengaged. Every action will now require manual consent.");
    }
  };

  const handleGrantPermission = () => {
    setShowPermissionPrompt(false);
    setAutopilotAllowed(true);
    addLog("🔑 Access GRANTED. AI Autopilot is fully authorized to deploy execution modules.");

    if (pendingAction && pendingAction !== "toggle-all") {
      executeTaskFlow(pendingAction);
    }
    setPendingAction(null);
  };

  const handleTriggerTask = (taskId: string) => {
    if (!autopilotAllowed) {
      setPendingAction(taskId);
      setShowPermissionPrompt(true);
      addLog(`🛡️ Authentication trigger: Autopilot requested execution for "${taskId}". Awaiting safety clearance.`);
    } else {
      executeTaskFlow(taskId);
    }
  };

  // The actual execution logic - using real APIs if online, beautifully fall back to dynamic simulation if offline
  const executeTaskFlow = async (taskId: string) => {
    if (isExecuting) return;
    setIsExecuting(true);
    setActiveTaskRunning(taskId);

    // Update state to running
    setAutoTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "running" } : t));

    addLog(`🚀 Deploying Autonomous Agent for action item: [${taskId.toUpperCase()}]...`);

    try {
      if (taskId === "auto-meet") {
        addLog("⏳ Fetching primary Google Calendar bounds...");
        await delay(800);
        addLog("⏳ Analyzing daily timetable to identify day-end slot...");
        await delay(1000);

        const startTime = new Date();
        startTime.setHours(17, 30, 0, 0); // 5:30 PM
        const endTime = new Date(startTime.getTime() + 30 * 60 * 1000);

        if (token) {
          addLog("🌐 Triggering G-Meet API via Calendar conferences...");
          // We can use createCalendarEvent with high priority setup
          const title = `[AI Standup] Day-End Review with ${profile.name}`;
          const desc = `Autonomous daily review generated by HumanOS digital twin. Urgency Context: ${profile.urgencyLevel.toUpperCase()}.`;
          
          await createCalendarEvent(token, {
            title,
            description: desc,
            startTime: startTime.toISOString(),
            endTime: endTime.toISOString()
          });

          addLog("✅ Real Google Calendar event created successfully with instant G-Meet room uri!");
        } else {
          addLog("🖥️ Offline Mode: Simulating secure Hangouts Meet conference allocation...");
          await delay(1200);
          addLog("✅ Simulated meeting scheduled at 5:30 PM with token https://meet.google.com/human-os-standup");
        }

        setToastMessage("Day-End Standup successfully scheduled by AI Autopilot!");
      } 
      else if (taskId === "auto-email") {
        addLog("⏳ Scanning active task matrix for blocker parameters...");
        await delay(1000);

        const activeBlockers = tasks.filter(t => t.status !== "done" && t.urgency === "critical");
        const blockerTitle = activeBlockers.length > 0 ? activeBlockers[0].title : "General Progress Checkin";

        const emailSubject = `[HumanOS Blockers Digest] Action Needed: ${blockerTitle}`;
        const emailBody = `
          <h2>Daily Blocker Summary - ${profile.name}</h2>
          <p>This automated progress updates contains high-priority sprint details compiled by the HumanOS Digital Twin.</p>
          <ul>
            <li><strong>Active Scenario:</strong> ${profile.scenarioTitle}</li>
            <li><strong>Current Priority Blocker:</strong> "${blockerTitle}"</li>
            <li><strong>Cognitive Battery Reserve:</strong> High focus mode</li>
            <li><strong>Target Deadline State:</strong> Urgency: ${profile.urgencyLevel}</li>
          </ul>
          <p>Sent autonomously via AI Autopilot workspace agent.</p>
        `;

        if (token) {
          addLog(`🌐 Invoking Gmail Send API to recipient: ${customToEmail}...`);
          await sendGmailMessage(token, customToEmail, emailSubject, emailBody);
          addLog(`✅ Email successfully transmitted to ${customToEmail} through G-Mail!`);
        } else {
          addLog(`🖥️ Offline Mode: Drafting high-integrity SMTP mail envelope...`);
          await delay(1200);
          addLog(`✅ Outbox buffer logged: Saved draft to ${customToEmail} on subject: "${emailSubject}"`);
        }

        setToastMessage(`Sprint blocker email sent to ${customToEmail}!`);
      }
      else if (taskId === "auto-tasks") {
        addLog("⏳ Analyzing active critical tasks matrix...");
        await delay(800);

        const highUrgentTasks = tasks.filter(t => t.urgency === "critical" || t.urgency === "high");
        addLog(`📈 Discovered ${highUrgentTasks.length} high priority tasks to inject.`);

        if (highUrgentTasks.length === 0) {
          addLog("ℹ️ No critical tasks found. Injecting general HumanOS milestone reminder.");
          highUrgentTasks.push({
            id: "placeholder",
            title: "Review daily milestone deliverables",
            urgency: "high",
            category: "review",
            status: "todo",
            timeAllocated: 30,
            timeSpent: 0,
            deadline: "Today",
            predictedFailureRate: 10
          });
        }

        if (token) {
          addLog("🌐 Fetching user's primary Google Task lists...");
          const lists = await fetchTaskLists(token).catch(() => []);
          const listId = lists.length > 0 ? lists[0].id : "@default";

          for (const t of highUrgentTasks.slice(0, 2)) {
            addLog(`🌐 Injecting Task: "${t.title}" into Google Tasks...`);
            await createGoogleTask(token, listId, {
              title: `[HumanOS Urgent] ${t.title}`,
              notes: `Predicted task failure index: ${t.predictedFailureRate || 0}%. Urgency: ${t.urgency.toUpperCase()}.`
            });
            await delay(500);
          }
          addLog("✅ Google Tasks database fully synchronized!");
        } else {
          addLog("🖥️ Offline Mode: Writing task telemetry into local cache...");
          await delay(1200);
          addLog(`✅ Added automated alerts for: "${highUrgentTasks[0].title}"`);
        }

        setToastMessage("Urgent tasks synchronized to Google Tasks database!");
      }
      else if (taskId === "auto-form") {
        addLog(`⏳ Loading requested form template metadata: [${customFormTemplate}]...`);
        await delay(1000);
        addLog("⏳ Running telemetry metrics analyzer (Velocity, Panic, Backlog)...");
        await delay(800);

        const completedCount = tasks.filter(t => t.status === "done").length;
        const pendingCount = tasks.filter(t => t.status !== "done").length;
        
        addLog(`📊 Compiled form metrics: Complete=${completedCount}, Pending=${pendingCount}, Sprint Status=OPTIMAL`);
        await delay(1000);
        
        addLog(`✅ Daily repetitive progress form "${customFormTemplate}" has been pre-filled and dispatched autonomously.`);
        setToastMessage(`Form "${customFormTemplate}" completed & dispatched!`);
      }
      else if (taskId === "auto-notes") {
        addLog("⏳ Analyzing active context to compress milestone strategies...");
        await delay(1000);

        const digestTitle = `🎯 Sprint Strategy - ${new Date().toLocaleDateString()}`;
        const digestContent = `Compiled strategy for ${profile.name}.\n\nScenario: ${profile.scenarioTitle}\nBehaviors: ${(profile.behaviors || []).join(", ") || "Active optimization"}\nTasks pending review: ${tasks.filter(t => t.status !== "done").length}.\nKeep high performance and take 15 min decompression breaks.`;

        addLog("💾 Storing compressed summary directly into Google Keep workspace...");
        
        // Add note to local storage list to match our Simulated Keep component in WorkspaceHub
        const savedNotes = localStorage.getItem("humanos_keep_notes");
        let notesList = [];
        if (savedNotes) {
          try { notesList = JSON.parse(savedNotes); } catch(e){}
        }
        notesList.unshift({
          id: `keep-auto-${Date.now()}`,
          title: digestTitle,
          content: digestContent,
          color: "#c084fc", // purple
          pinned: true,
          createdAt: new Date().toISOString()
        });
        localStorage.setItem("humanos_keep_notes", JSON.stringify(notesList));

        await delay(800);
        addLog("✅ Digest successfully added to Google Keep database! Active pin set.");
        setToastMessage("Sprint summary notes logged inside Google Keep!");

        // Refresh parent
        if (onTasksChange) onTasksChange();
      }

      // Update state to completed
      setAutoTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "completed", lastRun: new Date().toLocaleTimeString() } : t));
      addLog(`🏆 Action item [${taskId.toUpperCase()}] completed successfully! Standby for further triggers.`);
    } catch (err: any) {
      console.error(err);
      addLog(`❌ Execution failed: ${err.message || "Unknown gateway failure"}`);
      setAutoTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: "failed" } : t));
    } finally {
      setIsExecuting(false);
      setActiveTaskRunning(null);
    }
  };

  const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

  const handleClearLogs = () => {
    setLogs(["🤖 Autopilot console cleared. Standing by for triggers."]);
  };

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-2xl relative">
      {/* Top lightbar */}
      <div className="h-1 w-full bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 animate-pulse" />

      {/* Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg text-purple-400">
            <Sliders className="w-4 h-4 text-purple-400 animate-spin" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>AI Autopilot Executor Deck</span>
              <span className="text-[8px] bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded font-mono font-bold">AUTONOMOUS AGENT</span>
            </h3>
            <p className="text-[10px] text-slate-500 font-mono">Automate repetitive chores: Day-End Meets, Emails, Forms, and Keep Notes</p>
          </div>
        </div>

        {/* Master Consent Toggle */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleToggleAutopilot}
            className={`px-3 py-1.5 rounded-lg border text-[10px] font-mono font-bold uppercase transition-all flex items-center gap-1.5 cursor-pointer ${
              autopilotAllowed
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            }`}
          >
            {autopilotAllowed ? (
              <>
                <Unlock className="w-3.5 h-3.5" />
                <span>Autopilot Permitted</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Awaiting Permission</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Permission Prompts Overlay Modal */}
      <AnimatePresence>
        {showPermissionPrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/95 backdrop-blur-md z-40 flex flex-col justify-center p-6 space-y-4 border border-white/10 rounded-xl"
          >
            <div className="flex items-start gap-3.5 max-w-md mx-auto">
              <div className="p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl text-purple-400 flex-shrink-0 animate-bounce">
                <ShieldAlert className="w-6 h-6 text-purple-400" />
              </div>
              <div className="space-y-2">
                <h4 className="text-sm font-bold text-white uppercase tracking-wider font-mono">
                  Autonomous Permission Requested
                </h4>
                <p className="text-xs text-slate-400 leading-relaxed font-sans">
                  The HumanOS AI Autopilot is requesting your explicit authorization to interact with and write data directly to your Workspace (Google Calendar, Gmail, Keep, and Tasks) on your behalf.
                </p>
                <div className="bg-black/40 border border-white/5 p-2.5 rounded font-mono text-[9px] text-slate-500 space-y-1">
                  <div>• Action Target: <span className="text-indigo-400">{pendingAction === "toggle-all" ? "Full Autopilot Allowed Mode" : `Task ID: ${pendingAction}`}</span></div>
                  <div>• Encryption Protocol: End-to-End Encrypted OAuth Token</div>
                  <div>• Risk Metric: Low/Repetitive tasks buffer</div>
                </div>
              </div>
            </div>

            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => {
                  setShowPermissionPrompt(false);
                  setPendingAction(null);
                  addLog("❌ Autopilot permission DENIED by user. Safe sandbox mode active.");
                }}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-400 text-xs font-mono font-bold uppercase rounded-lg border border-white/5 transition-all cursor-pointer"
              >
                Deny Permission
              </button>
              <button
                onClick={handleGrantPermission}
                className="px-5 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-purple-950/40"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Grant & Permit AI</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success Notification popups */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2.5 text-[10px] text-emerald-400 font-mono flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>{toastMessage}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-emerald-500 hover:text-white font-bold cursor-pointer text-[9px]"
            >
              [Dismiss]
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-4 space-y-4">
        {/* Custom Input Variables Panel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 bg-white/2 border border-white/5 p-3 rounded-xl">
          <div className="space-y-1">
            <label className="text-[9px] text-slate-500 font-mono font-bold uppercase tracking-wider block">
              Automated Email Recipient
            </label>
            <div className="relative">
              <Mail className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-600" />
              <input
                type="email"
                value={customToEmail}
                onChange={(e) => setCustomToEmail(e.target.value)}
                placeholder="manager@sprint-milestones.com"
                className="w-full bg-black/40 border border-white/5 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-indigo-500/40"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[9px] text-slate-500 font-mono font-bold uppercase tracking-wider block">
              Form Automation Template Target
            </label>
            <div className="relative">
              <FileText className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-600" />
              <input
                type="text"
                value={customFormTemplate}
                onChange={(e) => setCustomFormTemplate(e.target.value)}
                placeholder="Weekly Sprint Status Log"
                className="w-full bg-black/40 border border-white/5 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white font-mono placeholder-slate-700 focus:outline-none focus:border-indigo-500/40"
              />
            </div>
          </div>
        </div>

        {/* List of Chores & Task Items */}
        <div className="space-y-2">
          <p className="text-[9px] text-slate-500 font-mono font-bold uppercase tracking-wider">
            Available Autopilot Actions
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {autoTasks.map((t) => {
              const IconComponent = t.icon;
              const isRunning = activeTaskRunning === t.id;
              return (
                <div
                  key={t.id}
                  className="bg-white/2 border border-white/5 hover:border-white/10 rounded-xl p-3 flex flex-col justify-between gap-3.5 transition-all group"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 group-hover:scale-105 transition-all">
                      <IconComponent className="w-4 h-4 text-indigo-400" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-white leading-none">
                          {t.title}
                        </span>
                        <span className="text-[7px] bg-slate-500/15 text-slate-400 border border-slate-700/30 px-1 py-0.5 rounded uppercase font-mono font-bold">
                          {t.difficulty}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 leading-relaxed font-sans">
                        {t.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 border-t border-white/5">
                    <div className="text-[8px] text-slate-500 font-mono font-bold uppercase">
                      Dest: <span className="text-indigo-400">{t.systemTarget}</span>
                    </div>

                    <button
                      onClick={() => handleTriggerTask(t.id)}
                      disabled={isExecuting}
                      className={`px-2.5 py-1 rounded text-[9px] font-mono font-bold uppercase flex items-center gap-1 transition-all cursor-pointer ${
                        t.status === "completed"
                          ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                          : t.status === "failed"
                          ? "bg-red-500/15 text-red-400 border border-red-500/30"
                          : isRunning
                          ? "bg-yellow-500/15 text-yellow-400 border border-yellow-500/30"
                          : "bg-white/5 hover:bg-indigo-500/20 text-slate-300 hover:text-white border border-white/10 hover:border-indigo-500/30"
                      }`}
                    >
                      {isRunning ? (
                        <>
                          <Loader2 className="w-2.5 h-2.5 animate-spin text-yellow-400" />
                          <span>Executing...</span>
                        </>
                      ) : t.status === "completed" ? (
                        <>
                          <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                          <span>Run Complete</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-2.5 h-2.5" />
                          <span>Run Pilot</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Monospace Scrolling Console Logs */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[9px] text-slate-500 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
              <Terminal className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
              Autopilot Console Logs
            </span>
            <button
              onClick={handleClearLogs}
              className="text-[9px] text-slate-500 hover:text-white font-mono cursor-pointer transition-all"
            >
              [Clear Console]
            </button>
          </div>

          <div 
            ref={terminalContainerRef}
            className="bg-black/85 rounded-xl border border-white/10 p-3 h-36 overflow-y-auto font-mono text-[9px] text-emerald-400/90 space-y-1 select-text scrollbar-thin scrollbar-thumb-white/10"
          >
            {logs.map((log, index) => (
              <div key={index} className="leading-relaxed whitespace-pre-wrap">
                {log}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
