// Aplicația Express (fără app.listen): folosită de serverul local (index.js) și de funcția Vercel (api/index.js).
const express = require('express');
const authRouter = require('./authRoutes');
const { connect } = require('./db');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' })); // restaurarea din fișier poate trimite tot anul

app.get('/api/health', (req, res) => res.json({ ok: true }));

// conexiunea la baza de date înainte de orice rută de date
app.use(async (req, res, next) => {
  try { await connect(); next(); } catch (e) {
    console.error('MongoDB:', e.message);
    res.status(503).json({ message: 'Baza de date nu este disponibilă momentan.' });
  }
});

app.use('/api', authRouter);
app.use('/api', (req, res) => res.status(404).json({ message: 'Rută inexistentă.' }));

module.exports = app;
