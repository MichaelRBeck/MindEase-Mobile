import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
    // Configuração do projeto Firebase utilizada para inicializar os serviços
    apiKey: "AIzaSyDzNhnJFzZ3Ar7wmAChhiPPcb9jZEDFvVc",
    authDomain: "mindease-bc189.firebaseapp.com",
    projectId: "mindease-bc189",
    storageBucket: "mindease-bc189.firebasestorage.app",
    messagingSenderId: "223034902972",
    appId: "1:223034902972:web:dfabce3818d233514983b9"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);