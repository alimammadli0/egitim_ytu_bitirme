'use client';

import { useState, useRef, useEffect } from 'react';

interface FloatingMenuProps {
  onExportPDF?: () => void;
  onClearChat?: () => void;
  onToggleTheme?: () => void;
}

export default function FloatingMenu({ 
  onExportPDF, 
  onClearChat, 
  onToggleTheme 
}: FloatingMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const mainMenuItems = [
    {
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      ),
      label: 'Sohbeti Temizle',
      action: onClearChat,
      color: 'from-red-500 to-red-600'
    },
    {
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      label: 'PDF Dışa Aktar',
      action: () => {
        if (onExportPDF) {
          onExportPDF();
          setIsOpen(false);
        }
      },
      color: 'from-blue-500 to-blue-600'
    },
    {
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      ),
      label: 'Tema',
      action: onToggleTheme,
      color: 'from-purple-500 to-purple-600'
    },
  ];

  const handleMainButtonClick = () => {
    setIsOpen(!isOpen);
  };

  // Calculate specific positions for the 3 buttons
  const getButtonPosition = (index: number) => {
    switch (index) {
      case 0: // Left of plus button
        return { x: -60, y: 20 };
      case 1: // Top of plus button
        return { x: 20, y: -70 };
      case 2: // Top-left corner of plus button
        return { x: -42, y: -42 };
      default:
        return { x: 0, y: 0 };
    }
  };

  return (
    <div ref={menuRef} className="fixed bottom-6 right-6 z-[50]">
      {/* Glow effect - moved to back */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-500 blur-xl opacity-30 scale-110 animate-pulse -z-10"></div>

      {/* Positioned Menu Items */}
      {mainMenuItems.map((item, index) => {
        const position = getButtonPosition(index);
        
        return (
          <div
            key={index}
            className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ease-out z-50 ${
              isOpen 
                ? 'opacity-100 scale-100' 
                : 'opacity-0 scale-0'
            }`}
            style={{
              transform: isOpen 
                ? `translate(calc(-50% + ${position.x}px), calc(-50% + ${position.y}px)) scale(1)` 
                : 'translate(-50%, -50%) scale(0)',
              transitionDelay: isOpen ? `${index * 0.1}s` : '0s',
            }}
          >
            <button
              onClick={item.action}
              className={`cursor-pointer w-12 h-12 rounded-full bg-gradient-to-r ${item.color} text-white shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-110 active:scale-95 flex items-center justify-center backdrop-blur-sm relative`}
            >
              {item.icon}
            </button>
          </div>
        );
      })}

      {/* Main Toggle Button */}
      <button
        onClick={handleMainButtonClick}
        className={`cursor-pointer relative w-14 h-14 rounded-full bg-gradient-to-r from-purple-500 via-blue-500 to-cyan-500 text-white shadow-2xl hover:shadow-3xl transition-all duration-300 flex items-center justify-center group z-20 ${
          isOpen ? 'rotate-45' : 'rotate-0'
        }`}
      >
        <svg 
          className={`w-6 h-6 transition-transform duration-300 ${isOpen ? 'rotate-45' : 'rotate-0'}`} 
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
        </svg>
        
        {/* Ripple effect */}
        <div className="absolute inset-0 rounded-full bg-white/20 scale-0 group-hover:scale-100 transition-transform duration-300"></div>
      </button>
    </div>
  );
} 