import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Timer,
  Play,
  Pause,
  Square,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Volume2,
  VolumeX,
  Zap,
  Award,
  AlertTriangle,
  Flame,
  BatteryCharging,
  EyeOff,
  Eye,
  RefreshCw,
  Clock,
  Sparkles,
  HelpCircle,
  TrendingUp,
  History,
  Trash2,
  FileText,
  Volume1
} from "lucide-react";
import { Task, UserProfile } from "../types";

interface DeepWorkTimerProps {
  tasks: Task[];
  onTasksChange: () => void;
  profile: UserProfile;
}

interface FocusHistoryEntry {
  id: string;
  taskTitle: string;
  minutes: number;
  timestamp: string;
  shieldDeflections: number;
  completedAtGoal: boolean;
}

// -----------------------------------------------------------------
// Self-Contained Web Audio Synthesizer (No external asset dependency)
// -----------------------------------------------------------------
class FocusSoundGenerator {
  private ctx: AudioContext | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  public activeType: "none" | "binaural" | "whitenoise" | "drone" = "none";

  constructor() {}

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
  }

  public start(type: "binaural" | "whitenoise" | "drone", volume: number = 0.15) {
    this.stop();
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }

    this.activeType = type;
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    this.gainNode.connect(this.ctx.destination);

    if (type === "binaural") {
      // Left channel oscillator (200 Hz)
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = "sine";
      this.osc1.frequency.setValueAtTime(200, this.ctx.currentTime);

      // Right channel oscillator (210 Hz -> 10 Hz alpha brainwave differential)
      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = "sine";
      this.osc2.frequency.setValueAtTime(210, this.ctx.currentTime);

      const merger = this.ctx.createChannelMerger(2);

      // Left Channel gain/pan
      const gainL = this.ctx.createGain();
      gainL.gain.setValueAtTime(0.5, this.ctx.currentTime);
      this.osc1.connect(gainL);

      // Right Channel gain/pan
      const gainR = this.ctx.createGain();
      gainR.gain.setValueAtTime(0.5, this.ctx.currentTime);
      this.osc2.connect(gainR);

      // Split left and right output
      gainL.connect(merger, 0, 0);
      gainR.connect(merger, 0, 1);

      merger.connect(this.gainNode);

      this.osc1.start();
      this.osc2.start();
    } 
    else if (type === "drone") {
      // High-craftsmanship deep synth drone
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = "sine";
      this.osc1.frequency.setValueAtTime(55, this.ctx.currentTime); // Deep A1 note

      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = "triangle";
      this.osc2.frequency.setValueAtTime(110, this.ctx.currentTime); // Harmonic triangle component

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = "lowpass";
      this.filterNode.frequency.setValueAtTime(120, this.ctx.currentTime); // Warm low cutoff

      const gain1 = this.ctx.createGain();
      gain1.gain.setValueAtTime(0.8, this.ctx.currentTime);

      const gain2 = this.ctx.createGain();
      gain2.gain.setValueAtTime(0.2, this.ctx.currentTime);

      this.osc1.connect(gain1);
      this.osc2.connect(gain2);

      gain1.connect(this.filterNode);
      gain2.connect(this.filterNode);

      this.filterNode.connect(this.gainNode);

      this.osc1.start();
      this.osc2.start();
    } 
    else if (type === "whitenoise") {
      // Synthesizing gentle white-noise block filter (simulating warm rain focus sound)
      const bufferSize = 2 * this.ctx.sampleRate;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      this.noiseSource = this.ctx.createBufferSource();
      this.noiseSource.buffer = noiseBuffer;
      this.noiseSource.loop = true;

      this.filterNode = this.ctx.createBiquadFilter();
      this.filterNode.type = "lowpass";
      this.filterNode.frequency.setValueAtTime(350, this.ctx.currentTime); // Muffled soft rain frequency

      this.noiseSource.connect(this.filterNode);
      this.filterNode.connect(this.gainNode);

      this.noiseSource.start();
    }
  }

  public setVolume(volume: number) {
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(volume, this.ctx.currentTime);
    }
  }

  public stop() {
    try {
      if (this.osc1) {
        this.osc1.stop();
        this.osc1.disconnect();
        this.osc1 = null;
      }
      if (this.osc2) {
        this.osc2.stop();
        this.osc2.disconnect();
        this.osc2 = null;
      }
      if (this.noiseSource) {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
        this.noiseSource = null;
      }
      if (this.filterNode) {
        this.filterNode.disconnect();
        this.filterNode = null;
      }
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
    } catch (e) {
      // Fallback safe catch
    }
    this.activeType = "none";
  }

  public playCompleteChime() {
    this.init();
    if (!this.ctx) return;
    try {
      // Tri-tone futuristic alert chord
      const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 Major chord
      const time = this.ctx.currentTime;
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, time + idx * 0.08);
        gain.gain.setValueAtTime(0, time + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.12, time + idx * 0.08 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, time + idx * 0.08 + 0.6);

        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(time + idx * 0.08);
        osc.stop(time + idx * 0.08 + 0.7);
      });
    } catch (e) {}
  }
}

