import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantRequestBody {
  message?: unknown;
  history?: unknown;
  context?: {
    locationLabel?: unknown;
    activeCheckIn?: unknown;
    guardianCount?: unknown;
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const body = (req.body ?? {}) as AssistantRequestBody;
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';

      if (!rawMessage) {
        return res.status(400).json({ error: 'Please describe your situation or question.' });
      }
      if (rawMessage.length > 2000) {
        return res.status(400).json({ error: 'Message is too long. Please keep it under 2000 characters.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is not configured. Add your Gemini API key in Settings > Secrets to enable AI Safety Assistant responses.',
        });
      }

      const historyItems: ChatHistoryItem[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (item): item is ChatHistoryItem =>
                Boolean(item) &&
                typeof item === 'object' &&
                ((item as ChatHistoryItem).role === 'user' || (item as ChatHistoryItem).role === 'assistant') &&
                typeof (item as ChatHistoryItem).text === 'string' &&
                (item as ChatHistoryItem).text.trim().length > 0
            )
            .slice(-8)
        : [];

      const locationLabel =
        typeof body.context?.locationLabel === 'string' ? body.context.locationLabel.slice(0, 120) : 'Unknown';
      const activeCheckIn = Boolean(body.context?.activeCheckIn);
      const guardianCount =
        typeof body.context?.guardianCount === 'number' && Number.isFinite(body.context.guardianCount)
          ? body.context.guardianCount
          : 0;

      const conversationContext = historyItems
        .map((item) => `${item.role === 'user' ? 'User' : 'SafeHer Assistant'}: ${item.text.slice(0, 600)}`)
        .join('\n');

      const prompt = [
        `User Context: Location="${locationLabel}", Active Journey Check-In=${activeCheckIn ? 'Yes' : 'No'}, Guardians Configured=${guardianCount}.`,
        conversationContext ? `Recent conversation:\n${conversationContext}` : '',
        `Current User Message: ${rawMessage}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are SafeHer AI Safety Assistant, a calm, empowering, practical personal safety advisor designed for women. ' +
            'Provide clear, immediate, actionable step-by-step safety guidance tailored to the situation described. ' +
            'Prioritize de-escalation, moving to well-lit populated safe zones, alerting trusted contacts, and calling local emergency services (like 112/911/100) if there is immediate danger. ' +
            'Keep advice concise, structured, and easy to scan under stress (max 180 words for summary + 3-5 crisp steps). ' +
            'Never give medical diagnoses or encourage risky physical confrontation unless strictly unavoidable self-defense to escape.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              urgency: {
                type: Type.STRING,
                description: 'Must be one of: calm, caution, urgent',
              },
              reply: {
                type: Type.STRING,
                description: 'Supportive, calm direct response addressing the user situation.',
              },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 to 5 concise actionable safety steps.',
              },
              recommendedAction: {
                type: Type.STRING,
                description: 'Must be one of: none, sos, checkin, safezone, guardians',
              },
            },
            required: ['urgency', 'reply', 'steps', 'recommendedAction'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'Received an empty response from Gemini. Please try again.' });
      }

      const parsed = JSON.parse(rawText) as {
        urgency?: string;
        reply?: string;
        steps?: string[];
        recommendedAction?: string;
      };

      const urgency =
        parsed.urgency === 'urgent' || parsed.urgency === 'caution' || parsed.urgency === 'calm'
          ? parsed.urgency
          : 'caution';
      const recommendedAction =
        parsed.recommendedAction === 'sos' ||
        parsed.recommendedAction === 'checkin' ||
        parsed.recommendedAction === 'safezone' ||
        parsed.recommendedAction === 'guardians'
          ? parsed.recommendedAction
          : 'none';

      return res.json({
        urgency,
        reply: parsed.reply ?? 'Stay calm and focus on moving toward a safe, well-lit location.',
        steps: Array.isArray(parsed.steps) ? parsed.steps.slice(0, 5) : [],
        recommendedAction,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach AI Safety Assistant.';
      return res.status(500).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SafeHer server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start SafeHer server:', err);
  process.exit(1);
});
