export type LanguageMode = 'auto' | 'hi' | 'mr' | 'en';

export type VoiceOption = 'Kore' | 'Zephyr';

export type AssistantState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'recording';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  mode: 'live' | 'voice' | 'text';
  sources?: GroundingSource[];
  actionsTaken?: string[];
}

export interface DailyTask {
  id: string;
  title: string;
  dueTime?: string;
  priority: 'low' | 'medium' | 'high';
  category: 'personal' | 'work' | 'health' | 'errand';
  completed: boolean;
  createdAt: number;
}

export interface QuickNote {
  id: string;
  title: string;
  content: string;
  createdAt: number;
}

export interface ActiveTimer {
  id: string;
  label: string;
  durationSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  completed: boolean;
}

export interface AssistantAction {
  type: 'addTask' | 'completeTask' | 'saveNote' | 'setTimer';
  payload: Record<string, unknown>;
}

export interface KayaPreferences {
  language: LanguageMode;
  voiceName: VoiceOption;
  autoSpeakReplies: boolean;
  darkMode: boolean;
  userName: string;
}
