import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Clock, 
  ArrowRight, 
  Shuffle, 
  Flame, 
  Zap, 
  Sparkles, 
  CheckCircle2, 
  AlertTriangle, 
  Check, 
  RotateCcw, 
  Loader2,
  CalendarDays,
  Gauge,
  Sliders,
  Scale,
  PlusCircle,
  TrendingUp,
  Award
} from "lucide-react";
import { Task } from "../types";

interface TaskReschedulerProps {
  tasks: Task[];
  onTasksChange: () => void;
}

export default function TaskRescheduler({ tasks, onTasksChange }: TaskReschedulerProps) {
  // Remaining available time today in minutes
  const [availableTime, setAvailableTime] = useState<number>(120); // default 2 hours
  const [selectedStrategy, setSelectedStrategy] = useState<1 | 2>(1);
  const [applying, setApplying] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Incomplete tasks
  const incompleteTasks = tasks.filter(t => t.status !== "done");
  const completedTasksCount = tasks.filter(t => t.status === "done").length;

  // Calculate total original duration of remaining tasks
  const totalRequiredTime = incompleteTasks.reduce((sum, t) => sum + (t.timeAllocated || 30), 0);
  
  // Time Crunch Check
  const isTimeCrunch = availableTime < totalRequiredTime;

  // Clear success message after 4s
  useEffect(() => {
    if (successMsg) {
      const timer = setTimeout(() => setSuccessMsg(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [successMsg]);

  // STRATEGY 1: Focus-First Priority
  // Order: Critical -> High -> Medium -> Low
  // Fit as many as possible within availableTime. Remaining tasks are deferred.
  const getStrategy1Plan = () => {
    const sorted = [...incompleteTasks].sort((a, b) => {
      const score = { critical: 4, high: 3, medium: 2, low: 1 };
      return (score[b.urgency] || 2) - (score[a.urgency] || 2);
    });

    let accumulatedTime = 0;
    const focusTasks: { task: Task; originalTime: number }[] = [];
    const deferredTasks: { task: Task; originalTime: number }[] = [];

    sorted.forEach(task => {
      const duration = task.timeAllocated || 30;
      if (accumulatedTime + duration <= availableTime) {
        accumulatedTime += duration;
        focusTasks.push({ task, originalTime: duration });
      } else {
        deferredTasks.push({ task, originalTime: duration });
      }
    });

    return { focusTasks, deferredTasks, totalPlannedTime: accumulatedTime };
  };

  // STRATEGY 2: Proportional Allocation (Time-Boxing)
  // Divide availableTime among all tasks proportional to their (urgency_score * originalTime)
  const getStrategy2Plan = () => {
    if (incompleteTasks.length === 0) return { allocations: [], totalPlannedTime: 0 };

    const urgencyScoreMap = { critical: 4, high: 3, medium: 2, low: 1 };
    
    // Calculate weights
    const weightedTasks = incompleteTasks.map(task => {
      const score = urgencyScoreMap[task.urgency] || 2;
      const originalTime = task.timeAllocated || 30;
      const weight = originalTime * score;
      return { task, weight, originalTime };
    });

    const totalWeight = weightedTasks.reduce((sum, item) => sum + item.weight, 0);

    // Initial allocations
    let remainingBudget = availableTime;
    let allocations = weightedTasks.map(item => {
      // Proportional share
      const share = totalWeight > 0 ? (item.weight / totalWeight) * availableTime : availableTime / incompleteTasks.length;
      
      // Round to nearest 5 minutes, ensure minimum of 10 minutes (or at least 5)
      let allocatedTime = Math.max(5, Math.round(share / 5) * 5);
      
      return {
        task: item.task,
        originalTime: item.originalTime,
        allocatedTime
      };
    });

    // Adjust sum of rounded times to exactly match availableTime if possible
    let sumAllocated = allocations.reduce((sum, item) => sum + item.allocatedTime, 0);
    let diff = availableTime - sumAllocated;

    // Distribute the difference (+/- 5 mins) to the highest urgency tasks
    if (diff !== 0 && allocations.length > 0) {
      // Sort allocations by urgency desc to adjust them first
      const sortedIndices = [...allocations]
        .map((item, index) => ({ item, index }))
        .sort((a, b) => {
          const scoreA = urgencyScoreMap[a.item.task.urgency] || 2;
          const scoreB = urgencyScoreMap[b.item.task.urgency] || 2;
          return scoreB - scoreA;
        });

      let steps = Math.abs(diff) / 5;
      const sign = diff > 0 ? 1 : -1;

      for (let i = 0; i < steps; i++) {
        const targetIdx = sortedIndices[i % sortedIndices.length].index;
        // Ensure we don't go below 5 mins
        if (sign > 0 || allocations[targetIdx].allocatedTime > 5) {
          allocations[targetIdx].allocatedTime += sign * 5;
        }
      }
    }

    const finalTotalAllocated = allocations.reduce((sum, item) => sum + item.allocatedTime, 0);

    return { allocations, totalPlannedTime: finalTotalAllocated };
  };

  const plan1 = getStrategy1Plan();
  const plan2 = getStrategy2Plan();

  // Handle Apply
  const handleApplyReschedule = async () => {
    if (incompleteTasks.length === 0) return;
    setApplying(true);
    setSuccessMsg(null);

    const updates: any[] = [];

    if (selectedStrategy === 1) {
      // Strategy 1: focusTasks keep attributes; deferredTasks get status/deadline update
      plan1.focusTasks.forEach(item => {
        updates.push({
          id: item.task.id,
          deadline: "Today (Sprint Focus)",
          status: item.task.status === "done" ? "done" : item.task.status // keep active
        });
      });

      plan1.deferredTasks.forEach(item => {
        updates.push({
          id: item.task.id,
          deadline: "Rescheduled / Tomorrow",
          // Let's keep status, but tag them as deferred so the user knows they are pushed back
          status: "todo"
        });
      });
    } else {
      // Strategy 2: Every task gets a new timeAllocated proportional share
      plan2.allocations.forEach(item => {
        updates.push({
          id: item.task.id,
          timeAllocated: item.allocatedTime,
          deadline: "Today (Time-Boxed)"
        });
      });
    }

    try {
      const res = await fetch("/api/tasks/batch-reschedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates })
      });

      if (res.ok) {
        setSuccessMsg(
          selectedStrategy === 1
            ? `Successfully prioritized ${plan1.focusTasks.length} tasks! ${plan1.deferredTasks.length} deferred to Tomorrow.`
            : `Successfully recalculated proportional time boxes for all ${plan2.allocations.length} active tasks!`
        );
        onTasksChange();
      } else {
        throw new Error("Failed to batch update tasks.");
      }
    } catch (e) {
      console.error(e);
      alert("Error executing live reschedule updates.");
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-2xl relative">
      {/* Top Banner Accent */}
      <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-indigo-500 to-rose-500" />

      {/* Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-400">
            <Shuffle className="w-4 h-4 text-indigo-400 animate-spin" style={{ animationDuration: '6s' }} />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Adaptive Emergency Task Rescheduler</span>
              <span className="text-[8px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded font-mono font-bold">ALGORITHMIC</span>
            </h3>
            <p className="text-[10px] text-slate-500 font-mono">Reorder backlog and scale durations to match remaining time constraints</p>
          </div>
        </div>
      </div>

      {/* Success Notification */}
      <AnimatePresence>
        {successMsg && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2 text-[10px] text-emerald-400 font-mono flex items-center gap-2"
          >
            <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
            <span>{successMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-4 space-y-4">
        {/* Step 1: Analyze Tasks and Select Remaining Time */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Left Block: Time Slider & Metrics */}
          <div className="md:col-span-5 bg-white/2 border border-white/5 p-4 rounded-xl flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-indigo-400" />
                  Your Available Time Left
                </span>
                <span className="text-[11px] text-indigo-400 font-mono font-bold bg-indigo-500/10 px-2 py-0.5 rounded">
                  {Math.floor(availableTime / 60)}h {availableTime % 60}m
                </span>
              </div>
              
              <div className="mt-3 space-y-2">
                <input
                  type="range"
                  min="15"
                  max="360"
                  step="15"
                  value={availableTime}
                  onChange={(e) => setAvailableTime(Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg"
                />
                <div className="flex justify-between text-[9px] text-slate-600 font-mono">
                  <span>15m</span>
                  <span>2h</span>
                  <span>4h</span>
                  <span>6h</span>
                </div>
              </div>
            </div>

            {/* Backlog Diagnosis Info */}
            <div className="space-y-2.5 pt-2 border-t border-white/5">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-slate-400">Completed Tasks:</span>
                <span className="text-emerald-400 font-bold">{completedTasksCount} Completed</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-slate-400">Incomplete Tasks:</span>
                <span className="text-slate-200">{incompleteTasks.length} Remaining</span>
              </div>
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-slate-400">Estimated Total Duration:</span>
                <span className="text-slate-200">{Math.floor(totalRequiredTime / 60)}h {totalRequiredTime % 60}m</span>
              </div>

              {/* Dynamic Status / Time Crunch alert */}
              {incompleteTasks.length === 0 ? (
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono rounded flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Perfect! Backlog is entirely clear. No rescheduling needed.</span>
                </div>
              ) : isTimeCrunch ? (
                <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[10px] font-mono rounded-lg space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 animate-bounce" />
                    <span>CRUNCH DETECTED (-{totalRequiredTime - availableTime}m)</span>
                  </div>
                  <p className="text-[9px] text-rose-300/80 leading-relaxed">
                    You have more tasks ({Math.floor(totalRequiredTime / 60)}h {totalRequiredTime % 60}m) than your remaining time. Reschedule below!
                  </p>
                </div>
              ) : (
                <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono rounded flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Sufficient budget today! Plan is stable.</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Block: Two Core Strategies selectors */}
          <div className="md:col-span-7 space-y-2.5">
            <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
              Choose Rescheduling Strategy
            </span>
            
            <div className="grid grid-cols-1 gap-2.5">
              {/* Option 1: Focus-First */}
              <button
                type="button"
                onClick={() => setSelectedStrategy(1)}
                className={`p-3.5 rounded-xl border text-left transition-all relative flex items-start gap-3.5 cursor-pointer ${
                  selectedStrategy === 1
                    ? "bg-indigo-500/10 border-indigo-500/40 text-white shadow-lg"
                    : "bg-white/2 border-white/5 text-slate-400 hover:border-white/10 hover:text-slate-200"
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                  selectedStrategy === 1 ? "bg-indigo-500/20 text-indigo-400" : "bg-white/5 text-slate-500"
                }`}>
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider">1. Urgent-First Focus Mode</span>
                    {selectedStrategy === 1 && (
                      <span className="text-[8px] bg-indigo-500/20 text-indigo-400 px-1.5 py-0.2 rounded font-mono font-bold uppercase">Active Preview</span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1 leading-normal font-mono">
                    Prioritizes tasks by urgency. Keeps full allocated duration for highly critical targets and automatically decommits (defers) excess tasks to tomorrow.
                  </p>
                  <div className="flex gap-4 mt-2 text-[9px] font-mono text-slate-400">
                    <span className="text-emerald-400 font-bold">Focus: {plan1.focusTasks.length} Tasks</span>
                    <span className="text-yellow-500 font-bold">Defer: {plan1.deferredTasks.length} Tasks</span>
                  </div>
                </div>
              </button>

              {/* Option 2: Proportional Allocation */}
              <button
                type="button"
                onClick={() => setSelectedStrategy(2)}
                className={`p-3.5 rounded-xl border text-left transition-all relative flex items-start gap-3.5 cursor-pointer ${
                  selectedStrategy === 2
                    ? "bg-cyan-500/10 border-cyan-500/40 text-white shadow-lg"
                    : "bg-white/2 border-white/5 text-slate-400 hover:border-white/10 hover:text-slate-200"
                }`}
              >
                <div className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                  selectedStrategy === 2 ? "bg-cyan-500/20 text-cyan-400" : "bg-white/5 text-slate-500"
                }`}>
                  <Scale className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider">2. Proportional Time-Boxing</span>
                    {selectedStrategy === 2 && (
                      <span className="text-[8px] bg-cyan-500/20 text-cyan-400 px-1.5 py-0.2 rounded font-mono font-bold uppercase">Active Preview</span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1 leading-normal font-mono">
                    No task is left behind! Divides your available remaining {availableTime} minutes across all active tasks based on their urgency relative weight.
                  </p>
                  <div className="flex gap-4 mt-2 text-[9px] font-mono text-slate-400">
                    <span className="text-cyan-400 font-bold">Time-Boxed: {plan2.allocations.length} Tasks</span>
                    <span className="text-slate-500">Allocated Today: {plan2.totalPlannedTime} mins</span>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Live Proposed Schedule Preview Panel */}
        {incompleteTasks.length > 0 && (
          <div className="bg-white/2 border border-white/5 p-4 rounded-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/5">
              <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-widest flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                Proposed Reschedule Timeline Preview
              </span>
              <span className="text-[9px] font-mono text-slate-500">
                Strategy {selectedStrategy === 1 ? "1 (Focus-First)" : "2 (Time-Boxed)"}
              </span>
            </div>

            {/* List preview container */}
            <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
              {selectedStrategy === 1 ? (
                /* PREVIEW STRATEGY 1 */
                <div className="space-y-3.5">
                  {/* Focus list */}
                  {plan1.focusTasks.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[9px] font-mono font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Focus List (Sufficient Budget)
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {plan1.focusTasks.map(({ task, originalTime }) => (
                          <div key={task.id} className="p-2 bg-emerald-500/5 border border-emerald-500/10 rounded-lg flex items-center justify-between text-xs font-mono">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded font-mono font-bold uppercase">
                                {task.urgency}
                              </span>
                              <span className="text-white truncate">{task.title}</span>
                            </div>
                            <span className="text-slate-300 text-[10px] shrink-0 font-bold ml-2">
                              {originalTime} mins
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Deferred list */}
                  {plan1.deferredTasks.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[9px] font-mono font-bold text-amber-500 uppercase tracking-widest flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                        Deferred Tasks (Pushed to Tomorrow)
                      </div>
                      <div className="grid grid-cols-1 gap-1.5">
                        {plan1.deferredTasks.map(({ task, originalTime }) => (
                          <div key={task.id} className="p-2 bg-amber-500/5 border border-amber-500/10 rounded-lg flex items-center justify-between text-xs font-mono opacity-60">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] text-amber-400 border border-amber-500/20 px-1.5 py-0.2 rounded font-mono font-bold uppercase">
                                {task.urgency}
                              </span>
                              <span className="text-slate-300 truncate line-through">{task.title}</span>
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-amber-500 shrink-0 font-bold ml-2">
                              <span>Tomorrow</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* PREVIEW STRATEGY 2 */
                <div className="space-y-2">
                  <div className="text-[9px] font-mono font-bold text-cyan-400 uppercase tracking-widest flex items-center gap-1 pb-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    Proportional Slices Allocation
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {plan2.allocations.map(({ task, originalTime, allocatedTime }) => {
                      const pctChange = Math.round(((allocatedTime - originalTime) / originalTime) * 100);
                      return (
                        <div key={task.id} className="p-2.5 bg-cyan-500/5 border border-cyan-500/10 rounded-lg flex items-center justify-between text-xs font-mono">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded ${
                              task.urgency === "critical" ? "bg-red-500/20 text-red-400" :
                              task.urgency === "high" ? "bg-orange-500/20 text-orange-400" :
                              task.urgency === "medium" ? "bg-yellow-500/20 text-yellow-400" :
                              "bg-slate-500/20 text-slate-400"
                            }`}>
                              {task.urgency}
                            </span>
                            <span className="text-white truncate">{task.title}</span>
                          </div>

                          <div className="flex items-center gap-2 shrink-0 text-[11px] font-bold ml-2">
                            <span className="text-slate-500 line-through text-[10px]">{originalTime}m</span>
                            <ArrowRight className="w-3 h-3 text-slate-500" />
                            <span className="text-cyan-400">{allocatedTime}m</span>
                            <span className={`text-[9px] px-1 rounded ${pctChange < 0 ? "text-rose-400 bg-rose-500/10" : "text-emerald-400 bg-emerald-500/10"}`}>
                              {pctChange >= 0 ? "+" : ""}{pctChange}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Trigger execution bar */}
        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <p className="text-[9px] text-slate-500 font-mono uppercase tracking-wide leading-tight max-w-[70%]">
            Applying this optimization updates your central system data logs. Your Momentum dials and failure rate meters will dynamically recalibrate.
          </p>

          <button
            onClick={handleApplyReschedule}
            disabled={applying || incompleteTasks.length === 0}
            className={`px-4 py-2 bg-gradient-to-r ${
              selectedStrategy === 1 ? "from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400" : "from-cyan-600 to-cyan-500 hover:from-cyan-500 hover:to-cyan-400"
            } text-white text-[11px] font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-black disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {applying ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Reordering...</span>
              </>
            ) : (
              <>
                <Zap className="w-3.5 h-3.5" />
                <span>Apply & Reschedule</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
