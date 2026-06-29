import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Calendar,
  Sparkles,
  Zap,
  Clock,
  Video,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Plus,
  Compass,
  Briefcase,
  Mail,
  CheckSquare,
  ChevronRight,
  ShieldCheck,
  CalendarDays,
  Flame,
  BatteryCharging,
  Layers,
  ArrowRight,
  FileText,
  AlertCircle,
  Clock3,
  Check,
  Loader2
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth } from "../lib/firebaseAuth";
import { fetchUpcomingEvents, GoogleCalendarEvent, createCalendarEvent } from "../lib/calendarService";
import { fetchTaskLists, fetchTasks, fetchGmailMessages, GoogleTask, GmailMessage } from "../lib/workspaceServices";
import { Task, UserProfile } from "../types";

interface IntelligentPlannerProps {
  tasks: Task[];
  onTasksChange: () => void;
  profile: UserProfile;
}

interface PlannedSlot {
  id: string;
  timeSlot: string; // e.g. "09:00 AM - 10:30 AM"
  taskTitle: string;
  energyRequired: "high" | "medium" | "low";
  urgency: "critical" | "high" | "medium" | "low";
  reason: string; // Why scheduled here (e.g., "Peak cognitive hours matched with critical code debugging")
  category: string;
  duration: number; // in minutes
  isBreak?: boolean;
  meetingRequested?: boolean;
  googleMeetLink?: string;
  calendarEventId?: string;
}

interface GeneratedPlan {
  today: PlannedSlot[];
  tomorrow: PlannedSlot[];
  weeklyGoals: { title: string; targetDay: string; focusType: string }[];
  summary: string;
}

