const settingsStates = new Map();

export function setSettingsState(adminId, state) {
  settingsStates.set(adminId, state);
}

export function getSettingsState(adminId) {
  const state = settingsStates.get(adminId);

  return state;
}

export function clearSettingsState(adminId) {
  settingsStates.delete(adminId);
}
