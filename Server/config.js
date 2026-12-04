// Configurația se citește DOAR din variabilele de mediu (local: fișierul Server/.env, online: Vercel → Settings → Environment Variables).
require('dotenv').config({ path: require('path').join(__dirname, '.env') });

const secret = process.env.JWT_SECRET;
const mongoUri = process.env.MONGODB_URI;
if (!secret) throw new Error('Lipsește variabila de mediu JWT_SECRET.');
if (!mongoUri) throw new Error('Lipsește variabila de mediu MONGODB_URI.');

module.exports = { secret, mongoUri };
