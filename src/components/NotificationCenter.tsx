import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Bell, Check, Trash2, Cpu, AlertTriangle, Clock, 
  Sparkles, ShieldCheck, HelpCircle, BellRing, BellOff,
  RefreshCw, Settings, Info, Trophy, MessageSquareCode
} from "lucide-react";
import { SystemNotification } from "../types";

interface NotificationCenterProps {
  onRefreshState?: () => void;
}

export default function NotificationCenter({ onRefreshState }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loadingAI, setLoadingAI] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<SystemNotification[]>([]);
  notificationsRef.current = notifications;

  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Sync notification permissions on load
  useEffect(() => {
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  // Fetch notifications list
  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        
        // Handle desktop notifications if we received NEW items
        if ("Notification" in window && Notification.permission === "granted") {
          const newItems = data.filter((item: SystemNotification) => {
            const isUnread = !item.read;
            const isRecent = Date.now() - new Date(item.timestamp).getTime() < 10000;
            const alreadyLogged = notificationsRef.current.some(n => n.id === item.id);
            return isUnread && isRecent && !alreadyLogged;
          });

          newItems.forEach((item: SystemNotification) => {
            try {
              new Notification(`HumanOS: ${item.title}`, {
                body: item.text,
                icon: "/favicon.ico",
              });
              if (soundEnabledRef.current) {
                playChime(item.type);
              }
            } catch (err) {
              console.warn("Failed to dispatch push Notification:", err);
            }
          });
        }

        setNotifications(data);
      }
    } catch (err) {
      console.warn("Failed to sync notifications log:", err);
    }
  };

  // Poll for notifications periodically
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(() => {
      fetchNotifications();
    }, 12000); // Poll every 12 seconds
    return () => clearInterval(interval);
  }, []);

  // Handle outside clicks to close dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const playChime = (type: string) => {
    try {
      // Audio synth chime to create distinct system sound effects
      const context = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = context.createOscillator();
      const gain = context.createGain();
      
      osc.connect(gain);
      gain.connect(context.destination);

      if (type === "alert" || type === "deadline") {
        // Double warning beep
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, context.currentTime);
        gain.gain.setValueAtTime(0.15, context.currentTime);
        osc.start();
        osc.stop(context.currentTime + 0.15);
        
        setTimeout(() => {
          const osc2 = context.createOscillator();
          const gain2 = context.createGain();
          osc2.connect(gain2);
          gain2.connect(context.destination);
          osc2.type = "sine";
          osc2.frequency.setValueAtTime(880, context.currentTime);
          gain2.gain.setValueAtTime(0.15, context.currentTime);
          osc2.start();
          osc2.stop(context.currentTime + 0.15);
        }, 200);
      } else if (type === "achievement") {
        // Arpeggio chime
        osc.type = "triangle";
        osc.frequency.setValueAtTime(523.25, context.currentTime); // C5
        osc.frequency.setValueAtTime(659.25, context.currentTime + 0.1); // E5
        osc.frequency.setValueAtTime(783.99, context.currentTime + 0.2); // G5
        osc.frequency.setValueAtTime(1046.50, context.currentTime + 0.3); // C6
        gain.gain.setValueAtTime(0.1, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.6);
        osc.start();
        osc.stop(context.currentTime + 0.6);
      } else {
        // Simple notification chime
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, context.currentTime); // D5
        osc.frequency.exponentialRampToValueAtTime(880, context.currentTime + 0.15);
        gain.gain.setValueAtTime(0.1, context.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.3);
        osc.start();
        osc.stop(context.currentTime + 0.3);
      }
    } catch (e) {
      // AudioContext failed or blocked by autoplay
    }
  };

  const requestPermission = async () => {
    if ("Notification" in window) {
      const resp = await Notification.requestPermission();
      setPermission(resp);
      
      // Dispatch immediate validation alert
      if (resp === "granted") {
        new Notification("HumanOS", {
          body: "Push telemetry has been synchronized. System alerts are now fully integrated with your browser.",
        });
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      const res = await fetch("/api/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        if (onRefreshState) onRefreshState();
      }
    } catch (err) {
      console.warn("Failed to mark read:", err);
    }
  };

  const handleClearHistory = async () => {
    try {
      const res = await fetch("/api/notifications/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        if (onRefreshState) onRefreshState();
      }
    } catch (err) {
      console.warn("Failed to clear log:", err);
    }
  };

  const handleClearSingle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch("/api/notifications/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications);
        if (onRefreshState) onRefreshState();
      }
    } catch (err) {
      console.warn("Failed to clear item:", err);
    }
  };

  const handleTestNotification = async () => {
    try {
      const res = await fetch("/api/notifications/test", { method: "POST" });
      if (res.ok) {
        await fetchNotifications();
        if (onRefreshState) onRefreshState();
      }
    } catch (err) {
      console.warn("Failed to queue test alert:", err);
    }
  };

  const handleGenerateAIDirective = async () => {
    if (loadingAI) return;
    setLoadingAI(true);
    try {
      const res = await fetch("/api/notifications/request-ai", { method: "POST" });
      if (res.ok) {
        await fetchNotifications();
        if (onRefreshState) onRefreshState();
      }
    } catch (err) {
      console.warn("Failed to summon AI advisor directive:", err);
    } finally {
      setLoadingAI(false);
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const getAlertStyle = (type: string, read: boolean) => {
    const base = "p-3.5 rounded-xl border flex gap-3 relative transition-all duration-300 ";
    const readOpacity = read ? "opacity-60 hover:opacity-100 " : "";
    
    switch (type) {
      case "alert":
        return base + readOpacity + "bg-red-500/5 border-red-500/20 text-red-200 hover:bg-red-500/10";
      case "deadline":
        return base + readOpacity + "bg-orange-500/5 border-orange-500/20 text-orange-200 hover:bg-orange-500/10";
      case "achievement":
        return base + readOpacity + "bg-amber-500/5 border-amber-500/20 text-amber-200 hover:bg-amber-500/10";
      case "twin_ping":
        return base + readOpacity + "bg-blue-500/5 border-blue-500/20 text-blue-200 hover:bg-blue-500/10";
      default:
        return base + readOpacity + "bg-slate-500/5 border-white/10 text-slate-300 hover:bg-white/5";
    }
  };

  const getAlertIcon = (type: string) => {
    switch (type) {
      case "alert":
        return <AlertTriangle className="w-4.5 h-4.5 text-red-400 flex-shrink-0" />;
      case "deadline":
        return <Clock className="w-4.5 h-4.5 text-orange-400 flex-shrink-0" />;
      case "achievement":
        return <Trophy className="w-4.5 h-4.5 text-amber-400 flex-shrink-0" />;
      case "twin_ping":
        return <Sparkles className="w-4.5 h-4.5 text-blue-400 flex-shrink-0" />;
      default:
        return <Cpu className="w-4.5 h-4.5 text-slate-400 flex-shrink-0" />;
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      
      {/* Active Bell Button */}
      <button
        id="bell-notification-trigger"
        onClick={() => setIsOpen(!isOpen)}
        className={`p-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-all duration-300 cursor-pointer flex items-center gap-1.5 relative ${isOpen ? "bg-white/10 text-white" : ""}`}
        title="System Diagnostic Alerts"
      >
        {unreadCount > 0 ? (
          <BellRing className="w-4.5 h-4.5 text-blue-400 animate-pulse" />
        ) : (
          <Bell className="w-4.5 h-4.5" />
        )}
        
        {/* Glowing Badge count */}
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-[9px] font-bold text-white font-mono shadow-md animate-bounce">
            {unreadCount}
          </span>
        )}
      </button>

      {/* Main Notifications Dropdown Menu */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="absolute right-0 mt-3.5 w-80 sm:w-96 rounded-2xl bg-[#0e0e0e] border border-white/10 shadow-2xl z-50 overflow-hidden"
          >
            {/* Dropdown Header */}
            <div className="p-4 border-b border-white/10 bg-[#070707] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4.5 h-4.5 text-blue-400" />
                <h3 className="font-display font-bold text-xs tracking-wider text-white uppercase">System Diagnostics</h3>
              </div>
              <div className="flex items-center gap-1.5">
                {/* Audio chime mute switch */}
                <button
                  onClick={() => setSoundEnabled(!soundEnabled)}
                  className={`p-1 rounded-md text-xs cursor-pointer hover:bg-white/5 ${soundEnabled ? "text-emerald-400" : "text-slate-600"}`}
                  title={soundEnabled ? "Mute alert chimes" : "Unmute alert chimes"}
                >
                  <BellOff className={`w-3.5 h-3.5 ${soundEnabled ? "hidden" : "block"}`} />
                  <BellRing className={`w-3.5 h-3.5 ${soundEnabled ? "block" : "hidden"}`} />
                </button>
                
                {/* Browser permission helper */}
                {permission !== "granted" && (
                  <button
                    onClick={requestPermission}
                    className="text-[9px] font-mono font-bold bg-blue-500/10 border border-blue-500/20 text-blue-400 hover:bg-blue-500/20 px-2 py-0.5 rounded cursor-pointer flex items-center gap-1"
                    title="Enable system-wide browser desktop notifications"
                  >
                    Sync Push
                  </button>
                )}
                {permission === "granted" && (
                  <span className="text-[8px] font-mono text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded tracking-widest uppercase">Push Live</span>
                )}
              </div>
            </div>

            {/* AI Advisor summoning controls */}
            <div className="px-4 py-3 bg-[#111] border-b border-white/5 flex gap-2">
              <button
                onClick={handleGenerateAIDirective}
                disabled={loadingAI}
                className="flex-1 text-[10px] font-mono font-bold uppercase tracking-wider bg-blue-600/10 hover:bg-blue-600/25 border border-blue-500/20 hover:border-blue-500/45 text-blue-400 hover:text-blue-300 py-1.5 px-3 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {loadingAI ? (
                  <>
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Summoning AI Twin...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3" />
                    <span>Get Advisor Directive</span>
                  </>
                )}
              </button>
              
              <button
                onClick={handleTestNotification}
                className="text-[10px] font-mono font-bold uppercase tracking-wider bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                title="Trigger a simulated diagnostic alarm"
              >
                <span>Mock Alert</span>
              </button>
            </div>

            {/* Active notifications log body */}
            <div className="max-h-[360px] overflow-y-auto p-3 space-y-2.5">
              {notifications.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center text-center">
                  <div className="p-3 bg-white/5 border border-white/10 rounded-full text-slate-600 mb-2.5">
                    <Info className="w-5 h-5" />
                  </div>
                  <p className="text-xs text-slate-500 font-mono">NO ACTIVE LOGS IN MEMORY</p>
                  <p className="text-[10px] text-slate-600 mt-1">System diagnostics are running normally</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <motion.div
                    key={n.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    className={getAlertStyle(n.type, n.read)}
                  >
                    {/* Unread Indicator Glow Dot */}
                    {!n.read && (
                      <span className={`absolute top-3 right-3 h-2 w-2 rounded-full ${
                        n.type === 'alert' ? 'bg-red-500 animate-ping' : 
                        n.type === 'deadline' ? 'bg-orange-500' : 
                        n.type === 'achievement' ? 'bg-amber-500' : 'bg-blue-500'
                      }`} />
                    )}

                    {getAlertIcon(n.type)}

                    <div className="flex-1 min-w-0 pr-2">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-display font-bold text-xs text-white leading-tight truncate">{n.title}</span>
                        <span className="text-[8px] font-mono text-slate-500 flex-shrink-0">
                          {new Date(n.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 leading-normal font-sans break-words">{n.text}</p>
                    </div>

                    {/* Single notification delete button */}
                    <button
                      onClick={(e) => handleClearSingle(n.id, e)}
                      className="text-slate-600 hover:text-red-400 transition-colors p-1 self-start rounded cursor-pointer"
                      title="Clear from memory log"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))
              )}
            </div>

            {/* Dropdown Footer Controls */}
            {notifications.length > 0 && (
              <div className="p-3 border-t border-white/10 bg-[#070707] flex items-center justify-between gap-3 text-xs font-mono">
                <button
                  onClick={handleMarkAllRead}
                  className="flex items-center gap-1 text-slate-500 hover:text-white hover:underline transition-all cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 text-blue-400" />
                  <span>Mark All Read</span>
                </button>
                <button
                  onClick={handleClearHistory}
                  className="flex items-center gap-1 text-slate-500 hover:text-red-400 hover:underline transition-all cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                  <span>Clear History</span>
                </button>
              </div>
            )}

          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
