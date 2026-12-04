const { Schema, model } = require('mongoose');

// Contor de încercări pe IP. MongoDB șterge singur documentele expirate (index TTL pe expiresAt).
const RateLimit = new Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
RateLimit.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = model('RateLimit', RateLimit);
