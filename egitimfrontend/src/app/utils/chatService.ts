import { ChatDatabase, type ChatSession, type ChatQAPair, type DatabaseError, createClient } from './supabase'
import { ChatAPI, type Message, type ChatMode } from './chat'
import { 
  convertPreferencesToQAText, 
  convertRecommendationCreationToQAText, 
  convertAddDepartmentToQAText,
  convertChatToQAText,
  type PreferenceData,
  type AddDepartmentData
} from './qaTextConverter'

export interface SessionWithMessages {
  session: ChatSession
  messages: Message[]
  stats: {
    messageCount: number
    userMessageCount: number
    lastActivity: Date
  }
}

export class ChatService {
  private chatDB = new ChatDatabase()
  private chatAPI = new ChatAPI()

  // Convert Q&A pair to UI messages format
  private qaPairToUIMessages(qaPair: ChatQAPair): Message[] {
    // Filter out QA pairs that contain raw JSON data (questions or answers starting with { or [)
    const questionStartsWithJson = qaPair.question.trimStart().startsWith('{') || qaPair.question.trimStart().startsWith('[');
    const answerStartsWithJson = qaPair.answer && (qaPair.answer.trimStart().startsWith('{') || qaPair.answer.trimStart().startsWith('['));
    
    // Skip this QA pair if either question or answer contains raw JSON
    if (questionStartsWithJson || answerStartsWithJson) {
      return []
    }
    
    const messages: Message[] = []
    
    // Add question message
    messages.push({
      id: `${qaPair.id}-question`,
      text: qaPair.question,
      isUser: true,
      timestamp: new Date(qaPair.question_timestamp)
    })
    
    // Add answer message if it exists
    if (qaPair.answer && qaPair.answer_timestamp) {
      messages.push({
        id: `${qaPair.id}-answer`,
        text: qaPair.answer,
        isUser: false,
        timestamp: new Date(qaPair.answer_timestamp)
      })
    }
    
    return messages
  }

  // ============================================================================
  // CORE 4 OPERATIONS - Matching user requirements
  // ============================================================================

  // 1. CREATE NEW SESSION
  async createNewSession(title?: string): Promise<{ session: ChatSession | null; error: DatabaseError }> {
    const sessionTitle = title || 'New Chat'
    const { data: session, error } = await this.chatDB.createSession(sessionTitle)
    
    if (error) {
      console.error('Failed to create session:', error)
      return { session: null, error }
    }

    return { session, error: null }
  }

  // 2. DELETE SESSION
  async deleteSession(sessionId: string): Promise<{ error: DatabaseError }> {
    const { error } = await this.chatDB.deleteSession(sessionId)
    
    if (error) {
      console.error('Failed to delete session:', error)
    }
    
    return { error }
  }

  // 3. RENAME SESSION
  async updateSessionTitle(sessionId: string, newTitle: string): Promise<{ error: DatabaseError }> {
    const { error } = await this.chatDB.updateSessionTitle(sessionId, newTitle)
    
    if (error) {
      console.error('Failed to update session title:', error)
    }
    
    return { error }
  }

  // 4. VIEW SESSIONS (for sidebar)
  async loadUserSessions(): Promise<{ sessions: SessionWithMessages[]; error: DatabaseError }> {
    const { data: sessions, error } = await this.chatDB.getUserSessions()
    
    if (error || !sessions) {
      console.error('Failed to load sessions:', error)
      return { sessions: [], error }
    }

    // Load Q&A pairs for each session and convert to UI format
    const sessionsWithMessages: SessionWithMessages[] = []
    
    for (const session of sessions) {
      const { data: qaPairs, error: qaPairsError } = await this.chatDB.getSessionQAPairs(session.id)
      
      if (qaPairsError || !qaPairs) {
        console.error(`Failed to load Q&A pairs for session ${session.id}:`, qaPairsError)
        continue
      }

      // Convert Q&A pairs to UI messages
      const uiMessages: Message[] = []
      qaPairs.forEach(qaPair => {
        uiMessages.push(...this.qaPairToUIMessages(qaPair))
      })

      const userMessages = uiMessages.filter(msg => msg.isUser)
      
      sessionsWithMessages.push({
        session,
        messages: uiMessages,
        stats: {
          messageCount: uiMessages.length,
          userMessageCount: userMessages.length,
          lastActivity: new Date(session.updated_at)
        }
      })
    }

    return { sessions: sessionsWithMessages, error: null }
  }

