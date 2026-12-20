import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, setCsrfToken } from '../api/client.js';

const AuthContext = createContext(null);

/**
 * Login state lives in an HTTP-only cookie that JavaScript cannot read, so the only way
 * to know "am I logged in?" is to ask the server (/api/auth/me). That check only runs on
 * /admin pages - normal visitors never trigger it.
 *
 * The same /me response also refreshes the CSRF token used by every admin mutation.
 */
export function AuthProvider({ children }) {
  const location = useLocation();
  const onAdminPage = location.pathname.startsWith('/admin');
  const [status, setStatus] = useState(onAdminPage ? 'checking' : 'out'); // 'checking' | 'in' | 'out'

  useEffect(function () {
    if (!onAdminPage) {
      setStatus('out');
      return undefined;
    }
    let active = true;
    setStatus('checking');
    api.me()
      .then(function (data) {
        if (!active) return;
        if (data && data.csrfToken) setCsrfToken(data.csrfToken);
        setStatus('in');
      })
      .catch(function () {
        if (active) setStatus('out');
      });
    return function () { active = false; };
  }, [onAdminPage]);

  // Any 401 from the API (expired session, password changed elsewhere) returns to login.
  useEffect(function () {
    function onUnauthorized() {
      setCsrfToken('');
      setStatus('out');
    }
    window.addEventListener('portfolio:unauthorized', onUnauthorized);
    return function () { window.removeEventListener('portfolio:unauthorized', onUnauthorized); };
  }, []);

  async function login(password) {
    const data = await api.login(password); // throws on a wrong password
    setCsrfToken(data && data.csrfToken ? data.csrfToken : '');
    setStatus('in');
  }

  async function logout() {
    await api.logout().catch(function () {});
    setCsrfToken('');
    setStatus('out');
  }

  async function changePassword(currentPassword, newPassword) {
    const data = await api.changePassword(currentPassword, newPassword);
    if (data && data.csrfToken) setCsrfToken(data.csrfToken);
    return data;
  }

  return (
    <AuthContext.Provider
      value={{
        isLoggedIn: status === 'in',
        checking: status === 'checking',
        login: login,
        logout: logout,
        changePassword: changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
