import React, { createContext, useContext, useState, useRef, useCallback } from 'react';
import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router as expoRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { uploadVideo, pollSession, type CoachingOutput, type JumpSession } from '@/services/api';

const SEEN_INSTRUCTIONS_KEY = '@vertai_seen_record_instructions';

type CoachAnalysisContextType = {
  session: JumpSession | null;
  coaching: CoachingOutput | null;
  loading: boolean;
  loadingMsg: string;
  showInstructions: boolean;
  startAnalysis: () => Promise<void>;
  handleInstructionsDone: () => Promise<void>;
};

const CoachAnalysisContext = createContext<CoachAnalysisContextType>({
  session: null,
  coaching: null,
  loading: false,
  loadingMsg: '',
  showInstructions: false,
  startAnalysis: async () => {},
  handleInstructionsDone: async () => {},
});

export function useCoachAnalysis() {
  return useContext(CoachAnalysisContext);
}

export function CoachAnalysisProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<JumpSession | null>(null);
  const [coaching, setCoaching] = useState<CoachingOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [showInstructions, setShowInstructions] = useState(false);
  const pendingAnalyzeRef = useRef(false);

  const proceedToVideoPicker = useCallback(async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        if (!perm.canAskAgain) {
          Alert.alert(
            'Permission needed',
            'VertAI needs access to your photo library to select jump videos. Please enable it in Settings.',
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Open Settings', onPress: () => Linking.openSettings() },
            ]
          );
        } else {
          Alert.alert('Permission needed', 'Media library access is required to select a jump video.');
        }
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['videos'],
        quality: 0.8,
        videoMaxDuration: 15,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const videoUri = result.assets[0].uri;

      // Navigate to coach tab to show loading state
      expoRouter.navigate('/(tabs)/coach' as any);

      setLoading(true);
      setLoadingMsg('Uploading video...');

      const { session_id } = await uploadVideo(videoUri);
      setLoadingMsg('Analyzing jump mechanics...');

      const completed = await pollSession(session_id);

      if (completed.status === 'failed') {
        Alert.alert('Analysis Failed', 'The video could not be processed. Try recording again with better lighting.');
        setLoading(false);
        return;
      }

      setSession(completed);
      setCoaching(completed.coaching ?? null);
      setLoading(false);

      // Navigate to Home after analysis completes
      expoRouter.navigate('/(tabs)/index' as any);
    } catch (err: any) {
      setLoading(false);
      Alert.alert('Error', err.message || 'Something went wrong');
    }
  }, []);

  const startAnalysis = useCallback(async () => {
    if (loading) return;

    // Measurements are free for all users — no paywall gate here
    const seen = await AsyncStorage.getItem(SEEN_INSTRUCTIONS_KEY);
    if (!seen) {
      pendingAnalyzeRef.current = true;
      setShowInstructions(true);
      return;
    }
    proceedToVideoPicker();
  }, [loading, proceedToVideoPicker]);

  const handleInstructionsDone = useCallback(async () => {
    await AsyncStorage.setItem(SEEN_INSTRUCTIONS_KEY, 'true');
    setShowInstructions(false);
    if (pendingAnalyzeRef.current) {
      pendingAnalyzeRef.current = false;
      proceedToVideoPicker();
    }
  }, [proceedToVideoPicker]);

  return (
    <CoachAnalysisContext.Provider value={{ session, coaching, loading, loadingMsg, showInstructions, startAnalysis, handleInstructionsDone }}>
      {children}
    </CoachAnalysisContext.Provider>
  );
}
