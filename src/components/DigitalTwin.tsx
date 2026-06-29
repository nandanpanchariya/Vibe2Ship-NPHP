import React, { useState, useEffect, useRef } from "react";
import { Send, Cpu, User, Terminal, Sparkles, Smile, ShieldAlert, CircleDot, HelpCircle, Mic, MicOff, AlertCircle, Volume2, VolumeX } from "lucide-react";
import { Message, UserProfile } from "../types";

interface DigitalTwinProps {
  profile: UserProfile;
  onTaskAdded: () => void;
}

export default function DigitalTwin({ profile, onTaskAdded }: DigitalTwinProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  
  // Web Speech API States
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  // Text-To-Speech (SpeechSynthesis) States
  const [voiceSynthesizerEnabled, setVoiceSynthesizerEnabled] = useState(true);

  const chatContainerRef = useRef<HTMLDivElement>(null);

  const speakMessage = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    
    // Stop any active speech first
    window.speechSynthesis.cancel();
    
    // Clean commands from output text so it's a clean voice reminder
    const cleanSpeechText = text
      .replace(/\[AUTO_TASK:[^\]]+\]/gi, "")
      .replace(/\[AUTO_REMINDER:[^\]]+\]/gi, "")
      .trim();

    if (!cleanSpeechText) return;

    const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
    
    // Configure voice pitch and speed depending on the twin's selected advisorTone
    if (profile.advisorTone === "military") {
      utterance.rate = 0.95;
      utterance.pitch = 0.85; // Serious and deeper
    } else if (profile.advisorTone === "analytical") {
      utterance.rate = 1.05;
      utterance.pitch = 1.0;  // Precise, robotic/neutral
    } else if (profile.advisorTone === "sarcastic") {
      utterance.rate = 1.12;
      utterance.pitch = 1.15; // High pitch, sarcastic speed
    } else {
      utterance.rate = 1.0;
      utterance.pitch = 1.0;  // Supportive, natural
    }

    window.speechSynthesis.speak(utterance);
  };

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setSpeechSupported(true);
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
        setVoiceFeedback("Listening... Speak now.");
      };

      rec.onend = () => {
        setIsListening(false);
      };

      rec.onerror = (event: any) => {
        console.warn("Speech recognition error", event.error);
        setIsListening(false);
        if (event.error === "not-allowed") {
          setVoiceFeedback("Microphone permission blocked. Please check browser settings.");
        } else {
          setVoiceFeedback(`Voice error: ${event.error}`);
        }
        setTimeout(() => setVoiceFeedback(null), 4000);
      };

      rec.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; ++i) {
          const transcriptChunk = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcriptChunk;
          } else {
            interimTranscript += transcriptChunk;
          }
        }

        const currentText = finalTranscript || interimTranscript;
        if (currentText) {
          setInputText(currentText);
        }

        if (finalTranscript) {
          // Speak detected phrase summary feedback
          const lowerText = finalTranscript.toLowerCase();
          if (lowerText.includes("add task") || lowerText.includes("create task")) {
            setVoiceFeedback("Task command parsed! Directing to cortex...");
          } else if (lowerText.includes("remind") || lowerText.includes("reminder")) {
            setVoiceFeedback("Urgent reminder command parsed! Syncing...");
          } else {
            setVoiceFeedback("Voice captured.");
          }
          setTimeout(() => setVoiceFeedback(null), 3000);
        }
      };

      recognitionRef.current = rec;
    }
  }, []);

  const toggleListening = () => {
    if (!speechSupported) {
      setVoiceFeedback("Web Speech API is not supported in this browser.");
      setTimeout(() => setVoiceFeedback(null), 4000);
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      try {
        setVoiceFeedback("Activating microphone...");
        recognitionRef.current?.start();
      } catch (e) {
        console.warn("Speech failed to start", e);
        recognitionRef.current?.stop();
        // retry
        setTimeout(() => {
          recognitionRef.current?.start();
        }, 400);
      }
    }
  };

  const fetchHistory = async () => {
    try {
      const response = await fetch("/api/twin/chat");
      const data = await response.json();
      setMessages(data);
    } catch (e) {
      console.warn("Failed to load message log", e);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [profile.advisorTone]);

  // Autoscroll chat
  useEffect(() => {
    if (chatContainerRef.current) {
      chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    if (e) e.preventDefault();
    const textToSend = customText || inputText;
    if (!textToSend.trim() || sending) return;

    if (!customText) setInputText("");
    setSending(true);

    // Optimistically render user message
    const tempUserMsg: Message = {
      id: `msg-temp-user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      const response = await fetch("/api/twin/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: textToSend })
      });
      const data = await response.json();
      
      // Update with final history
      setMessages(data.history);

      // Extract last message to play TTS voice reminder
      const lastMsg = data.history[data.history.length - 1];
      if (lastMsg && lastMsg.sender === "twin") {
        if (voiceSynthesizerEnabled) {
          speakMessage(lastMsg.text);
        }
      }

      // Check if an autotask or auto-reminder was appended to trigger a main state refresh
      const lastMsgText = lastMsg?.text || "";
      if (lastMsgText.includes("[AUTO_TASK:") || lastMsgText.includes("[AUTO_REMINDER:")) {
        onTaskAdded(); // Triggers parent task/reminder list refresh!
      }
    } catch (err) {
      console.warn("Failed to submit message to Digital Twin", err);
    } finally {
      setSending(false);
    }
  };

  // Render different system twin avatars
  const getAvatar = () => {
    const avatarStyles = {
      military: { icon: ShieldAlert, color: "text-red-400 bg-red-500/10 border border-red-500/20", label: "TACTICAL LEAD" },
      sarcastic: { icon: Terminal, color: "text-amber-400 bg-amber-500/10 border border-amber-500/20", label: "PLAYFUL NODE" },
      analytical: { icon: CircleDot, color: "text-blue-400 bg-blue-500/10 border border-blue-500/20", label: "CORTEX NODE" },
      supportive: { icon: Smile, color: "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20", label: "COMPANION LINK" }
    }[profile.advisorTone] || { icon: Cpu, color: "text-blue-400 bg-blue-500/10 border border-blue-500/20", label: "TWIN UNIT" };

    const AvatarIcon = avatarStyles.icon;
    return (
      <div className="flex items-center gap-2">
        <div className={`p-1.5 rounded-lg border ${avatarStyles.color} animate-pulse`}>
          <AvatarIcon className="w-4 h-4" />
        </div>
        <span className="font-mono font-bold text-[10px] tracking-widest text-slate-400">{avatarStyles.label}</span>
      </div>
    );
  };

  // Quick suggestions including voice patterns
  const suggestions = [
    "What should I do first?",
    "Add task: Deliver final milestone presentation",
    "Remind me: Check production build status in 10 minutes",
  ];

  return (
    <div className="bg-white/5 border border-white/10 rounded-xl p-5 flex flex-col h-[495px] relative overflow-hidden">
      
      {/* Header */}
      <div className="border-b border-white/5 pb-3 mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-xs font-bold font-mono tracking-widest text-slate-400 uppercase flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400 animate-pulse" />
            DIGITAL TWIN INTERACTIVE LINK
          </h2>
          <p className="text-[10px] text-slate-500 font-mono">Cognitive mirroring: {profile.advisorTone.toUpperCase()} tone synced</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Voice Reminder Speaker Toggle */}
          <button
            type="button"
            onClick={() => {
              const nextVal = !voiceSynthesizerEnabled;
              setVoiceSynthesizerEnabled(nextVal);
              if (!nextVal) {
                window.speechSynthesis.cancel();
              } else {
                speakMessage("Voice reminders activated.");
              }
            }}
            className={`p-1.5 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
              voiceSynthesizerEnabled 
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400" 
                : "bg-white/5 border-white/10 text-slate-500 hover:text-white"
            }`}
            title={voiceSynthesizerEnabled ? "Voice reminders active (Click to mute)" : "Voice reminders muted (Click to activate)"}
          >
            {voiceSynthesizerEnabled ? <Volume2 className="w-3.5 h-3.5 animate-pulse" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
          {getAvatar()}
        </div>
      </div>

      {/* Messages Window */}
      <div
        ref={chatContainerRef}
        className="flex-1 overflow-y-auto space-y-3 mb-4 pr-1 scrollbar-thin scrollbar-thumb-slate-800"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === "user";
          
          // Parse text to separate and highlight auto-tasks & reminders
          const autoTaskRegex = /\[AUTO_TASK:\s*"([^"]+)"\s*\|\s*Urgency:\s*(\w+)\s*\|\s*Category:\s*(\w+)\s*\|\s*Time:\s*(\d+)\]/i;
          const autoReminderRegex = /\[AUTO_REMINDER:\s*"([^"]+)"\s*\|\s*Urgency:\s*(\w+)(?:\s*\|\s*Notes:\s*"([^"]+)")?\]/i;
          
          let cleanText = msg.text.replace(autoTaskRegex, "").replace(autoReminderRegex, "").trim();
          const hasAutoTask = msg.text.match(autoTaskRegex);
          const hasAutoReminder = msg.text.match(autoReminderRegex);

          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : "flex-row"}`}
            >
              {/* Profile Bubble icon */}
              <div className={`p-1.5 rounded-lg text-xs flex-shrink-0 ${isUser ? "bg-indigo-500/10 border border-indigo-500/20 text-indigo-400" : "bg-white/5 border border-white/10 text-slate-500"}`}>
                {isUser ? <User className="w-3.5 h-3.5" /> : <Cpu className="w-3.5 h-3.5" />}
              </div>

              {/* Text cloud */}
              <div className="space-y-1.5 max-w-[80%]">
                <div className={`p-3 rounded-xl text-xs font-sans leading-relaxed ${
                  isUser 
                    ? "bg-indigo-500/10 border border-indigo-500/20 text-slate-100" 
                    : "bg-white/5 border border-white/10 text-slate-100"
                }`}>
                  {cleanText || "Integrating command parameters..."}

                  {/* Auto-task generated block */}
                  {hasAutoTask && (
                    <div className="mt-3 bg-blue-500/10 border border-blue-500/20 rounded-lg p-2.5 space-y-1.5 text-left animate-pulse">
                      <div className="flex items-center gap-1.5 text-[9px] text-blue-400 font-bold font-mono uppercase tracking-widest">
                        <Sparkles className="w-3 h-3" />
                        DIGITAL TWIN AUTOMATIC AGENT ACTION
                      </div>
                      <div className="text-[11px] font-bold text-white font-sans">
                        Seeded task: "{hasAutoTask[1]}"
                      </div>
                      <div className="flex gap-1.5">
                        <span className="text-[9px] font-mono bg-blue-500/10 border border-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">
                          Priority: {hasAutoTask[2].toUpperCase()}
                        </span>
                        <span className="text-[9px] font-mono bg-blue-500/10 border border-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">
                          Category: {hasAutoTask[3].toUpperCase()}
                        </span>
                        <span className="text-[9px] font-mono bg-blue-500/10 border border-blue-500/20 text-blue-300 px-1.5 py-0.5 rounded">
                          Duration: {hasAutoTask[4]}m
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Auto-reminder generated block */}
                  {hasAutoReminder && (
                    <div className="mt-3 bg-rose-500/10 border border-rose-500/20 rounded-lg p-2.5 space-y-1.5 text-left animate-pulse">
                      <div className="flex items-center gap-1.5 text-[9px] text-rose-400 font-bold font-mono uppercase tracking-widest">
                        <Terminal className="w-3 h-3 animate-spin" />
                        DIGITAL TWIN URGENT REMINDER SCHEDULED
                      </div>
                      <div className="text-[11px] font-bold text-white font-sans">
                        Reminder: "{hasAutoReminder[1]}"
                      </div>
                      <div className="text-[9px] font-mono text-slate-300">
                        Notes: {hasAutoReminder[3] || "Scheduled via cognitive channel voice command"}
                      </div>
                      <div>
                        <span className="text-[9px] font-mono bg-rose-500/10 border border-rose-500/20 text-rose-300 px-1.5 py-0.5 rounded inline-block">
                          Urgency Level: {hasAutoReminder[2].toUpperCase()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
                <div className="text-[9px] text-slate-500 font-mono px-1 flex items-center gap-2">
                  <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {!isUser && (
                    <button
                      type="button"
                      onClick={() => speakMessage(msg.text)}
                      className="text-slate-500 hover:text-white transition-all p-0.5 rounded cursor-pointer"
                      title="Speak reminder aloud"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

            </div>
          );
        })}
        {sending && (
          <div className="flex items-center gap-2 text-slate-500 font-mono text-[9px] pl-2 animate-pulse">
            <Cpu className="w-3.5 h-3.5 animate-spin text-blue-400" />
            TWIN IS GENERATING RESPONSE AND ALIGNING CONTEXTS...
          </div>
        )}
      </div>

      {/* Voice Status Alert Banner */}
      {voiceFeedback && (
        <div className="mb-2 bg-blue-500/10 border border-blue-500/20 rounded-lg p-2 flex items-center gap-2 text-[10px] text-blue-300 font-mono">
          <Sparkles className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
          <span>{voiceFeedback}</span>
          {isListening && (
            <span className="flex gap-0.5 items-center ml-auto">
              <span className="w-1 h-3 bg-blue-400 animate-bounce delay-75" />
              <span className="w-1 h-4 bg-blue-400 animate-bounce delay-150" />
              <span className="w-1 h-2 bg-blue-400 animate-bounce" />
            </span>
          )}
        </div>
      )}

      {/* Suggestion Chips */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {suggestions.map((s, idx) => (
          <button
            key={idx}
            onClick={() => handleSendMessage(undefined, s)}
            disabled={sending}
            className="text-[9px] font-mono bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white px-2.5 py-1 rounded-full transition-all cursor-pointer disabled:opacity-40"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Inputs prompt */}
      <form onSubmit={handleSendMessage} className="flex gap-2 relative">
        {/* Voice Microphone Command Button */}
        <button
          type="button"
          onClick={toggleListening}
          disabled={sending}
          className={`p-2 rounded-lg border transition-all cursor-pointer flex items-center justify-center ${
            isListening
              ? "bg-rose-500/20 border-rose-500 text-rose-400 shadow-lg shadow-rose-500/20 animate-pulse"
              : "bg-slate-900 border-white/10 text-slate-400 hover:text-white hover:border-white/20"
          }`}
          title="Voice Command Control (Web Speech API)"
        >
          {isListening ? <Mic className="w-4 h-4 text-rose-400 animate-bounce" /> : <Mic className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={isListening ? "Listening... Speak task or reminder" : `Talk or speak with ${profile.advisorTone} Twin...`}
          className="flex-1 bg-black/60 border border-white/10 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500/50 placeholder-slate-500 font-sans"
          disabled={sending}
        />
        
        <button
          type="submit"
          disabled={sending || !inputText.trim()}
          className="p-2 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/50 text-blue-400 rounded-lg transition-colors cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>

    </div>
  );
}
