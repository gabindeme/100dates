/**
 * Remembers the invitation a guest opened before signing in, for this tab only,
 * so that they come back to it whichever way they sign in or register.
 */
const KEY = "pendingInvitation";

export const savePendingInvitation = (code: string) => sessionStorage.setItem(KEY, code);
export const getPendingInvitation = () => sessionStorage.getItem(KEY);
export const clearPendingInvitation = () => sessionStorage.removeItem(KEY);
