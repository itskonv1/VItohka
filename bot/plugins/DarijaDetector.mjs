import { franc } from "franc-min";

export default class DarijaDetector {
  constructor(client) {
    this.client = client;
    this.francMin = franc;
    this.repository = null;
    this.darijaPatterns = {
      greetings: ['salam', 'slm', 'ahlan', 'labas', 'safi', 'mzyan', 'zwin' , 'wesh', 'wesh'],
      questions: ['wach', 'ash', 'kifach', '3lash', 'mata', 'fin', 'mn', 'ashno'],
      verbs: ['bghit', 'bghiti', 'dir', 'ndir', '3tini', 'wri', 'jib', 'chuf', '3awni'],
      nouns: ['chi haja', 'mushkila', 'khdma', 'su2al', 'jawab', 'darija'],
      expressions: ['kayen', 'ma kayen', 'safi', 'mzyan', 'zwin', 'khayb', 'walu'],
      numbers: ['wa7ed', 'juj', 'tlata', 'rb3a', 'khamsa', 'sitta', 'sb3a', 'tamnya', 'ts3a', '3ashra'],
      time: ['daba', 'b3d', 'qbel', 'ghda', '3shiya', 'lila', 'sabah', 'msa'],
      places: ['hna', 'tam', 'fad', 'lbarra', 'ldar', 'lmdrasa', 'l3amal'],
      family: ['baba', 'mama', 'khouya', 'okhti', '3ammi', '3amti', 'jedd', 'jda'],
      emotions: ['fer7an', 'z3lan', '3ayash', 'm3jab', 'ma3jabsh', 'khayf', 'm3jab'],
      language: ['darija', 'darija', 'maghrebi', 'moroccan', 'arabic']
    };
    
    this.darijaIndicators = {
      arabicLetters: /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/,
      latinWithNumbers: /[3-9]/,
      darijaCombinations: /(3t|7a|9a|3a|7i|9i|3i)/,
      wordPatterns: /\b(wa|ma|la|ka|li|bi|fi|3la|mn|b3d|qbel|daba)\b/gi
    };
    
    this.confidenceThreshold = 0.2;
    this.minimumWords = 1;
    
    this.reverseDictionary = {
      'hello': 'salam',
      'hi': 'slm',
      'welcome': 'ahlan',
      'how are you': 'labas',
      'ok': 'safi',
      'good': 'mzyan',
      'beautiful': 'zwin',
      'bad': 'khayb',
      'nothing': 'walu',
      'all': 'kull',
      'everything': 'kullshi',
      'something': 'chi haja',
      'problem': 'mushkila',
      'do you': 'wach',
      'what': 'ash',
      'how': 'kifach',
      'why': '3lash',
      'when': 'mata',
      'where': 'fin',
      'who': 'mn',
      'which': 'ashno',
      'i want': 'bghit',
      'you want': 'bghiti',
      'do': 'dir',
      'i do': 'ndir',
      'give me': '3tini',
      'show': 'wri',
      'bring': 'jib',
      'see': 'chuf',
      'help me': '3awni',
      'i can': 'nqder',
      'i help you': 'n3awnk',
      'let me': 'khallini',
      'you understand': 'katfham',
      'i understood': 'fhemt',
      'now': 'daba',
      'after': 'b3d',
      'before': 'qbel',
      'here': 'hna',
      'there': 'tam',
      'empty': 'fad',
      'outside': 'lbarra',
      'home': 'ldar',
      'father': 'baba',
      'mother': 'mama',
      'brother': 'khouya',
      'sister': 'okhti',
      'uncle': '3ammi',
      'aunt': '3amti',
      'grandfather': 'jedd',
      'grandmother': 'jda',
      'happy': 'fer7an',
      'angry': 'z3lan',
      'tired': '3ayash',
      'liked': 'm3jab',
      'not liked': 'ma3jabsh',
      'scared': 'khayf',
      'pleased': 'm3jab',
      'one': 'wa7ed',
      'two': 'juj',
      'three': 'tlata',
      'four': 'rb3a',
      'five': 'khamsa',
      'six': 'sitta',
      'seven': 'sb3a',
      'eight': 'tamnya',
      'nine': 'ts3a',
      'ten': '3ashra',
      'there is': 'kayen',
      'there is not': 'ma kayen',
      'this': 'hadi',
      'this (fem)': 'hadiya',
      'this (masc)': 'hada',
      'these': 'hadu',
      'i understand': 'katfham',
      'find': '9lbi',
      'i know': 'kan3rf'
    };
  }

