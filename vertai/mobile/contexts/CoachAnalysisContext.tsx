import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router as expoRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { uploadVideo, pollSession, fetchLatestSession, type CoachingOutput, type JumpSession, type WorkoutContext } from '@/services/api';
import { useAuth } from './AuthContext';
import { maybeRequestReview } from '@/utils/reviewPrompt';

/** Where did the current analysis originate from? Drives the "Back to workout" CTA on Coach tab. */
export type AnalysisSource = 'coach' | 'workout';

const SEEN_INSTRUCTIONS_KEY = '@jumpkit_seen_record_instructions';

export type AnalysisError = {
  title: string;
  message: string;
  hint?: string;
  canRetry: boolean;
};

type CoachAnalysisContextType = {
  session: JumpSession | null;
  coaching: CoachingOutput | null;
  loading: boolean;
  initialLoading: boolean;
  loadingMsg: string;
  loadingStepIdx: number;
  error: AnalysisError | null;
  showInstructions: boolean;
  /**
   * Origin of the most recent analysis. 'coach' = casual Coach-tab jump.
   * 'workout' = launched from a scheduled test day inside session.tsx.
   * Drives where the user is returned post-analysis and whether session.tsx
   * picks up the finished result.
   */
  lastAnalysisSource: AnalysisSource;
  /** Context forwarded from session.tsx when launched from a workout. */
  lastWorkoutContext: WorkoutContext | null;
  startAnalysis: () => Promise<void>;
  analyzeVideo: (uri: string, context?: WorkoutContext) => void;
  cancelAnalysis: () => void;
  retryAnalysis: () => void;
  dismissError: () => void;
  handleInstructionsDone: () => Promise<void>;
};

const CoachAnalysisContext = createContext<CoachAnalysisContextType>({
  session: null,
  coaching: null,
  loading: false,
  initialLoading: true,
  loadingMsg: '',
  loadingStepIdx: 0,
  error: null,
  showInstructions: false,
  lastAnalysisSource: 'coach',
  lastWorkoutContext: null,
  startAnalysis: async () => {},
  analyzeVideo: () => {},
  cancelAnalysis: () => {},
  retryAnalysis: () => {},
  dismissError: () => {},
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
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<AnalysisError | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [lastAnalysisSource, setLastAnalysisSource] = useState<AnalysisSource>('coach');
  const [lastWorkoutContext, setLastWorkoutContext] = useState<WorkoutContext | null>(null);
  const pendingAnalyzeRef = useRef(false);
  const hasFetchedRef = useRef(false);
  const lastVideoUriRef = useRef<string | null>(null);
  const lastContextRef = useRef<WorkoutContext | null>(null);
  const cancelledRef = useRef(false);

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
    cancelledRef.current = true;
    setLoading(false);
    setLoadingMsg('');
    setLoadingStepIdx(0);
  }, []);

  const dismissError = useCallback(() => {
    setError(null);
  }, []);

  /** Core upload + poll logic — accepts a video URI from camera or library.
   *
   * When `context` is provided, the jump is flagged as a scheduled test day
   * (baseline/mid_check/final), the backend applies any coaching-emitted
   * `program_deltas` to future weeks of the athlete's program, and
   * `lastAnalysisSource` flips to 'workout' so the UI can route the user back
   * to session.tsx once processing finishes.
   */
  const analyzeVideo = useCallback((videoUri: string, context?: WorkoutContext) => {
    if (loading) return;

    lastVideoUriRef.current = videoUri;
    lastContextRef.current = context ?? null;
    setLastAnalysisSource(context ? 'workout' : 'coach');
    setLastWorkoutContext(context ?? null);
    cancelledRef.current = false;
    setError(null);
    setLoading(true);
    setLoadingMsg('Uploading video…');
    setLoadingStepIdx(0);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});

    (async () => {
      let msgTimer: ReturnType<typeof setInterval> | null = null;
      try {
        const { session_id } = await uploadVideo(videoUri, context);
        if (cancelledRef.current) return;
        setLoadingMsg('Detecting pose…');
        setLoadingStepIdx(1);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

        // Poll with progressive status messages
        const statusMessages = [
          { msg: 'Measuring joint angles…', idx: 2 },
          { msg: 'Calculating jump height…', idx: 3 },
          { msg: 'Generating coaching…', idx: 4 },
        ];
        let msgIdx = 0;
        msgTimer = setInterval(() => {
          if (msgIdx < statusMessages.length) {
            const { msg, idx } = statusMessages[msgIdx];
            setLoadingMsg(msg);
            setLoadingStepIdx(idx);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            msgIdx++;
          }
        }, 5000);

        const completed = await pollSession(session_id);
        if (msgTimer) clearInterval(msgTimer);
        if (cancelledRef.current) return;

        if (completed.status === 'failed') {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
          setLoading(false);
          setLoadingMsg('');
          setLoadingStepIdx(0);
          setError({
            title: "We couldn't analyze that jump",
            message: "The AI couldn't detect a clean jump in your video.",
            hint: 'Try recording in brighter light, keep your full body in frame, and make sure the camera stays still.',
            canRetry: true,
          });
          return;
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        setSession(completed);
        setCoaching(completed.coaching ?? null);
        setLoading(false);
        setLoadingMsg('');
        setLoadingStepIdx(0);

        // Trigger review prompt after the user's first successful analysis from the Coach tab.
        // Skipped for workout test days (separate emotional flow) and bad-grade results.
        if (!context) {
          const score = (completed.coaching as any)?.form_score ?? (completed.coaching as any)?.score ?? null;
          const grade = (completed.coaching as any)?.form_grade ?? (completed.coaching as any)?.grade ?? null;
          const okScore = score == null || score >= 60;
          const okGrade = grade == null || (typeof grade === 'string' && !grade.toUpperCase().startsWith('F'));
          if (okScore && okGrade) {
            setTimeout(() => { maybeRequestReview('first-analysis'); }, 2500);
          }
        }
      } catch (err: any) {
        if (msgTimer) clearInterval(msgTimer);
        if (cancelledRef.current) return;
        setLoading(false);
        setLoadingMsg('');
        setLoadingStepIdx(0);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

        const errMsg = String(err?.message ?? err ?? '').toLowerCase();
        const isNetwork = errMsg.includes('network') || errMsg.includes('fetch') || errMsg.includes('timeout') || errMsg.includes('timed out');
        setError({
          title: isNetwork ? 'Connection lost' : 'Something went wrong',
          message: isNetwork
            ? "We couldn't reach the server to finish analyzing your jump."
            : 'The analysis ran into an unexpected error.',
          hint: isNetwork
            ? 'Check your internet connection and try again.'
            : 'Your video is safe — just tap retry to analyze it again.',
          canRetry: true,
        });
      }
    })();
  }, [loading]);

  const retryAnalysis = useCallback(() => {
    const uri = lastVideoUriRef.current;
    const ctx = lastContextRef.current ?? undefined;
    setError(null);
    if (uri) {
      analyzeVideo(uri, ctx);
    }
  }, [analyzeVideo]);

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
    <CoachAnalysisContext.Provider
      value={{
        session,
        coaching,
        loading,
        initialLoading,
        loadingMsg,
        loadingStepIdx,
        error,
        showInstructions,
        lastAnalysisSource,
        lastWorkoutContext,
        startAnalysis,
        analyzeVideo,
        cancelAnalysis,
        retryAnalysis,
        dismissError,
        handleInstructionsDone,
      }}
    >
      {children}
    </CoachAnalysisContext.Provider>
  );
}
