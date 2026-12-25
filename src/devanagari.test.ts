import { describe, expect, it } from "vitest";
import { devanagari, isSanskrit, lacksSigns, withVisarga } from "./devanagari";

describe("a verse in devanāgarī", () => {
  it("as the Vedabase has it (SB 3.3.1)", () => {
    const v = "uddhava uvāca\ntataḥ sa āgatya puraṁ sva-pitroś\ncikīrṣayā śaṁ baladeva-saṁyutaḥ\nnipātya tuṅgād ripu-yūtha-nāthaṁ\nhataṁ vyakarṣad vyasum ojasorvyām";
    expect(devanagari(v, "1")).toEqual(["उद्धव उवाच", "ततः स आगत्य पुरं स्वपित्रोश्चिकीर्षया शं बलदेवसंयुतः ।", "निपात्य तुङ्गाद्रिपुयूथनाथं हतं व्यकर्षद्व्यसुमोजसोर्व्याम् ॥ १ ॥"]);
  });
  it("in two lines, with its avagraha and its number", () => {
    expect(devanagari("aśocyān anvaśocas tvaṁ prajñā-vādāṁś ca bhāṣase\ngatāsūn agatāsūṁś ca nānuśocanti paṇḍitāḥ", "11")).toEqual([
      "अशोच्यानन्वशोचस्त्वं प्रज्ञावादांश्च भाषसे ।",
      "गतासूनगतासूंश्च नानुशोचन्ति पण्डिताः ॥ ११ ॥",
    ]);
    expect(devanagari("avyakto 'yam acintyo 'yam")).toEqual(["अव्यक्तोऽयमचिन्त्योऽयम् ॥"]);
    expect(devanagari("maitreyo bhagavān kila")).toEqual(["मैत्रेयो भगवान् किल ॥"]);
    expect(devanagari("asmiḹ loke")).toEqual(["अस्मिल्ँ लोके ॥"]);
  });
  it("tells «ai» from «a» and «i», and the vowel «ḷ» from the consonant", () => {
    expect(devanagari("praüga kḷpta aiśvarya")).toEqual(["प्रउग कॢप्त ऐश्वर्य ॥"]);
  });
  it("a compound goes on in the next line", () => {
    expect(devanagari("a b-\nca d\nā g\nī h")![0]).toBe("अ ब्च द् ।");
  });
  it("nothing when it is not a verse", () => {
    expect(devanagari("the way of the world")).toBeNull();
    expect(devanagari("23")).toBeNull();
  });
});

describe("a verse without its signs", () => {
  it("is told from a good one", () => {
    expect(lacksSigns("vaganga-sattvasucya ye jneyaste vyabhicarinih\nsancarayanti bhavasya gatim sancarino'pi te")).toBe(true);
    expect(lacksSigns("advaitah kalayam asa\ndāsya-sakhye phale ubhe\nśrīman raṅga-purī hy eṣa\nvatsalye yaḥ samasritah")).toBe(true);
    expect(lacksSigns("mahamanyabhidha gopī\nvraje yasid variyasi\nkṛṣṇa-pitamahi saiva\nnamnatra kamaldavati", true)).toBe(true);
    expect(lacksSigns("yathā hy apratibuddhasya\nprasvāpo bahv-anartha-bhṛt\nsa eva pratibuddhasya\nna vai mohāya kalpate")).toBe(false);
    expect(lacksSigns("purā candrāvalī yāsīd vraje kṛṣṇa-priyā parā\nadhunā gauḍa-deśe sā kavirājaḥ sadāśivaḥ", true)).toBe(false);
    expect(lacksSigns("prabhu kahe,-kaha tumi, nāhi kichu bhaya\nyogya haile kariba, ayogya haile naya")).toBe(false);
  });
  it("only one lost visarga is put back", () => {
    const v = "śravaṇotkīrtanādīni vaidhī-bhakty uditāni tu\nyānyaṅgāni ca tānyatra vijñeyāni manīṣibhih";
    expect(lacksSigns(v)).toBe(false);
    expect(devanagari(withVisarga(v))![1]).toContain("मनीषिभिः");
  });
});

describe("Sanskrit or Bengali", () => {
  it("tells one from the other", () => {
    expect(isSanskrit("ānanda-līlāmaya-vigrahāya\nhemābha-divya-cchavi-sundarāya\ntasmai mahā-prema-rasa-pradāya\ncaitanya-candrāya namo namas te")).toBe(true);
    expect(isSanskrit("dharma-kṣetre kuru-kṣetre\nsamavetā yuyutsavaḥ\nmāmakāḥ pāṇḍavāś caiva\nkim akurvata sañjaya")).toBe(true);
    expect(isSanskrit("kṛṣṇa-varṇaṁ tviṣākṛṣṇaṁ sāṅgopāṅgāstra-pārṣadam")).toBe(true);
    expect(isSanskrit("jīvera ‘svarūpa’ haya—kṛṣṇera ‘nitya-dāsa’\nkṛṣṇera ‘taṭasthā-śakti’ ‘bhedābheda-prakāśa’")).toBe(false);
    expect(isSanskrit("eteke bhajaha kṛṣṇa sādhu saṅga kari’\nmane cinta kṛṣṇa mata, mukhe bala ’hari’")).toBe(false);
    expect(isSanskrit("gurudeva!\nkṛpā-bindu diyā, kara’ ei dāse,\ntṛṇāpekhā ati hīna")).toBe(false);
  });
});
