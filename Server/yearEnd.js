// Finisarea anului școlar și anularea ei (doar administratorul).
// Înainte de orice operație mare se salvează o arhivă cu toate datele (ambele semestre + medii),
// iar «Anulează» readuce exact starea din arhivă.
const Elev = require('./models/Elev')
const Elev2 = require('./models/Elev2')
const ElevM1 = require('./models/ElevMed1')
const ElevM2 = require('./models/ElevMed2')
const YearArchive = require('./models/YearArchive')

const LAST_CLASS = 9 // ultima clasă a gimnaziului; elevii ei absolvă
const PARTS = [['semestrul1', Elev], ['semestrul2', Elev2], ['medii1', ElevM1], ['medii2', ElevM2]]
const MAX_BYTES = 14 * 1024 * 1024 // un document MongoDB are maximum 16 MB
const IDNP_RE = /^\d{13}$/

const strip = (list) => list.map(({ _id, __v, ...rest }) => rest)
const countsOf = (data) => Object.fromEntries(PARTS.map(([k]) => [k, (data[k] || []).length]))

// toate datele actuale (fără câmpuri interne)
async function snapshot() {
  const lists = await Promise.all(PARTS.map(([, M]) => M.find().lean()))
  return Object.fromEntries(PARTS.map(([k], i) => [k, strip(lists[i])]))
}

// arhivează starea actuală înainte de o operație; aruncă eroare dacă datele sunt prea mari
async function archiveCurrent(kind, by) {
  const data = await snapshot()
  if (Buffer.byteLength(JSON.stringify(data)) > MAX_BYTES) {
    const err = new Error('Datele sunt prea mari pentru arhivă. Descărcați backup-ul manual.')
    err.status = 413
    throw err
  }
  return YearArchive.create({ kind, by, counts: countsOf(data), data })
}

// înlocuiește toate datele cu cele date (folosit la anulare și la restaurarea din fișier)
async function replaceAll(data) {
  await Promise.all(PARTS.map(([, M]) => M.deleteMany()))
  for (const [k, M] of PARTS) {
    const rows = data[k] || []
    if (rows.length) await M.insertMany(rows, { ordered: false })
  }
}

// elevii pentru anul următor: din Semestrul II (sau I dacă II e gol), clasa +1, fără note; clasa a 9-a absolvă
async function promotionPlan() {
  const fromSem2 = (await Elev2.countDocuments()) > 0
  const students = await (fromSem2 ? Elev2 : Elev).find({}, { IDNP: 1, Name: 1, Surname: 1, Class: 1 }).lean()
  const next = students.filter((s) => s.Class < LAST_CLASS).map((s) => ({ IDNP: s.IDNP, Name: s.Name, Surname: s.Surname, Class: s.Class + 1 }))
  return { source: fromSem2 ? 2 : 1, total: students.length, next, graduates: students.length - next.length }
}

const fail = (res, e, what) => {
  console.error(what, e)
  return res.status(e.status || 500).json({ message: e.status ? e.message : `Eroare de server la ${what}.` })
}
const archiveInfo = (a) => ({
  id: String(a._id), kind: a.kind, by: a.by, createdAt: a.createdAt, counts: a.counts,
  undoneAt: a.undoneAt, undoneBy: a.undoneBy,
})

