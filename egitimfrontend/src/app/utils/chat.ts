import { demoApiAnswer, isScreenshotDemo } from './screenshotDemo'

export interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export interface ChatResponse {
  success: boolean;
  message?: string;
  error?: string;
}

// Chat mode types based on the flow
export type ChatMode = 'create_list' | 'add_department' | 'chat_about_list' | 'normal_chat';

export interface ChatOptions {
  mode: ChatMode;
  userInput: string;
}

export class ChatAPI {
  private readonly apiUrl: string;
  private readonly authToken: string;

  constructor() {
    // Get API URL and auth token from environment variables
    this.apiUrl = process.env.NEXT_PUBLIC_RUNPOD_API_URL || '';
    this.authToken = process.env.NEXT_PUBLIC_RUNPOD_AUTH_TOKEN || '';
  }

  async sendMessage(userInput: string, userId: string, mode: ChatMode = 'normal_chat'): Promise<ChatResponse> {
    if (isScreenshotDemo()) {
      return { success: true, message: demoApiAnswer(mode, userInput) }
    }

    try {
      // Determine choice and query based on mode
      let choice: string;
      let query: string;

      switch (mode) {
        case 'create_list':
          choice = "1";
          query = "Tercih listesi olustur";
          break;
        case 'add_department':
          choice = "2";
          query = userInput; // The actual form data as JSON string
          break;
        case 'chat_about_list':
          choice = "3";
          query = userInput; // User's question about their list
          break;
        case 'normal_chat':
        default:
          choice = "4";
          query = userInput; // User's general question
          break;
      }

      const payload = {
        id: new Date().toString(),
        input: {
          user_id: userId, // Real authenticated user ID
          query: query,
          choice: choice
        },
      };

      const res = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: this.authToken,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        return {
          success: false,
          error: `HTTP error! status: ${res.status}`
        };
      }

      const data = await res.json();
      
      // Parse the RunPod API response format based on your previous usage
      if (data.output && data.output.body) {
        const bodyObj = JSON.parse(data.output.body);
        const message = bodyObj.response;
        
        if (message) {
          // Ensure message is always a string - if it's an object, stringify it
          const messageString = typeof message === 'object' 
            ? JSON.stringify(message) 
            : String(message);
            
          return {
            success: true,
            message: messageString
          };
        }
      }
      
      // Fallback if the expected structure is not found
      const rawMessage = data.output?.response || data.output || data.result || 'Yanıt alınamadı.';
      
      // Ensure fallback message is also properly stringified
      const messageString = typeof rawMessage === 'object' 
        ? JSON.stringify(rawMessage) 
        : String(rawMessage);

      return {
        success: true,
        message: messageString
      };

    } catch (error) {
      console.error('Error calling RunPod API:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Bilinmeyen bir hata oluştu.'
      };
    }
  }
}

export function generateMessageId(): string {
  return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
}

export function validateMessage(text: string): boolean {
  return text.trim().length > 0 && text.trim().length <= 1000;
} 