import { ImageOff } from "lucide-react";
import { useEffect, useState } from "react";

import { api } from "../lib/api";

interface Props {
  kind: "event" | "face";
  id: number;
  alt: string;
  className?: string;
}

export function AuthImage({ kind, id, alt, className }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setUrl(null);

    const fetcher = kind === "event" ? api.eventPhoto : api.facePhoto;
    fetcher(id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [kind, id]);

  if (failed) {
    return (
      <div
        className={className}
        role="img"
        aria-label={`${alt} — image unavailable`}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--raised)",
        }}
      >
        <ImageOff className="h-6 w-6 text-subtle" aria-hidden="true" />
      </div>
    );
  }

  if (!url) {
    return <div className={className} aria-hidden="true" style={{ background: "var(--raised)" }} />;
  }

  return <img src={url} alt={alt} className={className} loading="lazy" />;
}