  // ============================================================================
  // CHAT FUNCTIONALITY - For continuing conversations
  // ============================================================================

  // Load messages for a specific session (for viewing complete history)
  async loadSessionMessages(sessionId: string): Promise<{ messages: Message[]; error: DatabaseError }> {
    const { data: qaPairs, error } = await this.chatDB.getSessionQAPairs(sessionId)
    
    if (error || !qaPairs) {
      console.error('Failed to load session Q&A pairs:', error)
      return { messages: [], error }
    }

    // Convert Q&A pairs to UI messages
    const uiMessages: Message[] = []
    qaPairs.forEach(qaPair => {
      uiMessages.push(...this.qaPairToUIMessages(qaPair))
    })

    return { messages: uiMessages, error: null }
  }

  // Send a message and save to database (Q&A pairs approach)
  async sendMessage(sessionId: string, userInput: string, currentMessages: Message[], mode: ChatMode = 'normal_chat'): Promise<{
    userMessage: Message | null;
    aiMessage: Message | null;
    error: DatabaseError;
    qaPairId?: string;
  }> {
    try {
      // Step 1: Create Q&A pair with question (no answer yet)
      const pairIndex = Math.floor(currentMessages.length / 2) // Each pair has 2 messages
      const { data: qaPair, error: createError } = await this.chatDB.createQAPair(
        sessionId,
        userInput.trim(),
        pairIndex
      )

      if (createError || !qaPair) {
        console.error('Failed to create Q&A pair:', createError)
        return {
          userMessage: null,
          aiMessage: null,
          error: createError as DatabaseError,
          qaPairId: undefined
        }
      }

      // Step 2: Create user message for immediate UI display
      const userMessage: Message = {
        id: `${qaPair.id}-question`,
        text: qaPair.question,
        isUser: true,
        timestamp: new Date(qaPair.question_timestamp)
      }

      // Step 3: Get authenticated user ID and send AI response with the specified mode
      const supabase = createClient()
      const { data: { user }, error: authError } = await supabase.auth.getUser()
      if (authError || !user) {
        return {
          userMessage,
          aiMessage: null,
          error: authError || 'User not authenticated',
          qaPairId: qaPair.id
        }
      }

      const aiResponse = await this.chatAPI.sendMessage(userInput.trim(), user.id, mode)

      if (!aiResponse.success || !aiResponse.message) {
        const error = aiResponse.error as DatabaseError
        console.error('AI API failed:', error)
        return {
          userMessage,
          aiMessage: null,
          error,
          qaPairId: qaPair.id
        }
      }

      // Step 4: Update Q&A pair with AI answer
      const { data: updatedPair, error: updateError } = await this.chatDB.updateQAPairWithAnswer(
        qaPair.id,
        aiResponse.message
      )

      if (updateError || !updatedPair) {
        console.error('Failed to update Q&A pair with answer:', updateError)
        return {
          userMessage,
          aiMessage: null,
          error: updateError as DatabaseError,
          qaPairId: qaPair.id
        }
      }

      // Step 5: Create AI message for UI display
      const aiMessage: Message = {
        id: `${updatedPair.id}-answer`,
        text: updatedPair.answer!,
        isUser: false,
        timestamp: new Date(updatedPair.answer_timestamp!)
      }

      return {
        userMessage,
        aiMessage,
        error: null,
        qaPairId: qaPair.id
      }

    } catch (error) {
      console.error('Unexpected error in sendMessage:', error)
      return {
        userMessage: null,
        aiMessage: null,
        error: error as DatabaseError
      }
    }
  }

  // ============================================================================
  // ERROR HANDLING - For saving error messages to database
  // ============================================================================

