import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Layers, Scale } from 'lucide-react';
import { UI_TRANSLATIONS } from '../i18n/translations';
import { LanguageCode } from '../types/pathfinder';

interface Props {
  language: LanguageCode;
}

interface GuidanceBundle {
  eyebrow: string;
  subtitle: string;
  tabStreams: string;
  tabCombos: string;
  tabMyths: string;
  doorsKeptOpen: string;
  practicalTip: string;
  targetField: string;
  suggestedSubjects: string;
  commonMyth: string;
  factLabel: string;
  streams: Array<{ name: string; keepsOpen: string; watchOut: string }>;
  combos: Array<{ goal: string; combo: string; why: string }>;
  myths: Array<{ myth: string; fact: string }>;
}

const GUIDANCE_CONTENT: Record<LanguageCode, GuidanceBundle> = {
  en: {
    eyebrow: 'Stage-by-Stage Indian School Decision Guide',
    subtitle:
      'Clear, plain-language guidance for Class 10 students choosing Class 11 streams, Class 11–12 subject combinations, and family conversations around common career myths.',
    tabStreams: 'Choosing a Stream After Class 10',
    tabCombos: 'Subject Combinations (Class 11–12)',
    tabMyths: 'Myths vs. Facts',
    doorsKeptOpen: 'Doors Kept Open:',
    practicalTip: 'Practical Tip:',
    targetField: 'Target Field',
    suggestedSubjects: 'Suggested Subjects:',
    commonMyth: 'Common Myth',
    factLabel: 'Fact:',
    streams: [
      {
        name: 'Science (PCM — Physics, Chemistry, Mathematics)',
        keepsOpen:
          'Engineering, AI/Data Science, Robotics, Architecture, Aviation, Economics (with Math), Defence, AND Commerce/Arts/Design.',
        watchOut:
          'Choose this only if you genuinely enjoy or are willing to build comfort with quantitative problem-solving—not just because of peer pressure.',
      },
      {
        name: 'Science (PCB — Physics, Chemistry, Biology)',
        keepsOpen:
          'MBBS, BDS, Allied Health Sciences, Physiotherapy, Nursing, Bioinformatics, Biotechnology, Nutrition, Psychology, Design, Law.',
        watchOut:
          'Pair Biology with Mathematics or Informatics Practices/Computer Science if your school allows, to keep Computational Biology & Data routes open.',
      },
      {
        name: 'Commerce (Accountancy, Business Studies, Economics)',
        keepsOpen:
          'CA, FinTech, Finance, Digital Marketing, Supply Chain, Hospitality, Law (CLAT), UI/UX Design, Management.',
        watchOut:
          'Taking Mathematics or Applied Mathematics in Class 11–12 keeps top Economics (Hons), Actuarial Science, and Data Analytics degrees open.',
      },
      {
        name: 'Arts / Humanities (History, Political Science, Psychology, Sociology, Media)',
        keepsOpen:
          'Law, Psychology, Journalism, Public Policy, UI/UX Design, Animation, Social Work, Civil Services, Hospitality, Teaching.',
        watchOut:
          'Check whether specific Psychology or Economics university honors programs prefer Psychology/Math at Class 12 level.',
      },
      {
        name: 'Vocational / Skill & ITI / Polytechnic Pathways',
        keepsOpen:
          'After Class 10 or 12: 3-year Engineering Diplomas, ITI trades (Electrician, CNC, Automotive EV, HVAC), Tourism, Culinary, Healthcare Technician.',
        watchOut:
          'Polytechnic diploma holders can enter 2nd-year B.Tech via lateral entry later—this is an affordable, respected earn-and-learn route.',
      },
    ],
    combos: [
      {
        goal: 'AI, Data Science, FinTech or Quantitative Economics',
        combo: 'English + Mathematics / Applied Math + Computer Science / Economics + Physics or Accountancy',
        why: 'Mathematics is the #1 prerequisite checked across B.Tech, BS Data Science, Economics (Hons), and Actuarial routes.',
      },
      {
        goal: 'Bioinformatics, Public Health & Allied Healthcare',
        combo: 'English + Biology + Chemistry + Physics + Informatics Practices / Mathematics',
        why: 'Gives eligibility for NEET-UG / AIIMS Paramedical while adding coding or stats skills for computational biology.',
      },
      {
        goal: 'UX Design, Animation, Architecture or Media',
        combo:
          'Any Stream (Humanities/Commerce/Science) + Fine Arts / Design / Computer Applications (PCM needed only for B.Arch)',
        why: 'NID DAT and most B.Des seats accept any Class 12 stream; portfolio clarity matters more than memorizing equations.',
      },
      {
        goal: 'Law, Climate Policy, Social Work & Civil Services',
        combo: 'English + Political Science + Economics + History / Legal Studies / Sociology',
        why: 'Builds reading comprehension, structured argumentation, and policy literacy needed for CLAT and CUET-UG humanities.',
      },
      {
        goal: 'Hands-On Tech, Renewable Energy & EV Technicians',
        combo:
          'Class 10 Science/Math → Polytechnic Diploma OR Class 12 PCM/Vocational + NSDC/Skill India certification',
        why: 'Fastest pathway to practical workshop competence, apprenticeships, and lateral B.Tech entry without massive coaching debt.',
      },
    ],
    myths: [
      {
        myth: '"Only Engineering and MBBS lead to respectable, stable careers."',
        fact: 'India’s fastest-growing roles include Allied Health, Cybersecurity, UX Design, Renewable Energy Technicians, FinTech, and Logistics—many with strong public degrees and far less oversupply.',
      },
      {
        myth: '"Choosing Arts/Humanities means you weren’t good at studies."',
        fact: 'Humanities leads directly to Corporate/Constitutional Law (NLUs), Policy Think-Tanks, UX Research, Clinical/Counselling Psychology, and Journalism—all highly competitive, skill-intensive fields.',
      },
      {
        myth: '"If we cannot afford private college fees, we have to give up on this career."',
        fact: 'Almost every field has low-cost public university degrees (CUET-UG), central/state polytechnics, scholarships on scholarships.gov.in, or hybrid programs like IITM BS with up to 75% fee waivers.',
      },
      {
        myth: '"Taking a Polytechnic Diploma or ITI closes the door to higher degrees."',
        fact: 'Diploma graduates can join B.E./B.Tech directly in the 2nd year through State Lateral Entry exams, and ITI learners can pursue Apprenticeships + NSQF/Bachelor of Vocation (B.Voc) degrees.',
      },
      {
        myth: '"You must decide your permanent life career at age 15 in Class 10."',
        fact: 'Class 10–12 stream choice is about keeping sensible doors open based on your current curiosity and strengths—career exploration evolves across college and skill building.',
      },
      {
        myth: '"An AI chatbot or career quiz tells me the single guaranteed right career."',
        fact: 'No software or test can predict your future. Tools like PathFinder summarize options and trade-offs so you, your family, and a human counsellor can make an informed choice.',
      },
    ],
  },
  hi: {
    eyebrow: 'भारतीय स्कूल के लिए चरण-दर-चरण निर्णय मार्गदर्शिका',
    subtitle:
      'कक्षा 10 के बाद स्ट्रीम चुनने, कक्षा 11–12 के विषय संयोजन तय करने और करियर से जुड़े सामान्य मिथकों पर परिवार के साथ स्पष्ट बातचीत के लिए सरल मार्गदर्शन।',
    tabStreams: 'कक्षा 10 के बाद स्ट्रीम चयन',
    tabCombos: 'विषय संयोजन (कक्षा 11–12)',
    tabMyths: 'मिथक बनाम तथ्य',
    doorsKeptOpen: 'खुलने वाले विकल्प:',
    practicalTip: 'व्यावहारिक सुझाव:',
    targetField: 'लक्ष्य क्षेत्र',
    suggestedSubjects: 'सुझाए गए विषय:',
    commonMyth: 'सामान्य मिथक',
    factLabel: 'तथ्य:',
    streams: [
      {
        name: 'विज्ञान (PCM — भौतिकी, रसायन विज्ञान, गणित)',
        keepsOpen:
          'इंजीनियरिंग, AI/डेटा साइंस, रोबोटिक्स, आर्किटेक्चर, एविएशन, अर्थशास्त्र (गणित के साथ), रक्षा सेवाएँ और कॉमर्स/आर्ट्स/डिज़ाइन भी।',
        watchOut:
          'इसे केवल साथियों के दबाव में नहीं, बल्कि तब चुनें जब आप संख्यात्मक और तार्किक प्रश्नों को हल करने में रुचि रखते हों।',
      },
      {
        name: 'विज्ञान (PCB — भौतिकी, रसायन विज्ञान, जीव विज्ञान)',
        keepsOpen:
          'MBBS, BDS, अलाइड हेल्थ साइंसेज, फ़िज़ियोथेरेपी, नर्सिंग, बायोइन्फॉर्मेटिक्स, बायोटेक्नोलॉजी, पोषण विज्ञान, मनोविज्ञान, डिज़ाइन और कानून।',
        watchOut:
          'यदि स्कूल अनुमति दे तो बायोलॉजी के साथ गणित या कंप्यूटर साइंस/IP लेने से कम्प्यूटेशनल बायोलॉजी और डेटा के रास्ते भी खुले रहते हैं।',
      },
      {
        name: 'कॉमर्स (लेखाशास्त्र, व्यवसाय अध्ययन, अर्थशास्त्र)',
        keepsOpen:
          'CA, फिनटेक, फ़ाइनेंस, डिजिटल मार्केटिंग, सप्लाई चेन, हॉस्पिटैलिटी, कानून (CLAT), UI/UX डिज़ाइन और प्रबंधन।',
        watchOut:
          'कक्षा 11–12 में गणित या एप्लाइड मैथ लेने से शीर्ष अर्थशास्त्र (ऑनर्स), एक्चुरियल साइंस और डेटा एनालिटिक्स डिग्री के अवसर खुले रहते हैं।',
      },
      {
        name: 'आर्ट्स / मानविकी (इतिहास, राजनीति विज्ञान, मनोविज्ञान, समाजशास्त्र, मीडिया)',
        keepsOpen:
          'कानून, मनोविज्ञान, पत्रकारिता, पब्लिक पॉलिसी, UI/UX डिज़ाइन, एनीमेशन, सोशल वर्क, सिविल सेवा, हॉस्पिटैलिटी और शिक्षण।',
        watchOut:
          'जाँच लें कि कुछ विश्वविद्यालय मनोविज्ञान या अर्थशास्त्र ऑनर्स के लिए कक्षा 12 में संबंधित विषय या गणित मांगते हैं या नहीं।',
      },
      {
        name: 'वोकेशनल / कौशल एवं ITI / पॉलिटेक्निक मार्ग',
        keepsOpen:
          'कक्षा 10 या 12 के बाद: 3-वर्षीय इंजीनियरिंग डिप्लोमा, ITI ट्रेड (इलेक्ट्रीशियन, CNC, EV ऑटोमोटिव, HVAC), पर्यटन और हेल्थकेयर तकनीशियन।',
        watchOut:
          'पॉलिटेक्निक डिप्लोमा धारक बाद में लेटरल एंट्री से सीधे B.Tech द्वितीय वर्ष में प्रवेश पा सकते हैं—यह किफ़ायती और सम्मानित रास्ता है।',
      },
    ],
    combos: [
      {
        goal: 'AI, डेटा साइंस, फिनटेक या क्वांटिटेटिव अर्थशास्त्र',
        combo: 'अंग्रेज़ी + गणित / एप्लाइड मैथ + कंप्यूटर साइंस / अर्थशास्त्र + भौतिकी या लेखाशास्त्र',
        why: 'B.Tech, BS डेटा साइंस, अर्थशास्त्र (ऑनर्स) और एक्चुरियल कोर्स में गणित सबसे प्रमुख पात्रता शर्त है।',
      },
      {
        goal: 'बायोइन्फॉर्मेटिक्स, पब्लिक हेल्थ और अलाइड हेल्थकेयर',
        combo: 'अंग्रेज़ी + जीव विज्ञान + रसायन विज्ञान + भौतिकी + इंफ़ॉर्मेटिक्स प्रैक्टिसेज़ / गणित',
        why: 'यह NEET-UG / AIIMS पैरामेडिकल की पात्रता देता है और कम्प्यूटेशनल बायोलॉजी के लिए कोडिंग/सांख्यिकी आधार भी बनाता है।',
      },
      {
        goal: 'UX डिज़ाइन, एनीमेशन, आर्किटेक्चर या मीडिया',
        combo:
          'कोई भी स्ट्रीम (मानविकी/कॉमर्स/विज्ञान) + फाइन आर्ट्स / डिज़ाइन / कंप्यूटर एप्लिकेशन (B.Arch के लिए PCM आवश्यक)',
        why: 'NID DAT और अधिकतर B.Des सीटें किसी भी स्ट्रीम को स्वीकार करती हैं; यहाँ पोर्टफ़ोलियो और रचनात्मक सोच अधिक मायने रखती है।',
      },
      {
        goal: 'कानून, जलवायु नीति, सोशल वर्क और सिविल सेवा',
        combo: 'अंग्रेज़ी + राजनीति विज्ञान + अर्थशास्त्र + इतिहास / लीगल स्टडीज़ / समाजशास्त्र',
        why: 'CLAT और CUET-UG मानविकी के लिए आवश्यक पठन समझ, तार्किक लेखन और नीति-बोध विकसित करता है।',
      },
      {
        goal: 'प्रैक्टिकल टेक, सौर ऊर्जा और EV तकनीशियन',
        combo: 'कक्षा 10 विज्ञान/गणित → पॉलिटेक्निक डिप्लोमा या कक्षा 12 PCM/वोकेशनल + NSDC/स्किल इंडिया प्रमाणपत्र',
        why: 'बिना भारी कोचिंग कर्ज़ के कार्यशाला कौशल, अप्रेंटिसशिप और लेटरल B.Tech प्रवेश का सबसे तेज़ रास्ता।',
      },
    ],
    myths: [
      {
        myth: '"केवल इंजीनियरिंग और MBBS ही सम्मानजनक और सुरक्षित करियर देते हैं।"',
        fact: 'भारत में अलाइड हेल्थ, साइबर सुरक्षा, UX डिज़ाइन, रिन्यूएबल एनर्जी, फिनटेक और लॉजिस्टिक्स तेज़ी से बढ़ रहे हैं—जहाँ सरकारी डिग्रियों के साथ बेहतरीन अवसर हैं।',
      },
      {
        myth: '"आर्ट्स/ह्यूमैनिटीज़ लेने का मतलब है कि छात्र पढ़ाई में कमज़ोर था।"',
        fact: 'मानविकी से कॉर्पोरेट/संवैधानिक कानून (NLUs), पॉलिसी थिंक-टैंक, UX रिसर्च, क्लिनिकल मनोविज्ञान और पत्रकारिता जैसे उच्च-कौशल क्षेत्रों का सीधा रास्ता खुलता है।',
      },
      {
        myth: '"अगर प्राइवेट कॉलेज की फ़ीस नहीं भर सकते, तो करियर का सपना छोड़ना पड़ेगा।"',
        fact: 'लगभग हर क्षेत्र में किफ़ायती सरकारी विश्वविद्यालय (CUET-UG), पॉलिटेक्निक, scholarships.gov.in की छात्रवृत्तियाँ और IITM BS जैसे 75% शुल्क माफ़ी वाले कार्यक्रम मौजूद हैं।',
      },
      {
        myth: '"पॉलिटेक्निक डिप्लोमा या ITI करने से बड़ी डिग्री के रास्ते बंद हो जाते हैं।"',
        fact: 'डिप्लोमा छात्र राज्य लेटरल एंट्री परीक्षा से सीधे B.Tech द्वितीय वर्ष में जुड़ सकते हैं, और ITI छात्र अप्रेंटिसशिप व B.Voc डिग्री कर सकते हैं।',
      },
      {
        myth: '"कक्षा 10 में 15 साल की उम्र में ही पूरी ज़िंदगी का करियर पक्का तय करना ज़रूरी है।"',
        fact: 'कक्षा 10–12 की स्ट्रीम का चुनाव अपनी वर्तमान जिज्ञासा के अनुसार सही विकल्प खुले रखने के लिए होता है—करियर की समझ कॉलेज और कौशल के साथ विकसित होती है।',
      },
      {
        myth: '"कोई AI चैटबॉट या क्विज़ एकमात्र गारंटीशुदा सही करियर बता सकता है।"',
        fact: 'कोई भी सॉफ़्टवेयर आपका भविष्य तय नहीं कर सकता। PathFinder विकल्पों और खर्चों को स्पष्ट करता है ताकि आप, आपका परिवार और काउंसलर सही निर्णय लें।',
      },
    ],
  },
  ta: {
    eyebrow: 'இந்தியப் பள்ளி மாணவர்களுக்கான படிப்படியான வழிகாட்டி',
    subtitle:
      '10-ஆம் வகுப்புக்குப் பிறகு பிரிவு தேர்வு, 11–12 பாடத் தொகுப்புகள் மற்றும் பொதுவான தொழில் தவறான கருத்துகள் குறித்து குடும்பத்துடன் தெளிவாகப் பேச உதவும் வழிகாட்டி.',
    tabStreams: '10-ஆம் வகுப்புக்குப் பிறகு பிரிவு தேர்வு',
    tabCombos: 'பாடத் தொகுப்புகள் (வகுப்பு 11–12)',
    tabMyths: 'கட்டுக்கதை vs உண்மை',
    doorsKeptOpen: 'திறந்திருக்கும் வாய்ப்புகள்:',
    practicalTip: 'நடைமுறை ஆலோசனை:',
    targetField: 'இலக்குத் துறை',
    suggestedSubjects: 'பரிந்துரைக்கப்படும் பாடங்கள்:',
    commonMyth: 'பொதுவான கட்டுக்கதை',
    factLabel: 'உண்மை:',
    streams: [
      {
        name: 'அறிவியல் (PCM — இயற்பியல், வேதியியல், கணிதம்)',
        keepsOpen:
          'பொறியியல், AI/தரவு அறிவியல், ரோபாட்டிக்ஸ், கட்டிடக்கலை, விமானவியல், பொருளாதாரம் (கணிதத்துடன்), பாதுகாப்புப் படைகள் மற்றும் வணிகம்/கலை/வடிவமைப்பு.',
        watchOut:
          'சக மாணவர்களின் அழுத்தத்தால் அல்லாமல், கணிதம் மற்றும் பகுப்பாய்வு சிக்கல்களைத் தீர்க்க உண்மையான ஆர்வம் இருந்தால் இதைத் தேர்ந்தெடுக்கவும்.',
      },
      {
        name: 'அறிவியல் (PCB — இயற்பியல், வேதியியல், உயிரியல்)',
        keepsOpen:
          'MBBS, BDS, துணை மருத்துவ அறிவியல், பிசியோதெரபி, செவிலியர், உயிர்-தகவலியல், உயிரித் தொழில்நுட்பம், ஊட்டச்சத்து, உளவியல், வடிவமைப்பு, சட்டம்.',
        watchOut:
          'பள்ளி அனுமதித்தால் உயிரியலுடன் கணிதம் அல்லது கணினி அறிவியலைச் சேர்த்தால் கணக்கீட்டு உயிரியல் மற்றும் தரவு வழிகள் திறந்திருக்கும்.',
      },
      {
        name: 'வணிகம் (கணக்குப்பதிவியல், வணிகவியல், பொருளாதாரம்)',
        keepsOpen:
          'CA, ஃபின்டெக், நிதி, டிஜிட்டல் மார்க்கெட்டிங், விநியோகச் சங்கிலி, விருந்தோம்பல், சட்டம் (CLAT), UI/UX வடிவமைப்பு, மேலாண்மை.',
        watchOut:
          '11–12-ஆம் வகுப்பில் கணிதம் அல்லது பயன்பாட்டுக் கணிதம் எடுத்தால் பொருளாதாரம் (Hons), காப்பீட்டுக் கணிதம் மற்றும் தரவுப் பகுப்பாய்வு வாய்ப்புகள் திறந்திருக்கும்.',
      },
      {
        name: 'கலை / மானுடவியல் (வரலாறு, அரசியல் அறிவியல், உளவியல், சமூகவியல், ஊடகம்)',
        keepsOpen:
          'சட்டம், உளவியல், இதழியல், பொதுக் கொள்கை, UI/UX வடிவமைப்பு, அனிமேஷன், சமூகப் பணி, குடிமைப் பணிகள், கற்பித்தல்.',
        watchOut:
          'சில பல்கலைக்கழகங்கள் உளவியல் அல்லது பொருளாதாரம் (Hons) சேர்க்கைக்கு 12-ஆம் வகுப்பில் உளவியல்/கணிதம் கேட்கின்றனவா எனச் சரிபார்க்கவும்.',
      },
      {
        name: 'தொழிற்கல்வி / திறன் & ITI / பாலிடெக்னிக் வழிகள்',
        keepsOpen:
          '10 அல்லது 12-ஆம் வகுப்புக்குப் பிறகு: 3-ஆண்டு பொறியியல் டிப்ளமோ, ITI (எலக்ட்ரீஷியன், CNC, EV ஆட்டோமோட்டிவ், HVAC), சுற்றுலா, மருத்துவ தொழில்நுட்பம்.',
        watchOut:
          'பாலிடெக்னிக் டிப்ளமோ முடித்தவர்கள் Lateral Entry மூலம் நேரடியாக B.Tech 2-ஆம் ஆண்டில் சேரலாம்—இது குறைந்த செலவிலான மதிப்புமிக்க பாதை.',
      },
    ],
    combos: [
      {
        goal: 'AI, தரவு அறிவியல், ஃபின்டெக் அல்லது அளவீட்டுப் பொருளாதாரம்',
        combo: 'ஆங்கிலம் + கணிதம் / பயன்பாட்டுக் கணிதம் + கணினி அறிவியல் / பொருளாதாரம் + இயற்பியல் அல்லது கணக்குப்பதிவியல்',
        why: 'B.Tech, BS தரவு அறிவியல், பொருளாதாரம் (Hons) மற்றும் காப்பீட்டுக் கணிதம் ஆகியவற்றில் கணிதம் முதன்மைத் தகுதியாகும்.',
      },
      {
        goal: 'உயிர்-தகவலியல், பொது சுகாதாரம் & துணை மருத்துவம்',
        combo: 'ஆங்கிலம் + உயிரியல் + வேதியியல் + இயற்பியல் + கணினி பயன்பாடு / கணிதம்',
        why: 'NEET-UG / AIIMS துணை மருத்துவத் தகுதியுடன் கணக்கீட்டு உயிரியலுக்கான நிரலாக்க அடித்தளத்தையும் தருகிறது.',
      },
      {
        goal: 'UX வடிவமைப்பு, அனிமேஷன், கட்டிடக்கலை அல்லது ஊடகம்',
        combo: 'எந்தப் பிரிவும் + நுண்கலை / வடிவமைப்பு / கணினி பயன்பாடு (B.Arch-க்கு மட்டும் PCM தேவை)',
        why: 'NID DAT மற்றும் பெரும்பாலான B.Des இடங்கள் எந்தப் பிரிவு மாணவர்களையும் ஏற்கின்றன; படைப்பாற்றல் முக்கியம்.',
      },
      {
        goal: 'சட்டம், காலநிலை கொள்கை, சமூகப் பணி & குடிமைப் பணிகள்',
        combo: 'ஆங்கிலம் + அரசியல் அறிவியல் + பொருளாதாரம் + வரலாறு / சட்டவியல் / சமூகவியல்',
        why: 'CLAT மற்றும் CUET-UG சேர்க்கைக்கு தேவையான வாசிப்புப் புரிதல், தர்க்க வாதம் மற்றும் கொள்கை அறிவை வளர்க்கிறது.',
      },
      {
        goal: 'செய்முறைத் தொழில்நுட்பம், சூரிய ஆற்றல் & EV தொழில்நுட்ப வல்லுநர்கள்',
        combo: '10-ஆம் வகுப்பு அறிவியல்/கணிதம் → பாலிடெக்னிக் டிப்ளமோ அல்லது 12-ஆம் வகுப்பு + NSDC/Skill India சான்றிதழ்',
        why: 'அதிக பயிற்சிக் கட்டணக் கடன் இன்றி தொழில்நுட்பத் திறன், பயிற்சி மற்றும் B.Tech நுழைவுக்கான விரைவான பாதை.',
      },
    ],
    myths: [
      {
        myth: '"பொறியியல் மற்றும் MBBS மட்டுமே மரியாதையான, நிலையான வாழ்க்கையைத் தரும்."',
        fact: 'துணை மருத்துவம், சைபர் பாதுகாப்பு, UX வடிவமைப்பு, புதுப்பிக்கத்தக்க ஆற்றல், ஃபின்டெக் ஆகியவை அரசுப் பட்டங்களுடன் வேகமாக வளரும் துறைகளாகும்.',
      },
      {
        myth: '"கலை/மானுடவியல் எடுத்தால் படிப்பில் பின்தங்கியவர்கள் என்று அர்த்தம்."',
        fact: 'மானுடவியல் மூலம் NLU சட்டப் படிப்பு, கொள்கை ஆய்வு, UX ஆராய்ச்சி, மருத்துவ உளவியல் மற்றும் இதழியல் போன்ற உயர்திறன் துறைகளுக்குச் செல்லலாம்.',
      },
      {
        myth: '"தனியார் கல்லூரிக் கட்டணம் செலுத்த முடியாவிட்டால் அந்தத் தொழிலை விட்டுவிட வேண்டும்."',
        fact: 'அனைத்துத் துறைகளிலும் குறைந்த கட்டண அரசுப் பல்கலைக்கழகங்கள் (CUET-UG), பாலிடெக்னிக், scholarships.gov.in மற்றும் 75% கட்டணச் சலுகை கொண்ட IITM BS போன்ற திட்டங்கள் உள்ளன.',
      },
      {
        myth: '"பாலிடெக்னிக் டிப்ளமோ அல்லது ITI செய்தால் உயர்கல்வி வாய்ப்புகள் மூடப்படும்."',
        fact: 'டிப்ளமோ மாணவர்கள் மாநில Lateral Entry தேர்வு மூலம் B.Tech 2-ஆம் ஆண்டில் சேரலாம்; ITI மாணவர்கள் B.Voc பட்டப் படிப்புகளையும் தொடரலாம்.',
      },
      {
        myth: '"10-ஆம் வகுப்பில் 15 வயதிலேயே வாழ்நாள் முழுவதுமான தொழிலை முடிவு செய்ய வேண்டும்."',
        fact: '10–12 பிரிவுத் தேர்வு உங்கள் தற்போதைய ஆர்வத்திற்கேற்ப நல்ல வாய்ப்புகளைத் திறந்து வைப்பதற்கே; கல்லூரியிலும் திறன் கற்றலிலும் உங்கள் பாதை வளரும்.',
      },
      {
        myth: '"ஒரு AI சாட்பாட் அல்லது வினாடி வினா ஒரே சரியான தொழிலை உறுதியாகச் சொல்லும்."',
        fact: 'எந்த மென்பொருளும் உங்கள் எதிர்காலத்தைத் தீர்மானிக்காது. PathFinder விருப்பங்களையும் செலவுகளையும் விளக்குகிறது; நீங்கள், குடும்பம் மற்றும் ஆலோசகர் இணைந்து முடிவெடுக்க உதவுகிறது.',
      },
    ],
  },
};

