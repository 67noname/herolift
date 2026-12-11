export type Language = 'ru' | 'en';
const kilogramsPerPound = 0.45359237;
export function displayWeight(kg: number, language: Language) {
  return language === 'en' ? kg / kilogramsPerPound : kg;
}
export function storedWeight(value: number, language: Language) {
  return language === 'en' ? value * kilogramsPerPound : value;
}
export function formatWeight(kg: number, language: Language) {
  return displayWeight(kg, language).toLocaleString(language, { maximumFractionDigits: 2 });
}
export function formatDate(date: string, language: Language) {
  return new Date(date + 'T12:00:00').toLocaleDateString(language);
}
