import { createContext, useContext, useEffect, useState } from "react";
import {
  apiGetMe,
  apiLogin,
  apiRegister,
  getStoredToken,
  setStoredToken,
} from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()));

  // Restore session on page refresh
  useEffect(() => {
    let active = true;
    if (!getStoredToken()) {
      setLoading(false);
      return;
    }

    apiGetMe()
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setUser(data.user);
        } else {
          setStoredToken("");
          setUser(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setStoredToken("");
        setUser(null);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    try {
      const data = await apiLogin({ email, password });
      setStoredToken(data.token);
      setUser(data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err?.message || "Invalid email or password." };
    }
  };

  const register = async (name, email, password) => {
    try {
      const data = await apiRegister({ name, email, password });
      setStoredToken(data.token);
      setUser(data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: err?.message || "Could not create account." };
    }
  };

  const logout = () => {
    setStoredToken("");
    setUser(null);
  };

  const isAdmin = () => user?.role === "admin";

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
}
