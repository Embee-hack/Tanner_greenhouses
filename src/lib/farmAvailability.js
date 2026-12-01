// Set to true and redeploy to restore both livestock workspaces and their stored records.
export const livestockEnabled = false;
export const activeFarmKeys = livestockEnabled ? ['greenhouse', 'poultry', 'goats'] : ['greenhouse'];
export const activeFinanceKeys = [...activeFarmKeys, 'shared'];
export const farmHome = livestockEnabled ? '/modules' : '/Dashboard';
