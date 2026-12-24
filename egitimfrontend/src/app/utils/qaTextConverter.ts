// Utility functions to convert different interaction types to human-readable QA text

export interface PreferenceData {
  score_types?: string[];
  score_type_rankings?: { [key: string]: number };
  score_type_careers?: { [key: string]: string };
  score_type_departments?: { [key: string]: string[] };
  university_type?: string;
  scholarship_types?: string[];
  cities?: string[];
  languages?: string[];
}

export interface AddDepartmentData {
  departments: string[];
  city: string;
  scholarships: string[];
  languages: string[];
  score_types: string[];
  min_ranking: number;
  max_ranking: number;
}

/**
 * Convert preference data to human-readable question and answer text
 */
export function convertPreferencesToQAText(preferenceData: PreferenceData): {
  question: string;
  answer: string;
} {
  const question = "Kullanıcı tercihlerini belirtti";
  
  const answerParts: string[] = [];
  
  // Score types and rankings
  if (preferenceData.score_types && preferenceData.score_types.length > 0) {
    answerParts.push(`Puan Türleri: ${preferenceData.score_types.join(', ')}`);
    
    // Add ranking info if available
    if (preferenceData.score_type_rankings) {
      const rankings = Object.entries(preferenceData.score_type_rankings)
        .map(([scoreType, ranking]) => `${scoreType}: ${ranking}`)
        .join(', ');
      answerParts.push(`Sıralamaları: ${rankings}`);
    }
  }
  
  // Departments per score type
  if (preferenceData.score_type_departments) {
    const deptText = Object.entries(preferenceData.score_type_departments)
      .map(([scoreType, departments]) => `${scoreType}: ${departments.join(', ')}`)
      .join(' | ');
    answerParts.push(`Bölüm Tercihleri: ${deptText}`);
  }
  
  // Career goals per score type
  if (preferenceData.score_type_careers) {
    const careerText = Object.entries(preferenceData.score_type_careers)
      .filter(([, career]) => career && career.trim())
      .map(([scoreType, career]) => `${scoreType}: ${career}`)
      .join(' | ');
    if (careerText) {
      answerParts.push(`Kariyer Hedefleri: ${careerText}`);
    }
  }
  
  // University type
  if (preferenceData.university_type) {
    answerParts.push(`Üniversite Türü: ${preferenceData.university_type}`);
  }
  
  // Scholarship types
  if (preferenceData.scholarship_types && preferenceData.scholarship_types.length > 0) {
    answerParts.push(`Burs Türleri: ${preferenceData.scholarship_types.join(', ')}`);
  }
  
  // Cities
  if (preferenceData.cities && preferenceData.cities.length > 0) {
    answerParts.push(`Şehirler: ${preferenceData.cities.join(', ')}`);
  }
  
  // Languages
  if (preferenceData.languages && preferenceData.languages.length > 0) {
    answerParts.push(`Diller: ${preferenceData.languages.join(', ')}`);
  }
  
  const answer = answerParts.length > 0 
    ? `Kullanıcı tercihleri kaydedildi: ${answerParts.join(' | ')}`
    : "Kullanıcı tercihleri kaydedildi";
  
  return { question, answer };
}

/**
 * Convert recommendation list creation to human-readable QA text
 */
export function convertRecommendationCreationToQAText(recommendationCount: number): {
  question: string;
  answer: string;
} {
  const question = "Tercih listemi oluştur";
  const answer = `Tercih listesi oluşturuldu - ${recommendationCount} bölüm önerisi hazırlandı`;
  
  return { question, answer };
}

/**
 * Convert add department data to human-readable QA text
 */
export function convertAddDepartmentToQAText(addDepartmentData: AddDepartmentData, addedCount: number): {
  question: string;
  answer: string;
} {
  const questionParts: string[] = [];
  
  // Build question from form data
  if (addDepartmentData.departments.length > 0) {
    questionParts.push(`Bölümler: ${addDepartmentData.departments.join(', ')}`);
  }
  
  if (addDepartmentData.city) {
    questionParts.push(`Şehir: ${addDepartmentData.city}`);
  }
  
  if (addDepartmentData.scholarships.length > 0) {
    questionParts.push(`Burslar: ${addDepartmentData.scholarships.join(', ')}`);
  }
  
  if (addDepartmentData.languages.length > 0) {
    questionParts.push(`Diller: ${addDepartmentData.languages.join(', ')}`);
  }
  
  if (addDepartmentData.score_types.length > 0) {
    questionParts.push(`Puan Türleri: ${addDepartmentData.score_types.join(', ')}`);
  }
  
  questionParts.push(`Sıralama Aralığı: ${addDepartmentData.min_ranking} - ${addDepartmentData.max_ranking}`);
  
  const question = `Tercih listeme bölüm ekle: ${questionParts.join(' | ')}`;
  const answer = `${addedCount} yeni bölüm tercih listesine eklendi`;
  
  return { question, answer };
}

/**
 * Convert chat interaction to QA text (for normal chat and list chat)
 */
export function convertChatToQAText(userInput: string, aiResponse: string): {
  question: string;
  answer: string;
} {
  // For chat interactions, we save the text as-is but clean it up
  const question = userInput.trim();
  // For AI response, we clean up any markdown formatting for storage
  const answer = aiResponse
    .replace(/\*\*(.*?)\*\*/g, '$1') // Remove bold formatting
    .replace(/\*(.*?)\*/g, '$1') // Remove italic formatting
    .replace(/```[\s\S]*?```/g, '[Kod bloğu]') // Replace code blocks
    .replace(/#{1,6}\s/g, '') // Remove heading markers
    .trim();
  
  return { question, answer };
}