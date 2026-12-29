import { observeSession, signalSession, withSessionLock } from "../services/session";
import { useCallback, useEffect, useRef, useState } from "react";
import { AuthContext } from "./AuthContext";
import { getCurrentUser, logoutUser } from "../services/auth.service";
import { sessionChanged } from "../services/api";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(false);
  const revision = useRef(0);

  const applySession = useCallback(profile => {
    revision.current++;
    sessionChanged(profile?._id || false);
    setUser(profile);
    setAuthError(false);
    setLoading(false);
  }, []);

  const checkAuth = useCallback(async () => {
    const current = ++revision.current;
    setLoading(true);
    try {
      const { data } = await getCurrentUser();
      if (revision.current === current) applySession(data);
      return data;
    } catch (error) {
      if (revision.current === current) {
        if (error.response?.status === 401) applySession(null);
        else {
          setAuthError(true);
          setLoading(false);
        }
      }
      return null;
    }
  }, [applySession]);

  useEffect(() => {
    const unobserve = observeSession(() => {
      sessionChanged(false);
      setUser(null);
      checkAuth();
    });
    const expired = () => applySession(null);
    window.addEventListener("streamsphere:expired", expired);
    // Skip the discarded first mount in development StrictMode.
    let mounted = true;
    queueMicrotask(() => { if (mounted) checkAuth(); });
    return () => {
      unobserve();
      mounted = false;
      window.removeEventListener("streamsphere:expired", expired);
    };
  }, [checkAuth, applySession]);

  const login = profile => {
    applySession(profile);
    signalSession();
  };
  const logout = async () => {
    await withSessionLock(logoutUser);
    login(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, checkAuth, authError }}>
      {children}
    </AuthContext.Provider>
  );
};
