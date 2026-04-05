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
  analyzeVideo: (uri: string) => void;
  cancelAnalysis: () => void;
  handleInstructionsDone: () => Promise<void>;
};

const CoachAnalysisContext = createContext<CoachAnalysisContextType>({
  session: null,
  coaching: null,
  loading: false,
  loadingMsg: '',
  showInstructions: false,
  startAnalysis: async () => {},
  analyzeVideo: () => {},
  cancelAnalysis: () => {},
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

  /** Cancel a stuck analysis */
  const cancelAnalysis = useCallback(() => {
    setLoading(false);
    setLoadingMsg('');
  }, []);

  /** Core upload + poll logic — accepts a video URI from camera or library */
  const analyzeVideo = useCallback((videoUri: string) => {
    if (loading) return;

    (async () => {
      let msgTimer: ReturnType<typeof setInterval> | null = null;
      try {
        setLoading(true);
        setLoadingMsg('Uploading video...');

        const { session_id } = await uploadVideo(videoUri);
        setLoadingMsg('Detecting pose...');

        // Poll with progressive status messages
        const statusMessages = [
          'Measuring joint angles...',
          'Calculating jump height...',
          'Generating coaching...',
        ];
        let msgIdx = 0;
        msgTimer = setInterval(() => {
          msgIdx++;
          if (msgIdx < statusMessages.length) {
            setLoadingMsg(statusMessages[msgIdx]);
          }
        }, 5000);

        const completed = await pollSession(session_id);
        clearInterval(msgTimer);

        if (completed.status === 'failed') {
          Alert.alert('Analysis Failed', 'The video could not be processed. Try recording again with better lighting.');
          setLoading(false);
          return;
        }

        setSession(completed);
        setCoaching(completed.coaching ?? null);
        setLoading(false);
      } catch (err: any) {
        if (msgTimer) clearInterval(msgTimer);
        setLoading(false);
        setLoadingMsg('');
        Alert.alert('Analysis Error', 'The analysis timed out or failed. Please try again.');
      }
    })();
  }, [loading]);

  /** Navigate to camera record screen (or show instructions first time) */
  const proceedToRecord = useCallback(() => {
    expoRouter.push('/record' as any);
  }, []);

  const startAnalysis = useCallback(async () => {
    if (loading) return;

    const seen = await AsyncStorage.getItem(SEEN_INSTRUCTIONS_KEY);
    if (!seen) {
      pendingAnalyzeRef.current = true;
      setShowInstructions(true);
      return;
    }
    proceedToRecord();
  }, [loading, proceedToRecord]);

  const handleInstructionsDone = useCallback(async () => {
    await AsyncStorage.setItem(SEEN_INSTRUCTIONS_KEY, 'true');
    setShowInstructions(false);
    if (pendingAnalyzeRef.current) {
      pendingAnalyzeRef.current = false;
      proceedToRecord();
    }
  }, [proceedToRecord]);

  return (
    <CoachAnalysisContext.Provider value={{ session, coaching, loading, loadingMsg, showInstructions, startAnalysis, analyzeVideo, cancelAnalysis, handleInstructionsDone }}>
      {children}
    </CoachAnalysisContext.Provider>
  );
}
