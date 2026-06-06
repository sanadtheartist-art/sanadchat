import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyAq0hvKQX-5YddaMisWM3sDpiXy8xo8ycA",
  authDomain: "chat-ad6af.firebaseapp.com",
  databaseURL: "https://chat-ad6af-default-rtdb.firebaseio.com",
  projectId: "chat-ad6af",
  storageBucket: "chat-ad6af.firebasestorage.app",
  messagingSenderId: "63553093014",
  appId: "1:63553093014:web:59ee5fd16c21b60a53b1b7",
  measurementId: "G-W0NSZN5449"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
export const auth = getAuth(app);

/* ── CONFIG CONSTANTS ── */
export const CLOUDINARY_CLOUD = "daajmgl8b";
export const CLOUDINARY_PRESET = "chat_unsigned";
export const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD}/auto/upload`;

// Time to live (TTL) configurations mapped to ms
export const IMG_TTL = 24 * 60 * 60 * 1000; // 24 hours
export const MSG_TTL = 24 * 60 * 60 * 1000; // 24 hours
export const ACCT_TTL = 365 * 24 * 60 * 60 * 1000; // 1 year
export const ROOM_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days
export const GLOBAL_MSG_TTL = 3 * 24 * 60 * 60 * 1000; // 3 days
