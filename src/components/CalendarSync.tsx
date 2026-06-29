import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Calendar as CalendarIcon, 
  Plus, 
  ArrowRightLeft, 
  Download, 
  Upload, 
  Trash2, 
  LogOut, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  Sparkles, 
  User as UserIcon, 
  AlertCircle,
  CalendarDays,
  ShieldCheck,
  Check,
  Loader2
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth, googleSignIn, logout } from "../lib/firebaseAuth";
import { fetchUpcomingEvents, createCalendarEvent, deleteCalendarEvent, GoogleCalendarEvent } from "../lib/calendarService";
import { Task } from "../types";

interface CalendarSyncProps {
  tasks: Task[];
  onTasksChange: () => void;
}

export default function CalendarSync({ tasks, onTasksChange }: CalendarSyncProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(false);
  const [events, setEvents] = useState<GoogleCalendarEvent[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);

  // Quick event creation states
  const [isAddingEvent, setIsAddingEvent] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventStartTime, setEventStartTime] = useState("12:00");
  const [eventDuration, setEventDuration] = useState("60"); // in minutes
  const [isSubmittingEvent, setIsSubmittingEvent] = useState(false);

  // Confirmation dialog state for destructive/mutating operations
  const [confirmation, setConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
    confirmText?: string;
  } | null>(null);

  // Initialize auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, cachedToken) => {
        setUser(currentUser);
        setToken(cachedToken);
        setNeedsAuth(false);
        loadEvents(cachedToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, []);

  const loadEvents = async (accessToken: string) => {
    setLoadingEvents(true);
    setApiError(null);
    try {
      const fetched = await fetchUpcomingEvents(accessToken);
      setEvents(fetched);
    } catch (err: any) {
      setApiError(err.message || "Failed to load events from Google Calendar.");
    } finally {
      setLoadingEvents(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setApiError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setToken(result.accessToken);
        setNeedsAuth(false);
        loadEvents(result.accessToken);
      }
    } catch (err: any) {
      setApiError(err.message || "Authentication failed.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setEvents([]);
    setNeedsAuth(true);
  };

  // 1. IMPORT: Google Calendar event -> HumanOS Task
  const handleImportEvent = async (event: GoogleCalendarEvent) => {
    try {
      // Clean up event start time for deadline presentation
      let deadlineStr = "Today";
      if (event.start.dateTime) {
        const d = new Date(event.start.dateTime);
        const hoursLeft = Math.round((d.getTime() - Date.now()) / (1000 * 60 * 60));
        if (hoursLeft > 0) {
          deadlineStr = `In ${hoursLeft} hours`;
        } else if (hoursLeft < 0) {
          deadlineStr = "Overdue";
        } else {
          deadlineStr = "In 1 hour";
        }
      }

      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `[Calendar] ${event.summary}`,
          category: "execution",
          urgency: "medium",
          timeAllocated: 60, // Default 60 minutes
          deadline: deadlineStr
        })
      });

      if (response.ok) {
        onTasksChange();
        // Success feedback
        setConfirmation({
          isOpen: true,
          title: "Import Successful",
          description: `"${event.summary}" has been successfully synchronized as a local HumanOS task objective.`,
          onConfirm: () => setConfirmation(null),
          confirmText: "Acknowledge"
        });
      }
    } catch (err) {
      console.warn("Failed to import task", err);
    }
  };

  // 2. EXPORT: Local HumanOS Task -> Google Calendar Event
  const triggerExportTask = (task: Task) => {
    // Show confirmation dialog before writing to user's calendar (Strict requirement)
    const now = new Date();
    const futureTime = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour later
    
    setConfirmation({
      isOpen: true,
      title: "Confirm Google Calendar Export",
      description: `Are you sure you want to write a new event for "${task.title}" to your primary Google Calendar starting today at ${now.toLocaleTimeString([], {hour: "2-digit", minute:"2-digit"})}?`,
      confirmText: "Write to Calendar",
      onConfirm: async () => {
        setConfirmation(null);
        if (!token) return;
        try {
          await createCalendarEvent(token, {
            title: task.title,
            description: `Cognitive Task exported from HumanOS Companion. Allocated focus: ${task.timeAllocated} minutes. Urgency: ${task.urgency}.`,
            startTime: now.toISOString(),
            endTime: futureTime.toISOString()
          });
          loadEvents(token);
        } catch (err: any) {
          setApiError(err.message || "Failed to export event to Google Calendar.");
        }
      }
    });
  };

  // 3. CREATE NEW EVENT DIRECTLY
  const handleCreateNewEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle.trim() || !eventDate || !eventStartTime || !token) return;

    const [hours, minutes] = eventStartTime.split(":");
    const startDate = new Date(eventDate);
    startDate.setHours(Number(hours), Number(minutes), 0, 0);

    const endDate = new Date(startDate.getTime() + Number(eventDuration) * 60 * 1000);

    // Confirm prior to creating new event
    setConfirmation({
      isOpen: true,
      title: "Add Event to Google Calendar",
      description: `Create a new Google Calendar event "${eventTitle}" on ${eventDate} at ${eventStartTime} for ${eventDuration} minutes?`,
      confirmText: "Create Event",
      onConfirm: async () => {
        setConfirmation(null);
        setIsSubmittingEvent(true);
        try {
          await createCalendarEvent(token, {
            title: eventTitle.trim(),
            startTime: startDate.toISOString(),
            endTime: endDate.toISOString()
          });
          setEventTitle("");
          setIsAddingEvent(false);
          loadEvents(token);
        } catch (err: any) {
          setApiError(err.message || "Failed to create Google Calendar event.");
        } finally {
          setIsSubmittingEvent(false);
        }
      }
    });
  };

  // 4. DELETE CALENDAR EVENT
  const triggerDeleteEvent = (eventId: string, summary: string) => {
    // Confirm prior to deleting
    setConfirmation({
      isOpen: true,
      title: "Delete Calendar Event",
      description: `Are you sure you want to permanently delete the calendar event "${summary}" from your primary Google Calendar? This action is irreversible.`,
      confirmText: "Delete Permanently",
      onConfirm: async () => {
        setConfirmation(null);
        if (!token) return;
        try {
          await deleteCalendarEvent(token, eventId);
          loadEvents(token);
        } catch (err: any) {
          setApiError(err.message || "Failed to delete calendar event.");
        }
      }
    });
  };

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-xl">
      {/* Widget Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400">
            <CalendarIcon className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider">Google Calendar Sync</h3>
            <p className="text-[10px] text-slate-500 font-mono">Dual-direction telemetry & schedule sync</p>
          </div>
        </div>
        {!needsAuth && user && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => loadEvents(token!)}
              disabled={loadingEvents}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 disabled:opacity-50 transition-all cursor-pointer"
              title="Refresh Calendar"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingEvents ? "animate-spin" : ""}`} />
            </button>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all cursor-pointer"
              title="Disconnect Calendar"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* API / Sync Errors */}
      {apiError && (
        <div className="mx-4 mt-3 p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-[11px] text-red-400">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="font-mono">{apiError}</span>
        </div>
      )}

      {/* AUTHENTICATION VIEW */}
      {needsAuth ? (
        <div className="p-6 text-center space-y-4">
          <div className="max-w-sm mx-auto space-y-2">
            <CalendarDays className="w-10 h-10 text-slate-600 mx-auto animate-bounce" />
            <h4 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-widest">Connect Your Calendar</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Unlock real-time biological sprint planning. Safely import upcoming scheduled milestones as HumanOS targets, or write back active tasks to keep your external schedules fully populated.
            </p>
          </div>

          <div className="pt-2 flex justify-center">
            {/* Standard "Sign in with Google" button as required by Guidelines */}
            <button 
              onClick={handleLogin}
              disabled={isLoggingIn}
              className="gsi-material-button w-full max-w-[240px] shadow-md hover:shadow-lg transition-all duration-300"
            >
              <div className="gsi-material-button-state"></div>
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: "block" }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                </div>
                <span className="gsi-material-button-contents font-sans font-semibold text-xs tracking-wide">
                  {isLoggingIn ? "Connecting..." : "Sign in with Google"}
                </span>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 font-mono text-[9px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
            <span>Secure integration with permission-level access</span>
          </div>
        </div>
      ) : (
        /* DISCONNECTED ACTIVE MODULE VIEW */
        <div className="p-4 space-y-4">
          
          {/* User Profile Badge */}
          <div className="flex items-center justify-between bg-white/2 border border-white/5 p-2.5 rounded-xl text-xs">
            <div className="flex items-center gap-2">
              {user?.photoURL ? (
                <img referrerPolicy="no-referrer" src={user.photoURL} alt={user.displayName || "Google User"} className="w-6 h-6 rounded-full border border-white/10" />
              ) : (
                <div className="w-6 h-6 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
                  <UserIcon className="w-3 h-3" />
                </div>
              )}
              <span className="font-mono text-slate-400">ACTIVE FEED:</span>
              <span className="font-bold text-white max-w-[120px] truncate">{user?.displayName || user?.email}</span>
            </div>
            <div className="font-mono text-[9px] bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded">
              TELEMETRY SYNCED
            </div>
          </div>

          {/* Quick Create Event Sub-panel */}
          <div className="border border-white/5 bg-black/40 rounded-xl p-3">
            <button
              onClick={() => setIsAddingEvent(!isAddingEvent)}
              className="w-full flex items-center justify-between text-left text-xs font-bold text-slate-300 hover:text-white transition-all cursor-pointer font-mono"
            >
              <span>[+] SCHEDULE NEW CALENDAR EVENT</span>
              <span>{isAddingEvent ? "CLOSE" : "EXPAND"}</span>
            </button>

            {isAddingEvent && (
              <form onSubmit={handleCreateNewEvent} className="mt-3 space-y-2.5 pt-2 border-t border-white/5">
                <div>
                  <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Event Summary / Title</label>
                  <input
                    type="text"
                    required
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    placeholder="e.g. Critical Board Slides Review"
                    className="w-full bg-white/5 border border-white/10 focus:border-blue-500 rounded-lg p-2 text-xs text-white focus:outline-none placeholder:text-slate-600 font-mono mt-1"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-1">
                    <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Date</label>
                    <input
                      type="date"
                      required
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-blue-500 rounded-lg p-2 text-xs text-white focus:outline-none font-mono mt-1"
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Start Time</label>
                    <input
                      type="time"
                      required
                      value={eventStartTime}
                      onChange={(e) => setEventStartTime(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-blue-500 rounded-lg p-2 text-xs text-white focus:outline-none font-mono mt-1"
                    />
                  </div>
                  <div className="col-span-1">
                    <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Duration (min)</label>
                    <select
                      value={eventDuration}
                      onChange={(e) => setEventDuration(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 focus:border-blue-500 rounded-lg p-2 text-xs text-white focus:outline-none font-mono mt-1"
                    >
                      <option value="15">15m</option>
                      <option value="30">30m</option>
                      <option value="45">45m</option>
                      <option value="60">1h</option>
                      <option value="120">2h</option>
                      <option value="180">3h</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingEvent}
                  className="w-full py-2 bg-blue-500 hover:bg-blue-600 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {isSubmittingEvent ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Schedule Event</span>
                </button>
              </form>
            )}
          </div>

          {/* TWO MAIN COLUMNS: 1. Upcoming External Events, 2. Export local tasks */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* LEFT COLUMN: UPCOMING EVENTS */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider">
                <span>Google Calendar Events</span>
                <span className="text-[10px] font-normal text-slate-500">Upcoming ({events.length})</span>
              </div>

              {loadingEvents ? (
                <div className="border border-white/5 bg-white/2 rounded-xl p-6 text-center text-slate-500 font-mono text-xs flex items-center justify-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                  <span>Loading calendar feed...</span>
                </div>
              ) : events.length === 0 ? (
                <div className="border border-white/5 bg-white/2 rounded-xl p-4 text-center text-slate-500 font-mono text-xs">
                  No upcoming events detected.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {events.map((evt) => {
                    // Extract start time representation
                    let timeStr = "";
                    if (evt.start.dateTime) {
                      timeStr = new Date(evt.start.dateTime).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      });
                    } else if (evt.start.date) {
                      timeStr = "All Day";
                    }

                    return (
                      <div 
                        key={evt.id} 
                        className="p-2 bg-white/2 border border-white/5 rounded-xl hover:border-white/10 transition-all flex flex-col gap-1 text-xs"
                      >
                        <div className="flex justify-between items-start gap-1">
                          <span className="font-medium text-white truncate max-w-[130px]" title={evt.summary}>
                            {evt.summary}
                          </span>
                          <span className="font-mono text-[9px] text-slate-500 flex-shrink-0">
                            {timeStr}
                          </span>
                        </div>
                        {evt.description && (
                          <p className="text-[10px] text-slate-500 truncate">{evt.description}</p>
                        )}
                        <div className="flex items-center justify-between gap-1 mt-1 pt-1.5 border-t border-white/5">
                          {/* Sync button to import event */}
                          <button
                            onClick={() => handleImportEvent(evt)}
                            className="px-2 py-0.5 rounded bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 hover:text-white border border-blue-500/20 text-[9px] font-mono font-bold uppercase transition-all cursor-pointer flex items-center gap-1"
                            title="Import event as active HumanOS Task"
                          >
                            <Download className="w-2.5 h-2.5" />
                            <span>Import to OS</span>
                          </button>
                          
                          {/* Trash button to delete event */}
                          <button
                            onClick={() => triggerDeleteEvent(evt.id, evt.summary)}
                            className="p-1 rounded hover:bg-red-500/10 text-slate-600 hover:text-red-400 transition-all cursor-pointer"
                            title="Delete Google Calendar event"
                          >
                            <Trash2 className="w-2.5 h-2.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: EXPORT LOCAL TASKS */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider">
                <span>Export Local Tasks</span>
                <span className="text-[10px] font-normal text-slate-500">Active Tasks ({tasks.filter(t => t.status !== "done").length})</span>
              </div>

              {tasks.filter(t => t.status !== "done").length === 0 ? (
                <div className="border border-white/5 bg-white/2 rounded-xl p-4 text-center text-slate-500 font-mono text-xs">
                  No active local tasks to export.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {tasks.filter(t => t.status !== "done").map((t) => (
                    <div 
                      key={t.id} 
                      className="p-2 bg-white/2 border border-white/5 rounded-xl hover:border-white/10 transition-all flex flex-col gap-1 text-xs"
                    >
                      <div className="flex justify-between items-start gap-1">
                        <span className="font-medium text-white truncate max-w-[130px]">
                          {t.title}
                        </span>
                        <span className="font-mono text-[9px] text-slate-500 flex-shrink-0">
                          {t.deadline}
                        </span>
                      </div>
                      <div className="flex justify-between items-center mt-1 pt-1.5 border-t border-white/5">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-bold tracking-wider ${
                          t.urgency === "critical" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                          t.urgency === "high" ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" :
                          "bg-slate-800 text-slate-400 border border-slate-700"
                        }`}>
                          {t.urgency}
                        </span>
                        {/* Sync button to export to Google Calendar */}
                        <button
                          onClick={() => triggerExportTask(t)}
                          className="px-2 py-0.5 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 hover:text-white border border-emerald-500/20 text-[9px] font-mono font-bold uppercase transition-all cursor-pointer flex items-center gap-1"
                          title="Export local task as Google Calendar Event"
                        >
                          <Upload className="w-2.5 h-2.5" />
                          <span>Export</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      )}

      {/* CONFIRMATION DIALOG MODAL (STRICT SAFETY DESIGN RULE) */}
      <AnimatePresence>
        {confirmation?.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0e0f14] border border-white/10 rounded-xl p-5 shadow-2xl relative z-10 space-y-4"
            >
              <div className="flex items-center gap-2.5 text-amber-400">
                <AlertCircle className="w-5 h-5 flex-shrink-0" />
                <h4 className="font-display font-bold text-sm text-white uppercase tracking-wider">{confirmation.title}</h4>
              </div>
              
              <p className="text-xs text-slate-300 leading-relaxed font-mono">
                {confirmation.description}
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmation(null)}
                  className="px-4 py-1.5 rounded-lg hover:bg-white/5 border border-white/10 text-slate-400 hover:text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer font-mono"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => confirmation.onConfirm()}
                  className="px-4 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer font-mono"
                >
                  {confirmation.confirmText || "Confirm"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