  async initializeRepository() {
    if (this.client && !this.repository) {
      const AIRepository = (await import('../database/repositories/aiRepository.mjs')).default;
      this.repository = new AIRepository(this.client);
    }
  }

  detectDarija(text) {
    if (!text || text.length < 2) {
      return { isDarija: false, confidence: 0, reason: 'Text too short' };
    }

    const normalizedText = text.toLowerCase().trim();
    const words = normalizedText.split(/\s+/);
    
    if (words.length < this.minimumWords) {
      return { isDarija: false, confidence: 0, reason: 'Not enough words' };
    }

    const detection = {
      isDarija: false,
      confidence: 0,
      reason: '',
      details: {
        patternMatches: 0,
        totalPatterns: 0,
        francResult: null,
        darijaWords: [],
        mixedLanguage: false
      }
    };

    const patternScore = this.analyzeDarijaPatterns(normalizedText, words);
    detection.details.patternMatches = patternScore.matches;
    detection.details.totalPatterns = patternScore.total;
    detection.details.darijaWords = patternScore.words;
    try {
      const francResult = this.francMin(normalizedText);
      detection.details.francResult = francResult;
      
      if (francResult === 'arb' || francResult === 'ar') {
        detection.details.mixedLanguage = this.detectMixedLanguage(normalizedText);
        detection.confidence += 0.2;
      }
    } catch (error) {
      console.warn('franc-min detection failed:', error.message);
    }

    const patternConfidence = patternScore.matches / Math.max(patternScore.total, 1);
    let confidenceBoost = 0;
    if (normalizedText.includes('darija')) {
      confidenceBoost = 0.5;
    } else if (words.length === 1 && patternScore.matches > 0) {
      confidenceBoost = 0.4; 
    } else if (words.length <= 2 && patternScore.matches > 0) {
      confidenceBoost = 0.3; 
    }
    
    const finalConfidence = (patternConfidence * 0.7) + (detection.confidence * 0.3) + confidenceBoost;

    detection.confidence = Math.min(finalConfidence, 1.0);
    detection.isDarija = detection.confidence >= this.confidenceThreshold;

    if (detection.isDarija) {
      detection.reason = `Darija detected with ${(detection.confidence * 100).toFixed(1)}% confidence`;
    } else {
      detection.reason = `Not Darija (${(detection.confidence * 100).toFixed(1)}% confidence)`;
    }

    return detection;
  }

  analyzeDarijaPatterns(text, words) {
    let matches = 0;
    let total = 0;
    const foundWords = [];

    for (const [category, patterns] of Object.entries(this.darijaPatterns)) {
      for (const pattern of patterns) {
        total++;
        if (text.includes(pattern.toLowerCase())) {
          matches++;
          foundWords.push({ word: pattern, category });
        }
      }
    }

    if (this.darijaIndicators.arabicLetters.test(text)) {
      matches++;
      total++;
    }

    if (this.darijaIndicators.latinWithNumbers.test(text)) {
      matches++;
      total++;
    }

    if (this.darijaIndicators.darijaCombinations.test(text)) {
      matches++;
      total++;
    }

    const wordPatternMatches = (text.match(this.darijaIndicators.wordPatterns) || []).length;
    if (wordPatternMatches > 0) {
      matches += Math.min(wordPatternMatches, 3);
      total += 3;
    }

    return { matches, total, words: foundWords };
  }

  detectMixedLanguage(text) {
    const hasArabic = this.darijaIndicators.arabicLetters.test(text);
    const hasLatin = /[a-zA-Z]/.test(text);
    const hasNumbers = /[3-9]/.test(text);
    const hasFrench = /(bonjour|merci|comment|pourquoi|avec|sans|pour|dans|sur|sous)/i.test(text);
    const hasEnglish = /(hello|hi|how|what|where|when|why|who|which)/i.test(text);

    return (hasArabic && hasLatin) || (hasNumbers && hasLatin) || (hasFrench && hasArabic) || (hasEnglish && hasArabic);
  }

