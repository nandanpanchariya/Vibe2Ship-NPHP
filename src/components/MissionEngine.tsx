import React, { useState, useEffect } from "react";
import { 
  Plus, 
  Trash2, 
  CheckCircle2, 
  Clock, 
  Calendar, 
  ShieldAlert, 
  ChevronDown, 
  ChevronUp, 
  AlertCircle, 
  PlayCircle, 
  Hourglass, 
  Edit, 
  Check, 
  X, 
  PlusCircle, 
  Sparkles,
  Globe,
  GraduationCap,
  Award,
  BookOpen,
  Briefcase,
  ExternalLink,
  Compass,
  Loader2,
  HelpCircle,
  Lightbulb,
  Cpu
} from "lucide-react";
import { Task, TaskStep, UserProfile } from "../types";
import { getBehavioralDiagnostic } from "../lib/behaviorEngine";
import { initAuth, googleSignIn } from "../lib/firebaseAuth";
import { createCalendarEvent } from "../lib/calendarService";

const formatInlineBold = (str: string): string => {
  return str.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
};

const renderSimpleMarkdown = (text: string) => {
  if (!text) return null;
  const lines = text.split("\n");
  return lines.map((line, idx) => {
    const trimmed = line.trim();
    if (trimmed.startsWith("### ")) {
      return (
        <h4 key={idx} className="text-xs font-bold text-slate-200 mt-3 mb-1 font-mono uppercase tracking-wider">
          {trimmed.replace("### ", "")}
        </h4>
      );
    }
    if (trimmed.startsWith("## ")) {
      return (
        <h3 key={idx} className="text-sm font-extrabold text-white mt-4 mb-2 font-mono tracking-tight">
          {trimmed.replace("## ", "")}
        </h3>
      );
    }
    if (trimmed.startsWith("# ")) {
      return (
        <h2 key={idx} className="text-base font-black text-white mt-4 mb-2 font-mono tracking-tight">
          {trimmed.replace("# ", "")}
        </h2>
      );
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      const bulletText = trimmed.replace(/^[-*]\s+/, "");
      return (
        <div key={idx} className="flex items-start gap-1.5 ml-2 my-1 text-slate-300">
          <span className="text-orange-400 font-bold">•</span>
          <span className="flex-1 text-[11px] font-sans" dangerouslySetInnerHTML={{ __html: formatInlineBold(bulletText) }} />
        </div>
      );
    }
    if (!trimmed) return <div key={idx} className="h-2" />;
    return (
      <p key={idx} className="text-[11px] text-slate-300 font-sans leading-relaxed my-1.5" dangerouslySetInnerHTML={{ __html: formatInlineBold(trimmed) }} />
    );
  });
};

const getFrontendDecomposedSteps = (title: string, category: string): TaskStep[] => {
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
};

interface MissionEngineProps {
  tasks: Task[];
  onTasksChange: () => void;
  profile?: UserProfile | null;
}