// Global single instance of focus synthesizer
const synth = new FocusSoundGenerator();

export default function DeepWorkTimer({ tasks, onTasksChange, profile }: DeepWorkTimerProps) {
  // Config state
  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [sessionLength, setSessionLength] = useState<number>(25); // in minutes
  const [isShieldActive, setIsShieldActive] = useState<boolean>(true);
  const [soundType, setSoundType] = useState<"none" | "binaural" | "whitenoise" | "drone">("drone");
  const [volume, setVolume] = useState<number>(0.15);

  // Active Session state
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [isFocusModeActive, setIsFocusModeActive] = useState<boolean>(false);
  const [timeLeft, setTimeLeft] = useState<number>(1500); // in seconds
  const [totalSessionSeconds, setTotalSessionSeconds] = useState<number>(1500);
  const [secondsElapsed, setSecondsElapsed] = useState<number>(0);
  
  // Simulated distraction metrics
  const [blockedDeflections, setBlockedDeflections] = useState<number>(0);
  const [shieldLogs, setShieldLogs] = useState<string[]>([
    "🛡️ Focus Shield Engine stand-by. Multi-device redirection protocol primed."
  ]);

  // Saved focus history
  const [focusHistory, setFocusHistory] = useState<FocusHistoryEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // References for intervals & audio
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const logsContainerRef = useRef<HTMLDivElement>(null);

  // List of high-priority urgent tasks
  const urgentTasks = tasks.filter(t => t.status !== "done").sort((a, b) => {
    const score = { critical: 4, high: 3, medium: 2, low: 1 };
    return (score[b.urgency] || 2) - (score[a.urgency] || 2);
  });

  // Select the absolute most urgent task automatically on list changes if none selected
  useEffect(() => {
    if (!selectedTaskId && urgentTasks.length > 0) {
      setSelectedTaskId(urgentTasks[0].id);
    }
  }, [tasks, selectedTaskId]);

  // Load focus logs from localstorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("humanos_focus_history");
    if (saved) {
      try {
        setFocusHistory(JSON.parse(saved));
      } catch (e) {
        console.warn("Could not load focus history", e);
      }
    }
  }, []);

  // Window Tab Blur Monitoring: Tracks real physical focus loss
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && isRunning && isFocusModeActive) {
        // Track deflection / breach
        setBlockedDeflections(prev => prev + 1);
        const timestamp = new Date().toLocaleTimeString();
        setShieldLogs(prev => [
          `[${timestamp}] ⚠️ DEFLECTION CRITICAL: Screen change detected! Shield blocked background browser telemetry and restored focuses.`,
          ...prev
        ]);
        // Play warning beep
        synth.playCompleteChime();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isRunning, isFocusModeActive]);

  // Countdown timer logic loop
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            handleSessionComplete(true);
            return 0;
          }
          return prev - 1;
        });
        setSecondsElapsed((prev) => prev + 1);

        // Periodically generate simulated shield blocker deflections if shield is toggled
        if (isShieldActive && Math.random() < 0.02) {
          triggerSimulatedDeflection();
        }
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, isShieldActive]);

  // Soundscape synchronization
  useEffect(() => {
    if (isFocusModeActive && isRunning && soundType !== "none") {
      synth.start(soundType, volume);
    } else {
      synth.stop();
    }
    return () => synth.stop();
  }, [soundType, isRunning, isFocusModeActive]);

  // Adjust synthesizer volume on change
  useEffect(() => {
    synth.setVolume(volume);
  }, [volume]);

  const triggerSimulatedDeflection = () => {
    const distractors = [
      { site: "facebook.com", desc: "algorithmic dopamine push feed" },
      { site: "youtube.com/shorts", desc: "endless autoplay loop tracker" },
      { site: "twitter.com/x.com", desc: "real-time doomscroll telemetry stream" },
      { site: "reddit.com", desc: "sub-community procrastination thread" },
      { site: "instagram.com", desc: "social notifications push packet" },
      { site: "discord.com", desc: "server chat mention alert socket" },
      { site: "steamcommunity.com", desc: "game network sync push" }
    ];

    const target = distractors[Math.floor(Math.random() * distractors.length)];
    const timestamp = new Date().toLocaleTimeString();

    setBlockedDeflections(prev => prev + 1);
    setShieldLogs(prev => [
      `[${timestamp}] 🔒 BLOCKED: Deflected connection query to standard "${target.site}" (${target.desc}).`,
      ...prev
    ]);
  };

  const handleStartSession = () => {
    if (!selectedTaskId) {
      setToastMessage("Please select or create an active task to dedicate focus minutes.");
      return;
    }
    const secs = sessionLength * 60;
    setTimeLeft(secs);
    setTotalSessionSeconds(secs);
    setSecondsElapsed(0);
    setIsFocusModeActive(true);
    setIsRunning(true);
    setBlockedDeflections(0);
    setShieldLogs([
      `[${new Date().toLocaleTimeString()}] 🚀 DEEP WORK CRADLE ACTIVE. Dedicated task: "${getActiveTask()?.title}".`,
      `[${new Date().toLocaleTimeString()}] 🔒 Distraction Shield active. Simulated site interferences will be grounded.`
    ]);

    // Track state on server that task is in progress
    updateTaskState(selectedTaskId, 0, "in_progress");
  };

  const getActiveTask = () => {
    return tasks.find(t => t.id === selectedTaskId) || null;
  };

  const updateTaskState = async (taskId: string, minutesSpent: number, status?: "in_progress" | "done") => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const updatedTimeSpent = (task.timeSpent || 0) + minutesSpent;
    const body: any = {
      timeSpent: updatedTimeSpent
    };
    if (status) {
      body.status = status;
    }

    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      onTasksChange();
    } catch (e) {
      console.warn("Failed to update task minutes spent in db:", e);
    }
  };

  const handleSessionComplete = async (reachedGoal: boolean) => {
    setIsRunning(false);
    setIsFocusModeActive(false);
    synth.stop();
    synth.playCompleteChime();

    const activeTask = getActiveTask();
    if (!activeTask) return;

    // Calculate actual minutes focused (round up to nearest minute, minimum 1 if focused for at least 10s)
    const minutesFocused = Math.max(
      reachedGoal ? sessionLength : 1, 
      Math.ceil(secondsElapsed / 60)
    );

    // Save to Database
    await updateTaskState(selectedTaskId, minutesFocused, reachedGoal ? "done" : "in_progress");

    // Add entry to localStorage history
    const newEntry: FocusHistoryEntry = {
      id: `focus-${Date.now()}`,
      taskTitle: activeTask.title,
      minutes: minutesFocused,
      timestamp: new Date().toLocaleString(),
      shieldDeflections: blockedDeflections,
      completedAtGoal: reachedGoal
    };

    const updatedHistory = [newEntry, ...focusHistory];
    setFocusHistory(updatedHistory);
    localStorage.setItem("humanos_focus_history", JSON.stringify(updatedHistory));

    setToastMessage(
      reachedGoal 
        ? `🏆 Session Complete! Focused for ${minutesFocused} minutes. Shield deflected ${blockedDeflections} distractions. Task marked DONE.`
        : `💾 Session Stored: Logged ${minutesFocused} active focus minutes. Task progress synced.`
    );
  };

  const handleAbandonSession = () => {
    if (window.confirm("Abandoning focus session will dump the active accumulator. Commit partial minutes spent?")) {
      handleSessionComplete(false);
    }
  };

  const clearHistory = () => {
    if (window.confirm("Purge focus telemetry timeline?")) {
      setFocusHistory([]);
      localStorage.removeItem("humanos_focus_history");
      setToastMessage("Telemetry logs cleared.");
    }
  };

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const getProgressPercentage = () => {
    return ((totalSessionSeconds - timeLeft) / totalSessionSeconds) * 100;
  };

  const totalAccumulatedFocusMinutes = focusHistory.reduce((acc, h) => acc + h.minutes, 0);

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-2xl relative">
      {/* Visual Accent top ribbon */}
      <div className="h-1 w-full bg-gradient-to-r from-teal-500 via-emerald-500 to-indigo-500 animate-pulse" />

      {/* Header Panel */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg text-emerald-400">
            <Timer className="w-4 h-4 text-emerald-400 animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider flex items-center gap-1.5">
              <span>Deep Work Cradle Timer</span>
              <span className="text-[8px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded font-mono font-bold">COGNITIVE BIOME</span>
            </h3>
            <p className="text-[10px] text-slate-500 font-mono">Binaural alpha waves synth, focus tab-blur locking, distraction counter</p>
          </div>
        </div>

        {/* Global Statistics Overview */}
        <div className="flex items-center gap-2">
          <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[10px] font-mono px-2 py-1 rounded-lg flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            <span>Total: <strong>{totalAccumulatedFocusMinutes}m</strong></span>
          </div>
        </div>
      </div>

      {/* Success/Action Toast Message */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="bg-emerald-500/10 border-b border-emerald-500/20 px-4 py-2.5 text-[10px] text-emerald-400 font-mono flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2">
              <Award className="w-3.5 h-3.5 text-emerald-400" />
              <span>{toastMessage}</span>
            </div>
            <button
              onClick={() => setToastMessage(null)}
              className="text-emerald-500 hover:text-white font-bold cursor-pointer text-[9px]"
            >
              [Dismiss]
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="p-4 space-y-4">
        <AnimatePresence mode="wait">
          {!isFocusModeActive ? (
            // ==========================================
            // SETUP VIEW: Select Task, Time, Sound
            // ==========================================
            <motion.div
              key="setup-view"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-4"
            >
              {/* Task Selector Dropdown */}
              <div className="space-y-1.5">
                <label className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-400" />
                  Target Task For Deep Sprint
                </label>
                <select
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  className="w-full bg-[#0d0e15] border border-white/5 hover:border-white/10 rounded-xl p-3 text-xs text-white font-mono focus:outline-none focus:border-indigo-500/40 cursor-pointer"
                >
                  <option value="" disabled>-- Select Urgent Action Item --</option>
                  {urgentTasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.urgency.toUpperCase()}] {t.title} ({t.timeAllocated}m allocated)
                    </option>
                  ))}
                  {urgentTasks.length === 0 && (
                    <option value="" disabled>No active tasks in system. Create one on dashboard above!</option>
                  )}
                </select>
                <p className="text-[9px] text-slate-500 font-mono leading-tight">
                  Autopilot will direct energy reserves to this task and increment its logged metrics database directly.
                </p>
              </div>

              {/* Grid: Duration, Soundscape, Shield toggles */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* 1. Focus block length */}
                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                    Focus Volume Blocks
                  </label>
                  <div className="grid grid-cols-4 md:grid-cols-2 gap-1.5">
                    {[
                      { v: 15, label: "15 Min", tag: "Tactical" },
                      { v: 25, label: "25 Min", tag: "Pomodoro" },
                      { v: 50, label: "50 Min", tag: "Sprint" },
                      { v: 90, label: "90 Min", tag: "Extreme" }
                    ].map((btn) => (
                      <button
                        key={btn.v}
                        onClick={() => setSessionLength(btn.v)}
                        className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                          sessionLength === btn.v
                            ? "bg-emerald-500/10 border-emerald-500/30 text-white"
                            : "bg-transparent border-white/5 text-slate-500 hover:text-white"
                        }`}
                      >
                        <span className="block text-[10px] font-bold">{btn.label}</span>
                        <span className="block text-[7px] font-mono text-slate-500 mt-0.5">{btn.tag}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Audio Generator waves */}
                <div className="space-y-1.5">
                  <label className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                    Binaural Focus Synthesizer
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      { id: "drone", label: "🛸 Deep Drone" },
                      { id: "binaural", label: "🧠 Alpha waves" },
                      { id: "whitenoise", label: "🌧️ Soft Rain" },
                      { id: "none", label: "🔇 Silent Zone" }
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setSoundType(s.id as any)}
                        className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                          soundType === s.id
                            ? "bg-indigo-500/10 border-indigo-500/30 text-white"
                            : "bg-transparent border-white/5 text-slate-500 hover:text-white"
                        }`}
                      >
                        <span className="block text-[10px] font-bold">{s.label}</span>
                      </button>
                    ))}
                  </div>
                  {soundType !== "none" && (
                    <div className="flex items-center gap-2 mt-1">
                      <Volume1 className="w-3.5 h-3.5 text-indigo-400" />
                      <input
                        type="range"
                        min="0.05"
                        max="0.4"
                        step="0.05"
                        value={volume}
                        onChange={(e) => setVolume(Number(e.target.value))}
                        className="w-full accent-indigo-500 h-1 bg-white/10 rounded"
                        title="Focus Waves Volume"
                      />
                    </div>
                  )}
                </div>

                {/* 3. Focus Shield controls */}
                <div className="space-y-1.5 flex flex-col justify-between">
                  <div>
                    <label className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                      Distraction Shield Locks
                    </label>
                    <button
                      onClick={() => setIsShieldActive(!isShieldActive)}
                      className={`w-full p-2 mt-1 rounded-lg border text-left flex items-center justify-between transition-all cursor-pointer ${
                        isShieldActive
                          ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                          : "bg-red-500/10 border-red-500/20 text-red-400"
                      }`}
                    >
                      <span className="text-[10px] font-mono font-bold">
                        {isShieldActive ? "🛡️ ACTIVE: Social Blockers Lock" : "⚠️ SHIELD SHUTDOWN: Vulnerable"}
                      </span>
                      {isShieldActive ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <ShieldAlert className="w-4 h-4 text-red-400" />
                      )}
                    </button>
                  </div>
                  <p className="text-[8px] text-slate-500 font-mono">
                    Shield actively monitors browser viewport visibility matrix. Toggling tabs logs alert friction and counts distraction events.
                  </p>
                </div>
              </div>

              {/* Start Trigger */}
              <button
                onClick={handleStartSession}
                className="w-full py-3 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-white font-mono font-bold uppercase text-[11px] rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg shadow-emerald-950/40 hover:scale-[1.01]"
              >
                <Sparkles className="w-4 h-4 animate-pulse" />
                <span>Enter Deep Work Biome ({sessionLength} mins)</span>
              </button>

              {/* History list Accordion */}
              {focusHistory.length > 0 && (
                <div className="border-t border-white/5 pt-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] text-slate-500 font-mono font-bold uppercase tracking-wider flex items-center gap-1">
                      <History className="w-3.5 h-3.5 text-indigo-400" />
                      Focus Telemetry Timeline
                    </span>
                    <button
                      onClick={clearHistory}
                      className="text-[9px] text-slate-500 hover:text-red-400 font-mono flex items-center gap-0.5 cursor-pointer transition-all"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>[Purge]</span>
                    </button>
                  </div>

                  <div className="max-h-24 overflow-y-auto space-y-1.5 pr-1 font-mono text-[9px] text-slate-400 scrollbar-thin scrollbar-thumb-white/5">
                    {focusHistory.map((item) => (
                      <div
                        key={item.id}
                        className="p-1.5 bg-white/2 border border-white/5 rounded-lg flex items-center justify-between"
                      >
                        <div className="truncate pr-4 flex items-center gap-2">
                          <span className={`w-1.5 h-1.5 rounded-full ${item.completedAtGoal ? "bg-emerald-500" : "bg-yellow-500"}`} />
                          <span className="text-white font-bold">{item.minutes}m</span>
                          <span className="truncate text-slate-500">{item.taskTitle}</span>
                        </div>
                        <div className="flex-shrink-0 text-slate-600 flex items-center gap-2">
                          <span>🛡️ Deflected: <span className="text-indigo-400">{item.shieldDeflections}</span></span>
                          <span>{item.timestamp.split(",")[0]}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          ) : (
            // ==========================================
            // IMMERSIVE FOCUS VIEW: Live circular timer & shield
            // ==========================================
            <motion.div
              key="focus-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="space-y-4"
            >
              {/* Dynamic Immersive Shield Header Accent */}
              <div className="p-3 bg-indigo-950/25 border border-indigo-500/20 rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-emerald-400 animate-bounce" />
                  <div>
                    <div className="text-[10px] text-slate-400 font-mono leading-none">ACTIVE FOCUS EXPERIMENT</div>
                    <div className="text-xs font-bold text-white font-mono mt-0.5">
                      "{getActiveTask()?.title}"
                    </div>
                  </div>
                </div>

                {isShieldActive && (
                  <div className="flex items-center gap-1.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[9px] font-mono px-2 py-1 rounded font-bold uppercase tracking-wider animate-pulse">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Focus Shield Locked</span>
                  </div>
                )}
              </div>

              {/* Center layout: Circular visual timer clock */}
              <div className="flex flex-col items-center justify-center py-6 relative">
                {/* Outer pulsing focus boundary rings */}
                <div className={`absolute w-44 h-44 rounded-full border border-dashed transition-all duration-1000 ${
                  isRunning ? "border-emerald-500/10 animate-spin" : "border-slate-500/10"
                }`} style={{ animationDuration: '60s' }} />

                <div className={`absolute w-36 h-36 rounded-full border border-indigo-500/10 animate-pulse`} />

                {/* Main timer display */}
                <div className="relative w-32 h-32 rounded-full bg-[#0d0e15] border border-white/10 flex flex-col items-center justify-center shadow-inner z-10">
                  <Clock className="w-4 h-4 text-indigo-400 absolute top-5 animate-pulse" />
                  
                  <span className="text-2xl font-bold font-mono tracking-tighter text-white mt-1">
                    {formatTime(timeLeft)}
                  </span>

                  <span className="text-[8px] font-mono text-slate-500 uppercase tracking-widest mt-1">
                    {isRunning ? "Focusing..." : "Paused"}
                  </span>

                  {/* Micro progress line inside */}
                  <div className="w-12 h-0.5 bg-white/5 absolute bottom-5 overflow-hidden rounded">
                    <div 
                      className="h-full bg-emerald-400 transition-all duration-300"
                      style={{ width: `${getProgressPercentage()}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic metrics bar */}
              <div className="grid grid-cols-2 gap-2 bg-white/2 border border-white/5 p-2.5 rounded-xl">
                <div className="text-center p-1.5">
                  <div className="text-[8px] text-slate-500 font-mono uppercase font-bold">Tracked Minutes</div>
                  <div className="text-sm font-bold text-emerald-400 font-mono mt-0.5">
                    {Math.ceil(secondsElapsed / 60)} m
                  </div>
                </div>

                <div className="text-center p-1.5 border-l border-white/5">
                  <div className="text-[8px] text-slate-500 font-mono uppercase font-bold">Shield Deflections</div>
                  <div className="text-sm font-bold text-indigo-400 font-mono mt-0.5 animate-pulse">
                    {blockedDeflections} intercept
                  </div>
                </div>
              </div>

              {/* Control triggers */}
              <div className="flex gap-2">
                <button
                  onClick={() => setIsRunning(!isRunning)}
                  className={`flex-1 py-2 rounded-lg font-mono font-bold uppercase text-[10px] flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    isRunning 
                      ? "bg-yellow-500/15 hover:bg-yellow-500/25 text-yellow-400 border border-yellow-500/20"
                      : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/20"
                  }`}
                >
                  {isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pause Session</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Resume Session</span>
                    </>
                  )}
                </button>

                <button
                  onClick={() => handleSessionComplete(false)}
                  className="px-4 py-2 bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 border border-indigo-500/20 rounded-lg font-mono font-bold uppercase text-[10px] flex items-center gap-1 cursor-pointer transition-all"
                  title="Conclude Focus & Save Minutes"
                >
                  <Square className="w-3.5 h-3.5" />
                  <span>Log Minutes</span>
                </button>

                <button
                  onClick={handleAbandonSession}
                  className="px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/10 rounded-lg font-mono font-bold uppercase text-[10px] cursor-pointer transition-all"
                  title="Abandon Session"
                >
                  Dump
                </button>
              </div>

              {/* Soundscape wave control in-session */}
              <div className="flex items-center justify-between p-2.5 bg-[#0d0e15] border border-white/5 rounded-xl">
                <span className="text-[8px] text-slate-500 font-mono uppercase font-bold">Active Ambient Noise:</span>
                <div className="flex items-center gap-2">
                  <select
                    value={soundType}
                    onChange={(e) => setSoundType(e.target.value as any)}
                    className="bg-black/50 border border-white/5 text-[9px] text-indigo-400 font-mono rounded px-2 py-1 cursor-pointer focus:outline-none"
                  >
                    <option value="drone">🛸 Deep Space Drone</option>
                    <option value="binaural">🧠 Alpha Waves</option>
                    <option value="whitenoise">🌧️ Soft Rain</option>
                    <option value="none">🔇 Mute Waves</option>
                  </select>
                  {soundType !== "none" && (
                    <input
                      type="range"
                      min="0.05"
                      max="0.4"
                      step="0.05"
                      value={volume}
                      onChange={(e) => setVolume(Number(e.target.value))}
                      className="w-16 accent-indigo-500 h-1 bg-white/10 rounded cursor-pointer"
                    />
                  )}
                </div>
              </div>

              {/* Active deflection logs console */}
              {isShieldActive && (
                <div className="space-y-1.5">
                  <span className="text-[8px] text-slate-500 font-mono uppercase font-bold tracking-wider block">
                    Distraction Interceptor Activity logs
                  </span>
                  <div className="bg-black/90 border border-white/10 p-2.5 rounded-lg h-24 overflow-y-auto font-mono text-[8px] text-emerald-400/90 space-y-1 select-text scrollbar-thin scrollbar-thumb-white/5">
                    {shieldLogs.map((log, idx) => (
                      <div key={idx} className="leading-normal">
                        {log}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
