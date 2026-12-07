import React, { useState } from "react";
import {
  Check,
  Clock,
  Pause,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import type { ActiveTimer, DailyTask, QuickNote } from "../types";

interface TasksPanelProps {
  tasks: DailyTask[];
  notes: QuickNote[];
  timers: ActiveTimer[];
  onAddTask: (title: string, dueTime?: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onAddNote: (title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onToggleTimer: (id: string) => void;
  onDismissTimer: (id: string) => void;
}

function formatTimer(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
      2,
      "0"
    )}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const TasksPanel: React.FC<TasksPanelProps> = ({
  tasks,
  notes,
  timers,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onAddNote,
  onDeleteNote,
  onToggleTimer,
  onDismissTimer,
}) => {
  const [tab, setTab] = useState<"tasks" | "notes">("tasks");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskTime, setNewTaskTime] = useState("");
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteBody, setNewNoteBody] = useState("");

  const pendingTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);

  const handleTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    onAddTask(newTaskTitle.trim(), newTaskTime.trim() || undefined);
    setNewTaskTitle("");
    setNewTaskTime("");
  };

  const handleNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoteTitle.trim() && !newNoteBody.trim()) return;
    onAddNote(
      newNoteTitle.trim() || "Quick Note",
      newNoteBody.trim() || newNoteTitle.trim()
    );
    setNewNoteTitle("");
    setNewNoteBody("");
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Header & Interactive Segmented Tabs */}
      <div className="shrink-0 px-4 sm:px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Daily Organizer
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {pendingTasks.length} pending · {notes.length} notes
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#111927]">
          <button
            type="button"
            onClick={() => setTab("tasks")}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === "tasks"
                ? "bg-white dark:bg-[#1A2538] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Tasks ({pendingTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`min-h-[38px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === "notes"
                ? "bg-white dark:bg-[#1A2538] text-slate-900 dark:text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            Notes ({notes.length})
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto kaya-scroll px-4 sm:px-5 py-4 space-y-5">
        {/* Active Timers Strip */}
        {timers.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Active Timers
            </h3>
            {timers.map((timer) => (
              <div
                key={timer.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/25"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {timer.label}
                  </p>
                  <p className="font-mono tabular-nums text-lg font-semibold text-sky-700 dark:text-sky-300 mt-0.5">
                    {timer.completed
                      ? "Done"
                      : formatTimer(timer.remainingSeconds)}
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {!timer.completed && (
                    <button
                      type="button"
                      onClick={() => onToggleTimer(timer.id)}
                      aria-label={timer.isRunning ? "Pause timer" : "Resume timer"}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-sky-700 dark:text-sky-300 hover:bg-sky-200/60 dark:hover:bg-sky-500/20 transition-colors cursor-pointer"
                    >
                      {timer.isRunning ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismissTimer(timer.id)}
                    aria-label="Dismiss timer"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "tasks" ? (
          <>
            {/* Quick Add Task Form */}
            <form onSubmit={handleTaskSubmit} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Add a daily task or reminder…"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm bg-slate-100/90 dark:bg-[#111927] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-transparent focus:border-sky-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newTaskTitle.trim()}
                  aria-label="Add task"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
              {newTaskTitle.trim().length > 0 && (
                <input
                  type="text"
                  value={newTaskTime}
                  onChange={(e) => setNewTaskTime(e.target.value)}
                  placeholder="Optional time (e.g. 7:00 AM, Evening)"
                  className="w-full min-h-[40px] px-3.5 rounded-xl text-xs bg-slate-100/70 dark:bg-[#111927] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-slate-200/70 dark:border-slate-800 focus:border-sky-500/60 focus:outline-none"
                />
              )}
            </form>

            {/* Pending Tasks List */}
            {tasks.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No tasks yet. Tell Kaya by voice to add a reminder anytime.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                {[...pendingTasks, ...completedTasks].map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center gap-2 py-2.5 group"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark ${task.title} incomplete`
                          : `Complete ${task.title}`
                      }
                      className="min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                          task.completed
                            ? "bg-sky-600 border-sky-600 text-white"
                            : "border-slate-400 dark:border-slate-600 hover:border-sky-500"
                        }`}
                      >
                        {task.completed && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium leading-snug truncate ${
                          task.completed
                            ? "line-through text-slate-400 dark:text-slate-500"
                            : "text-slate-900 dark:text-slate-100"
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {task.dueTime && (
                          <>
                            <Clock className="w-3 h-3 shrink-0" />
                            <span>{task.dueTime}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className="capitalize">{task.priority} priority</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteTask(task.id)}
                      aria-label={`Delete ${task.title}`}
                      className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Quick Add Note Form */}
            <form onSubmit={handleNoteSubmit} className="space-y-2">
              <input
                type="text"
                value={newNoteTitle}
                onChange={(e) => setNewNoteTitle(e.target.value)}
                placeholder="Note title…"
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-slate-100/90 dark:bg-[#111927] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-transparent focus:border-sky-500/60 focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newNoteBody}
                  onChange={(e) => setNewNoteBody(e.target.value)}
                  placeholder="Write a note or memory…"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl text-sm bg-slate-100/90 dark:bg-[#111927] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-transparent focus:border-sky-500/60 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!newNoteTitle.trim() && !newNoteBody.trim()}
                  aria-label="Save note"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </form>

            {notes.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No saved notes yet. Ask Kaya to remember something for you.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111927] border border-slate-200/80 dark:border-slate-800/80"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {note.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => onDeleteNote(note.id)}
                        aria-label={`Delete note ${note.title}`}
                        className="min-h-[36px] min-w-[36px] -mt-1.5 -mr-1.5 flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {note.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
