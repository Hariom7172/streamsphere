import { lessons } from "./lessons";

const media = import.meta.glob("../../catalog/*", { query: "?url", import: "default", eager: true });
const asset = name => media[name.replace("/lessons/", "../../catalog/")];
export const originals = lessons.map(item => ({
  ...item, thumbnail: asset(item.thumbnail), videoFile: asset(item.videoFile),
}));
