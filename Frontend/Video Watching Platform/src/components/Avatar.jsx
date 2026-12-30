import { useState } from "react";
import { UserRound } from "lucide-react";

export default function Avatar({ src, size = 36, alt = "" }) {
  const [broken, setBroken] = useState("");
  return <span className="profile-photo" style={{ width: size, height: size }}>
    {src && src !== broken ?
      <img src={src} alt={alt} onError={() => setBroken(src)} /> :
      <UserRound aria-hidden="true" size="68%" fill="currentColor" strokeWidth={1.5} />}
  </span>;
}
