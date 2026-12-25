import React, { useState } from 'react';
import { Lock, PhoneCall, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { pathfinderApi } from '../api/client';
import { LanguageCode, StudentProfile } from '../types/pathfinder';

interface Props {
  language: LanguageCode;
  studentToken: string | null;
  profile: StudentProfile | null;
  onDataDeleted: () => void;
}

const PRIVACY_COPY: Record<
  LanguageCode,
  {
    title: string;
    subtitle: string;
    badge: string;
    cards: Array<{ heading: string; body: string }>;
    helplineTitle: string;
    helplineBody: string;
    deleteHeading: string;
    deleteBody: string;
    deleteBtn: string;
    confirmDeleteBtn: string;
    cancelBtn: string;
    deletedDone: string;
    notSignedIn: string;
  }
> = {
  en: {
    title: 'Student Privacy & DPDP Act 2023 Notice',
    subtitle:
      'Written in plain language so students (Classes 8–12) and parents/guardians clearly understand what PathFinder stores, what never leaves to AI, and how you stay in control.',
    badge: 'DPDP Act 2023 Minor-Safe Design',
    cards: [
      {
        heading: '1. Only Essential Academic Preferences',
        body: 'We collect only your class/grade, stream, subjects, interests, optional state/budget preference, and quiz answers. Guest mode works without any email address or phone number.',
      },
      {
        heading: '2. Zero Personal Details Sent to AI',
        body: 'Your name, email address, account ID, and phone numbers are never included in Gemini AI prompts. Anonymized academic context alone is used to generate suggestions.',
      },
      {
        heading: '3. Parent / Guardian Consent for Under-18 Students',
        body: 'Because PathFinder serves school students (typically under 18), a parent or guardian must review and approve onboarding before saving preferences or using AI guidance.',
      },
      {
        heading: '4. Human Counsellor Requests & Anonymity',
        body: 'Counsellor requests remain private to your school counsellor. You can send requests anonymously using a safeguard reference ID (like SFG-1234) without revealing your name.',
      },
    ],
    helplineTitle: '24x7 Student Support Helplines (India)',
    helplineBody:
      'If you ever feel overwhelmed by exam panic, bullying, family stress, or unsafe situations, talk to a trusted adult and call Tele-MANAS (14416 / 1800-891-4416) or Childline (1098).',
    deleteHeading: 'Right to Erasure — Delete My Data',
    deleteBody:
      'You or your parent/guardian can permanently erase your profile, quiz results, saved roadmaps, chat history, and counselling requests at any time with one click.',
    deleteBtn: 'Delete All My Data',
    confirmDeleteBtn: 'Yes, Permanently Erase My Data',
    cancelBtn: 'Cancel',
    deletedDone: 'Your profile, saved roadmaps, chat history, and counselling records have been deleted.',
    notSignedIn: 'You are not signed into a student or guest session right now.',
  },
  hi: {
    title: 'छात्र गोपनीयता और DPDP अधिनियम 2023 सूचना',
    subtitle:
      'सरल भाषा में ताकि कक्षा 8–12 के छात्र और माता-पिता/अभिभावक स्पष्ट रूप से समझ सकें कि PathFinder क्या सहेजता है, AI को क्या कभी नहीं भेजा जाता, और आपका पूरा नियंत्रण कैसे रहता है।',
    badge: 'DPDP अधिनियम 2023 छात्र-सुरक्षा नीति',
    cards: [
      {
        heading: '1. केवल ज़रूरी शैक्षणिक जानकारी',
        body: 'हम केवल आपकी कक्षा, स्ट्रीम, विषय, रुचियाँ, राज्य/बजट प्राथमिकता और क्विज़ उत्तर सहेजते हैं। गेस्ट मोड बिना ईमेल या फ़ोन नंबर के काम करता है।',
      },
      {
        heading: '2. AI को कोई व्यक्तिगत जानकारी नहीं भेजी जाती',
        body: 'आपका नाम, ईमेल पता, खाता ID या फ़ोन नंबर कभी भी Gemini AI प्रॉम्प्ट में शामिल नहीं किया जाता। सुझावों के लिए केवल पहचान-रहित शैक्षणिक संदर्भ उपयोग होता है।',
      },
      {
        heading: '3. 18 वर्ष से कम उम्र के छात्रों के लिए अभिभावक सहमति',
        body: 'PathFinder स्कूली छात्रों (आमतौर पर 18 वर्ष से कम) के लिए है, इसलिए प्रोफ़ाइल शुरू करने से पहले माता-पिता या अभिभावक की सहमति आवश्यक है।',
      },
      {
        heading: '4. स्कूल काउंसलर अनुरोध और गुमनामी',
        body: 'काउंसलर अनुरोध केवल आपके स्कूल काउंसलर के लिए निजी रहते हैं। आप बिना नाम बताए गुमनाम सेफगार्ड संदर्भ ID से भी मदद मांग सकते हैं।',
      },
    ],
    helplineTitle: '24x7 छात्र सहायता हेल्पलाइन (भारत)',
    helplineBody:
      'यदि कभी परीक्षा का डर, बुलीइंग, पारिवारिक दबाव या असुरक्षा महसूस हो, तो किसी भरोसेमंद वयस्क से बात करें और Tele-MANAS (14416 / 1800-891-4416) या Childline (1098) पर कॉल करें।',
    deleteHeading: 'डेटा हटाने का अधिकार — मेरा डेटा हटाएँ',
    deleteBody:
      'आप या आपके माता-पिता/अभिभावक एक क्लिक में अपनी प्रोफ़ाइल, क्विज़ परिणाम, रोडमैप, चैट इतिहास और काउंसलर अनुरोध हमेशा के लिए हटा सकते हैं।',
    deleteBtn: 'मेरा सारा डेटा हटाएँ',
    confirmDeleteBtn: 'हाँ, मेरा डेटा स्थायी रूप से हटाएँ',
    cancelBtn: 'रद्द करें',
    deletedDone: 'आपकी प्रोफ़ाइल, रोडमैप, चैट इतिहास और काउंसलर रिकॉर्ड स्थायी रूप से हटा दिए गए हैं।',
    notSignedIn: 'अभी कोई छात्र या गेस्ट सत्र सक्रिय नहीं है।',
  },
  ta: {
    title: 'மாணவர் தனியுரிமை மற்றும் DPDP சட்டம் 2023 அறிவிப்பு',
    subtitle:
      '8–12 ஆம் வகுப்பு மாணவர்களும் பெற்றோர்/பாதுகாவலர்களும் எளிதாகப் புரிந்துகொள்ளும் வகையில் PathFinder என்ன சேமிக்கிறது, AI-க்கு என்ன அனுப்பப்படுவதில்லை, மற்றும் உங்கள் உரிமைகள் என்ன என்பதை இங்கே காணலாம்.',
    badge: 'DPDP சட்டம் 2023 மாணவர் பாதுகாப்பு வடிவமைப்பு',
    cards: [
      {
        heading: '1. அவசியமான கல்வி விருப்பங்கள் மட்டுமே',
        body: 'உங்கள் வகுப்பு, பிரிவு, பாடங்கள், ஆர்வங்கள், மாநிலம்/பட்ஜெட் விருப்பம் மற்றும் வினாடி வினா பதில்கள் மட்டுமே சேமிக்கப்படுகின்றன. விருந்தினர் பயன்முறைக்கு மின்னஞ்சல் அல்லது தொலைபேசி எண் தேவையில்லை.',
      },
      {
        heading: '2. AI-க்கு தனிப்பட்ட தகவல்கள் அனுப்பப்படாது',
        body: 'உங்கள் பெயர், மின்னஞ்சல், கணக்கு ID மற்றும் தொலைபேசி எண்கள் ஒருபோதும் Gemini AI-க்கு அனுப்பப்படாது. கல்வித் தகவல்கள் மட்டுமே பரிந்துரைகளுக்குப் பயன்படுத்தப்படும்.',
      },
      {
        heading: '3. 18 வயதுக்குட்பட்ட மாணவர்களுக்கான பெற்றோர் ஒப்புதல்',
        body: 'PathFinder பள்ளி மாணவர்களுக்கானது என்பதால், 18 வயதுக்குட்பட்டவர்களுக்கு பெற்றோர் அல்லது பாதுகாவலர் ஒப்புதல் அவசியம்.',
      },
      {
        heading: '4. பள்ளி ஆலோசகர் உதவி மற்றும் ரகசியத்தன்மை',
        body: 'ஆலோசகர் கோரிக்கைகள் உங்கள் பள்ளி ஆலோசகருக்கு மட்டுமே தெரியும். உங்கள் பெயரை வெளியிடாமல் அநாமதேய குறிப்பு ID மூலம் உதவி கேட்கலாம்.',
      },
    ],
    helplineTitle: '24x7 மாணவர் உதவி எண்கள் (இந்தியா)',
    helplineBody:
      'தேர்வு பயம், கேலி அல்லது மன அழுத்தம் ஏற்பட்டால் நம்பிக்கையான பெரியவரிடம் பேசுங்கள்; Tele-MANAS (14416 / 1800-891-4416) அல்லது Childline (1098) எண்களை அழைக்கலாம்.',
    deleteHeading: 'தகவல் அழிக்கும் உரிமை — என் தகவலை நீக்கு',
    deleteBody:
      'நீங்களோ உங்கள் பெற்றோர்/பாதுகாவலரோ எப்போது வேண்டுமானாலும் உங்கள் சுயவிவரம், வினாடி வினா, வழிகாட்டித் திட்டங்கள் மற்றும் உரையாடல் வரலாற்றை நிரந்தரமாக நீக்கலாம்.',
    deleteBtn: 'என் அனைத்து தகவல்களையும் நீக்கு',
    confirmDeleteBtn: 'ஆம், என் தகவல்களை நிரந்தரமாக நீக்குக',
    cancelBtn: 'ரத்து செய்',
    deletedDone: 'உங்கள் சுயவிவரம், வழிகாட்டித் திட்டங்கள் மற்றும் உரையாடல் வரலாறு நீக்கப்பட்டன.',
    notSignedIn: 'தற்போது மாணவர் அல்லது விருந்தினர் அமர்வு எதுவும் செயலில் இல்லை.',
  },
};

export const PrivacyPolicyView: React.FC<Props> = ({
  language,
  studentToken,
  profile,
  onDataDeleted,
}) => {
  const copy = PRIVACY_COPY[language] || PRIVACY_COPY.en;
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleDelete = async () => {
    if (!studentToken) return;
    setDeleting(true);
    setError('');
    try {
      await pathfinderApi.deleteMyData(studentToken);
      onDataDeleted();
      setConfirming(false);
      setMessage(copy.deletedDone);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete data.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 md:p-8">
        <div className="inline-flex items-center gap-1.5 rounded-md border border-[#C9DAF0] bg-[#F4F7FB] px-3 py-1 text-xs font-semibold text-[#2E5696]">
          <ShieldCheck className="h-4 w-4" />
          <span>{copy.badge}</span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight text-[#1E293B]">{copy.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">{copy.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {copy.cards.map((card) => (
          <div key={card.heading} className="rounded-xl border border-[#E2E8F0] bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#1E293B]">
              {card.heading.includes('AI') ? (
                <Lock className="h-4 w-4 shrink-0 text-[#3B6FB6]" />
              ) : (
                <UserCheck className="h-4 w-4 shrink-0 text-[#3B6FB6]" />
              )}
              <span>{card.heading}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#C9DAF0] bg-[#F4F7FB] p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#26457A]">
          <PhoneCall className="h-4 w-4 shrink-0 text-[#2E5696]" />
          <span>{copy.helplineTitle}</span>
        </div>
        <p className="mt-1.5 text-sm text-[#334155]">{copy.helplineBody}</p>
      </div>

      <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-6">
        <h2 className="text-base font-semibold text-[#92400E]">{copy.deleteHeading}</h2>
        <p className="mt-1.5 text-sm text-[#78350F]">{copy.deleteBody}</p>

        {message && (
          <div className="mt-3 rounded-lg border border-[#C9DAF0] bg-white px-3 py-2 text-xs font-medium text-[#2E5696]">
            {message}
          </div>
        )}
        {error && (
          <div className="mt-3 rounded-lg border border-[#FDE68A] bg-white px-3 py-2 text-xs text-[#92400E]">
            {error}
          </div>
        )}

        <div className="mt-4">
          {!studentToken || !profile ? (
            <p className="text-xs font-medium text-[#92400E]">{copy.notSignedIn}</p>
          ) : !confirming ? (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#D97706] bg-white px-4 py-2 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7]"
            >
              <Trash2 className="h-4 w-4" />
              <span>{copy.deleteBtn}</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-2 rounded-lg bg-[#D97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-60"
              >
                <Trash2 className="h-4 w-4" />
                <span>{deleting ? '...' : copy.confirmDeleteBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#334155]"
              >
                {copy.cancelBtn}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