module.exports = {
  archiveCurrent,

  // previzualizare: câți elevi trec, câți absolvă, câte note se șterg
  async preview(req, res) {
    try {
      const p = await promotionPlan()
      const [s1, s2, m1, m2] = await Promise.all(PARTS.map(([, M]) => M.countDocuments()))
      return res.json({ source: p.source, total: p.total, promoted: p.next.length, graduates: p.graduates, counts: { semestrul1: s1, semestrul2: s2, medii1: m1, medii2: m2 } })
    } catch (e) { return fail(res, e, 'previzualizare') }
  },

  // FINISARE AN: arhivă (export) → note/medii șterse → elevii +1 clasă → clasa a 9-a scoasă
  async finish(req, res) {
    try {
      const p = await promotionPlan()
      if (!p.total) return res.status(400).json({ message: 'Nu există elevi: anul nu poate fi finisat.' })
      const archive = await archiveCurrent('finish', req.user.username)
      await Promise.all(PARTS.map(([, M]) => M.deleteMany()))
      if (p.next.length) await Elev.insertMany(p.next, { ordered: false })
      return res.json({
        archiveId: String(archive._id), promoted: p.next.length, graduates: p.graduates,
        message: `Anul a fost finisat: ${p.next.length} elevi au trecut în clasa următoare, ${p.graduates} absolvenți au fost scoși.`,
      })
    } catch (e) { return fail(res, e, 'finisarea anului') }
  },

  // istoricul arhivelor (fără date)
  async list(req, res) {
    try {
      const list = await YearArchive.find({}, { data: 0 }).sort({ createdAt: -1 }).limit(20).lean()
      return res.json(list.map(archiveInfo))
    } catch (e) { return fail(res, e, 'citirea istoricului') }
  },

  // descărcarea unei arhive ca fișier JSON (exportul anului)
  async download(req, res) {
    try {
      const a = await YearArchive.findById(req.params.id).lean().catch(() => null)
      if (!a) return res.status(404).json({ message: 'Arhiva nu a fost găsită.' })
      const date = new Date(a.createdAt).toISOString().slice(0, 10)
      res.set('Content-Disposition', `attachment; filename="gimnaziu-export-${date}.json"`)
      return res.json({ exportedAt: a.createdAt, exportedBy: a.by, kind: a.kind, counts: a.counts, ...a.data })
    } catch (e) { return fail(res, e, 'descărcarea arhivei') }
  },

  // ANULARE: readuce datele exact ca în arhivă (starea de dinainte de operație)
  async undo(req, res) {
    try {
      const a = await YearArchive.findById(req.params.id).catch(() => null)
      if (!a) return res.status(404).json({ message: 'Arhiva nu a fost găsită.' })
      if (a.undoneAt) return res.status(400).json({ message: 'Această operație a fost deja anulată.' })
      // starea de acum se arhivează și ea, ca anularea să poată fi, la nevoie, anulată
      await archiveCurrent('restore', req.user.username)
      await replaceAll(a.data)
      a.undoneAt = new Date(); a.undoneBy = req.user.username
      await a.save()
      const c = a.counts || {}
      return res.json({ message: `Datele au fost readuse: Sem. I ${c.semestrul1 ?? 0} elevi, Sem. II ${c.semestrul2 ?? 0} elevi.` })
    } catch (e) { return fail(res, e, 'anulare') }
  },

  // RESTAURARE DIN FIȘIER: exportul JSON descărcat la finisare (sau backup-ul vechi)
  async restoreFile(req, res) {
    try {
      const body = req.body || {}
      const data = {}
      for (const [k] of PARTS) {
        const rows = body[k]
        if (rows !== undefined && !Array.isArray(rows)) return res.status(400).json({ message: `Fișier invalid: „${k}” nu este o listă.` })
        data[k] = (rows || []).map((r) => {
          const clean = {}
          for (const [f, v] of Object.entries(r || {})) if (!f.startsWith('$') && !f.includes('.') && f !== '_id' && f !== '__v') clean[f] = v
          return clean
        })
        const bad = data[k].findIndex((r) => !IDNP_RE.test(String(r.IDNP || '')))
        if (bad >= 0) return res.status(400).json({ message: `Fișier invalid: „${k}”, rândul ${bad + 1} nu are un IDNP valid.` })
      }
      if (!data.semestrul1.length && !data.semestrul2.length) return res.status(400).json({ message: 'Fișierul nu conține elevi.' })
      await archiveCurrent('restore', req.user.username)
      await replaceAll(data)
      return res.json({ message: `Datele au fost restaurate din fișier: Sem. I ${data.semestrul1.length} elevi, Sem. II ${data.semestrul2.length} elevi.` })
    } catch (e) { return fail(res, e, 'restaurarea din fișier') }
  },
}
