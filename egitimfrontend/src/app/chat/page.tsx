'use client';

import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { type Message, type ChatMode } from '../utils/chat';
import { ChatService, type SessionWithMessages } from '../utils/chatService';
import { ChatExporter } from '../utils/export';
import { generateChatTitleYKS } from '../utils/generatesessionname';
import FloatingMenu from '../components/FloatingMenu';
import Sidebar, { ChatSession } from '../components/Sidebar';
import UniversitySidebar from '../components/UniversitySidebar';
import RecommendationsPanel from '../components/RecommendationsPanel';
import DepartmentDropdown from '../components/DepartmentDropdown';
import CityDropdown from '../components/CityDropdown';
import { useTheme } from '../hooks/useTheme';
import { useAuth } from '../hooks/useAuth';
import { ChatDatabase, type Recommendation } from '../utils/supabase';

// Types for the UI choice system (different from API ChatMode)
type UIChatMode = 'choice' | 'regular' | 'preference';

// Extended Message type for questions with choices
interface QuestionMessage extends Message {
  hasChoices?: boolean;
  hasInlineInput?: boolean;
  questionStep?: PreferenceStep; // Using combined PreferenceStep type that includes add-dept steps
}

// Types for preference collection
interface PreferenceData {
  score_types: string[];
  score_type_rankings: Record<string, number>;
  score_type_careers: Record<string, string>; // Career goals per score type (can be empty)
  score_type_departments: Record<string, string[]>; // Departments per score type
  university_type: string;
  scholarship_types: string[]; // Multiple scholarship types
  cities: string[];
  languages: string[];
}

type PreferenceStep = 
  | 'score_types' // First ask for score types (multiple selection)
  | 'rankings' // Ask for rankings for each selected score type
  | 'departments' // Ask for departments per score type
  | 'career' // Ask for career goals per score type (optional)
  | 'university_type'
  | 'scholarship' // Multiple selection
  | 'cities'
  | 'languages' // Multiple selection from specific list
  | 'complete'
  | 'add-dept-departments'
  | 'add-dept-city'
  | 'add-dept-scholarships'
  | 'add-dept-languages'
  | 'add-dept-score_types'
  | 'add-dept-min_ranking'
  | 'add-dept-max_ranking';

type AddDepartmentStep = 
  | 'departments' // List of departments
  | 'city' // City preference
  | 'scholarships' // Multiple scholarship types
  | 'languages' // Multiple languages
  | 'score_types' // Multiple score types
  | 'min_ranking' // Minimum ranking
  | 'max_ranking' // Maximum ranking
  | 'complete';

interface APIRecommendation {
  // English field names (used by preference list API)
  university?: string;
  department?: string;
  faculty?: string;
  city?: string;
  ranking?: number;
  score_type?: string;
  min_score?: string;
  language?: string;
  scholarship_type?: string;
  university_type?: string;
  category?: string;
  
  // Turkish field names (used by add department API)
  "Üniversite Adı"?: string;
  "Bölüm Adı"?: string;
  "Fakülte Adı"?: string;
  "İl"?: string;
  "Sıralama"?: string | number;
  "Puan Türü"?: string;
  "Taban Puanı"?: string;
  "Öğretim Dili"?: string;
  "Burs Türü"?: string;
  "Üniversite Türü"?: string;
}

interface AddDepartmentData {
  departments: string[];
  city: string;
  scholarships: string[];
  languages: string[];
  score_types: string[];
  min_ranking: number;
  max_ranking: number;
}