export const GuidancePagesView: React.FC<Props> = ({ language }) => {
  const t = UI_TRANSLATIONS[language];
  const content = GUIDANCE_CONTENT[language];
  const [tab, setTab] = useState<'streams' | 'combos' | 'myths'>('streams');

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
          {content.eyebrow}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#1E293B]">{t.guidanceTitle}</h1>
        <p className="mt-1.5 text-sm text-[#475569]">{content.subtitle}</p>

        <div className="mt-5 flex flex-wrap gap-2 border-t border-[#E2EBF6] pt-4">
          <button
            type="button"
            onClick={() => setTab('streams')}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'streams'
                ? 'bg-[#3B6FB6] text-white'
                : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {content.tabStreams}
          </button>
          <button
            type="button"
            onClick={() => setTab('combos')}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'combos'
                ? 'bg-[#3B6FB6] text-white'
                : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" />
            {content.tabCombos}
          </button>
          <button
            type="button"
            onClick={() => setTab('myths')}
            className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition ${
              tab === 'myths'
                ? 'bg-[#3B6FB6] text-white'
                : 'border border-[#E2E8F0] bg-[#F4F7FB] text-[#475569] hover:text-[#1E293B]'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            {content.tabMyths}
          </button>
        </div>
      </div>

      {tab === 'streams' && (
        <div className="space-y-4">
          {content.streams.map((card) => (
            <div key={card.name} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <h2 className="text-base font-bold text-[#1E293B]">{card.name}</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#334155]">
                <strong className="text-[#2E5696]">{content.doorsKeptOpen}</strong> {card.keepsOpen}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-[#475569]">
                <strong className="text-[#B45309]">{content.practicalTip}</strong> {card.watchOut}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'combos' && (
        <div className="grid gap-4 md:grid-cols-2">
          {content.combos.map((item) => (
            <div key={item.goal} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#3B6FB6]">
                {content.targetField}
              </p>
              <h2 className="mt-1 text-base font-bold text-[#1E293B]">{item.goal}</h2>
              <p className="mt-2 rounded-lg border border-[#E5EAF2] bg-[#F8FAFC] p-3 text-xs font-semibold text-[#1E293B]">
                {content.suggestedSubjects} {item.combo}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">{item.why}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'myths' && (
        <div className="space-y-4">
          {content.myths.map((m) => (
            <div key={m.myth} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                {content.commonMyth}
              </p>
              <p className="mt-1 text-sm font-semibold text-[#1E293B]">{m.myth}</p>
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#C9DAF0] bg-[#F4F7FB] p-3 text-xs text-[#2E5696]">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2E5696]" />
                <p>
                  <strong className="text-[#26457A]">{content.factLabel}</strong> {m.fact}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