export default function MissionEngine({ tasks, onTasksChange, profile }: MissionEngineProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingStepsTaskId, setEditingStepsTaskId] = useState<string | null>(null);
  const [tempSteps, setTempSteps] = useState<TaskStep[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<Task["category"]>("execution");
  const [newUrgency, setNewUrgency] = useState<Task["urgency"]>("medium");
  const [newTime, setNewTime] = useState(60);
  const [newDeadline, setNewDeadline] = useState("Today");

  const [loading, setLoading] = useState(false);

  // Auth states for Google Calendar Integration
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // New Deadline Schedule dropdown states
  const todayDateStr = new Date().toISOString().split("T")[0];
  const [dateSelection, setDateSelection] = useState(todayDateStr);
  const [customDateValue, setCustomDateValue] = useState(todayDateStr);
  const [timeSelection, setTimeSelection] = useState("17:00");
  const [customTimeValue, setCustomTimeValue] = useState("17:00");
  const [addToCalendar, setAddToCalendar] = useState(true);
  const [calendarSyncStatus, setCalendarSyncStatus] = useState<{
    type: "success" | "error" | "syncing" | null;
    message: string | null;
  }>({ type: null, message: null });

  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, cachedToken) => {
        setUser(currentUser);
        setToken(cachedToken);
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const [diagnosticTab, setDiagnosticTab] = useState<"opportunities" | "risks" | "career">("opportunities");

  // States and action handler for Topic Mastery & Research features
  const [draftMastery, setDraftMastery] = useState<Record<string, number>>({});
  const [draftSurf, setDraftSurf] = useState<Record<string, boolean>>({});
  const [researchLoadingId, setResearchLoadingId] = useState<string | null>(null);
  const [researchErrorId, setResearchErrorId] = useState<string | null>(null);

  // States for Stuck Roadblock Guided Intervention
  const [stuckReasonId, setStuckReasonId] = useState<Record<string, string>>({});
  const [customStuckText, setCustomStuckText] = useState<Record<string, string>>({});
  const [stuckLoadingId, setStuckLoadingId] = useState<string | null>(null);
  const [stuckErrorId, setStuckErrorId] = useState<string | null>(null);

  // States for Task Editing
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<Task["category"]>("execution");
  const [editUrgency, setEditUrgency] = useState<Task["urgency"]>("medium");
  const [editTimeAllocated, setEditTimeAllocated] = useState(60);
  const [editDeadline, setEditDeadline] = useState("");

  const startEditingTask = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditUrgency(task.urgency);
    setEditTimeAllocated(task.timeAllocated);
    
    // Parse the existing deadline into a datetime-local format if possible
    let initialDeadline = "";
    if (task.deadline) {
      const cleanDeadline = task.deadline.replace("@", "");
      const d = new Date(cleanDeadline);
      if (!isNaN(d.getTime())) {
        const tzoffset = d.getTimezoneOffset() * 60000;
        initialDeadline = (new Date(d.getTime() - tzoffset)).toISOString().slice(0, 16);
      } else {
        const now = new Date();
        const tzoffset = now.getTimezoneOffset() * 60000;
        initialDeadline = (new Date(now.getTime() - tzoffset)).toISOString().slice(0, 16);
      }
    } else {
      const now = new Date();
      const tzoffset = now.getTimezoneOffset() * 60000;
      initialDeadline = (new Date(now.getTime() - tzoffset)).toISOString().slice(0, 16);
    }
    setEditDeadline(initialDeadline);
  };

  const cancelEditingTask = () => {
    setEditingTaskId(null);
  };

  const handleSaveTaskEdit = async (taskId: string) => {
    let formattedDeadline = editDeadline;
    if (editDeadline) {
      try {
        const d = new Date(editDeadline);
        if (!isNaN(d.getTime())) {
          const dayLabel = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
          const timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          formattedDeadline = `${dayLabel} @ ${timeLabel}`;
        }
      } catch (e) {
        console.warn("Failed to format deadline", e);
      }
    }

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory,
          urgency: editUrgency,
          timeAllocated: Number(editTimeAllocated),
          deadline: formattedDeadline.trim()
        })
      });
      if (response.ok) {
        setEditingTaskId(null);
        onTasksChange();
      } else {
        const errData = await response.json().catch(() => ({}));
        console.warn("Failed to save task edit:", errData.error);
      }
    } catch (err) {
      console.warn("Failed to save task edits", err);
    }
  };

  const handleStuckAnalysis = async (taskId: string) => {
    const selected = stuckReasonId[taskId] || "overwhelmed";
    let finalReason = selected;
    if (selected === "custom") {
      finalReason = customStuckText[taskId] || "";
    } else {
      const presetLabels: Record<string, string> = {
        overwhelmed: "Feeling overwhelmed / Not sure where to start / Scope is too big",
        energy: "Lack of energy / Exhausted / Low physical or mental battery",
        technical: "Technical roadblock / Stuck on a bug / Syntax or logical error",
        distracted: "Distracted / Procrastinating / Avoiding starting the task"
      };
      finalReason = presetLabels[selected] || selected;
    }

    if (!finalReason.trim()) {
      setStuckErrorId(`${taskId}:Please enter or select a reason for being stuck.`);
      return;
    }

    setStuckLoadingId(taskId);
    setStuckErrorId(null);

    try {
      const response = await fetch(`/api/tasks/${taskId}/stuck-guide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: finalReason })
      });

      if (response.ok) {
        onTasksChange();
      } else {
        const errData = await response.json();
        setStuckErrorId(`${taskId}:${errData.error || "Failed to generate stuck guidance."}`);
      }
    } catch (err) {
      console.warn("Failed to submit stuck reason", err);
      setStuckErrorId(`${taskId}:Network timeout or server communication failure.`);
    } finally {
      setStuckLoadingId(null);
    }
  };

  const handleInjectMicroStep = async (task: Task) => {
    if (!task.stuckMicroStep) return;

    const newStepObj: TaskStep = {
      id: `step-${Date.now()}`,
      text: `🏁 START HERE: ${task.stuckMicroStep}`,
      completed: false
    };

    const currentSteps = task.steps || [];
    const updatedSteps = [newStepObj, ...currentSteps];

    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          steps: updatedSteps
        })
      });

      if (response.ok) {
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to inject micro step", err);
    }
  };

  const handleClearStuckGuide = async (taskId: string) => {
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stuckReason: "",
          stuckGuidance: "",
          stuckMicroStep: ""
        })
      });
      if (response.ok) {
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to clear stuck guide", err);
    }
  };

  const handleResearchTask = async (taskId: string, mastery: number, surf: boolean) => {
    setResearchLoadingId(taskId);
    setResearchErrorId(null);
    try {
      const response = await fetch(`/api/tasks/${taskId}/research`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          masteryLevel: mastery,
          surfPermitted: surf
        })
      });
      if (response.ok) {
        onTasksChange();
      } else {
        const errData = await response.json();
        setResearchErrorId(`${taskId}:${errData.error || "Failed to complete web surfing analysis."}`);
      }
    } catch (err) {
      console.warn("Failed to complete research", err);
      setResearchErrorId(`${taskId}:Network timeout or API communication failure.`);
    } finally {
      setResearchLoadingId(null);
    }
  };

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    setLoading(true);
    setCalendarSyncStatus({ type: null, message: null });

    const finalDate = dateSelection === "custom" ? customDateValue : dateSelection;
    const finalTime = timeSelection === "custom" ? customTimeValue : timeSelection;
    
    let formattedDeadline = "Today";
    try {
      const d = new Date(`${finalDate}T${finalTime}`);
      const dayLabel = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
      const timeLabel = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      formattedDeadline = `${dayLabel} @ ${timeLabel}`;
    } catch (e) {
      console.warn("Failed to format deadline", e);
    }

    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory,
          urgency: newUrgency,
          timeAllocated: Number(newTime),
          deadline: formattedDeadline
        })
      });

      if (response.ok) {
        // Now attempt Google Calendar sync if token and checkbox are set
        if (addToCalendar && token) {
          setCalendarSyncStatus({ type: "syncing", message: "Writing event to Google Calendar..." });
          try {
            const startDateTime = new Date(`${finalDate}T${finalTime}`);
            const endDateTime = new Date(startDateTime.getTime() + Number(newTime) * 60 * 1000);
            
            await createCalendarEvent(token, {
              title: newTitle.trim(),
              description: `Cognitive Task created via HumanOS Companion. Allocated focus: ${newTime} minutes. Urgency: ${newUrgency}.`,
              startTime: startDateTime.toISOString(),
              endTime: endDateTime.toISOString()
            });
            setCalendarSyncStatus({ type: "success", message: "Task added & Google Calendar synced!" });
            
            // Wait 1.5s for success animation/indication
            await new Promise((resolve) => setTimeout(resolve, 1500));
          } catch (err: any) {
            console.warn("Google Calendar sync error:", err);
            setCalendarSyncStatus({
              type: "error",
              message: `Task added locally, but Google Calendar sync failed: ${err.message || err}`
            });
            // Don't close immediately so they can see the error
            setLoading(false);
            onTasksChange();
            return;
          }
        }

        // Reset fields
        setNewTitle("");
        setNewTime(60);
        // Reset dropdown dates to today/default
        const currentToday = new Date().toISOString().split("T")[0];
        setDateSelection(currentToday);
        setCustomDateValue(currentToday);
        setTimeSelection("17:00");
        setCustomTimeValue("17:00");
        setCalendarSyncStatus({ type: null, message: null });
        setIsAdding(false);
        onTasksChange();
      } else {
        const errData = await response.json().catch(() => ({}));
        setCalendarSyncStatus({ type: "error", message: errData.error || "Failed to add task." });
      }
    } catch (err: any) {
      console.warn("Failed to add task:", err);
      setCalendarSyncStatus({ type: "error", message: "Network error. Failed to add task." });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (id: string, currentStatus: Task["status"]) => {
    let nextStatus: Task["status"] = "todo";
    if (currentStatus === "todo") nextStatus = "in_progress";
    else if (currentStatus === "in_progress") nextStatus = "done";
    else nextStatus = "todo";

    try {
      await fetch(`/api/tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus })
      });
      onTasksChange();
    } catch (err) {
      console.warn("Failed to update status", err);
    }
  };

  const handleLogTime = async (id: string, currentSpent: number) => {
    try {
      await fetch(`/api/tasks/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeSpent: currentSpent + 15 }) // Increments of 15m
      });
      onTasksChange();
    } catch (err) {
      console.warn("Failed to log duration", err);
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: "DELETE" });
      if (res.ok) {
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to erase task", err);
    }
  };

  const handleToggleStep = async (taskId: string, stepId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task || !task.steps) return;
    const updatedSteps = task.steps.map(s => s.id === stepId ? { ...s, completed: !s.completed } : s);
    
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: updatedSteps })
      });
      if (response.ok) {
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to toggle step", err);
    }
  };

  const handleDecomposeTask = async (task: Task) => {
    const generatedSteps = getFrontendDecomposedSteps(task.title, task.category);
    try {
      const response = await fetch(`/api/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: generatedSteps })
      });
      if (response.ok) {
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to decompose task", err);
    }
  };

  const handleStartEditingSteps = (task: Task) => {
    setEditingStepsTaskId(task.id);
    setTempSteps(task.steps ? [...task.steps] : getFrontendDecomposedSteps(task.title, task.category));
  };

  const handleSaveSteps = async (taskId: string) => {
    const finalSteps = tempSteps.filter(s => s.text.trim() !== "");
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps: finalSteps })
      });
      if (response.ok) {
        setEditingStepsTaskId(null);
        onTasksChange();
      }
    } catch (err) {
      console.warn("Failed to save steps", err);
    }
  };

  const handleCancelEditingSteps = () => {
    setEditingStepsTaskId(null);
    setTempSteps([]);
  };

  const handleAddTempStep = () => {
    setTempSteps([
      ...tempSteps,
      { id: `temp-step-${Date.now()}-${Math.floor(Math.random() * 1000)}`, text: "", completed: false }
    ]);
  };

  const handleUpdateTempStepText = (id: string, text: string) => {
    setTempSteps(tempSteps.map(s => s.id === id ? { ...s, text } : s));
  };

  const handleDeleteTempStep = (id: string) => {
    setTempSteps(tempSteps.filter(s => s.id !== id));
  };

  // UI styling guides
  const categoryBadges = {
    preparation: "bg-purple-500/10 text-purple-400 border-purple-500/20",
    execution: "bg-blue-500/10 text-blue-400 border-blue-500/20",
    review: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
    emergency: "bg-red-500/10 text-red-400 border-red-500/20"
  };

  const urgencyLevels = {
    low: "text-slate-400 bg-white/5 border-white/10",
    medium: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    high: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    critical: "text-red-400 bg-red-500/10 border-red-500/20 glow-text-red"
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-xl p-5 relative overflow-hidden">
      
      {/* Title block */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5 mb-4">
        <div>
          <h2 className="text-xs font-bold font-mono tracking-widest text-slate-400 uppercase flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-blue-400 animate-pulse" />
            MISSION TASK ENGINE
          </h2>
          <p className="text-[10px] text-slate-500 font-mono">Active targets loaded: {tasks.filter(t=>t.status !== 'done').length} uncompleted</p>
        </div>

        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 text-[10px] bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 text-blue-400 hover:text-white px-2.5 py-1.5 rounded-lg transition-all cursor-pointer font-mono font-bold tracking-wider"
        >
          {isAdding ? (
            <>
              COLLAPSE <ChevronUp className="w-3 h-3" />
            </>
          ) : (
            <>
              APPEND TARGET <Plus className="w-3 h-3" />
            </>
          )}
        </button>
      </div>

      {/* Adding form drawer */}
      {isAdding && (
        <form onSubmit={handleAddTask} className="bg-black/40 border border-white/10 rounded-lg p-4 mb-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Objective Title</label>
              <input
                type="text"
                required
                placeholder="Study formulas, fix stripe demo..."
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Deadline Schedule</label>
              <div className="grid grid-cols-2 gap-2">
                {/* Date Dropdown */}
                <div>
                  <select
                    value={dateSelection}
                    onChange={(e) => {
                      setDateSelection(e.target.value);
                      if (e.target.value !== "custom") {
                        setCustomDateValue(e.target.value);
                      }
                    }}
                    className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 font-mono"
                  >
                    {/* Generate the next 10 days */}
                    {Array.from({ length: 10 }).map((_, i) => {
                      const d = new Date();
                      d.setDate(d.getDate() + i);
                      const yyyy = d.getFullYear();
                      const mm = String(d.getMonth() + 1).padStart(2, '0');
                      const dd = String(d.getDate()).padStart(2, '0');
                      const dateStr = `${yyyy}-${mm}-${dd}`;
                      
                      let label = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
                      if (i === 0) label = `Today (${label})`;
                      else if (i === 1) label = `Tomorrow (${label})`;
                      
                      return (
                        <option key={dateStr} value={dateStr} className="bg-slate-950 text-white">
                          {label}
                        </option>
                      );
                    })}
                    <option value="custom" className="bg-slate-950 text-white font-sans">Pick custom date...</option>
                  </select>

                  {/* Custom Date Input if selected */}
                  {dateSelection === "custom" && (
                    <input
                      type="date"
                      value={customDateValue}
                      onChange={(e) => setCustomDateValue(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white mt-1.5 focus:outline-none focus:border-blue-500/50 font-mono"
                    />
                  )}
                </div>

                {/* Time Dropdown */}
                <div>
                  <select
                    value={timeSelection}
                    onChange={(e) => {
                      setTimeSelection(e.target.value);
                      if (e.target.value !== "custom") {
                        setCustomTimeValue(e.target.value);
                      }
                    }}
                    className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 font-mono"
                  >
                    {/* Prepopulated time intervals */}
                    {Array.from({ length: 24 }).map((_, i) => {
                      const hourVal = String(i).padStart(2, '0');
                      const ampm = i >= 12 ? 'PM' : 'AM';
                      const displayHour = i % 12 === 0 ? 12 : i % 12;
                      const displayStr = `${displayHour}:00 ${ampm}`;
                      const valStr = `${hourVal}:00`;
                      return (
                        <option key={valStr} value={valStr} className="bg-slate-950 text-white">
                          {displayStr}
                        </option>
                      );
                    })}
                    {/* Add standard half-hour ones for common deadlines */}
                    <option value="08:30" className="bg-slate-950 text-white">08:30 AM</option>
                    <option value="12:30" className="bg-slate-950 text-white">12:30 PM</option>
                    <option value="17:30" className="bg-slate-950 text-white">05:30 PM</option>
                    <option value="23:59" className="bg-slate-950 text-white">11:59 PM</option>
                    <option value="custom" className="bg-slate-950 text-white font-sans">Pick custom time...</option>
                  </select>

                  {/* Custom Time Input if selected */}
                  {timeSelection === "custom" && (
                    <input
                      type="time"
                      value={customTimeValue}
                      onChange={(e) => setCustomTimeValue(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white mt-1.5 focus:outline-none focus:border-blue-500/50 font-mono"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as Task["category"])}
                className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500/50"
              >
                <option value="preparation">⚙️ Prep</option>
                <option value="execution">⚡ Execution</option>
                <option value="review">🔍 Review</option>
                <option value="emergency">🚨 Emergency</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Priority</label>
              <select
                value={newUrgency}
                onChange={(e) => setNewUrgency(e.target.value as Task["urgency"])}
                className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-blue-500/50"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">🚨 Critical</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Allocated (m)</label>
              <input
                type="number"
                min="5"
                value={newTime}
                onChange={(e) => setNewTime(Number(e.target.value))}
                className="w-full bg-black/60 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50"
              />
            </div>
          </div>

          {/* Google Calendar Sync Section */}
          <div className="border-t border-white/5 pt-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="addToCalendarCheckbox"
                checked={addToCalendar}
                disabled={!token}
                onChange={(e) => setAddToCalendar(e.target.checked)}
                className="rounded border-white/10 bg-black/60 text-blue-500 focus:ring-0 w-3.5 h-3.5 cursor-pointer"
              />
              <label 
                htmlFor="addToCalendarCheckbox" 
                className={`text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
                  token ? "text-slate-300" : "text-slate-500 line-through"
                }`}
              >
                <Calendar className="w-3.5 h-3.5 text-blue-400" />
                Sync to Google Calendar
              </label>
            </div>

            {/* Authentication feedback/actions */}
            {!token ? (
              <div className="flex items-center gap-1.5 text-[10px] text-slate-400 bg-white/5 px-2 py-1 rounded border border-white/10">
                <span className="font-mono text-slate-500">Not Synced</span>
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={async () => {
                    setIsLoggingIn(true);
                    try {
                      const res = await googleSignIn();
                      if (res) {
                        setUser(res.user);
                        setToken(res.accessToken);
                      }
                    } catch (e) {
                      console.warn(e);
                    } finally {
                      setIsLoggingIn(false);
                    }
                  }}
                  className="text-blue-400 hover:underline font-bold"
                >
                  {isLoggingIn ? "Connecting..." : "Connect Google Calendar"}
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Calendar Connected ({user?.email || "Google"})
              </div>
            )}
          </div>

          {/* Sync Status Notifications inside adding drawer */}
          {calendarSyncStatus.type && (
            <div className={`p-2 rounded text-xs flex items-center gap-2 font-mono ${
              calendarSyncStatus.type === "success" 
                ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-300" 
                : calendarSyncStatus.type === "error"
                ? "bg-red-500/10 border border-red-500/20 text-red-300"
                : "bg-blue-500/10 border border-blue-500/20 text-blue-300 animate-pulse"
            }`}>
              {calendarSyncStatus.type === "syncing" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {calendarSyncStatus.type === "success" && <Check className="w-3.5 h-3.5 text-emerald-400" />}
              {calendarSyncStatus.type === "error" && <AlertCircle className="w-3.5 h-3.5 text-red-400" />}
              <span>{calendarSyncStatus.message}</span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={loading}
              className="bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/50 text-blue-400 px-4 py-1.5 rounded-lg text-xs font-bold tracking-widest uppercase transition-all disabled:opacity-50 cursor-pointer"
            >
              Add Objective
            </button>
          </div>
        </form>
      )}

      {/* Backlog Item Stack */}
      <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
        {tasks.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-white/10 rounded-lg">
            <AlertCircle className="w-6 h-6 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-500 font-mono">No active targets synced. Seed scenarios to initialize grid.</p>
          </div>
        ) : (
          tasks.map((task) => {
            const hasSteps = task.steps && task.steps.length > 0;
            const completedSteps = task.steps ? task.steps.filter(s => s.completed).length : 0;
            const totalSteps = task.steps ? task.steps.length : 0;
            const stepsPercent = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;
            const isEditingThisTask = editingStepsTaskId === task.id;

            return (
              <div
                key={task.id}
                className={`p-3.5 rounded-xl border bg-white/5 border-white/5 hover:border-white/10 transition-all flex flex-col gap-3.5 ${
                  task.status === "done" ? "opacity-50 hover:opacity-75" : ""
                }`}
              >
                
                {/* Main Task Header Row */}
                {editingTaskId === task.id ? (
                  /* Edit Mode Header Row */
                  <div className="flex flex-col gap-3.5 bg-black/40 p-4 rounded-xl border border-blue-500/20">
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <span className="text-[10px] font-mono text-blue-400 uppercase tracking-widest font-bold flex items-center gap-1.5">
                        <Edit className="w-3.5 h-3.5 text-blue-400 animate-pulse" /> Edit Objective Parameters
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveTaskEdit(task.id)}
                          className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded flex items-center gap-1 cursor-pointer transition-all"
                          title="Save changes"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={cancelEditingTask}
                          className="px-2.5 py-1 text-[10px] font-mono font-bold uppercase bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10 rounded flex items-center gap-1 cursor-pointer transition-all"
                          title="Cancel editing"
                        >
                          <X className="w-3 h-3" /> Cancel
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">Objective Title</label>
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          className="w-full bg-black/60 border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 font-sans"
                          placeholder="Task title..."
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">Deadline / Schedule (Pick Date & Time)</label>
                        <input
                          type="datetime-local"
                          value={editDeadline}
                          onChange={(e) => setEditDeadline(e.target.value)}
                          className="w-full bg-black/60 border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 font-mono cursor-pointer scheme-dark"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      <div className="space-y-1">
                        <label className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">Allocated Time (mins)</label>
                        <input
                          type="number"
                          value={editTimeAllocated}
                          onChange={(e) => setEditTimeAllocated(Number(e.target.value))}
                          className="w-full bg-black/60 border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 font-mono"
                          min="5"
                          max="480"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">Category</label>
                        <select
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as any)}
                          className="w-full bg-black/80 border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 cursor-pointer font-sans"
                        >
                          <option value="preparation">Preparation</option>
                          <option value="execution">Execution</option>
                          <option value="review">Review</option>
                          <option value="emergency">Emergency</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[9px] font-mono text-slate-500 uppercase tracking-wider">Priority / Urgency</label>
                        <select
                          value={editUrgency}
                          onChange={(e) => setEditUrgency(e.target.value as any)}
                          className="w-full bg-black/80 border border-white/10 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500/50 cursor-pointer font-sans"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                          <option value="critical">Critical</option>
                        </select>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Normal Task Header Row */
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Task Title & State Button */}
                    <div className="flex items-start gap-3 flex-1">
                      <button
                        onClick={() => handleUpdateStatus(task.id, task.status)}
                        className="mt-0.5 cursor-pointer text-slate-500 hover:text-blue-400 transition-colors flex-shrink-0"
                      >
                        {task.status === "done" ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 glow-text-green" />
                        ) : task.status === "in_progress" ? (
                          <PlayCircle className="w-5 h-5 text-yellow-500 animate-pulse" />
                        ) : (
                          <div className="w-5 h-5 rounded-full border border-white/20 hover:border-blue-400" />
                        )}
                      </button>

                      <div className="space-y-1 min-w-0 flex-1">
                        <h3 className={`text-xs font-semibold text-white truncate ${task.status === "done" ? "line-through text-slate-500 font-normal" : ""}`}>
                          {task.title}
                        </h3>
                        
                        {/* Category & Urgency Badges */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`text-[9px] font-mono border px-2 py-0.5 rounded-full ${categoryBadges[task.category]}`}>
                            {task.category.toUpperCase()}
                          </span>
                          <span className={`text-[9px] font-mono border px-2 py-0.5 rounded-full ${urgencyLevels[task.urgency]}`}>
                            {task.urgency.toUpperCase()}
                          </span>
                          <span className="text-[9px] text-slate-500 font-mono flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-600" /> {task.deadline}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Time stats & failure risk metric */}
                    <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 border-white/5 pt-2 md:pt-0">
                      
                      {/* Time allocation stats */}
                      <div className="flex items-center gap-3 font-mono">
                        <div className="text-right">
                          <div className="text-[9px] text-slate-500 uppercase tracking-widest">DUR / ALLOC</div>
                          <div className="text-xs text-slate-300 font-bold">
                            {task.timeSpent}m / <span className="text-blue-400">{task.timeAllocated}m</span>
                          </div>
                        </div>
                        {task.status !== "done" && (
                          <button
                            onClick={() => handleLogTime(task.id, task.timeSpent)}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
                            title="Log 15m effort"
                          >
                            <Hourglass className="w-3.5 h-3.5 text-blue-400" />
                          </button>
                        )}
                      </div>

                      {/* AI Failure Rate warning meter */}
                      {task.status !== "done" ? (
                        <div className="w-16 text-center font-mono">
                          <span className="text-[9px] text-slate-500 uppercase tracking-widest">RISK</span>
                          <div className={`text-xs font-bold ${
                            task.predictedFailureRate > 70 
                              ? "text-red-400 glow-text-red" 
                              : task.predictedFailureRate > 45 
                                ? "text-orange-400" 
                                : "text-emerald-400"
                          }`}>
                            {task.predictedFailureRate}%
                          </div>
                        </div>
                      ) : (
                        <div className="text-right font-mono flex items-center gap-1.5">
                          <span className="text-[9px] text-slate-500 uppercase tracking-widest hidden sm:inline">SPEED:</span>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await fetch(`/api/tasks/${task.id}`, {
                                  method: "PUT",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ completedOnTime: !task.completedOnTime })
                                });
                                onTasksChange();
                              } catch (err) {
                                console.warn("Failed to toggle completion timeliness", err);
                              }
                            }}
                            className={`px-2 py-1 rounded text-[9px] font-mono font-bold uppercase transition-all flex items-center gap-1 cursor-pointer border ${
                              task.completedOnTime
                                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20"
                                : "bg-red-500/10 border-red-500/20 text-red-400 hover:bg-red-500/20"
                            }`}
                            title="Click to toggle On-Time / Off-Time performance override"
                          >
                            {task.completedOnTime ? "🟢 On Time" : "🔴 Off Time"}
                          </button>
                        </div>
                      )}

                      {/* Action buttons (Edit & Delete) */}
                      <div className="flex items-center gap-1.5">
                        {/* Edit button */}
                        <button
                          onClick={() => startEditingTask(task)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-blue-500/10 text-slate-500 hover:text-blue-400 transition-all border border-white/10 hover:border-blue-500/20 cursor-pointer"
                          title="Edit Objective"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete button */}
                        <button
                          onClick={() => handleDeleteTask(task.id)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all border border-white/10 hover:border-red-500/20 cursor-pointer"
                          title="Erase Objective"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Sub-steps / Task Decomposer Panel */}
                <div className="border-t border-white/5 pt-3.5">
                  {hasSteps ? (
                    <div>
                      {/* Decomposition Header */}
                      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-2.5">
                        <span className="flex items-center gap-1.5 uppercase font-bold text-slate-400">
                          <Sparkles className="w-3 h-3 text-blue-400" /> Task Decomposition
                        </span>
                        <span className="text-slate-500">{completedSteps}/{totalSteps} Steps ({stepsPercent}%)</span>
                      </div>

                      {/* Decomposition Progress Bar */}
                      <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden mb-3.5 border border-white/5">
                        <div 
                          className="bg-blue-500 h-full rounded-full transition-all duration-300" 
                          style={{ width: `${stepsPercent}%` }} 
                        />
                      </div>

                      {/* Steps View or Editing Form */}
                      {isEditingThisTask ? (
                        <div className="space-y-2 mb-3 bg-black/30 p-3 rounded-lg border border-white/5">
                          <div className="space-y-1.5">
                            {tempSteps.map((step, sIdx) => (
                              <div key={step.id} className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-slate-600 w-4">
                                  {sIdx + 1}.
                                </span>
                                <input
                                  type="text"
                                  value={step.text}
                                  onChange={(e) => handleUpdateTempStepText(step.id, e.target.value)}
                                  placeholder="Step instruction..."
                                  className="flex-1 bg-black/60 border border-white/10 rounded px-2.5 py-1 text-xs text-white focus:outline-none focus:border-blue-500/50 font-mono"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTempStep(step.id)}
                                  className="p-1 hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors rounded"
                                  title="Remove step"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                          
                          <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-white/5">
                            <button
                              type="button"
                              onClick={handleAddTempStep}
                              className="flex items-center gap-1.5 text-[10px] text-blue-400 hover:text-blue-300 font-mono font-bold transition-all cursor-pointer"
                            >
                              <PlusCircle className="w-3.5 h-3.5" /> ADD NEW STEP
                            </button>
                            
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveSteps(task.id)}
                                className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={handleCancelEditingSteps}
                                className="px-3 py-1 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Normal Steps Checkbox Checklist */
                        <div className="space-y-2 pl-1">
                          <div className="space-y-1.5">
                            {task.steps!.map((step) => (
                              <div 
                                key={step.id} 
                                className="flex items-start gap-2.5 text-xs text-slate-300 transition-all hover:text-white"
                              >
                                <button
                                  type="button"
                                  onClick={() => handleToggleStep(task.id, step.id)}
                                  className={`mt-0.5 w-3.5 h-3.5 rounded border flex items-center justify-center hover:border-blue-400 transition-all cursor-pointer text-blue-400 flex-shrink-0 ${
                                    step.completed ? "border-blue-500/40 bg-blue-500/10" : "border-white/20 bg-white/2"
                                  }`}
                                >
                                  {step.completed && <Check className="w-2.5 h-2.5" />}
                                </button>
                                <span className={`flex-1 leading-relaxed font-mono text-[11px] ${step.completed ? "line-through text-slate-500" : ""}`}>
                                  {step.text}
                                </span>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center gap-3 mt-3 pt-2 border-t border-white/5">
                            <button
                              type="button"
                              onClick={() => handleStartEditingSteps(task)}
                              className="flex items-center gap-1.5 text-[9px] text-slate-400 hover:text-blue-400 font-mono font-bold transition-colors cursor-pointer uppercase tracking-wider"
                            >
                              <Edit className="w-3 h-3" /> Customize Steps
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* No Steps state: trigger automatic or custom decomposition */
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/2 border border-white/5 rounded-xl p-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 animate-pulse" />
                        <span className="text-[10px] font-mono text-slate-500 truncate">
                          {task.timeAllocated >= 90 
                            ? "Heavy task detected. Highly recommended to decompose." 
                            : "Microtask ready. Optional sub-step checklist available."}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDecomposeTask(task)}
                        className="px-3 py-1 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 text-blue-400 hover:text-white rounded text-[10px] font-mono font-bold uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap self-start sm:self-auto"
                      >
                        Decompose Target
                      </button>
                    </div>
                  )}
                </div>

                {/* Roadblock Analysis & Guided Solution */}
                {task.status !== "done" && (
                  <div className="border-t border-white/5 pt-3.5 mt-3.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 mb-2.5">
                      <HelpCircle className="w-3.5 h-3.5 text-orange-400" />
                      <span className="uppercase font-bold text-slate-400 tracking-wider">FRICTION DETECTOR</span>
                    </div>

                    {!task.stuckGuidance ? (
                      <div className="bg-black/40 border border-white/5 rounded-xl p-3.5 space-y-3">
                        <p className="text-[10px] text-slate-400 font-mono">
                          What is holding you back from completing this task? Select or type your friction point:
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {[
                            { key: "overwhelmed", label: "😣 Feeling Overwhelmed" },
                            { key: "energy", label: "🔋 Low Energy / Exhausted" },
                            { key: "technical", label: "💻 Technical Friction / Bug" },
                            { key: "distracted", label: "📱 Procrastinating / Distracted" },
                            { key: "custom", label: "✍️ Other / Custom Reason" }
                          ].map((opt) => {
                            const active = (stuckReasonId[task.id] || "overwhelmed") === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => setStuckReasonId({ ...stuckReasonId, [task.id]: opt.key })}
                                className={`p-2 rounded-lg text-left font-mono text-[10px] border transition-all cursor-pointer ${
                                  active
                                    ? "bg-orange-500/10 border-orange-500/40 text-orange-400 font-bold"
                                    : "bg-white/5 border-white/5 text-slate-400 hover:bg-white/10"
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        {(stuckReasonId[task.id] || "overwhelmed") === "custom" && (
                          <textarea
                            value={customStuckText[task.id] || ""}
                            onChange={(e) => setCustomStuckText({ ...customStuckText, [task.id]: e.target.value })}
                            placeholder="Type exactly what's blocking you..."
                            className="w-full h-16 bg-black/60 border border-white/10 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-orange-500/50 font-mono"
                          />
                        )}

                        {stuckErrorId && stuckErrorId.startsWith(task.id) && (
                          <div className="text-red-400 text-[10px] font-mono flex items-center gap-1.5 bg-red-500/5 p-2 rounded border border-red-500/10">
                            <AlertCircle className="w-3.5 h-3.5 animate-bounce" />
                            <span>{stuckErrorId.split(":")[1]}</span>
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={stuckLoadingId === task.id}
                          onClick={() => handleStuckAnalysis(task.id)}
                          className="w-full py-2 bg-orange-600/20 hover:bg-orange-600/30 border border-orange-500/40 hover:border-orange-500 hover:text-white text-orange-400 font-mono text-[10px] font-bold uppercase tracking-wider rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {stuckLoadingId === task.id ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-400" />
                              <span>Analyzing Friction Point...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                              <span>Analyze Friction & Guide Me</span>
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="bg-orange-500/5 border border-orange-500/20 rounded-xl p-4 space-y-4">
                        {/* Advisor Intervention Heading */}
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <div className="flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                            <span className="text-[9px] font-mono font-bold text-orange-400 uppercase tracking-widest">
                              Tactical Guidance Activated
                            </span>
                          </div>
                          <span className="text-[8px] bg-white/5 border border-white/5 text-slate-400 px-1.5 py-0.5 rounded font-mono uppercase tracking-wider truncate max-w-[150px]">
                            Blocker: {task.stuckReason}
                          </span>
                        </div>

                        {/* Guide Content */}
                        <div className="space-y-1">
                          {renderSimpleMarkdown(task.stuckGuidance)}
                        </div>

                        {/* Behavioral Twin Custom Productivity Tips */}
                        {task.behavioralTips && task.behavioralTips.length > 0 && (
                          <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-3.5 space-y-2.5">
                            <div className="flex items-center gap-1.5 border-b border-indigo-500/10 pb-1.5">
                              <Cpu className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                              <span className="text-[9px] font-mono font-bold text-indigo-300 uppercase tracking-widest">
                                Twin Behavioral Alignment Tips
                              </span>
                            </div>
                            <div className="space-y-2">
                              {task.behavioralTips.map((tip, idx) => (
                                <div key={idx} className="flex items-start gap-2 text-[10px] text-slate-300 font-mono leading-relaxed">
                                  <span className="text-indigo-400 font-bold shrink-0 mt-0.5">▪</span>
                                  <span>{tip}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Momentum Block */}
                        <div className="bg-black/60 border border-orange-500/20 rounded-lg p-3 space-y-2">
                          <span className="block text-[8px] text-slate-500 font-mono font-bold uppercase tracking-widest">
                            Recommended Tiny Starting Task (Zero Friction)
                          </span>
                          <p className="text-xs text-white font-mono font-medium border-l-2 border-orange-500 pl-2.5">
                            "{task.stuckMicroStep}"
                          </p>

                          <div className="flex flex-wrap gap-2 pt-1.5 border-t border-white/5 mt-1.5">
                            {task.steps?.some(s => s.text.includes(task.stuckMicroStep || "")) ? (
                              <div className="inline-flex items-center gap-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-1 rounded text-[9px] font-mono font-bold uppercase">
                                <Check className="w-3 h-3" /> Injected into Checklist
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleInjectMicroStep(task)}
                                className="inline-flex items-center gap-1.5 bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/20 text-orange-400 hover:text-white px-2.5 py-1 rounded text-[9px] font-mono font-bold uppercase tracking-wide transition-all cursor-pointer"
                              >
                                <PlusCircle className="w-3 h-3" /> Inject as Checklist Item #1
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleClearStuckGuide(task.id)}
                              className="inline-flex items-center gap-1 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white px-2 py-1 rounded text-[9px] font-mono font-bold uppercase tracking-wide transition-all cursor-pointer"
                            >
                              🔄 Re-Analyze Blockage
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Topic Mastery & Web Research Panel */}
                <div className="border-t border-white/5 pt-3.5 mt-3.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 mb-2.5">
                    <Globe className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="uppercase font-bold text-slate-400 tracking-wider">RESEARCH & MASTERY PORTAL</span>
                  </div>

                  <div className="bg-black/40 border border-white/5 rounded-xl p-3.5 space-y-3.5">
                    {/* Part A: Set Mastery Level & Surfing toggle */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <span className="block text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider">
                          Topic Mastery: <span className="text-indigo-400 font-bold">{draftMastery[task.id] !== undefined ? draftMastery[task.id] : (task.masteryLevel || 5)}/10</span>
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
                            const activeMastery = draftMastery[task.id] !== undefined ? draftMastery[task.id] : (task.masteryLevel || 5);
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => {
                                  setDraftMastery({ ...draftMastery, [task.id]: num });
                                  // Save immediately in the background
                                  fetch(`/api/tasks/${task.id}`, {
                                    method: "PUT",
                                    headers: { "Content-Type": "application/json" },
                                    body: JSON.stringify({ masteryLevel: num })
                                  }).then(() => onTasksChange());
                                }}
                                className={`w-7 h-7 text-[10px] font-mono font-bold rounded-lg flex items-center justify-center transition-all cursor-pointer ${
                                  activeMastery === num
                                    ? "bg-indigo-600 border border-indigo-400 text-white shadow-lg shadow-indigo-600/20"
                                    : "bg-white/5 border border-white/10 text-slate-400 hover:bg-white/10 hover:text-white"
                                }`}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                        <p className="text-[9px] text-slate-500 font-mono leading-tight">
                          {(draftMastery[task.id] !== undefined ? draftMastery[task.id] : (task.masteryLevel || 5)) <= 3 
                            ? "🌱 Novice/Conceptual: Learning foundations & key terminology." 
                            : (draftMastery[task.id] !== undefined ? draftMastery[task.id] : (task.masteryLevel || 5)) <= 7 
                              ? "⚡ Intermediate/Capable: Project-building & trace debugging proficiency." 
                              : "🚀 Advanced Expert: Scaled systems, heavy optimizations & technical lead."}
                        </p>
                      </div>

                      <div className="flex flex-col justify-between space-y-2.5">
                        <div 
                          onClick={() => {
                            const currentSurf = draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false);
                            const nextSurf = !currentSurf;
                            setDraftSurf({ ...draftSurf, [task.id]: nextSurf });
                            // Save immediately in the background
                            fetch(`/api/tasks/${task.id}`, {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ surfPermitted: nextSurf })
                            }).then(() => onTasksChange());
                          }}
                          className="flex items-start gap-2.5 bg-white/2 hover:bg-white/5 p-2.5 rounded-lg border border-white/5 cursor-pointer transition-all"
                        >
                          <div
                            className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center transition-all text-white flex-shrink-0 ${
                              (draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false)) 
                                ? "border-indigo-500 bg-indigo-600" 
                                : "border-white/20 bg-white/2"
                            }`}
                          >
                            {(draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false)) && <Check className="w-3 h-3" />}
                          </div>
                          <div className="font-mono text-[10px] leading-tight select-none">
                            <span className="text-slate-300 font-bold block uppercase tracking-wide">Permit Web Surfing</span>
                            <span className="text-slate-500 text-[9px]">Scour global indexes for real opportunities & tutorials.</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!(draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false)) || researchLoadingId === task.id}
                          onClick={() => {
                            const activeMastery = draftMastery[task.id] !== undefined ? draftMastery[task.id] : (task.masteryLevel || 5);
                            const activeSurf = draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false);
                            handleResearchTask(task.id, activeMastery, activeSurf);
                          }}
                          className={`w-full py-2 rounded-lg font-mono text-[10px] font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                            !(draftSurf[task.id] !== undefined ? draftSurf[task.id] : (task.surfPermitted || false))
                              ? "bg-white/5 text-slate-500 border border-white/5 cursor-not-allowed" 
                              : "bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/40 hover:text-white hover:border-indigo-500 shadow-md shadow-indigo-600/5 animate-pulse"
                          }`}
                        >
                          {researchLoadingId === task.id ? (
                            <>
                              <Loader2 className="w-3 h-3 animate-spin text-indigo-400" />
                              <span>Searching Real-time opportunity data...</span>
                            </>
                          ) : (
                            <>
                              <Compass className="w-3.5 h-3.5" />
                              <span>Surf Web & Map opportunities</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Research Errors */}
                    {researchErrorId && researchErrorId.startsWith(task.id) && (
                      <div className="p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 font-mono text-[10px] flex items-center gap-2">
                        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 animate-bounce" />
                        <span>{researchErrorId.split(":")[1]}</span>
                      </div>
                    )}

                    {/* Part B: Results render */}
                    {task.surfData ? (
                      <div className="space-y-4 pt-1">
                        {/* Notify banner */}
                        <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 font-mono text-[10px] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm shadow-indigo-500/5">
                          <div className="flex items-center gap-2 leading-relaxed">
                            <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse flex-shrink-0" />
                            <span>
                              <strong>OPPORTUNITY INTELLIGENCE BULLETIN:</strong> Mapped {task.surfData.opportunities?.length || 0} matching options & {task.surfData.studyMaterials?.length || 0} reviews for your <strong>Level {task.surfData.selectedMasteryWhenAnalyzed || task.masteryLevel || 5}/10</strong> capability!
                            </span>
                          </div>
                          <span className="text-[9px] text-slate-500 flex-shrink-0 uppercase font-bold bg-white/5 px-2 py-0.5 rounded-md border border-white/5">
                            {new Date(task.surfData.lastAnalyzedAt || "").toLocaleTimeString([], {hour: "2-digit", minute:"2-digit"})}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* 1. CURATED STUDY CONTENT */}
                          <div className="space-y-2">
                            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5 text-indigo-400" /> Curated Content To Study From
                            </span>
                            
                            <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                              {task.surfData.studyMaterials?.map((mat, idx) => (
                                <div key={idx} className="bg-white/2 border border-white/5 p-2.5 rounded-lg space-y-1.5 hover:bg-white/5 transition-all">
                                  <div className="flex items-start justify-between gap-2">
                                    <span className="font-bold text-[10px] text-slate-200 leading-snug">
                                      {mat.title}
                                    </span>
                                    <span className="text-[8px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded uppercase font-mono font-bold tracking-wide shrink-0">
                                      {mat.type}
                                    </span>
                                  </div>
                                  <div className="text-[9px] text-yellow-500/80 font-mono font-bold flex items-center gap-1">
                                    ⭐ {mat.reviewScore}
                                  </div>
                                  <p className="text-[9px] text-slate-400 font-mono leading-relaxed">
                                    {mat.description}
                                  </p>
                                  {mat.url && (
                                    <a
                                      href={mat.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[8px] text-indigo-400 hover:text-indigo-300 font-mono font-bold uppercase tracking-wider hover:underline"
                                    >
                                      <span>Acquire Material</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </a>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* 2. MATCHES & OPPORTUNITIES */}
                          <div className="space-y-2">
                            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-indigo-400" /> Opportunity & Job Matches
                            </span>

                            <div className="space-y-2 max-h-[190px] overflow-y-auto pr-1">
                              {task.surfData.opportunities?.map((opp, idx) => {
                                const isHighChance = opp.winningChances?.toLowerCase().includes("high") || opp.winningChances?.toLowerCase().includes("90%") || opp.winningChances?.toLowerCase().includes("85%");
                                const isLowChance = opp.winningChances?.toLowerCase().includes("low") || opp.winningChances?.toLowerCase().includes("15%") || opp.winningChances?.toLowerCase().includes("20%");
                                
                                return (
                                  <div key={idx} className="bg-white/2 border border-white/5 p-2.5 rounded-lg space-y-1.5 hover:bg-white/5 transition-all">
                                    <div className="flex items-start justify-between gap-2">
                                      <span className="font-bold text-[10px] text-slate-200 leading-snug">
                                        {opp.title}
                                      </span>
                                      <span className="text-[8px] bg-slate-800 border border-white/10 text-slate-300 px-1.5 py-0.5 rounded uppercase font-mono font-bold tracking-wide shrink-0">
                                        {opp.type}
                                      </span>
                                    </div>
                                    <div className="text-[9px] text-slate-400 font-mono leading-relaxed">
                                      <strong className="text-[8px] text-slate-500 uppercase font-bold tracking-wide block mb-0.5">Eligibility Parameters:</strong>
                                      {opp.eligibility}
                                    </div>
                                    <div className="text-[9px] font-mono leading-relaxed">
                                      <strong className="text-[8px] text-slate-500 uppercase font-bold tracking-wide block mb-0.5">Winning/Hiring Probability:</strong>
                                      <span className={isHighChance ? "text-emerald-400 font-bold" : isLowChance ? "text-red-400" : "text-yellow-500"}>
                                        {opp.winningChances}
                                      </span>
                                    </div>
                                    {opp.url && (
                                      <a
                                        href={opp.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-[8px] text-indigo-400 hover:text-indigo-300 font-mono font-bold uppercase tracking-wider hover:underline"
                                      >
                                        <span>Check Opportunity</span>
                                        <ExternalLink className="w-2.5 h-2.5" />
                                      </a>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                      </div>
                    ) : (
                      <div className="py-2 text-center text-slate-600 font-mono text-[9px] uppercase tracking-wider">
                        Awaiting your consent to crawl the web and suggest opportunity profiles
                      </div>
                    )}
                  </div>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* DYNAMIC AI COGNITIVE DIAGNOSTIC & FUTURE PATH REPORT */}
      {profile && profile.behaviors && profile.behaviors.length > 0 && (
        <div className="border-t border-white/5 pt-4 mt-4 space-y-2">
          <div className="flex items-center gap-1.5 text-indigo-400">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
            <span className="text-[10px] font-bold uppercase tracking-widest font-mono">Cognitive Behavior Suggestions Report</span>
          </div>

          <div className="bg-black/40 rounded-xl border border-white/5 p-3 space-y-2.5">
            {/* Diagnostic Tabs */}
            <div className="flex gap-1.5 border-b border-white/5 pb-2">
              {[
                { id: "opportunities", label: "📈 Opportunities", icon: Lightbulb },
                { id: "risks", label: "⚠️ Task Failure Risk", icon: ShieldAlert },
                { id: "career", label: "🔮 Future Career Path", icon: Briefcase }
              ].map((tab) => {
                const IconComponent = tab.icon;
                const isActive = diagnosticTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDiagnosticTab(tab.id as any)}
                    className={`flex-1 py-1.5 px-2 rounded-md flex items-center justify-center gap-1.5 text-[10px] font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-indigo-600/20 text-indigo-300 border border-indigo-500/30"
                        : "text-slate-400 hover:bg-white/5 border border-transparent"
                    }`}
                  >
                    <IconComponent className="w-3 h-3" />
                    <span>{tab.label.split(" ")[1] || tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Suggestions output */}
            <div className="text-[11px] text-slate-300 leading-relaxed font-sans max-h-[140px] overflow-y-auto pr-1 whitespace-pre-line">
              {diagnosticTab === "opportunities" && (
                <div className="space-y-1">
                  <p className="text-slate-500 font-mono font-bold text-[9px] uppercase tracking-wide">Opportunities Diagnostic:</p>
                  <p className="whitespace-pre-line">{getBehavioralDiagnostic(profile.behaviors).opportunity}</p>
                </div>
              )}
              {diagnosticTab === "risks" && (
                <div className="space-y-1">
                  <p className="text-slate-500 font-mono font-bold text-[9px] uppercase tracking-wide">Task Failure Risk Diagnostic:</p>
                  <p className="whitespace-pre-line">{getBehavioralDiagnostic(profile.behaviors).failureRisk}</p>
                </div>
              )}
              {diagnosticTab === "career" && (
                <div className="space-y-1">
                  <p className="text-slate-500 font-mono font-bold text-[9px] uppercase tracking-wide">Future Career Impact Diagnostic:</p>
                  <p className="whitespace-pre-line">{getBehavioralDiagnostic(profile.behaviors).careerPath}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
