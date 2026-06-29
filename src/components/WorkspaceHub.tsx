import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Mail,
  CheckSquare,
  Video,
  FileText,
  RefreshCw,
  LogOut,
  User as UserIcon,
  ShieldCheck,
  Plus,
  Trash2,
  Check,
  Send,
  Sparkles,
  Link2,
  Copy,
  AlertCircle,
  ExternalLink,
  Pin,
  Search,
  BookOpen,
  CalendarDays,
  Loader2,
  Download,
  Upload
} from "lucide-react";
import { User } from "firebase/auth";
import { initAuth, googleSignIn, logout } from "../lib/firebaseAuth";
import { Task } from "../types";
import {
  fetchTaskLists,
  fetchTasks,
  createGoogleTask,
  updateGoogleTask,
  deleteGoogleTask,
  fetchGmailMessages,
  sendGmailMessage,
  createMeetEvent,
  GoogleTaskList,
  GoogleTask,
  GmailMessage,
  GoogleMeetInfo
} from "../lib/workspaceServices";

interface WorkspaceHubProps {
  tasks: Task[];
  onTasksChange: () => void;
}

// Keep simulation interface
interface KeepNote {
  id: string;
  title: string;
  content: string;
  color: string; // Tailwind hex color
  pinned: boolean;
  createdAt: string;
}

