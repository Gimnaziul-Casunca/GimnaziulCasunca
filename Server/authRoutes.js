const Router = require('express')
const router = new Router()
const controller = require('./authController')
const auth = require('./Midleware/authMidleware')
const role = require('./Midleware/roleMidleware')

// doar administratorul (rol ADMIN sau contul DirectorAdmin)
const admin = role(['ADMIN'], ['DirectorAdmin'])

// public: autentificare și consultarea notelor unui elev după IDNP
router.post('/login', controller.login)
router.get('/elev/:idnp', controller.getElev)
router.get('/elev2/:idnp', controller.getElev2)

// doar utilizatori autentificați
router.get('/me', auth, controller.me)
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

// doar administrator
router.post('/registration', admin, controller.registration)
router.delete('/cleardata', admin, controller.ClearDB)

module.exports = router
