import { franc } from "franc";
import { franc as francMin } from "franc-min";
import { detect as tinyld } from "tinyld";
import DarijaDetector from '../../plugins/DarijaDetector.mjs';

export default class AITranslator {
  constructor(client) {
    this.client = client;
    this.francMin = francMin;
    this.darijaDetector = new DarijaDetector(client);
    
    this.languageMap = {
      'eng': 'en', 'spa': 'es', 'fra': 'fr', 'deu': 'de', 
      'ita': 'it', 'por': 'pt', 'rus': 'ru', 'jpn': 'ja', 
      'kor': 'ko', 'cmn': 'zh', 'arb': 'ar', 'hin': 'hi',
      'nld': 'nl', 'swe': 'sv', 'nor': 'no', 'dan': 'da',
      'fin': 'fi', 'pol': 'pl', 'ces': 'cs', 'hun': 'hu',
      'ma': 'ma' 
    };
    
    this.languageProfiles = {
      en: 'english',
      fr: 'french',
      ar: 'arabic',
      ma: 'darija' 
    };
    
    this.responses = {
      en: {
        greeting: ['Hello! How can I help you?', 'Hi there! What can I do for you?', 'Hey! What would you like to know?'],
        question: ['That\'s an interesting question! Let me help you with that.', 'I understand what you\'re asking. Let me assist you.', 'Great question! Here\'s what I can tell you.'],
        general: ['I\'m here to help! What would you like to do?', 'How can I assist you today?', 'What can I help you with?'],
        error: ['I apologize, but I encountered an issue. Please try again!', 'Something went wrong. Let me help you with something else.', 'I\'m having trouble with that. What else can I do for you?'],
        success: ['Perfect! I\'ve got that sorted for you.', 'Great! That\'s all done.', 'Excellent! I\'ve handled that for you.']
      },
      es: {
        greeting: ['¡Hola! ¿Cómo puedo ayudarte?', '¡Hola! ¿Qué puedo hacer por ti?', '¡Hey! ¿Qué te gustaría saber?'],
        question: ['¡Esa es una pregunta interesante! Déjame ayudarte con eso.', 'Entiendo lo que preguntas. Déjame asistirte.', '¡Excelente pregunta! Te puedo decir esto.'],
        general: ['¡Estoy aquí para ayudar! ¿Qué te gustaría hacer?', '¿Cómo puedo asistirte hoy?', '¿Con qué puedo ayudarte?'],
        error: ['Me disculpo, pero encontré un problema. ¡Por favor intenta de nuevo!', 'Algo salió mal. Déjame ayudarte con otra cosa.', 'Tengo problemas con eso. ¿Qué más puedo hacer por ti?'],
        success: ['¡Perfecto! Ya lo tengo resuelto para ti.', '¡Genial! Ya está todo listo.', '¡Excelente! Ya lo he manejado por ti.']
      },
      fr: {
        greeting: ['Bonjour! Comment puis-je vous aider?', 'Salut! Que puis-je faire pour vous?', 'Hey! Que voudriez-vous savoir?'],
        question: ['C\'est une question intéressante! Laissez-moi vous aider avec ça.', 'Je comprends ce que vous demandez. Laissez-moi vous assister.', 'Excellente question! Voici ce que je peux vous dire.'],
        general: ['Je suis là pour aider! Que voudriez-vous faire?', 'Comment puis-je vous assister aujourd\'hui?', 'Avec quoi puis-je vous aider?'],
        error: ['Je m\'excuse, mais j\'ai rencontré un problème. Veuillez réessayer!', 'Quelque chose s\'est mal passé. Laissez-moi vous aider avec autre chose.', 'J\'ai des difficultés avec ça. Que puis-je faire d\'autre pour vous?'],
        success: ['Parfait! J\'ai réglé ça pour vous.', 'Génial! C\'est tout fait.', 'Excellent! J\'ai géré ça pour vous.']
      },
      ma: {
        greeting: ['Salam! Kifach n3awnk?', 'Ahlan! Ash kaydir?', 'Salam! Wach bghiti chi haja?'],
        question: ['Safi, hadi su2al zwin! Khallini n3awnk.', 'Fhemt ash katqul. Khallini n3awnk.', 'Safi, su2al zwin! Hadi li nqder nqul lik.'],
        general: ['Hna bach n3awnk! Ash bghiti ndir?', 'Kifach n3awnk daba?', 'Bash n3awnk?'],
        error: ['Safi, kan 3andi mushkila. Jarri marra okhra!', 'Chi haja ma mshiyat. Khallini n3awnk b chi haja okhra.', 'Kan 3andi mushkila m3a hadi. Ash nqder ndir?'],
        success: ['Safi! Dert lik hadi!', 'Mzyan! Kmal!', 'Zwin! Khdmt lik!']
      }
    };
  }

