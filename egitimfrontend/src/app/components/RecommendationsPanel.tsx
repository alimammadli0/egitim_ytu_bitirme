'use client';

import { useState, useEffect, useMemo } from 'react';
import { ChatDatabase } from '../utils/chatDatabase';
import { ChatExporter } from '../utils/export';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { type Recommendation } from '../utils/chatDatabase';

interface RecommendationsPanelProps {
  isOpen: boolean;
  onCloseAction: () => void;
  isDarkTheme: boolean;
  refreshTrigger?: number; // Add a refresh trigger prop
}

interface SortableItemProps {
  id: string;
  recommendation: Recommendation;
  isDarkTheme: boolean;
  isEditMode: boolean;
  getCategoryColor: (category: string, isDarkTheme: boolean) => string;
  getScoreTypeColor: (scoreType: string, isDarkTheme: boolean) => string;
  parseScore: (score: string) => number;
  onRemove?: (id: string) => void;
}

function SortableItem({ 
  id, 
  recommendation, 
 
  isDarkTheme, 
  isEditMode,
  getCategoryColor, 
  getScoreTypeColor, 
  parseScore,
  onRemove 
}: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative rounded-lg p-3 transition-all duration-300 border ${
        isDarkTheme
          ? 'bg-gray-800/40 border-gray-700/50'
          : 'bg-white/60 border-gray-200/50'
      } shadow-sm backdrop-blur-sm ${
        isDragging ? 'z-50 shadow-lg' : ''
      }`}
    >
      {/* Drag Handle - Only visible in edit mode */}
      {isEditMode && (
        <div
          {...attributes}
          {...listeners}
          className={`absolute left-1 top-1/2 transform -translate-y-1/2 cursor-grab active:cursor-grabbing p-1 rounded transition-colors ${
            isDarkTheme ? 'text-gray-400 hover:text-gray-300' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8h16M4 16h16" />
          </svg>
        </div>
      )}
      
      <div className={`space-y-2 ${isEditMode ? 'ml-6' : ''}`}>
        {/* Header with University and Department */}
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h4 className={`font-bold text-sm truncate ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
              {recommendation.university}
            </h4>
            <p className={`text-xs font-medium ${isDarkTheme ? 'text-blue-400' : 'text-blue-600'}`}>
              {recommendation.department}
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {/* Score Type Badge */}
            <div className={`px-2 py-1 rounded-full text-xs font-bold ${getScoreTypeColor(recommendation.score_type, isDarkTheme)}`}>
              {recommendation.score_type}
            </div>
            {/* Remove Button - Only visible in edit mode */}
            {isEditMode && onRemove && (
              <button
                onClick={() => onRemove(id)}
                className={`p-1 rounded-full transition-colors hover:scale-110 ${
                  isDarkTheme 
                    ? 'text-red-400 hover:text-red-300 hover:bg-red-900/20' 
                    : 'text-red-500 hover:text-red-600 hover:bg-red-50'
                }`}
                title="Bu tercihi kaldır"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Category Badge */}
        <div className={`inline-flex px-2 py-1 rounded-lg text-xs font-medium border ${getCategoryColor(recommendation.category, isDarkTheme)}`}>
          {recommendation.category}
        </div>

        {/* Compact Info Grid - 3 Left, 3 Right */}
        <div className="flex space-x-4 text-xs">
          {/* Left Side - 3 items */}
          <div className="flex-1 space-y-1">
            <div className={`flex items-center space-x-1 ${isDarkTheme ? 'text-purple-400' : 'text-purple-600'}`}>
              <span>🏫</span>
              <span className="truncate">{recommendation.faculty}</span>
            </div>
            <div className={`flex items-center space-x-1 ${isDarkTheme ? 'text-gray-300' : 'text-gray-700'}`}>
              <span>🌐</span>
              <span>{recommendation.language}</span>
            </div>
            <div className={`flex items-center space-x-1 ${isDarkTheme ? 'text-orange-400' : 'text-orange-600'}`}>
              <span>{recommendation.university_type === 'Devlet' ? '🏛️' : '🏢'}</span>
              <span>{recommendation.university_type === 'Devlet' ? 'Devlet' : 'Vakıf'}</span>
            </div>
            <div className={`flex items-center space-x-1 ${isDarkTheme ? 'text-emerald-400' : 'text-emerald-600'}`}>
              <span>💰</span>
              <span>{recommendation.scholarship_type}</span>
            </div>
          </div>
          
          {/* Right Side - 3 items (right-aligned) */}
          <div className="flex-1 space-y-1">
            <div className={`flex items-center justify-end space-x-1 ${isDarkTheme ? 'text-green-400' : 'text-green-600'}`}>
              <span>{recommendation.ranking.toLocaleString()}</span>
              <span>🏆</span>
            </div>
            <div className={`flex items-center justify-end space-x-1 ${isDarkTheme ? 'text-gray-300' : 'text-gray-700'}`}>
              <span>{parseScore(recommendation.min_score).toFixed(2)}</span>
              <span>📊</span>
            </div>
            <div className={`flex items-center justify-end space-x-1 ${isDarkTheme ? 'text-yellow-400' : 'text-yellow-600'}`}>
              <span>{recommendation.city}</span>
              <span>📍</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function RecommendationsPanel({ isOpen, onCloseAction: onClose, isDarkTheme, refreshTrigger }: RecommendationsPanelProps) {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [editableRecommendations, setEditableRecommendations] = useState<Recommendation[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const chatDatabase = useMemo(() => new ChatDatabase(), []);

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Fetch user recommendations on component mount
  useEffect(() => {
    const fetchRecommendations = async () => {
      if (!isOpen) return;
      
      setLoading(true);
      try {
        const { recommendations: userRecommendations, error } = await chatDatabase.getUserRecommendations();
        
        if (error) {
          console.error('Error fetching recommendations:', error);
        } else if (userRecommendations && userRecommendations.length > 0) {
          // Use real user recommendations
          setRecommendations(userRecommendations);
        } else {
          // No recommendations found, show empty state
          setRecommendations([]);
        }
      } catch (error) {
        console.error('Error fetching recommendations:', error);
        setRecommendations([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommendations();
  }, [isOpen, chatDatabase, refreshTrigger]); // Add refreshTrigger to dependencies

  // Sync editable recommendations when recommendations change
  useEffect(() => {
    if (!isEditMode) {
      setEditableRecommendations(recommendations);
    }
  }, [recommendations, isEditMode]);

  // Helper function to convert min_score to number
  const parseScore = (score: string): number => {
    // Handle Turkish decimal format (comma as decimal separator)
    return parseFloat(score.replace(',', '.')) || 0;
  };

  // Helper function to get category color
  const getCategoryColor = (category: string, isDarkTheme: boolean) => {
    const categoryColors = {
      'Güvenli Tercih': isDarkTheme ? 'text-green-400 bg-green-900/20 border-green-600/30' : 'text-green-700 bg-green-50 border-green-200',
      'Gerçekçi Tercih': isDarkTheme ? 'text-blue-400 bg-blue-900/20 border-blue-600/30' : 'text-blue-700 bg-blue-50 border-blue-200',
      'Zor Tercih': isDarkTheme ? 'text-orange-400 bg-orange-900/20 border-orange-600/30' : 'text-orange-700 bg-orange-50 border-orange-200',
      'Riskli Tercih': isDarkTheme ? 'text-red-400 bg-red-900/20 border-red-600/30' : 'text-red-700 bg-red-50 border-red-200'
    };
    return categoryColors[category as keyof typeof categoryColors] || (isDarkTheme ? 'text-gray-400 bg-gray-900/20 border-gray-600/30' : 'text-gray-700 bg-gray-50 border-gray-200');
  };

  // Helper function to get score type color
  const getScoreTypeColor = (scoreType: string, isDarkTheme: boolean) => {
    const scoreTypeColors = {
      'EA': isDarkTheme ? 'text-purple-400 bg-purple-900/20' : 'text-purple-700 bg-purple-100',
      'SAY': isDarkTheme ? 'text-emerald-400 bg-emerald-900/20' : 'text-emerald-700 bg-emerald-100',
      'SOZ': isDarkTheme ? 'text-amber-400 bg-amber-900/20' : 'text-amber-700 bg-amber-100',
      'DİL': isDarkTheme ? 'text-rose-400 bg-rose-900/20' : 'text-rose-700 bg-rose-100',
      'TYT': isDarkTheme ? 'text-cyan-400 bg-cyan-900/20' : 'text-cyan-700 bg-cyan-100'
    };
    return scoreTypeColors[scoreType as keyof typeof scoreTypeColors] || (isDarkTheme ? 'text-gray-400 bg-gray-900/20' : 'text-gray-700 bg-gray-100');
  };

  // Drag and drop handler
  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (active.id !== over?.id) {
      setEditableRecommendations((items) => {
        const oldIndex = items.findIndex((item) => 
          (item.id ? String(item.id) : `${item.university}-${item.department}`) === active.id
        );
        const newIndex = items.findIndex((item) => 
          (item.id ? String(item.id) : `${item.university}-${item.department}`) === over?.id
        );

        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  // Toggle edit mode
  const toggleEditMode = () => {
    if (!isEditMode) {
      // Entering edit mode - copy current recommendations
      setEditableRecommendations([...sortedRecommendations]);
    }
    setIsEditMode(!isEditMode);
  };

  // Save reordered recommendations
  const saveReorderedRecommendations = async () => {
    setIsSaving(true);
    try {
      // Assign custom_order values to maintain the current arrangement
      const reorderedWithCustomOrder = editableRecommendations.map((recommendation, index) => ({
        ...recommendation,
        custom_order: index
      }));

      const { success, error } = await chatDatabase.saveUserRecommendations(reorderedWithCustomOrder);
      
      if (success) {
        // Refresh the recommendations from the database to ensure sync
        await refreshRecommendations();
        setIsEditMode(false);
      } else {
        console.error('Error saving recommendations:', error);
        // Optionally show user-friendly error message
      }
    } catch (error) {
      console.error('Error saving recommendations:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Refresh recommendations from database
  const refreshRecommendations = async () => {
    try {
      const { recommendations: freshRecommendations, error } = await chatDatabase.getUserRecommendations();
      
      if (error) {
        console.error('Error refreshing recommendations:', error);
      } else if (freshRecommendations && freshRecommendations.length > 0) {
        setRecommendations(freshRecommendations);
      }
    } catch (error) {
      console.error('Error refreshing recommendations:', error);
    }
  };

  // Cancel edit mode
  const cancelEditMode = () => {
    setEditableRecommendations([...sortedRecommendations]);
    setIsEditMode(false);
  };

  // Remove recommendation from editable list
  const removeRecommendation = (itemId: string) => {
    setItemToDelete(itemId);
    setShowDeleteConfirm(true);
  };

  // Confirm delete recommendation
  const confirmDeleteRecommendation = () => {
    if (itemToDelete) {
      setEditableRecommendations(prev => 
        prev.filter(recommendation => {
          const id = recommendation.id ? String(recommendation.id) : `${recommendation.university}-${recommendation.department}`;
          return id !== itemToDelete;
        })
      );
      setShowDeleteConfirm(false);
      setItemToDelete(null);
    }
  };

  // Cancel delete
  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setItemToDelete(null);
  };

  // Reset to default ranking order
  const resetToDefaultOrder = async () => {
    setIsSaving(true);
    try {
      // Remove custom_order from all recommendations
      const resetRecommendations = recommendations.map(recommendation => {
        // Intentionally destructure and ignore custom_order to remove it from the object
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { custom_order, ...rest } = recommendation;
        return rest;
      });

      const { success, error } = await chatDatabase.saveUserRecommendations(resetRecommendations);
      
      if (success) {
        // Refresh the recommendations from the database to ensure sync
        await refreshRecommendations();
        setIsEditMode(false);
      } else {
        console.error('Error resetting recommendations:', error);
      }
    } catch (error) {
      console.error('Error resetting recommendations:', error);
    } finally {
      setIsSaving(false);
    }
  };

  // Check if any recommendations have custom ordering
  const hasCustomOrder = recommendations.some(rec => rec.custom_order !== undefined);

  const sortedRecommendations = recommendations
    .sort((a, b) => {
      // First check if we have custom ordering for both items
      if (a.custom_order !== undefined && b.custom_order !== undefined) {
        return a.custom_order - b.custom_order;
      }
      
      // If one has custom order and other doesn't, prioritize custom ordered items
      if (a.custom_order !== undefined && b.custom_order === undefined) {
        return -1; // a comes first
      }
      if (a.custom_order === undefined && b.custom_order !== undefined) {
        return 1; // b comes first
      }
      
      // If neither has custom order, sort by ranking (lower = better)
      return a.ranking - b.ranking;
    });

  // Export recommendations as PDF
  const handleExportRecommendations = async () => {
    if (sortedRecommendations.length === 0) {
      return;
    }

    setIsExporting(true);
    try {
      // Convert recommendations to message format for the existing PDF exporter
      const exportMessages = [
        {
          id: 'header',
          text: '🎯 Tercih Listem - AI Rehberim Önerisi',
          isUser: false,
          timestamp: new Date()
        },
        {
          id: 'info',
          text: `📊 Toplam ${sortedRecommendations.length} tercih önerisi\n📅 Oluşturulma tarihi: ${new Date().toLocaleDateString('tr-TR')}`,
          isUser: false,
          timestamp: new Date()
        }
      ];

      // Add each recommendation as a formatted message
      sortedRecommendations.forEach((rec, index) => {
        const scoreFormatted = rec.min_score.replace('.', ',');
        const message = {
          id: `rec-${index}`,
          text: `${index + 1}. ${rec.university} - ${rec.department}
🏛️ Fakülte: ${rec.faculty}
📍 Şehir: ${rec.city}
📊 Puan: ${scoreFormatted} (${rec.score_type})
🎓 ${rec.scholarship_type} • ${rec.university_type}
🌐 ${rec.language}
📈 Sıralama: ${rec.ranking}
🏷️ ${rec.category}`,
          isUser: false,
          timestamp: new Date()
        };
        exportMessages.push(message);
      });

      const result = await ChatExporter.exportAsPDF(exportMessages, { 
        format: 'pdf', 
        includeTimestamps: false, 
        includeStats: false 
      });

      if (!result.success) {
        console.error('PDF dışa aktarma başarısız:', result.error);
      }
    } catch (error) {
      console.error('PDF dışa aktarma hatası:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      {/* Export Loading Overlay */}
      {isExporting && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-sm flex items-center justify-center">
          <div className="bg-white/10 backdrop-blur-xl rounded-2xl p-8 text-center border border-white/20">
            <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 flex items-center justify-center">
              <svg className="w-6 h-6 text-white animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4" />
              </svg>
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">PDF Oluşturuluyor</h3>
            <p className="text-gray-300 text-sm">Tercih listeniz PDF formatında hazırlanıyor...</p>
          </div>
        </div>
      )}

      {/* Overlay for mobile */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Recommendations Panel - Fixed to left side with spacing */}
      <div className={`w-96 h-[calc(99vh-6rem)] fixed left-0 top-24 z-50 backdrop-blur-xl border-r rounded-r-2xl shadow-2xl transform transition-transform duration-300 flex flex-col ${
        isDarkTheme
          ? 'bg-gray-900/95 border-gray-700/50'
          : 'bg-white/95 border-gray-200/50'
      } ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        
        {/* Header */}
        <div className={`p-2 border-b ${isDarkTheme ? 'border-gray-700/50' : 'border-gray-200/50'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-green-500 via-blue-500 to-purple-500 flex items-center justify-center shadow-lg">
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                </svg>
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  Önerilen Tercihler
                </h3>
                <p className={`text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>
                  {isEditMode ? 'Düzenleme modunda' : 'Size özel seçildi'}
                </p>
              </div>
              <div className="flex flex-col items-center ml-12">
                <div className={`text-lg font-bold ${isDarkTheme ? 'text-blue-400' : 'text-blue-600'}`}>
                  {loading ? '...' : (isEditMode ? editableRecommendations.length : sortedRecommendations.length)}
                </div>
                <div className={`text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>Öneri</div>
              </div>
              <div className="flex flex-col items-center ml-2">
                <div className={`text-lg font-bold ${isDarkTheme ? 'text-purple-400' : 'text-purple-600'}`}>
                  {(isEditMode ? editableRecommendations : sortedRecommendations).filter((r: Recommendation) => r.university_type === 'Devlet').length}/{(isEditMode ? editableRecommendations : sortedRecommendations).filter((r: Recommendation) => r.university_type === 'Vakıf').length}
                </div>
                <div className={`text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>D/V</div>
              </div>
            </div>
            <button
              onClick={onClose}
              className={`cursor-pointer p-1.5 rounded-lg transition-colors ${
                isDarkTheme
                  ? 'hover:bg-gray-700/50 text-gray-400 hover:text-white'
                  : 'hover:bg-gray-100 text-gray-500 hover:text-gray-700'
              }`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Recommendations List */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden px-2 pt-2">
          {loading ? (
            // Loading State
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className={`animate-spin rounded-full h-8 w-8 border-b-2 mx-auto mb-3 ${
                  isDarkTheme ? 'border-purple-500' : 'border-blue-500'
                }`}></div>
                <p className={`text-sm ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>
                  Tercihleriniz yükleniyor...
                </p>
              </div>
            </div>
          ) : sortedRecommendations.length === 0 ? (
            // Empty State
            <div className="flex items-center justify-center py-8">
              <div className="text-center">
                <div className={`w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center ${
                  isDarkTheme ? 'bg-gray-700/50' : 'bg-gray-100'
                }`}>
                  <svg className={`w-8 h-8 ${isDarkTheme ? 'text-gray-500' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
                <h3 className={`text-sm font-medium mb-2 ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  Henüz tercih öneriniz yok
                </h3>
                <p className={`text-xs ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'} max-w-48`}>
                  Kişiselleştirilmiş öneriler almak için tercih belirleme sürecini tamamlayın.
                </p>
              </div>
            </div>
          ) : (
            // Recommendations List with Drag and Drop
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={(isEditMode ? editableRecommendations : sortedRecommendations).map(
                  (recommendation) => recommendation.id ? String(recommendation.id) : `${recommendation.university}-${recommendation.department}`
                )}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-3 pb-3">
                  {(isEditMode ? editableRecommendations : sortedRecommendations).map((recommendation: Recommendation, index: number) => {
                    const itemId = recommendation.id ? String(recommendation.id) : `${recommendation.university}-${recommendation.department}`;
                    return (
                      <SortableItem
                        key={`${itemId}-${index}`}
                        id={itemId}
                        recommendation={recommendation}

                        isDarkTheme={isDarkTheme}
                        isEditMode={isEditMode}
                        getCategoryColor={getCategoryColor}
                        getScoreTypeColor={getScoreTypeColor}
                        parseScore={parseScore}
                        onRemove={isEditMode ? removeRecommendation : undefined}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {/* Fixed Footer Actions */}
        <div className={`p-3 border-t ${isDarkTheme ? 'border-gray-700/50' : 'border-gray-200/50'}`}>
          {!isEditMode ? (
            <>
              {/* Show custom order indicator if exists */}
              {hasCustomOrder && (
                <div className={`mb-2 text-center text-xs ${isDarkTheme ? 'text-blue-400' : 'text-blue-600'}`}>
                  📌 Özel sıralama aktif
                </div>
              )}
              <div className="flex space-x-2">
                <button 
                  onClick={handleExportRecommendations}
                  disabled={isExporting || loading || sortedRecommendations.length === 0}
                  className={`cursor-pointer flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-300 ${
                    isExporting || loading || sortedRecommendations.length === 0
                      ? isDarkTheme
                        ? 'bg-gray-700/50 text-gray-500 cursor-not-allowed'
                        : 'bg-gray-200/50 text-gray-400 cursor-not-allowed'
                      : isDarkTheme
                        ? 'bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white'
                        : 'bg-gradient-to-r from-purple-500 to-blue-500 hover:from-purple-600 hover:to-blue-600 text-white'
                  } shadow-lg hover:shadow-xl`}>
                  {isExporting ? '📄 İndiriliyor...' : '📄 Detaylı Rapor İndir'}
                </button>
                <button 
                  onClick={toggleEditMode}
                  disabled={loading || sortedRecommendations.length === 0}
                  className={`cursor-pointer flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-300 border ${
                    loading || sortedRecommendations.length === 0
                      ? isDarkTheme 
                        ? 'border-gray-700 bg-gray-800/50 text-gray-500 cursor-not-allowed'
                        : 'border-gray-200 bg-gray-100/50 text-gray-400 cursor-not-allowed'
                      : isDarkTheme
                        ? 'border-gray-600 hover:bg-gray-700/50 text-gray-300 hover:text-white'
                        : 'border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-gray-900'
                  }`}
                >
                  🔄 Listeyi Düzenle
                </button>
              </div>
            </>
          ) : (
            <div className="flex space-x-2">
              <button 
                onClick={cancelEditMode}
                disabled={isSaving}
                className={`cursor-pointer flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-300 border ${
                  isSaving
                    ? isDarkTheme 
                      ? 'border-gray-700 bg-gray-800/50 text-gray-500 cursor-not-allowed'
                      : 'border-gray-200 bg-gray-100/50 text-gray-400 cursor-not-allowed'
                    : isDarkTheme
                      ? 'border-gray-600 hover:bg-gray-700/50 text-gray-300 hover:text-white'
                      : 'border-gray-300 hover:bg-gray-50 text-gray-700 hover:text-gray-900'
                }`}
              >
                ❌ İptal
              </button>
              {/* Reset button - only show if custom order exists */}
              {hasCustomOrder && (
                <button 
                  onClick={resetToDefaultOrder}
                  disabled={isSaving}
                  className={`cursor-pointer flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-300 border ${
                    isSaving
                      ? isDarkTheme 
                        ? 'border-gray-700 bg-gray-800/50 text-gray-500 cursor-not-allowed'
                        : 'border-gray-200 bg-gray-100/50 text-gray-400 cursor-not-allowed'
                      : isDarkTheme
                        ? 'border-orange-600 hover:bg-orange-700/20 text-orange-400 hover:text-orange-300'
                        : 'border-orange-400 hover:bg-orange-50 text-orange-600 hover:text-orange-700'
                  }`}
                >
                  {isSaving ? '⏳ Sıfırlanıyor...' : '🔄 Varsayılan Sıralamaya Dön'}
                </button>
              )}
              <button 
                onClick={saveReorderedRecommendations}
                disabled={isSaving}
                className={`cursor-pointer flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-all duration-300 ${
                  isSaving
                    ? isDarkTheme 
                      ? 'bg-gray-700/50 text-gray-500 cursor-not-allowed'
                      : 'bg-gray-200/50 text-gray-400 cursor-not-allowed'
                    : isDarkTheme
                      ? 'bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-white'
                      : 'bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white'
                } shadow-lg hover:shadow-xl`}
              >
                {isSaving ? '⏳ Kaydediliyor...' : '✅ Kaydet'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          {/* Backdrop */}
          <div 
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={cancelDelete}
          />
          
          {/* Modal */}
          <div className={`relative w-full max-w-md p-6 rounded-2xl shadow-2xl ${
            isDarkTheme 
              ? 'bg-gray-800 border border-gray-700' 
              : 'bg-white border border-gray-200'
          }`}>
            {/* Header */}
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <div>
                <h3 className={`text-lg font-semibold ${isDarkTheme ? 'text-white' : 'text-gray-900'}`}>
                  Tercihi Kaldır
                </h3>
                <p className={`text-sm ${isDarkTheme ? 'text-gray-400' : 'text-gray-600'}`}>
                  Bu işlem geri alınamaz
                </p>
              </div>
            </div>

            {/* Content */}
            <div className="mb-6">
              <p className={`text-sm ${isDarkTheme ? 'text-gray-300' : 'text-gray-700'}`}>
                {itemToDelete && (() => {
                  const recommendation = editableRecommendations.find(rec => {
                    const id = rec.id ? String(rec.id) : `${rec.university}-${rec.department}`;
                    return id === itemToDelete;
                  });
                  return recommendation ? (
                    <>
                      <span className="font-medium">&ldquo;{recommendation.university} - {recommendation.department}&rdquo;</span> tercihini listeden kaldırmak istediğinizden emin misiniz?
                    </>
                  ) : 'Bu tercihi listeden kaldırmak istediğinizden emin misiniz?';
                })()}
              </p>
            </div>

            {/* Actions */}
            <div className="flex space-x-3">
              <button
                onClick={cancelDelete}
                className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-colors ${
                  isDarkTheme
                    ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                İptal
              </button>
              <button
                onClick={confirmDeleteRecommendation}
                className="flex-1 py-2.5 px-4 rounded-xl text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition-colors"
              >
                Kaldır
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
} 