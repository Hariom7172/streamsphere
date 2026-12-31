// Prices in paise. Only the protected creator service authorizes exports.
export const plans = [
  { id: "free", name: "Free", amount: 0, exportLimit: 0, later: 100, liked: 100, playlists: 20 },
  { id: "plus", name: "Plus", amount: 3900, exportLimit: 25 },
  { id: "pro", name: "Pro", amount: 7900, exportLimit: 100 },
];
export const termDays = 30;
export const planById = id => plans.find(plan => plan.id === id);