  detectLanguage(text) {
    if (!text || text.length < 3) return 'en';
    const darijaDetection = this.darijaDetector.detectDarija(text);
    if (darijaDetection.isDarija) {
      return 'ma';
    }

    if (this.cld3) {
      try {
        const cld3Result = this.cld3.findLanguage(text);
        if (cld3Result && cld3Result.language) {
          const detectedLang = cld3Result.language.toLowerCase();
          const cld3Map = {
            'en': 'en', 'english': 'en',
            'es': 'es', 'spanish': 'es', 'español': 'es',
            'fr': 'fr', 'french': 'fr', 'français': 'fr',
            'de': 'de', 'german': 'de', 'deutsch': 'de',
            'it': 'it', 'italian': 'it', 'italiano': 'it',
            'pt': 'pt', 'portuguese': 'pt', 'português': 'pt',
            'ru': 'ru', 'russian': 'ru', 'русский': 'ru',
            'ja': 'ja', 'japanese': 'ja', '日本語': 'ja',
            'ko': 'ko', 'korean': 'ko', '한국어': 'ko',
            'zh': 'zh', 'chinese': 'zh', '中文': 'zh',
            'ar': 'ar', 'arabic': 'ar', 'العربية': 'ar',
            'hi': 'hi', 'hindi': 'hi', 'हिन्दी': 'hi',
            'nl': 'nl', 'dutch': 'nl', 'nederlands': 'nl',
            'sv': 'sv', 'swedish': 'sv', 'svenska': 'sv',
            'no': 'no', 'norwegian': 'no', 'norsk': 'no',
            'da': 'da', 'danish': 'da', 'dansk': 'da',
            'fi': 'fi', 'finnish': 'fi', 'suomi': 'fi',
            'pl': 'pl', 'polish': 'pl', 'polski': 'pl',
            'cs': 'cs', 'czech': 'cs', 'čeština': 'cs',
            'hu': 'hu', 'hungarian': 'hu', 'magyar': 'hu'
          };
          
          if (cld3Map[detectedLang]) {
            return cld3Map[detectedLang];
          }
        }
      } catch (error) {
        console.warn('cld3 detection failed:', error.message);
      }
    }
    
    try {
      const detected = franc(text);
      return this.languageMap[detected] || 'en';
    } catch {
      return 'en';
    }
  }

