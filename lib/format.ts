export type Language = 'ru' | 'en';
export function formatWeight(kg: number, language: Language) {
  return kg.toLocaleString(language, { maximumFractionDigits: 2 });
}
export function formatDate(date: string, language: Language) {
  return new Date(date + 'T12:00:00').toLocaleDateString(language);
}

export function countLabel(count: number, language: Language, noun: 'sets' | 'workouts') {
  if (language === 'en') return (noun === 'sets' ? 'set' : 'workout') + (count === 1 ? '' : 's');
  const forms = noun === 'sets' ? ['подход','подхода','подходов'] : ['тренировка','тренировки','тренировок'];
  const form = new Intl.PluralRules('ru').select(count);
  return forms[form === 'one' ? 0 : form === 'few' ? 1 : 2];
}
