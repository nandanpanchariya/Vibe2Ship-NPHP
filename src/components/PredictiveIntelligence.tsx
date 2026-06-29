import React, { useEffect, useState } from "react";
import { 
  AlertTriangle, 
  ShieldCheck, 
  Zap, 
  BarChart2, 
  RefreshCw, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Sparkles,
  TrendingUp,
  TrendingDown,
  Activity
} from "lucide-react";
import { Task, PredictionAlert } from "../types";

interface PredictiveIntelligenceProps {
  tasks: Task[];
  onTasksChange: () => void;
}

export default function PredictiveIntelligence({ tasks, onTasksChange }: PredictiveIntelligenceProps) {
  const [alerts, setAlerts] = useState<PredictionAlert[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchPredictions = async (force = false) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/predict${force ? "?force=true" : ""}`);
      const data = await response.json();
      setAlerts(data);
    } catch (e) {
      console.warn("Failed to load predictive threat intelligence", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPredictions(false);
  }, [tasks.length]);

  // Compute metrics from previous behaviour
  const doneTasks = tasks.filter(t => t.status === "done");
  const onTimeTasks = doneTasks.filter(t => t.completedOnTime === true);
  const lateTasks = doneTasks.filter(t => t.completedOnTime === false);
  
  const totalCompleted = doneTasks.length;
  const onTimeRate = totalCompleted > 0 ? Math.round((onTimeTasks.length / totalCompleted) * 100) : 100;
  
  // Calculate the active risk coefficient
  let behaviorCoefficient = 1.0;
  let statusColor = "text-indigo-400 border-indigo-500/20 bg-indigo-500/5";
  let statusMessage = "BASELINE STABLE: Waiting for more task completions to train the cognitive twin.";

  if (totalCompleted > 0) {
    const lateRatio = lateTasks.length / totalCompleted;
    if (lateRatio > 0.5) {
      behaviorCoefficient = 1.0 + (lateRatio - 0.5) * 0.8;
      statusColor = "text-red-400 border-red-500/20 bg-red-500/5";
      statusMessage = "RISK AMPLIFIED: Previous off-time completions have triggered a failure probability surge across pending goals.";
    } else if (lateRatio < 0.5) {
      behaviorCoefficient = 1.0 - (0.5 - lateRatio) * 0.6;
      statusColor = "text-emerald-400 border-emerald-500/20 bg-emerald-500/5";
      statusMessage = "OPTIMIZED EFFICIENCY: High on-time rates have reduced upcoming failure risk scoring metrics.";
    } else {
      behaviorCoefficient = 1.0;
      statusColor = "text-yellow-400 border-yellow-500/20 bg-yellow-500/5";
      statusMessage = "EQUILIBRIUM: Past accomplishments are balanced on-time. Intrinsic parameters are dominating calculations.";
    }
  }

  const typeConfig = {
    bottleneck: { color: "text-red-400 border-red-500/20 bg-red-500/5", icon: AlertTriangle, label: "Friction" },
    risk: { color: "text-orange-400 border-orange-500/20 bg-orange-500/5", icon: AlertTriangle, label: "Risk Event" },
    friction: { color: "text-yellow-400 border-yellow-500/20 bg-yellow-500/5", icon: AlertTriangle, label: "Bottleneck" },
    efficiency: { color: "text-blue-400 border-blue-500/20 bg-blue-500/5", icon: Zap, label: "Efficiency Boost" }
  };

  return (
    <div className="bg-white/5 border border-white/10 rounded-xl p-5 relative overflow-hidden space-y-4">
      
      {/* Title */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
        <div>
          <h2 className="text-xs font-bold font-mono tracking-widest text-slate-400 uppercase flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-orange-400" />
            PREDICTIVE BOTTLENECK ANALYSIS
          </h2>
          <p className="text-[10px] text-slate-500 font-mono">Real-time risk scoring & predictive behavioral feedback</p>
        </div>
        <button
          onClick={() => fetchPredictions(true)}
          disabled={loading}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-orange-400" : ""}`} />
        </button>
      </div>

      {/* BEHAVIORAL COGNITIVE FEEDBACK PANEL (NEW FEATURE) */}
      <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-indigo-400" />
            Previous Behavior Telemetry
          </span>
          <span className="text-[9px] bg-white/5 px-2 py-0.5 rounded border border-white/5 font-mono text-slate-400">
            {totalCompleted} DONE TASKS
          </span>
        </div>

        {/* Dynamic Metric Rows */}
        <div className="grid grid-cols-2 gap-3.5">
          <div className="bg-white/2 p-2.5 rounded-lg border border-white/5 space-y-0.5">
            <span className="block text-[8px] text-slate-500 font-mono font-bold uppercase tracking-widest">On-Time Rate</span>
            <div className="flex items-baseline gap-1">
              <span className={`text-lg font-mono font-bold ${onTimeRate >= 70 ? "text-emerald-400" : onTimeRate >= 45 ? "text-yellow-400" : "text-red-400"}`}>
                {onTimeRate}%
              </span>
              <span className="text-[9px] text-slate-500 font-mono">
                ({onTimeTasks.length} / {totalCompleted})
              </span>
            </div>
            {totalCompleted > 0 && (
              <div className="w-full bg-white/5 h-1 rounded-full overflow-hidden mt-1">
                <div 
                  className={`h-full rounded-full ${onTimeRate >= 70 ? "bg-emerald-500" : onTimeRate >= 45 ? "bg-yellow-500" : "bg-red-500"}`} 
                  style={{ width: `${onTimeRate}%` }}
                />
              </div>
            )}
          </div>

          <div className="bg-white/2 p-2.5 rounded-lg border border-white/5 space-y-0.5">
            <span className="block text-[8px] text-slate-500 font-mono font-bold uppercase tracking-widest">BEHAVIORAL COEFFICIENT</span>
            <div className="flex items-center gap-1.5">
              <span className={`text-lg font-mono font-bold ${behaviorCoefficient > 1.0 ? "text-red-400" : behaviorCoefficient < 1.0 ? "text-emerald-400" : "text-indigo-400"}`}>
                x{behaviorCoefficient.toFixed(2)}
              </span>
              {behaviorCoefficient > 1.0 ? (
                <TrendingUp className="w-4 h-4 text-red-400" />
              ) : behaviorCoefficient < 1.0 ? (
                <TrendingDown className="w-4 h-4 text-emerald-400" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              )}
            </div>
            <span className="block text-[8px] text-slate-500 font-mono leading-none">
              {behaviorCoefficient > 1.0 ? "Amplifying pending risk" : behaviorCoefficient < 1.0 ? "Attenuating pending risk" : "Nominal baseline multiplier"}
            </span>
          </div>
        </div>

        {/* Explain text block */}
        <div className={`p-2.5 rounded-lg border text-[10px] font-mono leading-relaxed ${statusColor}`}>
          {statusMessage}
        </div>
      </div>

      {/* ALERTS SECTION */}
      <div className="space-y-3">
        <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-widest block pl-1">
          Proactive Failure Alerts
        </span>

        {loading ? (
          <div className="space-y-3 py-1">
            <div className="h-16 bg-white/5 animate-pulse rounded-xl border border-white/10" />
            <div className="h-16 bg-white/5 animate-pulse rounded-xl border border-white/10" />
          </div>
        ) : (
          <div className="space-y-3">
            {alerts.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-white/10 rounded-xl">
                <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto mb-2" />
                <p className="text-xs text-slate-500 font-mono">No threat warnings detected. All nodes are functioning perfectly.</p>
              </div>
            ) : (
              alerts.map((alert, index) => {
                const cfg = typeConfig[alert.type] || typeConfig.friction;
                const Icon = cfg.icon;

                // Dynamically adjust risk score based on behavioral coefficient!
                const adjustedRisk = Math.min(99, Math.max(5, Math.round(alert.riskScore * behaviorCoefficient)));

                return (
                  <div key={index} className={`p-4 rounded-xl border ${cfg.color} space-y-3`}>
                    
                    {/* Header Row */}
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className="w-4 h-4 flex-shrink-0" />
                        <span className="text-[9px] font-bold font-mono uppercase tracking-widest bg-black/40 px-2 py-0.5 rounded border border-white/10">
                          {cfg.label.toUpperCase()}
                        </span>
                      </div>
                      {/* Risk Meter Label */}
                      <div className="text-right font-mono text-[10px]">
                        <span className="text-slate-400">RISK INDEX: </span>
                        <span className={`font-bold ${
                          adjustedRisk > 75 
                            ? "text-red-400" 
                            : adjustedRisk > 50 
                              ? "text-orange-400" 
                              : "text-yellow-400"
                        }`}>{adjustedRisk}%</span>
                      </div>
                    </div>

                    {/* Body Content */}
                    <div>
                      <h4 className="text-xs font-bold text-white mb-1 font-display tracking-tight">{alert.title}</h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed font-sans">{alert.description}</p>
                    </div>

                    {/* Proactive Intervention Panel */}
                    <div className="bg-black/40 border border-white/10 rounded-lg p-2.5 flex items-start gap-2">
                      <Zap className="w-3.5 h-3.5 text-orange-400 flex-shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <div className="text-[9px] font-bold text-slate-500 uppercase tracking-widest font-mono">PROACTIVE INTERVENTION:</div>
                        <div className="text-[11px] text-slate-200 font-medium font-sans leading-relaxed">{alert.intervention}</div>
                      </div>
                    </div>

                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

    </div>
  );
}
