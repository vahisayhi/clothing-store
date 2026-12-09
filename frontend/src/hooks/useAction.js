import { useCallback, useRef, useState } from 'react';

export default function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(async (task) => {
    if (lock.current) return { skipped: true };
    lock.current = true;
    setBusy(true);
    try {
      return { value: await task() };
    } catch (error) {
      return { error };
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);

  return { run, busy };
}