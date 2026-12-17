import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react';

import api from '../api/axiosInstance';

import {
  setAccessToken,
  clearAccessToken,
  setAuthFailureHandler,
} from '../api/tokenStore';

import {
  loginUser,
  refreshUserSession,
  logoutUser,
} from '../api/auth';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Handle a refresh failure from Axios.
  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null);
      clearAccessToken();
    });

    return () => {
      setAuthFailureHandler(null);
    };
  }, []);

  // Restore the session when the application starts.
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const response = await refreshUserSession();

        setAccessToken(response.data.accessToken);
        setUser(response.data.user);
      } catch (error) {
        clearAccessToken();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Login
  const login = async (credentials) => {
    const response = await loginUser(credentials);

    setAccessToken(response.data.accessToken);
    setUser(response.data.user);

    return response.data.user;
  };

  // Logout
  const logout = async () => {
    try {
      await logoutUser();
    } finally {
      clearAccessToken();
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook
export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used inside AuthProvider'
    );
  }

  return context;
};