import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/client.js';

// Loads data when the component mounts or when `deps` change.
// Returns { data, loading, error, reload, setData } so pages can show loading/error/empty states.
export default function useApi(requestFn, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: '' });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    requestFn()
      .then((res) => !cancelled && setState({ data: res.data, loading: false, error: '' }))
      .catch((err) => !cancelled && setState({ data: null, loading: false, error: getErrorMessage(err) }));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const setData = useCallback((data) => setState((s) => ({ ...s, data })), []);
  return { ...state, reload, setData };
}
