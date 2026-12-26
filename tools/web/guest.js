// Standalone static edition. No sessions, credentials or account endpoints.
export const accountsEnabled = () => false
export const accountActive = () => false
export const signedIn = () => false
export const saveLabel = () => 'Saved on this device'
export const accountLabel = () => 'Guest'
export function setupAccount() {}
export function openAccount() {}
export const storage = {
  legacyHumanStarter: true,
  getItem(key) { return localStorage.getItem(key) },
  setItem(key,value) { localStorage.setItem(key,value) },
  keys() { return Object.keys(localStorage) },
  get gumnshitaStep() { return this.getItem('gumnshitaStep') },
  set gumnshitaStep(value) { this.setItem('gumnshitaStep',String(value)) }
}
