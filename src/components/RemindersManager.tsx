import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell,
  BellRing,
  Calendar,
  CheckCircle,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Clock,
  Mail,
  CheckSquare,
  Sparkles,
  Loader2,
  ShieldCheck,
  Send,
  Sliders,
  Maximize2,
  Bookmark,
  Activity,
  Zap,
  CheckSquare as TaskIcon
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth, googleSignIn } from "../lib/firebaseAuth";
import { createCalendarEvent } from "../lib/calendarService";
import { createGoogleTask, sendGmailMessage } from "../lib/workspaceServices";
import { Reminder, Task } from "../types";

interface RemindersManagerProps {
  tasks: Task[];
  onTasksChange?: () => void;
}

export default function RemindersManager({ tasks, onTasksChange }: RemindersManagerProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Form states
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [urgency, setUrgency] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [type, setType] = useState<"work" | "task">("work");
  
  // Date and Time selection
  const todayStr = new Date().toISOString().split("T")[0];
  const [dateVal, setDateVal] = useState(todayStr);
  const [timeVal, setTimeVal] = useState("12:00");

  // Sync checkboxes
  const [syncCalendar, setSyncCalendar] = useState(true);
  const [syncTasks, setSyncTasks] = useState(false);
  const [syncGmail, setSyncGmail] = useState(false);

  // Status feedback
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  // Auth setup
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

  // Fetch reminders
  const fetchReminders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reminders");
      if (res.ok) {
        const data = await res.json();
        setReminders(data);
      }
    } catch (e) {
      console.warn("Failed to load reminders:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReminders();
    // Refresh reminders periodically to align with task creation
    const interval = setInterval(fetchReminders, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setApiError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
      }
    } catch (err: any) {
      setApiError(err.message || "Failed to authenticate with Google.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setLoading(true);
    setApiError(null);
    setSyncStatus("Scheduling reminder...");

    const scheduledDateTime = new Date(`${dateVal}T${timeVal}`);
    const selectedMethods: ("calendar" | "tasks" | "gmail")[] = [];
    if (syncCalendar && token) selectedMethods.push("calendar");
    if (syncTasks && token) selectedMethods.push("tasks");
    if (syncGmail && token) selectedMethods.push("gmail");

    try {
      // 1. Post to backend
      const response = await fetch("/api/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          notes: notes.trim(),
          datetime: scheduledDateTime.toISOString(),
          type,
          urgency,
          googleSyncMethods: selectedMethods,
        })
      });

      if (!response.ok) {
        throw new Error("Failed to store reminder on server.");
      }

      const createdReminder: Reminder = await response.json();

      // 2. Perform Google Workspace Synchronizations in parallel if authenticated
      if (token && selectedMethods.length > 0) {
        const syncPromises: Promise<any>[] = [];

        if (syncCalendar) {
          setSyncStatus("Creating Google Calendar Event...");
          const endDateTime = new Date(scheduledDateTime.getTime() + 30 * 60 * 1000); // 30 min duration
          syncPromises.push(
            createCalendarEvent(token, {
              title: `[HumanOS Reminder] ${title.trim()}`,
              description: `${notes.trim() || "Work reminder created via HumanOS Companion."}\nUrgency: ${urgency.toUpperCase()}`,
              startTime: scheduledDateTime.toISOString(),
              endTime: endDateTime.toISOString(),
            })
          );
        }

        if (syncTasks) {
          setSyncStatus("Creating Google Task...");
          syncPromises.push(
            createGoogleTask(token, "@default", {
              title: `[HumanOS] ${title.trim()}`,
              notes: `Urgent Reminder.\nNotes: ${notes.trim()}`,
              due: scheduledDateTime.toISOString(),
            })
          );
        }

        if (syncGmail && user?.email) {
          setSyncStatus("Dispatching Gmail reminder alert...");
          const emailSubject = `[HumanOS Alert] Urgent Work Reminder: ${title.trim()}`;
          const emailBody = `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #334155; background-color: #0f172a; color: #f8fafc; border-radius: 12px;">
              <h2 style="color: #38bdf8; border-bottom: 1px solid #334155; padding-bottom: 10px;">HumanOS Cognitive Reminder</h2>
              <p>Hello <strong>${user.displayName || "Operator"}</strong>,</p>
              <p>This is an automated operational reminder for your upcoming milestone:</p>
              <div style="background-color: #1e293b; padding: 15px; border-left: 4px solid #ef4444; border-radius: 6px; margin: 20px 0;">
                <h3 style="margin-top: 0; color: #ffffff;">${title.trim()}</h3>
                <p style="font-size: 14px; color: #cbd5e1; margin-bottom: 5px;">${notes.trim() || "No additional description provided."}</p>
                <p style="font-size: 12px; font-family: monospace; color: #94a3b8; margin-top: 10px;">
                  SCHEDULED TIME: ${scheduledDateTime.toLocaleDateString()} @ ${scheduledDateTime.toLocaleTimeString()}<br/>
                  URGENCY RATING: ${urgency.toUpperCase()}
                </p>
              </div>
              <p style="font-size: 13px; color: #94a3b8;">HumanOS Companion Runtime. Stay focused, execute the protocol.</p>
            </div>
          `;
          syncPromises.push(
            sendGmailMessage(token, user.email, emailSubject, emailBody)
          );
        }

        await Promise.all(syncPromises);
      }

      setSyncStatus("Reminder registered successfully!");
      setTimeout(() => setSyncStatus(null), 1500);

      // Reset Form fields
      setTitle("");
      setNotes("");
      setUrgency("medium");
      setType("work");
      setDateVal(todayStr);
      setTimeVal("12:00");
      setIsAdding(false);
      fetchReminders();
      if (onTasksChange) onTasksChange();
    } catch (err: any) {
      console.warn("Error registering reminder:", err);
      setApiError(err.message || "Failed to fully synchronize with Google Workspace.");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleComplete = async (reminder: Reminder) => {
    try {
      const res = await fetch(`/api/reminders/${reminder.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !reminder.completed }),
      });
      if (res.ok) {
        fetchReminders();
      }
    } catch (e) {
      console.warn("Failed to toggle complete status:", e);
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      const res = await fetch(`/api/reminders/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        fetchReminders();
      }
    } catch (e) {
      console.warn("Failed to delete reminder:", e);
    }
  };

  // Styles for priority/urgency badges
  const urgencyStyles = {
    critical: "bg-red-500/10 border-red-500/25 text-red-400",
    high: "bg-orange-500/10 border-orange-500/25 text-orange-400",
    medium: "bg-yellow-500/10 border-yellow-500/25 text-yellow-400",
    low: "bg-blue-500/10 border-blue-500/25 text-blue-400",
  };

  return (
    <div id="reminders-center" className="bg-slate-950/40 border border-white/10 rounded-2xl p-4 md:p-5 relative overflow-hidden backdrop-blur-xl">
      <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-64 h-64 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4 relative z-10">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
            <BellRing className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white tracking-wide uppercase font-mono">Workspace Reminder Center</h2>
            <p className="text-[11px] text-slate-400 mt-0.5">Automated urgency-based alerts & standalone schedules</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!token ? (
            <button
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="text-[10px] font-mono px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all cursor-pointer flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
              {isLoggingIn ? "Connecting..." : "Enable Workspace Sync"}
            </button>
          ) : (
            <div className="text-[10px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 font-mono">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
              Sync Active ({user?.email?.split("@")[0]})
            </div>
          )}

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="p-1.5 rounded-xl bg-blue-500 hover:bg-blue-600 border border-blue-400/20 text-white transition-all cursor-pointer shadow-lg shadow-blue-500/10"
            title="Create Custom Reminder"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Error Feedback */}
      {apiError && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 mb-4 flex items-start gap-2.5 text-xs text-red-300 font-mono">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-bold">Google Workspace Sync Warning</p>
            <p className="text-[11px] text-red-400/80 mt-0.5">{apiError}</p>
          </div>
          <button onClick={() => setApiError(null)} className="text-red-400 hover:text-white font-bold ml-1">×</button>
        </div>
      )}

      {/* Adding Drawer/Form */}
      <AnimatePresence>
        {isAdding && (
          <motion.form
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            onSubmit={handleCreateReminder}
            className="overflow-hidden mb-4 border border-white/10 rounded-xl bg-black/60 p-4 space-y-3 relative z-10"
          >
            <div className="flex items-center justify-between border-b border-white/5 pb-2 mb-2">
              <span className="text-[10px] font-bold text-blue-400 font-mono uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" /> New Independent Reminder
              </span>
              <button
                type="button"
                onClick={() => setIsAdding(false)}
                className="text-xs text-slate-500 hover:text-white"
              >
                Cancel
              </button>
            </div>

            {/* Title & Notes */}
            <div className="space-y-2">
              <input
                type="text"
                placeholder="What do you need to do? (e.g., Email project draft)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full bg-slate-900/80 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans"
              />
              <textarea
                placeholder="Details, resources, or specific notes..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="w-full bg-slate-900/80 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans resize-none"
              />
            </div>

            {/* Date, Time, Urgency */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono block mb-1">Date</label>
                <input
                  type="date"
                  value={dateVal}
                  onChange={(e) => setDateVal(e.target.value)}
                  className="w-full bg-slate-900/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>
              <div>
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono block mb-1">Time</label>
                <input
                  type="time"
                  value={timeVal}
                  onChange={(e) => setTimeVal(e.target.value)}
                  className="w-full bg-slate-900/80 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>
              <div>
                <label className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono block mb-1">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value as any)}
                  className="w-full bg-slate-900/80 border border-white/10 rounded-lg px-2 py-1.5 text-xs text-white focus:outline-none focus:border-blue-500 font-sans"
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                  <option value="critical">Critical Alarm</option>
                </select>
              </div>
            </div>

            {/* Google Workspace Integration Selector */}
            <div className="border-t border-white/5 pt-3 mt-1">
              <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest font-mono block mb-2">
                Google Workspace Integrations {token ? "" : "(requires sync connection)"}
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {/* Calendar Sync */}
                <label className={`flex items-center gap-2 p-2 rounded-lg border transition-all cursor-pointer ${
                  token 
                    ? syncCalendar ? "bg-blue-500/10 border-blue-500/30 text-blue-300" : "bg-white/5 border-white/10 text-slate-400"
                    : "bg-white/5 border-white/5 text-slate-600 cursor-not-allowed line-through"
                }`}>
                  <input
                    type="checkbox"
                    checked={syncCalendar}
                    disabled={!token}
                    onChange={(e) => setSyncCalendar(e.target.checked)}
                    className="rounded border-white/10 bg-black/60 text-blue-500 focus:ring-0 w-3.5 h-3.5"
                  />
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <Calendar className="w-3.5 h-3.5" /> Calendar Event
                  </div>
                </label>

                {/* Task Sync */}
                <label className={`flex items-center gap-2 p-2 rounded-lg border transition-all cursor-pointer ${
                  token 
                    ? syncTasks ? "bg-indigo-500/10 border-indigo-500/30 text-indigo-300" : "bg-white/5 border-white/10 text-slate-400"
                    : "bg-white/5 border-white/5 text-slate-600 cursor-not-allowed line-through"
                }`}>
                  <input
                    type="checkbox"
                    checked={syncTasks}
                    disabled={!token}
                    onChange={(e) => setSyncTasks(e.target.checked)}
                    className="rounded border-white/10 bg-black/60 text-indigo-500 focus:ring-0 w-3.5 h-3.5"
                  />
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <CheckSquare className="w-3.5 h-3.5" /> Google Task
                  </div>
                </label>

                {/* Gmail Self alert */}
                <label className={`flex items-center gap-2 p-2 rounded-lg border transition-all cursor-pointer ${
                  token 
                    ? syncGmail ? "bg-rose-500/10 border-rose-500/30 text-rose-300" : "bg-white/5 border-white/10 text-slate-400"
                    : "bg-white/5 border-white/5 text-slate-600 cursor-not-allowed line-through"
                }`}>
                  <input
                    type="checkbox"
                    checked={syncGmail}
                    disabled={!token}
                    onChange={(e) => setSyncGmail(e.target.checked)}
                    className="rounded border-white/10 bg-black/60 text-rose-500 focus:ring-0 w-3.5 h-3.5"
                  />
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                    <Mail className="w-3.5 h-3.5" /> Gmail Inbox Alert
                  </div>
                </label>
              </div>
            </div>

            {/* Sync Feedback message */}
            {syncStatus && (
              <div className="text-[10px] font-mono text-blue-400 flex items-center gap-1.5 mt-2 bg-blue-500/5 p-2 rounded-lg border border-blue-500/10 animate-pulse">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{syncStatus}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={loading}
                className="px-3 py-1.5 bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-blue-500/15"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                Add Workspace Reminder
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Reminders List */}
      <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1 relative z-10 scrollbar-thin">
        {reminders.length === 0 ? (
          <div className="text-center py-8 text-slate-500 flex flex-col items-center justify-center gap-2.5">
            <div className="p-3 bg-white/5 border border-white/10 rounded-2xl">
              <Bell className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <p className="text-xs font-mono uppercase tracking-wider text-slate-400">No Reminders active</p>
              <p className="text-[10px] text-slate-500 mt-1">Creating urgent tasks or custom alarms will populate this console.</p>
            </div>
          </div>
        ) : (
          reminders.map((reminder) => {
            const remDate = new Date(reminder.datetime);
            const isPast = remDate.getTime() < Date.now();
            
            return (
              <motion.div
                key={reminder.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`p-3.5 rounded-xl border transition-all ${
                  reminder.completed
                    ? "bg-emerald-950/10 border-emerald-500/20 opacity-60"
                    : "bg-slate-900/40 border-white/5 hover:border-white/10"
                } flex gap-3`}
              >
                {/* Complete checkbox */}
                <button
                  onClick={() => handleToggleComplete(reminder)}
                  className={`mt-0.5 w-4.5 h-4.5 rounded-md border flex items-center justify-center cursor-pointer flex-shrink-0 transition-all ${
                    reminder.completed
                      ? "bg-emerald-500 border-emerald-400 text-slate-950"
                      : "border-white/20 hover:border-blue-400 bg-black/40"
                  }`}
                >
                  {reminder.completed && <Check className="w-3 h-3 stroke-[3]" />}
                </button>

                {/* Main Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className={`text-xs font-semibold leading-snug ${
                      reminder.completed ? "line-through text-slate-500" : "text-white"
                    }`}>
                      {reminder.title}
                    </h3>

                    {/* Urgency Badge */}
                    <span className={`text-[8px] font-mono font-bold uppercase tracking-widest border rounded px-1.5 py-0.5 flex-shrink-0 leading-none ${
                      urgencyStyles[reminder.urgency]
                    }`}>
                      {reminder.urgency}
                    </span>
                  </div>

                  {reminder.notes && (
                    <p className={`text-[10px] mt-1 leading-relaxed ${
                      reminder.completed ? "text-slate-600" : "text-slate-400"
                    }`}>
                      {reminder.notes}
                    </p>
                  )}

                  {/* Footer Stats / Time / Sync labels */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-2.5 pt-2 border-t border-white/5">
                    {/* Time Alert */}
                    <span className={`text-[10px] font-mono flex items-center gap-1 ${
                      isPast && !reminder.completed ? "text-red-400 font-bold" : "text-slate-400"
                    }`}>
                      <Clock className="w-3 h-3" />
                      {remDate.toLocaleDateString([], { month: 'short', day: 'numeric' })} at {remDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      {isPast && !reminder.completed && " (Overdue)"}
                    </span>

                    {/* Task Link indicator */}
                    {reminder.type === "task" ? (
                      <span className="text-[9px] font-mono bg-blue-500/10 border border-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded flex items-center gap-1">
                        <TaskIcon className="w-2.5 h-2.5" /> Task-Linked
                      </span>
                    ) : (
                      <span className="text-[9px] font-mono bg-purple-500/10 border border-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded flex items-center gap-1">
                        <Bookmark className="w-2.5 h-2.5" /> Independent
                      </span>
                    )}

                    {/* Sync badges (Calendar, Task, Gmail) */}
                    {reminder.googleSyncMethods && reminder.googleSyncMethods.length > 0 && (
                      <div className="flex items-center gap-1">
                        {reminder.googleSyncMethods.includes("calendar") && (
                          <span className="text-[8px] font-mono bg-blue-500/20 text-blue-300 px-1 rounded" title="Google Calendar Sync">CAL</span>
                        )}
                        {reminder.googleSyncMethods.includes("tasks") && (
                          <span className="text-[8px] font-mono bg-indigo-500/20 text-indigo-300 px-1 rounded" title="Google Tasks Sync">TSK</span>
                        )}
                        {reminder.googleSyncMethods.includes("gmail") && (
                          <span className="text-[8px] font-mono bg-rose-500/20 text-rose-300 px-1 rounded" title="Gmail Alert Dispatch">GML</span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Delete button */}
                <button
                  onClick={() => handleDeleteReminder(reminder.id)}
                  className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 rounded-lg transition-all cursor-pointer flex-shrink-0 self-start"
                  title="Delete Reminder"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
