import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, collection, addDoc, onSnapshot, doc, updateDoc, deleteDoc, setDoc, query, orderBy } from 'firebase/firestore';
import { User, Law, Vote } from '../types';

let db: any = null;

export const isFirebaseInitialized = () => !!db;

export const initFirebase = (config: any) => {
  try {
    const app = !getApps().length ? initializeApp(config) : getApp();
    db = getFirestore(app);
    return true;
  } catch (error) {
    console.error("Error initializing Firebase:", error);
    return false;
  }
};

export const getDb = () => db;

// --- LISTENERS (REAL-TIME) ---

export const subscribeToCollection = (collectionName: string, callback: (data: any[]) => void) => {
  if (!db) return () => {};
  
  // Create a query based on collection type for sorting
  let q;
  if (collectionName === 'votes' || collectionName === 'laws') {
      q = query(collection(db, collectionName), orderBy('createdAt', 'desc')); // Assuming createdAt exists or simple sort
  } else {
      q = collection(db, collectionName);
  }

  const unsubscribe = onSnapshot(q, (snapshot: any) => {
    const data = snapshot.docs.map((doc: any) => ({
      ...doc.data(),
      id: doc.id
    }));
    callback(data);
  });
  return unsubscribe;
};

// --- ACTIONS ---

export const addData = async (collectionName: string, data: any) => {
  if (!db) return;
  // If ID is provided in data (like 'admin'), use setDoc to preserve it, otherwise addDoc
  if (data.id && collectionName === 'users') {
      await setDoc(doc(db, collectionName, data.id), data);
  } else {
      // Remove ID if it exists to let Firestore generate one (except for specific logic)
      const { id, ...rest } = data; 
      await addDoc(collection(db, collectionName), rest);
  }
};

export const updateData = async (collectionName: string, id: string, data: any) => {
  if (!db) return;
  const ref = doc(db, collectionName, id);
  await updateDoc(ref, data);
};

export const deleteData = async (collectionName: string, id: string) => {
  if (!db) return;
  await deleteDoc(doc(db, collectionName, id));
};

// --- SEEDER ---
// Push initial data if DB is empty
export const seedDatabase = async (initialUsers: User[]) => {
    if(!db) return;
    // We assume if admin exists, DB is seeded.
    // This is a naive check but sufficient for this tool.
    // Logic handled in App.tsx
};