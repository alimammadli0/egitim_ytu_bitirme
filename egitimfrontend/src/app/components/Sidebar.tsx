'use client';

export interface ChatSession {
  id: string;
  title: string;
  lastMessage: string;
  timestamp: Date;
  messageCount: number;
}

interface SidebarProps {
  sessions: ChatSession[];
  currentSessionId: string;
  onSelectSession: (sessionId: string) => void;
  onNewSession: () => void;
  onDeleteSession: (sessionId: string) => void;
  isDarkTheme: boolean;
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({
  sessions,
  currentSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  isDarkTheme,
  isOpen,
  onClose
}: SidebarProps) {
  const formatDate = (date: Date) => {
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 48) {
      return 'Dün';
    } else {
      return date.toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit' });
    }
  };

  const truncateText = (text: string, maxLength: number = 50) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  const themeStyles = {
    overlay: 'bg-black/30 backdrop-blur-none',
    sidebar: isDarkTheme
      ? 'bg-gray-900/95 border-gray-700/50'
      : 'bg-white/95 border-gray-200/50',
    header: isDarkTheme
      ? 'bg-gray-800/80 border-gray-700/50'
      : 'bg-gray-50/80 border-gray-200/50',
    text: isDarkTheme ? 'text-white' : 'text-gray-900',
    subText: isDarkTheme ? 'text-gray-400' : 'text-gray-600',
    sessionItem: isDarkTheme
      ? 'hover:bg-gray-800/60 border-gray-700/30'
      : 'hover:bg-gray-50/80 border-gray-200/30',
    activeSession: isDarkTheme
      ? 'bg-blue-600/20 border-blue-500/50 text-blue-200'
      : 'bg-blue-50/80 border-blue-200/50 text-blue-700',
    newButton: isDarkTheme
      ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700'
      : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700'
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Overlay */}
      <div 
        className={`fixed inset-0 z-60 ${themeStyles.overlay}`}
        onClick={onClose}
      />
      
      {/* Sidebar */}
      <div className={`w-80 h-screen fixed left-0 top-0 z-60 backdrop-blur-sm ${themeStyles.sidebar} border-r shadow-2xl transform transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        {/* Header */}
        <div className={`p-4 border-b ${themeStyles.header}`}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className={`text-lg font-bold ${themeStyles.text}`}>Sohbetler</h2>
              <p className={`text-sm ${themeStyles.subText}`}>{sessions.length} konuşma</p>
            </div>
            <button
              onClick={onClose}
              className={`cursor-pointer p-2 rounded-lg transition-colors ${themeStyles.sessionItem}`}
            >
              <svg className={`w-5 h-5 ${themeStyles.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* New Chat Button */}
        <div className="p-4">
          <button
            onClick={() => {
              onNewSession();
              onClose();
            }}
            className={`cursor-pointer w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-xl ${themeStyles.newButton} text-white shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            <span className="font-medium">Yeni Sohbet</span>
          </button>
        </div>

        {/* Chat Sessions - Simplified */}
        <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-2">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={`group relative p-4 rounded-xl cursor-pointer transition-all duration-200 border ${
                session.id === currentSessionId 
                  ? themeStyles.activeSession 
                  : themeStyles.sessionItem
              }`}
              onClick={() => {
                onSelectSession(session.id);
                onClose();
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <h3 className={`text-sm font-medium ${session.id === currentSessionId ? '' : themeStyles.text} truncate`}>
                    {truncateText(session.title)}
                  </h3>
                  <div className="flex items-center justify-between mt-2">
                    <span className={`text-xs ${session.id === currentSessionId ? 'opacity-70' : themeStyles.subText}`}>
                      {formatDate(session.timestamp)}
                    </span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      session.id === currentSessionId 
                        ? 'bg-blue-200/30' 
                        : isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-200/50'
                    }`}>
                      {session.messageCount} mesaj
                    </span>
                  </div>
                </div>
                
                {/* Delete button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  className="cursor-pointer ml-2 p-1 rounded-md hover:bg-red-500/20 text-red-500 transition-all duration-200"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          ))}
          
          {sessions.length === 0 && (
            <div className="text-center py-8">
              <svg className={`w-12 h-12 mx-auto mb-3 ${themeStyles.subText} opacity-50`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <p className={`text-sm ${themeStyles.subText}`}>Henüz sohbet yok</p>
              <p className={`text-xs ${themeStyles.subText} mt-1`}>Yeni bir sohbet başlatın</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
} 