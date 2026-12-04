// Limitarea numărului de încercări pe IP într-o fereastră de timp.
// Contoarele se țin în MongoDB (nu în memorie), ca limita să funcționeze și pe Vercel,
// unde fiecare cerere poate rula în altă instanță.
const RateLimit = require('../models/RateLimit');

// IP-ul real al clientului: pe Vercel vine în x-real-ip / x-forwarded-for (setate de platformă)
function clientIp(req) {
  const real = req.headers['x-real-ip'];
  if (real) return String(real).trim();
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'necunoscut';
}

const minutes = (ms) => Math.ceil(ms / 60000);

/**
 * @param {string} name     numele limitei (ex. 'login')
 * @param {number} max      numărul maxim de cereri în fereastră
 * @param {number} windowMs durata ferestrei, în milisecunde
 * @param {string} message  mesajul afișat utilizatorului
 */
function rateLimit({ name, max, windowMs, message }) {
  return async function (req, res, next) {
    const key = `${name}:${clientIp(req)}`;
    req.rateLimitKey = key;
    try {
      const now = Date.now();
      const nowD = new Date(now);
      // o singură interogare (atomică): dacă fereastra a expirat sau nu există, contorul începe de la 1,
      // altfel crește cu 1
      const expired = { $or: [{ $not: ['$expiresAt'] }, { $lte: ['$expiresAt', nowD] }] };
      const doc = await RateLimit.findOneAndUpdate(
        { key },
        [{ $set: {
          count: { $cond: [expired, 1, { $add: ['$count', 1] }] },
          expiresAt: { $cond: [expired, new Date(now + windowMs), '$expiresAt'] },
        } }],
        { upsert: true, new: true, lean: true }
      );
      const left = Math.max(0, doc.expiresAt.getTime() - now);
      res.set('RateLimit-Limit', String(max));
      res.set('RateLimit-Remaining', String(Math.max(0, max - doc.count)));
      if (doc.count > max) {
        res.set('Retry-After', String(Math.ceil(left / 1000)));
        return res.status(429).json({ message: `${message} Încercați din nou peste ${minutes(left)} min.` });
      }
      next();
    } catch (e) {
      // dacă evidența nu merge, nu blocăm utilizatorii
      console.error('Rate limit:', e.message);
      next();
    }
  };
}

// după o autentificare reușită contorul se resetează
rateLimit.reset = (req) => (req.rateLimitKey ? RateLimit.deleteOne({ key: req.rateLimitKey }).catch(() => {}) : Promise.resolve());

module.exports = rateLimit;
