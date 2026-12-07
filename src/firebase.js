import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyBAcDW9Y75pN8OoH1qQ4WFBn6krj0y3-EY",
  authDomain: "keydot.firebaseapp.com",
  databaseURL: "https://keydot-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "keydot",
  storageBucket: "keydot.firebasestorage.app",
  messagingSenderId: "278192705029",
  appId: "1:278192705029:web:038bcce3f1d82be3eb566c"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
export const auth = getAuth(app);

// Initialize Realtime Database
export const database = getDatabase(app);
