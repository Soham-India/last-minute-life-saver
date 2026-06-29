export interface Task {
  title: string;
  startTime: string; // HH:MM 24h
  endTime: string;   // HH:MM 24h
  priority: 'CRITICAL' | 'STRATEGIC' | 'ROUTINE';
  description: string;
  subtasks?: string[];
}

export interface ScheduleResponse {
  tasks: Task[];
  motivationalNudge: string;
  insight: string;
}
