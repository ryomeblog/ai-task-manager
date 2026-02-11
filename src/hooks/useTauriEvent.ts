import { listen } from "@tauri-apps/api/event";
import { useEffect, useRef } from "react";
import type { TaskEvent } from "../types/task";

export function useTauriEvent(
  eventName: string,
  handler: (event: TaskEvent) => void,
) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    const unlisten = listen<TaskEvent>(eventName, (event) => {
      handlerRef.current(event.payload);
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, [eventName]);
}
