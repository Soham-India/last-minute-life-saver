import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const TaskSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    startTime: { type: Type.STRING, description: "Start time in HH:MM format (24-hour)" },
    endTime: { type: Type.STRING, description: "End time in HH:MM format (24-hour)" },
    priority: { type: Type.STRING, enum: ["CRITICAL", "STRATEGIC", "ROUTINE"] },
    description: { type: Type.STRING },
    subtasks: { type: Type.ARRAY, items: { type: Type.STRING } }
  },
  required: ["title", "startTime", "endTime", "priority", "description"]
};

const ResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    tasks: {
      type: Type.ARRAY,
      items: TaskSchema
    },
    motivationalNudge: { type: Type.STRING, description: "Max 15 words" },
    insight: { type: Type.STRING }
  },
  required: ["tasks", "motivationalNudge", "insight"]
};

app.post('/api/schedule', async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const systemInstruction = `You are a productivity AI for the Last-Minute Life Saver app.

Rules:
* Always respond with valid JSON only — no markdown, no preamble
* Never use placeholder text like "Task 1" — use the user's actual words
* Always assign a specific time slot (HH:MM format, 24-hour clock) to every task
* Decompose any large task into 2-4 subtasks automatically
* Flag any deadline that is within 24 hours as CRITICAL priority
* When scheduling, assume the user's day runs 8:00 AM to 11:00 PM
* Always include a short motivational nudge (max 15 words) in output
* Avoid using markdown formatting in responses`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: ResponseSchema,
        temperature: 0.2,
      }
    });

    const data = JSON.parse(response.text || '{}');
    res.json(data);
  } catch (error) {
    console.error('Error in /api/schedule:', error);
    res.status(500).json({ error: 'Failed to generate schedule' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
