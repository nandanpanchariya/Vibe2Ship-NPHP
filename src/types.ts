export interface UserProfile {
  name: string;
  scenario: "exam_cram" | "project_crunch" | "startup_launch" | "general_chaos" | "custom_only";
  scenarioTitle: string;
  urgencyLevel: "low_key" | "moderate" | "high" | "critical" | "apocalyptic";
  advisorTone: "military" | "supportive" | "analytical" | "sarcastic" | "coach" | "philosopher" | "sidekick";
  activeContext: string;
  onboarded: boolean;
  behaviors?: string[];
}

export interface TaskStep {
  id: string;
  text: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  category: "preparation" | "execution" | "review" | "emergency";
  urgency: "low" | "medium" | "high" | "critical";
  status: "todo" | "in_progress" | "done";
  timeAllocated: number; // in minutes
  timeSpent: number; // in minutes
  deadline: string;
  predictedFailureRate: number; // percentage
  steps?: TaskStep[];
  completedOnTime?: boolean;
  completedAt?: string;
  stuckReason?: string;
  stuckGuidance?: string;
  stuckMicroStep?: string;
  behavioralTips?: string[];
  masteryLevel?: number; // scale 1-10
  surfPermitted?: boolean;
  surfData?: {
    opportunities: {
      title: string;
      type: "competition" | "job" | "opportunity";
      eligibility: string;
      winningChances: string;
      url?: string;
    }[];
    studyMaterials: {
      title: string;
      type: "video" | "documentation" | "article";
      reviewScore?: string;
      url?: string;
      description?: string;
    }[];
    lastAnalyzedAt?: string;
    selectedMasteryWhenAnalyzed?: number;
  };
}

export interface Message {
  id: string;
  sender: "user" | "twin";
  text: string;
  timestamp: string;
}

export interface MomentumMetrics {
  completed: number;
  total: number;
  inProgress: number;
  velocityScore: number; // percentage
  panicFactor: number; // percentage
  systemLoad: number; // remaining hours
}

export interface PredictionAlert {
  type: "friction" | "risk" | "bottleneck" | "efficiency";
  title: string;
  description: string;
  riskScore: number; // 0-100
  intervention: string;
}

export interface AccountabilityPartner {
  name: string;
  relationship: "parent" | "friend" | "mentor" | "guardian" | "other";
  contact: string;
  targetTaskCount: number;
  status: "active" | "inactive";
  pingsSent: number;
  lastPingTime?: string;
  selectedTaskIds?: string[];
}

export interface SystemNotification {
  id: string;
  type: "alert" | "system" | "deadline" | "achievement" | "twin_ping";
  title: string;
  text: string;
  timestamp: string;
  read: boolean;
  critical: boolean;
}

export interface Reminder {
  id: string;
  title: string;
  notes?: string;
  datetime: string;
  type: "task" | "work";
  urgency: "low" | "medium" | "high" | "critical";
  googleSyncMethods: ("calendar" | "tasks" | "gmail")[];
  completed: boolean;
  taskId?: string;
  timestamp: string;
}


