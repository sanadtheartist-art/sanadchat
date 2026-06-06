import React, { createContext, useContext, useState, useEffect } from 'react';
import { ref, get, set, remove } from 'firebase/database';
import { onAuthStateChanged, signOut, signInWithEmailAndPassword } from 'firebase/auth';
import { db, auth, ACCT_TTL } from '../config/firebase';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

// Simple hash function mirroring the original one
function hashPass(p) {
  let h = 0;
  for (let i = 0; i < p.length; i++) {
    h = ((h << 5) - h) + p.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h).toString(16);
}

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null); // Custom RTDB user
  const [guestUser, setGuestUser] = useState(null);     // Global chat guest
  const [adminUser, setAdminUser] = useState(null);     // Firebase Auth admin
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if there's a saved session in sessionStorage for normal user
    const savedUser = sessionStorage.getItem('sanadchat_user');
    if (savedUser) {
      setCurrentUser(JSON.parse(savedUser));
    }
    
    const savedGuest = sessionStorage.getItem('sanadchat_guest');
    if (savedGuest) {
      setGuestUser(JSON.parse(savedGuest));
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAdminUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const loginUser = async (username, password) => {
    username = username.toLowerCase();
    const h = hashPass(password);
    const userRef = ref(db, `users/${username}`);
    const snap = await get(userRef);

    if (!snap.exists()) {
      throw new Error("User not found");
    }

    const data = snap.val();
    if (data.hash !== h) {
      throw new Error("Wrong password");
    }

    const lastActive = data.lastActive || data.created || 0;
    if (Date.now() - lastActive > ACCT_TTL) {
      await remove(userRef);
      throw new Error("Account expired (1 year inactivity)");
    }

    await set(ref(db, `users/${username}/lastActive`), Date.now());
    
    const userObj = { username, ...data };
    setCurrentUser(userObj);
    sessionStorage.setItem('sanadchat_user', JSON.stringify(userObj));
    
    // Set a session ID if needed
    if (!sessionStorage.getItem('chat_sid')) {
      sessionStorage.setItem('chat_sid', Math.random().toString(36).slice(2, 9));
    }
    
    return userObj;
  };

  const registerUser = async (username, password, avatarUrl = "") => {
    username = username.toLowerCase();
    const h = hashPass(password);
    const userRef = ref(db, `users/${username}`);
    const snap = await get(userRef);

    if (snap.exists()) {
      throw new Error("Username is already taken");
    }

    const created = Date.now();
    await set(userRef, { hash: h, created, lastActive: created, avatar: avatarUrl });
    
    const userObj = { username, hash: h, created, lastActive: created, avatar: avatarUrl };
    setCurrentUser(userObj);
    sessionStorage.setItem('sanadchat_user', JSON.stringify(userObj));
    
    if (!sessionStorage.getItem('chat_sid')) {
      sessionStorage.setItem('chat_sid', Math.random().toString(36).slice(2, 9));
    }

    return userObj;
  };

  const logoutUser = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('sanadchat_user');
  };

  const loginGuest = (displayName) => {
    const guestObj = { username: displayName, isGuest: true };
    setGuestUser(guestObj);
    sessionStorage.setItem('sanadchat_guest', JSON.stringify(guestObj));
    
    if (!sessionStorage.getItem('chat_sid')) {
      sessionStorage.setItem('chat_sid', Math.random().toString(36).slice(2, 9));
    }
    return guestObj;
  };
  
  const logoutGuest = () => {
    setGuestUser(null);
    sessionStorage.removeItem('sanadchat_guest');
  };

  const loginAdmin = async (email, password) => {
    return signInWithEmailAndPassword(auth, email, password);
  };

  const logoutAdmin = () => {
    return signOut(auth);
  };

  const value = {
    currentUser,
    guestUser,
    adminUser,
    loginUser,
    registerUser,
    logoutUser,
    loginGuest,
    logoutGuest,
    loginAdmin,
    logoutAdmin,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
