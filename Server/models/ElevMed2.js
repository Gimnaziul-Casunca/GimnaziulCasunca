const { Schema, model } = require('mongoose');
const { SUBJECTS } = require('../subjects');

const fields = {
  IDNP: { type: String, unique: true, required: true, default: '' },
  Name: { type: String, required: true, default: '' },
  Surname: { type: String, required: true, default: '' },
  Class: { type: Number, required: true, index: true },
};
for (const s of SUBJECTS) fields[s] = { type: String, required: false };
fields.Medie = { type: String, required: false };
const ElevMedie2 = new Schema(fields);

module.exports = model('ElevMedie2', ElevMedie2);
