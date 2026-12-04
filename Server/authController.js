const User = require('./models/User')
const Role = require('./models/Role')
const Elev = require('./models/Elev')
const Elev2 = require('./models/Elev2')
const ElevM1 = require('./models/ElevMed1')
const ElevM2 = require('./models/ElevMed2')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { secret } = require('./config')
const { SUBJECTS, average, normalizeGrades } = require('./subjects')
const LAST_CLASS = 9 // ultima clasă a gimnaziului; elevii ei absolvă
const rateLimit = require('./Midleware/rateLimit')
const { archiveCurrent } = require('./yearEnd')

const generateAccessToken = (user) =>
    jwt.sign({ id: user._id, username: user.username, roles: user.roles }, secret, { expiresIn: '24h' })

// datele elevului din corpul cererii: doar câmpurile cunoscute, curățate
function studentFields(body) {
    const out = {}
    if (body.Name !== undefined) out.Name = String(body.Name).trim().slice(0, 60)
    if (body.Surname !== undefined) out.Surname = String(body.Surname).trim().slice(0, 60)
    if (body.Class !== undefined && body.Class !== '') out.Class = parseInt(body.Class, 10)
    for (const s of SUBJECTS) if (body[s] !== undefined) out[s] = normalizeGrades(body[s]).slice(0, 300)
    return out
}
const validIdnp = (v) => /^\d{13}$/.test(String(v || '').trim())
const sortStudents = (list) => list.sort((a, b) => (a.Class - b.Class) || `${a.Name} ${a.Surname}`.localeCompare(`${b.Name} ${b.Surname}`, 'ro'))

// Operațiile pe elevi sunt aceleași pentru semestrul 1 și 2; diferă doar colecțiile.
function semester(Model, MedModel) {
    return {
        async add(req, res) {
            try {
                const IDNP = String(req.body.IDNP || '').trim()
                if (!validIdnp(IDNP)) return res.status(400).json({ message: 'IDNP trebuie să aibă exact 13 cifre.' })
                const data = studentFields(req.body)
                if (!data.Name || !data.Surname) return res.status(400).json({ message: 'Numele și prenumele sunt obligatorii.' })
                if (!(data.Class >= 0 && data.Class <= 12)) return res.status(400).json({ message: 'Clasa trebuie să fie un număr între 0 și 12.' })
                if (await Model.findOne({ IDNP })) return res.status(409).json({ message: `Elevul cu IDNP ${IDNP} există deja.` })
                const student = await new Model({ IDNP, ...data }).save()
                return res.status(201).json(student)
            } catch (e) {
                console.error('Adăugare elev:', e)
                return res.status(500).json({ message: 'Eroare de server la adăugare.' })
            }
        },
        async update(req, res) {
            try {
                const data = studentFields(req.body)
                if (data.Class !== undefined && !(data.Class >= 0 && data.Class <= 12)) return res.status(400).json({ message: 'Clasa trebuie să fie un număr între 0 și 12.' })
                const student = await Model.findOneAndUpdate({ IDNP: req.params.idnp }, { $set: data }, { new: true, runValidators: true })
                if (!student) return res.status(404).json({ message: 'Elevul nu a fost găsit.' })
                return res.json(student)
            } catch (e) {
                console.error('Modificare elev:', e)
                return res.status(500).json({ message: 'Eroare de server la modificare.' })
            }
        },
        async remove(req, res) {
            try {
                const r = await Model.deleteOne({ IDNP: req.params.idnp })
                if (!r.deletedCount) return res.status(404).json({ message: 'Elevul nu a fost găsit.' })
                await MedModel.deleteOne({ IDNP: req.params.idnp })
                return res.json({ message: 'Elevul a fost șters.' })
            } catch (e) {
                console.error('Ștergere elev:', e)
                return res.status(500).json({ message: 'Eroare de server la ștergere.' })
            }
        },
        async one(req, res) {
            try {
                const student = await Model.findOne({ IDNP: String(req.params.idnp).trim() }).lean()
                if (!student) return res.status(404).json({ message: 'Elevul nu a fost găsit.' })
                return res.json(student)
            } catch (e) {
                console.error(e)
                return res.status(500).json({ message: 'Eroare de server.' })
            }
        },
        // toți elevii sau doar o clasă (?class=5); listă goală în loc de 404
        async list(req, res) {
            try {
                const q = req.query.class !== undefined && req.query.class !== '' ? { Class: parseInt(req.query.class, 10) } : {}
                return res.json(sortStudents(await Model.find(q).lean()))
            } catch (e) {
                console.error(e)
                return res.status(500).json({ message: 'Eroare de server.' })
            }
        },
        async listMed(req, res) {
            try {
                const q = req.query.class !== undefined && req.query.class !== '' ? { Class: parseInt(req.query.class, 10) } : {}
                return res.json(sortStudents(await MedModel.find(q).lean()))
            } catch (e) {
                console.error(e)
                return res.status(500).json({ message: 'Eroare de server.' })
            }
        },
        // recalculează mediile tuturor elevilor semestrului (o singură operație bulk)
        async computeMed(req, res) {
            try {
                const students = await Model.find().lean()
                if (!students.length) return res.json({ updated: 0 })
                const ops = students.map((s) => {
                    const doc = { Name: s.Name, Surname: s.Surname, Class: s.Class }
                    const avgs = []
                    for (const sub of SUBJECTS) {
                        const a = average(s[sub])
                        doc[sub] = a ? String(a) : ''
                        if (a) avgs.push(a)
                    }
                    doc.Medie = avgs.length ? String(Math.round(avgs.reduce((x, y) => x + y, 0) / avgs.length * 100) / 100) : ''
                    return { updateOne: { filter: { IDNP: s.IDNP }, update: { $set: doc }, upsert: true } }
                })
                await MedModel.bulkWrite(ops)
                await MedModel.deleteMany({ IDNP: { $nin: students.map((s) => s.IDNP) } })
                return res.json({ updated: ops.length })
            } catch (e) {
                console.error('Calcul medii:', e)
                return res.status(500).json({ message: 'Eroare de server la calculul mediilor.' })
            }
        },
    }
}
const sem1 = semester(Elev, ElevM1)
const sem2 = semester(Elev2, ElevM2)

