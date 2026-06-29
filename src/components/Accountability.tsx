import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Heart, 
  Send, 
  Trash2, 
  Edit, 
  Mail, 
  Plus, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Sparkles, 
  Check, 
  ShieldCheck, 
  UserCheck,
  RefreshCw,
  Loader2,
  X,
  PlusCircle,
  Save,
  CheckSquare,
  Square
} from "lucide-react";
import { Task, AccountabilityPartner } from "../types";

interface AccountabilityProps {
  tasks: Task[];
  onTasksChange: () => void;
  onClose?: () => void;
}

export default function Accountability({ tasks, onTasksChange, onClose }: AccountabilityProps) {
  const [partner, setPartner] = useState<AccountabilityPartner | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Form states for partner creation/edit
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<"parent" | "friend" | "mentor" | "guardian" | "other">("friend");
  const [contact, setContact] = useState("");
  const [targetTaskCount, setTargetTaskCount] = useState(3);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Interactive UI states
  const [isPinging, setIsPinging] = useState(false);
  const [showPingFeedback, setShowPingFeedback] = useState(false);
  const [showReportPreview, setShowReportPreview] = useState(false);

  // Task inline editing states
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState<Task["category"]>("execution");
  const [editUrgency, setEditUrgency] = useState<Task["urgency"]>("medium");
  const [editStatus, setEditStatus] = useState<Task["status"]>("todo");
  const [editTimeAllocated, setEditTimeAllocated] = useState<number>(30);

  // Task inline creation states
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState<Task["category"]>("execution");
  const [newUrgency, setNewUrgency] = useState<Task["urgency"]>("medium");
  const [newStatus, setNewStatus] = useState<Task["status"]>("todo");
  const [newTimeAllocated, setNewTimeAllocated] = useState<number>(30);

  const fetchPartner = async () => {
    try {
      const res = await fetch("/api/accountability");
      if (res.ok) {
        const data = await res.json();
        setPartner(data || null);
        if (data) {
          setName(data.name);
          setRelationship(data.relationship);
          setContact(data.contact);
          setTargetTaskCount(data.targetTaskCount);
        }
      }
    } catch (e) {
      console.warn("Failed to fetch accountability partner", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPartner();
  }, []);

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/accountability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          relationship,
          contact: contact.trim(),
          targetTaskCount: Number(targetTaskCount),
          status: "active",
          selectedTaskIds: partner?.selectedTaskIds || []
        })
      });
      if (res.ok) {
        const data = await res.json();
        setPartner(data);
        setIsEditing(false);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to save accountability partner", e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeletePartner = async () => {
    if (!window.confirm("Are you sure you want to remove your accountability partner contract?")) return;
    
    try {
      const res = await fetch("/api/accountability", { method: "DELETE" });
      if (res.ok) {
        setPartner(null);
        setName("");
        setContact("");
        setRelationship("friend");
        setTargetTaskCount(3);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to delete accountability partner", e);
    }
  };

  const handleSendPing = async () => {
    setIsPinging(true);
    try {
      const res = await fetch("/api/accountability/ping", { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setPartner(data);
        setShowPingFeedback(true);
        setTimeout(() => setShowPingFeedback(false), 4000);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to send ping", e);
    } finally {
      setIsPinging(false);
    }
  };

  // Toggle selection of a task in the accountability contract
  const handleToggleTaskSelection = async (taskId: string) => {
    if (!partner) return;
    const currentSelected = partner.selectedTaskIds || [];
    const isSelected = currentSelected.includes(taskId);
    const nextSelected = isSelected 
      ? currentSelected.filter(id => id !== taskId)
      : [...currentSelected, taskId];
      
    try {
      const res = await fetch("/api/accountability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...partner,
          selectedTaskIds: nextSelected
        })
      });
      if (res.ok) {
        const data = await res.json();
        setPartner(data);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to update task selection", e);
    }
  };

  // Initialize inline task editing
  const handleStartEdit = (task: Task) => {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditUrgency(task.urgency);
    setEditStatus(task.status);
    setEditTimeAllocated(task.timeAllocated);
  };

  // Save updated task details
  const handleSaveEdit = async (taskId: string) => {
    if (!editTitle.trim()) return;
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCategory,
          urgency: editUrgency,
          status: editStatus,
          timeAllocated: Number(editTimeAllocated)
        })
      });
      if (res.ok) {
        setEditingTaskId(null);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to update task", e);
    }
  };

  // Delete task completely
  const handleDeleteTask = async (taskId: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this task?")) return;
    try {
      const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
      if (res.ok) {
        // Also remove from selected tasks if present
        if (partner && partner.selectedTaskIds?.includes(taskId)) {
          const nextSelected = partner.selectedTaskIds.filter(id => id !== taskId);
          await fetch("/api/accountability", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...partner,
              selectedTaskIds: nextSelected
            })
          });
          const partnerRes = await fetch("/api/accountability");
          if (partnerRes.ok) {
            const partnerData = await partnerRes.json();
            setPartner(partnerData);
          }
        }
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to delete task", e);
    }
  };

  // Create a new task directly from the Accountability Protocol panel
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          category: newCategory,
          urgency: newUrgency,
          status: newStatus,
          timeAllocated: Number(newTimeAllocated),
          deadline: new Date(Date.now() + 4 * 3600 * 1000).toISOString() // 4 hours in the future
        })
      });
      if (res.ok) {
        const createdTask = await res.json();
        // Automatically link newly created task to accountability protocol
        if (partner) {
          const currentSelected = partner.selectedTaskIds || [];
          const nextSelected = [...currentSelected, createdTask.id];
          const partnerRes = await fetch("/api/accountability", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...partner,
              selectedTaskIds: nextSelected
            })
          });
          if (partnerRes.ok) {
            const partnerData = await partnerRes.json();
            setPartner(partnerData);
          }
        }
        setNewTitle("");
        setShowCreateForm(false);
        onTasksChange();
      }
    } catch (e) {
      console.warn("Failed to create task", e);
    }
  };

  // Math metrics for accountability target
  const selectedIds = partner?.selectedTaskIds || [];
  const hasExplicitSelection = selectedIds.length > 0;

  // Monitored tasks either uses selection, or falls back to all tasks if none selected
  const monitoredTasks = hasExplicitSelection 
    ? tasks.filter(t => selectedIds.includes(t.id))
    : tasks;

  const completedTasks = monitoredTasks.filter(t => t.status === "done");
  const completedCount = completedTasks.length;
  
  // Target task count matches selection count if selection is active, else partner targetTaskCount
  const currentTargetCount = hasExplicitSelection ? monitoredTasks.length : (partner?.targetTaskCount || 3);
  const targetCompleted = Math.min(completedCount, currentTargetCount);
  const targetPercent = currentTargetCount > 0 ? Math.round((targetCompleted / currentTargetCount) * 100) : 0;
  const targetMet = completedCount >= currentTargetCount && currentTargetCount > 0;

  const relationshipLabel = {
    parent: "Parent",
    friend: "Trusted Friend",
    mentor: "Advisor / Mentor",
    guardian: "Guardian",
    other: "Accountability Buddy"
  }[partner?.relationship || "friend"];

  if (loading) {
    return (
      <div className="bg-[#090a0f] border border-white/10 rounded-xl p-6 text-center text-slate-500 font-mono text-xs flex items-center justify-center gap-2">
        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-400" />
        <span>Syncing Accountability Logs...</span>
      </div>
    );
  }

  return (
    <div className="bg-[#090a0f] border border-white/10 rounded-xl overflow-hidden shadow-xl flex flex-col max-h-[85vh]">
      {/* Module Header */}
      <div className="p-4 border-b border-white/5 bg-white/2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-indigo-400">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-display font-bold text-xs text-white uppercase tracking-wider">Accountability Protocol</h3>
            <p className="text-[10px] text-slate-500 font-mono">Real-time status updates & partner check-ins</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {partner && !isEditing && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setIsEditing(true)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-all cursor-pointer"
                title="Edit Partner Profile"
              >
                <Edit className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleDeletePartner}
                className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 transition-all cursor-pointer"
                title="Remove Partner Profile"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-all cursor-pointer"
              title="Close Accountability protocol panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* BODY WORKSPACE */}
      <div className="p-4 space-y-4 overflow-y-auto flex-grow custom-scrollbar">
        
        {/* CASE A: No Partner & Not Editing (Prompt to Add One) */}
        {!partner && !isEditing ? (
          <div className="p-5 text-center space-y-4">
            <div className="max-w-md mx-auto space-y-2">
              <Heart className="w-10 h-10 text-rose-500/30 mx-auto animate-pulse" />
              <h4 className="text-xs font-bold font-mono text-slate-400 uppercase tracking-widest">Designate Accountability Partner</h4>
              <p className="text-xs text-indigo-300 font-bold border border-dashed border-indigo-500/30 p-3 rounded-lg bg-indigo-500/5 leading-relaxed">
                Provide accountability of your task/tasks to someone (parent, mentor, guardian)
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed font-mono">
                Last-minute crunches are easier when someone has your back. Appoint a trustable person (Parent, Friend, Mentor, or Guardian) to hold you responsible for completing a set target of critical tasks.
              </p>
            </div>

            <div className="pt-1 flex justify-center">
              <button
                onClick={() => setIsEditing(true)}
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition-all cursor-pointer flex items-center gap-2 border border-indigo-500/50 shadow-lg shadow-indigo-500/10"
              >
                <Plus className="w-4 h-4" />
                <span>Establish Guard Rail Contract</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 font-mono text-[9px] text-slate-500">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-500" />
              <span>Protects against target evasion & failure loops</span>
            </div>
          </div>
        ) : isEditing ? (
          
          /* CASE B: Form to Setup / Edit Partner */
          <form onSubmit={handleSavePartner} className="space-y-3.5">
            <div className="bg-white/2 border border-white/5 rounded-xl p-3.5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {/* Partner Name */}
                <div className="col-span-1">
                  <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Partner Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sarah J."
                    className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded-lg p-2 text-xs text-white focus:outline-none placeholder:text-slate-600 font-mono mt-1"
                  />
                </div>

                {/* Relationship Type */}
                <div className="col-span-1">
                  <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Relationship</label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value as any)}
                    className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded-lg p-2 text-xs text-white focus:outline-none font-mono mt-1"
                  >
                    <option value="friend">Trusted Friend</option>
                    <option value="parent">Parent</option>
                    <option value="mentor">Advisor / Mentor</option>
                    <option value="guardian">Guardian</option>
                    <option value="other">Other Buddy</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Contact Email/Phone */}
                <div className="col-span-1">
                  <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Contact Info</label>
                  <input
                    type="text"
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="e.g. sarah@example.com"
                    className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded-lg p-2 text-xs text-white focus:outline-none placeholder:text-slate-600 font-mono mt-1"
                  />
                </div>

                {/* Target Number of Tasks */}
                <div className="col-span-1">
                  <label className="block text-[10px] text-slate-500 uppercase font-bold font-mono">Target Task Count</label>
                  <select
                    value={targetTaskCount}
                    onChange={(e) => setTargetTaskCount(Number(e.target.value))}
                    className="w-full bg-white/5 border border-white/10 focus:border-indigo-500 rounded-lg p-2 text-xs text-white focus:outline-none font-mono mt-1"
                  >
                    <option value={1}>Complete 1 Target</option>
                    <option value={2}>Complete 2 Targets</option>
                    <option value={3}>Complete 3 Targets</option>
                    <option value={4}>Complete 4 Targets</option>
                    <option value={5}>Complete 5 Targets</option>
                    <option value={7}>Complete 7 Targets</option>
                    <option value={10}>Complete 10 Targets</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Form Buttons */}
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white text-xs font-mono font-bold uppercase transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-mono font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Bind Contract</span>
              </button>
            </div>
          </form>
        ) : (
          
          /* CASE C: Active Accountability Partner Status */
          <div className="space-y-4">
            {/* Partner Details Card */}
            <div className="bg-white/2 border border-white/5 p-3 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-white text-xs">{partner.name}</span>
                    <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-1.5 py-0.5 rounded font-mono uppercase tracking-wide">
                      {relationshipLabel}
                    </span>
                  </div>
                  {partner.contact && (
                    <div className="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center gap-1">
                      <Mail className="w-3 h-3 text-slate-600" /> {partner.contact}
                    </div>
                  )}
                </div>
              </div>

              <div className="font-mono text-right">
                <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Contract Scope</span>
                <span className="text-xs font-bold text-white uppercase">
                  {hasExplicitSelection ? `${currentTargetCount} Specific` : `${currentTargetCount} General`} Tasks
                </span>
              </div>
            </div>

            {/* Task Tracking Progress */}
            <div className="space-y-2 bg-white/2 border border-white/5 p-3.5 rounded-xl">
              <div className="flex items-center justify-between text-[11px] font-bold font-mono text-slate-400 uppercase tracking-wider">
                <span>Verification Progress</span>
                <span className={`${targetMet ? "text-emerald-400 font-bold" : "text-slate-500"}`}>
                  {completedCount} / {currentTargetCount} Cleared
                </span>
              </div>

              {/* Progress bar with high-contrast accent */}
              <div className="relative w-full bg-white/5 h-2.5 rounded-full overflow-hidden border border-white/5">
                <div 
                  className={`h-full rounded-full transition-all duration-500 ${
                    targetMet ? "bg-emerald-500 shadow-md shadow-emerald-500/20" : "bg-indigo-500"
                  }`} 
                  style={{ width: `${targetPercent}%` }} 
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="text-slate-500">Contract Goal Status:</span>
                {currentTargetCount === 0 ? (
                  <span className="text-yellow-400">⚠️ NO TASKS SELECTED</span>
                ) : targetMet ? (
                  <span className="text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> TARGET ACCOMPLISHED
                  </span>
                ) : (
                  <span className="text-yellow-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {currentTargetCount - completedCount} MORE TO CLEAR
                  </span>
                )}
              </div>
            </div>

            {/* TASK SELECTION & EDITING INTERACTIVE WORKSPACE */}
            <div className="bg-white/2 border border-white/5 p-3.5 rounded-xl space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-[11px] font-bold font-mono text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Customize Contract Tasks
                  </h4>
                  <p className="text-[9px] text-slate-500 font-mono mt-0.5">Toggle checkboxes to monitor tasks; edit or delete below.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(!showCreateForm)}
                  className="px-2.5 py-1 rounded bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-400 font-mono text-[9px] font-bold uppercase flex items-center gap-1 transition-all"
                >
                  <Plus className="w-3 h-3" />
                  <span>Create Task</span>
                </button>
              </div>

              {/* Quick Creation Form inline */}
              <AnimatePresence>
                {showCreateForm && (
                  <motion.form 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    onSubmit={handleCreateTask}
                    className="bg-black/50 border border-white/5 rounded-lg p-3 space-y-2.5 overflow-hidden"
                  >
                    <div className="text-[10px] font-bold font-mono text-slate-400 uppercase border-b border-white/5 pb-1 flex justify-between items-center">
                      <span>Create & Bind New Task</span>
                      <button type="button" onClick={() => setShowCreateForm(false)} className="text-slate-500 hover:text-white">
                        <X className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      <div>
                        <label className="text-[9px] font-bold text-slate-500 uppercase font-mono">Task Name</label>
                        <input
                          type="text"
                          required
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="e.g. Set up API endpoints"
                          className="w-full bg-white/5 border border-white/10 rounded p-1.5 text-xs text-white focus:outline-none focus:border-indigo-500 font-mono mt-0.5"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[9px] font-bold text-slate-500 uppercase font-mono">Category</label>
                          <select
                            value={newCategory}
                            onChange={(e) => setNewCategory(e.target.value as any)}
                            className="w-full bg-white/5 border border-white/10 rounded p-1.5 text-[11px] text-white focus:outline-none font-mono mt-0.5"
                          >
                            <option value="preparation">Preparation</option>
                            <option value="execution">Execution</option>
                            <option value="review">Review</option>
                            <option value="emergency">Emergency</option>
                          </select>
                        </div>

                        <div>
                          <label className="text-[9px] font-bold text-slate-500 uppercase font-mono">Urgency</label>
                          <select
                            value={newUrgency}
                            onChange={(e) => setNewUrgency(e.target.value as any)}
                            className="w-full bg-white/5 border border-white/10 rounded p-1.5 text-[11px] text-white focus:outline-none font-mono mt-0.5"
                          >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[9px] font-bold text-slate-500 uppercase font-mono">Allocated (m)</label>
                          <input
                            type="number"
                            value={newTimeAllocated}
                            onChange={(e) => setNewTimeAllocated(Number(e.target.value))}
                            className="w-full bg-white/5 border border-white/10 rounded p-1.5 text-[11px] text-white focus:outline-none font-mono mt-0.5"
                          />
                        </div>

                        <div>
                          <label className="text-[9px] font-bold text-slate-500 uppercase font-mono">Status</label>
                          <select
                            value={newStatus}
                            onChange={(e) => setNewStatus(e.target.value as any)}
                            className="w-full bg-white/5 border border-white/10 rounded p-1.5 text-[11px] text-white focus:outline-none font-mono mt-0.5"
                          >
                            <option value="todo">Todo</option>
                            <option value="in_progress">In Progress</option>
                            <option value="done">Done</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="px-2.5 py-1 text-[10px] bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded font-mono transition-all"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white rounded font-mono font-bold flex items-center gap-1 transition-all"
                      >
                        <Check className="w-3 h-3" />
                        <span>Add & Bind</span>
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>

              {/* Tasks List */}
              <div className="max-h-[300px] overflow-y-auto space-y-2 pr-1 custom-scrollbar">
                {tasks.length === 0 ? (
                  <div className="text-center py-6 text-slate-600 font-mono text-xs">
                    No tasks created yet. Create a task above to begin.
                  </div>
                ) : (
                  tasks.map((task) => {
                    const isSelected = selectedIds.includes(task.id);
                    const isEditingThis = editingTaskId === task.id;

                    if (isEditingThis) {
                      return (
                        <div 
                          key={task.id} 
                          className="bg-black/40 border border-indigo-500/20 rounded-lg p-2.5 space-y-2 text-xs font-mono"
                        >
                          <div className="flex justify-between items-center pb-1 border-b border-white/5 text-[10px] text-indigo-400 font-bold uppercase">
                            <span>Edit Task Details</span>
                            <button onClick={() => setEditingTaskId(null)} className="text-slate-500 hover:text-white">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              className="w-full bg-white/5 border border-white/10 rounded p-1 text-xs text-white focus:outline-none focus:border-indigo-500"
                            />

                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                              <div>
                                <span className="text-[9px] text-slate-500 uppercase block">Category</span>
                                <select
                                  value={editCategory}
                                  onChange={(e) => setEditCategory(e.target.value as any)}
                                  className="w-full bg-white/5 border border-white/10 rounded p-1 text-white focus:outline-none font-mono"
                                >
                                  <option value="preparation">Preparation</option>
                                  <option value="execution">Execution</option>
                                  <option value="review">Review</option>
                                  <option value="emergency">Emergency</option>
                                </select>
                              </div>

                              <div>
                                <span className="text-[9px] text-slate-500 uppercase block">Urgency</span>
                                <select
                                  value={editUrgency}
                                  onChange={(e) => setEditUrgency(e.target.value as any)}
                                  className="w-full bg-white/5 border border-white/10 rounded p-1 text-white focus:outline-none font-mono"
                                >
                                  <option value="low">Low</option>
                                  <option value="medium">Medium</option>
                                  <option value="high">High</option>
                                  <option value="critical">Critical</option>
                                </select>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                              <div>
                                <span className="text-[9px] text-slate-500 uppercase block">Allocated Time (m)</span>
                                <input
                                  type="number"
                                  value={editTimeAllocated}
                                  onChange={(e) => setEditTimeAllocated(Number(e.target.value))}
                                  className="w-full bg-white/5 border border-white/10 rounded p-1 text-white focus:outline-none font-mono"
                                />
                              </div>

                              <div>
                                <span className="text-[9px] text-slate-500 uppercase block">Status</span>
                                <select
                                  value={editStatus}
                                  onChange={(e) => setEditStatus(e.target.value as any)}
                                  className="w-full bg-white/5 border border-white/10 rounded p-1 text-white focus:outline-none font-mono"
                                >
                                  <option value="todo">Todo</option>
                                  <option value="in_progress">In Progress</option>
                                  <option value="done">Done</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          <div className="flex justify-end gap-1.5 pt-1 border-t border-white/5">
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(null)}
                              className="px-2 py-0.5 text-[10px] bg-white/5 hover:bg-white/10 text-slate-400 rounded"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSaveEdit(task.id)}
                              className="px-2 py-0.5 text-[10px] bg-indigo-600 hover:bg-indigo-500 text-white rounded font-bold flex items-center gap-1"
                            >
                              <Save className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div 
                        key={task.id}
                        className={`flex items-center justify-between p-2 rounded-lg border transition-all ${
                          isSelected 
                            ? "bg-indigo-500/5 border-indigo-500/20" 
                            : "bg-white/2 border-white/5 hover:border-white/10"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-grow">
                          {/* Toggle selection checkbox */}
                          <button
                            type="button"
                            onClick={() => handleToggleTaskSelection(task.id)}
                            className="text-slate-400 hover:text-indigo-400 transition-colors flex-shrink-0 cursor-pointer"
                            title={isSelected ? "Unbind from contract" : "Bind to contract"}
                          >
                            {isSelected ? (
                              <CheckSquare className="w-4 h-4 text-indigo-400" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-600 hover:text-slate-400" />
                            )}
                          </button>

                          <div className="min-w-0">
                            <span className={`text-xs text-white block truncate ${task.status === "done" ? "line-through text-slate-500" : ""}`}>
                              {task.title}
                            </span>
                            
                            {/* Badges */}
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className={`text-[8px] font-mono uppercase px-1 py-0.2 rounded ${
                                {
                                  preparation: "bg-amber-500/10 text-amber-400 border border-amber-500/10",
                                  execution: "bg-indigo-500/10 text-indigo-400 border border-indigo-500/10",
                                  review: "bg-blue-500/10 text-blue-400 border border-blue-500/10",
                                  emergency: "bg-red-500/10 text-red-400 border border-red-500/10"
                                }[task.category]
                              }`}>
                                {task.category}
                              </span>

                              <span className={`text-[8px] font-mono uppercase px-1 py-0.2 rounded ${
                                {
                                  low: "bg-slate-500/10 text-slate-400",
                                  medium: "bg-yellow-500/10 text-yellow-500",
                                  high: "bg-orange-500/10 text-orange-400",
                                  critical: "bg-red-500/10 text-red-400 font-bold animate-pulse"
                                }[task.urgency]
                              }`}>
                                {task.urgency}
                              </span>

                              <span className={`text-[8px] font-mono uppercase px-1 py-0.2 rounded ${
                                {
                                  todo: "bg-slate-700/30 text-slate-400",
                                  in_progress: "bg-yellow-500/15 text-yellow-400",
                                  done: "bg-emerald-500/15 text-emerald-400"
                                }[task.status]
                              }`}>
                                {task.status.replace("_", " ")}
                              </span>

                              <span className="text-[8px] text-slate-500 font-mono">
                                {task.timeAllocated}m
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Actions for this task */}
                        <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                          <button
                            onClick={() => handleStartEdit(task)}
                            className="p-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 transition-all"
                            title="Edit task"
                          >
                            <Edit className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => handleDeleteTask(task.id)}
                            className="p-1 rounded bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/10 transition-all"
                            title="Delete task"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Actions Panel: 1. Send Ping, 2. Report preview */}
            <div className="border-t border-white/5 pt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="text-[10px] font-mono text-slate-500">
                {partner.pingsSent > 0 ? (
                  <div>
                    Pings: <span className="text-slate-300 font-bold">{partner.pingsSent}</span>
                    {partner.lastPingTime && (
                      <span className="block text-[9px] text-slate-600">
                        Last check-in: {new Date(partner.lastPingTime).toLocaleTimeString([], {hour: "2-digit", minute:"2-digit"})}
                      </span>
                    )}
                  </div>
                ) : (
                  <span>No check-in reports triggered yet</span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowReportPreview(!showReportPreview)}
                  className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1"
                >
                  <span>{showReportPreview ? "Hide Report" : "Preview Digest"}</span>
                </button>

                <button
                  onClick={handleSendPing}
                  disabled={isPinging}
                  className="px-3.5 py-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer flex items-center gap-1.5 shadow-md shadow-indigo-600/15"
                >
                  {isPinging ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Send className="w-3 h-3" />
                  )}
                  <span>Ping Partner</span>
                </button>
              </div>
            </div>

            {/* PING SUCCESS NOTIFICATION */}
            <AnimatePresence>
              {showPingFeedback && (
                <motion.div 
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-mono flex items-start gap-2.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">STATUS DIGEST TRANSMITTED!</span>
                    <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed">
                      A secure snapshot report of your task sprint velocity has been successfully broadcast to <span className="text-white font-bold">{partner.name}</span>.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* REPORT PREVIEW DRAWER */}
            <AnimatePresence>
              {showReportPreview && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden border border-white/5 bg-black/40 rounded-xl p-3 text-xs font-mono text-slate-400 space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] border-b border-white/5 pb-1 text-slate-500 font-bold uppercase tracking-widest">
                    <span>Accountability Digest Preview</span>
                    <span className="text-indigo-400">Recipient: {partner.name}</span>
                  </div>

                  <div className="space-y-1 bg-black/50 p-2.5 rounded-lg border border-white/5 text-[11px] leading-relaxed">
                    <div className="text-white font-bold">📢 HumanOS Task Sync Telemetry Report:</div>
                    <div className="mt-1">
                      • <span className="text-indigo-300">Contract Scope:</span> {hasExplicitSelection ? "Specifically Selected Tasks" : `General Target: Complete ${currentTargetCount} tasks`}
                    </div>
                    <div>
                      • <span className="text-indigo-300">Active status:</span> {completedCount} / {currentTargetCount} cleared.
                    </div>
                    
                    <div className="mt-2 border-t border-white/5 pt-1 text-[10px] text-slate-500 uppercase font-bold tracking-wider">
                      Contract Task Checklist:
                    </div>
                    {monitoredTasks.length === 0 ? (
                      <div className="text-[10px] text-slate-600 italic">• No objectives mapped to this contract yet</div>
                    ) : (
                      monitoredTasks.map((t, index) => (
                        <div key={t.id} className="text-slate-400 text-[10px] flex items-center justify-between py-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className={t.status === "done" ? "text-emerald-500 font-bold" : "text-yellow-500"}>
                              {t.status === "done" ? "✔" : "○"}
                            </span> 
                            <span className={`truncate ${t.status === "done" ? "line-through text-slate-500" : ""}`}>
                              {t.title}
                            </span>
                          </div>
                          <span className="text-slate-600 text-[9px] font-mono shrink-0 ml-1">
                            ({t.status.toUpperCase()})
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="text-[9px] text-slate-600 text-center uppercase tracking-wider font-bold">
                    This report compiles in-app telemetry for validation.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

          </div>
        )}

      </div>
    </div>
  );
}
