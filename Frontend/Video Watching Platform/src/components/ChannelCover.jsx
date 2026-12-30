import { useState } from "react";

export default function ChannelCover({ owner }) {
  const [failed, setFailed] = useState("");
  if (!owner.coverImage) return <div className="cover-frame rounded-xl" aria-hidden="true" />;
  return <div className="cover-frame overflow-hidden rounded-xl">
    {failed === owner.coverImage ?
      <span>Cover image unavailable</span> :
      <img className="cover-photo" alt={owner.fullname + " channel cover"}
        src={owner.coverImage} onError={() => setFailed(owner.coverImage)} />}
  </div>;
}
