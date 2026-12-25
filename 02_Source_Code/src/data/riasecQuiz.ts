import type { LanguageCode, RiasecCode } from '../types/pathfinder';

export interface RiasecQuestion {
  id: number;
  code: RiasecCode;
  prompt: string;
  hi: string;
  ta: string;
}

export const RIASEC_QUESTIONS: RiasecQuestion[] = [
  { id: 1, code: 'R', prompt: 'I enjoy fixing or building things with my hands.', hi: 'मुझे अपने हाथों से चीज़ें बनाना या सुधारना अच्छा लगता है।', ta: 'என் கைகளால் பொருட்களை உருவாக்குவதையும் பழுதுபார்ப்பதையும் விரும்புகிறேன்.' },
  { id: 2, code: 'R', prompt: 'I enjoy outdoor work and practical activities.', hi: 'मुझे बाहर काम करना और व्यावहारिक गतिविधियाँ पसंद हैं।', ta: 'வெளிப்புற வேலைகளையும் நடைமுறைச் செயல்பாடுகளையும் விரும்புகிறேன்.' },
  { id: 3, code: 'R', prompt: 'I like using tools or operating machinery.', hi: 'मुझे उपकरणों का उपयोग करना या मशीन चलाना पसंद है।', ta: 'கருவிகளைப் பயன்படுத்துவதையும் இயந்திரங்களை இயக்குவதையும் விரும்புகிறேன்.' },
  { id: 4, code: 'R', prompt: 'I prefer learning by doing rather than only reading.', hi: 'मैं केवल पढ़ने के बजाय करके सीखना पसंद करता/करती हूँ।', ta: 'படிப்பதை மட்டும் நம்புவதற்குப் பதிலாக செயல் மூலம் கற்றுக்கொள்வதை விரும்புகிறேன்.' },
  { id: 5, code: 'R', prompt: 'I would enjoy assembling or repairing equipment.', hi: 'मुझे उपकरण जोड़ना या मरम्मत करना अच्छा लगेगा।', ta: 'சாதனங்களை இணைப்பதையும் பழுதுபார்ப்பதையும் விரும்புவேன்.' },

  { id: 6, code: 'I', prompt: 'I enjoy investigating why things happen.', hi: 'मुझे यह पता लगाने में मज़ा आता है कि चीज़ें क्यों होती हैं।', ta: 'எதற்கு ஒரு நிகழ்வு நடக்கிறது என்பதை ஆராய்வதில் ஆர்வம் காட்டுகிறேன்.' },
  { id: 7, code: 'I', prompt: 'I enjoy solving difficult problems or puzzles.', hi: 'मुझे कठिन समस्याएँ या पहेलियाँ हल करना अच्छा लगता है।', ta: 'கடினமான சிக்கல்கள் அல்லது புதிர்களைத் தீர்ப்பதை விரும்புகிறேன்.' },
  { id: 8, code: 'I', prompt: 'I like experiments and scientific discovery.', hi: 'मुझे प्रयोग और वैज्ञानिक खोज पसंद हैं।', ta: 'பரிசோதனைகளையும் அறிவியல் கண்டுபிடிப்புகளையும் விரும்புகிறேன்.' },
  { id: 9, code: 'I', prompt: 'I enjoy analysing information and finding patterns.', hi: 'मुझे जानकारी का विश्लेषण करना और पैटर्न ढूँढना पसंद है।', ta: 'தகவல்களை ஆய்வு செய்து வடிவங்களைக் கண்டுபிடிப்பதை விரும்புகிறேன்.' },
  { id: 10, code: 'I', prompt: 'I like asking research questions and studying evidence.', hi: 'मुझे शोध प्रश्न पूछना और प्रमाण पढ़ना पसंद है।', ta: 'ஆராய்ச்சி கேள்விகளை கேட்பதையும் சான்றுகளைப் படிப்பதையும் விரும்புகிறேன்.' },

  { id: 11, code: 'A', prompt: 'I enjoy expressing ideas through art, writing, or performance.', hi: 'मुझे कला, लेखन या अभिनय से विचार व्यक्त करना अच्छा लगता है।', ta: 'கலை, எழுத்து அல்லது நடிப்பின் மூலம் எண்ணங்களை வெளிப்படுத்துவதை விரும்புகிறேன்.' },
  { id: 12, code: 'A', prompt: 'I like creating original designs or stories.', hi: 'मुझे मौलिक डिज़ाइन या कहानियाँ बनाना पसंद है।', ta: 'புதிய வடிவமைப்புகள் அல்லது கதைகளை உருவாக்குவதை விரும்புகிறேன்.' },
  { id: 13, code: 'A', prompt: 'I enjoy music, drama, photography, or visual design.', hi: 'मुझे संगीत, नाटक, फ़ोटोग्राफ़ी या दृश्य डिज़ाइन पसंद है।', ta: 'இசை, நாடகம், புகைப்படம் அல்லது காட்சித் வடிவமைப்பு ஆகியவற்றை விரும்புகிறேன்.' },
  { id: 14, code: 'A', prompt: 'I prefer open-ended tasks that allow imagination.', hi: 'मैं खुले-अंत वाले काम पसंद करता/करती हूँ जहाँ कल्पना हो।', ta: 'கற்பனை செய்ய அனுமதிக்கும் திறந்த கடமைகளை விரும்புகிறேன்.' },
  { id: 15, code: 'A', prompt: 'I enjoy finding unusual or imaginative solutions.', hi: 'मुझे असामान्य या कल्पनाशील समाधान ढूँढना अच्छा लगता है।', ta: 'வழக்கத்திற்கு மாறான அல்லது கற்பனையான தீர்வுகளைக் கண்டுபிடிப்பதை விரும்புகிறேன்.' },

  { id: 16, code: 'S', prompt: 'I enjoy helping other people learn or feel supported.', hi: 'मुझे दूसरों को सीखने या समर्थन पाने में मदद करना अच्छा लगता है।', ta: 'மற்றவர்கள் கற்றுக்கொள்ள அல்லது ஆதரவு பெற உதவுவதை விரும்புகிறேன்.' },
  { id: 17, code: 'S', prompt: 'I like working in teams and cooperating with others.', hi: 'मुझे टीम में काम करना और दूसरों के साथ सहयोग करना पसंद है।', ta: 'குழுவாகப் பணிபுரிவதும் மற்றவர்களுடன் இணைந்து செயல்படுவதும் பிடிக்கும்.' },
  { id: 18, code: 'S', prompt: 'I am interested in teaching or counselling.', hi: 'मुझे पढ़ाने या मार्गदर्शन देने में रुचि है।', ta: 'கற்பித்தல் அல்லது ஆலோசனை வழங்குவதில் ஆர்வம் உண்டு.' },
  { id: 19, code: 'S', prompt: 'I enjoy listening to people and understanding their needs.', hi: 'मुझे लोगों की बातें सुनना और उनकी ज़रूरतें समझना अच्छा लगता है।', ta: 'மக்களின் கருத்துகளைக் கேட்டு அவர்களின் தேவைகளைப் புரிந்துகொள்வதை விரும்புகிறேன்.' },
  { id: 20, code: 'S', prompt: 'I feel satisfied when my work improves someone’s life.', hi: 'जब मेरा काम किसी के जीवन को बेहतर बनाता है, तो मुझे संतोष मिलता है।', ta: 'என் பணியால் ஒருவரின் வாழ்க்கை மேம்படும்போது மனநிறைவு பெறுகிறேன்.' },

  { id: 21, code: 'E', prompt: 'I enjoy leading a group or taking initiative.', hi: 'मुझे समूह का नेतृत्व करना या पहल करना अच्छा लगता है।', ta: 'ஒரு குழுவை வழிநடத்துவதையும் முன்முயற்சி எடுப்பதையும் விரும்புகிறேன்.' },
  { id: 22, code: 'E', prompt: 'I like persuading people or presenting ideas confidently.', hi: 'मुझे लोगों को समझाना या आत्मविश्वास से विचार प्रस्तुत करना पसंद है।', ta: 'மக்களை சமாதானப்படுத்துவதையும் உறுதியுடன் கருத்துகளை வழங்குவதையும் விரும்புகிறேன்.' },
  { id: 23, code: 'E', prompt: 'I am interested in starting or managing projects.', hi: 'मुझे परियोजनाएँ शुरू करना या प्रबंधित करना रुचिकर लगता है।', ta: 'திட்டங்களைத் தொடங்குவதிலும் நிர்வகிப்பதிலும் ஆர்வம் உண்டு.' },
  { id: 24, code: 'E', prompt: 'I enjoy debating and making decisions.', hi: 'मुझे बहस करना और निर्णय लेना अच्छा लगता है।', ta: 'வாதிடுவதையும் முடிவுகள் எடுப்பதையும் விரும்புகிறேன்.' },
  { id: 25, code: 'E', prompt: 'I would enjoy setting goals and motivating others.', hi: 'मुझे लक्ष्य निर्धारित करना और दूसरों को प्रेरित करना अच्छा लगेगा।', ta: 'இலக்குகள் அமைப்பதும் மற்றவர்களை ஊக்குவிப்பதும் பிடிக்கும்.' },

  { id: 26, code: 'C', prompt: 'I enjoy organising files, records, or schedules.', hi: 'मुझे फ़ाइलें, रिकॉर्ड या समय-सारणी व्यवस्थित करना अच्छा लगता है।', ta: 'கோப்புகள், பதிவுகள் அல்லது நேர அட்டவணைகளை ஒழுங்குபடுத்துவதை விரும்புகிறேன்.' },
  { id: 27, code: 'C', prompt: 'I like following clear rules and procedures.', hi: 'मुझे स्पष्ट नियमों और प्रक्रियाओं का पालन करना पसंद है।', ta: 'தெளிவான விதிகள் மற்றும் நடைமுறைகளைப் பின்பற்றுவதை விரும்புகிறேன்.' },
  { id: 28, code: 'C', prompt: 'I enjoy working carefully with numbers or details.', hi: 'मुझे सावधानी से संख्याओं या विवरणों पर काम करना पसंद है।', ta: 'எண்களுடன் அல்லது விவரங்களுடன் கவனமாகப் பணிபுரிவதை விரும்புகிறேன்.' },
  { id: 29, code: 'C', prompt: 'I prefer structured tasks with clear steps.', hi: 'मुझे स्पष्ट चरणों वाले संरचित काम पसंद हैं।', ta: 'தெளிவான படிகளைக் கொண்ட கட்டமைக்கப்பட்ட பணிகளை விரும்புகிறேன்.' },
  { id: 30, code: 'C', prompt: 'I enjoy checking data for accuracy and completeness.', hi: 'मुझे डेटा की शुद्धता और पूर्णता जाँचने में मज़ा आता है।', ta: 'தரவின் துல்லியம் மற்றும் முழுமையைச் சரிபார்ப்பதை விரும்புகிறேன்.' },
];

