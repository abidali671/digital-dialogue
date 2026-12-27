"use client";

import { useState } from "react";
import Image from "next/image";

type Props = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Displayed width per breakpoint, so the browser picks the smallest file that fits. */
  sizes: string;
  className?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
};

/** Cover photo with a text fallback when the file fails to load. */
export default function CoverImage({
  src,
  alt,
  width,
  height,
  sizes,
  className,
  loading = "eager",
  fetchPriority,
}: Props) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span className="grid h-full w-full place-items-center bg-mist-soft px-3 text-center text-[14px] font-semibold text-mute">
        Image unavailable
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      loading={loading}
      fetchPriority={fetchPriority}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
