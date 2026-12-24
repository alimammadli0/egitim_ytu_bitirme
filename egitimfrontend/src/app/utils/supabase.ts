import { createBrowserClient } from '@supabase/ssr'
import { PostgrestError, AuthError } from '@supabase/supabase-js'
import { createDemoClient, isScreenshotDemo } from './screenshotDemo'

// Custom error type for our database operations
export type DatabaseError = PostgrestError | AuthError | string | null;

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (typeof window === 'undefined') {
    // Return a dummy client for SSR
    return {
      auth: {
        getSession: () => Promise.resolve({ data: { session: null }, error: null }),
        getUser: () => Promise.resolve({ data: { user: null }, error: null }),
        signOut: () => Promise.resolve({ error: null }),
      },
    } as ReturnType<typeof createBrowserClient>;
  }

  if (!browserClient && isScreenshotDemo()) {
    browserClient = createDemoClient() as unknown as ReturnType<typeof createBrowserClient>;
    return browserClient;
  }

  if (!browserClient) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error('Supabase URL and Anon Key are required!');
    }

    browserClient = createBrowserClient(supabaseUrl, supabaseAnonKey);
  }

  return browserClient;
}

// Create a client with custom storage for remember me functionality
export function createClientWithStorage(useSessionStorage: boolean = false) {
  if (isScreenshotDemo()) {
    return createDemoClient() as unknown as ReturnType<typeof createBrowserClient>;
  }

  const storageAdapter = useSessionStorage ? {
    getItem: (key: string) => {
      return sessionStorage.getItem(key)
    },
    setItem: (key: string, value: string) => {
      sessionStorage.setItem(key, value)
    },
    removeItem: (key: string) => {
      sessionStorage.removeItem(key)
    },
  } : undefined; // Use default localStorage

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storage: storageAdapter,
        autoRefreshToken: !useSessionStorage, // Don't auto-refresh for session-only
        persistSession: true, // Always persist, but storage type differs
        detectSessionInUrl: true
      }
    }
  )
}

// Types for our application
export interface Profile {
  id: string
  full_name: string | null
  avatar_url: string | null
  created_at: string
  token_count: number
  last_transaction_id: string | null
  last_purchase_at: string | null
}

export interface AuthUser {
  id: string
  email: string
  email_confirmed_at: string | null
  profile?: Profile
}

// Simplified chat types - only what we need
export interface ChatSession {
  id: string
  user_id: string
  title: string
  created_at: string
  updated_at: string
  // Removed: is_archived (not needed)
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
  custom_order?: number;
}

export interface ChatQAPair {
  id: string
  session_id: string
  question: string
  answer: string | null
  question_timestamp: string
  answer_timestamp: string | null
  pair_index: number
  // Removed: is_complete (can be derived from answer !== null)
}

// Simplified chat database class - only core functionality
export class ChatDatabase {
  private supabase = createClient()

  // ============================================================================
  // SESSION MANAGEMENT - Core 4 operations
  // ============================================================================

  // 1. CREATE SESSION
  async createSession(title: string = 'New Chat'): Promise<{ data: ChatSession | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { data: null, error: authError || 'User not authenticated' }
      }
      
