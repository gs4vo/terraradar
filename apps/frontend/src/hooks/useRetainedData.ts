import { useEffect, useRef } from "react";

/**
 * Keeps the last successful collection visible while a query for a new map
 * area is pending or temporarily unavailable.
 */
export function useRetainedData<T>(data: T[] | undefined): T[] {
  const retained = useRef<T[]>([]);

  useEffect(() => {
    if (data !== undefined) {
      retained.current = data;
    }
  }, [data]);

  // The ref is a render snapshot: it prevents a transient undefined query
  // result from clearing an already-rendered map layer.
  // eslint-disable-next-line react-hooks/refs
  return data ?? retained.current;
}
