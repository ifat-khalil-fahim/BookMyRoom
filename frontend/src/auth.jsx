import { createContext, useContext, useState } from "react";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("bmr_user")); } catch { return null; }
  });

  const login = (u, token) => {
    localStorage.setItem("bmr_user", JSON.stringify(u));
    localStorage.setItem("bmr_token", token);
    setUser(u);
  };
  const logout = () => {
    localStorage.removeItem("bmr_user");
    localStorage.removeItem("bmr_token");
    setUser(null);
  };
  return <AuthCtx.Provider value={{ user, login, logout, isAdmin: user?.user_type === "Admin" }}>{children}</AuthCtx.Provider>;
}