export default function IntelligentPlanner({ tasks, onTasksChange, profile }: IntelligentPlannerProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isWorkspaceConnected, setIsWorkspaceConnected] = useState(false);

  // Biological Energy & Scheduling Config
  const [energyLevel, setEnergyLevel] = useState<number>(80); // 0-100%
  const [productiveHours, setProductiveHours] = useState<string>("morning"); // morning | afternoon | evening | night
  const [timeAvailableToday, setTimeAvailableToday] = useState<number>(4); // in hours
  const [activeTab, setActiveTab] = useState<"today" | "tomorrow" | "weekly">("today");

  // Loaded Workspace context
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEvent[]>([]);
  const [workspaceTasks, setWorkspaceTasks] = useState<GoogleTask[]>([]);
  const [workspaceEmails, setWorkspaceEmails] = useState<GmailMessage[]>([]);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  // Generated Plan State
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  // Success Feedbacks
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [exportingEventId, setExportingEventId] = useState<string | null>(null);

  // Authenticate & connect Google Workspace if token is found
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, cachedToken) => {
        setUser(currentUser);
        setToken(cachedToken);
        setIsWorkspaceConnected(true);
        loadWorkspaceContext(cachedToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setIsWorkspaceConnected(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const loadWorkspaceContext = async (accessToken: string) => {
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      // Fetch upcoming events
      const events = await fetchUpcomingEvents(accessToken).catch(() => []);
      setCalendarEvents(events);

      // Fetch task lists & first list's tasks
      const lists = await fetchTaskLists(accessToken).catch(() => []);
      if (lists && lists.length > 0) {
        const t = await fetchTasks(accessToken, lists[0].id).catch(() => []);
        setWorkspaceTasks(t);
      }

      // Fetch emails
      const emails = await fetchGmailMessages(accessToken).catch(() => []);
      setWorkspaceEmails(emails);
    } catch (err: any) {
      console.warn("Failed to load full workspace context for planner:", err);
      setWorkspaceError("Some Google Workspace feeds could not be loaded, using offline fallback context.");
    } finally {
      setLoadingWorkspace(false);
    }
  };

  const refreshWorkspace = () => {
    if (token) {
      loadWorkspaceContext(token);
    }
  };

  const getEnergyLevelLabel = (level: number) => {
    if (level >= 75) return { label: "High Cognitive / Peak Battery", color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" };
    if (level >= 40) return { label: "Medium Focus / Stable Execution", color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" };
    return { label: "Low Battery / Tactical Decompression Required", color: "text-red-400", bg: "bg-red-500/10 border-red-500/20" };
  };

  const handleGeneratePlan = async () => {
    setGeneratingPlan(true);
    setPlanError(null);
    setSuccessMessage(null);

    // Prepare workspace payloads to send to server-side planner endpoint
    const payload = {
      energyLevel,
      productiveHours,
      timeAvailableToday,
      localTasks: tasks,
      workspaceTasks: workspaceTasks.map(t => ({ title: t.title, notes: t.notes, due: t.due })),
      calendarEvents: calendarEvents.map(e => ({ summary: e.summary, start: e.start, end: e.end })),
      workspaceEmails: workspaceEmails.slice(0, 5).map(m => ({ subject: m.subject, snippet: m.snippet, from: m.from })),
      profile: {
        name: profile.name,
        scenarioTitle: profile.scenarioTitle,
        urgencyLevel: profile.urgencyLevel,
        advisorTone: profile.advisorTone,
        behaviors: profile.behaviors
      }
    };

    try {
      const response = await fetch("/api/planner/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        throw new Error("Failed to receive optimized plan from digital twin.");
      }

      const data = await response.json();
      setPlan(data);
      // Cache generated plan in localStorage
      localStorage.setItem("humanos_last_plan", JSON.stringify(data));
    } catch (err: any) {
      console.error("AI Planner Error:", err);
      setPlanError("AI brain is overloaded. Computing offline rule-based peak energy plan...");
      generateOfflineFallbackPlan();
    } finally {
      setGeneratingPlan(false);
    }
  };

  // Safe client-side fallback engine to satisfy goals perfectly if Gemini API fails
  const generateOfflineFallbackPlan = () => {
    const sortedTasks = [...tasks].sort((a, b) => {
      const urgencyScore = { critical: 4, high: 3, medium: 2, low: 1 };
      return (urgencyScore[b.urgency] || 2) - (urgencyScore[a.urgency] || 2);
    });

    const activeTasks = sortedTasks.filter(t => t.status !== "done");
    const todaySlots: PlannedSlot[] = [];
    const tomorrowSlots: PlannedSlot[] = [];

    // Helper to generate hours sequence
    let currentHour = productiveHours === "morning" ? 9 : productiveHours === "afternoon" ? 14 : productiveHours === "evening" ? 18 : 22;

    const formatTime = (hour: number) => {
      const h = hour % 12 === 0 ? 12 : hour % 12;
      const ampm = hour >= 12 ? "PM" : "AM";
      return `${h.toString().padStart(2, "0")}:00 ${ampm}`;
    };

    // Allocate today
    let remainingMinutes = timeAvailableToday * 60;
    let taskIdx = 0;

    // First, place urgent/important task in the peak productive hour
    if (activeTasks.length > 0 && energyLevel >= 50) {
      const peakTask = activeTasks[0];
      const duration = Math.min(remainingMinutes, peakTask.timeAllocated || 60);
      todaySlots.push({
        id: `slot-today-${Date.now()}-0`,
        timeSlot: `${formatTime(currentHour)} - ${formatTime(currentHour + Math.ceil(duration / 60))}`,
        taskTitle: peakTask.title,
        energyRequired: "high",
        urgency: peakTask.urgency,
        reason: `Synchronized Peak: Scheduled "${peakTask.title}" during your high energy window (${productiveHours.toUpperCase()}) for maximum focus strength.`,
        category: peakTask.category,
        duration
      });
      currentHour += Math.ceil(duration / 60);
      remainingMinutes -= duration;
      taskIdx++;
    }

    // Add brief decompression break
    if (remainingMinutes > 30) {
      todaySlots.push({
        id: `slot-today-break-${Date.now()}`,
        timeSlot: `${formatTime(currentHour)} - ${formatTime(currentHour + 1)}`,
        taskTitle: "Mandatory Cognitive Decompression",
        energyRequired: "low",
        urgency: "low",
        reason: "Neural buffer to reset attention metrics and prevent burnout acceleration.",
        category: "review",
        duration: 30,
        isBreak: true
      });
      currentHour += 1;
      remainingMinutes -= 30;
    }

    // Fill remaining today slots
    while (remainingMinutes >= 45 && taskIdx < activeTasks.length) {
      const currentTask = activeTasks[taskIdx];
      const duration = Math.min(remainingMinutes, currentTask.timeAllocated || 60);
      todaySlots.push({
        id: `slot-today-${Date.now()}-${taskIdx}`,
        timeSlot: `${formatTime(currentHour)} - ${formatTime(currentHour + Math.ceil(duration / 60))}`,
        taskTitle: currentTask.title,
        energyRequired: currentTask.urgency === "critical" || currentTask.urgency === "high" ? "high" : "medium",
        urgency: currentTask.urgency,
        reason: `Assigned execution slot matching remaining biological endurance of ${energyLevel}%.`,
        category: currentTask.category,
        duration
      });
      currentHour += Math.ceil(duration / 60);
      remainingMinutes -= duration;
      taskIdx++;
    }

    // Allocate tomorrow slots
    let tomorrowHour = 9;
    let tomorrowRemaining = 4 * 60;
    while (tomorrowRemaining >= 45 && taskIdx < activeTasks.length) {
      const currentTask = activeTasks[taskIdx];
      const duration = Math.min(tomorrowRemaining, currentTask.timeAllocated || 60);
      tomorrowSlots.push({
        id: `slot-tomorrow-${Date.now()}-${taskIdx}`,
        timeSlot: `${formatTime(tomorrowHour)} - ${formatTime(tomorrowHour + Math.ceil(duration / 60))}`,
        taskTitle: currentTask.title,
        energyRequired: currentTask.urgency === "critical" || currentTask.urgency === "high" ? "high" : "medium",
        urgency: currentTask.urgency,
        reason: `Tactical tomorrow pipeline allocation for "${currentTask.title}".`,
        category: currentTask.category,
        duration
      });
      tomorrowHour += Math.ceil(duration / 60);
      tomorrowRemaining -= duration;
      taskIdx++;
    }

    // Fallback Weekly Goals
    const weeklyGoals = [
      { title: "Consolidate active sprint objectives", targetDay: "Wednesday", focusType: "Execution Core" },
      { title: "Review milestone logs & documentation", targetDay: "Friday", focusType: "Audit Review" }
    ];

    const fallbackPlan: GeneratedPlan = {
      today: todaySlots,
      tomorrow: tomorrowSlots.length > 0 ? tomorrowSlots : [{
        id: `slot-tomorrow-empty`,
        timeSlot: "10:00 AM - 11:30 AM",
        taskTitle: "Buffer Sprint Blocks",
        energyRequired: "medium",
        urgency: "medium",
        reason: "Open execution channel to catch up on spillover tasks.",
        category: "execution",
        duration: 90
      }],
      weeklyGoals,
      summary: "Rule-based tactical plan designed to guard your cognitive energy reserves. Urgent tasks prioritized for peak alertness."
    };

    setPlan(fallbackPlan);
    localStorage.setItem("humanos_last_plan", JSON.stringify(fallbackPlan));
  };

  // Push individual slot directly to user's real Google Calendar
  const handlePushSlotToCalendar = async (slot: PlannedSlot, dayLabel: string) => {
    if (!token) return;
    setExportingEventId(slot.id);
    setSuccessMessage(null);

    // Calculate start/end times
    const startHourStr = slot.timeSlot.split(" - ")[0];
    const isPM = startHourStr.includes("PM");
    const [hStr, mStr] = startHourStr.replace(/(AM|PM)/i, "").trim().split(":");
    let h = Number(hStr);
    if (isPM && h !== 12) h += 12;
    if (!isPM && h === 12) h = 0;

    const eventDate = new Date();
    if (dayLabel === "tomorrow") {
      eventDate.setDate(eventDate.getDate() + 1);
    }
    eventDate.setHours(h, Number(mStr) || 0, 0, 0);

    const eventEndDate = new Date(eventDate.getTime() + (slot.duration || 60) * 60 * 1000);

    try {
      const created = await createCalendarEvent(token, {
        title: `[HumanOS] ${slot.taskTitle}`,
        description: `Scheduled via High-Velocity Peak Energy Planner.\nReasoning: ${slot.reason}`,
        startTime: eventDate.toISOString(),
        endTime: eventEndDate.toISOString()
      });

      if (created && created.htmlLink) {
        setSuccessMessage(`Successfully pushed "${slot.taskTitle}" to Google Calendar!`);
        // Highlight active slots
        slot.calendarEventId = created.id;
        slot.googleMeetLink = created.htmlLink;
      }
    } catch (err: any) {
      console.error("Calendar export failed:", err);
      setWorkspaceError("Failed to publish event to Google Calendar database.");
    } finally {
      setExportingEventId(null);
    }
  };

  // Generate Google Meet Link for a video call related task
  const handleGenerateMeetForSlot = async (slot: PlannedSlot) => {
    if (!token) return;
    setExportingEventId(slot.id);
    setSuccessMessage(null);

    try {
      const res = await fetch("/api/workspace/create-meet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          title: `[G-Meet] ${slot.taskTitle}`,
          duration: slot.duration || 30
        })
      });

      if (res.ok) {
        const data = await res.json();
        slot.googleMeetLink = data.meetLink;
        setSuccessMessage(`Spawned secure Google Meet session for "${slot.taskTitle}"!`);
      } else {
        throw new Error("Meet creator failed.");
      }
    } catch (err) {
      console.error("Meet spawn failed:", err);
      setWorkspaceError("Failed to spin up real-time Google Meet room.");
    } finally {
      setExportingEventId(null);
    }
  };

  // Load last plan on mount
  useEffect(() => {
    const savedPlan = localStorage.getItem("humanos_last_plan");
    if (savedPlan) {
      try {
        setPlan(JSON.parse(savedPlan));
      } catch (e) {
        console.warn("Failed to load saved plan", e);
      }
    }
  }, []);

  const currentSlots = plan ? (activeTab === "today" ? plan.today || [] : plan.tomorrow || []) : [];

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-2xl relative">
      {/* Top Banner Accent */}
      <div className="h-1 w-full bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-500 animate-pulse" />

      {/* Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-400">
            <Flame className="w-4 h-4 text-violet-400 animate-bounce" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Intelligent High-Velocity Planner</span>
              <span className="text-[8px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded font-mono font-bold">ENERGY COGNITIVE</span>
            </h3>
            <p className="text-[10px] text-slate-500 font-mono">Energy-Peak Schedule Optimizer, G-Cal, G-Meet, & G-Mail Integration</p>
          </div>
        </div>

        {/* Workspace Connection Indicator */}
        <div className="flex items-center gap-2">
          {isWorkspaceConnected ? (
            <div className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-mono font-bold uppercase px-2 py-1 rounded-lg">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Workspace Linked</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-[9px] font-mono font-bold uppercase px-2 py-1 rounded-lg animate-pulse">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Workspace Offline</span>
            </div>
          )}
          {isWorkspaceConnected && (
            <button
              onClick={refreshWorkspace}
              disabled={loadingWorkspace}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-all cursor-pointer"
              title="Sync Feeds"
            >
              <RefreshCw className={`w-3 h-3 ${loadingWorkspace ? "animate-spin text-indigo-400" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {/* Notifications bar */}
      <AnimatePresence>
        {successMessage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2 text-[10px] text-emerald-400 font-mono flex items-center gap-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{successMessage}</span>
          </motion.div>
        )}
        {workspaceError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-yellow-500/10 border-b border-yellow-500/20 px-4 py-2 text-[10px] text-yellow-400 font-mono flex items-center gap-2"
          >
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{workspaceError}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-4 space-y-4">
        {/* Dynamic Sliders and biological controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white/2 border border-white/5 p-3.5 rounded-xl">
          {/* Slider 1: Energy meter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <BatteryCharging className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                Cognitive Battery Left
              </span>
              <span className="text-[10px] text-indigo-400 font-mono font-bold">{energyLevel}%</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              value={energyLevel}
              onChange={(e) => setEnergyLevel(Number(e.target.value))}
              className="w-full accent-indigo-500 cursor-pointer h-1 bg-white/10 rounded-lg"
            />
            <div className={`p-1.5 rounded text-[9px] font-mono leading-tight ${getEnergyLevelLabel(energyLevel).bg} ${getEnergyLevelLabel(energyLevel).color}`}>
              {getEnergyLevelLabel(energyLevel).label}
            </div>
          </div>

          {/* Selector 2: Productive peak hours */}
          <div className="space-y-1.5">
            <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
              Peak Productive Hour
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "morning", label: "🌅 Morning", desc: "08 AM - 12 PM" },
                { id: "afternoon", label: "☀️ Afternoon", desc: "01 PM - 05 PM" },
                { id: "evening", label: "🌆 Evening", desc: "06 PM - 10 PM" },
                { id: "night", label: "🦉 Night Owl", desc: "11 PM - 03 AM" }
              ].map((h) => (
                <button
                  key={h.id}
                  onClick={() => setProductiveHours(h.id)}
                  className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                    productiveHours === h.id
                      ? "bg-indigo-500/10 border-indigo-500/40 text-white"
                      : "bg-transparent border-white/5 text-slate-500 hover:text-white"
                  }`}
                >
                  <span className="block text-[10px] font-semibold">{h.label}</span>
                  <span className="block text-[8px] font-mono text-slate-500 mt-0.5">{h.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Slider 3: Available focus time today */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                <Clock3 className="w-3.5 h-3.5 text-cyan-400" />
                Focus Volume Today
              </span>
              <span className="text-[10px] text-cyan-400 font-mono font-bold">{timeAvailableToday} Hrs</span>
            </div>
            <input
              type="range"
              min="1"
              max="12"
              value={timeAvailableToday}
              onChange={(e) => setTimeAvailableToday(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer h-1 bg-white/10 rounded-lg"
            />
            <p className="text-[8px] text-slate-500 font-mono leading-tight">
              Allocates up to {timeAvailableToday * 60} focus minutes. The twin schedules mandatory decompression buffers to block burnout metrics.
            </p>
          </div>
        </div>

        {/* Generate action panel */}
        <div className="flex items-center justify-between">
          <div className="text-[9px] text-slate-500 font-mono uppercase tracking-wide">
            {isWorkspaceConnected ? (
              <span className="flex items-center gap-1 text-emerald-400">
                <Check className="w-3 h-3 text-emerald-400" />
                Consolidated {calendarEvents.length} calendar events, {workspaceTasks.length} cloud tasks, & {workspaceEmails.length} messages.
              </span>
            ) : (
              "Using local task backlog to generate biological schedule."
            )}
          </div>

          <button
            onClick={handleGeneratePlan}
            disabled={generatingPlan}
            className="px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-[11px] font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-indigo-950"
          >
            {generatingPlan ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Synthesizing Plan...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 animate-pulse text-violet-200" />
                <span>Optimize My Plan</span>
              </>
            )}
          </button>
        </div>

        {/* Plan Display Panel */}
        {plan ? (
          <div className="space-y-4">
            {/* Timeline Tabs */}
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <div className="flex gap-1">
                {[
                  { id: "today", label: "🗓️ Today's Timeline", count: plan.today?.length || 0 },
                  { id: "tomorrow", label: "🌅 Tomorrow's Outlook", count: plan.tomorrow?.length || 0 },
                  { id: "weekly", label: "🔮 Weekly Priorities", count: plan.weeklyGoals?.length || 0 }
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTab(t.id as any)}
                    className={`px-3 py-1.5 rounded-lg font-mono text-[10px] font-bold uppercase transition-all cursor-pointer ${
                      activeTab === t.id
                        ? "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                        : "text-slate-500 hover:text-white border border-transparent"
                    }`}
                  >
                    {t.label} ({t.count})
                  </button>
                ))}
              </div>
              <p className="text-[10px] font-mono text-slate-500 italic max-w-[200px] text-right truncate">
                {plan.summary}
              </p>
            </div>

            {/* Tab content grids */}
            {activeTab !== "weekly" ? (
              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {currentSlots.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 font-mono text-xs border border-dashed border-white/10 rounded-xl">
                    No items scheduled for this time vector. Tap "Optimize My Plan" to populate.
                  </div>
                ) : (
                  currentSlots.map((slot, idx) => {
                    const isFocus = slot.energyRequired === "high";
                    return (
                      <div
                        key={slot.id}
                        className={`p-3.5 bg-white/2 border rounded-xl hover:border-white/10 transition-all grid grid-cols-1 md:grid-cols-12 gap-3 items-center ${
                          slot.isBreak ? "border-dashed border-indigo-500/10 bg-indigo-950/5 opacity-80" : "border-white/5"
                        }`}
                      >
                        {/* Time slot column */}
                        <div className="md:col-span-3 flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[11px] font-mono font-bold text-white whitespace-nowrap">
                            {slot.timeSlot}
                          </span>
                        </div>

                        {/* Title column */}
                        <div className="md:col-span-5 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`text-xs font-bold font-mono tracking-tight ${slot.isBreak ? "text-indigo-300" : "text-white"}`}>
                              {slot.taskTitle}
                            </span>
                            {slot.urgency === "critical" && (
                              <span className="bg-red-500/10 text-red-400 border border-red-500/20 text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                                Critical
                              </span>
                            )}
                            {slot.urgency === "high" && (
                              <span className="bg-orange-500/10 text-orange-400 border border-orange-500/20 text-[8px] px-1.5 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                                High
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 leading-normal font-mono">
                            {slot.reason}
                          </p>
                        </div>

                        {/* Energy requirements & actions column */}
                        <div className="md:col-span-4 flex items-center justify-between md:justify-end gap-3 flex-wrap">
                          {/* Energy badge */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-[8px] text-slate-500 font-mono uppercase font-bold">Endurance Required:</span>
                            <span className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${
                              slot.energyRequired === "high" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                              slot.energyRequired === "medium" ? "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20" :
                              "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                            }`}>
                              {slot.energyRequired}
                            </span>
                          </div>

                          {/* Workspace actions if logged in */}
                          {isWorkspaceConnected && !slot.isBreak && (
                            <div className="flex items-center gap-1.5">
                              {/* Create G-Meet call if needed */}
                              {!slot.googleMeetLink && slot.taskTitle.toLowerCase().match(/(call|meet|sync|discuss|pitch|consult)/) && (
                                <button
                                  onClick={() => handleGenerateMeetForSlot(slot)}
                                  className="p-1.5 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 text-[9px] font-mono cursor-pointer flex items-center gap-1"
                                  title="Spawn Google Meet Room"
                                >
                                  <Video className="w-3 h-3" />
                                  <span>G-Meet</span>
                                </button>
                              )}

                              {slot.googleMeetLink && (
                                <a
                                  href={slot.googleMeetLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-1.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-[9px] font-mono flex items-center gap-1 cursor-pointer"
                                  title="Join Meet Video Call"
                                >
                                  <Video className="w-3 h-3 animate-pulse" />
                                  <span>Join</span>
                                </a>
                              )}

                              {/* Publish Event back to Google Calendar */}
                              {!slot.calendarEventId ? (
                                <button
                                  onClick={() => handlePushSlotToCalendar(slot, activeTab)}
                                  disabled={exportingEventId === slot.id}
                                  className="p-1.5 rounded bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/20 text-[9px] font-mono cursor-pointer flex items-center gap-1"
                                  title="Sync to Google Calendar"
                                >
                                  {exportingEventId === slot.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Calendar className="w-3 h-3" />
                                  )}
                                  <span>Export</span>
                                </button>
                              ) : (
                                <span className="p-1.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded text-[9px] font-mono font-bold flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  <span>Scheduled</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              // Weekly grid list
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[350px] overflow-y-auto pr-1">
                {plan.weeklyGoals?.map((w, idx) => (
                  <div key={idx} className="p-3 bg-white/2 border border-white/5 rounded-xl hover:border-white/10 transition-all flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded font-mono font-bold uppercase tracking-wider">
                        {w.focusType}
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono font-bold">
                        Target: {w.targetDay}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-white">
                      {w.title}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono">
                      Calculated weekly sprint milestone. Guard this day for intensive modular completion.
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-8 text-center border border-dashed border-white/5 bg-white/1 rounded-xl text-xs text-slate-500 font-mono space-y-2">
            <Compass className="w-10 h-10 text-slate-600 mx-auto animate-pulse" />
            <p>Your tactical timeline schedule is blank. Configure parameters above and trigger optimization.</p>
          </div>
        )}
      </div>
    </div>
  );
}
