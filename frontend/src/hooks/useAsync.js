import { useEffect, useState } from 'react';
import { isCanceled } from '../services/api.js';

export default function useAsync(fn, deps = []) {
  const key = JSON.stringify(deps);
  const [state, setState] = useState({ data: null, error: null, loading: true, key });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState((previous) => ({ ...previous, loading: true, error: null, key }));
    fn(controller.signal)
      .then((data) => setState({ data, error: null, loading: false, key }))
      .catch((error) => {
        if (!isCanceled(error)) setState({ data: null, error, loading: false, key });
      });
    return () => controller.abort();
  }, [...deps, attempt]);

  const stale = state.key !== key;

  return {
    data: state.data,
    error: stale ? null : state.error,
    loading: stale ? true : state.loading,
    reload: () => setAttempt((n) => n + 1),
  };
}