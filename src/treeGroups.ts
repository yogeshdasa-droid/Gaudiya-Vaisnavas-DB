// The names of the groups of the Tree («Pañca-tattva», «Rama de Advaita»…), in the two languages (27-12-2026: with the app in
// English they were in Spanish). In the data they are as they were written, in Spanish; one that Whisper makes is shown as it is.
import type { Lang } from "./i18n";

const NAMES: readonly { es: string; en: string }[] = [
  { es: "Asociados de Caitanya", en: "Associates of Caitanya" },
  { es: "De Viśvanātha a Bhaktisiddhānta", en: "From Viśvanātha to Bhaktisiddhānta" },
  { es: "Discípulos de Mādhavendra Purī", en: "Disciples of Mādhavendra Purī" },
  { es: "Doce gopālas", en: "The twelve gopālas" },
  { es: "Los seis Gosvāmīs y Kṛṣṇadāsa", en: "The six Gosvāmīs and Kṛṣṇadāsa" },
  { es: "Los tres ācāryas", en: "The three ācāryas" },
  { es: "Línea anterior a Caitanya", en: "The line before Caitanya" },
  { es: "Pañca-tattva", en: "Pañca-tattva" },
  { es: "Rama de Advaita", en: "Advaita's branch" },
  { es: "Rama de Gadādhara", en: "Gadādhara's branch" },
  { es: "Rama de Narottama", en: "Narottama's branch" },
  { es: "Rama de Nityānanda", en: "Nityānanda's branch" },
  { es: "Rama de Śrīnivāsa", en: "Śrīnivāsa's branch" },
  { es: "Rama de Śrīvāsa", en: "Śrīvāsa's branch" },
  { es: "Rama de Śyāmānanda", en: "Śyāmānanda's branch" },
  { es: "Ramas tras Bhaktisiddhānta", en: "Branches after Bhaktisiddhānta" },
];
const known = (name: string) => NAMES.find((n) => n.es === name.trim() || n.en === name.trim());

/** A group's name as it is shown. */
export const groupName = (group: string, lang: Lang): string => known(group)?.[lang] ?? group;
/** …and as it is kept: in one language only, or there would be two boxes for the same group. */
export const keptGroup = (typed: string): string => known(typed)?.es ?? typed.trim();
