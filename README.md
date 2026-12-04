# Gimnaziul Cașunca – note și medii

Platforma școlii: părinții și elevii își văd notele după IDNP, iar profesorii și administrația gestionează elevii, notele și mediile pe semestre.

| Folder | Ce conține |
|---|---|
| `Client/` | Interfața (React + Vite) |
| `Server/` | API-ul (Express + MongoDB/Mongoose) |
| `api/index.js` | Funcția serverless Vercel care rulează API-ul din `Server/` |

## Rulare locală
```bash
npm install                     # dependențele serverului
cp Server/.env.example Server/.env   # completați MONGODB_URI și JWT_SECRET
npm run dev:server              # API pe http://localhost:3001
npm --prefix Client install
npm run dev:client              # interfața pe http://localhost:5173 (trimite /api către server)
```

## Publicare pe Vercel
1. Importați repository-ul în Vercel (Framework: *Other*; restul se citește din `vercel.json`).
2. *Settings → Environment Variables*: `MONGODB_URI`, `JWT_SECRET` (Production + Preview).
3. MongoDB Atlas → *Network Access*: permiteți accesul de la Vercel (`0.0.0.0/0`).

## Drepturi
| Cine | Ce poate face |
|---|---|
| Oricine | consultă notele unui elev după IDNP |
| Utilizator autentificat | adaugă / modifică / șterge elevi și note, calculează mediile |
| Administrator (rol `ADMIN` sau contul `DirectorAdmin`) | în plus: pagina **Utilizatori** (creare / ștergere conturi, parolă nouă), an școlar nou |

## Protecție
- Autentificare: max. **10 încercări / 15 min** pe IP (contorul se resetează după un login reușit).
- Căutare după IDNP: max. **30 de căutări / 15 min** pe IP.
- Contoarele se păstrează în MongoDB (colecția `ratelimits`, cu expirare automată), deci funcționează și pe Vercel.