  // Save error message as answer for diagnosis purposes
  async saveErrorAsAnswer(qaPairId: string, errorMessage: string, originalError: Error | unknown): Promise<{ error: DatabaseError }> {
    try {
      const errorText = `[ERROR] ${errorMessage} | Original Error: ${
        originalError instanceof Error ? originalError.message : String(originalError)
      }`;
      const { error } = await this.chatDB.updateQAPairWithAnswer(qaPairId, errorText);
      
      if (error) {
        console.error('Failed to save error message to database:', error);
      } else {
      }
      
      return { error };
    } catch (err) {
      console.error('Failed to save error message:', err)
      return { error: err as DatabaseError }
    }
  }

  // Create Q&A pair for unexpected errors (public access)
  async createErrorQAPair(sessionId: string, userInput: string, pairIndex: number): Promise<{ 
    qaPair: ChatQAPair | null; 
    error: DatabaseError 
  }> {
    try {
      const { data: qaPair, error } = await this.chatDB.createQAPair(sessionId, userInput, pairIndex);
      return { qaPair, error };
    } catch (error) {
      return { qaPair: null, error: error as DatabaseError }
    }
  }

  // ============================================================================
  // MIGRATION UTILITIES (for transitioning from localStorage)
  // ============================================================================

  // Migrate localStorage messages to database (simplified version)
  async migrateLocalStorageToDatabase(): Promise<{ 
    migratedSessions: number; 
    migratedMessages: number; 
    error: DatabaseError 
  }> {
    try {
      
      // Try to get stored sessions from localStorage
      const storedSessions = localStorage.getItem('chatSessions')
      if (!storedSessions) {
        return { migratedSessions: 0, migratedMessages: 0, error: null }
      }

      const sessions = JSON.parse(storedSessions)
      let migratedSessions = 0
      let migratedMessages = 0

      for (const localSession of sessions) {
        // Create new database session
        const { session: dbSession, error: sessionError } = await this.createNewSession(localSession.title)
        
        if (sessionError || !dbSession) {
          console.error('Failed to create session during migration:', sessionError)
          continue
        }

        // Migrate messages as Q&A pairs
        const messages = localSession.messages || []
        let pairIndex = 0

        for (let i = 0; i < messages.length; i += 2) {
          const userMessage = messages[i]
          const aiMessage = messages[i + 1]

          if (userMessage && userMessage.isUser) {
            // Create Q&A pair
            const { data: qaPair, error: pairError } = await this.chatDB.createQAPair(
              dbSession.id,
              userMessage.text,
              pairIndex
            )

            if (pairError || !qaPair) {
              console.error('Failed to create Q&A pair during migration:', pairError)
              continue
            }

            // Add answer if available
            if (aiMessage && !aiMessage.isUser) {
              await this.chatDB.updateQAPairWithAnswer(qaPair.id, aiMessage.text)
              migratedMessages += 2
            } else {
              migratedMessages += 1
            }

            pairIndex++
          }
        }

        migratedSessions++
      }

      // Clear localStorage after successful migration
      localStorage.removeItem('chatSessions')

      return { migratedSessions, migratedMessages, error: null }

    } catch (error) {
      console.error('❌ Migration failed:', error)
      return { 
        migratedSessions: 0, 
        migratedMessages: 0, 
        error: error as DatabaseError
      }
    }
  }

  // ============================================================================
  // SPECIALIZED QA PAIR CREATION FOR DIFFERENT INTERACTION TYPES
  // ============================================================================

  /**
   * Create QA pair for preference completion
   */
  async createPreferenceQAPair(
    sessionId: string, 
    preferenceData: PreferenceData, 
    pairIndex: number
  ): Promise<{ data: ChatQAPair | null; error: DatabaseError }> {
    const { question, answer } = convertPreferencesToQAText(preferenceData);
    
    try {
      // Create Q&A pair with both question and answer at once
      const { data: qaPair, error: createError } = await this.chatDB.createQAPair(
        sessionId,
        question,
        pairIndex
      );

      if (createError || !qaPair) {
        return { data: null, error: createError as DatabaseError };
      }

      // Update with answer immediately
      const { data: updatedPair, error: updateError } = await this.chatDB.updateQAPairWithAnswer(
        qaPair.id,
        answer
      );

      return { data: updatedPair, error: updateError as DatabaseError };
    } catch (error) {
      return { data: null, error: error as DatabaseError };
    }
  }

