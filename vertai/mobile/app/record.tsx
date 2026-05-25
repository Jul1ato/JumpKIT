import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  StatusBar,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import { colors, fonts, radii } from '@/constants/theme';
import { useCoachAnalysis } from '@/contexts/CoachAnalysisContext';
import type { WorkoutContext } from '@/services/api';

const MAX_DURATION = 15;

// ---------- Icons ----------

function CloseIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round">
      <Path d="M18 6L6 18M6 6l12 12" />
    </Svg>
  );
}

function FlipIcon() {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M16 3h5v5" />
      <Path d="M4 20L21 3" />
      <Path d="M21 16v5h-5" />
      <Path d="M15 15l6 6" />
      <Path d="M4 4l5 5" />
    </Svg>
  );
}

function UploadIcon() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
      <Path d="M17 8l-5-5-5 5" />
      <Path d="M12 3v12" />
    </Svg>
  );
}

// ---------- Main Screen ----------

export default function RecordScreen() {
  const insets = useSafeAreaInsets();
  const { analyzeVideo } = useCoachAnalysis();
  const cameraRef = useRef<CameraView>(null);

  // Route params: present when launched from a scheduled training day in
  // session.tsx. Absent (or source='coach') for Coach-tab recordings.
  const params = useLocalSearchParams<{
    source?: 'coach' | 'workout';
    program_id?: string;
    week?: string;
    day?: string;
    purpose?: WorkoutContext['purpose'];
  }>();

  const source: 'coach' | 'workout' = params.source === 'workout' ? 'workout' : 'coach';

  const workoutContext = useMemo<WorkoutContext | undefined>(() => {
    if (source !== 'workout') return undefined;
    if (!params.program_id || !params.week || !params.day || !params.purpose) return undefined;
    const weekNum = Number(params.week);
    if (!Number.isFinite(weekNum)) return undefined;
    return {
      program_id: params.program_id,
      week: weekNum,
      day: params.day,
      purpose: params.purpose,
    };
  }, [source, params.program_id, params.week, params.day, params.purpose]);

  /**
   * Where should the user land after kicking off analysis?
   * - coach: default Coach tab (identical to pre-change behaviour)
   * - workout: back to session.tsx so it can surface the pending jump
   *   and wait for the analysis to complete.
   */
  const afterAnalyze = useCallback(() => {
    if (source === 'workout' && params.week && params.day) {
      router.replace({
        pathname: '/session',
        params: {
          week: params.week,
          day: params.day,
          jumpPending: '1',
        },
      } as any);
      return;
    }
    router.replace('/(tabs)/coach' as any);
  }, [source, params.week, params.day]);

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Permission handling
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  // Timer
  useEffect(() => {
    if (recording) {
      setElapsed(0);
      timerRef.current = setInterval(() => {
        setElapsed((prev) => {
          if (prev >= MAX_DURATION - 1) {
            stopRecording();
            return MAX_DURATION;
          }
          return prev + 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [recording]);

  const startRecording = useCallback(async () => {
    if (!cameraRef.current || recording) return;
    setRecording(true);
    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: MAX_DURATION });
      setRecording(false);
      if (video?.uri) {
        analyzeVideo(video.uri, workoutContext);
        afterAnalyze();
      }
    } catch {
      setRecording(false);
    }
  }, [recording, analyzeVideo, workoutContext, afterAnalyze]);

  const stopRecording = useCallback(() => {
    if (cameraRef.current && recording) {
      cameraRef.current.stopRecording();
    }
  }, [recording]);

  const handleRecord = useCallback(() => {
    if (recording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [recording, startRecording, stopRecording]);

  const handleUpload = useCallback(async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      if (!perm.canAskAgain) {
        Alert.alert(
          'Permission needed',
          'JumpKit needs access to your photo library. Please enable it in Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        );
      }
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 0.8,
      videoMaxDuration: 15,
    });

    if (result.canceled || !result.assets?.[0]) return;
    analyzeVideo(result.assets[0].uri, workoutContext);
    afterAnalyze();
  }, [analyzeVideo, workoutContext, afterAnalyze]);

  const flipCamera = useCallback(() => {
    setFacing((f) => (f === 'back' ? 'front' : 'back'));
  }, []);

  const formatTime = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Permission denied state
  if (permission && !permission.granted) {
    return (
      <View style={[styles.screen, styles.permissionScreen]}>
        <StatusBar barStyle="light-content" />
        <Text style={styles.permTitle}>Camera Access Required</Text>
        <Text style={styles.permDesc}>
          JumpKit needs camera access to record your jump for analysis.
        </Text>
        <Pressable
          style={styles.permBtn}
          onPress={() => {
            if (permission.canAskAgain) {
              requestPermission();
            } else {
              Linking.openSettings();
            }
          }}
        >
          <Text style={styles.permBtnText}>
            {permission.canAskAgain ? 'Grant Access' : 'Open Settings'}
          </Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={styles.permBack}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  // Loading permission
  if (!permission) {
    return <View style={styles.screen}><StatusBar barStyle="light-content" /></View>;
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />

      {/* Camera */}
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        mode="video"
      />

      {/* Dark overlay for better UI contrast */}
      <View style={styles.overlay} pointerEvents="none" />

      {/* Recording indicator */}
      {recording && (
        <View style={[styles.recBadge, { top: insets.top + 12 }]}>
          <View style={styles.recDot} />
          <Text style={styles.recText}>REC</Text>
          <Text style={styles.recTimer}>{formatTime(elapsed)}</Text>
        </View>
      )}

      {/* Top bar */}
      {!recording && (
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Pressable onPress={() => router.back()} hitSlop={16} style={styles.topBtn}>
            <CloseIcon />
          </Pressable>

          <View style={styles.tipBadge}>
            <Text style={styles.tipText}>Film from the side, full body in frame</Text>
          </View>

          <Pressable onPress={flipCamera} hitSlop={16} style={styles.topBtn}>
            <FlipIcon />
          </Pressable>
        </View>
      )}

      {/* Framing guide */}
      {!recording && (
        <View style={styles.framingGuide} pointerEvents="none">
          <View style={styles.framingRect}>
            {/* Corner brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
          </View>
          <Text style={styles.framingLabel}>Position full body here</Text>
        </View>
      )}

      {/* Bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 20) + 8 }]}>
        {/* Upload button */}
        <Pressable onPress={handleUpload} style={styles.sideBtn} disabled={recording}>
          {!recording && (
            <>
              <UploadIcon />
              <Text style={styles.sideBtnText}>Upload</Text>
            </>
          )}
        </Pressable>

        {/* Record button */}
        <Pressable onPress={handleRecord} style={styles.recordBtnOuter}>
          <View style={[styles.recordBtnInner, recording && styles.recordBtnRecording]}>
            {recording ? (
              <View style={styles.stopSquare} />
            ) : (
              <View style={styles.recordDot} />
            )}
          </View>
        </Pressable>

        {/* Timer / Max duration */}
        <View style={styles.sideBtn}>
          {recording ? (
            <Text style={styles.timerText}>{formatTime(elapsed)}</Text>
          ) : (
            <Text style={styles.maxText}>Max {MAX_DURATION}s</Text>
          )}
        </View>
      </View>
    </View>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },

  // Permission
  permissionScreen: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  permTitle: {
    fontFamily: fonts.display700,
    fontSize: 22,
    color: '#fff',
    textAlign: 'center',
    marginBottom: 12,
  },
  permDesc: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  permBtn: {
    backgroundColor: colors.apex,
    borderRadius: radii.lg,
    paddingVertical: 14,
    paddingHorizontal: 32,
  },
  permBtnText: {
    fontFamily: fonts.display700,
    fontSize: 15,
    color: '#fff',
  },
  permBack: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },

  // Top bar
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  topBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipBadge: {
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
    maxWidth: '60%',
  },
  tipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
  },

  // Recording indicator
  recBadge: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,30,30,0.85)',
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 7,
    gap: 8,
  },
  recDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#fff',
  },
  recText: {
    fontFamily: fonts.data,
    fontSize: 12,
    letterSpacing: 2,
    color: '#fff',
  },
  recTimer: {
    fontFamily: fonts.data,
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },

  // Framing guide
  framingGuide: {
    position: 'absolute',
    top: '15%',
    bottom: '25%',
    left: '20%',
    right: '20%',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  framingRect: {
    flex: 1,
    width: '100%',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    borderStyle: 'dashed',
    borderRadius: 12,
  },
  framingLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 2,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    marginTop: 10,
  },
  corner: {
    position: 'absolute',
    width: 20,
    height: 20,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  cornerTL: { top: -1, left: -1, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderTopLeftRadius: 6 },
  cornerTR: { top: -1, right: -1, borderTopWidth: 2.5, borderRightWidth: 2.5, borderTopRightRadius: 6 },
  cornerBL: { bottom: -1, left: -1, borderBottomWidth: 2.5, borderLeftWidth: 2.5, borderBottomLeftRadius: 6 },
  cornerBR: { bottom: -1, right: -1, borderBottomWidth: 2.5, borderRightWidth: 2.5, borderBottomRightRadius: 6 },

  // Bottom bar
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  sideBtn: {
    width: 60,
    alignItems: 'center',
    gap: 4,
  },
  sideBtnText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'uppercase',
  },

  // Record button
  recordBtnOuter: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  recordBtnInner: {
    width: '100%',
    height: '100%',
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordBtnRecording: {
    backgroundColor: 'transparent',
  },
  recordDot: {
    width: '100%',
    height: '100%',
    borderRadius: 36,
    backgroundColor: '#FF3B30',
  },
  stopSquare: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#FF3B30',
  },

  timerText: {
    fontFamily: fonts.data,
    fontSize: 18,
    color: '#fff',
  },
  maxText: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
  },
});
