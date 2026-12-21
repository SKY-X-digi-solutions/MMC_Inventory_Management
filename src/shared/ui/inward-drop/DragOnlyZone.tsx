"use client";
import { useEffect, useRef } from "react";
import { mountDrop, type Options } from "./drop.js";
export { postTo } from "./drop.js";

export default function DragOnlyZone(
  props: Options & { className?: string; children: import("react").ReactNode },
) {
  const host = useRef<HTMLDivElement>(null);
  const current = useRef(props);
  useEffect(() => {
    current.current = props;
  }, [props]);
  useEffect(() => {
    if (!host.current) return;
    return mountDrop(host.current, {
      upload: (...args) => current.current.upload(...args),
      onComplete: (file) => current.current.onComplete?.(file),
      onError: (error) => current.current.onError?.(error),
    });
  }, []);
  return (
    <div
      ref={host}
      style={{ position: "relative" }}
      className={props.className}
    >
      {props.children}
    </div>
  );
}
