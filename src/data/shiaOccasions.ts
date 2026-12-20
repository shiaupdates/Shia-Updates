import type { ShiaOccasionItem } from '../types';

/**
 * Verified Twelver (Ithna-Asheri) Shia Islamic Religious Occasions across all 12 Hijri months.
 * Every date is mapped against the Hijri month and day determined by the Indian Shia crescent calendar.
 */
export const SHIA_RELIGIOUS_OCCASIONS: ShiaOccasionItem[] = [
  // 1. Muharram al-Haram
  {
    id: 'occ_1_1_muharram_new_year',
    hijriMonth: 1,
    hijriDay: 1,
    category: 'occasion',
    title: '1st Muharram — Beginning of Azadari & Hijri New Year',
    titleHi: '1 मुहर्रम — अज़ादारी की शुरुआत और हिजरी नव वर्ष',
    titleUr: 'یکم محرم — آغازِ عزاداری اور ہجری نیا سال',
    shortDescription: 'Opening day of Muharram al-Haram and the two-month Ayyam-e-Aza mourning season.',
    historicalNote:
      'Marks the first month of the Islamic Hijri calendar and the commencement of Majalis-e-Aza across India remembering the sacrifice of Imam Husain (A.S.) and his companions at Karbala (61 AH).',
  },
  {
    id: 'occ_1_1_ashra_majalis',
    hijriMonth: 1,
    hijriDay: 1,
    endDay: 10,
    category: 'occasion',
    title: '1st–10th Muharram — Ashra-e-Majalis (Ashra-e-Muharram)',
    titleHi: '1 से 10 मुहर्रम — अशरा-ए-मजालिस',
    titleUr: 'یکم تا 10 محرم — عشرہ مجالسِ عزا',
    shortDescription: 'Ten days of Majalis-e-Aza, Marsiya, and Noha khwani remembering Karbala (1–10 Muharram).',
    historicalNote:
      'From the crescent of Muharram through Youm-e-Ashura, Shia Imambargahs and Azakhanas hold daily Majalis commemorating the stand of Imam Husain (A.S.) and his Ahlul Bayt.',
  },
  {
    id: 'occ_1_2_karbala_arrival',
    hijriMonth: 1,
    hijriDay: 2,
    category: 'occasion',
    title: 'Arrival of Imam Husain (A.S.) in Karbala',
    titleHi: 'कर्बला में इमाम हुसैन (अ.स.) का आगमन',
    titleUr: 'کربلا میں امام حسینؑ کی تشریف آوری',
    shortDescription: 'Imam Husain (A.S.) and his family reached the plain of Karbala in 61 AH.',
    historicalNote:
      'On 2 Muharram 61 AH, the caravan of Imam Husain (A.S.) halted at Naynawa / Karbala beside the Euphrates and set up camp.',
  },
  {
    id: 'occ_1_7_water_ban',
    hijriMonth: 1,
    hijriDay: 7,
    category: 'occasion',
    title: '7th Muharram — Water Supply Cut Off at Karbala',
    titleHi: '7 मुहर्रम — कर्बला में पानी बंद किया गया',
    titleUr: '7 محرم — کربلا میں خیامِ حسینیؑ پر پانی کی بندش',
    shortDescription: 'Remembrance of thirst in the camp of Imam Husain (A.S.) and Sabeel-e-Husain.',
    historicalNote:
      'On 7 Muharram 61 AH, Yazid’s commander Umar ibn Sa’d blocked the camp of Imam Husain (A.S.) from accessing the Euphrates River. Indian Shia communities traditionally establish Sabeels from this day.',
  },
  {
    id: 'occ_1_9_tasua',
    hijriMonth: 1,
    hijriDay: 9,
    category: 'occasion',
    title: '9th Muharram — Tasu’a & Hazrat Abbas (A.S.)',
    titleHi: '9 मुहर्रम — तासूआ और हज़रत अब्बास (अ.स.)',
    titleUr: '9 محرم — تاسوعہ و یومِ حضرت عباس علمدارؑ',
    shortDescription: 'Eve of Ashura; remembrance of Hazrat Abbas ibn Ali (A.S.) and Shab-e-Ashur.',
    historicalNote:
      'On Tasu’a (9 Muharram 61 AH), Imam Husain (A.S.) sought one night of respite for worship, prayer, and recitation of the Qur’an before the battle of Ashura.',
  },
  {
    id: 'occ_1_10_ashura',
    hijriMonth: 1,
    hijriDay: 10,
    category: 'shahadat',
    title: '10th Muharram — Youm-e-Ashura (Shahadat of Imam Husain A.S.)',
    titleHi: '10 मुहर्रम — यौम-ए-आशूरा (शहादत इमाम हुसैन अ.स.)',
    titleUr: '10 محرم — یومِ عاشورہ (شہادت امام حسینؑ)',
    shortDescription: 'Martyrdom of Imam Husain (A.S.), his family members, and 72 loyal companions in 61 AH.',
    historicalNote:
      'On Friday/Wednesday 10 Muharram 61 AH (680 CE), Imam Husain ibn Ali (A.S.), Hazrat Abbas (A.S.), Hazrat Ali Akbar (A.S.), six-month-old Ali Asghar (A.S.), and his companions were martyred on the plains of Karbala standing for truth and justice.',
  },
  {
    id: 'occ_1_11_sham_e_ghariban',
    hijriMonth: 1,
    hijriDay: 11,
    category: 'occasion',
    title: '11th Muharram — Departure of the Captives of Karbala',
    titleHi: '11 मुहर्रम — असीरान-ए-कर्बला का सफ़र',
    titleUr: '11 محرم — اسیرانِ کربلا کی کوفہ روانگی',
    shortDescription: 'Sayyida Zainab (S.A.) and Imam Zainul Abideen (A.S.) led toward Kufa.',
    historicalNote:
      'Following Sham-e-Ghariban, the surviving women and children of the Prophet’s household alongside Imam Ali Zainul Abideen (A.S.) were taken toward Kufa and Damascus, carrying the message of Karbala.',
  },
  {
    id: 'occ_1_12_soyem',
    hijriMonth: 1,
    hijriDay: 12,
    category: 'occasion',
    title: '12th Muharram — Soyem of Shuhada-e-Karbala',
    titleHi: '12 मुहर्रम — सोयम शुहदा-ए-कर्बला',
    titleUr: '12 محرم — سوئم شہدائے کربلاؑ',
    shortDescription: 'Third-day Soyem majalis and Fatiha for Imam Husain (A.S.) and the martyrs of Karbala.',
    historicalNote:
      'On 12 Muharram 61 AH (two days after Ashura), Imam Ali Zainul Abideen (A.S.) and members of Banu Asad buried the sacred bodies of the martyrs of Karbala. Observed in India with Majalis-e-Soyem.',
  },
  {
    id: 'occ_1_25_imam_sajjad',
    hijriMonth: 1,
    hijriDay: 25,
    category: 'shahadat',
    title: 'Shahadat of Imam Ali Zainul Abideen (A.S.)',
    titleHi: 'शहादत इमाम अली ज़ैनुल आबिदीन (अ.स.)',
    titleUr: 'شہادت امام علی زین العابدینؑ',
    shortDescription: 'Martyrdom of the Fourth Shia Imam, author of Sahifa-e-Sajjadiya (95 AH).',
    historicalNote:
      'Imam Ali ibn al-Husain al-Sajjad (A.S.), the sole surviving adult son of Imam Husain (A.S.) at Karbala, preserved the ethos of Karbala through his supplications in Sahifa-e-Sajjadiya and passed away in Medina in 95 AH (25 Muharram is the widely observed date in India).',
  },

  // 2. Safar al-Muzaffar
  {
    id: 'occ_2_7_imam_kadhim',
    hijriMonth: 2,
    hijriDay: 7,
    category: 'wiladat',
    title: 'Wiladat of Imam Musa al-Kadhim (A.S.)',
    titleHi: 'विलादत इमाम मूसा काज़िम (अ.स.)',
    titleUr: 'ولادت امام موسیٰ کاظمؑ',
    shortDescription: 'Birth anniversary of the Seventh Imam (128 AH) — observed quietly during Ayyam-e-Aza.',
    historicalNote:
      'Born at al-Abwa between Mecca and Medina on 7 Safar 128 AH. Note that some historical traditions also commemorate 7 Safar in connection with Imam Hasan (A.S.), so Indian Shia communities observe Aza solemnity during Safar.',
  },
  {
    id: 'occ_2_20_arbaeen',
    hijriMonth: 2,
    hijriDay: 20,
    category: 'occasion',
    title: '20th Safar — Arbaeen / Chehlum of Imam Husain (A.S.)',
    titleHi: '20 सफ़र — अरबईन / चेहलुम इमाम हुसैन (अ.स.)',
    titleUr: '20 صفر — اربعین / چہلم امام حسینؑ',
    shortDescription: '40th-day commemoration of the martyrdom of Imam Husain (A.S.) and his companions.',
    historicalNote:
      'Marks forty days after Ashura, when Jabir ibn Abdullah al-Ansari (R.A.) arrived in Karbala alongside the return of the Ahlul Bayt (A.S.) from Damascus in 61/62 AH. Recitation of Ziyarat-e-Arbaeen is strongly emphasized.',
  },
  {
    id: 'occ_2_28_prophet_imam_hasan',
    hijriMonth: 2,
    hijriDay: 28,
    category: 'shahadat',
    title: 'Wafat of Prophet Muhammad (SAWW) & Shahadat of Imam Hasan (A.S.)',
    titleHi: 'वफ़ात पैग़म्बर मुहम्मद (स.अ.व.व.) व शहादत इमाम हसन (अ.स.)',
    titleUr: 'وفات پیغمبرِ اسلامﷺ و شہادت امام حسن مجتبیٰؑ',
    shortDescription: 'Demise of the Holy Prophet (11 AH) and martyrdom of the Second Imam (50 AH).',
    historicalNote:
      'On 28 Safar 11 AH, the Seal of Prophets Muhammad al-Mustafa (SAWW) departed from this world in Medina. Decades later on 28 Safar 50 AH, his elder grandson Imam Hasan al-Mujtaba (A.S.) was poisoned and martyred in Medina.',
  },
  {
    id: 'occ_2_29_imam_ridha',
    hijriMonth: 2,
    hijriDay: 30,
    category: 'shahadat',
    title: '30th Safar — Shahadat of Imam Ali al-Ridha (A.S.)',
    titleHi: '30 सफ़र — शहादत इमाम अली रज़ा (अ.स.)',
    titleUr: '30 صفر — شہادت امام علی رضاؑ',
    shortDescription: 'Martyrdom of the Eighth Imam in Tus / Mashhad (203 AH); observed on last day of Safar.',
    historicalNote:
      'Imam Ali ibn Musa al-Ridha (A.S.) was martyred in 203 AH in Tus (Mashhad, Iran). Indian Shia communities commemorate his Shahadat on 30 Safar (or 29 Safar when the lunar month is 29 days).',
  },

  // 3. Rabi al-Awwal
  {
    id: 'occ_3_8_imam_askari',
    hijriMonth: 3,
    hijriDay: 8,
    category: 'shahadat',
    title: 'Shahadat of Imam Hasan al-Askari (A.S.)',
    titleHi: 'शहादत इमाम हसन असकरी (अ.स.)',
    titleUr: 'شہادت امام حسن عسکریؑ',
    shortDescription: 'Martyrdom of the Eleventh Shia Imam in Samarra (260 AH) — final day of Ayyam-e-Aza.',
    historicalNote:
      'Imam Hasan ibn Ali al-Askari (A.S.) attained martyrdom in Samarra on 8 Rabi al-Awwal 260 AH. This marks the conclusion of the traditional two-month-eight-day mourning season (8th Rabi al-Awwal).',
  },
  {
    id: 'occ_3_9_eid_e_zahra',
    hijriMonth: 3,
    hijriDay: 9,
    category: 'eid',
    title: '9th Rabi al-Awwal — Eid-e-Zahra & Imamat of Imam Mahdi (A.J.F.)',
    titleHi: '9 रबी उल अव्वल — ईद-ए-ज़हरा व इमामत इमाम महदी (अ.त.फ.)',
    titleUr: '9 ربیع الاول — عیدِ زہراؑ و آغازِ امامت امام مہدیؑ',
    shortDescription: 'Day of commencement of the Imamat of the Twelfth Imam, al-Hujjat ibn al-Hasan (A.J.F.).',
    historicalNote:
      'In 260 AH, following the martyrdom of Imam Hasan al-Askari (A.S.), the Imamat of the Twelfth Imam Muhammad al-Mahdi (A.J.F.) formally began on 9 Rabi al-Awwal.',
  },
  {
    id: 'occ_3_17_milad_un_nabi_sadiq',
    hijriMonth: 3,
    hijriDay: 17,
    category: 'wiladat',
    title: 'Wiladat of Prophet Muhammad (SAWW) & Imam Jafar al-Sadiq (A.S.)',
    titleHi: 'विलादत पैग़म्बर मुहम्मद (स.अ.व.व.) व इमाम जाफ़र सादिक़ (अ.स.)',
    titleUr: 'ولادت پیغمبرِ اسلامﷺ و امام جعفر صادقؑ',
    shortDescription: 'Blessed birth anniversaries of the Holy Prophet (53 BH) and the Sixth Imam (83 AH).',
    historicalNote:
      'Shia Islamic tradition celebrates 17 Rabi al-Awwal (within Islamic Unity Week, 12–17 Rabi al-Awwal) as the birth anniversary of both Prophet Muhammad (SAWW) and his sixth successor Imam Jafar ibn Muhammad al-Sadiq (A.S.).',
  },

  // 4. Rabi al-Thani
  {
    id: 'occ_4_8_imam_askari_wiladat',
    hijriMonth: 4,
    hijriDay: 8,
    category: 'wiladat',
    title: 'Wiladat of Imam Hasan al-Askari (A.S.)',
    titleHi: 'विलादत इमाम हसन असकरी (अ.स.)',
    titleUr: 'ولادت امام حسن عسکریؑ',
    shortDescription: 'Birth anniversary of the Eleventh Imam (232 AH).',
    historicalNote:
      'Imam Hasan al-Askari (A.S.), father of Imam al-Mahdi (A.J.F.), was born in Medina in 232 AH (commonly commemorated on 8 or 10 Rabi al-Thani in India).',
  },
  {
    id: 'occ_4_10_sayyida_masooma_wafat',
    hijriMonth: 4,
    hijriDay: 10,
    category: 'wafat',
    title: 'Wafat of Sayyida Fatima al-Masooma (S.A.)',
    titleHi: 'वफ़ात सैयदा फ़ातिमा मासूमा (स.अ.)',
    titleUr: 'وفات حضرت فاطمہ معصومہ قمؑ',
    shortDescription: 'Passing of the daughter of Imam Musa al-Kadhim (A.S.) in Qom (201 AH).',
    historicalNote:
      'Sayyida Fatima al-Masooma (S.A.), revered sister of Imam Ali al-Ridha (A.S.), passed away in Qom in 201 AH while traveling to Khorasan to visit her brother.',
  },

  // 5. Jumada al-Ula
  {
    id: 'occ_5_5_sayyida_zainab_wiladat',
    hijriMonth: 5,
    hijriDay: 5,
    category: 'wiladat',
    title: 'Wiladat of Sayyida Zainab al-Kubra (S.A.)',
    titleHi: 'विलादत सैयदा ज़ैनब अल-कुबरा (स.अ.)',
    titleUr: 'ولادت حضرت زینب کبریٰؑ',
    shortDescription: 'Birth anniversary of the daughter of Imam Ali (A.S.) and Sayyida Fatima (S.A.) (5 AH).',
    historicalNote:
      'Born in Medina on 5 Jumada al-Ula 5 AH, Sayyida Zainab (S.A.) became the courageous voice of Karbala who defended Imam Zainul Abideen (A.S.) and exposed tyranny in the courts of Kufa and Damascus.',
  },
  {
    id: 'occ_5_13_fatimiyah_first',
    hijriMonth: 5,
    hijriDay: 13,
    category: 'shahadat',
    title: 'Ayyam-e-Fatimiyah (First Narration — 13–15 Jumada al-Ula)',
    titleHi: 'अय्याम-ए-फ़ातिमिया (प्रथम रिवायत)',
    titleUr: 'ایامِ فاطمیہؑ (پہلی روایت)',
    shortDescription: 'Commemoration of the martyrdom of Sayyida Fatima al-Zahra (S.A.) (75 days after Prophet).',
    historicalNote:
      'According to the 75-day narration following 28 Safar, the martyrdom of Sayyida Fatima al-Zahra (S.A.) fell between 13 and 15 Jumada al-Ula 11 AH.',
  },

  // 6. Jumada al-Thani
  {
    id: 'occ_6_3_sayyida_fatima_shahadat',
    hijriMonth: 6,
    hijriDay: 3,
    category: 'shahadat',
    title: 'Shahadat of Sayyida Fatima al-Zahra (S.A.) (Second Narration)',
    titleHi: 'शहादत सैयदा फ़ातिमा ज़हरा (स.अ.)',
    titleUr: 'شہادت حضرت فاطمہ زہراؑ',
    shortDescription: 'Martyrdom of the Lady of Light, daughter of Prophet Muhammad (SAWW) (11 AH).',
    historicalNote:
      'Widely commemorated across India and the Shia world on 3 Jumada al-Thani 11 AH (the 95-day narration after the passing of Prophet Muhammad SAWW).',
  },
  {
    id: 'occ_6_13_ummul_baneen',
    hijriMonth: 6,
    hijriDay: 13,
    category: 'wafat',
    title: 'Wafat of Hazrat Ummul Baneen (S.A.)',
    titleHi: 'वफ़ात हज़रत उम्मुल बनीन (स.अ.)',
    titleUr: 'وفات حضرت ام البنینؑ',
    shortDescription: 'Passing of Fatima bint Hizam (S.A.), mother of Hazrat Abbas ibn Ali (A.S.) (64 AH).',
    historicalNote:
      'Married to Imam Ali (A.S.) after the martyrdom of Sayyida Fatima (S.A.), Hazrat Ummul Baneen (S.A.) raised four sons—headed by Hazrat Abbas (A.S.)—all of whom gave their lives defending Imam Husain (A.S.) at Karbala.',
  },
  {
    id: 'occ_6_20_sayyida_fatima_wiladat',
    hijriMonth: 6,
    hijriDay: 20,
    category: 'wiladat',
    title: 'Wiladat of Sayyida Fatima al-Zahra (S.A.)',
    titleHi: 'विलादत सैयदा फ़ातिमा ज़हरा (स.अ.)',
    titleUr: 'ولادت حضرت فاطمہ زہراؑ',
    shortDescription: 'Blessed birth anniversary of Sayyida Fatima al-Zahra (S.A.), Mother of the Imams.',
    historicalNote:
      'Born in Mecca on 20 Jumada al-Thani in the fifth year of Prophethood to Prophet Muhammad (SAWW) and Sayyida Khadija (S.A.). Celebrated across India with Mehfils and Women’s Day gatherings.',
  },

  // 7. Rajab al-Murajjab
  {
    id: 'occ_7_1_imam_baqir_wiladat',
    hijriMonth: 7,
    hijriDay: 1,
    category: 'wiladat',
    title: 'Wiladat of Imam Muhammad al-Baqir (A.S.)',
    titleHi: 'विलादत इमाम मुहम्मद बाक़िर (अ.स.)',
    titleUr: 'ولادت امام محمد باقرؑ',
    shortDescription: 'Birth anniversary of the Fifth Shia Imam (57 AH).',
    historicalNote:
      'Born in Medina on 1 Rajab 57 AH and witnessed Karbala in childhood; titled Baqir al-Ulum (Expounder of Knowledge) for establishing the great scholarly school of the Ahlul Bayt.',
  },
  {
    id: 'occ_7_3_imam_hadi_shahadat',
    hijriMonth: 7,
    hijriDay: 3,
    category: 'shahadat',
    title: 'Shahadat of Imam Ali al-Naqi / al-Hadi (A.S.)',
    titleHi: 'शहादत इमाम अली नक़ी / हादी (अ.स.)',
    titleUr: 'شہادت امام علی نقی ہادیؑ',
    shortDescription: 'Martyrdom of the Tenth Shia Imam in Samarra (254 AH).',
    historicalNote:
      'Imam Ali ibn Muhammad al-Hadi (A.S.) was martyred in Samarra on 3 Rajab 254 AH. He transmitted Ziyarat-e-Jami’a al-Kabira, a foundational theological text of Imamate.',
  },
  {
    id: 'occ_7_10_imam_jawad_wiladat',
    hijriMonth: 7,
    hijriDay: 10,
    category: 'wiladat',
    title: 'Wiladat of Imam Muhammad al-Taqi / al-Jawad (A.S.)',
    titleHi: 'विलादत इमाम मुहम्मद तक़ी / जवाद (अ.स.)',
    titleUr: 'ولادت امام محمد تقی الجوادؑ',
    shortDescription: 'Birth anniversary of the Ninth Shia Imam (195 AH).',
    historicalNote:
      'Born in Medina on 10 Rajab 195 AH, Imam Muhammad al-Jawad (A.S.) assumed the Imamate at a young age and was renowned for his generosity and scholarly mastery.',
  },
  {
    id: 'occ_7_13_imam_ali_wiladat',
    hijriMonth: 7,
    hijriDay: 13,
    category: 'wiladat',
    title: 'Wiladat of Imam Ali ibn Abi Talib (A.S.)',
    titleHi: 'विलादत इमाम अली इब्न अबी तालिब (अ.स.)',
    titleUr: 'ولادت امام علی ابن ابی طالبؑ (یومِ مولودِ کعبہ)',
    shortDescription: 'Birth of Amir al-Momineen (A.S.) inside the Holy Ka’bah (23 BH) & start of Ayyam al-Beedh.',
    historicalNote:
      'Born inside the Sacred Ka’bah in Mecca on Friday 13 Rajab (30 Am al-Fil) to Hazrat Abu Talib (A.S.) and Sayyida Fatima bint Asad (S.A.). Celebrated widely across India with Mehfils and Nazr.',
  },
  {
    id: 'occ_7_15_sayyida_zainab_wafat',
    hijriMonth: 7,
    hijriDay: 15,
    category: 'wafat',
    title: 'Wafat of Sayyida Zainab (S.A.) & Amaal of 15 Rajab',
    titleHi: 'वफ़ात सैयदा ज़ैनब (स.अ.) और आमाल-ए-15 रजब',
    titleUr: 'وفات حضرت زینبؑ و اعمالِ 15 رجب',
    shortDescription: 'Passing of Sayyida Zainab al-Kubra (S.A.) (62 AH) & Umme Dawood Amaal.',
    historicalNote:
      'According to major historical reports, Sayyida Zainab (S.A.) passed away on 15 Rajab 62 AH. The day also marks the conclusion of Ayyam al-Beedh (13–15 Rajab) and Amaal-e-Umme Dawood.',
  },
  {
    id: 'occ_7_22_kunda_niyaz',
    hijriMonth: 7,
    hijriDay: 22,
    category: 'occasion',
    title: '22nd Rajab — Niyaz of Imam Jafar al-Sadiq (A.S.) (Kunda)',
    titleHi: '22 रजब — नियाज़-ए-इमाम जाफ़र सादिक़ (अ.स.) (कुंडा)',
    titleUr: '22 رجب — نیازِ امام جعفر صادقؑ (کونڈے)',
    shortDescription: 'Traditional Indian Shia Esal-e-Sawab and Nazar-o-Niyaz in remembrance of the Sixth Imam.',
    historicalNote:
      'Widely observed in Shia households across India with gratitude, recitation of Fatiha, and sharing of Niyaz.',
  },
  {
    id: 'occ_7_25_imam_kadhim_shahadat',
    hijriMonth: 7,
    hijriDay: 25,
    category: 'shahadat',
    title: 'Shahadat of Imam Musa al-Kadhim (A.S.)',
    titleHi: 'शहादत इमाम मूसा काज़िम (अ.स.)',
    titleUr: 'شہادت امام موسیٰ کاظمؑ',
    shortDescription: 'Martyrdom of the Seventh Shia Imam in Baghdad (183 AH).',
    historicalNote:
      'Imam Musa ibn Jafar al-Kadhim (A.S.) attained martyrdom on 25 Rajab 183 AH in the prison of al-Sindi ibn Shahak in Baghdad and is buried in Kadhimiya.',
  },
  {
    id: 'occ_7_26_abu_talib_wafat',
    hijriMonth: 7,
    hijriDay: 26,
    category: 'wafat',
    title: 'Wafat of Hazrat Abu Talib (A.S.)',
    titleHi: 'वफ़ात हज़रत अबू तालिब (अ.स.)',
    titleUr: 'وفات حضرت ابو طالبؑ',
    shortDescription: 'Passing of the uncle, guardian, and protector of Prophet Muhammad (SAWW) (10th year of Bi’that).',
    historicalNote:
      'Hazrat Abu Talib (A.S.) sheltered and defended Prophet Muhammad (SAWW) throughout the hardest years in Mecca, including the three-year blockade in Shi’b Abi Talib.',
  },
  {
    id: 'occ_7_27_mabath',
    hijriMonth: 7,
    hijriDay: 27,
    category: 'eid',
    title: '27th Rajab — Eid al-Mab’ath (Be’sat of Prophet Muhammad SAWW)',
    titleHi: '27 रजब — ईद-ए-मबअस (बैसत-ए-रसूल स.अ.व.व.)',
    titleUr: '27 رجب — عیدِ مبعث (بعثتِ پیغمبرﷺ)',
    shortDescription: 'Announcement of the Prophetic Mission of Muhammad (SAWW) in Cave Hira (610 CE).',
    historicalNote:
      'Marks the first revelation of the Holy Qur’an (Surah al-Alaq) to Prophet Muhammad (SAWW) at Mount Hira. Recommended fasting and Amaal are observed on this major Eid.',
  },

  // 8. Shaban al-Muazzam
  {
    id: 'occ_8_3_imam_husain_wiladat',
    hijriMonth: 8,
    hijriDay: 3,
    category: 'wiladat',
    title: 'Wiladat of Imam Husain ibn Ali (A.S.)',
    titleHi: 'विलादत इमाम हुसैन इब्न अली (अ.स.)',
    titleUr: 'ولادت امام حسینؑ',
    shortDescription: 'Birth anniversary of the Third Shia Imam, Sayyid al-Shuhada (4 AH).',
    historicalNote:
      'Born in Medina on 3 Shaban 4 AH to Imam Ali (A.S.) and Sayyida Fatima (S.A.). Celebrated throughout India as the opening day of Ayyam-e-Shabaniyah.',
  },
  {
    id: 'occ_8_4_hazrat_abbas_wiladat',
    hijriMonth: 8,
    hijriDay: 4,
    category: 'wiladat',
    title: 'Wiladat of Hazrat Abbas ibn Ali (A.S.)',
    titleHi: 'विलादत हज़रत अब्बास इब्न अली (अ.स.)',
    titleUr: 'ولادت حضرت عباس علمدارؑ',
    shortDescription: 'Birth anniversary of Qamar Bani Hashim, standard-bearer of Karbala (26 AH).',
    historicalNote:
      'Born on 4 Shaban 26 AH in Medina to Imam Ali (A.S.) and Sayyida Ummul Baneen (S.A.), renowned as Bab al-Hawa’ij and symbol of devotion and loyalty.',
  },
  {
    id: 'occ_8_5_imam_sajjad_wiladat',
    hijriMonth: 8,
    hijriDay: 5,
    category: 'wiladat',
    title: 'Wiladat of Imam Ali Zainul Abideen (A.S.)',
    titleHi: 'विलादत इमाम अली ज़ैनुल आबिदीन (अ.स.)',
    titleUr: 'ولادت امام علی زین العابدینؑ',
    shortDescription: 'Birth anniversary of the Fourth Shia Imam (38 AH).',
    historicalNote:
      'Born in Medina on 5 Shaban 38 AH, Imam Ali ibn al-Husain (A.S.) led the Ummah after Karbala with spiritual and moral guidance.',
  },
  {
    id: 'occ_8_11_ali_akbar_wiladat',
    hijriMonth: 8,
    hijriDay: 11,
    category: 'wiladat',
    title: 'Wiladat of Hazrat Ali Akbar (A.S.)',
    titleHi: 'विलादत हज़रत अली अकबर (अ.स.)',
    titleUr: 'ولادت حضرت علی اکبرؑ',
    shortDescription: 'Birth anniversary of the eldest son of Imam Husain (A.S.) (33 AH).',
    historicalNote:
      'Born on 11 Shaban 33 AH, remembered in tradition as closely resembling Prophet Muhammad (SAWW) in appearance, speech, and character.',
  },
  {
    id: 'occ_8_15_imam_mahdi_wiladat',
    hijriMonth: 8,
    hijriDay: 15,
    category: 'wiladat',
    title: '15th Shaban — Wiladat of Imam al-Mahdi (A.J.F.) & Shab-e-Barat',
    titleHi: '15 शाबान — विलादत इमाम महदी (अ.त.फ.) व शब-ए-बरात',
    titleUr: '15 شعبان — ولادت امام مہدیؑ و شبِ برات',
    shortDescription: 'Birth of the Twelfth Living Imam (255 AH) and night of worship and Amaal.',
    historicalNote:
      'Imam Muhammad ibn al-Hasan al-Mahdi (A.J.F.) was born at dawn on Friday 15 Shaban 255 AH in Samarra. Indian Shia communities hold night-long worship, Dua Kumayl, Mehfils, and Ariza.',
  },

  // 9. Ramadan al-Mubarak
  {
    id: 'occ_9_1_ramadan_start',
    hijriMonth: 9,
    hijriDay: 1,
    category: 'occasion',
    title: '1st Ramadan — Beginning of the Holy Month of Fasting',
    titleHi: '1 रमज़ान — माहे रमज़ान के रोज़ों की शुरुआत',
    titleUr: 'یکم رمضان — آغازِ ماہِ رمضان المبارک',
    shortDescription: 'Opening day of the month of the Holy Qur’an, fasting, and Dua Iftitah.',
    historicalNote:
      'The start of Ramadan is determined strictly by local Indian moon sighting announcements.',
  },
  {
    id: 'occ_9_10_khadija_wafat',
    hijriMonth: 9,
    hijriDay: 10,
    category: 'wafat',
    title: 'Wafat of Ummul Momineen Sayyida Khadija al-Kubra (S.A.)',
    titleHi: 'वफ़ात सैयदा ख़दीजा अल-कुबरा (स.अ.)',
    titleUr: 'وفات حضرت خدیجۃ الکبریٰؑ',
    shortDescription: 'Passing of the noble wife of Prophet Muhammad (SAWW) & mother of Sayyida Fatima (S.A.).',
    historicalNote:
      'Sayyida Khadija (S.A.) passed away in Mecca on 10 Ramadan in the 10th year of Prophethood (Year of Sorrow / Am al-Huzn), having dedicated all her wealth and devotion to Islam.',
  },
  {
    id: 'occ_9_15_imam_hasan_wiladat',
    hijriMonth: 9,
    hijriDay: 15,
    category: 'wiladat',
    title: 'Wiladat of Imam Hasan al-Mujtaba (A.S.)',
    titleHi: 'विलादत इमाम हसन मुजतबा (अ.स.)',
    titleUr: 'ولادت امام حسن مجتبیٰؑ',
    shortDescription: 'Birth anniversary of the Second Shia Imam and eldest grandson of the Prophet (3 AH).',
    historicalNote:
      'Born in Medina on 15 Ramadan 3 AH. Known as Karim Ahlul Bayt for his unmatched generosity, forbearance, and wisdom.',
  },
  {
    id: 'occ_9_19_zarbat_qadr_1',
    hijriMonth: 9,
    hijriDay: 19,
    category: 'occasion',
    title: '19th Ramadan — Zarbat of Imam Ali (A.S.) & 1st Laylatul Qadr',
    titleHi: '19 रमज़ान — ज़रबत-ए-इमाम अली (अ.स.) व पहली शब-ए-क़द्र',
    titleUr: '19 رمضان — ضربتِ امام علیؑ و پہلی شبِ قدر',
    shortDescription: 'Night of Qadr Amaal and remembrance of the attack on Imam Ali (A.S.) in Kufa Mosque.',
    historicalNote:
      'At dawn on 19 Ramadan 40 AH, Imam Ali (A.S.) was struck with a poisoned sword while leading Fajr prayer in the Great Mosque of Kufa, declaring “Fuztu bi Rabbil Ka’bah”.',
  },
  {
    id: 'occ_9_21_imam_ali_shahadat',
    hijriMonth: 9,
    hijriDay: 21,
    category: 'shahadat',
    title: '21st Ramadan — Shahadat of Imam Ali (A.S.)',
    titleHi: '21 रमज़ान — शहादत इमाम अली (अ.स.)',
    titleUr: '21 رمضان — شہادت امام علیؑ',
    shortDescription: 'Martyrdom of Amir al-Momineen Imam Ali ibn Abi Talib (A.S.) in Kufa (40 AH).',
    historicalNote:
      'Imam Ali (A.S.) attained martyrdom on the night/morning of 21 Ramadan 40 AH in Kufa and was buried in Najaf al-Ashraf. Majalis and Taboot processions are observed nationwide.',
  },
  {
    id: 'occ_9_21_qadr_2',
    hijriMonth: 9,
    hijriDay: 21,
    category: 'occasion',
    title: '21st Ramadan — 2nd Night of Laylatul Qadr',
    titleHi: '21 रमज़ान — दूसरी शब-ए-क़द्र',
    titleUr: '21 رمضان — دوسری شبِ قدر',
    shortDescription: 'Second emphasized Laylatul Qadr (Night of Power) observed with worship and Amaal.',
    historicalNote:
      'Believers gather across Masajid and Imambargahs for Quran recitation, Dua Jawshan Kabir, and Amaal of Shab-e-Qadr.',
  },
  {
    id: 'occ_9_23_qadr_3',
    hijriMonth: 9,
    hijriDay: 23,
    category: 'occasion',
    title: '23rd Ramadan — 3rd Night of Laylatul Qadr',
    titleHi: '23 रमज़ान — तीसरी शब-ए-क़द्र',
    titleUr: '23 رمضان — تیسری شبِ قدر',
    shortDescription: 'Most strongly emphasized Night of Decree (Laylatul Qadr) in Shia tradition.',
    historicalNote:
      'Shia hadith collections emphasize the 23rd night of Ramadan as the most probable Laylatul Qadr, dedicated to Qur’an recitation, Dua Jawshan Kabir, and Tawassul.',
  },

  // 10. Shawwal al-Mukarram
  {
    id: 'occ_10_1_eid_ul_fitr',
    hijriMonth: 10,
    hijriDay: 1,
    category: 'eid',
    title: '1st Shawwal — Eid al-Fitr',
    titleHi: '1 शव्वाल — ईद-उल-फ़ित्र',
    titleUr: 'یکم شوال — عید الفطر',
    shortDescription: 'Festival marking the completion of fasting in Ramadan (pending Indian crescent sighting).',
    historicalNote:
      'Celebrated across India with Eid prayers, Zakat al-Fitrah charity, and family gatherings immediately upon verified sighting of the Shawwal crescent in India.',
  },
  {
    id: 'occ_10_8_yawm_e_gham',
    hijriMonth: 10,
    hijriDay: 8,
    category: 'occasion',
    title: '8th Shawwal — Yawm-e-Gham (Jannatul Baqi Remembrance)',
    titleHi: '8 शव्वाल — यौम-ए-ग़म (जन्नतुल बक़ी)',
    titleUr: '8 شوال — یومِ غم (انہدامِ جنت البقیع)',
    shortDescription: 'Annual solemn remembrance of the destruction of shrines in Jannatul Baqi, Medina (1344 AH).',
    historicalNote:
      'On 8 Shawwal 1344 AH (1926 CE), the historic shrines of Imam Hasan (A.S.), Imam Sajjad (A.S.), Imam Baqir (A.S.), Imam Sadiq (A.S.), and members of the Prophet’s household in Jannatul Baqi were demolished.',
  },
  {
    id: 'occ_10_25_imam_sadiq_shahadat',
    hijriMonth: 10,
    hijriDay: 25,
    category: 'shahadat',
    title: 'Shahadat of Imam Jafar al-Sadiq (A.S.)',
    titleHi: 'शहादत इमाम जाफ़र सादिक़ (अ.स.)',
    titleUr: 'شہادت امام جعفر صادقؑ',
    shortDescription: 'Martyrdom of the Sixth Shia Imam in Medina (148 AH).',
    historicalNote:
      'Imam Jafar ibn Muhammad al-Sadiq (A.S.) was martyred in Medina on 25 Shawwal 148 AH. He systematized Ja’fari jurisprudence and mentored thousands of scholars.',
  },

  // 11. Dhul-Qadah
  {
    id: 'occ_11_1_masooma_wiladat',
    hijriMonth: 11,
    hijriDay: 1,
    category: 'wiladat',
    title: 'Wiladat of Sayyida Fatima al-Masooma (S.A.)',
    titleHi: 'विलादत सैयदा फ़ातिमा मासूमा (स.अ.)',
    titleUr: 'ولادت حضرت فاطمہ معصومہؑ',
    shortDescription: 'Birth anniversary of the noble daughter of Imam Musa al-Kadhim (A.S.) (173 AH).',
    historicalNote:
      'Born in Medina on 1 Dhul-Qadah 173 AH; opening of the “Ten Days of Dignity” (Ashra-e-Karamat) leading up to 11 Dhul-Qadah.',
  },
  {
    id: 'occ_11_11_imam_ridha_wiladat',
    hijriMonth: 11,
    hijriDay: 11,
    category: 'wiladat',
    title: 'Wiladat of Imam Ali al-Ridha (A.S.)',
    titleHi: 'विलादत इमाम अली रज़ा (अ.स.)',
    titleUr: 'ولادت امام علی رضاؑ',
    shortDescription: 'Birth anniversary of the Eighth Shia Imam, Sultan-e-Khorasan (148 AH).',
    historicalNote:
      'Born in Medina on 11 Dhul-Qadah 148 AH. Honored with Mehfils, Milad, and recitation of Ziyarat of Imam Ali al-Ridha (A.S.).',
  },
  {
    id: 'occ_11_29_imam_jawad_shahadat',
    hijriMonth: 11,
    hijriDay: 29,
    category: 'shahadat',
    title: 'Shahadat of Imam Muhammad al-Taqi / al-Jawad (A.S.)',
    titleHi: 'शहादत इमाम मुहम्मद तक़ी / जवाद (अ.स.)',
    titleUr: 'شہادت امام محمد تقی الجوادؑ',
    shortDescription: 'Martyrdom of the Ninth Shia Imam in Baghdad (220 AH).',
    historicalNote:
      'Imam Muhammad al-Jawad (A.S.) attained martyrdom at the age of 25 on the last day of Dhul-Qadah 220 AH and is buried beside his grandfather Imam Kadhim (A.S.) in Kadhimiya.',
  },

  // 12. Dhul-Hijjah
  {
    id: 'occ_12_1_nikah_ali_fatima',
    hijriMonth: 12,
    hijriDay: 1,
    category: 'occasion',
    title: 'Marriage Anniversary of Imam Ali (A.S.) & Sayyida Fatima (S.A.)',
    titleHi: 'अक़्द इमाम अली (अ.स.) व सैयदा फ़ातिमा ज़हरा (स.अ.)',
    titleUr: 'عقدِ امام علیؑ و حضرت فاطمہ زہراؑ',
    shortDescription: 'Sacred union of Amir al-Momineen and Sayyidat Nisa al-Alamin in Medina (2 AH).',
    historicalNote:
      'On 1 Dhul-Hijjah 2 AH, the marriage of Imam Ali (A.S.) and Sayyida Fatima al-Zahra (S.A.) took place in Medina in an enduring model of simplicity and spiritual partnership.',
  },
  {
    id: 'occ_12_7_imam_baqir_shahadat',
    hijriMonth: 12,
    hijriDay: 7,
    category: 'shahadat',
    title: 'Shahadat of Imam Muhammad al-Baqir (A.S.)',
    titleHi: 'शहादत इमाम मुहम्मद बाक़िर (अ.स.)',
    titleUr: 'شہادت امام محمد باقرؑ',
    shortDescription: 'Martyrdom of the Fifth Shia Imam in Medina (114 AH).',
    historicalNote:
      'Imam Muhammad ibn Ali al-Baqir (A.S.) attained martyrdom on 7 Dhul-Hijjah 114 AH and is buried in Jannatul Baqi, Medina.',
  },
  {
    id: 'occ_12_9_arafah_muslim',
    hijriMonth: 12,
    hijriDay: 9,
    category: 'shahadat',
    title: '9th Dhul-Hijjah — Youm-e-Arafah & Shahadat of Hazrat Muslim ibn Aqeel (A.S.)',
    titleHi: '9 ज़िलहिज्जा — यौम-ए-अरफ़ा व शहादत हज़रत मुस्लिम इब्न अक़ील (अ.स.)',
    titleUr: '9 ذوالحجہ — یومِ عرفہ و شہادت حضرت مسلم بن عقیلؑ',
    shortDescription: 'Day of Arafah (Dua Arafah of Imam Husain A.S.) & martyrdom of Imam’s envoy in Kufa (60 AH).',
    historicalNote:
      'On 9 Dhul-Hijjah, pilgrims stand on the plain of Arafat (where Imam Husain A.S. recited Dua Arafah), and in 60 AH Hazrat Muslim ibn Aqeel (A.S.) and Hani ibn Urwa were martyred in Kufa.',
  },
  {
    id: 'occ_12_10_eid_ul_adha',
    hijriMonth: 12,
    hijriDay: 10,
    category: 'eid',
    title: '10th Dhul-Hijjah — Eid al-Adha',
    titleHi: '10 ज़िलहिज्जा — ईद-उल-अज़हा',
    titleUr: '10 ذوالحجہ — عید الاضحیٰ',
    shortDescription: 'Festival of Sacrifice (based on Indian Dhul-Hijjah moon-sighting announcement).',
    historicalNote:
      'Commemorates the devotion and sacrifice of Prophet Ibrahim (A.S.) and Prophet Ismail (A.S.), observed in India on the 10th of Dhul-Hijjah per Indian Hilal announcement.',
  },
  {
    id: 'occ_12_15_imam_hadi_wiladat',
    hijriMonth: 12,
    hijriDay: 15,
    category: 'wiladat',
    title: 'Wiladat of Imam Ali al-Naqi / al-Hadi (A.S.)',
    titleHi: 'विलादत इमाम अली नक़ी / हादी (अ.स.)',
    titleUr: 'ولادت امام علی نقی ہادیؑ',
    shortDescription: 'Birth anniversary of the Tenth Shia Imam (212 AH).',
    historicalNote:
      'Born near Medina on 15 Dhul-Hijjah 212 AH; observed during the blessed Ashra-e-Wilayat between Eid al-Adha and Eid al-Ghadeer.',
  },
  {
    id: 'occ_12_18_eid_e_ghadeer',
    hijriMonth: 12,
    hijriDay: 18,
    category: 'eid',
    title: '18th Dhul-Hijjah — Eid al-Ghadeer',
    titleHi: '18 ज़िलहिज्जा — ईद-ए-ग़दीर',
    titleUr: '18 ذوالحجہ — عیدِ غدیرِ خم',
    shortDescription: 'Eid al-Akbar: Appointment of Imam Ali (A.S.) at Ghadeer Khumm (10 AH).',
    historicalNote:
      'On 18 Dhul-Hijjah 10 AH following the Farewell Pilgrimage, Prophet Muhammad (SAWW) halted at Ghadeer Khumm and proclaimed: “Man Kuntu Mawlahu fa hadha Aliyyun Mawlahu” — followed by the revelation of Surah al-Ma’idah 5:3.',
  },
  {
    id: 'occ_12_24_eid_e_mubahila',
    hijriMonth: 12,
    hijriDay: 24,
    category: 'eid',
    title: '24th Dhul-Hijjah — Eid al-Mubahila',
    titleHi: '24 ज़िलहिज्जा — ईद-ए-मुबाहिला',
    titleUr: '24 ذوالحجہ — عیدِ مباہلہ',
    shortDescription: 'Event of Mubahila (10 AH) & charity of the ring by Imam Ali (A.S.) in Ruku.',
    historicalNote:
      'On 24 Dhul-Hijjah 10 AH, Prophet Muhammad (SAWW) brought Sayyida Fatima (S.A.), Imam Ali (A.S.), Imam Hasan (A.S.), and Imam Husain (A.S.) as the Panjatan Pak for the Mubahila of Truth (Surah Aal-e-Imran 3:61).',
  },
];
