import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import Onboarding from "./components/Onboarding";
import ExecutiveBrief from "./components/ExecutiveBrief";
import MissionEngine from "./components/MissionEngine";
import PredictiveIntelligence from "./components/PredictiveIntelligence";
import DigitalTwin from "./components/DigitalTwin";
import ProgressReportModal from "./components/ProgressReportModal";
import CalendarSync from "./components/CalendarSync";
import WorkspaceHub from "./components/WorkspaceHub";
import Accountability from "./components/Accountability";
import IntelligentPlanner from "./components/IntelligentPlanner";
import AutonomousAgent from "./components/AutonomousAgent";
import DeepWorkTimer from "./components/DeepWorkTimer";
import TaskRescheduler from "./components/TaskRescheduler";
import NotificationCenter from "./components/NotificationCenter";
import RemindersManager from "./components/RemindersManager";
import { UserProfile, Task, MomentumMetrics, AccountabilityPartner } from "./types";
import { Cpu, RotateCcw, ShieldAlert, Zap, Clock, Activity, AlertTriangle, RefreshCw, Users, Heart, ShieldCheck, LogOut } from "lucide-react";

export default function App() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [metrics, setMetrics] = useState<MomentumMetrics>({
    completed: 0,
    total: 0,
    inProgress: 0,
    velocityScore: 0,
    panicFactor: 0,
    systemLoad: 0
  });

  const [loading, setLoading] = useState(true);
  const [isProgressModalOpen, setIsProgressModalOpen] = useState(false);
  const [isAccountabilityModalOpen, setIsAccountabilityModalOpen] = useState(false);
  const [partner, setPartner] = useState<AccountabilityPartner | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);

  // Fetch complete system state from Express endpoints
  const fetchState = async () => {
    try {
      // 1. Fetch User Profile
      const profileRes = await fetch("/api/profile");
      const profileData = await profileRes.json();
      setProfile(profileData);

      if (profileData.onboarded) {
        // 2. Fetch Tasks list
        const tasksRes = await fetch("/api/tasks");
        const tasksData = await tasksRes.json();
        setTasks(tasksData);

        // 3. Fetch Momentum calculations
        const metricsRes = await fetch("/api/momentum");
        const metricsData = await metricsRes.json();
        setMetrics(metricsData);

        // 4. Fetch Accountability Partner
        const partnerRes = await fetch("/api/accountability");
        if (partnerRes.ok) {
          const partnerData = await partnerRes.json();
          setPartner(partnerData || null);
        }
      }
    } catch (e) {
      console.warn("Failed to load active HumanOS state", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, []);

  const handleResetSession = () => {
    setConfirmDialog({
      title: "Hard Reset Runtime?",
      message: "Are you sure you want to hard reset the HumanOS runtime and erase session memory?",
      onConfirm: async () => {
        setLoading(true);
        setConfirmDialog(null);
        try {
          await fetch("/api/reset-session", { method: "POST" });
          await fetchState();
        } catch (e) {
          console.warn("Failed to wipe session logs", e);
        } finally {
          setLoading(false);
        }
      }
    });
  };

  const handleLogout = () => {
    setConfirmDialog({
      title: "Log Out Session?",
      message: "Are you sure you want to log out of the session and return to the login screen?",
      onConfirm: async () => {
        setLoading(true);
        setConfirmDialog(null);
        try {
          await fetch("/api/logout", { method: "POST" });
          await fetchState();
        } catch (e) {
          console.warn("Failed to log out of HumanOS", e);
        } finally {
          setLoading(false);
        }
      }
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center space-y-4">
        <div className="relative">
          <div className="w-12 h-12 rounded-full border-4 border-white/10 border-t-blue-500 animate-spin" />
          <Cpu className="w-5 h-5 text-blue-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
        </div>
        <div className="text-xs text-slate-500 font-mono tracking-widest uppercase">CONNECTING TO HUMANOS RUNTIME...</div>
      </div>
    );
  }

  // Render onboarding flow first if profile lacks completion
  if (!profile || !profile.onboarded) {
    return <Onboarding onComplete={(newProfile) => {
      setProfile(newProfile);
      fetchState();
    }} />;
  }

  // Color schemes for urgency levels
  const urgencyAlertStyles = {
    moderate: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20",
    high: "text-orange-400 bg-orange-500/10 border-orange-500/20",
    critical: "text-red-400 bg-red-500/10 border-red-500/20 glow-text-red animate-pulse"
  }[profile.urgencyLevel] || "text-slate-400 bg-white/5 border-white/10";

  return (
    <div className="min-h-screen bg-[#050505] text-[#e2e8f0] pb-12 font-sans selection:bg-blue-500/30 select-none">
      
      {/* Top Operating System Header */}
      <header className="border-b border-white/10 bg-[#050505]/90 backdrop-blur-md sticky top-0 z-50 px-4 py-3 md:py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          
          {/* Logo Title */}
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/5 border border-white/10 animate-pulse">
              <Cpu className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[9px] bg-blue-500/10 border border-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded uppercase font-bold tracking-widest">Runtime Live</span>
                <span className="font-mono text-[9px] bg-white/5 border border-white/10 text-slate-500 px-1.5 py-0.5 rounded">v1.2.1</span>
              </div>
              <h1 className="font-display font-bold text-base md:text-lg tracking-tight text-white leading-none mt-1">
                Human<span className="text-blue-400">OS</span> <span className="text-slate-500 font-normal">| The Last-Minute Life Saver</span>
              </h1>
            </div>
          </div>

          {/* Biological Identity & Scenarios status bar */}
          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            
            {/* User details */}
            <div className="bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-slate-500">HUMAN:</span>
              <span className="font-bold text-white uppercase">{profile.name}</span>
            </div>

            {/* Current Scenario */}
            <div className="bg-white/5 border border-white/10 rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 font-mono">
              <span className="text-slate-500">MISSION:</span>
              <span className="font-bold text-blue-400 uppercase">{profile.scenarioTitle}</span>
            </div>

            {/* Emergency Priority */}
            <div className={`border rounded-xl px-3 py-1.5 text-xs flex items-center gap-1.5 font-mono font-semibold ${urgencyAlertStyles}`}>
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>STATUS: {profile.urgencyLevel.toUpperCase()}</span>
            </div>

            {/* Reset memory button */}
            <button
              onClick={handleResetSession}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider"
              title="Reset Cognitive Session"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Reset OS</span>
            </button>

            {/* Logout button */}
            <button
              onClick={handleLogout}
              className="p-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 hover:text-red-300 transition-all cursor-pointer flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider"
              title="Log Out of Session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Log Out</span>
            </button>

            {/* Notification Center */}
            <NotificationCenter onRefreshState={fetchState} />
          </div>

        </div>
      </header>

      {/* Main Dashboard Grid stage */}
      <main className="max-w-7xl mx-auto px-4 mt-6">
        
        {/* Real-time Diagnostics Bar (Panic levels, remaining hours, completed items, accountability) */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mb-6">
          
          {/* Velocity Score Metric card */}
          <div 
            onClick={() => setIsProgressModalOpen(true)}
            className="bg-white/5 border border-white/10 hover:border-emerald-500/40 hover:bg-white/10 rounded-xl p-4 flex items-center gap-3.5 relative overflow-hidden cursor-pointer group transition-all duration-300 select-none shadow-lg hover:shadow-emerald-500/5"
            title="Inspect Cognitive Velocity Reports"
          >
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 group-hover:border-emerald-500/40 rounded-xl text-emerald-400 flex-shrink-0 transition-all duration-300 group-hover:scale-105">
              <Activity className="w-5 h-5 group-hover:animate-pulse" />
            </div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono group-hover:text-slate-400 transition-colors">VELOCITY INDEX</div>
              <div className="text-xl font-bold font-display text-white mt-0.5 group-hover:text-emerald-300 transition-colors">{metrics.velocityScore}%</div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5 truncate">
                Completion efficiency <span className="text-emerald-400 font-bold opacity-0 group-hover:opacity-100 transition-all duration-300 ml-1">• View Diagnostic</span>
              </div>
            </div>
            {/* Visual Mini Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-black">
              <div className="h-full bg-emerald-500 group-hover:bg-emerald-400 transition-all duration-500" style={{ width: `${metrics.velocityScore}%` }} />
            </div>
          </div>

          {/* Panic stress level meter */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3.5 relative overflow-hidden">
            <div className={`p-3 rounded-xl border flex-shrink-0 ${
              metrics.panicFactor > 70 
                ? "bg-red-500/10 border-red-500/20 text-red-400" 
                : "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">URGENCY INTENSITY</div>
              <div className={`text-xl font-bold font-display mt-0.5 ${metrics.panicFactor > 70 ? "text-red-400" : "text-yellow-400"}`}>{metrics.panicFactor}%</div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">Proactive scheduling index</div>
            </div>
            {/* Visual Mini Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-black">
              <div className={`h-full ${metrics.panicFactor > 70 ? "bg-red-500" : "bg-yellow-500"}`} style={{ width: `${metrics.panicFactor}%` }} />
            </div>
          </div>

          {/* Remaining remaining effort metric */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3.5 relative overflow-hidden">
            <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400 flex-shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">ACTIVE SYSTEM LOAD</div>
              <div className="text-xl font-bold font-display text-white mt-0.5">{metrics.systemLoad} Hours</div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">Effort backlog allocation</div>
            </div>
            {/* Ambient indicator accent line */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500/20" />
          </div>

          {/* Clear targets cleared index */}
          <div className="bg-white/5 border border-white/10 rounded-xl p-4 flex items-center gap-3.5 relative overflow-hidden">
            <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400 flex-shrink-0">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">COMPLETED OBJECTIVES</div>
              <div className="text-xl font-bold font-display text-white mt-0.5">{metrics.completed} / {metrics.total}</div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">Synchronized sprint items</div>
            </div>
            {/* Ambient indicator accent line */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-indigo-500/20" />
          </div>

          {/* Accountability Protocol metric card */}
          <div 
            onClick={() => setIsAccountabilityModalOpen(true)}
            className="bg-white/5 border border-white/10 hover:border-indigo-500/40 hover:bg-white/10 rounded-xl p-4 flex items-center gap-3.5 relative overflow-hidden cursor-pointer group transition-all duration-300 select-none shadow-lg hover:shadow-indigo-500/5"
            title="Inspect & Manage Accountability Protocol"
          >
            <div className="p-3 bg-indigo-500/10 border border-indigo-500/20 group-hover:border-indigo-500/40 rounded-xl text-indigo-400 flex-shrink-0 transition-all duration-300 group-hover:scale-105">
              <Users className="w-5 h-5 group-hover:animate-pulse" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono group-hover:text-slate-400 transition-colors">ACCOUNTABILITY PROTOCOL</div>
              <div className="text-xs font-bold font-display text-white mt-0.5 truncate uppercase">
                {partner ? `${partner.relationship}: ${partner.name}` : "NOT CONFIGURED"}
              </div>
              <div className="text-[9px] text-slate-400 font-mono mt-0.5 leading-tight line-clamp-2">
                {partner 
                  ? `Goal: ${tasks.filter(t => t.status === "done").length}/${partner.targetTaskCount} Completed` 
                  : "provide accoutability of your task/tasks to someone(parent mentor , guardian)"}
              </div>
            </div>
            {/* Visual Mini Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-black">
              <div 
                className="h-full bg-indigo-500 group-hover:bg-indigo-400 transition-all duration-500" 
                style={{ 
                  width: `${partner ? Math.min(100, Math.round((tasks.filter(t => t.status === "done").length / partner.targetTaskCount) * 100)) : 0}%` 
                }} 
              />
            </div>
          </div>

        </section>

        {/* Dual-Column Bento Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          
          {/* LEFT PANEL: Executive briefing & Task Engine (Occupies 7/12 layout) */}
          <section className="lg:col-span-7 space-y-5">
            
            {/* 1. Proactive Dynamic Briefing */}
            <ExecutiveBrief profile={profile} tasksCount={tasks.length} />

            {/* 2. Core Task Scheduler Engine */}
            <MissionEngine tasks={tasks} onTasksChange={fetchState} profile={profile} />

            {/* 2a. Adaptive Emergency Task Rescheduler */}
            <TaskRescheduler tasks={tasks} onTasksChange={fetchState} />

            {/* 2b. Intelligent High-Velocity Planner */}
            <IntelligentPlanner tasks={tasks} onTasksChange={fetchState} profile={profile} />

            {/* 2c. AI Autonomous Autopilot Executor */}
            <AutonomousAgent tasks={tasks} onTasksChange={fetchState} profile={profile} />

          </section>

          {/* RIGHT PANEL: Threat Predictors & Interactive Twin chat (Occupies 5/12 layout) */}
          <section className="lg:col-span-5 space-y-5">
            
            {/* 3. Proactive predictive failure analyzer */}
            <PredictiveIntelligence tasks={tasks} onTasksChange={fetchState} />

            {/* 3a. Deep Work Cradle Focus Timer */}
            {profile && <DeepWorkTimer tasks={tasks} onTasksChange={fetchState} profile={profile} />}

            {/* Workspace Reminder Center */}
            <RemindersManager tasks={tasks} onTasksChange={fetchState} />

            {/* 3b. Google Calendar Telemetry Sync Module */}
            <CalendarSync tasks={tasks} onTasksChange={fetchState} />

            {/* 3c. Google Workspace Sync Hub (Gmail, Tasks, Meet, Keep) */}
            <WorkspaceHub tasks={tasks} onTasksChange={fetchState} />

            {/* 4. Cognitive Digital Twin chat workspace */}
            <DigitalTwin profile={profile} onTaskAdded={fetchState} />

          </section>

        </div>

      </main>

      {/* Interactive Velocity Progress Modal */}
      <ProgressReportModal 
        isOpen={isProgressModalOpen} 
        onClose={() => setIsProgressModalOpen(false)} 
        tasks={tasks}
        profile={profile}
      />

      {/* Interactive Accountability Protocol Modal */}
      <AnimatePresence>
        {isAccountabilityModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop overlay */}
            <div 
              onClick={() => setIsAccountabilityModalOpen(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            
            {/* Modal Container */}
            <div 
              className="relative w-full max-w-2xl z-10 flex flex-col max-h-[90vh]"
            >
              <Accountability 
                tasks={tasks} 
                onTasksChange={fetchState} 
                onClose={() => setIsAccountabilityModalOpen(false)} 
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Dialog Confirmation System */}
      <AnimatePresence>
        {confirmDialog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop overlay */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDialog(null)}
              className="absolute inset-0 bg-black/85 backdrop-blur-sm"
            />
            
            {/* Modal Container */}
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="relative w-full max-w-md z-10 flex flex-col bg-[#0b0c10] border border-red-500/30 rounded-2xl shadow-2xl p-6 overflow-hidden"
            >
              {/* Corner Glow effect */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-red-500/5 rounded-full blur-2xl pointer-events-none" />
              
              <div className="flex items-start gap-4">
                <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400">
                  <ShieldAlert className="w-5 h-5 animate-pulse" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <h3 className="text-sm font-semibold font-sans text-white tracking-tight">
                    {confirmDialog.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {confirmDialog.message}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="px-4 py-2 rounded-xl text-xs font-mono font-bold uppercase tracking-wider bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDialog.onConfirm}
                  className="px-4 py-2 rounded-xl text-xs font-mono font-bold uppercase tracking-wider bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 shadow-[0_0_15px_rgba(239,68,68,0.15)] transition-all cursor-pointer"
                >
                  Confirm Action
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