export interface RiasecDescription {
  name: string;
  shortLabel: string;
  summary: string;
  exampleFields: string[];
}

export const RIASEC_DESCRIPTIONS_I18N: Record<LanguageCode, Record<RiasecCode, RiasecDescription>> = {
  en: {
    R: { name: 'Realistic', shortLabel: 'Doers', summary: 'Hands-on, practical, and action-oriented interests.', exampleFields: ['Engineering', 'Skilled trades', 'Agriculture', 'Architecture'] },
    I: { name: 'Investigative', shortLabel: 'Thinkers', summary: 'Curious, analytical, and interested in understanding how things work.', exampleFields: ['Science', 'Research', 'Medicine', 'Data'] },
    A: { name: 'Artistic', shortLabel: 'Creators', summary: 'Creative, expressive, original, and drawn to open-ended work.', exampleFields: ['Design', 'Media', 'Writing', 'Performing arts'] },
    S: { name: 'Social', shortLabel: 'Helpers', summary: 'People-focused interests involving support, teaching, and wellbeing.', exampleFields: ['Education', 'Counselling', 'Healthcare', 'Community work'] },
    E: { name: 'Enterprising', shortLabel: 'Persuaders', summary: 'Leadership, communication, initiative, and goal-oriented interests.', exampleFields: ['Business', 'Sales', 'Management', 'Public service'] },
    C: { name: 'Conventional', shortLabel: 'Organizers', summary: 'Structured, orderly, accurate work with systems and information.', exampleFields: ['Finance', 'Accounting', 'Administration', 'Operations'] },
  },
  hi: {
    R: { name: 'व्यावहारिक', shortLabel: 'कार्यकर्ता', summary: 'हाथ से किए जाने वाले, व्यावहारिक और कार्रवाई-केंद्रित रुचियाँ।', exampleFields: ['इंजीनियरिंग', 'कौशल-आधारित काम', 'कृषि', 'वास्तुकला'] },
    I: { name: 'अन्वेषी', shortLabel: 'विचारक', summary: 'जिज्ञासु, विश्लेषणात्मक और चीज़ों के काम करने की समझ से जुड़ी रुचियाँ।', exampleFields: ['विज्ञान', 'अनुसंधान', 'चिकित्सा', 'डेटा'] },
    A: { name: 'कलात्मक', shortLabel: 'निर्माता', summary: 'रचनात्मक, अभिव्यंजक, मौलिक और खुले-समाप्त काम की ओर आकर्षण।', exampleFields: ['डिज़ाइन', 'मीडिया', 'लेखन', 'प्रदर्शन कला'] },
    S: { name: 'सामाजिक', shortLabel: 'सहायक', summary: 'समर्थन, शिक्षा और कल्याण से जुड़ी लोगों-केंद्रित रुचियाँ।', exampleFields: ['शिक्षा', 'मार्गदर्शन', 'स्वास्थ्य सेवा', 'समुदाय कार्य'] },
    E: { name: 'उद्यमी', shortLabel: 'प्रभावक', summary: 'नेतृत्व, संवाद, पहल और लक्ष्य-केंद्रित रुचियाँ।', exampleFields: ['व्यवसाय', 'बिक्री', 'प्रबंधन', 'लोक सेवा'] },
    C: { name: 'परंपरागत', shortLabel: 'आयोजक', summary: 'प्रणालियों और जानकारी के साथ व्यवस्थित, क्रमबद्ध और सटीक काम।', exampleFields: ['वित्त', 'लेखा', 'प्रशासन', 'संचालन'] },
  },
  ta: {
    R: { name: 'நடைமுறை சார்ந்த', shortLabel: 'செயல்பாட்டாளர்கள்', summary: 'கைகளால் செய்யும், நடைமுறை மற்றும் செயல்முறை சார்ந்த ஆர்வங்கள்.', exampleFields: ['பொறியியல்', 'திறன் தொழில்கள்', 'விவசாயம்', 'கட்டிடக்கலை'] },
    I: { name: 'ஆய்வுசார்ந்த', shortLabel: 'சிந்தனையாளர்கள்', summary: 'உறுதியான, பகுப்பாய்வு மற்றும் செயல்பாடுகளை புரிந்துகொள்ளும் ஆர்வம்.', exampleFields: ['அறிவியல்', 'ஆராய்ச்சி', 'மருத்துவம்', 'தரவு'] },
    A: { name: 'கலைச் சார்ந்த', shortLabel: 'படைப்பாளர்கள்', summary: 'படைப்பாற்றல், வெளிப்பாடு, புதுமை மற்றும் திறந்த பணிகள் மீது ஈர்ப்பு.', exampleFields: ['வடிவமைப்பு', 'ஊடகம்', 'எழுத்து', 'நிகழ்த்துக்கலை'] },
    S: { name: 'சமூக சார்ந்த', shortLabel: 'உதவியாளர்கள்', summary: 'ஆதரவு, கல்வி மற்றும் நல்வாழ்வுடன் தொடர்புடைய மக்கள் சார்ந்த ஆர்வம்.', exampleFields: ['கல்வி', 'ஆலோசனை', 'சுகாதாரம்', 'சமூகப் பணி'] },
    E: { name: 'தொழில்முனைவுச் சார்ந்த', shortLabel: 'வலியுறுத்துபவர்கள்', summary: 'தலைமை, தொடர்பு, முன்முயற்சி மற்றும் இலக்கு சார்ந்த ஆர்வம்.', exampleFields: ['வணிகம்', 'விற்பனை', 'மேலாண்மை', 'பொதுச் சேவை'] },
    C: { name: 'முறையான', shortLabel: 'ஒழுங்கமைப்பாளர்கள்', summary: 'முறைமை மற்றும் தகவல்களுடன் கூடிய ஒழுங்கான, துல்லியமான வேலை.', exampleFields: ['நிதி', 'கணக்கியல்', 'நிர்வாகம்', 'செயல்பாடுகள்'] },
  },
};
