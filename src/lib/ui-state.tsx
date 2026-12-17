import { createContext, useContext } from 'react';

export type UI = { showSplash: () => void; showSummary: (sessionId: string) => void };
export const UIContext = createContext<UI>({ showSplash: () => {}, showSummary: () => {} });
export const useUI = () => useContext(UIContext);
