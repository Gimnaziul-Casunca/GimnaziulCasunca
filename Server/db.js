// Conexiunea la MongoDB, refolosită între cereri (pe Vercel fiecare cerere poate porni în aceeași instanță).
const mongoose = require('mongoose');
const { mongoUri } = require('./config');

let cached = global.__gcMongo || (global.__gcMongo = { conn: null, promise: null });

async function connect() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    cached.promise = mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 })
      .catch((e) => { cached.promise = null; throw e; });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

module.exports = { connect };
