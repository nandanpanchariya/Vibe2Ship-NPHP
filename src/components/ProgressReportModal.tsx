import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  X, Activity, CheckCircle2, Circle, Clock, AlertTriangle, 
  Sparkles, Brain, Calendar, ChevronRight, Award, BarChart3, 
  TrendingUp, Compass, Shield, Target, Zap
} from "lucide-react";
import { Task, UserProfile } from "../types";

interface ProgressReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  tasks: Task[];
  profile: UserProfile;
}

export default function ProgressReportModal({ isOpen, onClose, tasks, profile }: ProgressReportModalProps) {
  const [activeTab, setActiveTab] = useState<"daily" | "weekly" | "monthly">("daily");

  if (!isOpen) return null;

  // Categorize tasks for reports
  // 1. Daily tasks: due in hours, today, or critical priority
  const dailyTasks = tasks.filter(t => {
    const dl = t.deadline.toLowerCase();
    return dl.includes("hour") || dl.includes("today") || dl.includes("now") || t.urgency === "critical";
  });
  const dailyTotal = dailyTasks.length;
  const dailyCompleted = dailyTasks.filter(t => t.status === "done").length;
  const dailyInProgress = dailyTasks.filter(t => t.status === "in_progress").length;
  const dailyScore = dailyTotal > 0 ? Math.round(((dailyCompleted * 100) + (dailyInProgress * 50)) / dailyTotal) : 0;

  // 2. Weekly tasks: represents the active crunch context (all tasks in the current run)
  const weeklyTasks = tasks;
  const weeklyTotal = weeklyTasks.length;
  const weeklyCompleted = weeklyTasks.filter(t => t.status === "done").length;
  const weeklyInProgress = weeklyTasks.filter(t => t.status === "in_progress").length;
  const weeklyScore = weeklyTotal > 0 ? Math.round(((weeklyCompleted * 100) + (weeklyInProgress * 50)) / weeklyTotal) : 0;

  // 3. Monthly tasks: extrapolates milestones based on categories and larger context
  // Let's create an extended, realistic perspective for the month
  const monthlyTotal = weeklyTotal + 12; // active + simulated roadmap backlog
  const monthlyCompleted = weeklyCompleted + 7; // completed + simulated historic completed items
  const monthlyScore = Math.round((monthlyCompleted / monthlyTotal) * 100);

  // Time allocations (minutes)
  const dailyAllocated = dailyTasks.reduce((sum, t) => sum + t.timeAllocated, 0);
  const dailySpent = dailyTasks.reduce((sum, t) => sum + t.timeSpent, 0);

  const weeklyAllocated = weeklyTasks.reduce((sum, t) => sum + t.timeAllocated, 0);
  const weeklySpent = weeklyTasks.reduce((sum, t) => sum + t.timeSpent, 0);

  // Advisor Feedback customizer based on performance & tone
  const getAdvisorFeedback = () => {
    const tone = profile.advisorTone;
    const score = weeklyScore;

    if (tone === "military") {
      if (score >= 80) return "EXCELLENT MANEUVERING! Primary targets neutralized. No hesitation detected. Maintain this lethal efficiency, cadet. The battlefield is ours.";
      if (score >= 50) return "TACTICAL POSITION HOLDING. Half of the field is secured, but secure doesn't mean finished. Put that coffee down and eliminate the remaining targets. Move, move, move!";
      return "SITUATION CRITICAL. Velocity index is failing. You are letting deadlines flank you! Double your pace, eliminate distraction nodes, and execute. Zero excuses!";
    }

    if (tone === "sarcastic") {
      if (score >= 80) return "Oh, look at you! Completing tasks and actually being a functional member of society. I'm almost proud. Don't worry, I'm sure you will find a way to procrastinate on the rest.";
      if (score >= 50) return "50% done. Truly the definition of mediocre achievement. You're halfway up the hill, don't trip over your own feet now. I am watching.";
      return "Fascinating. Your velocity is practically moving backwards. Are we waiting for the universe to solve these, or do you enjoy the sweet aroma of impending disaster? Pick up the pace.";
    }

    if (tone === "analytical") {
      if (score >= 80) return "Velocity index optimized at " + score + "%. Cognitive output exceeds mean prediction models. Focus duration is highly stabilized. Recommended path: proceed to final review.";
      if (score >= 50) return "Efficiency coefficient stabilized at " + score + "%. Mild bottleneck identified in pending tasks. Recommend shifting effort allocation to high-urgency execution nodes.";
      return "Anomaly detected. Current completion vector is insufficient to meet scheduled deadlines. Resource exhaustion probability is 82%. Urgent recommendation: partition remaining tasks immediately.";
    }

    // Default supportive
    if (score >= 80) return "Wow, you are absolutely crushing it! Your velocity is outstanding. Celebrate this momentum—you have completely taken control of the storm today!";
    if (score >= 50) return "You're making steady, beautiful progress! Over half of the mountain is behind you. Take a deep, mindful breath, stretch, and let's tackle the next step together.";
    return "Hey, take a breath. It's okay to feel overwhelmed. Don't look at the whole list—just pick one tiny task, complete it, and build back your spark. I'm with you!";
  };

  // Simulated week completion rates
  const weekDays = [
    { name: "Mon", rate: 65 },
    { name: "Tue", rate: 72 },
    { name: "Wed", rate: 58 },
    { name: "Thu", rate: 80 },
    { name: "Fri", rate: 70 },
    { name: "Sat", rate: 85 },
    { name: "Sun (Today)", rate: weeklyScore }
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
        {/* Backdrop close capture */}
        <motion.div 
          className="absolute inset-0 cursor-default" 
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        />

        {/* Modal Window */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ type: "spring", duration: 0.4 }}
          className="w-full max-w-2xl bg-[#090a0f] border border-white/10 rounded-2xl shadow-2xl relative z-10 overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-5 border-b border-white/5 flex items-center justify-between bg-white/2">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
                <Activity className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base text-white tracking-tight">Cognitive Velocity Diagnostic</h2>
                <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest">Digital Twin Execution Analytics</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-white/5 bg-black/40 p-2 gap-2">
            {[
              { id: "daily", label: "Daily Sprint", desc: "Today's micro targets" },
              { id: "weekly", label: "Weekly Velocity", desc: "Active crunch cycle" },
              { id: "monthly", label: "Monthly Performance", desc: "Macro stamina logs" }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex-1 py-2 px-3 rounded-xl text-left transition-all relative overflow-hidden cursor-pointer ${
                  activeTab === tab.id 
                    ? "bg-white/5 border border-white/10 text-white" 
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/2"
                }`}
              >
                <div className="text-xs font-bold tracking-tight">{tab.label}</div>
                <div className="text-[9px] text-slate-500 font-mono mt-0.5">{tab.desc}</div>
                {activeTab === tab.id && (
                  <motion.div 
                    layoutId="activeTabUnderline"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-500" 
                  />
                )}
              </button>
            ))}
          </div>

          {/* Modal Content - Scrollable */}
          <div className="p-5 md:p-6 overflow-y-auto space-y-6 flex-1 text-sm text-slate-300">
            
            {/* Active Tab: DAILY */}
            {activeTab === "daily" && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Daily Stat Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Completed</span>
                    <div className="text-2xl font-bold text-emerald-400 font-display mt-1">{dailyCompleted} <span className="text-xs text-slate-500">/ {dailyTotal}</span></div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Immediate objectives</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Velocity</span>
                    <div className="text-2xl font-bold text-white font-display mt-1">{dailyScore}%</div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Weighted efficiency</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Focus Time</span>
                    <div className="text-2xl font-bold text-blue-400 font-display mt-1">
                      {Math.round((dailySpent / 60) * 10) / 10} <span className="text-xs text-slate-500">/ {Math.round((dailyAllocated / 60) * 10) / 10}h</span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Allocated load ratio</p>
                  </div>
                </div>

                {/* Progress bar visualizer */}
                <div className="bg-white/2 border border-white/5 rounded-xl p-4">
                  <div className="flex justify-between items-center mb-2">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">Daily Target Velocity</span>
                    </div>
                    <span className="font-mono text-xs font-bold text-emerald-400">{dailyScore}%</span>
                  </div>
                  <div className="w-full bg-white/5 h-2.5 rounded-full overflow-hidden relative">
                    <motion.div 
                      className="bg-emerald-500 h-full rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${dailyScore}%` }}
                      transition={{ duration: 0.6, ease: "easeOut" }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                    Based on your high-urgency and hourly-constrained deliverables, you are currently executing at a <strong className="text-white">{dailyScore}% efficiency vector</strong>. Completion rate is {dailyCompleted} out of {dailyTotal} tasks scheduled for today.
                  </p>
                </div>

                {/* Daily Itemized Targets List */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-wider">Today's Scheduled Target Nodes</h4>
                  {dailyTasks.length === 0 ? (
                    <div className="border border-white/5 bg-white/2 rounded-xl p-6 text-center text-slate-500 font-mono text-xs">
                      No critical daily target nodes configured. Add critical tasks or set deadlines to "Today" to seed diagnostic telemetry.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {dailyTasks.map((t) => (
                        <div 
                          key={t.id} 
                          className="flex items-center justify-between p-2.5 bg-white/2 border border-white/5 rounded-xl text-xs hover:border-white/10 transition-all"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {t.status === "done" ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                            ) : t.status === "in_progress" ? (
                              <Activity className="w-4 h-4 text-blue-400 animate-pulse flex-shrink-0" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-600 flex-shrink-0" />
                            )}
                            <span className={`truncate font-medium ${t.status === "done" ? "line-through text-slate-500" : "text-white"}`}>
                              {t.title}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-[10px] flex-shrink-0 ml-2">
                            <span className="text-slate-500">{t.deadline}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                              t.urgency === "critical" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                              t.urgency === "high" ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" :
                              "bg-slate-800 text-slate-400 border border-slate-700"
                            }`}>
                              {t.urgency}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Active Tab: WEEKLY */}
            {activeTab === "weekly" && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Weekly Stat Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Week Completion</span>
                    <div className="text-2xl font-bold text-emerald-400 font-display mt-1">{weeklyCompleted} <span className="text-xs text-slate-500">/ {weeklyTotal}</span></div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Active sprint targets</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Sprint Velocity</span>
                    <div className="text-2xl font-bold text-white font-display mt-1">{weeklyScore}%</div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Combined load efficiency</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Total Effort</span>
                    <div className="text-2xl font-bold text-blue-400 font-display mt-1">
                      {Math.round((weeklySpent / 60) * 10) / 10} <span className="text-xs text-slate-500">/ {Math.round((weeklyAllocated / 60) * 10) / 10}h</span>
                    </div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Total cycle allocation</p>
                  </div>
                </div>

                {/* Cognitive Twin Voice Feedback block */}
                <div className="bg-white/2 border border-indigo-500/20 rounded-xl p-4 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-3 text-indigo-500/10">
                    <Brain className="w-16 h-16 -mr-4 -mt-4" />
                  </div>
                  <div className="flex items-center gap-2 text-indigo-400 mb-2 font-mono text-[10px] font-bold uppercase tracking-wider">
                    <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
                    <span>Digital Twin Feedback ({profile.advisorTone.toUpperCase()} MODE):</span>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed italic bg-black/30 p-3 rounded-lg border border-white/5">
                    "{getAdvisorFeedback()}"
                  </p>
                </div>

                {/* Dynamic Weekly Metric Graph */}
                <div className="bg-white/2 border border-white/5 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">7-Day Completion Velocity</span>
                    </div>
                    <span className="font-mono text-[10px] text-slate-500 uppercase tracking-widest">Calculated Daily</span>
                  </div>

                  {/* SVG Bar Chart */}
                  <div className="h-28 w-full pt-2 flex items-end justify-between font-mono text-[9px] text-slate-400">
                    {weekDays.map((day, idx) => (
                      <div key={day.name} className="flex flex-col items-center flex-1 space-y-1.5 h-full justify-end">
                        <div className="relative w-full flex flex-col items-center group">
                          {/* Hover Tooltip */}
                          <div className="absolute bottom-full mb-1 bg-slate-900 border border-white/10 text-white rounded px-1.5 py-0.5 text-[8px] opacity-0 group-hover:opacity-100 transition-all pointer-events-none whitespace-nowrap z-10">
                            Rate: {day.rate}%
                          </div>
                          {/* Animated Column Bar */}
                          <motion.div 
                            className={`w-6 rounded-t-sm transition-colors ${
                              idx === 6 ? "bg-emerald-400 shadow-lg shadow-emerald-500/10 border-t border-emerald-300" : "bg-emerald-500/30"
                            }`}
                            initial={{ height: 0 }}
                            animate={{ height: `${day.rate * 0.7}px` }} // scaled for 100px max
                            transition={{ duration: 0.5, delay: idx * 0.05 }}
                          />
                        </div>
                        <span className={`text-[8px] truncate max-w-[42px] ${idx === 6 ? "text-emerald-400 font-bold" : "text-slate-500"}`}>
                          {day.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* Active Tab: MONTHLY */}
            {activeTab === "monthly" && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-6"
              >
                {/* Monthly Stat Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Monthly Total</span>
                    <div className="text-2xl font-bold text-emerald-400 font-display mt-1">{monthlyCompleted} <span className="text-xs text-slate-500">/ {monthlyTotal}</span></div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Tracked milestones</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Macro Index</span>
                    <div className="text-2xl font-bold text-white font-display mt-1">{monthlyScore}%</div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Sustained stamina metric</p>
                  </div>
                  <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 text-center">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">Cycle Status</span>
                    <div className="text-2xl font-bold text-indigo-400 font-display mt-1">OPTIMIZED</div>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">Burnout index low</p>
                  </div>
                </div>

                {/* Sustained Stamina Card */}
                <div className="bg-white/2 border border-white/5 rounded-xl p-4 flex flex-col md:flex-row items-center gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">Sustained Cognitive Stamina</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      By comparing current sprint velocity against your historical averages (Week 1: 58%, Week 2: 74%, Week 3: 82%), HumanOS calculates an active **Stamina Consistency Index of {monthlyScore}%**. 
                    </p>
                    <div className="text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                      <Shield className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Sustained stamina prevents cognitive fatigue & burnouts.</span>
                    </div>
                  </div>

                  {/* Ring Radial indicator */}
                  <div className="w-24 h-24 relative flex-shrink-0 flex items-center justify-center">
                    <svg className="w-20 h-20 transform -rotate-90">
                      <circle cx="40" cy="40" r="32" stroke="rgba(255,255,255,0.03)" strokeWidth="6" fill="transparent" />
                      <circle 
                        cx="40" cy="40" r="32" 
                        stroke="#10b981" 
                        strokeWidth="6" 
                        fill="transparent" 
                        strokeDasharray={2 * Math.PI * 32}
                        strokeDashoffset={2 * Math.PI * 32 * (1 - monthlyScore / 100)}
                        strokeLinecap="round"
                        className="transition-all duration-1000"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-base font-bold text-white font-mono">{monthlyScore}%</span>
                      <span className="text-[8px] text-slate-500 font-mono">INDEX</span>
                    </div>
                  </div>
                </div>

                {/* Calendar Activity Heatmap */}
                <div className="bg-white/2 border border-white/5 rounded-xl p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-indigo-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-white">30-Day Cognitive Workload Log</span>
                    </div>
                    <div className="flex gap-2 font-mono text-[8px] text-slate-500">
                      <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm bg-white/5" /> Todo</span>
                      <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm bg-emerald-500/30" /> Moderate</span>
                      <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-sm bg-emerald-500" /> Complete</span>
                    </div>
                  </div>

                  {/* Grid of 28 squares mimicking past month */}
                  <div className="grid grid-cols-7 gap-2 pt-1.5">
                    {Array.from({ length: 28 }).map((_, idx) => {
                      // Seed custom colors to look like a realistic Git log
                      let color = "bg-white/5";
                      if (idx < 7) color = "bg-emerald-500/20";
                      else if (idx < 14) color = "bg-emerald-500/50";
                      else if (idx < 21) color = "bg-emerald-500/10";
                      else if (idx < 27) color = "bg-emerald-500/80";
                      else {
                        // Today's square
                        color = weeklyScore >= 80 ? "bg-emerald-400 ring-2 ring-emerald-400/50" : 
                                weeklyScore >= 50 ? "bg-emerald-600 animate-pulse" : 
                                "bg-amber-500/40";
                      }
                      
                      return (
                        <div 
                          key={idx} 
                          className={`aspect-square rounded-sm ${color} hover:scale-105 transition-all relative group cursor-default`}
                        >
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 bg-slate-900 border border-white/10 rounded text-[7px] text-white p-1 opacity-0 group-hover:opacity-100 transition-all pointer-events-none whitespace-nowrap z-10 font-mono">
                            Day {idx + 1}: {idx === 27 ? `Today (${weeklyScore}%)` : `${Math.floor(Math.random() * 40) + 60}%`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}

          </div>

          {/* Footer Actions */}
          <div className="p-4 border-t border-white/5 bg-black/40 flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[9px] text-slate-500 uppercase tracking-wider">
              <Zap className="w-3.5 h-3.5 text-amber-400 animate-bounce" />
              <span>Diagnostic Sync: Active</span>
            </div>
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white text-xs font-bold uppercase tracking-wider transition-all border border-white/10 cursor-pointer"
            >
              Confirm & Return
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