      const { data, error } = await this.supabase
        .from('chat_sessions')
        .insert([{ title, user_id: user.id }])
        .select()
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // 2. DELETE SESSION  
  async deleteSession(sessionId: string): Promise<{ error: DatabaseError }> {
    try {
      const { error } = await this.supabase
        .from('chat_sessions')
        .delete()
        .eq('id', sessionId)

      return { error }
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // 3. RENAME SESSION
  async updateSessionTitle(sessionId: string, title: string): Promise<{ data: ChatSession | null; error: DatabaseError }> {
    try {
      const { data, error } = await this.supabase
        .from('chat_sessions')
        .update({ title })
        .eq('id', sessionId)
        .select()
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // 4. VIEW SESSIONS (for sidebar)
  async getUserSessions(): Promise<{ data: ChatSession[] | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { data: null, error: authError || 'User not authenticated' }
      }
      
      const { data, error } = await this.supabase
        .from('chat_sessions')
        .select('*')
        .order('updated_at', { ascending: false })

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // ============================================================================
  // Q&A PAIR MANAGEMENT - For continuing chats
  // ============================================================================

  // Get all Q&A pairs for a session (for viewing complete history)
  async getSessionQAPairs(sessionId: string): Promise<{ data: ChatQAPair[] | null; error: DatabaseError }> {
    try {
      const { data, error } = await this.supabase
        .from('chat_qa_pairs')
        .select('*')
        .eq('session_id', sessionId)
        .order('pair_index', { ascending: true })

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Create new Q&A pair (when user asks question)
  async createQAPair(sessionId: string, question: string, pairIndex: number): Promise<{ data: ChatQAPair | null; error: DatabaseError }> {
    try {
      const { data, error } = await this.supabase
        .from('chat_qa_pairs')
        .insert([{
          session_id: sessionId,
          question: question.trim(),
          pair_index: pairIndex
        }])
        .select()
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Update Q&A pair with answer (when AI responds)
  async updateQAPairWithAnswer(qaPairId: string, answer: string | Record<string, unknown>): Promise<{ data: ChatQAPair | null; error: DatabaseError }> {
    try {
      // Ensure answer is always a string
      const answerString = typeof answer === 'string' ? answer : 
                          answer?.toString?.() || 
                          JSON.stringify(answer) || 
                          'Response received';

      const { data, error } = await this.supabase
        .from('chat_qa_pairs')
        .update({ answer: answerString.trim() })
        .eq('id', qaPairId)
        .select()
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // ============================================================================
  // TOKEN COUNT MANAGEMENT
  // ============================================================================

  // Get user's current token count
  async getUserTokenCount(): Promise<{ tokenCount: number | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { tokenCount: null, error: authError || 'User not authenticated' }
      }

      const { data, error } = await this.supabase
        .from('profiles')
        .select('token_count')
        .eq('id', user.id)
        .single()

      if (error) {
        return { tokenCount: null, error }
      }

      return { tokenCount: data.token_count || 0, error: null }
    } catch (err) {
      return { tokenCount: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Add tokens to user's account (after purchase) with transaction tracking
  async addTokensToUser(tokenCount: number, transactionId: string): Promise<{ data: Profile | null; error: DatabaseError; alreadyProcessed?: boolean }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { data: null, error: authError || 'User not authenticated' }
      }

      // Check if transaction was already processed
      const { data: existingTransaction } = await this.supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .eq('last_transaction_id', transactionId)
        .single()

      if (existingTransaction) {
        return { data: null, error: null, alreadyProcessed: true }
      }

      // Get current token count first
      const { tokenCount: currentCount, error: getCurrentError } = await this.getUserTokenCount()
      if (getCurrentError) {
        return { data: null, error: getCurrentError }
      }

      const newCount = (currentCount || 0) + tokenCount

      // Update token count and transaction ID atomically
      const { data, error } = await this.supabase
        .from('profiles')
        .update({ 
          token_count: newCount,
          last_transaction_id: transactionId,
          last_purchase_at: new Date().toISOString()
        })
        .eq('id', user.id)
        .select()
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Decrease token count (when user sends a message)
  async decreaseTokenCount(): Promise<{ success: boolean; remainingCount: number | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { success: false, remainingCount: null, error: authError || 'User not authenticated' }
      }

      // Get current token count
      const { tokenCount: currentCount, error: getCurrentError } = await this.getUserTokenCount()
      if (getCurrentError) {
        return { success: false, remainingCount: null, error: getCurrentError }
      }

      if ((currentCount || 0) <= 0) {
        return { success: false, remainingCount: 0, error: 'No tokens remaining' }
      }

      const newCount = (currentCount || 0) - 1

      const { data, error } = await this.supabase
        .from('profiles')
        .update({ token_count: newCount })
        .eq('id', user.id)
        .select('token_count')
        .single()

      if (error) {
        return { success: false, remainingCount: null, error }
      }

      return { success: true, remainingCount: data.token_count, error: null }
    } catch (err) {
      return { success: false, remainingCount: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // ============================================================================
  // USER PREFERENCES MANAGEMENT - Simplified without chat_session_id
  // ============================================================================

  // Check if user has existing preferences
  async hasUserPreferences(): Promise<{ hasPreferences: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { hasPreferences: false, error: authError || 'User not authenticated' }
      }

      const { data, error } = await this.supabase
        .from('user_sessions')
        .select('preferences')
        .eq('user_id', user.id)
        .not('preferences', 'is', null)
        .limit(1)

      if (error) {
        return { hasPreferences: false, error }
      }

      return { hasPreferences: data && data.length > 0, error: null }
    } catch (err) {
      return { hasPreferences: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Get user's latest preferences
  async getUserPreferences(): Promise<{ preferences: UserPreferences | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { preferences: null, error: authError || 'User not authenticated' }
      }

      const { data, error } = await this.supabase
        .rpc('get_user_session', { user_uuid: user.id })

      if (error) {
        return { preferences: null, error }
      }

      return { preferences: data && data.length > 0 ? data[0].preferences : null, error: null }
    } catch (err) {
      return { preferences: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Save user preferences (simplified - no session ID needed)
  async saveUserPreferences(preferences: UserPreferences): Promise<{ success: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { success: false, error: authError || 'User not authenticated' }
      }

      // Use the new upsert_user_preferences function
      const { error } = await this.supabase
        .rpc('upsert_user_preferences', {
          user_uuid: user.id,
          preferences_data: preferences
        })

      if (error) {
        return { success: false, error }
      }

      return { success: true, error: null }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Get user's recommendations
  async getUserRecommendations(): Promise<{ recommendations: Recommendation[] | null; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { recommendations: null, error: authError || 'User not authenticated' }
      }

      const { data, error } = await this.supabase
        .rpc('get_user_session', { user_uuid: user.id })

      if (error) {
        return { recommendations: null, error }
      }

      const recommendations = data && data.length > 0 ? data[0].recommendations : null
      return { recommendations: Array.isArray(recommendations) ? recommendations : [], error: null }
    } catch (err) {
      return { recommendations: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Check if user has existing recommendations
  async hasUserRecommendations(): Promise<{ hasRecommendations: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { hasRecommendations: false, error: authError || 'User not authenticated' }
      }

      const { data, error } = await this.supabase
        .from('user_sessions')
        .select('recommendations')
        .eq('user_id', user.id)
        .not('recommendations', 'is', null)
        .limit(1)

      if (error) {
        return { hasRecommendations: false, error }
      }

      // Check if recommendations array exists and has items
      const hasRecs = data && data.length > 0 && data[0].recommendations && 
                     Array.isArray(data[0].recommendations) && data[0].recommendations.length > 0
      return { hasRecommendations: !!hasRecs, error: null }
    } catch (err) {
      return { hasRecommendations: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Check user's complete preference and recommendation status
  async getUserStatus(): Promise<{ 
    hasPreferences: boolean; 
    hasRecommendations: boolean; 
    error: DatabaseError 
  }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { 
          hasPreferences: false, 
          hasRecommendations: false, 
          error: authError || 'User not authenticated' 
        }
      }

      // Use the same stored procedure as other functions for consistency
      const { data, error } = await this.supabase
        .rpc('get_user_session', { user_uuid: user.id })

      if (error) {
        return { hasPreferences: false, hasRecommendations: false, error }
      }

      if (!data || data.length === 0) {
        return { 
          hasPreferences: false, 
          hasRecommendations: false, 
          error: null 
        }
      }

      const session = data[0]
      const hasPrefs = session.preferences !== null && session.preferences !== undefined
      const hasRecs = session.recommendations && 
                     Array.isArray(session.recommendations) && 
                     session.recommendations.length > 0

      return { 
        hasPreferences: !!hasPrefs, 
        hasRecommendations: !!hasRecs, 
        error: null 
      }
    } catch (err) {
      return { 
        hasPreferences: false, 
        hasRecommendations: false, 
        error: err instanceof Error ? err.message : 'Unknown error' 
      }
    }
  }

  // Save recommendations (simplified - no session ID needed)
  async saveUserRecommendations(recommendations: Recommendation[]): Promise<{ success: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { success: false, error: authError || 'User not authenticated' }
      }

      // Use the new update_user_recommendations function
      const { error } = await this.supabase
        .rpc('update_user_recommendations', {
          user_uuid: user.id,
          recommendations_data: recommendations
        })

      if (error) {
        return { success: false, error }
      }

      return { success: true, error: null }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Delete user recommendations using RPC function
  async deleteUserRecommendations(): Promise<{ success: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { success: false, error: authError || 'User not authenticated' }
      }

      // Use RPC function to delete recommendations (pass null to clear all)
      const { error } = await this.supabase
        .rpc('update_user_recommendations', {
          user_uuid: user.id,
          recommendations_data: null
        })

      if (error) {
        return { success: false, error }
      }

      return { success: true, error: null }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // Delete user preferences using RPC function
  async deleteUserPreferences(): Promise<{ success: boolean; error: DatabaseError }> {
    try {
      const { data: { user }, error: authError } = await this.supabase.auth.getUser()
      if (authError || !user) {
        return { success: false, error: authError || 'User not authenticated' }
      }

      // Delete preferences by passing null/empty data to upsert function
      const { error: prefError } = await this.supabase
        .rpc('upsert_user_preferences', {
          user_uuid: user.id,
          preferences_data: null
        })

      if (prefError) {
        return { success: false, error: prefError }
      }

      // Also clear recommendations
      const { error: recError } = await this.supabase
        .rpc('update_user_recommendations', {
          user_uuid: user.id,
          recommendations_data: null
        })

      if (recError) {
        return { success: false, error: recError }
      }

      return { success: true, error: null }
    } catch (err) {
      return { success: false, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }

  // ============================================================================
  // UTILITY METHODS
  // ============================================================================

  // Check if user is authenticated
  async getCurrentUser() {
    try {
      const { data: { user }, error } = await this.supabase.auth.getUser()
      return { user, error }
    } catch (error) {
      return { user: null, error }
    }
  }

  // Get session by ID (useful for validation)
  async getSession(sessionId: string): Promise<{ data: ChatSession | null; error: DatabaseError }> {
    try {
      const { data, error } = await this.supabase
        .from('chat_sessions')
        .select('*')
        .eq('id', sessionId)
        .single()

      return { data, error }
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Unknown error' }
    }
  }
} 