  getResponse(type, language = 'en') {
    const langResponses = this.responses[language] || this.responses['en'];
    const responses = langResponses[type] || langResponses['general'];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  translateCommand(command, fromLang, toLang) {
    const translations = {
      'help': {
        en: 'help',
        es: 'ayuda',
        fr: 'aide',
        de: 'hilfe'
      },
      'serverinfo': {
        en: 'serverinfo',
        es: 'infoservidor',
        fr: 'infoserveur',
        de: 'serverinfo'
      },
      'userinfo': {
        en: 'userinfo',
        es: 'infousuario',
        fr: 'infoutilisateur',
        de: 'benutzerinfo'
      }
    };
    
    return translations[command]?.[toLang] || command;
  }

  adaptResponse(response, language, personality) {
    const adaptations = {
      en: {
        formal: response.replace(/I'm/g, 'I am').replace(/can't/g, 'cannot'),
        casual: response.replace(/I am/g, 'I\'m').replace(/cannot/g, 'can\'t'),
        friendly: response.replace(/help/g, 'help out').replace(/assist/g, 'lend a hand')
      },
      es: {
        formal: response.replace(/puedo/g, 'puedo').replace(/te/g, 'usted'),
        casual: response.replace(/usted/g, 'te').replace(/puedo/g, 'puedo'),
        friendly: response.replace(/ayudar/g, 'echar una mano').replace(/asistir/g, 'ayudar')
      }
    };
    
    const langAdaptations = adaptations[language] || adaptations['en'];
    const style = personality?.formality || 'casual';
    return langAdaptations[style] || response;
  }

  extractLanguageFromMessage(message) {
    const content = message.content || '';
    const detected = this.detectLanguage(content);
    
    if (message.guild) {
      const guildLocale = message.guild.preferredLocale;
      if (guildLocale && this.languageMap[guildLocale]) {
        return this.languageMap[guildLocale];
      }
    }
    
    return detected;
  }

  getLocalizedPatterns(language) {
    const patterns = {
      en: {
        help: ['help', 'commands', 'menu', 'list', 'what can you do'],
        command: ['run', 'execute', 'do', 'use', 'call', 'show', 'get'],
        question: ['what', 'how', 'why', 'when', 'where', 'who', 'which'],
        greeting: ['hello', 'hi', 'hey', 'greetings']
      },
      es: {
        help: ['ayuda', 'comandos', 'menu', 'lista', 'que puedes hacer'],
        command: ['ejecutar', 'hacer', 'usar', 'llamar', 'mostrar', 'obtener'],
        question: ['que', 'como', 'por que', 'cuando', 'donde', 'quien', 'cual'],
        greeting: ['hola', 'buenos dias', 'buenas tardes', 'buenas noches']
      },
      fr: {
        help: ['aide', 'commandes', 'menu', 'liste', 'que peux tu faire'],
        command: ['executer', 'faire', 'utiliser', 'appeler', 'montrer', 'obtenir'],
        question: ['que', 'comment', 'pourquoi', 'quand', 'ou', 'qui', 'lequel'],
        greeting: ['bonjour', 'salut', 'bonsoir', 'bonne nuit']
      },
      ma: {
        help: ['3awni', 'commandes', 'menu', 'liste', 'ash nqder ndir', 'wach nqder ndir'],
        command: ['dir', '3tini', 'wri', 'jib', 'chuf', 'bghit'],
        question: ['ash', 'kifach', '3lash', 'mata', 'fin', 'mn', 'ashno'],
        greeting: ['salam', 'ahlan', 'labas', 'safi', 'mzyan']
      }
    };
    
    return patterns[language] || patterns['en'];
  }

  isLanguageSupported(language) {
    return Object.values(this.languageMap).includes(language);
  }

  getSupportedLanguages() {
    return Object.values(this.languageMap);
  }

  formatLocalizedNumber(number, language) {
    const formatters = {
      en: new Intl.NumberFormat('en-US'),
      es: new Intl.NumberFormat('es-ES'),
      fr: new Intl.NumberFormat('fr-FR'),
      de: new Intl.NumberFormat('de-DE')
    };
    
    return formatters[language]?.format(number) || number.toString();
  }

  formatLocalizedDate(date, language) {
    const formatters = {
      en: new Intl.DateTimeFormat('en-US'),
      es: new Intl.DateTimeFormat('es-ES'),
      fr: new Intl.DateTimeFormat('fr-FR'),
      de: new Intl.DateTimeFormat('de-DE')
    };
    
    return formatters[language]?.format(date) || date.toLocaleDateString();
  }
  translateDarijaToEnglish(text, customDictionary = {}) {
    return this.darijaDetector.translateDarijaToEnglish(text, customDictionary);
  }

  translateEnglishToDarija(text, customDictionary = {}) {
    return this.darijaDetector.translateEnglishToDarija(text, customDictionary);
  }

  extractDarijaWords(text) {
    return this.darijaDetector.extractDarijaWords(text);
  }

  async learnFromTranslation(userId, originalText, translatedText, language, success = true, confidence = 0.8) {
    return await this.darijaDetector.learnFromInteraction(userId, originalText, translatedText, language, success, confidence);
  }

  async getUserTranslationHistory(userId, limit = 20) {
    return await this.darijaDetector.getUserTranslationHistory(userId, limit);
  }

  async getUserLanguagePreference(userId) {
    return await this.darijaDetector.getUserLanguagePreference(userId);
  }

  async updateUserLanguagePreference(userId, language) {
    return await this.darijaDetector.updateUserLanguagePreference(userId, language);
  }

  async getTranslationStats() {
    return await this.darijaDetector.getTranslationStats();
  }

  getDarijaDetectionStats() {
    return this.darijaDetector.getDetectionStats();
  }

  setDarijaConfidenceThreshold(threshold) {
    this.darijaDetector.setConfidenceThreshold(threshold);
  }

  setDarijaMinimumWords(minWords) {
    this.darijaDetector.setMinimumWords(minWords);
  }

  detectLanguageWithConfidence(text) {
    if (!text || text.length < 3) {
      return { language: 'en', confidence: 0, method: 'fallback' };
    }

    const darijaDetection = this.darijaDetector.detectDarija(text);
    if (darijaDetection.isDarija) {
      return {
        language: 'ma',
        confidence: darijaDetection.confidence,
        method: 'darija-detector',
        details: darijaDetection.details
      };
    }
    const mixedLanguageResult = this.detectMixedLanguage(text);
    if (mixedLanguageResult) {
      return mixedLanguageResult;
    }

    let bestResult = null;
    let bestConfidence = 0;
    
    try {
      const francResult = franc(text);
      if (francResult && francResult !== 'und') {
        let confidence = text.length > 10 ? 0.8 : 0.6;
        if (['eng', 'fra', 'spa', 'deu', 'ita', 'rus', 'jpn', 'kor'].includes(francResult)) {
          confidence += 0.1;
        }
        if (francResult === 'deu' && this.hasGermanIndicators(text)) {
          confidence += 0.15;
        }
        
        if (text.includes(' ') && text.length > 5) {
          confidence += 0.05;
        }
        
        confidence = Math.min(confidence, 0.95);
        
        if (confidence > bestConfidence) {
          bestResult = {
            language: this.languageMap[francResult] || 'en',
            confidence,
            method: 'franc',
            details: { detected: francResult }
          };
          bestConfidence = confidence;
        }
      }
    } catch (error) {
      console.warn('franc detection failed:', error.message);
    }
    
    try {
      const tinyldResult = tinyld(text);
      if (tinyldResult && tinyldResult !== 'und') {
        let confidence = text.length <= 10 ? 0.9 : 0.7;
        
        if (text.length <= 5) {
          confidence += 0.1;
        }
        if (text.includes(' ') && text.length > 3) {
          confidence += 0.05;
        }
        
        if (tinyldResult === 'de' && this.hasGermanIndicators(text)) {
          confidence += 0.15;
        }
        
        confidence = Math.min(confidence, 0.95);
        
        if (confidence > bestConfidence) {
          bestResult = {
            language: this.languageMap[tinyldResult] || 'en',
            confidence,
            method: 'tinyld',
            details: { detected: tinyldResult }
          };
          bestConfidence = confidence;
        }
      }
    } catch (error) {
      console.warn('tinyld detection failed:', error.message);
    }
    
    try {
      const francMinResult = this.francMin(text);
      if (francMinResult && francMinResult !== 'und') {
        let confidence = 0.5;
        if (francMinResult === 'deu' && this.hasGermanIndicators(text)) {
          confidence += 0.2;
        }
        
        if (confidence > bestConfidence) {
          bestResult = {
            language: this.languageMap[francMinResult] || 'en',
            confidence,
            method: 'franc-min',
            details: { detected: francMinResult }
          };
          bestConfidence = confidence;
        }
      }
    } catch (error) {
      console.warn('franc-min detection failed:', error.message);
    }
    
    return bestResult || {
      language: 'en',
      confidence: 0.2, 
      method: 'fallback',
      details: { textLength: text.length }
    };
  }

  hasGermanIndicators(text) {
    const germanWords = ['der', 'die', 'das', 'und', 'ist', 'ich', 'nicht', 'mit', 'sie', 'es', 'auf', 'für', 'an', 'als', 'eine', 'auch', 'wie', 'oder', 'aber', 'nach', 'von', 'bis', 'über', 'durch', 'gehen', 'kommen', 'machen', 'sehen', 'haben', 'sein', 'werden', 'können', 'müssen', 'sollen', 'wollen', 'dürfen', 'mögen'];
    const lowerText = text.toLowerCase();
    return germanWords.some(word => lowerText.includes(word));
  }

  detectMixedLanguage(text) {
    const hasEnglish = /(hello|hi|how|what|where|when|why|who|which|the|and|or|but|for|with|from|to|in|on|at|by|of|is|are|was|were|be|been|have|has|had|do|does|did|will|would|could|should|may|might|can|must|shall)/i.test(text);
    const hasFrench = /(bonjour|salut|merci|comment|pourquoi|avec|sans|pour|dans|sur|sous|et|ou|mais|pour|avec|de|à|en|sur|sous|est|sont|était|étaient|être|été|avoir|a|eu|faire|fait|faire|vouloir|pouvoir|devoir|falloir)/i.test(text);
    const hasGerman = /(hallo|guten|tag|morgen|abend|nacht|danke|bitte|wie|warum|mit|ohne|für|in|auf|unter|und|oder|aber|für|mit|von|zu|ist|sind|war|waren|sein|gewesen|haben|hat|gehabt|machen|gemacht|wollen|können|müssen|sollen)/i.test(text);
    const hasSpanish = /(hola|buenos|días|tardes|noches|gracias|por|favor|cómo|por|qué|con|sin|para|en|sobre|bajo|y|o|pero|para|con|de|a|en|sobre|bajo|es|son|era|eran|ser|sido|tener|tiene|tenido|hacer|hecho|querer|poder|deber|mucho|muy|bien|mal|aquí|allí|donde|cuando|como|porque|si|no|sí|más|menos|todo|nada|algo|alguien|nadie|siempre|nunca|ahora|después|antes|hoy|ayer|mañana|buenas|tardes|buenas|noches|mucho|gracias|de|nada|con|permiso|disculpe|perdón|lo|siento|me|llamo|soy|de|estoy|en|mi|casa|familia|amigo|amiga|trabajo|estudio|vivo|vengo|voy|estoy|muy|bien|mal|regular)/i.test(text);
    
    const languageCount = [hasEnglish, hasFrench, hasGerman, hasSpanish].filter(Boolean).length;
    if (languageCount >= 2 && text.length > 20) {
      const words = text.toLowerCase().split(/\s+/);
      const counts = {
        en: words.filter(word => /(hello|hi|how|what|where|when|why|who|which|the|and|or|but|for|with|from|to|in|on|at|by|of|is|are|was|were|be|been|have|has|had|do|does|did|will|would|could|should|may|might|can|must|shall)/.test(word)).length,
        fr: words.filter(word => /(bonjour|salut|merci|comment|pourquoi|avec|sans|pour|dans|sur|sous|et|ou|mais|pour|avec|de|à|en|sur|sous|est|sont|était|étaient|être|été|avoir|a|eu|faire|fait|faire|vouloir|pouvoir|devoir|falloir)/.test(word)).length,
        de: words.filter(word => /(hallo|guten|tag|morgen|abend|nacht|danke|bitte|wie|warum|mit|ohne|für|in|auf|unter|und|oder|aber|für|mit|von|zu|ist|sind|war|waren|sein|gewesen|haben|hat|gehabt|machen|gemacht|wollen|können|müssen|sollen)/.test(word)).length,
        es: words.filter(word => /(hola|buenos|días|tardes|noches|gracias|por|favor|cómo|por|qué|con|sin|para|en|sobre|bajo|y|o|pero|para|con|de|a|en|sobre|bajo|es|son|era|eran|ser|sido|tener|tiene|tenido|hacer|hecho|querer|poder|deber|mucho|muy|bien|mal|aquí|allí|donde|cuando|como|porque|si|no|sí|más|menos|todo|nada|algo|alguien|nadie|siempre|nunca|ahora|después|antes|hoy|ayer|mañana)/.test(word)).length
      };
      const significantLanguages = Object.entries(counts).filter(([_, count]) => count >= 5);
      if (significantLanguages.length >= 2) {
        const primaryLang = Object.entries(counts).reduce((a, b) => counts[a[0]] > counts[b[0]] ? a : b)[0];
        
        return {
          language: primaryLang,
          confidence: 0.6,
          method: 'mixed-language',
          details: { 
            mixed: true, 
            detectedLanguages: Object.entries(counts).filter(([_, count]) => count > 0).map(([lang, count]) => ({ lang, count })),
            primaryLanguage: primaryLang
          }
        };
      }
    }
    
    return null;
  }
}
