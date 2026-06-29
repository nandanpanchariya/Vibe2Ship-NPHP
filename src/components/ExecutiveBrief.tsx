import React, { useEffect, useState } from "react";
import { Sparkles, RefreshCw, AlertTriangle, Play, HelpCircle, Flame } from "lucide-react";
import { UserProfile } from "../types";

interface ExecutiveBriefProps {
  profile: UserProfile;
  tasksCount: number;
}

export default function ExecutiveBrief({ profile, tasksCount }: ExecutiveBriefProps) {
  const [brief, setBrief] = useState<string>("");
  const [loading, setLoading] = useState(true);

  const fetchBrief = async (force = false) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/brief${force ? "?force=true" : ""}`);
      const data = await response.json();
      setBrief(data.brief || "- Assessment offline. Maintain steady momentum.");
    } catch (e) {
      console.warn("Failed to load AI brief", e);
      setBrief("- System failure on cognitive assessment.\n- Focus on immediate pending action items.\n- Remember to pace your energy cycles.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBrief(false);
  }, [profile.advisorTone, tasksCount]);

  // Determine design tone highlights
  const toneTheme = {
    military: {
      color: "border-red-500/20 bg-red-500/5 text-red-400",
      glow: "",
      icon: Flame,
      title: "TACTICAL BRIEFING"
    },
    sarcastic: {
      color: "border-amber-500/20 bg-amber-500/5 text-amber-400",
      glow: "",
      icon: HelpCircle,
      title: "PLAYFUL INSIGHTS & ADVICE"
    },
    analytical: {
      color: "border-blue-500/20 bg-blue-500/5 text-blue-400",
      glow: "",
      icon: Play,
      title: "CORTEX OPTIMIZATION VECTORS"
    },
    supportive: {
      color: "border-emerald-500/20 bg-emerald-500/5 text-emerald-400",
      glow: "",
      icon: Sparkles,
      title: "DAILY MOTIVATION & SPRINT MAP"
    }
  }[profile.advisorTone] || {
    color: "border-white/10 bg-white/5 text-slate-300",
    glow: "",
    icon: Sparkles,
    title: "EXECUTIVE BRIEF"
  };

  const IconComponent = toneTheme.icon;

  return (
    <div className={`p-5 rounded-xl border ${toneTheme.color} relative overflow-hidden transition-all duration-300`}>
      <div className="flex items-center justify-between border-b border-white/5 pb-2.5 mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <IconComponent className="w-4 h-4 text-blue-400 animate-pulse" />
          <h2 className="text-xs font-bold font-mono tracking-widest text-slate-400 uppercase">{toneTheme.title}</h2>
        </div>
        <button
          onClick={() => fetchBrief(true)}
          disabled={loading}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all border border-white/10 disabled:opacity-50 cursor-pointer"
          title="Recalibrate Brief"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin text-blue-400" : ""}`} />
        </button>
      </div>

      <div className="relative z-10 space-y-2 font-sans text-sm text-slate-200">
        {loading ? (
          <div className="space-y-2 py-2">
            <div className="h-4 bg-white/5 animate-pulse rounded w-11/12" />
            <div className="h-4 bg-white/5 animate-pulse rounded w-full" />
            <div className="h-4 bg-white/5 animate-pulse rounded w-10/12" />
          </div>
        ) : (
          <div className="whitespace-pre-line leading-relaxed font-medium">
            {brief.split("\n").map((line, index) => {
              if (line.trim().startsWith("-") || line.trim().startsWith("*")) {
                return (
                  <div key={index} className="flex items-start gap-2.5 mb-2 last:mb-0">
                    <span className="text-blue-400 mt-1.5 font-mono text-[10px]">•</span>
                    <span>{line.replace(/^[-*]\s*/, "")}</span>
                  </div>
                );
              }
              return <p key={index} className="mb-2 last:mb-0">{line}</p>;
            })}
          </div>
        )}
      </div>

      {/* Grid ambient lights */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 rounded-full blur-2xl pointer-events-none" />
    </div>
  );
}
