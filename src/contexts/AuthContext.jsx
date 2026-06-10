import React, { createContext, useContext, useState, useEffect } from 'react';
import { ref, get, set, remove } from 'firebase/database';
import { db } from '../config/firebase';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [guestUser, setGuestUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if there's a saved guest session
    const savedGuest = sessionStorage.getItem('sanadchat_guest');
    if (savedGuest) {
      setGuestUser(JSON.parse(savedGuest));
    }
    setLoading(false);
  }, []);

  const loginGuest = (displayName) => {
    const guestObj = { username: displayName, isGuest: true };
    setGuestUser(guestObj);
    sessionStorage.setItem('sanadchat_guest', JSON.stringify(guestObj));
    return guestObj;
  };
  
  const logoutGuest = () => {
    setGuestUser(null);
    sessionStorage.removeItem('sanadchat_guest');
  };

  const value = {
    guestUser,
    loginGuest,
    logoutGuest,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
