import { api } from './api';

export type DatabaseError = string | null;

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
}

export interface ChatSession {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  score_type_rankings: Record<string, number>;
  score_types?: string[];
  score_type_departments?: Record<string, string[]>;
  score_type_careers?: Record<string, string>;
  university_type: string;
  cities?: string[];
  languages?: string[];
  scholarship_types?: string[];
}

export interface Recommendation {
  id?: number;
  university: string;
  department: string;
  faculty: string;
  city: string;
  ranking: number;
  score_type: string;
  min_score: string;
  language: string;
  scholarship_type: string;
  university_type: string;
  category: string;
  custom_order?: number; // set when the student moves programs by hand
  preference_order?: number; // set by sortRecommendations
}

export interface AnswerSource {
  kind: 'yok' | 'campus' | 'web';
  title: string;
  url: string | null;
}

export interface AnswerStep {
  agent: 'yok' | 'campus' | 'web';
  question: string;
  ok: boolean;
  seconds: number;
  tools: string[];
}

// How an answer was produced. Saved with the answer, so reloaded chats can show it too.
export interface AnswerMeta {
  sources: AnswerSource[];
  steps: AnswerStep[];
}

export interface ChatQAPair {
  id: string;
  session_id: string;
  question: string;
  answer: string | null;
  question_timestamp: string;
  answer_timestamp: string | null;
  pair_index: number;
  meta: AnswerMeta | null;
}

type Result<T> = Promise<{ data: T | null; error: DatabaseError }>;
type Done = Promise<{ success: boolean; error: DatabaseError }>;

async function done(request: Promise<{ error: DatabaseError }>): Done {
  const { error } = await request;
  return { success: !error, error };
}

// Chats, preferences and the saved list of the signed-in user.
export class ChatDatabase {
  createSession(title = 'Yeni Sohbet'): Result<ChatSession> {
    return api('/sessions', 'POST', { title });
  }

  deleteSession(sessionId: string): Promise<{ error: DatabaseError }> {
    return api(`/sessions/${sessionId}`, 'DELETE');
  }

  updateSessionTitle(sessionId: string, title: string): Result<ChatSession> {
    return api(`/sessions/${sessionId}`, 'PATCH', { title });
  }

  getUserSessions(): Result<ChatSession[]> {
    return api('/sessions');
  }

  getSession(sessionId: string): Result<ChatSession> {
    return api(`/sessions/${sessionId}`);
  }

  getSessionQAPairs(sessionId: string): Result<ChatQAPair[]> {
    return api(`/sessions/${sessionId}/pairs`);
  }

  createQAPair(sessionId: string, question: string, pairIndex: number): Result<ChatQAPair> {
    return api(`/sessions/${sessionId}/pairs`, 'POST', { question, pair_index: pairIndex });
  }

  updateQAPairWithAnswer(qaPairId: string, answer: string, meta?: AnswerMeta): Result<ChatQAPair> {
    return api(`/pairs/${qaPairId}`, 'PATCH', { answer, meta });
  }

  async getUserPreferences(): Promise<{ preferences: UserPreferences | null; error: DatabaseError }> {
    const { data, error } = await api<UserPreferences>('/preferences');
    return { preferences: data, error };
  }

  saveUserPreferences(preferences: UserPreferences): Done {
    return done(api('/preferences', 'PUT', preferences));
  }

  // Also deletes the list that was built from the preferences.
  deleteUserPreferences(): Done {
    return done(api('/preferences', 'DELETE'));
  }

  async getUserRecommendations(): Promise<{ recommendations: Recommendation[] | null; error: DatabaseError }> {
    const { data, error } = await api<Recommendation[]>('/recommendations');
    return { recommendations: data, error };
  }

  saveUserRecommendations(recommendations: Recommendation[]): Done {
    return done(api('/recommendations', 'PUT', recommendations));
  }

  // The model orders the saved list by the student's preferences.
  sortRecommendations(): Done {
    return done(api('/recommendations/sort', 'POST'));
  }

  deleteUserRecommendations(): Done {
    return done(api('/recommendations', 'DELETE'));
  }

  async getUserStatus(): Promise<{ hasPreferences: boolean; hasRecommendations: boolean; error: DatabaseError }> {
    const [prefs, recs] = await Promise.all([this.getUserPreferences(), this.getUserRecommendations()]);
    return {
      hasPreferences: prefs.preferences !== null,
      hasRecommendations: (recs.recommendations ?? []).length > 0,
      error: prefs.error ?? recs.error,
    };
  }
}
