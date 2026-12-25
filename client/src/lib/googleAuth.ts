import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { app } from "./firebase";

export const signInWithGooglePopup = async () => {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  const { user } = await signInWithPopup(getAuth(app), provider);
  return user;
};

/** Token proving to the server which Google account is signed in. Firebase renews it when it has expired. */
export const getGoogleIdToken = async (): Promise<string | undefined> => {
  const auth = getAuth(app);
  // After a page reload, Firebase needs a moment to restore the session
  await auth.authStateReady();
  return auth.currentUser?.getIdToken();
};
