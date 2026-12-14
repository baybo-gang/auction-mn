import React, { createContext, useContext, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { themes } from '../constants/theme';
import { translate } from '../utils/i18n';

const UiContext = createContext(null);

export function UiProvider({ children }) {
  const [modeChoice, setModeChoice] = useState('system');
  const [language, setLanguage] = useState('mn');
  const systemScheme = useColorScheme();
  const mode = modeChoice === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : modeChoice;

  React.useEffect(() => {
    AsyncStorage.getItem('appearance_mode').then(saved => {
      if (['light', 'dark', 'system'].includes(saved)) setModeChoice(saved);
    }).catch(() => {});
  }, []);

  const setThemeMode = nextMode => {
    if (!['light', 'dark', 'system'].includes(nextMode)) return;
    setModeChoice(nextMode);
    AsyncStorage.setItem('appearance_mode', nextMode).catch(() => {});
  };

  const value = useMemo(() => {
    const colors = themes[mode];

    return {
      mode,
      modeChoice,
      isDark: mode === 'dark',
      colors,
      language,
      setLanguage,
      setThemeMode,
      toggleTheme: () => setThemeMode(mode === 'light' ? 'dark' : 'light'),
      toggleLanguage: () => setLanguage(current => (current === 'mn' ? 'en' : 'mn')),
      t: (key, params) => translate(language, key, params),
    };
  }, [language, mode, modeChoice]);

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const context = useContext(UiContext);

  if (!context) {
    throw new Error('useUi must be used within UiProvider');
  }

  return context;
}
