const { Schema, model } = require('mongoose');

// Arhiva stării datelor ÎNAINTE de o operație mare (finisare an, restaurare, ștergere).
// Din ea se poate reveni exact la starea de dinainte («Anulează»).
const YearArchive = new Schema({
  kind: { type: String, enum: ['finish', 'restore', 'clear', 'promote'], required: true },
  by: { type: String, default: '' },
  counts: { type: Schema.Types.Mixed, default: {} },
  data: { type: Schema.Types.Mixed, required: true }, // { semestrul1, semestrul2, medii1, medii2 }
  undoneAt: { type: Date, default: null },
  undoneBy: { type: String, default: '' },
}, { timestamps: { createdAt: true, updatedAt: false }, minimize: false });
YearArchive.index({ createdAt: -1 });

module.exports = model('YearArchive', YearArchive);
