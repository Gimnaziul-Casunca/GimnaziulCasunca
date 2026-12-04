const Router = require('express')
const router = new Router()
const controller = require('./authController')
const yearEnd = require('./yearEnd')
const auth = require('./Midleware/authMidleware')
const role = require('./Midleware/roleMidleware')
const rateLimit = require('./Midleware/rateLimit')

const MIN15 = 15 * 60 * 1000
// max. 10 încercări de autentificare / 15 min pe IP (contorul se resetează după login reușit)
const loginLimit = rateLimit({ name: 'login', max: 10, windowMs: MIN15, message: 'Prea multe încercări de autentificare.' })
// max. 30 de căutări după IDNP / 15 min pe IP (împiedică ghicirea IDNP-urilor)
const idnpLimit = rateLimit({ name: 'idnp', max: 30, windowMs: MIN15, message: 'Prea multe căutări.' })

// doar administratorul (rol ADMIN sau contul DirectorAdmin)
const admin = role(['ADMIN'], ['DirectorAdmin'])

// public: autentificare și consultarea notelor unui elev după IDNP
router.post('/login', loginLimit, controller.login)
router.get('/elevi/:idnp', idnpLimit, controller.getElevBoth)
router.get('/elev/:idnp', idnpLimit, controller.getElev)
router.get('/elev2/:idnp', idnpLimit, controller.getElev2)

// doar utilizatori autentificați
router.get('/me', auth, controller.me)
router.put('/me/password', auth, loginLimit, controller.changeOwnPassword)
router.post('/newstud', auth, controller.addstudent)
router.post('/newstud2', auth, controller.addstudent2)
router.get('/newmed', auth, controller.addMed)
router.get('/newmed2', auth, controller.addMed2)
router.get('/elevi', auth, controller.getElevi)
router.get('/elevi2', auth, controller.getElevi2)
router.get('/getclass', auth, controller.getClass)
router.get('/getclass2', auth, controller.getClass2)
router.get('/getclassmed', auth, controller.getClassMed1)
router.get('/getclassmed2', auth, controller.getClassMed2)
router.put('/modstud/:idnp', auth, controller.postElev)
router.put('/modstud2/:idnp', auth, controller.postElev2)
router.delete('/delstud/:idnp', auth, controller.deleteElev)
router.delete('/delstud2/:idnp', auth, controller.deleteElev2)
router.post('/copysem', auth, controller.copySemester)
router.post('/import', auth, controller.importStudents)
router.get('/student/:idnp', auth, controller.studentBoth)

// doar administrator
router.post('/registration', admin, controller.registration)
router.get('/users', admin, controller.listUsers)
router.delete('/users/:id', admin, controller.deleteUser)
router.put('/users/:id/password', admin, controller.resetPassword)
router.get('/backup', admin, controller.backup)
router.get('/promote/preview', admin, controller.promotePreview)
router.post('/promote', admin, controller.promote)
router.delete('/cleardata', admin, controller.ClearDB)

// finisarea anului școlar și anularea ei (doar administratorul)
router.get('/year/preview', admin, yearEnd.preview)
router.post('/year/finish', admin, yearEnd.finish)
router.get('/year/archives', admin, yearEnd.list)
router.get('/year/archives/:id', admin, yearEnd.download)
router.post('/year/archives/:id/undo', admin, yearEnd.undo)
router.post('/year/restore', admin, yearEnd.restoreFile)

module.exports = router
