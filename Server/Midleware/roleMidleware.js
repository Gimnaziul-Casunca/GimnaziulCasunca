const jwt = require('jsonwebtoken')
const { secret } = require('../config')

// Permite accesul doar utilizatorilor cu unul din rolurile date, sau cu unul din numele date (ex. DirectorAdmin)
module.exports = function (roles, usernames = []) {
    return function (req, res, next) {
        if (req.method === 'OPTIONS') return next()
        try {
            const token = (req.headers.authorization || '').split(' ')[1]
            if (!token) return res.status(401).json({ message: 'Autentificați-vă.' })
            const user = jwt.verify(token, secret)
            const ok = (user.roles || []).some((r) => roles.includes(r)) || usernames.includes(user.username)
            if (!ok) return res.status(403).json({ message: 'Nu aveți drepturi pentru această acțiune.' })
            req.user = user
            next()
        } catch (e) {
            return res.status(401).json({ message: 'Sesiunea a expirat. Autentificați-vă din nou.' })
        }
    }
};
