// Disciplinele (câmpurile de note) ale unui elev. Notele se păstrează ca text, ex. "9 8 10".
// Același șir este folosit de modele, de controller și de calculul mediilor.
const SUBJECTS = ['Romana', 'Engleza', 'Rusa', 'Mate', 'Istoria', 'Geografia', 'MSV', 'Optional',
  'Info', 'Chimia', 'Fizica', 'Biologia', 'Stiinte', 'Muzica', 'Plastica', 'Tehnologica', 'EdFizica'];

// media notelor dintr-un text ("9 8 10" -> 9); 0 dacă nu sunt note
function average(str) {
  const nums = parseGrades(str);
  if (!nums.length) return 0;
  const sum = nums.reduce((s, n) => s + n, 0);
  return Math.round((sum / nums.length) * 100) / 100;
}

// notele dintr-un text: separate prin spațiu, virgulă sau „;” ("10,8,8" = 10 8 8);
// punctul e zecimal (mediile se păstrează ca "8.5")
function parseGrades(str) {
  return (String(str || '').match(/\d+(?:\.\d+)?/g) || []).map(Number);
}
// scrierea uniformă a notelor la salvare: "10,8, 8" -> "10 8 8"
// (separate prin virgulă: "10 8,8" -> "10, 8, 8")
const normalizeGrades = (str) => String(str ?? '').split(/[\s,;]+/).filter(Boolean).join(', ');

module.exports = { SUBJECTS, average, parseGrades, normalizeGrades };
