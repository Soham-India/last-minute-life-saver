import { Task } from '../types';

export const addToCalendar = async (task: Task, token: string) => {
  const today = new Date();
  const dateStr = today.toISOString().split('T')[0];
  
  // Format the time ensuring it is valid HH:MM
  const startHoursMinutes = task.startTime.split(':');
  const endHoursMinutes = task.endTime.split(':');
  
  const startPad = `${startHoursMinutes[0].padStart(2, '0')}:${startHoursMinutes[1].padStart(2, '0')}`;
  const endPad = `${endHoursMinutes[0].padStart(2, '0')}:${endHoursMinutes[1].padStart(2, '0')}`;

  const startDateTime = `${dateStr}T${startPad}:00`;
  const endDateTime = `${dateStr}T${endPad}:00`;
  
  const event = {
    summary: task.title,
    description: task.description + (task.subtasks?.length ? `\n\nSubtasks:\n- ${task.subtasks.join('\n- ')}` : ''),
    start: {
      dateTime: startDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
    end: {
      dateTime: endDateTime,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };

  const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(event),
  });
  
  if (!response.ok) {
    throw new Error('Failed to add event to calendar');
  }
};
