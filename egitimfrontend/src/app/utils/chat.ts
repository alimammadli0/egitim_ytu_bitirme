import { api } from './api';
import type { AnswerMeta, AnswerSource, AnswerStep } from './chatDatabase';

export interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
  meta?: AnswerMeta;
}

// Must match the modes of POST /api/chat in egitimbackend/app/chat_routes.py.
export type ChatMode = 'create_list' | 'add_department' | 'chat_about_list' | 'normal_chat';

export interface ChatResponse {
  success: boolean;
  message?: string;
  meta?: AnswerMeta;
  error?: string;
}

export class ChatAPI {
  async sendMessage(query: string, mode: ChatMode, sessionId: string): Promise<ChatResponse> {
    const { data, error } = await api<{ message: string; sources: AnswerSource[]; steps: AnswerStep[] }>(
      '/chat', 'POST', { mode, query, session_id: sessionId },
    );
    if (!data) return { success: false, error: error ?? 'Yanıt alınamadı.' };
    return { success: true, message: data.message, meta: { sources: data.sources, steps: data.steps } };
  }
}
