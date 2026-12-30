// INR in paise. Preview capacity is separate from paid checkout and channel follows.
export const plans = [
  { id: "free", name: "Free", amount: 0, later: 100, liked: 100, playlists: 20 },
  { id: "plus", name: "Plus", amount: 3900, later: 250, liked: 250, playlists: 40 },
  { id: "pro", name: "Pro", amount: 7900, later: 500, liked: 500, playlists: 80 },
];
export const previewDays = 30;
export const planById = id => plans.find(plan => plan.id === id);
export const planFor = (value, time) =>
  (value.preview?.endsAt > time && planById(value.preview.id)) || plans[0];