  /**
   * Create QA pair for recommendation list creation
   */
  async createRecommendationCreationQAPair(
    sessionId: string, 
    recommendationCount: number, 
    pairIndex: number
  ): Promise<{ data: ChatQAPair | null; error: DatabaseError }> {
    const { question, answer } = convertRecommendationCreationToQAText(recommendationCount);
    
    try {
      // Create Q&A pair with both question and answer at once
      const { data: qaPair, error: createError } = await this.chatDB.createQAPair(
        sessionId,
        question,
        pairIndex
      );

      if (createError || !qaPair) {
        return { data: null, error: createError as DatabaseError };
      }

      // Update with answer immediately
      const { data: updatedPair, error: updateError } = await this.chatDB.updateQAPairWithAnswer(
        qaPair.id,
        answer
      );

      return { data: updatedPair, error: updateError as DatabaseError };
    } catch (error) {
      return { data: null, error: error as DatabaseError };
    }
  }

  /**
   * Create QA pair for add department completion
   */
     async createAddDepartmentQAPair(
     sessionId: string, 
     addDepartmentData: AddDepartmentData,
     addedCount: number,
     pairIndex: number
   ): Promise<{ data: ChatQAPair | null; error: DatabaseError }> {
     try {
       // Validate inputs
       if (!sessionId?.trim()) {
         return { data: null, error: 'Session ID is required for QA pair creation' };
       }
       
       if (!addDepartmentData || typeof pairIndex !== 'number') {
         return { data: null, error: 'Invalid parameters for QA pair creation' };
       }

       const { question, answer } = convertAddDepartmentToQAText(addDepartmentData, addedCount);
       
       if (!question?.trim() || !answer?.trim()) {
         return { data: null, error: 'Question and answer are required for QA pair' };
       }
       
       // Create Q&A pair with both question and answer at once
       const { data: qaPair, error: createError } = await this.chatDB.createQAPair(
         sessionId,
         question,
         pairIndex
       );

       if (createError || !qaPair) {
         return { data: null, error: createError || 'Failed to create QA pair' };
       }

       // Update with answer immediately
       const { data: updatedPair, error: updateError } = await this.chatDB.updateQAPairWithAnswer(
         qaPair.id,
         answer
       );

       return { data: updatedPair, error: updateError as DatabaseError };
     } catch (error) {
       return { data: null, error: `Unexpected error: ${error}` };
     }
   }

  /**
   * Update the existing sendMessage method to use text conversion for chat interactions
   */
  async sendMessageWithTextConversion(
    sessionId: string, 
    userInput: string, 
    currentMessages: Message[], 
    mode: ChatMode = 'normal_chat'
  ): Promise<{
    userMessage: Message | null;
    aiMessage: Message | null;
    error: DatabaseError;
    qaPairId?: string;
  }> {
    // For regular chat interactions, use the existing sendMessage but with text conversion
    const result = await this.sendMessage(sessionId, userInput, currentMessages, mode);
    
    // If successful and it's a chat mode (not data processing), convert the QA text
    if (!result.error && result.qaPairId && result.aiMessage && 
        (mode === 'normal_chat' || mode === 'chat_about_list')) {
      try {
        const { answer } = convertChatToQAText(userInput, result.aiMessage.text);
        
        // Update the QA pair with converted text
        await this.chatDB.updateQAPairWithAnswer(result.qaPairId, answer);
        // Note: We don't need to update the question as it was already saved correctly
      } catch (error) {
        console.error('Error converting chat QA text:', error);
        // Don't fail the whole operation if text conversion fails
      }
    }
    
    return result;
  }
} 