class authController {
    async registration(req, res) {
        try {
            const username = String(req.body.username || '').trim()
            const password = String(req.body.password || '')
            if (!username || password.length < 6) return res.status(400).json({ message: 'Utilizator obligatoriu și parolă de min. 6 caractere.' })
            if (await User.findOne({ username })) return res.status(409).json({ message: 'Există deja un utilizator cu acest nume.' })
            if (!/^[w.-]{3,30}$/.test(username)) return res.status(400).json({ message: 'Utilizatorul: 3–30 caractere (litere, cifre, . _ -).' })
            const role = req.body.role === 'ADMIN' ? 'ADMIN' : ((await Role.findOne({ value: 'USER' })) || { value: 'USER' }).value
            await new User({ username, password: bcrypt.hashSync(password, 10), roles: [role] }).save()
            return res.status(201).json({ message: 'Utilizatorul a fost creat.' })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare la înregistrare.' })
        }
    }

    async login(req, res) {
        try {
            const username = String(req.body.username || '').trim()
            const password = String(req.body.password || '')
            const user = username && await User.findOne({ username })
            if (!user || !bcrypt.compareSync(password, user.password)) {
                return res.status(400).json({ message: 'Utilizator sau parolă greșită.' })
            }
            await rateLimit.reset(req)
            return res.json({ token: generateAccessToken(user), username: user.username, roles: user.roles })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare la autentificare.' })
        }
    }

    async me(req, res) {
        return res.json({ username: req.user.username, roles: req.user.roles || [] })
    }

