import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router as expoRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { uploadVideo, pollSession, fetchLatestSession, type CoachingOutput, type JumpSession } from '@/services/api';
import { useAuth } from './AuthContext';

const SEEN_INSTRUCTIONS_KEY = '@vertai_seen_record_instructions';

type CoachAnalysisContextType = {
  session: JumpSession | null;
  coaching: CoachingOutput | null;
  loading: boolean;
  initialLoading: boolean;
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
  initialLoading: true,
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
  const { session: authSession, loading: authLoading } = useAuth();
  const [session, setSession] = useState<JumpSession | null>(null);
  const [coaching, setCoaching] = useState<CoachingOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [showInstructions, setShowInstructions] = useState(false);
  const pendingAnalyzeRef = useRef(false);
  const hasFetchedRef = useRef(false);

  /** Load previous session data once auth is ready */
  useEffect(() => {
    // Wait for auth to finish loading
    if (authLoading) return;

    // No authenticated user — skip fetch, show first-time view
    if (!authSession) {
      setInitialLoading(false);
      return;
    }

    // Only fetch once
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;

    let cancelled = false;

    (async () => {
      try {
        const latest = await fetchLatestSession();
        if (cancelled) return;
        if (latest) {
          setSession(latest);
          setCoaching(latest.coaching ?? null);
        }
      } catch {
        // Silently fail — fallback to first-time view
      } finally {
        if (!cancelled) setInitialLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [authLoading, authSession]);

  /** Cancel a stuck analysis */
  const cancelAnalysis = useCallback(() => {
    setLoading(false);
    setLoadingMsg('');
  }, []);

  /** Core upload + poll logic — accepts a video URI from camera or library */
  const analyzeVideo = useCallback((videoUri: string) => {
    if (loading) return;

    setLoading(true);
    setLoadingMsg('Uploading video...');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    (async () => {
      let msgTimer: ReturnType<typeof setInterval> | null = null;
      try {
        const { session_id } = await uploadVideo(videoUri);
        setLoadingMsg('Detecting pose...');
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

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
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
        }, 5000);

        const completed = await pollSession(session_id);
        clearInterval(msgTimer);

        if (completed.status === 'failed') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          Alert.alert('Analysis Failed', 'The video could not be processed. Try recording again with better lighting.');
          setLoading(false);
          return;
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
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
    <CoachAnalysisContext.Provider value={{ session, coaching, loading, initialLoading, loadingMsg, showInstructions, startAnalysis, analyzeVideo, cancelAnalysis, handleInstructionsDone }}>
      {children}
    </CoachAnalysisContext.Provider>
  );
}
