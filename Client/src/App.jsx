import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Admin from './pages/Admin.jsx';
import NewYear from './pages/NewYear.jsx';
import Users from './pages/Users.jsx';
import Account from './pages/Account.jsx';
import { session } from './api';

export default function App() {
  const [user, setUser] = useState(() => session.get());
  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('gc:logout', onLogout);
    return () => window.removeEventListener('gc:logout', onLogout);
  }, []);
  const isAdmin = user && (user.username === 'DirectorAdmin' || (user.roles || []).includes('ADMIN'));
  return (
    <>
      <a href="#main" className="skip">Sari la conținut</a>
      <Header user={user} onLogout={() => setUser(null)} />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={user ? <Navigate to="/admin" replace /> : <Login onLogin={setUser} />} />
          <Route path="/admin" element={user ? <Admin user={user} /> : <Navigate to="/login" replace />} />
          <Route path="/cont" element={user ? <Account user={user} /> : <Navigate to="/login" replace />} />
          <Route path="/utilizatori" element={isAdmin ? <Users user={user} /> : <Navigate to={user ? '/admin' : '/login'} replace />} />
          <Route path="/an-nou" element={isAdmin ? <NewYear /> : <Navigate to={user ? '/admin' : '/login'} replace />} />
          {/* adresele vechi */}
          <Route path="/modify" element={<Navigate to="/admin" replace />} />
          <Route path="/about" element={<Navigate to="/an-nou" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="foot">© {new Date().getFullYear()} Gimnaziul Cașunca</footer>
    </>
  );
}