    // utilizatorul autentificat își schimbă parola (cu verificarea parolei actuale)
    async changeOwnPassword(req, res) {
        try {
            const current = String(req.body.current || '')
            const password = String(req.body.password || '')
            if (password.length < 6) return res.status(400).json({ message: 'Parola nouă trebuie să aibă minimum 6 caractere.' })
            if (password === current) return res.status(400).json({ message: 'Parola nouă trebuie să fie diferită de cea actuală.' })
            const user = (req.user.id && await User.findById(req.user.id).catch(() => null)) || await User.findOne({ username: req.user.username })
            if (!user) return res.status(404).json({ message: 'Contul nu a fost găsit.' })
            if (!bcrypt.compareSync(current, user.password)) return res.status(400).json({ message: 'Parola actuală este greșită.' })
            user.password = bcrypt.hashSync(password, 10)
            await user.save()
            return res.json({ message: 'Parola a fost schimbată.' })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    // ---------- conturi (doar administrator) ----------
    async listUsers(req, res) {
        try {
            const users = await User.find({}, { password: 0, __v: 0 }).sort({ username: 1 }).lean()
            return res.json(users.map((u) => ({ id: String(u._id), username: u.username, roles: u.roles || [] })))
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    async deleteUser(req, res) {
        try {
            const user = await User.findById(req.params.id).catch(() => null)
            if (!user) return res.status(404).json({ message: 'Utilizatorul nu a fost găsit.' })
            if (String(user._id) === String(req.user.id) || user.username === req.user.username) {
                return res.status(400).json({ message: 'Nu vă puteți șterge propriul cont.' })
            }
            const isAdmin = (u) => (u.roles || []).includes('ADMIN') || u.username === 'DirectorAdmin'
            if (isAdmin(user)) {
                const admins = (await User.find({}, { username: 1, roles: 1 }).lean()).filter(isAdmin)
                if (admins.length <= 1) return res.status(400).json({ message: 'Nu se poate șterge ultimul administrator.' })
            }
            await User.deleteOne({ _id: user._id })
            return res.json({ message: `Contul „${user.username}” a fost șters.` })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    async resetPassword(req, res) {
        try {
            const password = String(req.body.password || '')
            if (password.length < 6) return res.status(400).json({ message: 'Parola trebuie să aibă minimum 6 caractere.' })
            const user = await User.findById(req.params.id).catch(() => null)
            if (!user) return res.status(404).json({ message: 'Utilizatorul nu a fost găsit.' })
            user.password = bcrypt.hashSync(password, 10)
            await user.save()
            return res.json({ message: `Parola pentru „${user.username}” a fost schimbată.` })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    // începutul semestrului II: copiază elevii din semestrul I (fără note); cei existenți nu se dublează
    async copySemester(req, res) {
        try {
            const sem1Students = await Elev.find({}, { IDNP: 1, Name: 1, Surname: 1, Class: 1 }).lean()
            if (!sem1Students.length) return res.json({ copied: 0, skipped: 0, message: 'În semestrul I nu există elevi.' })
            const existing = new Set((await Elev2.find({}, { IDNP: 1 }).lean()).map((s) => s.IDNP))
            const toCopy = sem1Students.filter((s) => !existing.has(s.IDNP))
            if (toCopy.length) {
                await Elev2.bulkWrite(toCopy.map((s) => ({
                    updateOne: {
                        filter: { IDNP: s.IDNP },
                        update: { $setOnInsert: { IDNP: s.IDNP, Name: s.Name, Surname: s.Surname, Class: s.Class } },
                        upsert: true,
                    },
                })))
            }
            return res.json({ copied: toCopy.length, skipped: sem1Students.length - toCopy.length })
        } catch (e) {
            console.error('Copiere semestru:', e)
            return res.status(500).json({ message: 'Eroare de server la copierea elevilor.' })
        }
    }

    // copie completă a datelor anului școlar (elevi + medii, ambele semestre), ca fișier JSON
    async backup(req, res) {
        try {
            const strip = (list) => list.map(({ _id, __v, ...rest }) => rest)
            const [sem1, sem2, med1, med2] = await Promise.all([Elev, Elev2, ElevM1, ElevM2].map((M) => M.find().lean()))
            const date = new Date().toISOString().slice(0, 10)
            res.set('Content-Disposition', `attachment; filename="gimnaziu-backup-${date}.json"`)
            return res.json({
                exportedAt: new Date().toISOString(),
                exportedBy: req.user.username,
                counts: { semestrul1: sem1.length, semestrul2: sem2.length, medii1: med1.length, medii2: med2.length },
                semestrul1: strip(sem1), semestrul2: strip(sem2), medii1: strip(med1), medii2: strip(med2),
            })
        } catch (e) {
            console.error('Backup:', e)
            return res.status(500).json({ message: 'Eroare de server la crearea copiei.' })
        }
    }

    // un elev din ambele semestre (pentru fereastra «Editează»): { s1, s2 }, null unde lipsește
    async studentBoth(req, res) {
        try {
            const IDNP = String(req.params.idnp || '').trim()
            if (!validIdnp(IDNP)) return res.status(400).json({ message: 'IDNP trebuie să aibă exact 13 cifre.' })
            const [s1, s2] = await Promise.all([Elev.findOne({ IDNP }).lean(), Elev2.findOne({ IDNP }).lean()])
            if (!s1 && !s2) return res.status(404).json({ message: 'Elevul nu a fost găsit.' })
            return res.json({ s1, s2 })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    // Import în masă (din CSV, prelucrat în browser): adaugă elevii noi, cei existenți sunt raportați
    async importStudents(req, res) {
        try {
            const Model = String(req.body.semester) === '2' ? Elev2 : Elev
            const rows = Array.isArray(req.body.rows) ? req.body.rows : []
            if (!rows.length) return res.status(400).json({ message: 'Fișierul nu conține elevi.' })
            if (rows.length > 2000) return res.status(400).json({ message: 'Maximum 2000 de elevi într-un import.' })
            const errors = []
            const valid = []
            const seen = new Set()
            rows.forEach((r, i) => {
                const IDNP = String(r.IDNP || '').trim()
                const data = studentFields(r)
                let why = ''
                if (!validIdnp(IDNP)) why = 'IDNP invalid (13 cifre)'
                else if (!data.Name || !data.Surname) why = 'lipsește numele sau prenumele'
                else if (!(data.Class >= 0 && data.Class <= 12)) why = 'clasă invalidă'
                else if (seen.has(IDNP)) why = 'IDNP repetat în fișier'
                if (why) errors.push({ row: i + 1, IDNP, reason: why })
                else { seen.add(IDNP); valid.push({ IDNP, ...data }) }
            })
            const existing = new Set((await Model.find({ IDNP: { $in: valid.map((v) => v.IDNP) } }, { IDNP: 1 }).lean()).map((x) => x.IDNP))
            const toAdd = valid.filter((v) => !existing.has(v.IDNP))
            if (toAdd.length) await Model.insertMany(toAdd, { ordered: false })
            return res.json({ added: toAdd.length, existing: valid.length - toAdd.length, errors })
        } catch (e) {
            console.error('Import:', e)
            return res.status(500).json({ message: 'Eroare de server la import.' })
        }
    }

    // Trecerea în clasa următoare. Sursa: elevii din semestrul II (sau din semestrul I dacă II e gol).
    // Clasa crește cu 1, notele și mediile se golesc, absolvenții (clasa a 9-a) sunt scoși.
    async promotionSource() {
        const fromSem2 = (await Elev2.countDocuments()) > 0
        const students = await (fromSem2 ? Elev2 : Elev).find({}, { IDNP: 1, Name: 1, Surname: 1, Class: 1 }).lean()
        const next = students.filter((s) => s.Class < LAST_CLASS).map((s) => ({ IDNP: s.IDNP, Name: s.Name, Surname: s.Surname, Class: s.Class + 1 }))
        return { fromSem2, total: students.length, next, graduates: students.length - next.length }
    }

    async promotePreview(req, res) {
        try {
            const p = await c.promotionSource()
            return res.json({ source: p.fromSem2 ? 2 : 1, total: p.total, promoted: p.next.length, graduates: p.graduates })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }

    async promote(req, res) {
        try {
            const p = await c.promotionSource()
            if (!p.total) return res.status(400).json({ message: 'Nu există elevi de trecut în clasa următoare.' })
            await archiveCurrent('promote', req.user.username) // se poate anula din «Finisare an»
            await Promise.all([Elev2.deleteMany(), ElevM1.deleteMany(), ElevM2.deleteMany()])
            await Elev.deleteMany()
            if (p.next.length) await Elev.insertMany(p.next, { ordered: false })
            return res.json({ promoted: p.next.length, graduates: p.graduates, message: `${p.next.length} elevi au trecut în clasa următoare, ${p.graduates} absolvenți au fost scoși.` })
        } catch (e) {
            console.error('Trecere în clasa următoare:', e)
            return res.status(500).json({ message: 'Eroare de server la trecerea în clasa următoare. Restaurați din copia de siguranță dacă e nevoie.' })
        }
    }

    // începutul unui an școlar nou: șterge elevii și mediile ambelor semestre
    async ClearDB(req, res) {
        try {
            await archiveCurrent('clear', req.user.username) // se poate anula din «Finisare an»
            await Promise.all([Elev.deleteMany(), Elev2.deleteMany(), ElevM1.deleteMany(), ElevM2.deleteMany()])
            return res.json({ message: 'Datele anului școlar au fost șterse.' })
        } catch (e) {
            console.error('Golire bază:', e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    }
}

const c = new authController()
Object.assign(c, {
    addstudent: sem1.add, addstudent2: sem2.add,
    postElev: sem1.update, postElev2: sem2.update,
    deleteElev: sem1.remove, deleteElev2: sem2.remove,
    getElev: sem1.one, getElev2: sem2.one,
    // pagina publică: elevul din ambele semestre într-o singură cerere (interogări în paralel)
    async getElevBoth(req, res) {
        try {
            const IDNP = String(req.params.idnp || '').trim()
            if (!validIdnp(IDNP)) return res.status(400).json({ message: 'IDNP trebuie să aibă exact 13 cifre.' })
            const proj = { _id: 0, __v: 0 }
            const [s1, s2] = await Promise.all([Elev.findOne({ IDNP }, proj).lean(), Elev2.findOne({ IDNP }, proj).lean()])
            if (!s1 && !s2) return res.status(404).json({ message: 'Nu am găsit niciun elev cu acest IDNP.' })
            return res.json({ s1, s2 })
        } catch (e) {
            console.error(e)
            return res.status(500).json({ message: 'Eroare de server.' })
        }
    },
    getElevi: sem1.list, getElevi2: sem2.list,
    getClass: sem1.list, getClass2: sem2.list,
    getClassMed1: sem1.listMed, getClassMed2: sem2.listMed,
    addMed: sem1.computeMed, addMed2: sem2.computeMed,
})
module.exports = c
