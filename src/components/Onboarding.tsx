import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Cpu, 
  Terminal, 
  Shield, 
  ArrowRight, 
  Activity, 
  AlertTriangle,
  Sparkles,
  TrendingUp,
  Briefcase,
  ShieldAlert,
  Lightbulb,
  Check,
  Plus,
  Trash2,
  Heart
} from "lucide-react";
import { UserProfile } from "../types";

interface OnboardingProps {
  onComplete: (profile: UserProfile) => void;
}

export default function Onboarding({ onComplete }: OnboardingProps) {
  const [bootStep, setBootStep] = useState(0);
  const [bootLogs, setBootLogs] = useState<string[]>([]);
  const [wizardStep, setWizardStep] = useState(0); // 0: Boot, 1: Name, 2: Scenario, 3: Tone & Urgency, 4: Boot Final

  const [name, setName] = useState("");
  const [scenario, setScenario] = useState<UserProfile["scenario"]>("general_chaos");
  const [advisorTone, setAdvisorTone] = useState<UserProfile["advisorTone"]>("supportive");
  const [urgencyLevel, setUrgencyLevel] = useState<UserProfile["urgencyLevel"]>("high");
  
  const [customTasks, setCustomTasks] = useState<string[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const [behaviors, setBehaviors] = useState<string[]>([
    "Procrastination",
    "Consistency"
  ]);
  const [customBehaviorText, setCustomBehaviorText] = useState("");

  // Simulated Boot sequence logs
  useEffect(() => {
    if (bootStep < 5) {
      const logs = [
        "Initializing HumanOS Kernel v1.0.4...",
        "Establishing encrypted sandbox API bridges...",
        "Connecting Cognitive Core to Google AI Studio...",
        "Synapse sync complete. Calibrating user diagnostic profiles...",
        "System operational. Awaiting human identity calibration..."
      ];
      const timer = setTimeout(() => {
        setBootLogs(prev => [...prev, logs[bootStep]]);
        setBootStep(prev => prev + 1);
      }, 550);
      return () => clearTimeout(timer);
    } else {
      const timer = setTimeout(() => {
        setWizardStep(1);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [bootStep]);

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setWizardStep(4); // Show final boot screen

    const profileData = {
      name: name.trim(),
      scenario,
      advisorTone,
      urgencyLevel,
      onboarded: true,
      customTasks,
      behaviors
    };

    try {
      const response = await fetch("/api/profile", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify(profileData)
      });
      const data = await response.json();
      
      // Delay slightly to enjoy the final booting animation
      setTimeout(() => {
        onComplete(data.profile);
      }, 2000);
    } catch (e) {
      console.warn("Onboarding submission failed, completing with local state", e);
      onComplete({
        name: name.trim(),
        scenario,
        scenarioTitle: "Sprint Recovery",
        urgencyLevel,
        advisorTone,
        activeContext: "Managing emergency crunch tasks.",
        onboarded: true,
        behaviors
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-blue-500/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="w-full max-w-lg bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6 md:p-8 shadow-2xl relative z-10">
        
        {/* Main Title Badge */}
        <div className="flex items-center gap-3 border-b border-white/5 pb-4 mb-6">
          <Cpu className="w-6 h-6 text-blue-400 animate-pulse" />
          <div>
            <h1 className="font-display font-bold text-xl tracking-tight text-white">
              Human<span className="text-blue-400">OS</span>
            </h1>
            <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest">Last-Minute Life Saver System Initialization</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {/* STEP 0: Boot sequence diagnostics */}
          {wizardStep === 0 && (
            <motion.div
              key="boot"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="font-mono text-xs text-slate-300 space-y-2 h-48 flex flex-col justify-end"
            >
              <div className="flex items-center gap-2 text-blue-400 mb-2 font-bold tracking-widest text-[10px]">
                <Terminal className="w-4 h-4" />
                <span>SYSTEM DIAGNOSTIC RUNTIME:</span>
              </div>
              {bootLogs.map((log, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -5 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3 }}
                  className="flex items-start gap-2 text-[11px] text-slate-400"
                >
                  <span className="text-slate-600 font-bold">&gt;&gt;</span>
                  <span>{log}</span>
                </motion.div>
              ))}
              {bootStep === 5 && (
                <div className="w-full bg-white/5 h-1.5 rounded-full mt-4 overflow-hidden relative border border-white/5">
                  <motion.div 
                    className="bg-blue-400 h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 0.8 }}
                  />
                </div>
              )}
            </motion.div>
          )}

          {/* STEP 1: Enter Name */}
          {wizardStep === 1 && (
            <motion.div
              key="step-name"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-white tracking-tight">Identity Calibration</h2>
                <p className="text-xs text-slate-400">Establish a biological interface moniker. What should HumanOS call you?</p>
              </div>
              
              <div className="relative">
                <input
                  id="human-name-input"
                  type="text"
                  placeholder="Enter your name..."
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && name.trim() && setWizardStep(2)}
                  className="w-full bg-black/60 border border-white/10 rounded-xl px-4 py-3 text-white font-medium focus:outline-none focus:border-blue-500/50 transition-all font-sans placeholder-slate-600 text-sm"
                  autoFocus
                />
              </div>

              <div className="flex justify-end pt-4">
                <button
                  id="next-step-1"
                  onClick={() => setWizardStep(2)}
                  disabled={!name.trim()}
                  className="flex items-center gap-2 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/50 disabled:opacity-50 text-blue-400 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all shadow-lg cursor-pointer"
                >
                  Confirm Identity <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: Choose Crisis Scenario */}
          {wizardStep === 2 && (
            <motion.div
              key="step-scenario"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-white tracking-tight">Task to be done</h2>
                <p className="text-xs text-slate-400">Choose one of our optimized scenario presets, or start from scratch and append your own customized tasks below.</p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 max-h-[190px] overflow-y-auto pr-1">
                <button
                  id="opt-exam"
                  onClick={() => setScenario("exam_cram")}
                  className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    scenario === "exam_cram"
                      ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                      : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-red-500/10 text-red-400 mt-0.5 border border-red-500/20">
                    <AlertTriangle className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Ultimate 24-Hour Exam Cram</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">A high-stakes academic crunch. Heavy theory, formula sheets, memorization overload.</p>
                  </div>
                </button>

                <button
                  id="opt-project"
                  onClick={() => setScenario("project_crunch")}
                  className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    scenario === "project_crunch"
                      ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                      : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-yellow-500/10 text-yellow-400 mt-0.5 border border-yellow-500/20">
                    <Cpu className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Last-Minute Software Demo Sprint</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">Developer crunch mode. Payment integrations, responsive bugs, release candidates, staging pipelines.</p>
                  </div>
                </button>

                <button
                  id="opt-startup"
                  onClick={() => setScenario("startup_launch")}
                  className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    scenario === "startup_launch"
                      ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                      : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 mt-0.5 border border-emerald-500/20">
                    <Shield className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Startup Launch & Pitch Blitz</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">Venture and funding prep. Slide deck refinement, financial projections, customer metrics.</p>
                  </div>
                </button>

                <button
                  id="opt-chaos"
                  onClick={() => setScenario("general_chaos")}
                  className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    scenario === "general_chaos"
                      ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                      : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 mt-0.5 border border-blue-500/20">
                    <Activity className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Tactical Life Chaos Resolution</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">Overdue taxes, apartment leases, tire replacements, mixed with backlogged emails.</p>
                  </div>
                </button>

                <button
                  id="opt-custom-only"
                  onClick={() => setScenario("custom_only" as any)}
                  className={`flex items-start text-left gap-3 p-2.5 rounded-xl border transition-all cursor-pointer ${
                    scenario === "custom_only"
                      ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                      : "bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/10"
                  }`}
                >
                  <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 mt-0.5 border border-indigo-500/20">
                    <Terminal className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white tracking-wide">Blank Slate - Custom Tasks Only</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">No predefined tasks. Handcraft your entire task list by using the input box below.</p>
                  </div>
                </button>
              </div>

              {/* Add Custom Task Section */}
              <div className="border-t border-white/5 pt-3.5 space-y-2">
                <div className="flex flex-col">
                  <label className="text-[10px] font-bold text-blue-400 uppercase tracking-widest font-mono">
                    Add Your Custom Tasks
                  </label>
                  <p className="text-[10px] text-slate-500">
                    Create custom targets that will be seeded along with your selected scenario.
                  </p>
                </div>
                
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Prepare client deck, Study chapter 4..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (newTaskTitle.trim()) {
                          setCustomTasks([...customTasks, newTaskTitle.trim()]);
                          setNewTaskTitle("");
                        }
                      }
                    }}
                    className="flex-1 bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-white text-xs placeholder-slate-600 focus:outline-none focus:border-blue-500/50"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newTaskTitle.trim()) {
                        setCustomTasks([...customTasks, newTaskTitle.trim()]);
                        setNewTaskTitle("");
                      }
                    }}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-4 py-2 rounded-xl font-bold transition-all cursor-pointer"
                  >
                    Add
                  </button>
                </div>

                {/* List of custom tasks currently added */}
                {customTasks.length > 0 && (
                  <div className="bg-white/5 border border-white/5 rounded-xl p-2 space-y-1 max-h-[90px] overflow-y-auto">
                    {customTasks.map((t, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-black/40 px-2 py-1 rounded-lg border border-white/5 text-[10px] text-slate-300">
                        <span className="truncate pr-2 font-mono font-bold text-slate-200">
                          {t}
                        </span>
                        <button
                          type="button"
                          onClick={() => setCustomTasks(customTasks.filter((_, i) => i !== idx))}
                          className="text-red-400 hover:text-red-300 font-bold px-1 transition-all"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-between pt-3 border-t border-white/5">
                <button
                  id="prev-step-2"
                  onClick={() => setWizardStep(1)}
                  className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 hover:text-white px-3 py-2 cursor-pointer"
                >
                  Back
                </button>
                <button
                  id="next-step-2"
                  onClick={() => setWizardStep(3)}
                  className="flex items-center gap-2 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/50 text-blue-400 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all cursor-pointer"
                >
                  Configure Companion <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: Advisor Tone & Urgency */}
          {wizardStep === 3 && (
            <motion.div
              key="step-tone"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-white tracking-tight font-sans">Digital Twin Settings</h2>
                <p className="text-xs text-slate-400">Define the personality and pressure profile of your cognitive digital twin.</p>
              </div>

              {/* Scrollable Setup to prevent overflow */}
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">

                {/* Personality Selector */}
                <div className="space-y-1.5">
                  <label className="text-[9px] font-bold text-blue-400 uppercase tracking-widest font-mono">Cognitive Advisory Tone</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "supportive", label: "🌟 Empathetic / Supportive", desc: "Motivating, warm, and highly supportive." },
                      { id: "military", label: "🪖 Tactical Commander", desc: "Organized, structured, and highly encouraging team lead." },
                      { id: "analytical", label: "📊 Logical / Analytical", desc: "Helpful metrics, objective facts, and planning insights." },
                      { id: "sarcastic", label: "🙄 Playful / Witty", desc: "Lighthearted, fun-loving, clever and highly encouraging." },
                      { id: "coach", label: "🏎️ Hyper-Focus Coach", desc: "Ultra energetic, high frequency positive checks." },
                      { id: "philosopher", label: "🧠 Philosophical Mentor", desc: "Stoic, thoughtful, mindful equanimity." },
                      { id: "sidekick", label: "🎭 Witty Sidekick", desc: "Humorous, lightweight encouraging companion." }
                    ].map((tone) => (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => setAdvisorTone(tone.id as UserProfile["advisorTone"])}
                        className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                          advisorTone === tone.id
                            ? "bg-blue-500/10 border-blue-500/50 shadow-md"
                            : "bg-white/5 border-white/10 hover:bg-white/10"
                        }`}
                      >
                        <h4 className="text-[11px] font-bold text-white">{tone.label}</h4>
                        <p className="text-[9px] text-slate-400 mt-0.5 leading-normal">{tone.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Behavioral Tendencies Section */}
                <div className="space-y-2 border-t border-white/5 pt-3">
                  <div>
                    <label className="text-[9px] font-bold text-blue-400 uppercase tracking-widest font-mono">Behavioral Tendencies & Traits</label>
                    <p className="text-[9px] text-slate-500 leading-tight">Select your operational habits to update cognitive suggestions.</p>
                  </div>
                  
                  {/* Grid of multi-select tendencies */}
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      "Procrastination",
                      "Low Motivation",
                      "High Motivation",
                      "Consistency",
                      "Discipline",
                      "Learning Speed",
                      "Focus Disruption",
                      "Perfectionism"
                    ].map((trait) => {
                      const isSelected = behaviors.includes(trait);
                      return (
                        <button
                          key={trait}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setBehaviors(behaviors.filter(b => b !== trait));
                            } else {
                              setBehaviors([...behaviors, trait]);
                            }
                          }}
                          className={`px-2.5 py-1 text-[10px] font-medium rounded-full border transition-all cursor-pointer ${
                            isSelected
                              ? "bg-blue-600/20 border-blue-500 text-blue-300 shadow-sm"
                              : "bg-white/5 border-white/10 text-slate-400 hover:border-white/20"
                          }`}
                        >
                          {trait} {isSelected && "✓"}
                        </button>
                      );
                    })}
                  </div>

                  {/* Add Custom behavior type input */}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      placeholder="Type custom behavior (e.g. Impulsive, Night Owl)..."
                      value={customBehaviorText}
                      onChange={(e) => setCustomBehaviorText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (customBehaviorText.trim() && !behaviors.includes(customBehaviorText.trim())) {
                            setBehaviors([...behaviors, customBehaviorText.trim()]);
                            setCustomBehaviorText("");
                          }
                        }
                      }}
                      className="flex-1 bg-black/40 border border-white/10 rounded-lg px-2.5 py-1 text-[11px] text-white focus:outline-none focus:border-blue-500/50"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (customBehaviorText.trim() && !behaviors.includes(customBehaviorText.trim())) {
                          setBehaviors([...behaviors, customBehaviorText.trim()]);
                          setCustomBehaviorText("");
                        }
                      }}
                      className="bg-white/10 hover:bg-white/15 border border-white/10 text-[11px] px-2.5 py-1 rounded-lg text-white font-mono font-bold transition-all cursor-pointer"
                    >
                      + Add
                    </button>
                  </div>

                  {/* Render custom-added ones with removal button */}
                  {behaviors.filter(b => ![
                    "Procrastination",
                    "Low Motivation",
                    "High Motivation",
                    "Consistency",
                    "Discipline",
                    "Learning Speed",
                    "Focus Disruption",
                    "Perfectionism"
                  ].includes(b)).length > 0 && (
                    <div className="flex flex-wrap gap-1 bg-black/20 p-1.5 rounded-lg border border-white/5">
                      {behaviors.filter(b => ![
                        "Procrastination",
                        "Low Motivation",
                        "High Motivation",
                        "Consistency",
                        "Discipline",
                        "Learning Speed",
                        "Focus Disruption",
                        "Perfectionism"
                      ].includes(b)).map((trait) => (
                        <span key={trait} className="flex items-center gap-1 bg-blue-900/20 border border-blue-500/30 text-blue-300 text-[9px] font-mono px-2 py-0.5 rounded-md">
                          {trait}
                          <button
                            type="button"
                            onClick={() => setBehaviors(behaviors.filter(b => b !== trait))}
                            className="text-red-400 hover:text-red-300 ml-1 font-bold font-sans"
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Emergency Level */}
                <div className="space-y-1.5 border-t border-white/5 pt-3">
                  <label className="text-[9px] font-bold text-blue-400 uppercase tracking-widest font-mono">System Emergency Urgency</label>
                  <div className="flex flex-wrap gap-1">
                    {[
                      { id: "low_key", label: "Low Key Sprint" },
                      { id: "moderate", label: "Moderate" },
                      { id: "high", label: "High Alert" },
                      { id: "critical", label: "CRITICAL CRUNCH" },
                      { id: "apocalyptic", label: "Apocalyptic Meltdown" }
                    ].map((level) => (
                      <button
                        key={level.id}
                        type="button"
                        onClick={() => setUrgencyLevel(level.id as UserProfile["urgencyLevel"])}
                        className={`flex-1 min-w-[90px] py-1.5 text-[10px] font-bold uppercase tracking-wider rounded-lg border text-center transition-all cursor-pointer ${
                          urgencyLevel === level.id
                            ? "bg-blue-600/20 border-blue-500 text-white"
                            : `bg-white/5 border-white/10 text-slate-400 hover:bg-white/10`
                        }`}
                      >
                        {level.label}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              <div className="flex justify-between pt-3 border-t border-white/5">
                <button
                  id="prev-step-3"
                  type="button"
                  onClick={() => setWizardStep(2)}
                  className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400 hover:text-white px-3 py-2 cursor-pointer"
                >
                  Back
                </button>
                <button
                  id="boot-os-btn"
                  type="button"
                  onClick={handleSubmit}
                  className="flex items-center gap-2 bg-gradient-to-r from-blue-600/20 to-indigo-600/20 hover:from-blue-600/30 hover:to-indigo-600/30 border border-indigo-500/50 text-indigo-300 px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-widest transition-all cursor-pointer"
                >
                  Boot HumanOS <Cpu className="w-4 h-4 text-blue-200 animate-pulse" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: Booting Operating System Final Animation */}
          {wizardStep === 4 && (
            <motion.div
              key="step-booting"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="py-12 flex flex-col items-center justify-center space-y-4"
            >
              <div className="relative">
                <motion.div 
                  className="w-16 h-16 rounded-full border-4 border-blue-500/10 border-t-blue-500"
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                />
                <Cpu className="w-6 h-6 text-blue-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
              </div>

              <div className="text-center">
                <h3 className="font-display font-bold text-white text-sm tracking-widest uppercase">Booting HumanOS Cortex</h3>
                <p className="text-xs text-blue-400 font-mono mt-1">Injecting "{advisorTone.toUpperCase()}" digital twin parameters...</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