  extractDarijaWords(text) {
    const normalizedText = text.toLowerCase();
    const foundWords = [];

    for (const [category, patterns] of Object.entries(this.darijaPatterns)) {
      for (const pattern of patterns) {
        if (normalizedText.includes(pattern.toLowerCase())) {
          foundWords.push({ word: pattern, category });
        }
      }
    }

    return foundWords;
  }

  translateDarijaToEnglish(text, customDictionary = {}) {
    const dictionary = {
      'salam': 'hello',
      'slm': 'hi',
      'ahlan': 'welcome',
      'labas': 'how are you',
      'safi': 'ok',
      'mzyan': 'good',
      'zwin': 'beautiful',
      'khayb': 'bad',
      'walu': 'nothing',
      'kull': 'all',
      'kullshi': 'everything',
      'chi haja': 'something',
      'mushkila': 'problem',
      'wach': 'do you',
      'ash': 'what',
      'kifach': 'how',
      '3lash': 'why',
      'mata': 'when',
      'fin': 'where',
      'mn': 'who',
      'ashno': 'which',
      'bghit': 'i want',
      'bghiti': 'you want',
      'dir': 'do',
      'ndir': 'i do',
      '3tini': 'give me',
      'wri': 'show',
      'jib': 'bring',
      'chuf': 'see',
      '3awni': 'help me',
      'nqder': 'i can',
      'ndir': 'i do',
      'n3awnk': 'i help you',
      'khallini': 'let me',
      'katfham': 'you understand',
      'fhemt': 'i understood',
      'daba': 'now',
      'b3d': 'after',
      'qbel': 'before',
      'hna': 'here',
      'tam': 'there',
      'fad': 'empty',
      'lbarra': 'outside',
      'ldar': 'home',
      'baba': 'father',
      'mama': 'mother',
      'khouya': 'brother',
      'okhti': 'sister',
      '3ammi': 'uncle',
      '3amti': 'aunt',
      'jedd': 'grandfather',
      'jda': 'grandmother',
      'fer7an': 'happy',
      'z3lan': 'angry',
      '3ayash': 'tired',
      'm3jab': 'liked',
      'ma3jabsh': 'not liked',
      'khayf': 'scared',
      'm3jab': 'pleased',
      'wa7ed': 'one',
      'juj': 'two',
      'tlata': 'three',
      'rb3a': 'four',
      'khamsa': 'five',
      'sitta': 'six',
      'sb3a': 'seven',
      'tamnya': 'eight',
      'ts3a': 'nine',
      '3ashra': 'ten',
      'kayen': 'there is',
      'ma kayen': 'there is not',
      'safi': 'ok',
      'mzyan': 'good',
      'zwin': 'beautiful',
      'khayb': 'bad',
      'walu': 'nothing',
      'kull': 'all',
      'kullshi': 'everything',
      'chi haja': 'something',
      'mushkila': 'problem',
      'hadi': 'this',
      'hadiya': 'this (fem)',
      'hada': 'this (masc)',
      'hadu': 'these',
      ...customDictionary
    };

    let result = text;
    for (const [darija, english] of Object.entries(dictionary)) {
      const regex = new RegExp(`\\b${darija.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      result = result.replace(regex, english);
    }
    
    return result;
  }

  translateEnglishToDarija(text, customDictionary = {}) {
    const dictionary = { ...this.reverseDictionary, ...customDictionary };
    
    let result = text.toLowerCase();
    
    for (const [english, darija] of Object.entries(dictionary)) {
      const regex = new RegExp(`\\b${english.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      result = result.replace(regex, darija);
    }
    
    return result;
  }

  getDetectionStats() {
    return {
      totalPatterns: Object.values(this.darijaPatterns).flat().length,
      categories: Object.keys(this.darijaPatterns).length,
      confidenceThreshold: this.confidenceThreshold,
      minimumWords: this.minimumWords,
      supportedFeatures: [
        'Pattern matching',
        'franc-min integration',
        'Mixed language detection',
        'Translation',
        'Word extraction'
      ]
    };
  }

  setConfidenceThreshold(threshold) {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
  }

  setMinimumWords(minWords) {
    this.minimumWords = Math.max(1, minWords);
  }

  async learnFromInteraction(userId, originalText, translatedText, language, success = true, confidence = 0.8) {
    await this.initializeRepository();
    if (!this.repository) return;

    try {
      await this.repository.upsertLearningData({
        userId,
        commandName: 'darija_translation',
        input: originalText,
        success,
        confidence,
        source: 'darija_detector',
        ownerRef: userId,
        stats: { language, translationType: 'darija' },
        meta: { 
          originalText, 
          translatedText, 
          language, 
          detectionMethod: 'pattern_matching',
          timestamp: new Date()
        }
      });

      await this.repository.upsertKnowledge({
        userId,
        topic: 'darija_translation',
        content: `${originalText} -> ${translatedText}`,
        source: 'darija_detector',
        ownerRef: userId,
        stats: { success, confidence },
        meta: { 
          language, 
          translationPair: { original: originalText, translated: translatedText },
          learnedAt: new Date()
        }
      });
    } catch (error) {
      console.error('Error learning from interaction:', error);
    }
  }

  async getUserTranslationHistory(userId, limit = 20) {
    await this.initializeRepository();
    if (!this.repository) return [];

    try {
      const learningData = await this.repository.getLearningData(userId, limit);
      return learningData.filter(item => 
        item.meta?.translationType === 'darija'
      ).map(item => ({
        original: item.meta?.originalText,
        translated: item.meta?.translatedText,
        language: item.meta?.language,
        success: item.stats?.success,
        confidence: item.stats?.confidence,
        timestamp: item.createdAt
      }));
    } catch (error) {
      console.error('Error getting translation history:', error);
      return [];
    }
  }

  async getUserLanguagePreference(userId) {
    await this.initializeRepository();
    if (!this.repository) return 'en';

    try {
      const personality = await this.repository.getPersonality(userId);
      return personality?.meta?.language || 'en';
    } catch (error) {
      console.error('Error getting language preference:', error);
      return 'en';
    }
  }

  async updateUserLanguagePreference(userId, language) {
    await this.initializeRepository();
    if (!this.repository) return;

    try {
      const personality = await this.repository.getPersonality(userId);
      const preferences = personality?.meta?.preferences || {};
      const behavior = personality?.meta?.behavior || {};

      await this.repository.upsertPersonality({
        userId,
        preferences,
        behavior,
        language,
        source: 'darija_detector',
        ownerRef: userId,
        stats: { languageUpdated: true },
        meta: { 
          ...personality?.meta,
          language,
          lastLanguageUpdate: new Date()
        }
      });
    } catch (error) {
      console.error('Error updating language preference:', error);
    }
  }

  async getTranslationStats() {
    await this.initializeRepository();
    if (!this.repository) return { totalTranslations: 0, successRate: 0 };

    try {
      const stats = await this.repository.getAIStats();
      const learningData = await this.repository.listByType('ai_learning', { 
        'meta.translationType': 'darija' 
      });

      const totalTranslations = learningData.length;
      const successfulTranslations = learningData.filter(item => item.stats?.success).length;
      const successRate = totalTranslations > 0 ? successfulTranslations / totalTranslations : 0;

      return {
        totalTranslations,
        successfulTranslations,
        successRate,
        averageConfidence: learningData.reduce((sum, item) => sum + (item.stats?.confidence || 0), 0) / totalTranslations || 0
      };
    } catch (error) {
      console.error('Error getting translation stats:', error);
      return { totalTranslations: 0, successRate: 0 };
    }
  }

  async clearUserData(userId) {
    await this.initializeRepository();
    if (!this.repository) return;

    try {
      await this.repository.deleteLearningData(userId, 'darija_detector');
      await this.repository.deleteKnowledge(userId, 'darija_detector');
    } catch (error) {
      console.error('Error clearing user data:', error);
    }
  }
}