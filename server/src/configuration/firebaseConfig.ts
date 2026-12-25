import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getStorage } from "firebase-admin/storage";

/**
 * Initializes the Firebase Admin SDK from the FIREBASE_* environment variables.
 * Firebase is optional: without it, files are stored in the database and Google sign-in is disabled.
 */
const initializeFirebase = (): App | null => {
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, FIREBASE_STORAGE_BUCKET } = process.env;

  if (!FIREBASE_PROJECT_ID) {
    return null;
  }

  // Google sign-in only needs the id of the project: its tokens are checked against public certificates.
  // The secret key is for Firebase Storage.
  if (!FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    return getApps()[0] ?? initializeApp({ projectId: FIREBASE_PROJECT_ID });
  }

  return (
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: FIREBASE_PROJECT_ID,
        clientEmail: FIREBASE_CLIENT_EMAIL,
        // Hosting dashboards usually store the key on one line, with escaped newlines
        privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
      storageBucket: FIREBASE_STORAGE_BUCKET,
    })
  );
};

const firebaseApp = initializeFirebase();

export const isGoogleAuthConfigured = (): boolean => firebaseApp !== null;

export const storageBucket = firebaseApp?.options.storageBucket ? getStorage(firebaseApp).bucket() : null;

export interface GoogleIdentity {
  email: string;
  picture?: string;
}

/**
 * Verifies a Firebase ID token and returns the identity it proves.
 * This is the only trustworthy source for a Google user's email: never read it from the request body.
 * @throws If the token is invalid, expired, or does not carry an email verified by Google.
 */
export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleIdentity> => {
  if (!firebaseApp) {
    throw new Error("Firebase is not configured");
  }

  const decoded = await getAuth(firebaseApp).verifyIdToken(idToken);
  if (!decoded.email || !decoded.email_verified || decoded.firebase?.sign_in_provider !== "google.com") {
    throw new Error("The token does not carry a verified Google email");
  }

  return { email: decoded.email.toLowerCase(), picture: decoded.picture };
};