export default function WorkspaceHub({ tasks, onTasksChange }: WorkspaceHubProps) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  // Active Hub Tab: 'gmail' | 'tasks' | 'meet' | 'keep'
  const [activeTab, setActiveTab] = useState<"gmail" | "tasks" | "meet" | "keep">("tasks");

  // Shared generic confirmation modal state
  const [confirmation, setConfirmation] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    onConfirm: () => void;
    confirmText?: string;
    cancelText?: string;
  } | null>(null);

  // ==========================================
  // 1. GOOGLE TASKS STATE & HANDLERS
  // ==========================================
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>("");
  const [googleTasks, setGoogleTasks] = useState<GoogleTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  
  // Create task states
  const [newGTaskTitle, setNewGTaskTitle] = useState("");
  const [newGTaskNotes, setNewGTaskNotes] = useState("");
  const [newGTaskDue, setNewGTaskDue] = useState("");
  const [isAddingGTask, setIsAddingGTask] = useState(false);
  const [submittingGTask, setSubmittingGTask] = useState(false);

  // ==========================================
  // 2. GMAIL STATE & HANDLERS
  // ==========================================
  const [emails, setEmails] = useState<GmailMessage[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [emailSummaries, setEmailSummaries] = useState<Record<string, {
    summary: string;
    priority: string;
    recommendedAction: string;
    loading?: boolean;
  }>>({});
  
  // Compose email states
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isComposing, setIsComposing] = useState(false);

  // ==========================================
  // 3. GOOGLE MEET STATE & HANDLERS
  // ==========================================
  const [meetTitle, setMeetTitle] = useState("");
  const [meetDuration, setMeetDuration] = useState("30");
  const [createdMeets, setCreatedMeets] = useState<GoogleMeetInfo[]>([]);
  const [generatingMeet, setGeneratingMeet] = useState(false);
  const [copiedMeetId, setCopiedMeetId] = useState<string | null>(null);

  // ==========================================
  // 4. GOOGLE KEEP (SIMULATED LOCAL PERSISTENCE)
  // ==========================================
  const [keepNotes, setKeepNotes] = useState<KeepNote[]>([]);
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [newNoteColor, setNewNoteColor] = useState("#fca5a5"); // Default pastel red/orange
  const [searchKeep, setSearchKeep] = useState("");

  const keepColors = [
    { name: "Coral Red", hex: "#fca5a5", bg: "bg-red-500/15 border-red-500/30 text-red-300" },
    { name: "Classic Gold", hex: "#fef08a", bg: "bg-yellow-500/15 border-yellow-500/30 text-yellow-300" },
    { name: "Emerald Green", hex: "#a7f3d0", bg: "bg-emerald-500/15 border-emerald-500/30 text-emerald-300" },
    { name: "Neon Blue", hex: "#93c5fd", bg: "bg-blue-500/15 border-blue-500/30 text-blue-300" },
    { name: "Deep Purple", hex: "#c084fc", bg: "bg-purple-500/15 border-purple-500/30 text-purple-300" },
    { name: "Tactical Charcoal", hex: "#1e293b", bg: "bg-slate-800/50 border-slate-700/60 text-slate-300" }
  ];

  // ==========================================
  // CORE AUTH & INITIALIZATION
  // ==========================================
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, cachedToken) => {
        setUser(currentUser);
        setToken(cachedToken);
        setNeedsAuth(false);
        loadWorkspaceData(cachedToken);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
      }
    );

    // Load Simulated Keep Notes from Local Storage
    const savedNotes = localStorage.getItem("humanos_keep_notes");
    if (savedNotes) {
      try {
        setKeepNotes(JSON.parse(savedNotes));
      } catch (e) {
        console.warn("Failed to load local Keep notes", e);
      }
    } else {
      // Default initial Keep notes
      const initialNotes: KeepNote[] = [
        {
          id: "keep-1",
          title: "💡 Exam Cram Blueprint",
          content: "Focus heavily on binary search trees, asymptotic complexity, and graph traversals. Avoid distractions after 8 PM.",
          color: "#fef08a",
          pinned: true,
          createdAt: new Date().toISOString()
        },
        {
          id: "keep-2",
          title: "💻 Stripe Checkout Bug Isolate",
          content: "Check if the webhook signature validator handles multiple headers correctly. Isolate the environment variables.",
          color: "#93c5fd",
          pinned: false,
          createdAt: new Date().toISOString()
        }
      ];
      setKeepNotes(initialNotes);
      localStorage.setItem("humanos_keep_notes", JSON.stringify(initialNotes));
    }

    return () => unsubscribe();
  }, []);

  const loadWorkspaceData = async (accessToken: string) => {
    setApiError(null);
    try {
      // 1. Fetch Task lists
      const lists = await fetchTaskLists(accessToken);
      setTaskLists(lists);
      if (lists.length > 0) {
        setSelectedListId(lists[0].id);
        loadGoogleTasks(accessToken, lists[0].id);
      }

      // 2. Fetch Gmail inbox messages
      setLoadingEmails(true);
      const inbox = await fetchGmailMessages(accessToken);
      setEmails(inbox);
    } catch (err: any) {
      setApiError(err.message || "Failed to load Google Workspace data stream.");
    } finally {
      setLoadingEmails(false);
    }
  };

  const loadGoogleTasks = async (accessToken: string, listId: string) => {
    setLoadingTasks(true);
    try {
      const t = await fetchTasks(accessToken, listId);
      setGoogleTasks(t);
    } catch (err: any) {
      setApiError(err.message || "Failed to sync Google Tasks feed.");
    } finally {
      setLoadingTasks(false);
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
        loadWorkspaceData(result.accessToken);
      }
    } catch (err: any) {
      setApiError(err.message || "OAuth Authentication failed.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setNeedsAuth(true);
    setGoogleTasks([]);
    setTaskLists([]);
    setEmails([]);
  };

  const triggerRefresh = () => {
    if (token) {
      loadWorkspaceData(token);
    }
  };

  // ==========================================
  // GOOGLE TASKS LOGIC
  // ==========================================
  const handleListChange = (listId: string) => {
    setSelectedListId(listId);
    if (token) {
      loadGoogleTasks(token, listId);
    }
  };

  const handleCreateGoogleTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGTaskTitle.trim() || !token || !selectedListId) return;

    setSubmittingGTask(true);
    try {
      await createGoogleTask(token, selectedListId, {
        title: newGTaskTitle.trim(),
        notes: newGTaskNotes.trim() || undefined,
        due: newGTaskDue ? new Date(newGTaskDue).toISOString() : undefined
      });
      setNewGTaskTitle("");
      setNewGTaskNotes("");
      setNewGTaskDue("");
      setIsAddingGTask(false);
      loadGoogleTasks(token, selectedListId);
    } catch (err: any) {
      setApiError(err.message || "Failed to push new task to Google Tasks.");
    } finally {
      setSubmittingGTask(false);
    }
  };

  const handleToggleGoogleTask = async (task: GoogleTask) => {
    if (!token || !selectedListId) return;

    const targetStatus = task.status === "completed" ? "needsAction" : "completed";
    try {
      // Optimistic update
      setGoogleTasks(prev =>
        prev.map(t => (t.id === task.id ? { ...t, status: targetStatus } : t))
      );
      await updateGoogleTask(token, selectedListId, task.id, {
        status: targetStatus
      });
      loadGoogleTasks(token, selectedListId);
    } catch (err: any) {
      setApiError(err.message || "Failed to update Google Task completion status.");
    }
  };

  const triggerDeleteGTask = (task: GoogleTask) => {
    setConfirmation({
      isOpen: true,
      title: "Delete Google Task",
      description: `Are you sure you want to permanently delete the Google Task "${task.title}"? This cannot be undone.`,
      confirmText: "Delete Permanently",
      onConfirm: async () => {
        setConfirmation(null);
        if (!token || !selectedListId) return;
        try {
          await deleteGoogleTask(token, selectedListId, task.id);
          loadGoogleTasks(token, selectedListId);
        } catch (err: any) {
          setApiError(err.message || "Failed to delete Google Task.");
        }
      }
    });
  };

  const handleImportToLocalOS = async (gt: GoogleTask) => {
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `[GTasks] ${gt.title}`,
          category: "execution",
          urgency: "medium",
          timeAllocated: 45,
          deadline: gt.due ? new Date(gt.due).toLocaleDateString() : "Today"
        })
      });

      if (response.ok) {
        onTasksChange();
        setConfirmation({
          isOpen: true,
          title: "Sync Completion",
          description: `"${gt.title}" is now added as a local HumanOS diagnostic milestone.`,
          onConfirm: () => setConfirmation(null),
          confirmText: "Acknowledge"
        });
      }
    } catch (err) {
      console.warn("Failed to cross-sync Google Task to local", err);
    }
  };

  const handleExportLocalToGTasks = async (localTask: Task) => {
    if (!token || !selectedListId) return;

    setConfirmation({
      isOpen: true,
      title: "Confirm Google Tasks Export",
      description: `Push "${localTask.title}" as a fresh entry into your active Google Tasks list?`,
      confirmText: "Export to Google Tasks",
      onConfirm: async () => {
        setConfirmation(null);
        try {
          await createGoogleTask(token, selectedListId, {
            title: localTask.title,
            notes: `Exported from HumanOS Companion. Allocated focus: ${localTask.timeAllocated} minutes. Urgency: ${localTask.urgency}.`
          });
          loadGoogleTasks(token, selectedListId);
        } catch (err: any) {
          setApiError(err.message || "Failed to export task to Google Tasks.");
        }
      }
    });
  };

  // ==========================================
  // GMAIL AI TRIAGE & SEND
  // ==========================================
  const handleSummarizeEmail = async (email: GmailMessage) => {
    setEmailSummaries(prev => ({
      ...prev,
      [email.id]: { summary: "", priority: "medium", recommendedAction: "", loading: true }
    }));

    try {
      const res = await fetch("/api/workspace/summarize-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          from: email.from,
          subject: email.subject,
          snippet: email.snippet
        })
      });

      if (res.ok) {
        const data = await res.json();
        setEmailSummaries(prev => ({
          ...prev,
          [email.id]: {
            summary: data.summary,
            priority: data.priority,
            recommendedAction: data.recommendedAction,
            loading: false
          }
        }));
      } else {
        throw new Error("Triage endpoint failed.");
      }
    } catch (err) {
      setEmailSummaries(prev => ({
        ...prev,
        [email.id]: {
          summary: "Triage error. Failed to parse email context. Please review manually.",
          priority: "medium",
          recommendedAction: "Review mail",
          loading: false
        }
      }));
    }
  };

  const triggerImportEmailAction = async (actionText: string, subject: string) => {
    try {
      const response = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `[Mail Action] ${actionText} (re: ${subject})`,
          category: "emergency",
          urgency: "high",
          timeAllocated: 30,
          deadline: "In 2 hours"
        })
      });

      if (response.ok) {
        onTasksChange();
        setConfirmation({
          isOpen: true,
          title: "Inbox Task Generated",
          description: `Action item successfully injected into your core task backlog.`,
          onConfirm: () => setConfirmation(null),
          confirmText: "Launch Workspace"
        });
      }
    } catch (err) {
      console.warn("Failed to generate task from email recommended action", err);
    }
  };

  const handleSendEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim() || !composeBody.trim() || !token) return;

    // Safety rule requirement: Explicitly confirm before sending emails (destructive/mutating)
    setConfirmation({
      isOpen: true,
      title: "Confirm Email Dispatch",
      description: `Verify that you wish to transmit this email from your account to "${composeTo}" with subject "${composeSubject}"? This cannot be recalled.`,
      confirmText: "Transmit Now",
      onConfirm: async () => {
        setConfirmation(null);
        setIsSendingEmail(true);
        try {
          await sendGmailMessage(token, composeTo.trim(), composeSubject.trim(), composeBody.trim());
          setComposeTo("");
          setComposeSubject("");
          setComposeBody("");
          setIsComposing(false);
          setConfirmation({
            isOpen: true,
            title: "Transmission Successful",
            description: "Your email has been securely sent and logged in your Gmail outbound database.",
            onConfirm: () => setConfirmation(null),
            confirmText: "Dismiss"
          });
        } catch (err: any) {
          setApiError(err.message || "Failed to dispatch Gmail message.");
        } finally {
          setIsSendingEmail(false);
        }
      }
    });
  };

  // ==========================================
  // GOOGLE MEET CONFERENCING
  // ==========================================
  const handleCreateMeet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!meetTitle.trim() || !token) return;

    setGeneratingMeet(true);
    setApiError(null);
    try {
      const meet = await createMeetEvent(token, meetTitle.trim(), Number(meetDuration));
      setCreatedMeets(prev => [meet, ...prev]);
      setMeetTitle("");
    } catch (err: any) {
      setApiError(err.message || "Failed to spawn secure Google Meet session.");
    } finally {
      setGeneratingMeet(false);
    }
  };

  const copyMeetLinkToClipboard = (link: string, id: string) => {
    navigator.clipboard.writeText(link);
    setCopiedMeetId(id);
    setTimeout(() => setCopiedMeetId(null), 2500);
  };

  // ==========================================
  // SIMULATED GOOGLE KEEP LOGIC
  // ==========================================
  const handleAddKeepNote = () => {
    if (!newNoteContent.trim()) return;

    const newNote: KeepNote = {
      id: `keep-${Date.now()}`,
      title: newNoteTitle.trim() || "Untitled Note",
      content: newNoteContent.trim(),
      color: newNoteColor,
      pinned: false,
      createdAt: new Date().toISOString()
    };

    const updated = [newNote, ...keepNotes];
    setKeepNotes(updated);
    localStorage.setItem("humanos_keep_notes", JSON.stringify(updated));

    setNewNoteTitle("");
    setNewNoteContent("");
  };

  const handleTogglePinNote = (noteId: string) => {
    const updated = keepNotes.map(n => (n.id === noteId ? { ...n, pinned: !n.pinned } : n));
    setKeepNotes(updated);
    localStorage.setItem("humanos_keep_notes", JSON.stringify(updated));
  };

  const handleDeleteKeepNote = (noteId: string) => {
    const noteToDelete = keepNotes.find(n => n.id === noteId);
    if (!noteToDelete) return;

    setConfirmation({
      isOpen: true,
      title: "Delete Sticky Note",
      description: `Confirm permanent removal of note "${noteToDelete.title || "Untitled Note"}"?`,
      confirmText: "Delete",
      onConfirm: () => {
        setConfirmation(null);
        const updated = keepNotes.filter(n => n.id !== noteId);
        setKeepNotes(updated);
        localStorage.setItem("humanos_keep_notes", JSON.stringify(updated));
      }
    });
  };

  const filteredKeepNotes = keepNotes.filter(n => {
    const query = searchKeep.toLowerCase();
    return n.title.toLowerCase().includes(query) || n.content.toLowerCase().includes(query);
  });

  const pinnedNotes = filteredKeepNotes.filter(n => n.pinned);
  const regularNotes = filteredKeepNotes.filter(n => !n.pinned);

  // Render content
  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-xl">
      {/* Widget Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-400">
            <BookOpen className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider">Google Workspace Sync</h3>
            <p className="text-[10px] text-slate-500 font-mono">Tasks, Gmail Briefing, Keep, and Google Meet</p>
          </div>
        </div>
        {!needsAuth && user && (
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={triggerRefresh}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-all cursor-pointer"
              title="Sync Workspace Feed"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all cursor-pointer"
              title="Disconnect Google Services"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* API Errors */}
      {apiError && (
        <div className="mx-4 mt-3 p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-[11px] text-red-400 font-mono">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{apiError}</span>
        </div>
      )}

      {needsAuth ? (
        // GOOGLE SIGN IN PROMPT
        <div className="p-6 text-center space-y-4">
          <div className="max-w-sm mx-auto space-y-2">
            <CalendarDays className="w-10 h-10 text-slate-600 mx-auto animate-bounce" />
            <h4 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-widest">Connect Workspace Cortex</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Integrate your Google Workspace suite to see tasks, triage inbox items with the digital twin AI, create instant video calls, and coordinate notes.
            </p>
          </div>

          <div className="pt-2 flex justify-center">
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
                  {isLoggingIn ? "Syncing..." : "Connect Workspace Suite"}
                </span>
              </div>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 font-mono text-[9px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
            <span>Secure encryption and in-memory authorization credentials</span>
          </div>
        </div>
      ) : (
        // LOGGED IN VIEW - SHOW TABS & OPERATIONS
        <div className="p-4 space-y-4">
          
          {/* Active Google User Profile Indicator */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-white/2 border border-white/5 p-2.5 rounded-xl text-xs gap-2">
            <div className="flex items-center gap-2">
              {user?.photoURL ? (
                <img referrerPolicy="no-referrer" src={user.photoURL} alt={user.displayName || "Google Identity"} className="w-6 h-6 rounded-full border border-white/10" />
              ) : (
                <div className="w-6 h-6 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <UserIcon className="w-3 h-3" />
                </div>
              )}
              <span className="font-mono text-slate-500">WORKSPACE OPERATOR:</span>
              <span className="font-bold text-white max-w-[140px] truncate">{user?.displayName || user?.email}</span>
            </div>
            <div className="font-mono text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              <span>SECURE ACCESS ENFORCED</span>
            </div>
          </div>

          {/* Core Navigation Tab Control */}
          <div className="grid grid-cols-4 gap-1.5 bg-black/40 border border-white/5 p-1 rounded-xl">
            {[
              { id: "tasks", label: "Tasks", icon: CheckSquare },
              { id: "gmail", label: "Gmail", icon: Mail },
              { id: "meet", label: "Meet", icon: Video },
              { id: "keep", label: "Keep Note", icon: FileText }
            ].map((tab) => {
              const IconComp = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`py-2 rounded-lg font-mono text-[10px] font-bold uppercase transition-all duration-300 flex flex-col sm:flex-row items-center justify-center gap-1.5 border cursor-pointer ${
                    active
                      ? "bg-indigo-500/10 border-indigo-500/35 text-indigo-400"
                      : "bg-transparent border-transparent text-slate-500 hover:text-white"
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* ========================================== */}
          {/* TAB CONTENT: GOOGLE TASKS MANAGER */}
          {/* ========================================== */}
          {activeTab === "tasks" && (
            <div className="space-y-4">
              
              {/* Task List Selector & New Task Toggle */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white/2 border border-white/5 p-2 rounded-xl">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-500 uppercase">Task List:</span>
                  <select
                    value={selectedListId}
                    onChange={(e) => handleListChange(e.target.value)}
                    className="bg-[#0c0d12] border border-white/10 rounded px-2.5 py-1 text-xs text-white font-mono focus:outline-none focus:border-indigo-500/50"
                  >
                    {taskLists.map(list => (
                      <option key={list.id} value={list.id}>{list.title}</option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => setIsAddingGTask(!isAddingGTask)}
                  className="px-2.5 py-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 border border-indigo-500/20 text-[10px] font-mono font-bold uppercase tracking-wider cursor-pointer"
                >
                  {isAddingGTask ? "Close Input" : "[+] Add Google Task"}
                </button>
              </div>

              {/* Add New Task Form Panel */}
              {isAddingGTask && (
                <motion.form
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  onSubmit={handleCreateGoogleTask}
                  className="bg-black/60 border border-white/5 rounded-xl p-3.5 space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Task Title *</label>
                      <input
                        type="text"
                        required
                        value={newGTaskTitle}
                        onChange={(e) => setNewGTaskTitle(e.target.value)}
                        placeholder="e.g. Critical project checkout fixes"
                        className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Target Due Date</label>
                      <input
                        type="date"
                        value={newGTaskDue}
                        onChange={(e) => setNewGTaskDue(e.target.value)}
                        className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono mt-1"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Notes / Description</label>
                    <textarea
                      value={newGTaskNotes}
                      onChange={(e) => setNewGTaskNotes(e.target.value)}
                      placeholder="Add brief focus coordinates or specific criteria..."
                      className="w-full h-14 bg-white/5 border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingGTask}
                    className="w-full py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {submittingGTask ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>Push to Google Tasks</span>
                  </button>
                </motion.form>
              )}

              {/* Tasks List */}
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                {loadingTasks ? (
                  <div className="p-8 text-center text-slate-500 font-mono text-xs flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                    <span>Syncing cloud checklist tasks...</span>
                  </div>
                ) : googleTasks.length === 0 ? (
                  <div className="p-6 text-center border border-dashed border-white/5 bg-white/1 rounded-xl text-xs text-slate-500 font-mono">
                    No active tasks found in this Google Task list.
                  </div>
                ) : (
                  googleTasks.map((gt) => {
                    const isCompleted = gt.status === "completed";
                    return (
                      <div
                        key={gt.id}
                        className={`p-3 bg-white/2 border rounded-xl flex items-center justify-between gap-3 transition-all ${
                          isCompleted ? "border-emerald-500/20 bg-emerald-950/5 opacity-60" : "border-white/5 hover:border-white/10"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          {/* Checkbox trigger */}
                          <button
                            onClick={() => handleToggleGoogleTask(gt)}
                            className={`w-4 h-4 rounded mt-0.5 border flex items-center justify-center cursor-pointer transition-all ${
                              isCompleted
                                ? "bg-emerald-500 border-emerald-400 text-black"
                                : "border-white/20 bg-transparent hover:border-indigo-400"
                            }`}
                          >
                            {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </button>
                          
                          <div className="min-w-0">
                            <span className={`text-xs block font-mono font-medium truncate ${isCompleted ? "line-through text-slate-500" : "text-white"}`}>
                              {gt.title}
                            </span>
                            {gt.notes && (
                              <p className="text-[10px] text-slate-500 truncate mt-0.5">{gt.notes}</p>
                            )}
                            {gt.due && (
                              <span className="text-[8px] bg-white/5 text-slate-400 px-1 py-0.5 rounded font-mono uppercase mt-1 inline-block">
                                Due: {new Date(gt.due).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Control buttons */}
                        <div className="flex items-center gap-1 flex-shrink-0">
                          {/* Import to local OS tasks */}
                          {!isCompleted && (
                            <button
                              onClick={() => handleImportToLocalOS(gt)}
                              className="p-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-indigo-300 border border-indigo-500/10 transition-all cursor-pointer"
                              title="Import to local OS"
                            >
                              <Download className="w-3 h-3" />
                            </button>
                          )}
                          
                          {/* Delete from cloud list */}
                          <button
                            onClick={() => triggerDeleteGTask(gt)}
                            className="p-1 rounded hover:bg-red-500/10 text-slate-600 hover:text-red-400 transition-all cursor-pointer"
                            title="Delete Google Task"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Cross-sync: push active local tasks as Google Tasks */}
              {tasks.filter(t => t.status !== "done").length > 0 && (
                <div className="border-t border-white/5 pt-3 mt-1 space-y-2">
                  <span className="text-[9px] text-slate-500 font-mono uppercase font-bold tracking-wider block">
                    Direct Export local tasks to Selected Google List:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {tasks.filter(t => t.status !== "done").slice(0, 4).map(lt => (
                      <button
                        key={lt.id}
                        onClick={() => handleExportLocalToGTasks(lt)}
                        className="text-[9px] font-mono px-2 py-1 rounded bg-emerald-500/5 hover:bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <Upload className="w-2.5 h-2.5" />
                        <span className="truncate max-w-[120px]">{lt.title}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* ========================================== */}
          {/* TAB CONTENT: GMAIL WORKSPACE */}
          {/* ========================================== */}
          {activeTab === "gmail" && (
            <div className="space-y-4">
              
              {/* Compose vs Inbox selection */}
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider">
                  {isComposing ? "COMPOSE NEW EMAIL OUTBOUND" : "PRIMARY INBOX CORRESPONDENCE"}
                </span>
                
                <button
                  onClick={() => setIsComposing(!isComposing)}
                  className="px-2.5 py-1 rounded bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-400 border border-indigo-500/20 text-[10px] font-mono font-bold uppercase cursor-pointer"
                >
                  {isComposing ? "View Inbox" : "[+] Compose Email"}
                </button>
              </div>

              {isComposing ? (
                // COMPOSE PANEL
                <form onSubmit={handleSendEmailSubmit} className="bg-black/40 border border-white/5 rounded-xl p-3.5 space-y-3">
                  <div>
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Recipient Email *</label>
                    <input
                      type="email"
                      required
                      value={composeTo}
                      onChange={(e) => setComposeTo(e.target.value)}
                      placeholder="recipient@example.com"
                      className="w-full bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Subject *</label>
                    <input
                      type="text"
                      required
                      value={composeSubject}
                      onChange={(e) => setComposeSubject(e.target.value)}
                      placeholder="Brief descriptive focus coordinate..."
                      className="w-full bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Message Content *</label>
                    <textarea
                      required
                      value={composeBody}
                      onChange={(e) => setComposeBody(e.target.value)}
                      placeholder="Compose clear, professional message body..."
                      className="w-full h-24 bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSendingEmail}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    {isSendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    <span>Transmit Email</span>
                  </button>
                </form>
              ) : (
                // INBOX FEED LIST
                <div className="space-y-3 max-h-[350px] overflow-y-auto pr-1">
                  {loadingEmails ? (
                    <div className="p-8 text-center text-slate-500 font-mono text-xs flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                      <span>Syncing inbox intelligence feed...</span>
                    </div>
                  ) : emails.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-white/5 bg-white/1 rounded-xl text-xs text-slate-500 font-mono">
                      No primary messages detected. Everything cleared!
                    </div>
                  ) : (
                    emails.map((mail) => {
                      const sumObj = emailSummaries[mail.id];
                      return (
                        <div key={mail.id} className="p-3 bg-white/2 border border-white/5 rounded-xl hover:border-white/10 transition-all flex flex-col gap-2">
                          
                          {/* Email Header */}
                          <div className="flex justify-between items-start gap-1">
                            <div className="min-w-0">
                              <span className="font-bold text-[11px] text-white block truncate">{mail.from}</span>
                              <span className="text-[10px] text-slate-400 block truncate font-medium mt-0.5">{mail.subject}</span>
                            </div>
                            <span className="text-[8px] font-mono text-slate-600 flex-shrink-0 mt-0.5 truncate max-w-[80px]">
                              {mail.date.replace(/GMT.*/i, "").trim()}
                            </span>
                          </div>

                          {/* Snippet snippet */}
                          <p className="text-[10px] text-slate-500 leading-relaxed font-mono line-clamp-2">
                            "{mail.snippet}"
                          </p>

                          {/* Summary AI Intelligence Pane */}
                          {sumObj ? (
                            <div className="mt-2 bg-indigo-950/15 border border-indigo-500/25 rounded-lg p-2.5 space-y-2 text-xs">
                              {sumObj.loading ? (
                                <div className="flex items-center gap-1.5 font-mono text-[10px] text-indigo-400">
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>Triage intelligence summarizing...</span>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center justify-between border-b border-white/5 pb-1">
                                    <div className="flex items-center gap-1 text-[9px] font-bold text-indigo-400 font-mono uppercase">
                                      <Sparkles className="w-3 h-3 text-indigo-400 animate-pulse" />
                                      <span>AI Twin Summary</span>
                                    </div>
                                    <span className={`px-1 rounded text-[8px] font-mono font-bold uppercase tracking-wider ${
                                      sumObj.priority === "critical" ? "bg-red-500/10 text-red-400 border border-red-500/20" :
                                      sumObj.priority === "high" ? "bg-orange-500/10 text-orange-400 border border-orange-500/20" :
                                      sumObj.priority === "medium" ? "bg-blue-500/10 text-blue-400 border border-blue-500/20" :
                                      "bg-slate-800 text-slate-400"
                                    }`}>
                                      {sumObj.priority} priority
                                    </span>
                                  </div>
                                  <p className="text-[10px] text-slate-300 leading-relaxed italic">
                                    "{sumObj.summary}"
                                  </p>
                                  <div className="flex items-center justify-between pt-1.5 border-t border-white/5 text-[9px]">
                                    <span className="text-slate-500 font-mono">RECOMMENDED ACTION:</span>
                                    <button
                                      onClick={() => triggerImportEmailAction(sumObj.recommendedAction, mail.subject)}
                                      className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/20 text-emerald-400 font-mono font-bold uppercase transition-all flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                      <span>Schedule: {sumObj.recommendedAction}</span>
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 pt-1 mt-1 border-t border-white/5">
                              <button
                                onClick={() => handleSummarizeEmail(mail)}
                                className="px-2.5 py-0.5 rounded bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 text-[9px] font-mono font-bold uppercase tracking-wide border border-indigo-500/20 flex items-center gap-1 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3 text-indigo-400" />
                                <span>Summarize with AI</span>
                              </button>
                            </div>
                          )}

                        </div>
                      );
                    })
                  )}
                </div>
              )}

            </div>
          )}

          {/* ========================================== */}
          {/* TAB CONTENT: GOOGLE MEET GENERATOR */}
          {/* ========================================== */}
          {activeTab === "meet" && (
            <div className="space-y-4">
              
              {/* Meeting generator inputs */}
              <form onSubmit={handleCreateMeet} className="bg-black/40 border border-white/5 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-[9px] font-mono text-slate-400">
                  <Video className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                  <span className="uppercase font-bold tracking-wider">Spawn Secure Conference Link</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="col-span-1 sm:col-span-2">
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Meeting Topic</label>
                    <input
                      type="text"
                      required
                      value={meetTitle}
                      onChange={(e) => setMeetTitle(e.target.value)}
                      placeholder="e.g. Tactical Sync Call"
                      className="w-full bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600 mt-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-500 font-mono uppercase font-bold">Duration</label>
                    <select
                      value={meetDuration}
                      onChange={(e) => setMeetDuration(e.target.value)}
                      className="w-full bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2 py-1.5 text-xs text-white focus:outline-none font-mono mt-1"
                    >
                      <option value="15">15 mins</option>
                      <option value="30">30 mins</option>
                      <option value="45">45 mins</option>
                      <option value="60">1 hour</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={generatingMeet}
                  className="w-full py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-mono font-bold uppercase rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {generatingMeet ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Generating Meet Link...</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Generate Google Meet</span>
                    </>
                  )}
                </button>
              </form>

              {/* Created Meets list */}
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider block">
                  Active Conference Sessions ({createdMeets.length})
                </span>

                {createdMeets.length === 0 ? (
                  <div className="p-5 text-center border border-dashed border-white/5 bg-white/1 rounded-xl text-xs text-slate-500 font-mono">
                    No generated meetings active. Push button above to launch.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                    {createdMeets.map((meet) => (
                      <div key={meet.eventId} className="p-3 bg-indigo-950/5 border border-indigo-500/20 rounded-xl flex items-center justify-between gap-3">
                        <div className="min-w-0 font-mono">
                          <span className="font-bold text-xs text-white block truncate">{meet.summary}</span>
                          <span className="text-[9px] text-indigo-400 block mt-0.5">
                            Today, {meet.startTime} - {meet.endTime}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 flex-shrink-0">
                          {/* Copy Link Button */}
                          <button
                            onClick={() => copyMeetLinkToClipboard(meet.meetLink, meet.eventId)}
                            className={`p-1.5 rounded border text-[10px] font-mono font-bold uppercase transition-all flex items-center gap-1 cursor-pointer ${
                              copiedMeetId === meet.eventId
                                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                                : "bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10"
                            }`}
                          >
                            {copiedMeetId === meet.eventId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedMeetId === meet.eventId ? "Copied" : "Copy"}</span>
                          </button>

                          {/* Join Link */}
                          <a
                            href={meet.meetLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] font-mono font-bold uppercase flex items-center gap-1 transition-all"
                          >
                            <span>Join</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {/* ========================================== */}
          {/* TAB CONTENT: GOOGLE KEEP Note-taking SIMULATION */}
          {/* ========================================== */}
          {activeTab === "keep" && (
            <div className="space-y-4">
              
              {/* Add simulated Keep Note Inputs */}
              <div className="bg-black/40 border border-white/5 rounded-xl p-3.5 space-y-3">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 mb-1">
                  <FileText className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
                  <span className="uppercase font-bold tracking-wider">Push Local Sticky Keep Note</span>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={newNoteTitle}
                    onChange={(e) => setNewNoteTitle(e.target.value)}
                    placeholder="Sticky Title (optional)..."
                    className="w-full bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                  />
                  <textarea
                    value={newNoteContent}
                    onChange={(e) => setNewNoteContent(e.target.value)}
                    required
                    placeholder="Note coordinate data description..."
                    className="w-full h-16 bg-[#07080c] border border-white/10 focus:border-indigo-500 rounded px-2.5 py-1.5 text-xs text-white focus:outline-none font-mono placeholder:text-slate-600"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/5">
                  {/* Sticky Palette Picker */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-mono text-slate-500 uppercase">Sticky Accent:</span>
                    <div className="flex gap-1.5">
                      {keepColors.map((col) => {
                        const active = newNoteColor === col.hex;
                        return (
                          <button
                            key={col.hex}
                            type="button"
                            onClick={() => setNewNoteColor(col.hex)}
                            style={{ backgroundColor: col.hex }}
                            className={`w-4 h-4 rounded-full border transition-all cursor-pointer ${
                              active ? "border-white ring-1 ring-indigo-500" : "border-transparent opacity-60 hover:opacity-100"
                            }`}
                            title={col.name}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={handleAddKeepNote}
                    className="px-3 py-1 bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] font-mono font-bold uppercase rounded cursor-pointer"
                  >
                    Pin Note
                  </button>
                </div>
              </div>

              {/* Note Search & Masonry Container */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchKeep}
                    onChange={(e) => setSearchKeep(e.target.value)}
                    placeholder="Search sticky logs..."
                    className="w-full bg-white/5 border border-white/10 rounded-lg pl-8 pr-2.5 py-1 text-xs text-white font-mono focus:outline-none"
                  />
                </div>

                {filteredKeepNotes.length === 0 ? (
                  <div className="p-4 text-center text-slate-500 font-mono text-xs border border-dashed border-white/5 rounded-xl bg-white/1">
                    No matching sticky notes found.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                    
                    {/* Pinned section if exist */}
                    {pinnedNotes.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[8px] font-mono text-indigo-400 font-bold uppercase tracking-widest block">
                          📌 Pinned coordinates ({pinnedNotes.length})
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {pinnedNotes.map(n => {
                            const config = keepColors.find(cc => cc.hex === n.color) || keepColors[0];
                            return (
                              <div key={n.id} className={`p-3 rounded-xl border flex flex-col justify-between gap-2 transition-all ${config.bg}`}>
                                <div>
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-bold text-xs text-white truncate block">{n.title}</span>
                                    <button onClick={() => handleTogglePinNote(n.id)} className="p-0.5 text-indigo-400 hover:text-white transition-all cursor-pointer">
                                      <Pin className="w-3 h-3 fill-current" />
                                    </button>
                                  </div>
                                  <p className="text-[10px] mt-1 text-white/90 leading-relaxed font-mono whitespace-pre-wrap">{n.content}</p>
                                </div>
                                <div className="flex items-center justify-end border-t border-white/5 pt-1 mt-1">
                                  <button onClick={() => handleDeleteKeepNote(n.id)} className="p-0.5 text-white/40 hover:text-red-400 transition-all cursor-pointer">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Regular section */}
                    {regularNotes.length > 0 && (
                      <div className="space-y-1.5">
                        {pinnedNotes.length > 0 && <span className="text-[8px] font-mono text-slate-500 font-bold uppercase tracking-widest block">Others</span>}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {regularNotes.map(n => {
                            const config = keepColors.find(cc => cc.hex === n.color) || keepColors[0];
                            return (
                              <div key={n.id} className={`p-3 rounded-xl border flex flex-col justify-between gap-2 transition-all ${config.bg}`}>
                                <div>
                                  <div className="flex items-start justify-between gap-1">
                                    <span className="font-bold text-xs text-white truncate block">{n.title}</span>
                                    <button onClick={() => handleTogglePinNote(n.id)} className="p-0.5 text-white/40 hover:text-indigo-400 transition-all cursor-pointer">
                                      <Pin className="w-3 h-3" />
                                    </button>
                                  </div>
                                  <p className="text-[10px] mt-1 text-white/90 leading-relaxed font-mono whitespace-pre-wrap">{n.content}</p>
                                </div>
                                <div className="flex items-center justify-end border-t border-white/5 pt-1 mt-1">
                                  <button onClick={() => handleDeleteKeepNote(n.id)} className="p-0.5 text-white/40 hover:text-red-400 transition-all cursor-pointer">
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  </div>
                )}
              </div>

            </div>
          )}

        </div>
      )}

      {/* REUSABLE CONFIRMATION DIALOG MODAL (STRICT SAFETY REQUIREMENT) */}
      <AnimatePresence>
        {confirmation?.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-[#0e0f14] border border-white/10 rounded-xl p-5 shadow-2xl space-y-4"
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
                  onClick={() => {
                    setConfirmation(null);
                  }}
                  className="px-4 py-1.5 rounded-lg hover:bg-white/5 border border-white/10 text-slate-400 hover:text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer font-mono"
                >
                  {confirmation.cancelText || "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmation.onConfirm();
                  }}
                  className="px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-600 text-white text-xs font-bold uppercase tracking-wider transition-all cursor-pointer font-mono"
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
