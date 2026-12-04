// Disciplinele și ce discipline se studiază în fiecare clasă (aceeași listă ca în Server/subjects.js).
export const SUBJECTS = [
  ['Romana', 'Limba română'], ['Engleza', 'Engleză / Franceză'], ['Rusa', 'Limba rusă'], ['Mate', 'Matematica'],
  ['Istoria', 'Istoria'], ['Geografia', 'Geografia'], ['MSV', 'Educația pentru societate'], ['Optional', 'Opțional'],
  ['Info', 'Informatica'], ['Chimia', 'Chimia'], ['Fizica', 'Fizica'], ['Biologia', 'Biologia'], ['Stiinte', 'Științe'],
  ['Muzica', 'Educația muzicală'], ['Plastica', 'Educația plastică'], ['Tehnologica', 'Educația tehnologică'], ['EdFizica', 'Educația fizică'],
];
export const LABEL = Object.fromEntries(SUBJECTS);
const COMMON = ['Romana', 'Engleza', 'Rusa', 'Mate', 'Istoria', 'Geografia', 'MSV', 'Optional'];
const BY_CLASS = {
  5: ['Stiinte', 'Muzica', 'Plastica', 'Tehnologica', 'EdFizica'],
  6: ['Biologia', 'Fizica', 'Muzica', 'Plastica', 'Tehnologica', 'EdFizica'],
  7: ['Biologia', 'Fizica', 'Chimia', 'Info', 'Muzica', 'Plastica', 'Tehnologica', 'EdFizica'],
  8: ['Biologia', 'Fizica', 'Chimia', 'Info', 'Muzica', 'Tehnologica', 'EdFizica'],
  9: ['Biologia', 'Fizica', 'Chimia', 'Info', 'Tehnologica', 'EdFizica'],
};
export const CLASSES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// disciplinele clasei + orice altă disciplină care are deja note
export function subjectsFor(cls, student = {}) {
  const own = [...COMMON, ...(BY_CLASS[cls] || [])];
  return SUBJECTS.map(([k]) => k).filter((k) => own.includes(k) || String(student[k] || '').trim());
}

// notele: separate prin spațiu, virgulă sau „;” ("10,8,8" = 10 8 8); punctul e zecimal (medii "8.5")
export const parseGrades = (str) => (String(str || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
// notele ca text, separate prin virgulă: "9 9 8" -> "9, 9, 8"
export const formatGrades = (str) => String(str ?? '').split(/[\s,;]+/).filter(Boolean).join(', ');
export function average(str) {
  const g = parseGrades(str);
  return g.length ? Math.round((g.reduce((a, b) => a + b, 0) / g.length) * 100) / 100 : null;
}
export function overall(student, keys) {
  const avgs = keys.map((k) => average(student[k])).filter((x) => x !== null);
  return avgs.length ? Math.round((avgs.reduce((a, b) => a + b, 0) / avgs.length) * 100) / 100 : null;
}
// clasa de culoare a unei note/medii
export const tone = (v) => (v === null || v === undefined || v === '' || Number.isNaN(+v) ? '' : +v < 5 ? 'bad' : +v < 7 ? 'warn' : +v >= 9 ? 'top' : 'ok');
export const fmt = (v) => (v === null || v === undefined || v === '' ? '—' : (+v).toLocaleString('ro-RO', { maximumFractionDigits: 2 }));
