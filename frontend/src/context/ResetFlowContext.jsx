import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { Outlet } from 'react-router-dom';

const ResetFlowContext = createContext(null);

export function ResetFlowLayout() {
  const [state, setState] = useState({ email: '', resetToken: null });

  const begin = useCallback((email) => setState({ email, resetToken: null }), []);
  const setToken = useCallback((resetToken) => setState((current) => ({ ...current, resetToken })), []);
  const clear = useCallback(() => setState({ email: '', resetToken: null }), []);

  const value = useMemo(() => ({ ...state, begin, setToken, clear }), [state, begin, setToken, clear]);

  return (
    <ResetFlowContext.Provider value={value}>
      <Outlet />
    </ResetFlowContext.Provider>
  );
}

export function useResetFlow() {
  const context = useContext(ResetFlowContext);
  if (!context) throw new Error('useResetFlow must be used inside <ResetFlowLayout>.');
  return context;
}