export default function ChatPage() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  
  // Get user's first name for personalization
  const getUserFirstName = useCallback(() => {
    // First, try to get full name from profile
    if (user?.profile?.full_name && user.profile.full_name.trim()) {
      const fullName = user.profile.full_name.trim();
      // Extract first name (everything before the first space)
      const firstName = fullName.split(' ')[0];
      return firstName;
    }
    return ''; // Generic fallback
  }, [user?.profile?.full_name]);
  
  // Chat service instance
  const chatService = useMemo(() => new ChatService(), []);
  const chatDatabase = useMemo(() => new ChatDatabase(), []);
  
  // Session management
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isUniversitySidebarOpen, setIsUniversitySidebarOpen] = useState(false);
  const [isRecommendationsSidebarOpen, setIsRecommendationsSidebarOpen] = useState(false);
  const [recommendationsPanelRefresh, setRecommendationsPanelRefresh] = useState(0);
  const [isHamburgerMenuOpen, setIsHamburgerMenuOpen] = useState(false);
  const [animatedMessageIds, setAnimatedMessageIds] = useState<Set<string>>(new Set());
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState<'checking' | 'migrating' | 'complete' | 'error'>('checking');
  
  // Current session state - Initialize with empty array to prevent hydration mismatch
  const [messages, setMessages] = useState<Message[]>([]);
  const [isInitialized, setIsInitialized] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [typingMessage, setTypingMessage] = useState("AI düşünüyor");
  const [userMessageCount, setUserMessageCount] = useState(0);

  // New choice system state
  const [chatMode, setChatMode] = useState<UIChatMode>('choice');
  const [hasExistingPreferences, setHasExistingPreferences] = useState<boolean | null>(null);
  const [hasExistingRecommendations, setHasExistingRecommendations] = useState<boolean | null>(null);
  
  // API mode state for determining which choice to send to RunPod
  const [currentApiMode, setCurrentApiMode] = useState<ChatMode>('normal_chat');
  
  // Tool button state for the main modes
  const [activeToolMode, setActiveToolMode] = useState<'create_list' | 'add_department' | 'chat_about_list' | 'normal_chat' | null>(null);
  
  // Handle tool mode selection
  const handleToolModeSelection = async (mode: 'add_department' | 'chat_about_list' | 'normal_chat') => {
    setActiveToolMode(mode);
    
    // Reset any ongoing flows
    setAnsweredQuestions(new Set());
    
    // Set appropriate chat mode and API mode based on tool selection
    switch (mode) {
      case 'add_department':
        setChatMode('preference'); // Use preference mode for adding departments
        setCurrentApiMode('add_department');
        
        // Start add department flow immediately
        const choiceMessage: Message = {
          id: `choice-${Date.now()}`,
          text: 'Tercih Listeme Bölüm Ekle',
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, choiceMessage]);

        const responseMessage: Message = {
          id: `response-${Date.now()}`,
          text: `Tercih listenize yeni bölümler ekleyelim ${getUserFirstName()}! Size birkaç soru soracağım:`,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, responseMessage]);

        // Initialize add department data and start the flow
        setAddDepartmentStep('departments');
        setAddDepartmentData({
          departments: [],
          city: '',
          scholarships: [],
          languages: [],
          score_types: [],
          min_ranking: 1,
          max_ranking: 500000
        });
        setSelectedDepartments([]);
        setSelectedAddDeptScholarships([]);
        setSelectedAddDeptLanguages([]);
        setSelectedAddDeptScoreTypes([]);
        await askNextAddDepartmentQuestion('departments');
        break;
        
      case 'chat_about_list':
        setChatMode('regular');
        setCurrentApiMode('chat_about_list');
        
        // Add a message indicating the mode change
        const chatListMessage: Message = {
          id: `choice-${Date.now()}`,
          text: 'Tercih Listem Hakkında Konuş',
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, chatListMessage]);

        const chatListResponse: Message = {
          id: `response-${Date.now()}`,
          text: `Tercih listeniz hakkında konuşalım ${getUserFirstName()}! Üniversite karşılaştırmaları, bölüm analizi, taban puan tahminleri, yerleşme şansı analizi ya da başka hangi konular hakkında bilgi almak istiyorsunuz?`,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, chatListResponse]);
        break;
        
      case 'normal_chat':
        setChatMode('regular');
        setCurrentApiMode('normal_chat');
        
        // Add a message indicating the mode change
        const normalChatMessage: Message = {
          id: `choice-${Date.now()}`,
          text: 'Normal Chat (Genel sorular)',
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, normalChatMessage]);

        const normalChatResponse: Message = {
          id: `response-${Date.now()}`,
          text: `Normal chat moduna hoş geldiniz ${getUserFirstName()}! Üniversiteler, bölümler, taban puanları, sıralamalar ve yurt bilgileri hakkında sorularınızı sorabilirsiniz.`,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, normalChatResponse]);
        break;
    }
    
    // Hide choice selection since we're using tool buttons now

  };

  // Handle initial mode selection for new users (no preferences, no recommendations)
  const handleInitialModeSelection = async (mode: 'create_list' | 'normal_chat') => {
    setActiveToolMode(mode);
    
    // Reset any ongoing flows
    setAnsweredQuestions(new Set());

    
    switch (mode) {
      case 'create_list':
        // Start preference collection to create list
        setChatMode('preference');
        setCurrentApiMode('normal_chat');
        
        // Add user message indicating they want to create a list
        const createListMessage: Message = {
          id: `choice-${Date.now()}`,
          text: 'Tercih Listesi Oluştur',
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, createListMessage]);

        // Add AI response
        const responseMessage: Message = {
          id: `response-${Date.now()}`,
          text: `Mükemmel ${getUserFirstName()}! Size kişiselleştirilmiş üniversite tercih listesi hazırlayacağım. Bunun için önce tercihlerinizi toplayıp, sonra AI ile analiz ederek özel listenizi oluşturacağım.`,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, responseMessage]);

        // Start preference collection
        setPreferenceStep('score_types');
        setTimeout(() => {
          askNextQuestion('score_types');
        }, 1000);
        break;
        
      case 'normal_chat':
        setChatMode('regular');
        setCurrentApiMode('normal_chat');
        
        // Add user message
        const normalChatMessage: Message = {
          id: `choice-${Date.now()}`,
          text: 'Normal Sohbet',
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, normalChatMessage]);

        // Add AI response
        const normalChatResponse: Message = {
          id: `response-${Date.now()}`,
          text: `Normal chat moduna hoş geldiniz ${getUserFirstName()}! Üniversiteler, bölümler, taban puanları, sıralamalar ve yurt bilgileri hakkında sorularınızı sorabilirsiniz.`,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, normalChatResponse]);
        break;
    }
  };

  // Handle recommendation response parsing and saving (extracted for reuse)
  const handleRecommendationResponse = async (aiMessage: Message) => {
    try {
      const responseText = aiMessage.text;
      
      // Since ChatAPI now ensures response is always a JSON string, parse it directly
      const responseJson = JSON.parse(responseText);
      
      // Extract recommendations from all score types (EA, SAY, SOZ, DİL, TYT, ÖZEL YETENEK)
      let allRecommendations: Recommendation[] = [];
      
      // Check if response has the wrapping "response" key or is direct
      const dataToProcess = responseJson.response || responseJson;
      
      if (dataToProcess && typeof dataToProcess === 'object') {
        Object.keys(dataToProcess).forEach(scoreType => {
          if (Array.isArray(dataToProcess[scoreType])) {
            // Add unique IDs to each recommendation
            const processedRecs = dataToProcess[scoreType].map((rec: APIRecommendation, index: number) => ({
              id: Date.now() + index, // Generate unique numeric ID
              university: rec.university || '',
              department: rec.department || '',
              faculty: rec.faculty || '',
              city: rec.city || '',
              ranking: typeof rec.ranking === 'number' ? rec.ranking : 0,
              score_type: rec.score_type || scoreType,
              min_score: rec.min_score || '0',
              language: rec.language || '',
              scholarship_type: rec.scholarship_type || '',
              university_type: rec.university_type || '',
              category: rec.category || 'Yeni Eklenen'
            }));
            allRecommendations = allRecommendations.concat(processedRecs);
          }
        });
      }

      if (allRecommendations.length > 0) {
        // Save recommendations to Supabase
        const { success: recSuccess, error: recError } = await chatDatabase.saveUserRecommendations(allRecommendations);
        
        if (recSuccess) {
          // Update status to show user now has both preferences and recommendations
          setHasExistingPreferences(true);
          setHasExistingRecommendations(true);
          
          // Save recommendation creation as QA pair
          // Use a more robust pairIndex calculation to avoid duplicates
          const { data: existingPairs } = await chatDatabase.getSessionQAPairs(currentSessionId);
          const pairIndex = existingPairs ? existingPairs.length : Math.floor(messages.length / 2);
          
          if (currentSessionId) {
            await chatService.createRecommendationCreationQAPair(
              currentSessionId,
              allRecommendations.length,
              pairIndex
            );
          }
          
          // Just update the UI message to show the simple confirmation instead of raw JSON
          if (aiMessage) {
            // Replace the AI message content with our simple message
            aiMessage.text = "Tercih listesi oluşturuldu.";
            // Add the modified AI message to the UI
            setMessages(prev => [...prev, aiMessage]);
          }
          
          // Show completion message with count
          const completeMessage: Message = {
            id: `complete-create-${Date.now()}`,
            text: `🎉 **Tercih listeniz hazır ${getUserFirstName()}!**\n\n📋 Size özel **${allRecommendations.length}** üniversite-bölüm önerisi oluşturuldu.\n\n🔍 **Tercih listeniz sol panelde görüntüleniyor!**\n\n✨ Artık listeniz hakkında konuşabilir, yeni bölümler ekleyebilir veya detaylı analizler yapabilirsiniz.`,
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, completeMessage]);
          
          // Automatically open the recommendations panel
          setIsRecommendationsSidebarOpen(true);
          
          // Since user now has both preferences and recommendations, present new choices
          setTimeout(() => {
            presentChoiceFlow();
          }, 2000); // Wait 2 seconds to let user read the success message
          
        } else {
          console.error('Error saving recommendations:', recError);
          const errorMessage: Message = {
            id: `save-error-${Date.now()}`,
            text: "Tercih listesi oluşturuldu fakat kaydedilemedi. Lütfen tekrar deneyin.",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
        }
      } else {
        // No recommendations found in response - provide debugging info
        
        const noRecMessage: Message = {
          id: `no-rec-${Date.now()}`,
          text: "Tercih listesi oluşturulamadı. Uygun bölüm bulunamadı, kriterlerinizi genişletin.",
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, noRecMessage]);
      }
    } catch (parseError) {
      console.error('Error parsing AI response:', parseError);
      
      // If parsing fails, update the AI message content to be user-friendly
      if (aiMessage) {
        aiMessage.text = "Tercih listesi oluşturuldu, ancak format hatası oluştu.";
        // Add the modified AI message to the UI
        setMessages(prev => [...prev, aiMessage]);
      }
      
      // Create a fallback completion message
      const fallbackMessage: Message = {
        id: `fallback-${Date.now()}`,
        text: "🎯 **Tercih listesi işlemi tamamlandı**\n\n⚠️ Format hatası nedeniyle listeniz otomatik olarak yüklenemedi.\n\n🔍 Lütfen sol paneldeki **Tercih Paneli** butonuna tıklayarak listenizi görüntüleyin.\n\n📧 Sorun devam ederse destek ile iletişime geçin.",
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, fallbackMessage]);
      
      // Still try to open the panel in case there are existing recommendations
      setIsRecommendationsSidebarOpen(true);
    }
  };

  // Handle create list click - works for both new users and users with existing preferences
  const handleCreateListClick = async () => {
    if (hasExistingPreferences) {
      // User has existing preferences - create list directly using old logic
      setActiveToolMode('create_list');
      
      // Add user message
      const createMessage: Message = {
        id: `choice-${Date.now()}`,
        text: 'Tercih Listesi Oluştur',
        isUser: true,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, createMessage]);

      // Add AI response
      const responseMessage: Message = {
        id: `response-${Date.now()}`,
        text: `Harika ${getUserFirstName()}! Daha önce kaydettiğiniz tercihlerinizi kullanarak size özel üniversite tercih listesi oluşturacağım. AI analizine başlıyorum...`,
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, responseMessage]);

      // Generate list using existing preferences (copy logic from handleChoiceSelection)
      setCurrentApiMode('create_list');
      setChatMode('regular');
      
      setTypingMessage("AI tercih listesi oluşturuyor");
      setIsTyping(true);
      
      try {
        // Call RunPod API with choice 1 to create recommendation list
        const { aiMessage, error } = await chatService.sendMessage(
          currentSessionId,
          "Tercih listesi oluştur", // This will be sent as query with choice "1"
          [...messages, createMessage, responseMessage], // Include the conversation so far
          'create_list' // This sets choice to "1" in the API call
        );

        if (error) {
          console.error('Error creating recommendation list:', error);
          const errorMessage: Message = {
            id: `error-create-${Date.now()}`,
            text: "Tercih listesi oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
        } else if (aiMessage) {
          // Use the existing recommendation parsing logic here...
          // This is complex logic, so I'll reference the existing implementation
          handleRecommendationResponse(aiMessage);
        }
      } catch (error) {
        console.error('Unexpected error creating recommendation list:', error);
        const errorMessage: Message = {
          id: `error-unexpected-${Date.now()}`,
          text: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.",
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorMessage]);
      } finally {
        setIsTyping(false);
      }
    } else {
      // User has no preferences - start preference collection
      handleInitialModeSelection('create_list');
    }
  };
  
  // Preference collection state
  const [preferenceStep, setPreferenceStep] = useState<PreferenceStep>('score_types');
  const [selectedScoreTypes, setSelectedScoreTypes] = useState<string[]>([]);
  const [currentRankingStep, setCurrentRankingStep] = useState<number>(0); // Track which score type we're asking ranking for
  const [currentDepartmentStep, setCurrentDepartmentStep] = useState<number>(0); // Track which score type we're asking departments for
  const [currentCareerStep, setCurrentCareerStep] = useState<number>(0); // Track which score type we're asking career for

  // Add department form state
  const [addDepartmentStep, setAddDepartmentStep] = useState<AddDepartmentStep>('departments');
  const [addDepartmentData, setAddDepartmentData] = useState<AddDepartmentData>({
    departments: [],
    city: '',
    scholarships: [],
    languages: [],
    score_types: [],
    min_ranking: 1,
    max_ranking: 500000
  });
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedAddDeptScholarships, setSelectedAddDeptScholarships] = useState<string[]>([]);
  const [selectedAddDeptLanguages, setSelectedAddDeptLanguages] = useState<string[]>([]);
  const [selectedAddDeptScoreTypes, setSelectedAddDeptScoreTypes] = useState<string[]>([]);
  const [selectedScholarshipTypes, setSelectedScholarshipTypes] = useState<string[]>([]);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [preferenceData, setPreferenceData] = useState<PreferenceData>({
    score_types: [],
    score_type_rankings: {},
    score_type_careers: {},
    score_type_departments: {},
    university_type: '',
    scholarship_types: [],
    cities: [],
    languages: []
  });
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<string>>(new Set());

  const [showWelcome, setShowWelcome] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [remainingMessages, setRemainingMessages] = useState<number | null>(null);
  const [isLoadingMessageCount, setIsLoadingMessageCount] = useState(true);
  const { isDarkTheme, toggleTheme } = useTheme();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Base functions that don't depend on other functions
  const updateCurrentSession = useCallback(async (): Promise<void> => {
    if (!currentSessionId) return;

    try {
      const { data: session, error } = await chatDatabase.getSession(currentSessionId);
      if (error || !session) {
        console.error('Error updating current session:', error);
        return;
      }

      setSessions(prev => prev.map(s => 
        s.id === currentSessionId
          ? {
              ...s,
              title: session.title,
              lastMessage: messages[messages.length - 1]?.text || 'New Chat',
              messageCount: userMessageCount,
              timestamp: new Date(session.updated_at)
            }
          : s
      ));
    } catch (error) {
      console.error('Error updating session:', error);
    }
  }, [currentSessionId, chatDatabase, messages, userMessageCount]);





  // Check user's complete status (preferences and recommendations)
  const checkUserStatus = useCallback(async () => {
    try {
      // Use the new getUserStatus API to check both preferences and recommendations
      const { hasPreferences, hasRecommendations, error } = await chatDatabase.getUserStatus();
      
      if (error) {
        console.error('Error checking user status:', error);
        setHasExistingPreferences(false);
        setHasExistingRecommendations(false);
        return { hasPreferences: false, hasRecommendations: false };
      }
      
      setHasExistingPreferences(hasPreferences);
      setHasExistingRecommendations(hasRecommendations);
      return { hasPreferences, hasRecommendations };
    } catch (error) {
      console.error('Error checking user status:', error);
      setHasExistingPreferences(false);
      setHasExistingRecommendations(false);
      return { hasPreferences: false, hasRecommendations: false };
    }
  }, [chatDatabase]);

  const loadSession = useCallback(async (sessionId: string) => {
    try {
      setIsLoadingMessages(true);
      const { messages: sessionMessages, error } = await chatService.loadSessionMessages(sessionId);
      
      if (error) {
        console.error('Error loading session messages:', error);
        return;
      }

      // Check if we need to update the welcome message based on current user status
      let updatedMessages = [...sessionMessages];
      
      // If session is empty, add a welcome message
      if (sessionMessages.length === 0) {
        // Get current user status to determine correct welcome message
        const { hasPreferences, hasRecommendations } = await checkUserStatus();
        
        // Generate the correct welcome message based on current status
        const firstName = getUserFirstName();
        let welcomeText = "";
        if (hasPreferences && hasRecommendations) {
          welcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz ve kayıtlı tercih listeniz mevcut. Ne yapmak istersiniz?`;
        } else if (hasPreferences) {
          welcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz mevcut. Ne yapmak istersiniz?`;
        } else {
          welcomeText = `Merhaba ${firstName}! Ben Türkiye'deki üniversiteler hakkında bilgi veren AI Rehberim. Size nasıl yardımcı olmamı istersiniz?`;
        }
        
        // Create welcome message
        const welcomeMessage = {
          id: 'welcome-msg',
          text: welcomeText,
          isUser: false,
          timestamp: new Date()
        };
        
        updatedMessages = [welcomeMessage];
        
      } else if (sessionMessages.length > 0 && !sessionMessages[0].isUser) {
        // Handle existing sessions with messages - update welcome message if needed
        const firstMessage = sessionMessages[0];
        
        // Check if this looks like a welcome message (contains greeting patterns)
        const isWelcomeMessage = firstMessage.text.includes('Merhaba') || 
                                firstMessage.text.includes('Hoş geldiniz') ||
                                firstMessage.id === 'welcome-msg';
        
        if (isWelcomeMessage) {
          // Get current user status to determine correct welcome message
          const { hasPreferences, hasRecommendations } = await checkUserStatus();
          
          // Generate the correct welcome message based on current status
          const firstName = getUserFirstName();
          let correctWelcomeText = "";
          if (hasPreferences && hasRecommendations) {
            correctWelcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz ve kayıtlı tercih listeniz mevcut. Ne yapmak istersiniz?`;
          } else if (hasPreferences) {
            correctWelcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz mevcut. Ne yapmak istersiniz?`;
          } else {
            correctWelcomeText = `Merhaba ${firstName}! Ben Türkiye'deki üniversiteler hakkında bilgi veren AI Rehberim. Size nasıl yardımcı olmamı istersiniz?`;
          }
          
          // Only update if the message is different
          if (firstMessage.text !== correctWelcomeText) {
            updatedMessages[0] = {
              ...firstMessage,
              text: correctWelcomeText
            };
          }
        }
      }

      setMessages(updatedMessages);
      const userMessages = updatedMessages.filter(msg => msg.isUser);
      setUserMessageCount(userMessages.length);
      
      // Reset animated messages when loading a new session
      setAnimatedMessageIds(new Set(updatedMessages.map(msg => msg.id)));
      setCurrentSessionId(sessionId);
      
      // If this session only has a welcome message (no user messages), show choices
      if (userMessages.length === 0 && updatedMessages.length === 1) {
        setChatMode('choice');
  
      } else {
        // Set to regular mode for existing sessions with actual conversation
      setChatMode('regular');
    
      }
    } catch (error) {
      console.error('Error loading session:', error);
    } finally {
      setIsLoadingMessages(false);
    }
  }, [chatService, checkUserStatus, getUserFirstName]);

  // Functions that depend on loadSession
  const loadSessionsFromSupabase = useCallback(async (existingSessions?: SessionWithMessages[]) => {
    try {
      const sessionsData = existingSessions || (await chatService.loadUserSessions()).sessions;
      
      // Convert to UI format
      const uiSessions: ChatSession[] = sessionsData.map(sessionWithMessages => ({
        id: sessionWithMessages.session.id,
        title: sessionWithMessages.session.title,
        lastMessage: sessionWithMessages.messages.length > 0 
          ? sessionWithMessages.messages[sessionWithMessages.messages.length - 1].text 
          : 'New Chat',
        timestamp: sessionWithMessages.stats.lastActivity,
        messageCount: sessionWithMessages.stats.messageCount
      }));

      setSessions(uiSessions);
      
      // Load the most recent session
      if (uiSessions.length > 0 && !currentSessionId) {
        const latestSession = uiSessions[0];
        setCurrentSessionId(latestSession.id);
        await loadSession(latestSession.id);
      }
      
      // Mark as initialized if we have sessions
      if (!isInitialized) {
        setIsInitialized(true);
      }
    } catch (error) {
      console.error('Error loading sessions from Supabase:', error);
    }
  }, [chatService, currentSessionId, isInitialized, loadSession]);

  const createNewSessionWithWelcome = useCallback(async () => {
    try {
      const { session, error } = await chatService.createNewSession('Yeni Sohbet');
      
      if (error || !session) {
        console.error('Error creating new session:', error);
        return;
      }

      // Check user's complete status
      const { hasPreferences, hasRecommendations } = await checkUserStatus();

      // Create welcome message based on user status
      const firstName = getUserFirstName();
      let welcomeText = "";
      if (hasPreferences && hasRecommendations) {
        welcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz ve kayıtlı tercih listeniz mevcut. Ne yapmak istersiniz?`;
      } else if (hasPreferences) {
        welcomeText = `Hoş geldiniz ${firstName}! Daha önceden oluşturduğunuz tercihleriniz mevcut. Ne yapmak istersiniz?`;
      } else {
        welcomeText = `Merhaba ${firstName}! Ben Türkiye'deki üniversiteler hakkında bilgi veren AI Rehberim. Size nasıl yardımcı olmamı istersiniz?`;
      }

      const welcomeMessage: Message = {
        id: 'welcome-msg',
        text: welcomeText,
        isUser: false,
        timestamp: new Date(session.created_at)
      };

      const newSession: ChatSession = {
        id: session.id,
        title: session.title,
        lastMessage: welcomeMessage.text,
        timestamp: new Date(session.created_at),
        messageCount: 1
      };

      setSessions(prev => [newSession, ...prev]);
      setCurrentSessionId(session.id);
    
      // Load the new session
      setMessages([welcomeMessage]);
      setUserMessageCount(0);
      setInputText('');
      setChatMode('choice');

      
      // Reset animated messages for new session
      setAnimatedMessageIds(new Set([welcomeMessage.id]));
    } catch (error) {
      console.error('Error creating new session:', error);
    }
  }, [chatService, checkUserStatus, getUserFirstName]);

  // Functions that depend on loadSessionsFromSupabase and createNewSessionWithWelcome
  const initializeChatData = useCallback(async () => {
    try {
      // Always check user status first, regardless of whether we have existing sessions
      await checkUserStatus();
      
      // First try to load sessions from Supabase
      const { sessions: supabaseSessions, error } = await chatService.loadUserSessions();
      
      if (error) {
        console.error('Error loading sessions from Supabase:', error);
        setMigrationStatus('error');
        return;
      }

      // If no sessions in Supabase, check if we have local data to migrate
      if (supabaseSessions.length === 0) {
        const localSessions = localStorage.getItem('chatSessions');
        const localSessionData = localStorage.getItem('sessionData');
        
        if (localSessions && localSessionData) {
          setMigrationStatus('migrating');
          
          const migrationResult = await chatService.migrateLocalStorageToDatabase();
          
          if (migrationResult.error) {
            console.error('Migration error:', migrationResult.error);
            setMigrationStatus('error');
            return;
          } else {
            // Reload sessions from Supabase
            await loadSessionsFromSupabase();
          }
        } else {
          // No local data, create first session with welcome message
          await createNewSessionWithWelcome();
        }
      } else {
        // Load sessions from Supabase
        loadSessionsFromSupabase(supabaseSessions);
      }
      
      setMigrationStatus('complete');
      setIsInitialized(true);
    } catch (error) {
      console.error('Error initializing chat data:', error);
      setMigrationStatus('error');
    }
  }, [chatService, createNewSessionWithWelcome, loadSessionsFromSupabase, checkUserStatus]);

  const deleteSession = async (sessionId: string) => {
    try {
      const { error } = await chatService.deleteSession(sessionId);
      
      if (error) {
        console.error('Error deleting session:', error);
        return;
      }

      setSessions(prev => prev.filter(session => session.id !== sessionId));

      if (sessionId === currentSessionId) {
        const remainingSessions = sessions.filter(session => session.id !== sessionId);
        if (remainingSessions.length > 0) {
          await loadSession(remainingSessions[0].id);
        } else {
          await createNewSessionWithWelcome();
        }
      }
    } catch (error) {
      console.error('Error deleting session:', error);
    }
  };

  // Function to ask add department questions
  const askNextAddDepartmentQuestion = async (step: AddDepartmentStep) => {
    let questionText = '';
    let hasChoices = false;
    let hasInlineInput = false;
    
    switch (step) {
      case 'departments':
        questionText = "🎯 **BÖLÜM SEÇİMİ**\n\nTercih listenize eklemek istediğiniz bölümleri yazın (virgülle ayırın):\n\nÖrnek: 'Bilgisayar Mühendisliği, Yazılım Mühendisliği, İktisat'\n\n📚 Hangi bölümleri eklemek istiyorsunuz?";
        hasInlineInput = true;
        break;
      case 'city':
        questionText = "🏙️ **ŞEHİR TERCİHİ**\n\nHangi şehirde okumak istiyorsunuz? Aşağıdan seçin.";
        hasInlineInput = false;
        break;
      case 'scholarships':
        questionText = "💰 **BURS TERCİHLERİ**\n\nHangi burs türlerini kabul ediyorsunuz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      case 'languages':
        questionText = "🌐 **DİL TERCİHLERİ**\n\nHangi dillerde eğitim almak istiyorsunuz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      case 'score_types':
        questionText = "📊 **PUAN TÜRÜ TERCİHLERİ**\n\nHangi puan türlerindeki bölümleri tercih ediyorsunuz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      case 'min_ranking':
        questionText = "📈 **MİNİMUM SIRALAMA**\n\nEn düşük sıralama hangi olsun?\n\nÖrnek: 100, 1000, 5000 vb.\n\n🎯 Minimum sıralama:";
        hasInlineInput = true;
        break;
      case 'max_ranking':
        questionText = "📉 **MAKSİMUM SIRALAMA**\n\nEn yüksek sıralama hangi olsun?\n\nÖrnek: 10000, 50000, 100000 vb.\n\n🎯 Maksimum sıralama:";
        hasInlineInput = true;
        break;
    }

    const questionMessage: QuestionMessage = {
      id: `add-dept-question-${Date.now()}`,
      text: questionText,
      isUser: false,
      timestamp: new Date(),
      hasChoices,
      hasInlineInput,
      questionStep: `add-dept-${step}` as PreferenceStep
    };

    setMessages(prev => [...prev, questionMessage]);
  };

  // Function to ask the next question based on step
  const askNextQuestion = async (step: PreferenceStep) => {
    let questionText = '';
    let hasChoices = false;
    let hasInlineInput = false;
    
    switch (step) {
      case 'score_types':
        questionText = "🎯 **TEMEL BİLGİLER**\n\n📚 Hangi puan türlerinde sınava girdiniz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      case 'rankings':
        const currentScoreType = selectedScoreTypes[currentRankingStep];
        questionText = `📊 **${currentScoreType} PUAN TÜRÜ**\n\n${currentScoreType} puan türündeki sıralamanız nedir?`;
        hasInlineInput = true;
        break;
      case 'departments':
        const currentScoreTypeForDept = selectedScoreTypes[currentDepartmentStep];
        questionText = `🎯 **${currentScoreTypeForDept} BÖLÜM TERCİHLERİ**\n\n${currentScoreTypeForDept} puan türünde en çok istediğiniz bölümleri yazın (virgülle ayırın):\n\nÖrnek: 'Bilgisayar Mühendisliği, Yazılım Mühendisliği, Yapay Zeka Mühendisliği'\n\n🥇 ${currentScoreTypeForDept} için istediğiniz bölümler hangileri?`;
        hasInlineInput = true;
        break;
      case 'career':
        const currentScoreTypeForCareer = selectedScoreTypes[currentCareerStep];
        questionText = `💼 **${currentScoreTypeForCareer} KARİYER HEDEFİ**\n\n${currentScoreTypeForCareer} puan türü için hangi alanda çalışmak istiyorsunuz? (Bu adımı atlayabilirsiniz)\n\nÖrnek: 'Yazılım geliştirme, yapay zeka'\n\n🎯 ${currentScoreTypeForCareer} için kariyer hedefiniz? (Boş bırakabilirsiniz)`;
        hasInlineInput = true;
        break;
      case 'university_type':
        questionText = "🏛️ **ÜNİVERSİTE TÜRÜ**\n\nHangi tür üniversiteleri tercih ediyorsunuz?";
        hasChoices = true;
        break;
      case 'scholarship':
        questionText = "💰 **BURS TÜRÜ TERCİHLERİ**\n\nHangi burs türlerini tercih ediyorsunuz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      case 'cities':
        questionText = "🌍 **İL TERCİHLERİ**\n\n🏙️ Tercih ettiğiniz illeri arayıp seçin (boş bırakabilirsiniz).";
        hasInlineInput = false;
        break;
      case 'languages':
        questionText = "🌐 **ÖĞRETİM DİLİ TERCİHLERİ**\n\nHangi dillerde eğitim almak istiyorsunuz? (Birden fazla seçebilirsiniz)";
        hasChoices = true;
        break;
      default:
        return;
    }

    const questionMessage: QuestionMessage = {
      id: `question-${Date.now()}`,
      text: questionText,
      isUser: false,
      timestamp: new Date(),
      hasChoices,
      hasInlineInput,
      questionStep: step
    };

    setMessages(prev => [...prev, questionMessage]);
  };

  // Function to handle multiple choice selection
  const handleMultipleChoiceSelection = async (step: PreferenceStep | AddDepartmentStep, choice: string, choiceText: string) => {
    if (step === 'score_types') {
      if (choice === 'COMPLETE') {
        if (selectedScoreTypes.length === 0) {
          // Show error if no score types selected
          const errorMessage: Message = {
            id: `error-${Date.now()}`,
            text: "❌ Lütfen en az bir puan türü seçin!",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
        
        // Create user message showing selected score types
        const selectedTypesText = selectedScoreTypes.join(', ');
        const userMessage: Message = {
          id: `user-score-types-${Date.now()}`,
          text: `Seçilen puan türleri: ${selectedTypesText}`,
          isUser: true,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, userMessage]);
        
        // Move to rankings step
        setCurrentRankingStep(0);
        await askNextQuestion('rankings');
        setPreferenceStep('rankings');
        return;
      }
      
      // Toggle score type selection
      if (selectedScoreTypes.includes(choice)) {
        setSelectedScoreTypes(prev => prev.filter(type => type !== choice));
      } else {
        setSelectedScoreTypes(prev => [...prev, choice]);
      }
      
      // Don't proceed to next step yet - user needs to click "Complete Selection"
      return;
    }
    
    if (step === 'scholarship') {
      if (choice === 'COMPLETE') {
        if (selectedScholarshipTypes.length === 0) {
          const errorMessage: Message = {
            id: `error-${Date.now()}`,
            text: "❌ Lütfen en az bir burs türü seçin!",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
        // For private or both, require at least one non-'ücretsiz' selection
        if (preferenceData.university_type === 'Özel' || preferenceData.university_type === 'Her İkisi') {
          const nonFree = selectedScholarshipTypes.filter(s => s !== 'ücretsiz');
          if (nonFree.length === 0) {
            const errorMessage: Message = {
              id: `error-${Date.now()}`,
              text: "❌ Lütfen 'Ücretsiz' dışında en az bir burs türü seçin!",
              isUser: false,
              timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMessage]);
            return;
          }
        }
        // For 'Her İkisi' include 'ücretsiz'; for 'Özel' do not force include
        const mustIncludeFree = preferenceData.university_type === 'Her İkisi';
        const normalizedSelections = mustIncludeFree
          ? Array.from(new Set(['ücretsiz', ...selectedScholarshipTypes]))
          : selectedScholarshipTypes;
        setSelectedScholarshipTypes(normalizedSelections);

        const selectedText = normalizedSelections.join(', ');
        const displayText = `Seçilen burs türleri: ${selectedText}`;
        
        // Move to next step (handlePreferenceResponse will create the user message)
        await handlePreferenceResponse(normalizedSelections.join(','), displayText);
        return;
      }
      
      // Toggle scholarship type selection
      const lockFree = preferenceData.university_type === 'Her İkisi';
      if (choice === 'ücretsiz' && lockFree) {
        // Prevent unselecting 'ücretsiz'
        return;
      }
      if (selectedScholarshipTypes.includes(choice)) {
        const next = selectedScholarshipTypes.filter(type => type !== choice);
        setSelectedScholarshipTypes(lockFree ? Array.from(new Set(['ücretsiz', ...next])) : next);
      } else {
        const next = [...selectedScholarshipTypes, choice];
        setSelectedScholarshipTypes(lockFree ? Array.from(new Set(['ücretsiz', ...next])) : next);
      }
      return;
    }
    
    if (step === 'languages') {
      if (choice === 'COMPLETE') {
        const selectedText = selectedLanguages.length > 0 ? selectedLanguages.join(', ') : '';
        const displayText = selectedLanguages.length > 0 ? `Seçilen diller: ${selectedText}` : '(Atlandı)';
        
        // Move to next step (handlePreferenceResponse will create the user message)
        await handlePreferenceResponse(selectedText, displayText);
        return;
      }
      
      // Toggle language selection
      if (selectedLanguages.includes(choice)) {
        setSelectedLanguages(prev => prev.filter(lang => lang !== choice));
      } else {
        setSelectedLanguages(prev => [...prev, choice]);
      }
      return;
    }

    // Add department form multiple choice handling
    if (step === 'add-dept-scholarships') {
      if (choice === 'COMPLETE') {
        if (selectedAddDeptScholarships.length === 0) {
          const errorMessage: Message = {
            id: `error-${Date.now()}`,
            text: "❌ Lütfen en az bir burs türü seçin!",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
        
        const selectedText = selectedAddDeptScholarships.join(', ');
        await handleAddDepartmentMultipleChoice('scholarships' as AddDepartmentStep, selectedAddDeptScholarships, `Seçilen burs türleri: ${selectedText}`);
        return;
      }
      
      // Toggle scholarship selection
      if (selectedAddDeptScholarships.includes(choice)) {
        setSelectedAddDeptScholarships(prev => prev.filter(type => type !== choice));
      } else {
        setSelectedAddDeptScholarships(prev => [...prev, choice]);
      }
      return;
    }

    if (step === 'add-dept-languages') {
      if (choice === 'COMPLETE') {
        if (selectedAddDeptLanguages.length === 0) {
          const errorMessage: Message = {
            id: `error-${Date.now()}`,
            text: "❌ Lütfen en az bir dil seçin!",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
        
        const selectedText = selectedAddDeptLanguages.join(', ');
        await handleAddDepartmentMultipleChoice('languages' as AddDepartmentStep, selectedAddDeptLanguages, `Seçilen diller: ${selectedText}`);
        return;
      }
      
      // Toggle language selection
      if (selectedAddDeptLanguages.includes(choice)) {
        setSelectedAddDeptLanguages(prev => prev.filter(lang => lang !== choice));
      } else {
        setSelectedAddDeptLanguages(prev => [...prev, choice]);
      }
      return;
    }

    if (step === 'add-dept-score_types') {
      if (choice === 'COMPLETE') {
        if (selectedAddDeptScoreTypes.length === 0) {
          const errorMessage: Message = {
            id: `error-${Date.now()}`,
            text: "❌ Lütfen en az bir puan türü seçin!",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
          return;
        }
        
        const selectedText = selectedAddDeptScoreTypes.join(', ');
        await handleAddDepartmentMultipleChoice('score_types' as AddDepartmentStep, selectedAddDeptScoreTypes, `Seçilen puan türleri: ${selectedText}`);
        return;
      }
      
      // Toggle score type selection
      if (selectedAddDeptScoreTypes.includes(choice)) {
        setSelectedAddDeptScoreTypes(prev => prev.filter(type => type !== choice));
      } else {
        setSelectedAddDeptScoreTypes(prev => [...prev, choice]);
      }
      return;
    }
    
    // For other steps, use normal flow
    await handlePreferenceResponse(choice, choiceText);
  };

  // Multiple Choice Buttons Component
  const MultipleChoiceButtons = ({ step }: { step: PreferenceStep | AddDepartmentStep }) => {
    const getChoices = () => {
      switch (step) {
        case 'score_types':
          return [
            { value: 'SAY', text: 'SAY' },
            { value: 'EA', text: 'EA' },
            { value: 'SÖZ', text: 'SÖZ' },
            { value: 'DİL', text: 'DİL' },
            { value: 'TYT', text: 'TYT' },
            { value: 'ÖZEL YETENEK', text: 'ÖZEL YETENEK' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        case 'university_type':
          return [
            { value: '1', text: 'Sadece Devlet Üniversiteleri' },
            { value: '2', text: 'Sadece Özel Üniversiteler' },
            { value: '3', text: 'Her ikisi (Devlet + Özel)' }
          ];
        case 'scholarship':
          // If only private is chosen, do NOT include 'ücretsiz' option at all
          if (preferenceData.university_type === 'Özel') {
            return [
              { value: 'burslu', text: 'Burslu' },
              { value: '%50 indirimli', text: '%50 İndirimli' },
              { value: '%25 indirimli', text: '%25 İndirimli' },
              { value: 'ücretli', text: 'Ücretli' },
              { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
            ];
          }
          // For 'Her İkisi', include 'ücretsiz' and mark as (Devlet)
          const lockFree = preferenceData.university_type === 'Her İkisi';
          return [
            { value: 'ücretsiz', text: lockFree ? 'Ücretsiz (Devlet)' : 'Ücretsiz' },
            { value: 'burslu', text: 'Burslu' },
            { value: '%50 indirimli', text: '%50 İndirimli' },
            { value: '%25 indirimli', text: '%25 İndirimli' },
            { value: 'ücretli', text: 'Ücretli' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        case 'languages':
          return [
            { value: 'Türkçe', text: 'Türkçe' },
            { value: 'İngilizce', text: 'İngilizce' },
            { value: 'Almanca', text: 'Almanca' },
            { value: 'Fransızca', text: 'Fransızca' },
            { value: 'Arapça', text: 'Arapça' },
            { value: 'Rusça', text: 'Rusça' },
            { value: 'İspanyolca', text: 'İspanyolca' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        // Add department form choices
        case 'add-dept-scholarships':
          return [
            { value: 'Ücretsiz', text: 'Ücretsiz' },
            { value: 'Burslu', text: 'Burslu' },
            { value: '%50 indirimli', text: '%50 İndirimli' },
            { value: '%25 indirimli', text: '%25 İndirimli' },
            { value: 'Ücretli', text: 'Ücretli' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        case 'add-dept-languages':
          return [
            { value: 'Türkçe', text: 'Türkçe' },
            { value: 'İngilizce', text: 'İngilizce' },
            { value: 'Almanca', text: 'Almanca' },
            { value: 'Fransızca', text: 'Fransızca' },
            { value: 'Arapça', text: 'Arapça' },
            { value: 'Rusça', text: 'Rusça' },
            { value: 'İspanyolca', text: 'İspanyolca' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        case 'add-dept-score_types':
          return [
            { value: 'SAY', text: 'SAY' },
            { value: 'EA', text: 'EA' },
            { value: 'SÖZ', text: 'SÖZ' },
            { value: 'DİL', text: 'DİL' },
            { value: 'TYT', text: 'TYT' },
            { value: 'ÖZEL YETENEK', text: 'ÖZEL YETENEK' },
            { value: 'COMPLETE', text: '✅ Seçimi Tamamla' }
          ];
        default:
          return [];
      }
    };

    const choices = getChoices();
    if (choices.length === 0) return null;

    const isLanguageGrid = step === 'languages' || step === 'add-dept-languages';
    return (
      <div className={`mt-4 ${isLanguageGrid ? 'grid grid-cols-1 sm:grid-cols-2 gap-2' : 'space-y-2'}`}>
        {choices.map((choice, index) => {
          // Check which type of selection this is
          const isScoreTypeSelected = step === 'score_types' && choice.value !== 'COMPLETE' && selectedScoreTypes.includes(choice.value);
          const isScholarshipSelected = step === 'scholarship' && choice.value !== 'COMPLETE' && selectedScholarshipTypes.includes(choice.value);
          const isLanguageSelected = step === 'languages' && choice.value !== 'COMPLETE' && selectedLanguages.includes(choice.value);
          
          // Add department form selections
          const isAddDeptScholarshipSelected = step === 'add-dept-scholarships' && choice.value !== 'COMPLETE' && selectedAddDeptScholarships.includes(choice.value);
          const isAddDeptLanguageSelected = step === 'add-dept-languages' && choice.value !== 'COMPLETE' && selectedAddDeptLanguages.includes(choice.value);
          const isAddDeptScoreTypeSelected = step === 'add-dept-score_types' && choice.value !== 'COMPLETE' && selectedAddDeptScoreTypes.includes(choice.value);
          
          const isCompleteButton = choice.value === 'COMPLETE';
          const isSelected = isScoreTypeSelected || isScholarshipSelected || isLanguageSelected || 
                           isAddDeptScholarshipSelected || isAddDeptLanguageSelected || isAddDeptScoreTypeSelected;
          
          return (
            <button
              key={index}
              onClick={() => handleMultipleChoiceSelection(step, choice.value, choice.text)}
              className={`cursor-pointer w-full p-3 rounded-xl text-left transition-all duration-300 hover:scale-[1.02] border shadow-sm ${
                isSelected
                  ? isDarkTheme 
                    ? 'bg-blue-600/80 border-blue-500/50 text-white'
                    : 'bg-blue-500/90 border-blue-400 text-white'
                  : isCompleteButton
                    ? isDarkTheme
                      ? 'bg-green-600/80 border-green-500/50 text-white'
                      : 'bg-green-500/90 border-green-400 text-white'
                    : isDarkTheme 
                      ? 'bg-gray-700/60 hover:bg-gray-600/80 border-gray-600/30 text-gray-200 hover:text-white'
                      : 'bg-gray-50 hover:bg-gray-100 border-gray-200 text-gray-800 hover:text-gray-900'
              } ${isLanguageGrid && isCompleteButton ? 'sm:col-span-2' : ''}`}
            >
              <div className="flex items-center space-x-3">
                <div className={`p-1.5 rounded-lg ${
                  isSelected || isCompleteButton
                    ? 'bg-white/20'
                    : isDarkTheme ? 'bg-gray-600/50' : 'bg-gray-200/70'
                }`}>
                  <div className={`w-2 h-2 rounded-full ${
                    isSelected
                      ? 'bg-white'
                      : isCompleteButton
                        ? 'bg-white'
                        : isDarkTheme ? 'bg-gray-300' : 'bg-gray-600'
                  }`}></div>
                </div>
                <span className="font-medium text-sm">
                  {isSelected ? `✅ ${choice.text}` : choice.text}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  // Function to handle department dropdown selection
  const handleDepartmentDropdownSelect = async (departments: string[]) => {
    if (departments.length === 0) return;

    // Create user message showing selected departments
    const userMessage: Message = {
      id: `add-dept-user-${Date.now()}`,
      text: departments.join(', '),
      isUser: true,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setSelectedDepartments(departments);

    // Mark this question as answered
    setAnsweredQuestions(prev => new Set([...prev, 'add-dept-departments']));

    // Update add department data
    const newAddDepartmentData = { ...addDepartmentData };
    newAddDepartmentData.departments = departments;
    setAddDepartmentData(newAddDepartmentData);

    // Move to next step
    await askNextAddDepartmentQuestion('city');
    setAddDepartmentStep('city');
  };

  // Use DepartmentDropdown for preference intake (create_list) departments step
  const handlePreferenceDepartmentDropdownSelect = async (departments: string[], questionStep?: PreferenceStep) => {
    if (departments.length === 0) return;
    // Mark the specific question as answered to hide the dropdown for this message
    if (questionStep) {
      setAnsweredQuestions(prev => {
        const next = new Set(prev);
        next.add(questionStep);
        return next;
      });
    }
    // Reuse existing preference handler to keep flow/summary consistent
    await handlePreferenceResponse(departments.join(', '), departments.join(', '));
    // Reset local selection for next score type iteration
    setSelectedDepartments([]);
  };

  // City dropdown handlers
  const handlePreferenceCityDropdownConfirm = async (cities: string[], questionStep?: PreferenceStep) => {
    // Allow empty cities (skip)
    if (questionStep) {
      setAnsweredQuestions(prev => {
        const next = new Set(prev);
        next.add(questionStep);
        return next;
      });
    }
    const cityText = cities && cities.length > 0 ? cities.join(', ') : '';
    const displayText = cities && cities.length > 0 ? `Seçilen iller: ${cityText}` : '(Atlandı)';
    await handlePreferenceResponse(cityText, displayText);
    setSelectedCities([]);
  };

  const handleAddDeptCityDropdownConfirm = async (cities: string[]) => {
    const chosenCity = cities[0] || '';
    if (!chosenCity) return;
    setAnsweredQuestions(prev => new Set(prev).add('add-dept-city'));
    await handleAddDepartmentResponse(chosenCity, chosenCity);
    setSelectedCities([]);
  };

  // Function to handle add department form responses
  const handleAddDepartmentResponse = async (response: string, displayText?: string) => {
    if (!response.trim()) return;

    // Create user message with display text if provided, otherwise use response
    const userMessage: Message = {
      id: `add-dept-user-${Date.now()}`,
      text: displayText || response.trim(),
      isUser: true,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputText('');

    // Process response based on current step
    const newAddDepartmentData = { ...addDepartmentData };
    let nextStep: AddDepartmentStep | null = null;

    switch (addDepartmentStep) {
      case 'departments':
        // This case is now handled by handleDepartmentDropdownSelect
        break;
      case 'city':
        newAddDepartmentData.city = response.trim();
        nextStep = 'scholarships';
        break;
      case 'scholarships':
        // This will be handled by handleAddDepartmentMultipleChoice
        break;
      case 'languages':
        // This will be handled by handleAddDepartmentMultipleChoice
        break;
      case 'score_types':
        // This will be handled by handleAddDepartmentMultipleChoice
        break;
      case 'min_ranking':
        newAddDepartmentData.min_ranking = parseInt(response.trim()) || 1;
        nextStep = 'max_ranking';
        break;
      case 'max_ranking':
        newAddDepartmentData.max_ranking = parseInt(response.trim()) || 500000;
        nextStep = 'complete';
        break;
    }

    // Update the data
    setAddDepartmentData(newAddDepartmentData);

    // Move to next step or complete
    if (nextStep === 'complete') {
      await completeAddDepartmentForm(newAddDepartmentData);
    } else if (nextStep) {
      setAddDepartmentStep(nextStep);
      setTimeout(() => {
        askNextAddDepartmentQuestion(nextStep!);
      }, 500);
    }
  };

  // Function to handle add department multiple choice selections
  const handleAddDepartmentMultipleChoice = async (step: AddDepartmentStep, selections: string[], displayText: string) => {
    // Create user message
    const userMessage: Message = {
      id: `add-dept-multi-${Date.now()}`,
      text: displayText,
      isUser: true,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);

    // Update data based on step
    const newAddDepartmentData = { ...addDepartmentData };
    let nextStep: AddDepartmentStep | null = null;

    switch (step) {
      case 'scholarships':
        newAddDepartmentData.scholarships = selections;
        nextStep = 'languages';
        break;
      case 'languages':
        newAddDepartmentData.languages = selections;
        nextStep = 'score_types';
        break;
      case 'score_types':
        newAddDepartmentData.score_types = selections;
        nextStep = 'min_ranking';
        break;
    }

    setAddDepartmentData(newAddDepartmentData);

    if (nextStep) {
      setAddDepartmentStep(nextStep);
      setTimeout(() => {
        askNextAddDepartmentQuestion(nextStep!);
      }, 500);
    }
  };

  // Function to complete add department form and send to API
  const completeAddDepartmentForm = async (formData: AddDepartmentData) => {
    try {
      // Show completion message
      const completionMessage: Message = {
        id: `add-dept-complete-${Date.now()}`,
        text: `✅ **Form Tamamlandı!**\n\n🔍 AI sistem size uygun bölümleri arıyor...\n\n⏳ Lütfen bekleyin...`,
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, completionMessage]);

      // Start AI thinking animation
      setTypingMessage("AI yeni bölümler arıyor");
      setIsTyping(true);

      // Prepare data for API
      const queryData = JSON.stringify(formData);

      // Call RunPod API with choice 2
      const { aiMessage, error } = await chatService.sendMessage(
        currentSessionId,
        queryData, // Send the form data as JSON string
        [...messages, completionMessage], // Include conversation
        'add_department' // This maps to choice "2"
      );

      setIsTyping(false);

      if (error) {
        console.error('Error calling add department API:', error);
        const errorMessage: Message = {
          id: `add-dept-error-${Date.now()}`,
          text: "Bölüm ekleme işlemi sırasında bir hata oluştu. Lütfen tekrar deneyin.",
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorMessage]);
      } else if (aiMessage) {
        
        try {
          // Parse the JSON response from RunPod
          const responseJson = JSON.parse(aiMessage.text);
          
          if (Array.isArray(responseJson) && responseJson.length > 0) {
            // Transform RunPod format to our Recommendation interface
            const newRecommendations = responseJson.map((item: APIRecommendation, index: number) => ({
              id: Date.now() + index, // Generate unique numeric ID
              city: item["İl"] || '',
              faculty: item["Fakülte Adı"] || '',
              ranking: typeof item["Sıralama"] === 'string' ? parseInt(item["Sıralama"].replace(/\./g, '')) : (typeof item["Sıralama"] === 'number' ? item["Sıralama"] : 0),
              language: item["Öğretim Dili"] || '',
              min_score: item["Taban Puanı"] || '0',
              department: item["Bölüm Adı"] || '',
              university: item["Üniversite Adı"] || '',
              scholarship_type: item["Burs Türü"] || '',
              score_type: item["Puan Türü"] || '',
              university_type: item["Üniversite Türü"] || '',
              category: 'Yeni Eklenen' // Default category for added departments
            }));


            // Get existing recommendations first
            const { recommendations: existingRecommendations, error: fetchError } = await chatDatabase.getUserRecommendations();
            
            if (fetchError) {
              console.error('Error fetching existing recommendations:', fetchError);
            }

            // Ensure recommendations have correct types
            const normalizeRecommendation = (rec: Partial<Recommendation>): Recommendation => ({
              id: typeof rec.id === 'string' ? parseInt(rec.id, 10) : rec.id,
              university: String(rec.university),
              department: String(rec.department),
              faculty: String(rec.faculty),
              city: String(rec.city),
              ranking: Number(rec.ranking),
              score_type: String(rec.score_type),
              min_score: String(rec.min_score),
              language: String(rec.language),
              scholarship_type: String(rec.scholarship_type),
              university_type: String(rec.university_type),
              category: String(rec.category),
              custom_order: rec.custom_order ? Number(rec.custom_order) : undefined
            });

            // Combine existing and new recommendations
            const existingRecs = (existingRecommendations || []).map(normalizeRecommendation);
            const normalizedNewRecs = newRecommendations.map(normalizeRecommendation);
            const combinedRecommendations = [...existingRecs, ...normalizedNewRecs];

            // Save combined list to Supabase
            const { success: recSuccess, error: recError } = await chatDatabase.saveUserRecommendations(combinedRecommendations);
            
            if (recSuccess) {
              // Save add department completion as QA pair
              // Use a more robust pairIndex calculation to avoid duplicates
              const { data: existingPairs } = await chatDatabase.getSessionQAPairs(currentSessionId);
              const pairIndex = existingPairs ? existingPairs.length : Math.floor(messages.length / 2);
              
              const { error: qaError } = await chatService.createAddDepartmentQAPair(
                currentSessionId,
                formData,
                newRecommendations.length,
                pairIndex
              );
              
              if (qaError) {
                console.error('Error saving add department QA pair:', qaError);
                // Don't fail the whole operation if QA pair save fails
              }
              
              // Update user status to ensure they have recommendations
              setHasExistingRecommendations(true);
              
              // Don't show the raw AI response, show user-friendly message instead
              const successMessage: Message = {
                id: `add-dept-success-${Date.now()}`,
                text: `🎉 **${newRecommendations.length} yeni bölüm tercih listenize eklendi!**\n\n🔍 **Güncellenmiş listenizi sol panelde görebilirsiniz.**\n\n✨ Tercih listeniz hakkında konuşmaya devam edebilir veya daha fazla bölüm ekleyebilirsiniz.`,
                isUser: false,
                timestamp: new Date()
              };
              setMessages(prev => [...prev, successMessage]);

                            // Auto-refresh the recommendations panel to show updated list
              // Force refresh the panel data and open if not already open
              setRecommendationsPanelRefresh(prev => prev + 1);
              setTimeout(() => {
                setIsRecommendationsSidebarOpen(true);
              }, 500);

              // Present choice flow again for next actions
              setTimeout(() => {
                presentChoiceFlow();
              }, 2000);
            } else {
              console.error('Error saving add department recommendations:', recError);
              // Show the AI response since saving failed
              setMessages(prev => [...prev, aiMessage]);
              
              const errorMessage: Message = {
                id: `add-dept-save-error-${Date.now()}`,
                text: "❌ Yeni bölümler alındı ancak kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.",
                isUser: false,
                timestamp: new Date()
              };
              setMessages(prev => [...prev, errorMessage]);
            }
          } else {
            // No recommendations in response or wrong format
            const noRecMessage: Message = {
              id: `add-dept-no-rec-${Date.now()}`,
              text: "❌ Belirtilen kriterlere uygun bölüm bulunamadı. Lütfen farklı kriterler deneyin.",
              isUser: false,
              timestamp: new Date()
            };
            setMessages(prev => [...prev, noRecMessage]);
          }
        } catch (parseError) {
          console.error('Error parsing add department response:', parseError);
          
          // If parsing fails, show the raw response and an error message
          setMessages(prev => [...prev, aiMessage]);
          
          const parseErrorMessage: Message = {
            id: `add-dept-parse-error-${Date.now()}`,
            text: "⚠️ Yeni bölümler alındı ancak format hatası oluştu. Yanıt yukarıda görüntülendi.",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, parseErrorMessage]);
        }
      }

    } catch (error) {
      console.error('Unexpected error in add department form:', error);
      setIsTyping(false);
      const errorMessage: Message = {
        id: `add-dept-unexpected-${Date.now()}`,
        text: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.",
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  };

  // Function to handle preference responses
  const handlePreferenceResponse = async (response: string, displayText?: string) => {
    // Allow empty responses for optional steps like career, cities, and languages
    if (!response.trim() && !['career', 'cities', 'languages'].includes(preferenceStep)) return;

    // Mark current step as answered
    setAnsweredQuestions(prev => new Set(prev).add(preferenceStep));

    // Create user message with display text if provided, otherwise use response
    // For empty responses on optional steps, show a skip message
    const isOptionalStep = ['career', 'cities', 'languages'].includes(preferenceStep);
    const messageText = displayText || response.trim() || (isOptionalStep ? '(Atlandı)' : '');
    if (messageText) {
      const userMessage: Message = {
        id: `pref-user-${Date.now()}`,
        text: messageText,
        isUser: true,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, userMessage]);
    }
    setInputText('');

    // Process response based on current step (use actual response value, not display text)
    const newPreferenceData = { ...preferenceData };
    let nextStep: PreferenceStep | null = null;

    switch (preferenceStep) {
      case 'rankings':
        // Handle ranking input for current score type
        const currentScoreType = selectedScoreTypes[currentRankingStep];
        if (!newPreferenceData.score_type_rankings) {
          newPreferenceData.score_type_rankings = {};
        }
        newPreferenceData.score_type_rankings[currentScoreType] = parseInt(response.trim());
        
        // Check if we need to ask for more rankings
        if (currentRankingStep < selectedScoreTypes.length - 1) {
          const nextRankingStep = currentRankingStep + 1;
          setCurrentRankingStep(nextRankingStep);
          
          // Ask the question immediately with the correct step value
          setTimeout(() => {
            const nextScoreType = selectedScoreTypes[nextRankingStep];
            const questionText = `📊 **${nextScoreType} PUAN TÜRÜ**\n\n${nextScoreType} puan türündeki sıralamanız nedir?`;
            const questionMessage: QuestionMessage = {
              id: `question-${Date.now()}`,
              text: questionText,
              isUser: false,
              timestamp: new Date(),
              hasInlineInput: true,
              questionStep: `rankings-${nextScoreType}` as PreferenceStep
            };
            setMessages(prev => [...prev, questionMessage]);
          }, 500);
          
          // Stay on rankings step and don't trigger normal flow
          setPreferenceStep('rankings');
          nextStep = null;
        } else {
          // All rankings collected, move to departments
          newPreferenceData.score_types = selectedScoreTypes;
          setCurrentDepartmentStep(0);
          nextStep = 'departments';
        }
        break;
      case 'departments':
        // Handle departments for current score type
        const currentScoreTypeForDept = selectedScoreTypes[currentDepartmentStep];
        if (!newPreferenceData.score_type_departments) {
          newPreferenceData.score_type_departments = {};
        }
        newPreferenceData.score_type_departments[currentScoreTypeForDept] = response.split(',').map(dept => dept.trim()).filter(dept => dept);
        
        // Check if we need to ask for more departments
        if (currentDepartmentStep < selectedScoreTypes.length - 1) {
          const nextDepartmentStep = currentDepartmentStep + 1;
          setCurrentDepartmentStep(nextDepartmentStep);
          
          // Ask the question immediately with the correct step value
          setTimeout(() => {
            const nextScoreType = selectedScoreTypes[nextDepartmentStep];
            const questionText = `🎯 **${nextScoreType} BÖLÜM TERCİHLERİ**\n\n${nextScoreType} puan türünde en çok istediğiniz bölümleri yazın (virgülle ayırın):\n\nÖrnek: 'Bilgisayar Mühendisliği, Yazılım Mühendisliği, Yapay Zeka Mühendisliği'\n\n🥇 ${nextScoreType} için istediğiniz bölümler hangileri?`;
            const questionMessage: QuestionMessage = {
              id: `question-${Date.now()}`,
              text: questionText,
              isUser: false,
              timestamp: new Date(),
              hasInlineInput: true,
              questionStep: `departments-${nextScoreType}` as PreferenceStep
            };
            setMessages(prev => [...prev, questionMessage]);
          }, 500);
          
          // Stay on departments step and don't trigger normal flow
          setPreferenceStep('departments');
          nextStep = null;
        } else {
          // All departments collected, move to career
          setCurrentCareerStep(0);
          nextStep = 'career';
        }
        break;
      case 'career':
        // Handle career for current score type
        const currentScoreTypeForCareer = selectedScoreTypes[currentCareerStep];
        if (!newPreferenceData.score_type_careers) {
          newPreferenceData.score_type_careers = {};
        }
        // Only save career if user provided one (not empty)
        if (response.trim()) {
          newPreferenceData.score_type_careers[currentScoreTypeForCareer] = response.trim();
        }
        
        // Check if we need to ask for more careers
        if (currentCareerStep < selectedScoreTypes.length - 1) {
          const nextCareerStep = currentCareerStep + 1;
          setCurrentCareerStep(nextCareerStep);
          
          // Ask the question immediately with the correct step value
          setTimeout(() => {
            const nextScoreType = selectedScoreTypes[nextCareerStep];
            const questionText = `💼 **${nextScoreType} KARİYER HEDEFİ**\n\n${nextScoreType} puan türü için hangi alanda çalışmak istiyorsunuz? (Bu adımı atlayabilirsiniz)\n\nÖrnek: 'Yazılım geliştirme, yapay zeka'\n\n🎯 ${nextScoreType} için kariyer hedefiniz? (Boş bırakabilirsiniz)`;
            const questionMessage: QuestionMessage = {
              id: `question-${Date.now()}`,
              text: questionText,
              isUser: false,
              timestamp: new Date(),
              hasInlineInput: true,
              questionStep: `career-${nextScoreType}` as PreferenceStep
            };
            setMessages(prev => [...prev, questionMessage]);
          }, 500);
          
          // Stay on career step and don't trigger normal flow
          setPreferenceStep('career');
          nextStep = null;
        } else {
          // All careers collected, move to university type
          nextStep = 'university_type';
        }
        break;
      case 'university_type':
        const uniChoice = response.trim();
        if (uniChoice === "1") {
          newPreferenceData.university_type = "Devlet";
          // Skip scholarship step for public universities; force 'ücretsiz'
          newPreferenceData.scholarship_types = ['ücretsiz'];
          setSelectedScholarshipTypes(['ücretsiz']);
          nextStep = 'cities';
          break;
        } else if (uniChoice === "2") {
          newPreferenceData.university_type = "Özel";
          // Ensure 'ücretsiz' is not preselected for private
          setSelectedScholarshipTypes(prev => prev.filter(s => s !== 'ücretsiz'));
          newPreferenceData.scholarship_types = (newPreferenceData.scholarship_types || []).filter(s => s !== 'ücretsiz');
        } else {
          newPreferenceData.university_type = "Her İkisi";
          // Preselect 'ücretsiz' alongside others for mixed
          setSelectedScholarshipTypes(prev => prev.includes('ücretsiz') ? prev : ['ücretsiz', ...prev]);
          newPreferenceData.scholarship_types = Array.from(new Set(['ücretsiz', ...(newPreferenceData.scholarship_types || [])]));
        }
        nextStep = 'scholarship';
        break;
      case 'scholarship':
        // Scholarship types are handled in handleMultipleChoiceSelection
        // response should be comma-separated selected types
        newPreferenceData.scholarship_types = response.split(',').map(s => s.trim()).filter(s => s);
        nextStep = 'cities';
        break;
      case 'cities':
        newPreferenceData.cities = response.trim() ? response.split(',').map(city => city.trim()).filter(city => city) : [];
        nextStep = 'languages';
        break;
      case 'languages':
        // Languages are handled in handleMultipleChoiceSelection
        // response should be comma-separated selected languages
        newPreferenceData.languages = response.split(',').map(lang => lang.trim()).filter(lang => lang);
        nextStep = 'complete';
        break;
    }

    setPreferenceData(newPreferenceData);

    if (nextStep === 'complete') {
      // Show completion message and send to RunPod
      await completePreferenceCollection(newPreferenceData);
    } else if (nextStep) {
      setPreferenceStep(nextStep);
      setTimeout(() => askNextQuestion(nextStep!), 500);
    }
    // If nextStep is null, we're handling the question generation manually (for multi-step flows)
  };

  // Function to complete preference collection and generate recommendations
  const completePreferenceCollection = async (partialData: Partial<PreferenceData>) => {
    // Ensure all required fields are present with defaults if needed
    const finalData: PreferenceData = {
      score_types: partialData.score_types || [],
      score_type_rankings: partialData.score_type_rankings || {},
      score_type_careers: partialData.score_type_careers || {},
      score_type_departments: partialData.score_type_departments || {},
      university_type: partialData.university_type || '',
      scholarship_types: partialData.scholarship_types || [],
      cities: partialData.cities || [],
      languages: partialData.languages || []
    };
    const summaryMessage: Message = {
      id: `summary-${Date.now()}`,
      text: `✅ **Tercih bilgileriniz toplandı!**\n\n📊 **Özet:**\n• Puan Türleri: ${finalData.score_types?.join(', ')}\n• Sıralamalar: ${finalData.score_type_rankings ? Object.entries(finalData.score_type_rankings).map(([type, rank]) => `${type}: ${rank.toLocaleString()}`).join(', ') : ''}\n• Bölümler: ${finalData.score_type_departments ? Object.entries(finalData.score_type_departments).map(([type, depts]) => `${type}: ${depts.join(', ')}`).join(' | ') : ''}\n• Kariyer Hedefleri: ${finalData.score_type_careers ? Object.entries(finalData.score_type_careers).map(([type, career]) => `${type}: ${career}`).join(' | ') : 'Belirtilmedi'}\n• Üniversite Türü: ${finalData.university_type}\n• Burs Türleri: ${finalData.scholarship_types?.join(', ')}\n${finalData.cities?.length ? `• İller: ${finalData.cities.join(', ')}\n` : ''}• Diller: ${finalData.languages?.join(', ')}\n\n🤖 AI tercih listesi hazırlanıyor...`,
      isUser: false,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, summaryMessage]);
    
    try {
      // Save preferences to database
      const { success, error } = await chatDatabase.saveUserPreferences(finalData);
      
      if (error) {
        console.error('Error saving preferences:', error);
        const errorMessage: Message = {
          id: `error-${Date.now()}`,
          text: "Tercihleriniz kaydedilirken bir hata oluştu. Lütfen tekrar deneyin.",
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorMessage]);
        return;
      }

      if (success) {
        // Update user preference status
        setHasExistingPreferences(true);
        
        // Save user preferences as QA pair
        const { data: existingPairs } = await chatDatabase.getSessionQAPairs(currentSessionId);
        const pairIndex = existingPairs ? existingPairs.length : Math.floor(messages.length / 2);
        
        if (currentSessionId) {
          await chatService.createPreferenceQAPair(
            currentSessionId,
            finalData,
            pairIndex
          );
        }
        
        // Prepare session for recommendation creation
        let sessionIdToUse = currentSessionId;
        
        if (!sessionIdToUse) {
          console.error('No current session ID available for recommendation creation');
          // Create a new session if we don't have one
          const { session, error: sessionError } = await chatService.createNewSession('Tercih Listesi');
          if (sessionError || !session) {
            console.error('Failed to create session for recommendation creation:', sessionError);
          } else {
            sessionIdToUse = session.id;
            setCurrentSessionId(session.id);
          }
        }
        
        const processingMessage: Message = {
          id: `processing-${Date.now()}`,
          text: "🔄 Tercihleriniz kaydedildi! AI rehberim sizin için en uygun üniversite ve bölümleri analiz ediyor...\n\n⏱️ Bu işlem 30-60 saniye sürebilir. Lütfen bekleyin.",
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, processingMessage]);

        // Set API mode to create_list and call RunPod API to generate recommendations
        setCurrentApiMode('create_list');
        setTypingMessage("AI tercih listesi oluşturuyor");
        setIsTyping(true);
        
        try {
          
          if (!sessionIdToUse) {
            console.error('No current session ID available for RunPod API call');
            const errorMessage: Message = {
              id: `session-error-${Date.now()}`,
              text: "Oturum hatası: Tercih listesi oluşturulamadı. Lütfen sayfayı yenileyin ve tekrar deneyin.",
              isUser: false,
              timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMessage]);
            setIsTyping(false);
            return;
          }
          
          // Call RunPod API with choice 1 to create recommendation list from preferences
          const { aiMessage, error } = await chatService.sendMessage(
            sessionIdToUse,
            "Tercih listesi oluştur", // This will be sent as query with choice "1"
            messages, // Current conversation messages
            'create_list' // This sets choice to "1" in the API call
          );

          if (error) {
            console.error('Error creating recommendation list from preferences:', error);
            const errorMessage: Message = {
              id: `pref-error-${Date.now()}`,
              text: "Tercih listesi oluşturulurken bir hata oluştu. Lütfen tekrar deneyin.",
              isUser: false,
              timestamp: new Date()
            };
            setMessages(prev => [...prev, errorMessage]);
          } else if (aiMessage) {
            // Use the shared recommendation response handler
            await handleRecommendationResponse(aiMessage);
          }
        } catch (error) {
          console.error('Unexpected error creating recommendation list from preferences:', error);
          const errorMessage: Message = {
            id: `pref-unexpected-${Date.now()}`,
            text: "Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, errorMessage]);
        } finally {
          setIsTyping(false);
        }
      }
    } catch (error) {
      console.error('Error saving preferences:', error);
    }
    
    // Switch back to regular mode for follow-up questions
    setChatMode('regular');
    setPreferenceStep('score_types'); // Reset for next time
  };

  // Function to render text with markdown-style bold formatting
  const renderFormattedText = (text: string) => {
    const parts = text.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, index) => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const boldText = part.slice(2, -2);
        return <strong key={index} className="font-bold">{boldText}</strong>;
      }
      return part;
    });
  };

  // Inline Input Component
  const InlineInput = ({ step }: { step: PreferenceStep }) => {
    const [inlineValue, setInlineValue] = useState('');

    // Extract base step from compound step names like 'rankings-SAY' -> 'rankings'
    const getBaseStep = (stepName: PreferenceStep): PreferenceStep => {
      if (typeof stepName === 'string') {
      if (stepName.startsWith('rankings-')) return 'rankings';
      if (stepName.startsWith('departments-')) return 'departments';
      if (stepName.startsWith('career-')) return 'career';
      }
      return stepName;
    };

    const baseStep = getBaseStep(step);

    const getPlaceholder = () => {
      switch (baseStep) {
        case 'rankings': return 'Örnek: 20000';
        case 'departments': return 'Örnek: Bilgisayar Mühendisliği, Yazılım Mühendisliği';
        case 'career': return 'Örnek: Yazılım geliştirme, yapay zeka (boş bırakabilirsiniz)';
        case 'cities': return 'Örnek: İstanbul, Ankara (boş bırakabilirsiniz)';
        case 'add-dept-departments': return 'Örnek: Bilgisayar Mühendisliği, Yazılım Mühendisliği, İktisat';
        case 'add-dept-city': return 'Örnek: İstanbul';
        case 'add-dept-min_ranking': return 'Örnek: 100';
        case 'add-dept-max_ranking': return 'Örnek: 50000';
        default: return 'Yanıtınızı buraya yazın...';
      }
    };

    const handleInlineSubmit = async () => {
      // Determine if this is an add department step or preference step
      if (typeof step === 'string' && step.startsWith('add-dept-')) {
        await handleAddDepartmentResponse(inlineValue.trim());
      } else {
        await handlePreferenceResponse(inlineValue.trim());
      }
      setInlineValue('');
    };

    const handleInlineKeyPress = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleInlineSubmit();
      }
    };

    // Handle number-only input for ranking and add department numeric fields
    const handleNumberInput = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      if (baseStep === 'rankings' || baseStep === 'add-dept-min_ranking' || baseStep === 'add-dept-max_ranking') {
        // Only allow numbers and limit to 7 digits
        const numericValue = value.replace(/[^0-9]/g, '');
        if (numericValue.length <= 7) {
          setInlineValue(numericValue);
        }
      } else {
        setInlineValue(value);
      }
    };

    return (
      <div className="mt-4 relative">
        {/* Glassmorphism background effect */}
        <div className={`absolute inset-0 ${isDarkTheme ? 'bg-gradient-to-r from-purple-500/10 via-blue-500/10 to-cyan-500/10' : 'bg-gradient-to-r from-blue-200/20 via-purple-200/20 to-cyan-200/20'} rounded-2xl blur-lg`}></div>
        
        <div className={`relative ${isDarkTheme
          ? "bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 shadow-xl"
          : "bg-white/60 backdrop-blur-xl rounded-2xl border border-gray-200/30 shadow-lg"
        }`}>
          <div className="flex items-end space-x-3 p-4">
            <div className="flex-1 relative">
              {(baseStep === 'rankings' || baseStep === 'add-dept-min_ranking' || baseStep === 'add-dept-max_ranking') ? (
                <input
                  value={inlineValue}
                  onChange={handleNumberInput}
                  onKeyPress={handleInlineKeyPress}
                  placeholder={getPlaceholder()}
                  className={`w-full resize-none border-none outline-none bg-transparent min-h-[50px] max-h-32 text-sm font-medium text-gray-800 placeholder-gray-500 focus:ring-0 focus:outline-none focus:border-none focus:shadow-none`}
                />
              ) : (
                <textarea
                  value={inlineValue}
                  onChange={handleNumberInput}
                  onKeyPress={handleInlineKeyPress}
                  placeholder={getPlaceholder()}
                  className={`w-full resize-none border-none outline-none bg-transparent min-h-[50px] max-h-32 text-sm font-medium text-gray-800 placeholder-gray-500 focus:ring-0 focus:outline-none focus:border-none focus:shadow-none`}
                  rows={1}
                  style={{
                    height: 'auto',
                    outline: 'none',
                    boxShadow: 'none',
                    border: 'none'
                  }}
                  onInput={(e) => {
                    const target = e.target as HTMLTextAreaElement;
                    target.style.height = 'auto';
                    target.style.height = target.scrollHeight + 'px';
                  }}
                />
              )}
            </div>
            
            {/* Send Button matching the main send button style */}
            <button
              onClick={handleInlineSubmit}
              className={`
                relative overflow-hidden cursor-pointer p-3 rounded-xl transition-all duration-300 flex items-center justify-center group
                ${isDarkTheme 
                  ? 'bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-500 text-white shadow-lg shadow-purple-500/25 hover:shadow-xl hover:shadow-purple-500/40 hover:scale-105 active:scale-95 cursor-pointer'
                  : 'bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700 text-white shadow-lg shadow-blue-500/30 hover:shadow-xl hover:shadow-blue-600/50 hover:scale-105 active:scale-95 cursor-pointer'
                }
              `}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <div className="relative flex items-center space-x-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Effects that use the callbacks
  useEffect(() => {
    if (user && migrationStatus === 'checking') {
      initializeChatData();
    }
  }, [user, migrationStatus, initializeChatData]);

  useEffect(() => {
    if (currentSessionId) {
      updateCurrentSession();
    }
  }, [currentSessionId, updateCurrentSession]);

  useEffect(() => {
    const loadMessageCount = async () => {
      if (!user) {
        setIsLoadingMessageCount(false);
        return;
      }

      try {
        const { tokenCount, error } = await chatDatabase.getUserTokenCount();
        if (error) {
          console.error('Error loading token count:', error);
          setRemainingMessages(0);
        } else {
          setRemainingMessages(tokenCount || 0);
        }
      } catch (error) {
        console.error('Error loading token count:', error);
        setRemainingMessages(0);
      } finally {
        setIsLoadingMessageCount(false);
      }
    };

    loadMessageCount();
  }, [user, chatDatabase]);

  useEffect(() => {
    // Hide welcome screen when Supabase and chat initialization is complete
    if (user && migrationStatus === 'complete' && isInitialized) {
      setShowWelcome(false);
    }
  }, [user, migrationStatus, isInitialized]);

  const scrollToBottom = () => {
    const c = document.getElementById('chat-messages')!;
    c.scrollTop = c.scrollHeight;
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputText.trim() || inputText.trim().length === 0 || inputText.trim().length > 400 || !currentSessionId) return;

    // Handle preference responses
    if (chatMode === 'preference') {
      await handlePreferenceResponse(inputText.trim());
      return;
    }

    // Only proceed with normal chat mode for API calls
    if (chatMode !== 'regular') {
      return;
    }

    // Check if user has remaining messages
    if (remainingMessages === null || remainingMessages <= 0) {
      const errorMessage: Message = {
        id: `no-messages-${Date.now()}`,
        text: "Token krediniz tükendi! Yeni token paketi satın almak için planınızı yükseltin.",
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      return;
    }

    const currentInput = inputText.trim();
    const userMessageTime = new Date();
    
    // Create user message and show it immediately
    const userMessage: Message = {
      id: `user-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      text: currentInput,
      isUser: true,
      timestamp: userMessageTime
    };

          // Update UI immediately (don't decrease token count yet)
    setMessages(prev => [...prev, userMessage]);
    setUserMessageCount(prev => prev + 1);
    setInputText('');
    setTypingMessage("AI Rehberim araştırıyor...");
    setIsTyping(true);

    try {
      // Send message and get AI response first
      // Use text conversion for chat modes, regular sendMessage for data processing modes
      const useChatTextConversion = currentApiMode === 'normal_chat' || currentApiMode === 'chat_about_list';
      const {aiMessage, error, qaPairId } = useChatTextConversion 
        ? await chatService.sendMessageWithTextConversion(
            currentSessionId,
            currentInput,
            [...messages, userMessage], // Include the user message we just added
            currentApiMode // Pass the current API mode
          )
        : await chatService.sendMessage(
        currentSessionId,
        currentInput,
        [...messages, userMessage], // Include the user message we just added
        currentApiMode // Pass the current API mode
      );

      if (error) {
        console.error('Error sending message:', error);
        
        const errorText = "Şu anda bağlantı sorunları yaşıyorum. Token krediniz düşürülmedi. Lütfen kısa süre sonra tekrar deneyin.";
        
        // Save error message to database for diagnosis if we have a qaPairId
        if (qaPairId) {
          await chatService.saveErrorAsAnswer(qaPairId, errorText, error);
        }
        
        const errorMessage: Message = {
          id: `error-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          text: errorText,
          isUser: false,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorMessage]);
        setIsTyping(false);
        return;
      }

      // Only decrease token count after successful AI response
      if (aiMessage) {
        const { success: decreaseSuccess, remainingCount, error: decreaseError } = await chatDatabase.decreaseTokenCount();
        
        if (!decreaseSuccess || decreaseError) {
          console.error('Error decreasing token count after successful AI response:', decreaseError);
          // Continue to show AI response but warn user about credit issue
          const warningMessage: Message = {
            id: `warning-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            text: "⚠️ AI yanıtı başarılı fakat token kredisi güncellenemedi. Lütfen destek ile iletişime geçin.",
            isUser: false,
            timestamp: new Date()
          };
          setMessages(prev => [...prev, aiMessage, warningMessage]);
        } else {
          // Update local token count and show AI response
          setRemainingMessages(remainingCount);
          setMessages(prev => [...prev, aiMessage]);
        }

        // Test session name generation for the first message
        // if (userMessageCount === 1) { // This will be the first message after incrementing
        const generatedTitle = generateChatTitleYKS(currentInput);
        console.log('🎯 Generated session name:', generatedTitle);
        console.log('📝 Original message:', currentInput);
        // }
      }

    } catch (error) {
      console.error('Error sending message:', error);
      
              const errorText = "Özür dilerim, bazı teknik zorluklar yaşıyorum. Token krediniz düşürülmedi. Lütfen bir dakika sonra tekrar deneyin.";
      
      // Try to save this unexpected error as well by creating a new Q&A pair
      try {
        const pairIndex = Math.floor(messages.length / 2);
        const { qaPair } = await chatService.createErrorQAPair(
          currentSessionId,
          currentInput,
          pairIndex
        );
        
        if (qaPair) {
          await chatService.saveErrorAsAnswer(qaPair.id, errorText, error);
        }
      } catch (saveError) {
        console.error('Failed to save unexpected error to database:', saveError);
      }
      
      const errorMessage: Message = {
        id: `error-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        text: errorText,
        isUser: false,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      // Prevent sending message while AI is typing
      if (!isTyping) {
        handleSendMessage();
      }
    }
  };

  const handleExportPDF = async () => {
    setIsExporting(true);
    try {
      const result = await ChatExporter.exportAsPDF(messages, { 
        format: 'pdf', 
        includeTimestamps: true, 
        includeStats: true 
      });
      if (result.success) {
      } else {
        console.error('PDF dışa aktarma başarısız:', result.error);
      }
    } catch (error) {
      console.error('PDF dışa aktarma hatası:', error);
    } finally {
      setIsExporting(false);
    }
  };

  const handleClearChat = useCallback(async () => {
    setMessages([]);
    setCurrentSessionId('');
    setChatMode('choice');

    setPreferenceStep('score_types');
    setSelectedScoreTypes([]);
    setCurrentRankingStep(0);
    setCurrentDepartmentStep(0);
    setCurrentCareerStep(0);
    setSelectedScholarshipTypes([]);
    setSelectedLanguages([]);
    setPreferenceData({
      score_types: [],
      score_type_rankings: {},
      score_type_careers: {},
      score_type_departments: {},
      university_type: '',
      scholarship_types: [],
      cities: [],
      languages: []
    });
    setAnsweredQuestions(new Set());
    
    // Reset add department form state
    setAddDepartmentStep('departments');
    setAddDepartmentData({
      departments: [],
      city: '',
      scholarships: [],
      languages: [],
      score_types: [],
      min_ranking: 1,
      max_ranking: 500000
    });
    setSelectedAddDeptScholarships([]);
    setSelectedAddDeptLanguages([]);
    setSelectedAddDeptScoreTypes([]);
    await createNewSessionWithWelcome();
  }, [createNewSessionWithWelcome]);

  // Present choice flow after recommendations are created
  const presentChoiceFlow = useCallback(() => {
    // Add a message explaining new options are available
    const choicePromptMessage: Message = {
      id: `choice-prompt-${Date.now()}`,
      text: `🎯 **Tercih listeniz hazır ${getUserFirstName()}!** 

      Artık üç farklı mod arasından seçim yapabilirsiniz:

      🟢 **Bölüm Ekle** - Tercih listenize yeni bölümler ekleyin
      🔵 **Liste Hakkında Konuş** - Mevcut tercih listeniz hakkında soru sorun  
      🟣 **Normal Sohbet** - Üniversiteler hakkında genel sorular sorun

      👇 **Lütfen sayfanın altındaki araç butonlarından birini seçin.**`,
      isUser: false,
      timestamp: new Date()
    };
    
    setMessages(prev => [...prev, choicePromptMessage]);
    // Don't set choice mode or show choices - use tool buttons instead
    setChatMode('regular');

    // Tool buttons will be visible since user now has recommendations
  }, [getUserFirstName]);

  const handleToggleTheme = () => {
    toggleTheme();
  };

  const handleHome = async () => {
    router.push('/');
  };

  const handleChoosePlan = () => {
    router.push('/choose-plan');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      router.push('/');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  // Theme-based styles
  const themeStyles = {
    background: isDarkTheme 
      ? "bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900"
      : "bg-gradient-to-br from-blue-50 via-white to-purple-50",
    header: isDarkTheme
      ? "backdrop-blur-xl bg-white/5 border-b border-white/10 shadow-2xl"
      : "backdrop-blur-xl bg-white/80 border-b border-gray-200/50 shadow-lg",
    headerText: isDarkTheme
      ? "text-white"
      : "text-gray-900",
    headerSubText: isDarkTheme
      ? "text-gray-400"
      : "text-gray-600",
    messageContainer: isDarkTheme
      ? "bg-white/90 text-gray-800 border-white/20 shadow-white/10"
      : "bg-gray-100/90 text-gray-800 border-gray-200/50 shadow-gray-200/20",
    inputArea: isDarkTheme
      ? "bg-white/10 backdrop-blur-2xl rounded-3xl border border-white/20 shadow-2xl"
      : "bg-white/80 backdrop-blur-2xl rounded-3xl border border-gray-200/50 shadow-xl",
    inputText: isDarkTheme
      ? "text-white placeholder-gray-300"
      : "text-gray-900 placeholder-gray-500",
    inputFooter: isDarkTheme
      ? "text-gray-400"
      : "text-gray-600"
  };

  // Show error state
  if (migrationStatus === 'error') {
    return (
      <div className={`min-h-screen flex items-center justify-center transition-all duration-300 ${
        isDarkTheme ? 'bg-slate-900' : 'bg-gray-50'
      }`}>
        <div className="text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <p className={`text-lg mb-4 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
            Veriler yüklenirken bir hata oluştu
          </p>
          <button
            onClick={() => window.location.reload()}
            className={`cursor-pointer px-4 py-2 rounded-lg ${
              isDarkTheme 
                ? 'bg-purple-600 hover:bg-purple-700 text-white' 
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            } transition-colors`}
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative overflow-hidden">
      {/* Fixed Sidebar Button - Top Left Corner */}
      <button
        onClick={() => setIsSidebarOpen(true)}
        className={`fixed top-4 left-4 z-50 p-3 rounded-xl transition-all duration-200 backdrop-blur-xl border shadow-lg hover:scale-105 cursor-pointer ${
          isDarkTheme 
            ? 'bg-gray-900/80 border-gray-700/50 text-white hover:bg-gray-800/90' 
            : 'bg-white/80 border-gray-200/50 text-gray-900 hover:bg-white/90'
        }`}
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Floating Recommendations Button - Left Side */}
      {!isRecommendationsSidebarOpen && (
        <div className="fixed left-0 top-1/2 transform -translate-y-12 z-50">
          <div className="relative">
            {/* Main curved element */}
            <button 
              onClick={() => setIsRecommendationsSidebarOpen(true)}
              className={`cursor-pointer relative w-10 h-20 ${
                isDarkTheme 
                  ? 'bg-gradient-to-r from-green-600 to-blue-600' 
                  : 'bg-gradient-to-r from-green-500 to-blue-500'
              } shadow-2xl overflow-hidden focus:outline-none`}
            style={{
              borderTopRightRadius: '35px',
              borderBottomRightRadius: '35px',
              borderLeft: 'none'
            }}>
            {/* Top curved inset */}
            <div className="absolute -top-4 right-0 w-full h-4 bg-transparent">
              <div className="absolute inset-0 bg-transparent"
              style={{
                borderBottomLeftRadius: '15px',
                backgroundColor: isDarkTheme ? 'rgb(15 23 42)' : 'rgb(248 250 252)'
              }}></div>
            </div>
            
            {/* Bottom curved inset */}
            <div className="absolute -bottom-4 right-0 w-full h-4 bg-transparent">
              <div className="absolute inset-0 bg-transparent"
              style={{
                borderTopLeftRadius: '15px',
                backgroundColor: isDarkTheme ? 'rgb(15 23 42)' : 'rgb(248 250 252)'
              }}></div>
            </div>
            
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-l from-green-400/20 to-transparent"></div>
            
            {/* Inner glow effect */}
            <div className="absolute inset-0 bg-gradient-to-l from-white/10 to-transparent"></div>

            {/* Star Icon */}
            <svg className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
            </svg>
          </button>
          
          {/* Enhanced shadow */}
          <div className="absolute inset-0 -z-10 transform -translate-x-2 translate-y-1"
          style={{
            background: 'rgba(34, 197, 94, 0.3)',
            filter: 'blur(8px)',
            borderTopRightRadius: '25px',
            borderBottomRightRadius: '25px'
          }}></div>
          
          {/* Hover effect overlay */}
          <div className="absolute inset-0 bg-gradient-to-r from-green-400/0 hover:from-green-400/20 transition-all duration-300 pointer-events-none"
          style={{
            borderTopRightRadius: '25px',
            borderBottomRightRadius: '25px'
          }}></div>
        </div>
        
        {/* Tooltip */}
        <div className="absolute left-20 top-1/2 transform -translate-y-1/2 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
          <div className={`px-3 py-2 rounded-lg text-sm font-medium shadow-lg ${
            isDarkTheme 
              ? 'bg-gray-800 text-white border border-gray-700' 
              : 'bg-white text-gray-900 border border-gray-200'
          }`}>
            Tercih Paneli
            <div className="absolute right-full top-1/2 transform -translate-y-1/2 w-0 h-0 border-r-4 border-l-0 border-t-4 border-b-4 border-transparent"
            style={{
              borderRightColor: isDarkTheme ? 'rgb(31 41 55)' : 'white'
            }}></div>
          </div>
        </div>
      </div>
      )}

      {/* Curved University Button - Right Side Middle */}
      <div className="fixed right-0 top-1/2 transform -translate-y-1/2 z-50">
        <div className="relative">
          {/* Main curved element */}
          <button 
            onClick={() => setIsUniversitySidebarOpen(true)}
            className={`cursor-pointer relative w-10 h-24 ${
              isDarkTheme 
                ? 'bg-gradient-to-l from-purple-600 to-purple-700' 
                : 'bg-gradient-to-l from-purple-500 to-purple-600'
            } shadow-2xl overflow-hidden focus:outline-none`}
            style={{
              borderTopLeftRadius: '35px',
              borderBottomLeftRadius: '35px',
              borderRight: 'none'
            }}>
            {/* Top curved inset */}
            <div className="absolute -top-5 left-0 w-full h-5 bg-transparent">
              <div className="absolute inset-0 bg-transparent"
              style={{
                borderBottomRightRadius: '20px',
                backgroundColor: isDarkTheme ? 'rgb(15 23 42)' : 'rgb(248 250 252)'
              }}></div>
            </div>
            
            {/* Bottom curved inset */}
            <div className="absolute -bottom-5 left-0 w-full h-5 bg-transparent">
              <div className="absolute inset-0 bg-transparent"
              style={{
                borderTopRightRadius: '10px',
                backgroundColor: isDarkTheme ? 'rgb(15 23 42)' : 'rgb(248 250 252)'
              }}></div>
            </div>
            
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400/20 to-transparent"></div>
            
            {/* Inner glow effect */}
            <div className="absolute inset-0 bg-gradient-to-r from-white/10 to-transparent"></div>

            {/* Arrow Icon */}
            <svg className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          
          {/* Enhanced shadow */}
          <div className="absolute inset-0 -z-10 transform translate-x-2 translate-y-1"
          style={{
            background: 'rgba(147, 51, 234, 0.3)',
            filter: 'blur(8px)',
            borderTopLeftRadius: '25px',
            borderBottomLeftRadius: '25px'
          }}></div>
          
          {/* Hover effect overlay */}
          <div className="absolute inset-0 bg-gradient-to-l from-purple-400/0 hover:from-purple-400/20 transition-all duration-300 pointer-events-none"
          style={{
            borderTopLeftRadius: '25px',
            borderBottomLeftRadius: '25px'
          }}></div>
        </div>
        
        {/* Tooltip */}
        <div className="absolute right-20 top-1/2 transform -translate-y-1/2 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
          <div className={`px-3 py-2 rounded-lg text-sm font-medium shadow-lg ${
            isDarkTheme 
              ? 'bg-gray-800 text-white border border-gray-700' 
              : 'bg-white text-gray-900 border border-gray-200'
          }`}>
            Üniversite Rehberi
            <div className="absolute left-full top-1/2 transform -translate-y-1/2 w-0 h-0 border-l-4 border-r-0 border-t-4 border-b-4 border-transparent"
            style={{
              borderLeftColor: isDarkTheme ? 'rgb(31 41 55)' : 'white'
            }}></div>
          </div>
        </div>
      </div>

      {/* Sidebar */}
      <Sidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        onSelectSession={loadSession}
        onNewSession={createNewSessionWithWelcome}
        onDeleteSession={deleteSession}
        isDarkTheme={isDarkTheme}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* University Sidebar */}
      <UniversitySidebar
        isOpen={isUniversitySidebarOpen}
        onClose={() => setIsUniversitySidebarOpen(false)}
        isDarkTheme={isDarkTheme}
      />

      {/* Main Content - no margin offset */}
      <div className="min-h-screen relative overflow-hidden">
        {/* Message Loading Overlay */}
        {isLoadingMessages && (
          <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-4 text-center border border-white/20">
              <div className={`animate-spin rounded-full h-6 w-6 border-b-2 mx-auto ${
                isDarkTheme ? 'border-purple-500' : 'border-blue-500'
              }`}></div>
            </div>
          </div>
        )}

        {/* Welcome Overlay */}
        {showWelcome && (
          <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center">
            <div className="text-center animate-slide-up">
              <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-gradient-to-br from-purple-500 via-blue-500 to-cyan-500 flex items-center justify-center shadow-2xl">
                <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h1 className="text-4xl font-bold text-white mb-2">AI Rehberim</h1>
              <p className="text-gray-300">Üniversite AI Platformu</p>
              <div className="mt-6 flex justify-center">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-cyan-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Export Loading Overlay */}
        {isExporting && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center">
            <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 text-center border border-white/20">
              <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
                <svg className="w-6 h-6 text-white animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">PDF Oluşturuluyor</h3>
              <p className="text-gray-300 text-sm">Sohbet kaydınız PDF formatında hazırlanıyor...</p>
            </div>
          </div>
        )}

        {/* Animated Background */}
        <div className={`absolute inset-0 ${themeStyles.background}`}>
          {isDarkTheme && (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(120,119,198,0.3),rgba(255,255,255,0))]"></div>
              <div className="absolute top-0 left-1/4 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl animate-pulse"></div>
              <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
              <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-purple-400/10 to-blue-400/10 rounded-full blur-3xl animate-slow-spin"></div>
            </>
          )}
          {!isDarkTheme && (
            <>
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(99,102,241,0.1),rgba(255,255,255,0))]"></div>
              <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-200/30 rounded-full blur-3xl animate-pulse"></div>
              <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-200/30 rounded-full blur-3xl animate-pulse delay-1000"></div>
            </>
          )}
        </div>

        {/* Header */}
        <header className={`relative z-40 ${themeStyles.header}`}>
          <div className="max-w-6xl mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="relative">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 via-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-purple-500/25">
                    <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white shadow-lg animate-pulse"></div>
                </div>
                <div>
                  <h1 className={`text-2xl font-bold bg-gradient-to-r ${isDarkTheme ? 'from-white to-gray-300' : 'from-gray-900 to-gray-600'} bg-clip-text text-transparent`}>
                    AI Rehberim
                  </h1>
                  <p className={`text-sm font-medium ${themeStyles.headerSubText}`}>
                    Üniversite AI Platformu
                  </p>
                </div>
              </div>
              
              {/* Hamburger Menu - Right Corner */}
              <div className="flex items-center space-x-4">
                {/* Token Count - Mobile and Desktop */}
                <div className="text-center group cursor-pointer">
                  <div className={`text-lg font-bold group-hover:scale-110 transition-transform ${
                    remainingMessages === null || remainingMessages <= 0
                      ? 'text-red-500'
                      : remainingMessages <= 5
                        ? 'text-orange-500'
                        : themeStyles.headerText
                  }`}>
                    {isLoadingMessageCount ? '...' : remainingMessages || 0}
                  </div>
                  <div className={`text-xs ${themeStyles.headerSubText}`}>Token</div>
                </div>
                
                {/* Hamburger Menu Button */}
                <div className="fixed top-4 right-4 z-50 flex items-center space-x-3">
                  <button
                    onClick={() => setIsHamburgerMenuOpen(!isHamburgerMenuOpen)}
                    className={`cursor-pointer p-2 rounded-lg transition-all duration-200 ${
                      isDarkTheme 
                        ? 'hover:bg-gray-700/50 text-gray-300 hover:text-white' 
                        : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'
                    }`}
                    aria-label="Menu"
                  >
                    <svg 
                      className={`w-6 h-6 transition-transform duration-200 ${isHamburgerMenuOpen ? 'rotate-90' : ''}`} 
                      fill="none" 
                      stroke="currentColor" 
                      viewBox="0 0 24 24"
                    >
                      {isHamburgerMenuOpen ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                      )}
                    </svg>
                  </button>
                  
                  {/* Dropdown Menu */}
                  {isHamburgerMenuOpen && (
                    <>
                      {/* Backdrop */}
                      <div 
                        className="fixed inset-0 z-40" 
                        onClick={() => setIsHamburgerMenuOpen(false)}
                      />
                      
                      {/* Menu Items */}
                      <div className={`absolute right-0 top-full mt-2 w-56 rounded-xl shadow-xl border z-50 ${
                        isDarkTheme 
                          ? 'bg-gray-800/95 border-gray-700/50 backdrop-blur-sm' 
                          : 'bg-white/95 border-gray-200/50 backdrop-blur-sm'
                      }`}>
                        <div className="py-2">
                          <button
                            onClick={() => {
                              handleHome();
                              setIsHamburgerMenuOpen(false);
                            }}
                            className={`cursor-pointer w-full px-4 py-3 text-left flex items-center space-x-3 transition-colors ${
                              isDarkTheme 
                                ? 'hover:bg-gray-700/50 text-gray-300' 
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            <span className="font-medium">Ana Sayfa</span>
                          </button>
                          
                          <button
                            onClick={() => {
                              handleChoosePlan();
                              setIsHamburgerMenuOpen(false);
                            }}
                            className={`cursor-pointer w-full px-4 py-3 text-left flex items-center space-x-3 transition-colors ${
                              isDarkTheme 
                                ? 'hover:bg-gray-700/50 text-gray-300' 
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                            <span className="font-medium">Plan Seç</span>
                          </button>
                          
                          <button
                            onClick={() => {
                              router.push('/profile');
                              setIsHamburgerMenuOpen(false);
                            }}
                            className={`cursor-pointer w-full px-4 py-3 text-left flex items-center space-x-3 transition-colors ${
                              isDarkTheme 
                                ? 'hover:bg-gray-700/50 text-gray-300' 
                                : 'hover:bg-gray-50 text-gray-700'
                            }`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            </svg>
                            <span className="font-medium">Ayarlar</span>
                          </button>
                          
                          <div className={`h-px my-2 ${isDarkTheme ? 'bg-gray-700' : 'bg-gray-200'}`} />
                          
                          <button
                            onClick={() => {
                              handleLogout();
                              setIsHamburgerMenuOpen(false);
                            }}
                            className={`cursor-pointer w-full px-4 py-3 text-left flex items-center space-x-3 transition-colors ${
                              isDarkTheme 
                                ? 'hover:bg-red-900/20 text-red-400 hover:text-red-300' 
                                : 'hover:bg-red-50 text-red-600 hover:text-red-700'
                            }`}
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="font-medium">Çıkış Yap</span>
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Recommendations Panel - Fixed positioned */}
        <RecommendationsPanel
          isOpen={isRecommendationsSidebarOpen}
          onCloseAction={() => setIsRecommendationsSidebarOpen(false)}
          isDarkTheme={isDarkTheme}
          refreshTrigger={recommendationsPanelRefresh}
        />

        {/* Chat Container */}
        <div className={`relative z-30 mx-auto h-[calc(100vh-90px)] transition-all duration-300 ${
          isRecommendationsSidebarOpen ? 'ml-96 max-w-5xl' : 'max-w-6xl'
        }`}>
          {/* Main Chat Area */}
          <div className="flex flex-col h-full w-full">
          {/* Messages Area */}
          <div id="chat-messages" className="flex-1 overflow-y-auto px-6 py-8 space-y-8">
            {messages.length === 0 && isInitialized && (
              <div className="flex justify-start">
                <div className="flex items-start space-x-4 max-w-[70%]">
                  <div className="relative flex-shrink-0 mr-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/25">
                      <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                  </div>
                  <div className={themeStyles.messageContainer + " px-6 py-4 rounded-3xl shadow-xl"}>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap font-medium">
                      Merhaba {getUserFirstName()}! Ben Türkiye&apos;deki üniversiteler hakkında bilgi veren AI Rehberim. Size nasıl yardımcı olmamı istersiniz?
                    </p>
                    
                  </div>
                </div>
              </div>
            )}
            
            {messages.map((message) => {
              const shouldAnimate = !animatedMessageIds.has(message.id);
              if (shouldAnimate) {
                // Add to animated set after a brief delay to trigger animation
                setTimeout(() => {
                  setAnimatedMessageIds(prev => new Set([...prev, message.id]));
                }, 50);
              }
              
              return (
                <div key={message.id}>
                  <div
                    className={`flex ${message.isUser ? 'justify-end' : 'justify-start'} ${shouldAnimate ? 'animate-slide-up' : ''}`}
                    style={shouldAnimate ? { animationDelay: '0.1s' } : undefined}
                  >
                    <div className={`flex items-start space-x-4 max-w-[70%] ${message.isUser ? 'flex-row-reverse space-x-reverse' : ''}`}>
                      {/* Enhanced Avatar */}
                      <div className={`relative flex-shrink-0 ${message.isUser ? 'ml-3' : 'mr-3'}`}>
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg hover:scale-110 transition-transform ${
                          message.isUser 
                            ? 'bg-gradient-to-br from-blue-500 to-blue-600 shadow-blue-500/25' 
                            : 'bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-600 shadow-purple-500/25'
                        }`}>
                          {message.isUser ? (
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          ) : (
                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                            </svg>
                          )}
                        </div>
                        {!message.isUser && (
                          <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-gray-900 animate-pulse"></div>
                        )}
                      </div>

                      {/* Enhanced Message Bubble */}
                      <div className={`relative group ${message.isUser ? 'ml-auto' : 'mr-auto'}`}>
                        <div className={`
                          px-6 py-4 rounded-3xl shadow-xl transition-all duration-300 group-hover:shadow-2xl backdrop-blur-sm border group-hover:scale-[1.02]
                          ${message.isUser 
                            ? 'bg-gradient-to-br from-blue-500 via-blue-600 to-blue-700 text-white border-blue-400/20 shadow-blue-500/20' 
                            : themeStyles.messageContainer
                          }
                        `}>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap font-medium">{renderFormattedText(message.text)}</p>
                          
                          {/* Show multiple choice buttons for preference questions */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).hasChoices && (message as QuestionMessage).questionStep && !answeredQuestions.has((message as QuestionMessage).questionStep!) && (
                            // Show if it's regular preference collection, create list mode, OR add department mode is active
                            (activeToolMode === null || activeToolMode === 'create_list' || activeToolMode === 'add_department')
                          ) && (
                            <MultipleChoiceButtons step={(message as QuestionMessage).questionStep!} />
                          )}
                          
                          {/* Show department dropdown for add department flow */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).questionStep === 'add-dept-departments' && !answeredQuestions.has('add-dept-departments') && activeToolMode === 'add_department' && (
                            <div className="mt-4 ">
                              <DepartmentDropdown
                                onSelectAction={setSelectedDepartments}
                                onConfirmAction={handleDepartmentDropdownSelect}
                                selectedDepartments={selectedDepartments}
                                placeholder="Bölüm arayın ve seçin..."
                                maxSelections={10}
                              />
                            </div>
                          )}

                          {/* Show department dropdown for create_list preference departments step */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).questionStep && String((message as QuestionMessage).questionStep).startsWith('departments') && !answeredQuestions.has((message as QuestionMessage).questionStep!) && (activeToolMode === null || activeToolMode === 'create_list') && (
                            <div className="mt-4 ">
                              <DepartmentDropdown
                                onSelectAction={setSelectedDepartments}
                                onConfirmAction={(depts) => handlePreferenceDepartmentDropdownSelect(depts, (message as QuestionMessage).questionStep)}
                                selectedDepartments={selectedDepartments}
                                placeholder="Bölüm arayın ve seçin..."
                                maxSelections={10}
                              />
                            </div>
                          )}

                          {/* Show city dropdown for add department city step */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).questionStep === 'add-dept-city' && !answeredQuestions.has('add-dept-city') && activeToolMode === 'add_department' && (
                            <div className="mt-4 ">
                              <CityDropdown
                                onSelectAction={setSelectedCities}
                                onConfirmAction={handleAddDeptCityDropdownConfirm}
                                selectedCities={selectedCities}
                                placeholder="İl arayın ve seçin..."
                                maxSelections={1}
                              />
                            </div>
                          )}

                          {/* Show city dropdown for preferences cities step */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).questionStep === 'cities' && !answeredQuestions.has('cities') && (activeToolMode === null || activeToolMode === 'create_list') && (
                            <div className="mt-4 ">
                              <CityDropdown
                                onSelectAction={setSelectedCities}
                                onConfirmAction={(cities) => handlePreferenceCityDropdownConfirm(cities, (message as QuestionMessage).questionStep)}
                                selectedCities={selectedCities}
                                placeholder="İl arayın ve seçin..."
                                maxSelections={10}
                              />
                            </div>
                          )}

                          {/* Show inline input for other questions with hasInlineInput */}
                          {!message.isUser && chatMode === 'preference' && (message as QuestionMessage).hasInlineInput && (message as QuestionMessage).questionStep && !(String((message as QuestionMessage).questionStep).startsWith('departments')) && (message as QuestionMessage).questionStep !== 'add-dept-departments' && !answeredQuestions.has((message as QuestionMessage).questionStep!) && (
                            // Show if it's regular preference collection, create list mode, OR add department mode is active
                            (activeToolMode === null || activeToolMode === 'create_list' || activeToolMode === 'add_department')
                          ) && (
                            <InlineInput step={(message as QuestionMessage).questionStep!} />
                          )}
                          
                          <div className={`flex items-center justify-between mt-3 pt-2 border-t ${
                            message.isUser 
                              ? 'border-blue-400/30' 
                              : isDarkTheme ? 'border-gray-200/50' : 'border-gray-300/50'
                          }`}>
                            <div className={`text-xs font-medium ${
                              message.isUser 
                                ? 'text-blue-100' 
                                : isDarkTheme ? 'text-gray-500' : 'text-gray-600'
                            }`}>
                              {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                            {!message.isUser && (
                              <div className="flex items-center space-x-1">
                                <svg className="w-3 h-3 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                                <span className="text-xs text-green-500 font-medium">Doğrulandı</span>
                              </div>
                            )}
                          </div>
                        </div>
                        
                        {/* Message decoration */}
                        <div className={`absolute -z-10 inset-0 rounded-3xl blur-xl opacity-20 ${
                          message.isUser ? 'bg-blue-500' : 'bg-purple-500'
                        }`}></div>
                      </div>
                    </div>
                  </div>

                </div>
              );
            })}

            {/* Enhanced Typing Indicator */}
            {isTyping && (
              <div className="flex justify-start animate-slide-up">
                <div className="flex items-start space-x-4 max-w-[70%]">
                  <div className="relative flex-shrink-0 mr-3">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-500 via-purple-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-purple-500/25">
                      <svg className="w-6 h-6 text-white animate-pulse" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-yellow-400 rounded-full border-2 border-gray-900 animate-pulse"></div>
                  </div>
                  <div className={themeStyles.messageContainer + " px-6 py-4 rounded-3xl shadow-xl"}>
                    <div className="flex items-center space-x-2">
                      <div className={`text-sm font-medium ${isDarkTheme ? 'text-gray-600' : 'text-gray-700'}`}>{typingMessage}</div>
                      <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce"></div>
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                        <div className="w-2 h-2 bg-purple-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Four Buttons Layout - Show when user has no recommendations (regardless of preferences) */}
          {!hasExistingRecommendations && (
            <div className="relative z-40 px-20 pb-2 pt-2">
              <div className="flex justify-center space-x-2">
                {/* Create List Button */}
                <button
                  disabled={isTyping}
                  className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                    isTyping
                      ? isDarkTheme
                        ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                        : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                      : activeToolMode === 'create_list'
                        ? isDarkTheme
                          ? 'bg-green-500/20 text-green-400 border-green-400/50 shadow-lg shadow-green-500/25'
                          : 'bg-green-500/10 text-green-600 border-green-400/50 shadow-lg shadow-green-500/20'
                        : isDarkTheme
                          ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-300 border-white/10 hover:border-white/20 hover:scale-105 active:scale-95'
                          : 'bg-white/30 hover:bg-white/50 text-gray-600 hover:text-gray-700 border-gray-200/50 hover:border-gray-300/50 hover:scale-105 active:scale-95'
                  }`}
                  onClick={() => !isTyping && handleCreateListClick()}
                >
                  <svg className="w-3.5 h-3.5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <span className="text-xs font-medium">Liste Oluştur</span>
                </button>

                {/* Add Department Button - Disabled initially */}
                <button
                  disabled={true}
                  className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                    isDarkTheme
                      ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                      : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                  <span className="text-xs font-medium">Bölüm Ekle</span>
                </button>

                {/* Chat About List Button - Disabled initially */}
                <button
                  disabled={true}
                  className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                    isDarkTheme
                      ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                      : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                  </svg>
                  <span className="text-xs font-medium">Liste Hakkında Konuş</span>
                </button>

                {/* Normal Chat Button */}
                <button
                  disabled={isTyping}
                  className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                    isTyping
                      ? isDarkTheme
                        ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                        : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                      : activeToolMode === 'normal_chat'
                        ? isDarkTheme
                          ? 'bg-blue-500/20 text-blue-400 border-blue-400/50 shadow-lg shadow-blue-500/25'
                          : 'bg-blue-500/10 text-blue-600 border-blue-400/50 shadow-lg shadow-blue-500/20'
                        : isDarkTheme
                          ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-300 border-white/10 hover:border-white/20 hover:scale-105 active:scale-95'
                          : 'bg-white/30 hover:bg-white/50 text-gray-600 hover:text-gray-700 border-gray-200/50 hover:border-gray-300/50 hover:scale-105 active:scale-95'
                  }`}
                  onClick={() => !isTyping && handleInitialModeSelection('normal_chat')}
                >
                  <svg className="w-3.5 h-3.5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a2 2 0 01-2-2v-1M17 8V5a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l4-4h4a2 2 0 002-2V8z" />
                  </svg>
                  <span className="text-xs font-medium">Normal Sohbet</span>
                </button>
              </div>
            </div>
          )}

          {/* Tool Buttons - Only show when user has recommendations */}
          {hasExistingRecommendations && (
            <div className="relative z-40 px-20 pb-2 pt-2">
              <div className="flex justify-center space-x-2">
              {/* Add Department Tool */}
              <button
                disabled={isTyping}
                className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                  isTyping
                    ? isDarkTheme
                      ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                      : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                    : activeToolMode === 'add_department'
                      ? isDarkTheme
                        ? 'bg-blue-500/20 text-blue-400 border-blue-400/50 shadow-lg shadow-blue-500/25'
                        : 'bg-blue-500/10 text-blue-600 border-blue-400/50 shadow-lg shadow-blue-500/20'
                      : isDarkTheme
                        ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-300 border-white/10 hover:border-white/20 hover:scale-105 active:scale-95'
                        : 'bg-white/30 hover:bg-white/50 text-gray-600 hover:text-gray-700 border-gray-200/50 hover:border-gray-300/50 hover:scale-105 active:scale-95'
                }`}
                onClick={() => !isTyping && handleToolModeSelection('add_department')}
              >
                <svg className="w-3.5 h-3.5 transition-transform group-hover:rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                <span className="text-xs font-medium">Bölüm Ekle</span>
              </button>

              {/* Chat About List Tool */}
              <button
                disabled={isTyping}
                className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                  isTyping
                    ? isDarkTheme
                      ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                      : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                    : activeToolMode === 'chat_about_list'
                      ? isDarkTheme
                        ? 'bg-blue-500/20 text-blue-400 border-blue-400/50 shadow-lg shadow-blue-500/25'
                        : 'bg-blue-500/10 text-blue-600 border-blue-400/50 shadow-lg shadow-blue-500/20'
                      : isDarkTheme
                        ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-300 border-white/10 hover:border-white/20 hover:scale-105 active:scale-95'
                        : 'bg-white/30 hover:bg-white/50 text-gray-600 hover:text-gray-700 border-gray-200/50 hover:border-gray-300/50 hover:scale-105 active:scale-95'
                }`}
                onClick={() => !isTyping && handleToolModeSelection('chat_about_list')}
              >
                <svg className="w-3.5 h-3.5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span className="text-xs font-medium">Liste Hakkında Konuş</span>
              </button>

              {/* Normal Chat Tool */}
              <button
                disabled={isTyping}
                className={`group flex items-center space-x-1.5 px-3 py-2 rounded-xl transition-all duration-300 backdrop-blur-xl border ${
                  isTyping
                    ? isDarkTheme
                      ? 'bg-gray-600/20 text-gray-500 border-gray-500/20 cursor-not-allowed opacity-50'
                      : 'bg-gray-300/20 text-gray-400 border-gray-300/20 cursor-not-allowed opacity-50'
                    : activeToolMode === 'normal_chat'
                      ? isDarkTheme
                        ? 'bg-blue-500/20 text-blue-400 border-blue-400/50 shadow-lg shadow-blue-500/25'
                        : 'bg-blue-500/10 text-blue-600 border-blue-400/50 shadow-lg shadow-blue-500/20'
                      : isDarkTheme
                        ? 'bg-white/5 hover:bg-white/10 text-gray-400 hover:text-gray-300 border-white/10 hover:border-white/20 hover:scale-105 active:scale-95'
                        : 'bg-white/30 hover:bg-white/50 text-gray-600 hover:text-gray-700 border-gray-200/50 hover:border-gray-300/50 hover:scale-105 active:scale-95'
                }`}
                onClick={() => !isTyping && handleToolModeSelection('normal_chat')}
              >
                <svg className="w-3.5 h-3.5 transition-transform group-hover:scale-110" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a2 2 0 01-2-2v-1M17 8V5a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l4-4h4a2 2 0 002-2V8z" />
                </svg>
                <span className="text-xs font-medium">Normal Sohbet</span>
              </button>
              </div>
            </div>
          )}

          {/* Enhanced Input Area */}
          <div className="relative z-40 px-20 pb-0">
            <div className="relative">
              <div className={`absolute inset-0 ${isDarkTheme ? 'bg-gradient-to-r from-purple-500/20 via-blue-500/20 to-cyan-500/20' : 'bg-gradient-to-r from-blue-200/30 via-purple-200/30 to-cyan-200/30'} rounded-3xl blur-xl`}></div>
              <div className={`relative ${themeStyles.inputArea}`}>
                <div className="flex items-end space-x-4 px-6 pt-4">
                  <div className="flex-1 relative">
                    <textarea
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder={
                        isTyping
                          ? "AI düşünüyor, lütfen bekleyin..."
                          : chatMode === 'choice' 
                            ? "Lütfen araç butonlarından birini seçiniz..." 
                          : chatMode === 'preference'
                              ? "Bölüm ekleme modunda - yukarıdaki kutucukları kullanın"
                              : activeToolMode === 'chat_about_list'
                                ? "Tercih listeniz hakkında soru sorun..."
                                : activeToolMode === 'normal_chat'
                                  ? "Normal sohbet - üniversiteler hakkında soru sorun..."
                                  : hasExistingRecommendations && !activeToolMode
                                    ? "Lütfen araç butonlarından birini seçin..."
                                    : (!hasExistingRecommendations && (activeToolMode === null || activeToolMode === 'create_list'))
                                      ? "Sohbet etmek için 'Normal Sohbet' butonunu seçin..."
                            : "Mesajınızı buraya yazın..."
                      }
                      disabled={
                        chatMode === 'choice' || 
                        chatMode === 'preference' || 
                        // Disable if showing four-button layout but no chat mode selected
                        (!hasExistingRecommendations && (activeToolMode === null || activeToolMode === 'create_list'))
                      }
                      className={`w-full resize-none border-none outline-none bg-transparent max-h-32 text-sm font-medium ${themeStyles.inputText} focus:ring-0 focus:outline-none focus:border-none focus:shadow-none ${
                        (chatMode === 'choice' || 
                         chatMode === 'preference' || 
                         (!hasExistingRecommendations && (activeToolMode === null || activeToolMode === 'create_list'))
                        ) ? 'opacity-50 cursor-not-allowed' : ''
                      }`}
                      rows={1}
                      style={{
                        minHeight: '50px',
                        height: 'auto',
                        outline: 'none',
                        boxShadow: 'none',
                        border: 'none'
                      }}
                      onInput={(e) => {
                        const target = e.target as HTMLTextAreaElement;
                        target.style.height = 'auto';
                        target.style.height = target.scrollHeight + 'px';
                      }}
                    />
                  </div>
                  
                  {/* Enhanced Send Button */}
                  <button
                    onClick={handleSendMessage}
                    disabled={
                      chatMode === 'choice' ||
                      chatMode === 'preference' ||
                      !inputText.trim() || 
                      inputText.trim().length === 0 || 
                      inputText.trim().length > 400 || 
                      isTyping || 
                      (chatMode === 'regular' && (remainingMessages === null || remainingMessages <= 0))
                    }
                    className={`
                      relative overflow-hidden p-4 rounded-2xl transition-all duration-300 flex items-center justify-center group
                      ${(chatMode === 'regular' && inputText.trim() && inputText.trim().length > 0 && inputText.trim().length <= 400 && !isTyping && remainingMessages !== null && remainingMessages > 0)
                        ? isDarkTheme 
                          ? 'bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-500 text-white shadow-xl shadow-purple-500/25 hover:shadow-2xl hover:shadow-purple-500/40 hover:scale-105 active:scale-95 cursor-pointer'
                          : 'bg-gradient-to-r from-blue-600 via-purple-600 to-blue-700 text-white shadow-xl shadow-blue-500/30 hover:shadow-2xl hover:shadow-blue-600/50 hover:scale-105 active:scale-95 cursor-pointer'
                        : isDarkTheme
                          ? 'bg-gray-600/50 text-gray-400 cursor-not-allowed'
                          : 'bg-gray-300/70 text-gray-500 cursor-not-allowed'
                      }
                    `}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-500"></div>
                    <svg className="w-6 h-6 relative z-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                    </svg>
                  </button>
                </div>
                
                {/* Enhanced Input Footer */}
                <div className={`px-6 pb-2 flex items-center justify-between text-xs ${themeStyles.inputFooter}`}>
                  <div className="flex items-center space-x-4">
                    <span>
                      {chatMode === 'choice' 
                        ? 'Lütfen yukarıdan bir seçenek seçiniz'
                        : chatMode === 'preference'
                          ? 'Tercih toplama modunda - yukarıdaki kutucukları kullanın'
                          : 'Göndermek için Enter • Yeni satır için Shift + Enter'
                      }
                    </span>
                    {chatMode === 'regular' && remainingMessages !== null && remainingMessages <= 0 && (
                      <span className="text-red-500 font-medium">
                        • Mesaj krediniz tükendi! 
                        <button 
                          onClick={() => router.push('/choose-plan')}
                          className="cursor-pointer ml-1 underline hover:no-underline"
                        >
                          Plan Seç
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-4">
                    <span className={inputText.length > 300 ? 'text-orange-400' : ''}>
                      {inputText.length}/400
                    </span>
                    {chatMode === 'regular' && remainingMessages !== null && (
                      <span className={`font-medium ${
                        remainingMessages <= 0 
                          ? 'text-red-500' 
                          : remainingMessages <= 5 
                            ? 'text-orange-500' 
                            : 'text-green-500'
                      }`}>
                        {remainingMessages} mesaj kaldı
                      </span>
                    )}
                  </div>
                  </div>
                </div>
                
                {/* AI Disclaimer */}
                <div className={`py-1 pb-0 border-t ${isDarkTheme ? 'border-gray-700/50' : 'border-gray-200/50'}`}>
                  <p className={`text-xs text-center ${isDarkTheme ? 'text-gray-400' : 'text-gray-500'}`}>
                    AI Rehberim hata yapabilir. Kritik kararlar alırken bilgileri doğrulayın.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Floating Menu */}
        <FloatingMenu
          onExportPDF={handleExportPDF}
          onClearChat={handleClearChat}
          onToggleTheme={handleToggleTheme}
        />


      </div>
    </div>
  );
}

