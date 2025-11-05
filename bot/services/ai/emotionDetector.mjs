export default class EmotionDetector {
  constructor() {
    this.emotionKeywords = {
      happy: ['happy', 'joy', 'excited', 'great', 'awesome', 'amazing', 'love', 'like', 'fun', 'laugh', 'smile', 'cheerful', 'delighted', 'ecstatic', 'thrilled', 'blissful', 'content', 'pleased', 'satisfied', 'elated', 'euphoric', 'jubilant', 'merry', 'radiant', 'sunny', 'upbeat', 'vibrant', '😊', '😄', '😁', '🎉', '🔥', '✨', '🌟', '💖', '💕', '💗', '💝', '🎊', '🎈', '🌈'],
      sad: ['sad', 'depressed', 'down', 'upset', 'cry', 'tears', 'hurt', 'pain', 'disappointed', 'gloomy', 'melancholy', 'sorrowful', 'mournful', 'dejected', 'despondent', 'blue', 'miserable', 'heartbroken', 'devastated', 'grief', 'anguish', 'despair', 'hopeless', 'lonely', 'isolated', 'abandoned', 'rejected', '😢', '😭', '😔', '💔', '😞', '😿', '💧', '🌧️', '☔', '🌫️'],
      angry: ['angry', 'mad', 'furious', 'rage', 'hate', 'annoyed', 'frustrated', 'irritated', 'livid', 'enraged', 'incensed', 'outraged', 'fuming', 'seething', 'boiling', 'explosive', 'volatile', 'hostile', 'aggressive', 'resentful', 'bitter', 'vengeful', 'malicious', 'spiteful', '😠', '😡', '🤬', '💢', '👿', '😤', '🔥', '⚡', '💥'],
      surprised: ['wow', 'surprised', 'shocked', 'amazed', 'incredible', 'unbelievable', 'astonished', 'stunned', 'bewildered', 'confused', 'perplexed', 'startled', 'taken aback', 'flabbergasted', 'dumbfounded', 'speechless', 'mind-blown', 'jaw-dropping', 'no way', 'can\'t believe', 'i can\'t believe', 'that\'s incredible', 'that\'s amazing', 'omg', 'oh my god', 'holy', 'wowza', 'no way', 'that is amazing', 'that is incredible', 'i can\'t believe this', 'wow that is', '😮', '😲', '🤯', '😱', '😵', '🤔', '😳', '💫', '⚡', '✨'],
      fearful: ['scared', 'afraid', 'fear', 'worried', 'anxious', 'nervous', 'terrified', 'petrified', 'panic', 'alarmed', 'apprehensive', 'uneasy', 'distressed', 'troubled', 'concerned', 'frightened', 'intimidated', 'threatened', 'vulnerable', 'helpless', 'powerless', 'overwhelmed', 'frightening', 'terrifying', 'scary', 'horrifying', 'dreadful', 'fearful', 'timid', 'shy', 'cowardly', '😨', '😰', '😱', '😟', '😧', '😦', '😵', '💀', '👻', '🌪️', '⚡'],
      disgusted: ['disgusted', 'gross', 'ew', 'yuck', 'nasty', 'revolting', 'repulsive', 'repugnant', 'sickening', 'nauseating', 'appalling', 'horrifying', 'distasteful', 'offensive', 'vile', 'abhorrent', 'detestable', 'loathsome', '🤢', '🤮', '😷', '😵', '💀', '👹', '👺', '💩', '🦠'],
      neutral: ['okay', 'fine', 'alright', 'sure', 'yes', 'no', 'maybe', 'perhaps', 'possibly', 'probably', 'likely', 'unlikely', 'doubtful', 'uncertain', 'indifferent', 'apathetic', 'bland', 'boring', 'dull', 'mundane', 'ordinary', 'routine', 'standard', 'typical', 'normal', '🤷', '😐', '😑', '😶', '🤐', '😴', '💤'],
      excited: ['excited', 'thrilled', 'pumped', 'hyped', 'energized', 'enthusiastic', 'eager', 'anticipating', 'looking forward', 'can\'t wait', 'so ready', 'bring it on', 'let\'s go', 'here we go', '🤩', '😍', '🥳', '🎊', '🎉', '🚀', '⚡', '🔥', '💥'],
      confused: ['confused', 'lost', 'unclear', 'unclear', 'don\'t understand', 'what?', 'huh?', 'puzzled', 'bewildered', 'perplexed', 'baffled', 'mystified', 'stumped', 'clueless', '🤔', '😕', '😖', '😵', '🤷', '❓', '❔', '💭'],
      embarrassed: ['embarrassed', 'ashamed', 'mortified', 'humiliated', 'awkward', 'uncomfortable', 'self-conscious', 'shy', 'timid', 'bashful', 'coy', 'sheepish', 'red-faced', 'blushing', '😳', '😊', '😅', '🙈', '🤦', '💭'],
      proud: ['proud', 'accomplished', 'achieved', 'successful', 'victorious', 'triumphant', 'confident', 'satisfied', 'fulfilled', 'gratified', 'honored', 'privileged', 'blessed', 'lucky', 'fortunate', '😌', '😎', '🤩', '🏆', '🥇', '⭐', '💪', '👑'],
      jealous: ['jealous', 'envious', 'resentful', 'bitter', 'spiteful', 'covetous', 'green-eyed', 'possessive', 'controlling', 'suspicious', 'distrustful', '😒', '😤', '😠', '👀', '💚', '🟢'],
      grateful: ['grateful', 'thankful', 'appreciative', 'blessed', 'fortunate', 'lucky', 'indebted', 'obliged', 'indebted', '🙏', '😊', '💝', '🎁', '⭐', '🌟'],
      nostalgic: ['nostalgic', 'sentimental', 'reminiscent', 'melancholy', 'wistful', 'yearning', 'longing', 'homesick', 'missing', 'remembering', 'back in the day', 'good old days', '😌', '😔', '💭', '📸', '📷', '🎞️', '⏰'],
      determined: ['determined', 'focused', 'committed', 'resolved', 'persistent', 'tenacious', 'driven', 'motivated', 'ambitious', 'goal-oriented', 'unstoppable', 'relentless', '💪', '🔥', '⚡', '🎯', '🏆', '🚀'],
      playful: ['playful', 'fun', 'silly', 'goofy', 'cheeky', 'mischievous', 'teasing', 'joking', 'laughing', 'giggling', 'chuckling', '😜', '😋', '😛', '🤪', '😝', '🎭', '🎪', '🎨', '🎲']
    };

    this.intensityModifiers = {
      very: 2.0,
      really: 1.8,
      super: 1.7,
      extremely: 1.9,
      incredibly: 2.1,
      absolutely: 2.2,
      totally: 1.9,
      completely: 1.8,
      entirely: 1.7,
      quite: 1.3,
      pretty: 1.2,
      fairly: 1.1,
      somewhat: 0.8,
      slightly: 0.6,
      barely: 0.4,
      hardly: 0.3,
      not: -0.5,
      never: -0.8,
      no: -0.3,
      nothing: -0.6,
      nobody: -0.4,
      nowhere: -0.3,
      never: -0.8,
      no: -0.3,
      cant: -0.4,
      wont: -0.5,
      shouldnt: -0.3,
      couldnt: -0.4,
      wouldnt: -0.3,
      isnt: -0.2,
      arent: -0.2,
      wasnt: -0.2,
      werent: -0.2,
      dont: -0.3,
      doesnt: -0.3,
      didnt: -0.3,
      havent: -0.3,
      hasnt: -0.3,
      hadnt: -0.3
    };

    this.contextModifiers = {
      exclamation: 1.3,
      question: 0.9,
      caps: 1.2,
      repeated: 1.5,
      emoji: 1.4,
      multipleExclamation: 1.8,
      multipleQuestion: 1.1,
      mixedPunctuation: 1.6,
      allCaps: 1.5,
      alternatingCaps: 1.3,
      repeatedLetters: 1.4,
      repeatedWords: 1.6,
      multipleEmojis: 1.7,
      emojiSequences: 1.9,
      specialCharacters: 1.2,
      numbers: 0.8,
      urls: 0.7,
      mentions: 1.1,
      hashtags: 1.2
    };

    this.emotionIntensities = {
      low: 0.1,
      medium: 0.5,
      high: 0.8,
      extreme: 1.0
    };

    this.emotionCombinations = {
      'happy-excited': ['thrilled', 'ecstatic', 'overjoyed', 'excited but also nervous', 'excited and nervous'],
      'sad-angry': ['bitter', 'resentful', 'frustrated', 'grateful but also sad', 'grateful and sad'],
      'surprised-happy': ['delighted', 'amazed', 'thrilled', 'excited but also nervous', 'excited and nervous'],
      'fearful-sad': ['anxious', 'worried', 'distressed', 'scared and worried', 'terrified and frightened'],
      'angry-determined': ['fierce', 'resolute', 'stubborn'],
      'confused-fearful': ['bewildered', 'lost', 'overwhelmed', 'scared and worried', 'anxious and nervous'],
      'proud-happy': ['accomplished', 'satisfied', 'fulfilled', 'proud but also embarrassed', 'proud and embarrassed'],
      'nostalgic-sad': ['melancholy', 'wistful', 'bittersweet'],
      'playful-excited': ['enthusiastic', 'energetic', 'lively'],
      'grateful-happy': ['blessed', 'fortunate', 'appreciative']
    };

    this.emotionTriggers = {
      time: {
        morning: ['energetic', 'hopeful', 'determined'],
        afternoon: ['focused', 'productive', 'confident'],
        evening: ['relaxed', 'content', 'reflective'],
        night: ['tired', 'melancholy', 'nostalgic']
      },
      weather: {
        sunny: ['happy', 'energetic', 'optimistic'],
        rainy: ['melancholy', 'cozy', 'reflective'],
        stormy: ['anxious', 'dramatic', 'intense'],
        cloudy: ['neutral', 'contemplative', 'calm']
      },
      social: {
        alone: ['lonely', 'independent', 'introspective'],
        group: ['social', 'energetic', 'playful'],
        intimate: ['warm', 'caring', 'vulnerable'],
        public: ['confident', 'performative', 'aware']
      }
    };
  }

  detectEmotion(text, context = {}) {
    if (/^[!@#$%^&*()0-9\s]+$/.test(text)) {
      return {
        emotion: 'neutral',
        secondaryEmotions: [],
        confidence: 0.1,
        intensity: 'low',
        scores: { neutral: 0.1 },
        intensityScore: 1.0,
        context: 1.0,
        combinations: [],
        complexity: 'simple',
        contextual: {},
        emotionalState: 'calm',
        recommendations: []
      };
    }

    const words = text.toLowerCase().split(/\s+/);
    const emotions = {};
    const emojiRegex = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
    const emojis = text.match(emojiRegex) || [];
    
    for (const [emotion, keywords] of Object.entries(this.emotionKeywords)) {
      let score = 0;
      
      for (const word of words) {
        if (keywords.includes(word)) {
          score += 1.5; 
        }
      }
      
      for (const emoji of emojis) {
        if (keywords.includes(emoji)) {
          score += 3.0; 
        }
      }
      
      if (words.length > 1) {
        const emotionWords = words.filter(word => keywords.includes(word));
        if (emotionWords.length > 1) {
          score += emotionWords.length * 0.8; 
        }
        
        for (let i = 0; i < words.length - 1; i++) {
          if (keywords.includes(words[i]) && keywords.includes(words[i + 1])) {
            score += 1.5; 
          }
        }
      }
      
      if (text.includes('!') && ['happy', 'excited', 'angry', 'surprised'].includes(emotion)) {
        score += 0.8; 
      }
      if (text.includes('?') && ['confused', 'surprised', 'curious'].includes(emotion)) {
        score += 0.5; 
      }
      
      if (emotion === 'surprised') {
        if (text.toLowerCase().includes('wow') || text.toLowerCase().includes('no way') || text.toLowerCase().includes('can\'t believe')) {
          score += 2.0;
        }   
        if (text.toLowerCase().includes('that\'s') && (text.toLowerCase().includes('incredible') || text.toLowerCase().includes('amazing'))) {
          score += 1.5; 
        }
      }
      
      if (this.hasMixedEmotionPatterns(text, emotion)) {
        score += 1.2; 
      }
      
      const strongWords = {
        'happy': ['fantastic', 'awesome', 'wonderful', 'brilliant', 'excellent', 'perfect'],
        'sad': ['terrible', 'awful', 'devastated', 'heartbroken', 'miserable', 'horrible', 'tragic', 'depressing'],
        'angry': ['furious', 'livid', 'enraged', 'outraged', 'fuming', 'infuriated', 'incensed', 'seething'],
        'surprised': ['wow', 'incredible', 'unbelievable', 'astonished', 'stunned', 'shocked', 'amazed', 'flabbergasted', 'no way', 'can\'t believe', 'that\'s incredible', 'that\'s amazing'],
        'fearful': ['terrifying', 'frightening', 'scary', 'horrifying', 'dreadful', 'fearful']
      };
      
      if (strongWords[emotion]) {
        const hasStrongWord = strongWords[emotion].some(word => text.toLowerCase().includes(word));
        if (hasStrongWord) {
          score += 2.0; 
        }
      }
      
      const emotionalPhrases = {
        'happy': ['so happy', 'really happy', 'super happy', 'extremely happy', 'incredibly happy'],
        'sad': ['so sad', 'really sad', 'super sad', 'extremely sad', 'incredibly sad'],
        'angry': ['so angry', 'really angry', 'super angry', 'extremely angry', 'incredibly angry'],
        'surprised': ['so surprised', 'really surprised', 'super surprised', 'extremely surprised', 'incredibly surprised'],
        'fearful': ['so scared', 'really scared', 'super scared', 'extremely scared', 'incredibly scared', 'terrifying and frightening']
      };
      
      if (emotionalPhrases[emotion]) {
        const hasEmotionalPhrase = emotionalPhrases[emotion].some(phrase => text.toLowerCase().includes(phrase));
        if (hasEmotionalPhrase) {
          score += 1.5; 
        }
      }
      
      for (const [modifier, multiplier] of Object.entries(this.intensityModifiers)) {
        if (text.toLowerCase().includes(modifier)) {
          score *= Math.abs(multiplier); 
        }
      }
      
      emotions[emotion] = score;
    }
    
    const contextScore = this.analyzeContext(text);
    const intensityScore = this.analyzeIntensity(text);
    const contextualEmotions = this.analyzeContextualEmotions(text, context);
    const emotionCombinations = this.detectEmotionCombinations(emotions);
    const emotionalComplexity = this.calculateEmotionalComplexity(emotions);
    
    for (const emotion in emotions) {
      emotions[emotion] *= contextScore * intensityScore;
    }
    
    Object.assign(emotions, contextualEmotions);
    
    const primaryEmotion = this.getPrimaryEmotion(emotions);
    const secondaryEmotions = this.getSecondaryEmotions(emotions, primaryEmotion);
    const confidence = this.calculateConfidence(emotions, primaryEmotion);
    const intensity = this.categorizeIntensity(confidence);
    
    return {
      emotion: primaryEmotion,
      secondaryEmotions,
      confidence,
      intensity,
      scores: emotions,
      intensityScore,
      context: contextScore,
      combinations: emotionCombinations,
      complexity: emotionalComplexity,
      contextual: contextualEmotions,
      emotionalState: this.determineEmotionalState(primaryEmotion, intensity, confidence),
      recommendations: this.getEmotionRecommendations(primaryEmotion, intensity, context)
    };
  }

  analyzeContext(text) {
    let score = 1.0;
    
    if (text.includes('!')) score *= this.contextModifiers.exclamation;
    if (text.includes('?')) score *= this.contextModifiers.question;
    if (text === text.toUpperCase() && text.length > 3) score *= this.contextModifiers.caps;
    if (this.hasRepeatedWords(text)) score *= this.contextModifiers.repeated;
    if (this.hasEmojis(text)) score *= this.contextModifiers.emoji;
    
    return Math.min(score, 2.0);
  }

  analyzeIntensity(text) {
    const words = text.toLowerCase().split(/\s+/);
    let intensity = 1.0;
    
    for (const word of words) {
      if (this.intensityModifiers[word]) {
        intensity *= this.intensityModifiers[word];
      }
    }
    
    return Math.max(0.1, Math.min(intensity, 3.0));
  }

  hasRepeatedWords(text) {
    const words = text.toLowerCase().split(/\s+/);
    const wordCount = {};
    
    for (const word of words) {
      wordCount[word] = (wordCount[word] || 0) + 1;
    }
    
    return Object.values(wordCount).some(count => count > 1);
  }

  hasEmojis(text) {
    return /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/u.test(text);
  }

  hasMixedEmotionPatterns(text, emotion) {
    const mixedPatterns = {
      'excited': ['excited but also', 'excited and nervous', 'excited but nervous'],
      'grateful': ['grateful but also', 'grateful and sad', 'grateful but sad'],
      'proud': ['proud but also', 'proud and embarrassed', 'proud but embarrassed'],
      'fearful': ['scared and worried', 'terrified and frightened', 'anxious and nervous']
    };
    
    if (mixedPatterns[emotion]) {
      return mixedPatterns[emotion].some(pattern => 
        text.toLowerCase().includes(pattern.toLowerCase())
      );
    }
    
    return false;
  }

  getPrimaryEmotion(emotions) {
    let maxScore = 0;
    let primaryEmotion = 'neutral';
    
    for (const [emotion, score] of Object.entries(emotions)) {
      if (score > maxScore) {
        maxScore = score;
        primaryEmotion = emotion;
      }
    }
    
    return primaryEmotion;
  }

  calculateConfidence(emotions, primaryEmotion) {
    const primaryScore = emotions[primaryEmotion];
    const totalScore = Object.values(emotions).reduce((sum, score) => sum + score, 0);
    
    if (totalScore === 0) return 0.1;
    let baseConfidence = Math.min(primaryScore / totalScore, 1.0);
    if (primaryScore >= 1) baseConfidence += 0.2;
    if (primaryScore >= 2) baseConfidence += 0.15;
    if (primaryScore >= 3) baseConfidence += 0.15;
    if (primaryScore >= 4) baseConfidence += 0.1;
    if (primaryScore >= 5) baseConfidence += 0.1;
    const otherScores = Object.values(emotions).filter(score => score > 0 && score !== primaryScore);
    if (otherScores.length > 0) {
      const maxOtherScore = Math.max(...otherScores);
      const dominanceRatio = primaryScore / maxOtherScore;
      
      if (dominanceRatio >= 3) baseConfidence += 0.2;
      else if (dominanceRatio >= 2) baseConfidence += 0.15;
      else if (dominanceRatio >= 1.5) baseConfidence += 0.1;
    }
  
    const activeEmotions = Object.values(emotions).filter(score => score > 0.5);
    if (activeEmotions.length === 1 && primaryScore >= 1) {
      baseConfidence += 0.15;
    }
    if (totalScore >= 8) baseConfidence += 0.1;
    else if (totalScore >= 5) baseConfidence += 0.05;
    if (primaryScore > 0 && baseConfidence < 0.3) {
      baseConfidence = 0.3;
    }
    
    return Math.min(baseConfidence, 1.0);
  }

  getEmotionResponse(emotion, confidence) {
    const responses = {
      happy: {
        high: ['I\'m so glad you\'re happy! 😊', 'That\'s wonderful! 🎉', 'Your joy is contagious! 😄'],
        medium: ['That sounds great! 😊', 'I\'m happy to hear that!', 'Awesome! 😁'],
        low: ['That\'s nice!', 'Good to hear!', 'Sounds good!']
      },
      sad: {
        high: ['I\'m sorry you\'re feeling down. 😢', 'I\'m here for you. 💙', 'That must be really hard.'],
        medium: ['I understand you\'re not feeling great.', 'I\'m sorry to hear that.', 'That sounds tough.'],
        low: ['I hope things get better.', 'Take care of yourself.', 'Hang in there.']
      },
      angry: {
        high: ['I can see you\'re frustrated. 😠', 'That sounds really annoying!', 'I understand your anger.'],
        medium: ['That sounds frustrating.', 'I can see why you\'d be upset.', 'That\'s really annoying.'],
        low: ['I understand.', 'That sounds tough.', 'I\'m here to help.']
      },
      surprised: {
        high: ['Wow, that\'s amazing! 😮', 'That\'s incredible! 🤯', 'I\'m shocked too! 😲'],
        medium: ['That\'s surprising!', 'Wow, really?', 'That\'s unexpected!'],
        low: ['Interesting!', 'That\'s cool.', 'Nice!']
      },
      fearful: {
        high: ['I understand you\'re worried. 😟', 'That sounds scary!', 'I\'m here to help you through this.'],
        medium: ['That sounds concerning.', 'I can see why you\'d be worried.', 'That must be stressful.'],
        low: ['I hope everything works out.', 'Take it one step at a time.', 'You\'ve got this.']
      },
      disgusted: {
        high: ['Ew, that sounds gross! 🤢', 'That\'s disgusting!', 'I totally get why you\'d feel that way.'],
        medium: ['That sounds unpleasant.', 'I can see why that would be gross.', 'That\'s not nice.'],
        low: ['I understand.', 'That\'s unfortunate.', 'I see.']
      },
      neutral: {
        high: ['I understand.', 'That makes sense.', 'Got it.'],
        medium: ['Okay.', 'I see.', 'Alright.'],
        low: ['Sure.', 'Right.', 'Mhm.']
      }
    };

    const emotionResponses = responses[emotion] || responses.neutral;
    
    if (confidence > 0.7) return emotionResponses.high[Math.floor(Math.random() * emotionResponses.high.length)];
    if (confidence > 0.4) return emotionResponses.medium[Math.floor(Math.random() * emotionResponses.medium.length)];
    return emotionResponses.low[Math.floor(Math.random() * emotionResponses.low.length)];
  }

  getToneModifiers(emotion, confidence) {
    const modifiers = {
      happy: { emoji: '😊', enthusiasm: 1.3, positivity: 1.2 },
      sad: { emoji: '😢', empathy: 1.4, gentleness: 1.3 },
      angry: { emoji: '😠', directness: 1.2, firmness: 1.1 },
      surprised: { emoji: '😮', excitement: 1.3, curiosity: 1.2 },
      fearful: { emoji: '😟', reassurance: 1.4, gentleness: 1.3 },
      disgusted: { emoji: '🤢', sympathy: 1.2, understanding: 1.1 },
      neutral: { emoji: '😐', balance: 1.0, clarity: 1.0 }
    };

    return modifiers[emotion] || modifiers.neutral;
  }

  shouldUseEmoji(emotion, confidence) {
    return confidence > 0.3 && emotion !== 'neutral';
  }

  getEmotionBasedGreeting(emotion) {
    const greetings = {
      happy: ['Hey there! 😊', 'Hello! Great to see you! 😄', 'Hi! You seem happy today! 🎉'],
      sad: ['Hello... I\'m here for you. 💙', 'Hi, how are you doing? 😢', 'Hey, want to talk?'],
      angry: ['Hey, what\'s going on?', 'Hello, I\'m here to help.', 'Hi, let\'s work through this.'],
      surprised: ['Wow, hello! 😮', 'Hey! That\'s unexpected!', 'Hi there! What\'s new?'],
      fearful: ['Hello, it\'s okay. 😟', 'Hi, I\'m here to help.', 'Hey, what\'s worrying you?'],
      disgusted: ['Hello... that sounds unpleasant.', 'Hi, I understand.', 'Hey, what happened?'],
      neutral: ['Hello!', 'Hi there!', 'Hey!'],
      excited: ['Hey! You seem excited! 🤩', 'Hello! What\'s got you pumped? 🚀', 'Hi! Ready for something awesome? ⚡'],
      confused: ['Hey, what\'s on your mind? 🤔', 'Hello, need some help?', 'Hi, want to talk through something?'],
      embarrassed: ['Hey, no worries! 😊', 'Hello, it\'s all good!', 'Hi, don\'t be embarrassed!'],
      proud: ['Hey! You seem proud! 😎', 'Hello! What did you accomplish? 🏆', 'Hi! Tell me about your success! ⭐'],
      jealous: ['Hey, what\'s bothering you?', 'Hello, want to talk?', 'Hi, I\'m here to listen.'],
      grateful: ['Hey! You seem grateful! 🙏', 'Hello! What are you thankful for? 💝', 'Hi! That\'s wonderful! ⭐'],
      nostalgic: ['Hey, feeling nostalgic? 😌', 'Hello, remembering something? 💭', 'Hi, want to share memories? 📸'],
      determined: ['Hey! You seem focused! 💪', 'Hello! What are you working on? 🎯', 'Hi! Ready to tackle something? 🚀'],
      playful: ['Hey! You seem playful! 😜', 'Hello! Want to have some fun? 🎭', 'Hi! Ready for some silliness? 🎪']
    };

    return greetings[emotion] || greetings.neutral;
  }

  analyzeContextualEmotions(text, context) {
    const contextualEmotions = {};
    
    if (context.timeOfDay) {
      const timeEmotions = this.emotionTriggers.time[context.timeOfDay] || [];
      timeEmotions.forEach(emotion => {
        contextualEmotions[emotion] = (contextualEmotions[emotion] || 0) + 0.3;
      });
    }
    
    if (context.weather) {
      const weatherEmotions = this.emotionTriggers.weather[context.weather] || [];
      weatherEmotions.forEach(emotion => {
        contextualEmotions[emotion] = (contextualEmotions[emotion] || 0) + 0.2;
      });
    }
    
    if (context.socialContext) {
      const socialEmotions = this.emotionTriggers.social[context.socialContext] || [];
      socialEmotions.forEach(emotion => {
        contextualEmotions[emotion] = (contextualEmotions[emotion] || 0) + 0.4;
      });
    }
    
    return contextualEmotions;
  }

  detectEmotionCombinations(emotions) {
    const combinations = [];
    const emotionNames = Object.keys(emotions);
    
    for (let i = 0; i < emotionNames.length; i++) {
      for (let j = i + 1; j < emotionNames.length; j++) {
        const emotion1 = emotionNames[i];
        const emotion2 = emotionNames[j];
        const combinationKey = `${emotion1}-${emotion2}`;
        const reverseKey = `${emotion2}-${emotion1}`;
        
        if (this.emotionCombinations[combinationKey] || this.emotionCombinations[reverseKey]) {
          const score1 = emotions[emotion1];
          const score2 = emotions[emotion2];
          
          if (score1 > 0.3 && score2 > 0.3) {
            combinations.push({
              emotions: [emotion1, emotion2],
              combination: combinationKey,
              score: (score1 + score2) / 2,
              description: this.emotionCombinations[combinationKey] || this.emotionCombinations[reverseKey]
            });
          }
        }
      }
    }
    
    return combinations.sort((a, b) => b.score - a.score);
  }

  calculateEmotionalComplexity(emotions) {
    const activeEmotions = Object.values(emotions).filter(score => score > 0.1);
    const emotionCount = activeEmotions.length;
    const scoreVariance = this.calculateVariance(activeEmotions);
    const maxScore = Math.max(...activeEmotions);
    const minScore = Math.min(...activeEmotions);
    const range = maxScore - minScore;
    
    return {
      count: emotionCount,
      variance: scoreVariance,
      range: range,
      complexity: emotionCount > 3 ? 'high' : emotionCount > 1 ? 'medium' : 'low',
      dominant: maxScore > 2 ? 'strong' : maxScore > 1 ? 'moderate' : 'weak'
    };
  }

  calculateVariance(numbers) {
    if (numbers.length === 0) return 0;
    const mean = numbers.reduce((sum, num) => sum + num, 0) / numbers.length;
    const squaredDiffs = numbers.map(num => Math.pow(num - mean, 2));
    return squaredDiffs.reduce((sum, diff) => sum + diff, 0) / numbers.length;
  }

  getSecondaryEmotions(emotions, primaryEmotion) {
    const sortedEmotions = Object.entries(emotions)
      .filter(([emotion]) => emotion !== primaryEmotion)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 3)
      .map(([emotion, score]) => ({ emotion, score }));
    
    return sortedEmotions;
  }

  categorizeIntensity(confidence) {
    if (confidence >= 0.8) return 'extreme';
    if (confidence >= 0.6) return 'high';
    if (confidence >= 0.4) return 'medium';
    return 'low';
  }

  determineEmotionalState(emotion, intensity, confidence) {
    const states = {
      happy: {
        low: 'content',
        medium: 'pleased',
        high: 'joyful',
        extreme: 'ecstatic'
      },
      sad: {
        low: 'melancholy',
        medium: 'down',
        high: 'depressed',
        extreme: 'devastated'
      },
      angry: {
        low: 'irritated',
        medium: 'frustrated',
        high: 'furious',
        extreme: 'enraged'
      },
      surprised: {
        low: 'curious',
        medium: 'amazed',
        high: 'shocked',
        extreme: 'flabbergasted'
      },
      fearful: {
        low: 'concerned',
        medium: 'worried',
        high: 'anxious',
        extreme: 'terrified'
      },
      disgusted: {
        low: 'uncomfortable',
        medium: 'disturbed',
        high: 'repulsed',
        extreme: 'nauseated'
      },
      neutral: {
        low: 'calm',
        medium: 'balanced',
        high: 'composed',
        extreme: 'stoic'
      }
    };

    return states[emotion]?.[intensity] || 'unknown';
  }

  getEmotionRecommendations(emotion, intensity, context) {
    const recommendations = {
      happy: {
        low: ['Share your joy', 'Celebrate small wins', 'Spread positivity'],
        medium: ['Enjoy the moment', 'Share with others', 'Document the feeling'],
        high: ['Channel the energy', 'Help others feel good', 'Use it productively'],
        extreme: ['Be mindful of others', 'Share responsibly', 'Channel into creativity']
      },
      sad: {
        low: ['Take a break', 'Listen to music', 'Talk to someone'],
        medium: ['Reach out for support', 'Practice self-care', 'Express your feelings'],
        high: ['Seek professional help', 'Talk to trusted friends', 'Take time to heal'],
        extreme: ['Immediate support needed', 'Consider counseling', 'Don\'t isolate yourself']
      },
      angry: {
        low: ['Take deep breaths', 'Step away briefly', 'Identify the trigger'],
        medium: ['Express calmly', 'Use physical activity', 'Talk it through'],
        high: ['Take a break', 'Use relaxation techniques', 'Seek resolution'],
        extreme: ['Remove yourself from situation', 'Use anger management', 'Seek professional help']
      },
      surprised: {
        low: ['Embrace the moment', 'Stay curious', 'Ask questions'],
        medium: ['Process the information', 'Share your surprise', 'Stay open-minded'],
        high: ['Take time to process', 'Discuss with others', 'Stay grounded'],
        extreme: ['Take deep breaths', 'Process slowly', 'Seek support if needed']
      },
      fearful: {
        low: ['Acknowledge the feeling', 'Gather information', 'Take small steps'],
        medium: ['Talk to someone', 'Use relaxation techniques', 'Break down the fear'],
        high: ['Seek support', 'Use coping strategies', 'Consider professional help'],
        extreme: ['Immediate support', 'Safety first', 'Professional intervention']
      },
      disgusted: {
        low: ['Acknowledge the feeling', 'Remove yourself if needed', 'Process the reaction'],
        medium: ['Express boundaries', 'Seek understanding', 'Take care of yourself'],
        high: ['Set clear boundaries', 'Seek support', 'Process the experience'],
        extreme: ['Remove from situation', 'Seek professional help', 'Focus on healing']
      }
    };

    return recommendations[emotion]?.[intensity] || ['Process your feelings', 'Take care of yourself', 'Seek support if needed'];
  }

  analyzeEmotionalProgression(messages) {
    const emotions = messages.map(msg => this.detectEmotion(msg.text || msg.content));
    const progression = {
      start: emotions[0]?.emotion || 'neutral',
      end: emotions[emotions.length - 1]?.emotion || 'neutral',
      changes: [],
      stability: 0,
      trend: 'stable'
    };

    for (let i = 1; i < emotions.length; i++) {
      if (emotions[i].emotion !== emotions[i-1].emotion) {
        progression.changes.push({
          from: emotions[i-1].emotion,
          to: emotions[i].emotion,
          confidence: emotions[i].confidence,
          index: i
        });
      }
    }

    progression.stability = 1 - (progression.changes.length / emotions.length);
    
    if (progression.changes.length > 0) {
      const positiveEmotions = ['happy', 'excited', 'proud', 'grateful'];
      const negativeEmotions = ['sad', 'angry', 'fearful', 'disgusted'];
      
      const positiveChanges = progression.changes.filter(change => 
        positiveEmotions.includes(change.to) && negativeEmotions.includes(change.from)
      ).length;
      
      const negativeChanges = progression.changes.filter(change => 
        negativeEmotions.includes(change.to) && positiveEmotions.includes(change.from)
      ).length;
      
      if (positiveChanges > negativeChanges) progression.trend = 'improving';
      else if (negativeChanges > positiveChanges) progression.trend = 'declining';
    }

    return progression;
  }

  getEmotionInsights(emotionData) {
    const insights = {
      primaryEmotion: emotionData.emotion,
      intensity: emotionData.intensity,
      complexity: emotionData.complexity.complexity,
      dominant: emotionData.complexity.dominant,
      secondaryEmotions: emotionData.secondaryEmotions.map(e => e.emotion),
      combinations: emotionData.combinations.map(c => c.combination),
      recommendations: emotionData.recommendations,
      emotionalState: emotionData.emotionalState,
      confidence: emotionData.confidence
    };

    if (emotionData.combinations.length > 0) {
      insights.complexEmotion = true;
      insights.mixedFeelings = emotionData.combinations[0].description;
    }

    if (emotionData.complexity.complexity === 'high') {
      insights.insight = 'You\'re experiencing multiple emotions simultaneously. This is normal and shows emotional depth.';
    } else if (emotionData.confidence > 0.8) {
      insights.insight = 'Your emotional state is clear and well-defined.';
    } else {
      insights.insight = 'Your emotional state is subtle or mixed. Take time to process your feelings.';
    }

    return insights;
  }

  getEmotionStats() {
    return {
      totalEmotions: Object.keys(this.emotionKeywords).length,
      intensityModifiers: Object.keys(this.intensityModifiers).length,
      contextModifiers: Object.keys(this.contextModifiers).length,
      emotionCombinations: Object.keys(this.emotionCombinations).length,
      emotionTriggers: Object.keys(this.emotionTriggers).length,
      supportedEmotions: Object.keys(this.emotionKeywords),
      complexityLevels: Object.keys(this.emotionIntensities)
    };
  }
}
