// Original silent lessons. No platform statistics or synthetic creator attribution.
export const lessons = [
  ["wave", "The shape of sound", "Shorter wavelengths put more cycles in the same space.", "Music", 183],
  ["orbit", "Speed along an orbit", "An orbiting body moves faster as it gets closer to the Sun.", "Education", 26],
  ["spiral", "Seeds and the golden angle", "Place each new seed about 137.5 degrees from the last.", "Education", 144],
  ["bounce", "The shrinking bounce", "Each impact returns a fraction of the incoming speed.", "Gaming", 337],
  ["phase", "Waves in opposition", "Equal waves cancel when their phases differ by half a cycle.", "Music", 254],
  ["rose", "Drawing a polar rose", "A repeating radius turns a rotation into petals.", "Education", 324],
  ["pixels", "Sampling a signal", "More samples reveal more detail in a fast-changing wave.", "Technology", 202],
  ["pendulum", "A pendulum clock", "For small swings a longer string gives a slower rhythm.", "Education", 43],
  ["curve", "How Bézier curves bend", "Moving between moving points draws a smooth path.", "Technology", 169],
  ["ripple", "A spreading ripple", "A circular wavefront expands as the disturbance travels.", "General", 220],
  ["gears", "Rolling without slipping", "A point on a rolling rim traces a cycloid.", "Gaming", 14],
  ["harmonic", "Two rhythms, one line", "A 3 to 2 frequency ratio draws a looping Lissajous figure.", "Music", 270],
].map(([id, title, description, category, hue], i) => ({
  _id: "original-" + id, title, description, category, hue, number: i + 1,
  source: "original", thumbnail: "/lessons/" + id + ".jpg", videoFile: "/lessons/" + id + ".webm",
}));
