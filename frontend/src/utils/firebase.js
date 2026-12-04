
import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "interviewai-c49dc.firebaseapp.com",
  projectId: "interviewai-c49dc",
  storageBucket: "interviewai-c49dc.firebasestorage.app",
  messagingSenderId: "55039948116",
  appId: "1:55039948116:web:756bdf4c12b4bbb68d04c1"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export {auth , provider}