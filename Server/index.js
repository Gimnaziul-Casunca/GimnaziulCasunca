// Server local: node index.js  ->  http://localhost:3001  (frontend-ul de dezvoltare din Client/ trimite /api aici)
const app = require('./app');
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Serverul rulează pe http://localhost:${PORT}`));
