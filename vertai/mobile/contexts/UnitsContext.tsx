import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const UNITS_KEY = '@jumpkit_units';
const WEIGHT_UNITS_KEY = '@jumpkit_weight_units';

type Units = 'in' | 'cm';
type WeightUnits = 'lbs' | 'kg';

const LBS_PER_KG = 2.20462;

type UnitsContextValue = {
  units: Units;
  toggleUnits: () => void;
  formatInches: (inches: number) => string;
  weightUnits: WeightUnits;
  toggleWeightUnits: () => void;
  formatWeight: (lbs: number) => number;
  parseWeightInput: (value: number) => number;
  weightLabel: string;
};

const UnitsContext = createContext<UnitsContextValue>({
  units: 'in',
  toggleUnits: () => {},
  formatInches: (v) => `${v}"`,
  weightUnits: 'lbs',
  toggleWeightUnits: () => {},
  formatWeight: (v) => v,
  parseWeightInput: (v) => v,
  weightLabel: 'lbs',
});

export function useUnits() {
  return useContext(UnitsContext);
}

export function UnitsProvider({ children }: { children: ReactNode }) {
  const [units, setUnits] = useState<Units>('in');
  const [weightUnits, setWeightUnits] = useState<WeightUnits>('lbs');

  useEffect(() => {
    AsyncStorage.getItem(UNITS_KEY).then((saved) => {
      if (saved === 'cm' || saved === 'in') setUnits(saved);
    });
    AsyncStorage.getItem(WEIGHT_UNITS_KEY).then((saved) => {
      if (saved === 'lbs' || saved === 'kg') setWeightUnits(saved);
    });
  }, []);

  const toggleUnits = useCallback(async () => {
    const next: Units = units === 'in' ? 'cm' : 'in';
    setUnits(next);
    await AsyncStorage.setItem(UNITS_KEY, next);
  }, [units]);

  const toggleWeightUnits = useCallback(async () => {
    const next: WeightUnits = weightUnits === 'lbs' ? 'kg' : 'lbs';
    setWeightUnits(next);
    await AsyncStorage.setItem(WEIGHT_UNITS_KEY, next);
  }, [weightUnits]);

  const formatInches = useCallback(
    (inches: number): string => {
      if (units === 'cm') {
        return `${Math.round(inches * 2.54)}"`;
      }
      return `${inches}"`;
    },
    [units],
  );

  const formatWeight = useCallback(
    (lbs: number): number => {
      if (weightUnits === 'kg') {
        return Math.round((lbs / LBS_PER_KG) * 2) / 2;
      }
      return lbs;
    },
    [weightUnits],
  );

  const parseWeightInput = useCallback(
    (value: number): number => {
      if (weightUnits === 'kg') {
        return Math.round(value * LBS_PER_KG);
      }
      return value;
    },
    [weightUnits],
  );

  const weightLabel = weightUnits === 'kg' ? 'kg' : 'lbs';

  return (
    <UnitsContext.Provider value={{
      units, toggleUnits, formatInches,
      weightUnits, toggleWeightUnits, formatWeight, parseWeightInput, weightLabel,
    }}>
      {children}
    </UnitsContext.Provider>
  );
}
