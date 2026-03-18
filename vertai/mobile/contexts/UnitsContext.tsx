import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UNITS_KEY = '@vertai_units';

type Units = 'in' | 'cm';

type UnitsContextValue = {
  units: Units;
  toggleUnits: () => void;
  formatInches: (inches: number) => string;
};

const UnitsContext = createContext<UnitsContextValue>({
  units: 'in',
  toggleUnits: () => {},
  formatInches: (v) => `${v}"`,
});

export function useUnits() {
  return useContext(UnitsContext);
}

export function UnitsProvider({ children }: { children: ReactNode }) {
  const [units, setUnits] = useState<Units>('in');

  useEffect(() => {
    AsyncStorage.getItem(UNITS_KEY).then((saved) => {
      if (saved === 'cm' || saved === 'in') setUnits(saved);
    });
  }, []);

  const toggleUnits = useCallback(async () => {
    const next: Units = units === 'in' ? 'cm' : 'in';
    setUnits(next);
    await AsyncStorage.setItem(UNITS_KEY, next);
  }, [units]);

  const formatInches = useCallback(
    (inches: number): string => {
      if (units === 'cm') {
        return `${Math.round(inches * 2.54)}"`;
      }
      return `${inches}"`;
    },
    [units],
  );

  return (
    <UnitsContext.Provider value={{ units, toggleUnits, formatInches }}>
      {children}
    </UnitsContext.Provider>
  );
}
