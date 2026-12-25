import { LanguageCode } from '../types/pathfinder';

export interface UiDictionary {
  brandTagline: string;
  navHome: string;
  navExploreCourses: string;
  navDiscover: string;
  navDashboard: string;
  navCompareCourses: string;
  navRoadmap: string;
  navAiRecommendations: string;
  navSkillAnalyzer: string;
  navProfileSettings: string;
  navQuiz: string;
  navCareers: string;
  navPathways: string;
  navCounsellor: string;
  comfortOn: string;
  comfortOff: string;
  accessibleOn: string;
  accessibleOff: string;
  downloadReport: string;
  downloadZip: string;
  deleteData: string;
  quizTitle: string;
  quizDisclaimer: string;
  skillsTitle: string;
  collegesTitle: string;
  scholarshipsTitle: string;
  examsTitle: string;
  guidanceTitle: string;
  resourcesTitle: string;
  roadmapsTitle: string;
  chatPlaceholder: string;
  sendBtn: string;
  verifyOnOfficialSite: string;
}

export const UI_TRANSLATIONS: Record<LanguageCode, UiDictionary> = {
  en: {
    brandTagline: 'Discover Your Path. Build Your Future.',
    navHome: 'Home',
    navExploreCourses: 'Explore Courses',
    navDiscover: 'AI Chat & Discover',
    navDashboard: 'My Dashboard',
    navCompareCourses: 'Compare Courses',
    navRoadmap: 'Career Roadmap',
    navAiRecommendations: 'AI Recommendations',
    navSkillAnalyzer: 'Skill Analyzer',
    navProfileSettings: 'Profile & Settings',
    navQuiz: 'Interest Quiz',
    navCareers: 'Careers',
    navPathways: 'Planning Hub',
    navCounsellor: 'Counsellor',
    comfortOn: 'Comfort Mode On',
    comfortOff: 'Comfort Mode',
    accessibleOn: 'Accessible View On',
    accessibleOff: 'Accessible View',
    downloadReport: 'Career Report PDF',
    downloadZip: 'Project ZIP',
    deleteData: 'Delete My Data',
    quizTitle: 'Career Interest Quiz (RIASEC)',
    quizDisclaimer: 'Career interest quiz — not a psychological test or aptitude diagnosis.',
    skillsTitle: 'Skill-Gap Analyzer & Free Learning',
    collegesTitle: 'College & Course Finder',
    scholarshipsTitle: 'Scholarships & Financial Aid Directory',
    examsTitle: 'Entrance Exam Calendar',
    guidanceTitle: 'Class 10–12 Stream & Myth Guide',
    resourcesTitle: 'Official Government Portals & Resources',
    roadmapsTitle: 'Saved Pathway Roadmaps',
    chatPlaceholder: 'Ask about streams after Class 10, scholarships, low-cost alternatives, or career fits...',
    sendBtn: 'Send',
    verifyOnOfficialSite: 'Verify on official site',
  },
  hi: {
    brandTagline: 'अपना मार्ग खोजें। अपना भविष्य बनाएं।',
    navHome: 'होम',
    navExploreCourses: 'कोर्स खोजें',
    navDiscover: 'AI चैट और खोजें',
    navDashboard: 'मेरा डैशबोर्ड',
    navCompareCourses: 'कोर्स तुलना',
    navRoadmap: 'करियर रोडमैप',
    navAiRecommendations: 'AI सुझाव',
    navSkillAnalyzer: 'स्किल विश्लेषक',
    navProfileSettings: 'प्रोफ़ाइल और सेटिंग्स',
    navQuiz: 'रुचि क्विज़',
    navCareers: 'करियर',
    navPathways: 'योजना केंद्र',
    navCounsellor: 'काउंसलर',
    comfortOn: 'आरामदायक मोड चालू',
    comfortOff: 'आरामदायक मोड',
    accessibleOn: 'सरल दृश्य चालू',
    accessibleOff: 'सरल दृश्य',
    downloadReport: 'करियर रिपोर्ट PDF',
    downloadZip: 'प्रोजेक्ट ZIP',
    deleteData: 'मेरा डेटा हटाएं',
    quizTitle: 'करियर रुचि क्विज़ (RIASEC)',
    quizDisclaimer: 'यह केवल एक करियर रुचि क्विज़ है — कोई मनोवैज्ञानिक या मानसिक परीक्षण नहीं है।',
    skillsTitle: 'स्किल-गैप विश्लेषक और मुफ्त सीखने के स्रोत',
    collegesTitle: 'कॉलेज और कोर्स खोजक',
    scholarshipsTitle: 'छात्रवृत्ति (स्कॉलरशिप) निर्देशिका',
    examsTitle: 'प्रवेश परीक्षा कैलेंडर',
    guidanceTitle: 'कक्षा 10–12 स्ट्रीम और मिथक बनाम तथ्य',
    resourcesTitle: 'आधिकारिक सरकारी पोर्टल और संसाधन',
    roadmapsTitle: 'सहेजे गए करियर रोडमैप',
    chatPlaceholder: 'कक्षा 10 के बाद स्ट्रीम, छात्रवृत्ति, कम लागत वाले विकल्प या करियर के बारे में पूछें...',
    sendBtn: 'भेजें',
    verifyOnOfficialSite: 'आधिकारिक साइट पर सत्यापित करें',
  },
  ta: {
    brandTagline: 'உங்கள் பாதையைக் கண்டறியுங்கள். எதிர்காலத்தை உருவாக்குங்கள்.',
    navHome: 'முகப்பு',
    navExploreCourses: 'பாடநெறிகள்',
    navDiscover: 'AI உரையாடல் & ஆராய்க',
    navDashboard: 'என் டாஷ்போர்டு',
    navCompareCourses: 'பாடநெறி ஒப்பீடு',
    navRoadmap: 'தொழில் வழிகாட்டி',
    navAiRecommendations: 'AI பரிந்துரைகள்',
    navSkillAnalyzer: 'திறன் பகுப்பாய்வு',
    navProfileSettings: 'சுயவிவரம் & அமைப்புகள்',
    navQuiz: 'ஆர்வ வினாடி வினா',
    navCareers: 'தொழில்கள்',
    navPathways: 'திட்ட மையம்',
    navCounsellor: 'ஆலோசகர்',
    comfortOn: 'அமைதி முறை இயக்கப்பட்டது',
    comfortOff: 'அமைதி முறை',
    accessibleOn: 'எளிய காட்சி இயக்கப்பட்டது',
    accessibleOff: 'எளிய காட்சி',
    downloadReport: 'தொழில் அறிக்கை PDF',
    downloadZip: 'திட்ட ZIP',
    deleteData: 'என் தரவை நீக்கு',
    quizTitle: 'தொழில் ஆர்வ வினாடி வினா (RIASEC)',
    quizDisclaimer: 'இது ஒரு தொழில் ஆர்வ வினாடி வினா மட்டுமே — உளவியல் சோதனை அல்ல.',
    skillsTitle: 'திறன் இடைவெளி பகுப்பாய்வு & இலவச கற்றல்',
    collegesTitle: 'கல்லூரி & பாடநெறி தேடல்',
    scholarshipsTitle: 'கல்வி உதவித்தொகை பட்டியல்',
    examsTitle: 'நுழைவுத் தேர்வு நாட்காட்டி',
    guidanceTitle: '10–12 ஆம் வகுப்பு பிரிவு வழிகாட்டி',
    resourcesTitle: 'அரசு அதிகாரப்பூர்வ இணையதளங்கள்',
    roadmapsTitle: 'சேமிக்கப்பட்ட தொழில் வழிகாட்டிகள்',
    chatPlaceholder: '10-ஆம் வகுப்புக்குப் பிறகு பிரிவுகள், உதவித்தொகை அல்லது மாற்று வழிகள் பற்றி கேளுங்கள்...',
    sendBtn: 'அனுப்பு',
    verifyOnOfficialSite: 'அதிகாரப்பூர்வ தளத்தில் சரிபார்க்கவும்',
  },
};
