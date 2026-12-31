// What the matching does not find: the covers, and the titles cut in pieces
const cover = (vol, name) => `## Four Rūpānuga Vaiṣṇava Ācāryas of the Śrī Gauḍīya Sampradāya

Their Instructions, the Specialty of Their Magnanimity, & an Exposition on the Divine Events of Their Respective Lives

**Volume ${vol}**

**${name}**

Translated from the Hindi Edition of

Śrī Śrīmad Bhaktivedānta Nārāyaṇa Gosvāmī Mahārāja`;
export const COVER = { 6671: cover("Three", "Śrīla Bhaktivinoda Ṭhākura"), 6672: cover("Four", "Śrīla Jagannātha dāsa Bābājī Mahārāja"), 6673: cover("Two", "Śrīla Gaura Kiśora dāsa Bābājī Mahārāja"), 6674: cover("One", "Prabhupāda Śrīla Bhaktisiddhānta Sarasvatī Gosvāmī Ṭhākura") };
export const HAND = {
  6671: [
    [4, "THE REAL REASON FOR ASSOCIATING THE MEMBERSTHE REAL REASON FOR ASSOCIATING THE MEMBERS 2)7+(.$57Â%+$-Â*52832)7+(.$57Â%+$-Â*5283", "@@The Real Reason for Associating with the Members of the Kartābhajā Group@@"],
    [4, /(?:&203\S+ )?\)5,\(1'6\+,3:\S+(?:\n*| )AND DISCUSSION OF WESTERN LITERATUREAND DISCUSSION OF WESTERN LITERATURE/, "@@Friendship with Manīṣī Dvijendranatha Ṭhākura and a Discussion of Western Literature@@"],
    [6, /\$9,6,772:\(\S+\s+:,7\+\.,1\S+\s+(?:THE ?SCRIPTURES(?:THE ?SCRIPTURES)?|7\+\(6&5,3785\(6\S*)?/, "@@A Visit to West India and a Conversation with King Rādhākānta on the Essence of the Scriptures@@"],
    [6, /75\$9\(\/,1\*\S+\s+7\+\(Ṇ5A0\S+\s+&\$5,7\S+/, "@@Traveling to Puruṣottama-dhāma with the Śrīmad-Bhāgavatam and Caitanya-caritāmṛta in Hand@@"],
    [7, /Ṇ5A\/\$%\+\$\.7,9,12'\$ñ\+Â\.85\$ó'\(387<\S+\s+0\$\*,675\S+/, "@@Śrīla Bhaktivinoda Ṭhākura—Deputy Magistrate of Purī and Biṣkīṣaṇa@@"],
    [12, /%\+\$\.7,9,12'\$\u000f\+\(\S+\s+OF THE ATHEISTSOF THE ATHEISTS/, "@@Bhaktivinoda, He who Opposed the Atheists’ Views@@"],
  ],
  6672: [[7, /Ṇ5 ?Ā ?\/ ?\$ ?%[\s\S]{0,90}\*2'580 ?\$?/, "@@Śrīla Bābājī Mahārāja Placing His Lotus Feet in Surabhi Kuñja at Śrī Godruma@@"]],
  6673: [],
  6674: [
    [4, /\$&&203\$ 1[\s\S]{0,60}?\$72 MANY PILGRIMAGE PLACES/, "@@Accompanying Śrīla Bhaktivinoda Ṭhākura to Many Pilgrimage Places@@"],
    [5, /5 \(6,'\(1&\([\s\S]{0,120}?217, 0 \(6/, "@@Residence in Māyāpura and the Vow to Chant the Mahā-mantra a Billion Times@@"],
  ],
};
const G = String.raw;
const both = [
  ["*", "his book manifested by the mercy of my most worshipable Tspiritual", "This book manifested by the mercy of my most worshipable spiritual"],
  ["*", /(?<=^|\n)y the causeless mercy and inspiration of \*paramārādhya\* Guru-Bpāda-pādma|(?<=^|\n)y the causeless mercy and inspiration of \*paramārādhya\* Guru-Bpāda-padma/, "By the causeless mercy and inspiration of *paramārādhya* Gurupāda-padma"],
];
HAND[6671].push(...both,
  ["*", /0\$s\*\$\/Â&\$5\$i\$\S*/, "@@Maṅgalācaraṇa@@"],
  ["*", /7\+\(325,\$'\(\S+/, "@@The Poriade, Duff Sāheb, and Gaṅgācaraṇa Sena@@"],
  ["*", /on5A&\$,7\$1<\$\S+\s+35\(0Â\/\S+/, "@@‘Śrī Caitanya-gīta’ and Śrī Saccidānanda-Premālaṅkara@@"],
  ["*", /\$',6&2856\(632\.\S+ LITERARY SOCIETY AND THE ASTONISHMENT OFLITERARY SOCIETY AND THE ASTONISHMENT OF 5Â-\$1\S+/, "@@A Discourse Spoken by Kedāranātha in the Literary Society and the Astonishment of Rājanārāyaṇa Bāsu@@"],
  ["*", /%Â8\/\$\S+/, "@@Bāula-saṅgīta@@"]);
HAND[6673].push(...both,
  ["*", /UU Part One U\s+## \(\[FH[^\n]+\s+th n the 19 year of the/, "@@Part 1: Excerpts from ‘Āmār Prabhura Kathā—My Prabhu’s Kathā’@@In the 19th year of the"],
  ["*", "*jagad-*I*guru*", "*jagad-guru*"],
  ["*", /UU Part Two U/, "@@Part 2: Excerpts from the Gauḍīya, Nadīyā-prakāśa, Śrī Sajjana-toṣaṇī, and Other Periodicals@@"],
  ["*", /## \(\[FH[^\n]+\s+lthough many people didn’t know anything regarding the Adivine life/, "Although many people didn’t know anything regarding the divine life"],
  ["*", "DuringtheoccasionofŚrīlaBābājīMahārāja’sdisappearance", "During the occasion of Śrīla Bābājī Mahārāja’s disappearance"]);
HAND[6674].push(
  ["*", /3\$5\$0\$\+\$ṛ6\$0\$ñ\+\$[\s\S]{0,40}?3Ā7\+/, "@@Paramahaṁsa Maṭha and Establishing Paravidhyā Pīth@@"],
  ["*", /\(;&\(5376\)520\S+ OCCASION OF HIS 62ND\S+/, "@@Excerpts from Śrīla Prabhupāda’s Discourse on the Occasion of his 62nd Appearance in this World@@"],
  ["*", /Ṇ5Ā\/\$35\$%\+83Â'\$õ6%\/\(66\S+ \*\$8áĀ<\$/, "@@Śrīla Prabhupāda’s Blessings to the Servants of Gauḍīya@@"]);
HAND[6673] = HAND[6673].filter(([, a]) => !String(a).includes("UU Part One"));
HAND[6673].push(["*", /UU Part One U/, ""], ["*", /## \(\[FHUSWVIURP ô[^\n]+\s+th n the 19 year of the/, "@@Part 1: Excerpts from ‘Āmār Prabhura Kathā—My Prabhu’s Kathā’@@In the 19th year of the"]);
HAND[6672].push(["*", "Gurupda-pdma", "Gurupāda-padma"]);
HAND[6674].push(["*", "Gurupda-pdma", "Gurupāda-padma"]);
