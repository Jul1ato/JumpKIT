import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Line } from 'react-native-svg';
import Markdown from 'react-native-markdown-display';
import { colors, fonts, spacing, radii } from '@/constants/theme';
import { sendChatMessage, ChatMessage } from '@/services/api';
import { saveChatHistory, getChatHistory } from '@/services/storage';
import { CoachIcon } from '@/app/(tabs)/_layout';



interface ChatModalProps {
  visible: boolean;
  onClose: () => void;
}

const QUICK_REPLIES = [
  "How's my program going?",
  "Tips for improving my vertical",
  "What should I focus on this week?",
  "How do I recover faster?",
];

export default function ChatModal({ visible, onClose }: ChatModalProps) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  // Load chat history on mount
  useEffect(() => {
    if (visible) {
      getChatHistory().then((history) => {
        setMessages(history as ChatMessage[]);
      });
    }
  }, [visible]);

  const handleSend = useCallback(async (text?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText || isLoading) return;

    setInputText('');
    Keyboard.dismiss();

    const userMessage: ChatMessage = { role: 'user', content: messageText };
    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    setIsLoading(true);

    try {
      // Send last 10 messages as context
      const history = updatedMessages.slice(-10);
      const response = await sendChatMessage(messageText, history.slice(0, -1));

      const assistantMessage: ChatMessage = { role: 'assistant', content: response.reply };
      const finalMessages = [...updatedMessages, assistantMessage];
      setMessages(finalMessages);
      await saveChatHistory(finalMessages);
    } catch (err: any) {
      const isRateLimit = err?.message === "RATE_LIMIT";
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: isRateLimit
          ? "You've hit your daily message limit on the free trial. Upgrade to Pro for unlimited coaching!"
          : "Sorry, I couldn't process that right now. Please try again.",
      };
      const finalMessages = [...updatedMessages, errorMessage];
      setMessages(finalMessages);
    } finally {
      setIsLoading(false);
    }
  }, [inputText, isLoading, messages]);

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user';
    return (
      <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.assistantBubble]}>
        {!isUser && (
          <View style={styles.coachBadge}>
            <CoachIcon color={colors.apex} size={14} />
          </View>
        )}
        {isUser ? (
          <Text style={[styles.messageText, styles.userText]}>{item.content}</Text>
        ) : (
          <Markdown style={markdownStyles}>{item.content}</Markdown>
        )}
      </View>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <View style={styles.emptyIconWrap}>
        <CoachIcon color={colors.apex} size={32} />
      </View>
      <Text style={styles.emptyTitle}>Ask your AI Coach</Text>
      <Text style={styles.emptySubtitle}>
        I know your program, stats, and goals. Ask me anything about your training.
      </Text>
      <View style={styles.quickReplies}>
        {QUICK_REPLIES.map((text) => (
          <Pressable
            key={text}
            style={styles.quickReplyChip}
            onPress={() => handleSend(text)}
          >
            <Text style={styles.quickReplyText}>{text}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={[styles.safe, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right }]}>
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          {/* Header */}
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.backBtn}>
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Line x1={19} y1={12} x2={5} y2={12} />
                <Path d="M12 19l-7-7 7-7" />
              </Svg>
            </Pressable>
            <Text style={styles.headerTitle}>AI Coach</Text>
            <View style={styles.headerSpacer} />
          </View>

          {messages.length === 0 && !isLoading ? (
            renderEmptyState()
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={(_, i) => String(i)}
              contentContainerStyle={styles.messageList}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
              onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
            />
          )}

          {/* Typing indicator */}
          {isLoading && (
            <View style={styles.typingWrap}>
              <View style={styles.coachBadge}>
                <Text style={styles.coachBadgeText}>AI</Text>
              </View>
              <ActivityIndicator size="small" color={colors.apex} />
              <Text style={styles.typingText}>Thinking...</Text>
            </View>
          )}

          {/* Input */}
          <View style={styles.inputBar}>
            <TextInput
              style={styles.input}
              placeholder="Ask your coach..."
              placeholderTextColor={colors.ink3}
              value={inputText}
              onChangeText={setInputText}
              multiline
              maxLength={500}
              editable={!isLoading}
              onSubmitEditing={() => handleSend()}
              returnKeyType="send"
              blurOnSubmit
            />
            <Pressable
              style={[styles.sendBtn, (!inputText.trim() || isLoading) && styles.sendBtnDisabled]}
              onPress={() => handleSend()}
              disabled={!inputText.trim() || isLoading}
            >
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#FFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <Line x1={22} y1={2} x2={11} y2={13} />
                <Path d="M22 2L15 22 11 13 2 9z" />
              </Svg>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    marginLeft: -4,
  },
  headerTitle: {
    flex: 1,
    fontFamily: fonts.displaySemiBold,
    fontSize: 18,
    color: colors.ink,
  },
  headerSpacer: {
    width: 36,
  },

  // Messages
  messageList: {
    padding: spacing.md,
    paddingBottom: spacing.sm,
  },
  messageBubble: {
    maxWidth: '82%',
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.lg,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.signal,
    borderBottomRightRadius: 4,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  messageText: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  userText: {
    color: colors.white,
  },
  assistantText: {
    color: colors.ink,
  },
  coachBadge: {
    backgroundColor: colors.apexLight,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },

  // Typing indicator
  typingWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  typingText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
  },

  // Empty state
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.apexLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
    color: colors.ink,
    marginBottom: spacing.xs,
  },
  emptySubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.lg,
  },
  quickReplies: {
    gap: spacing.sm,
    width: '100%',
  },
  quickReplyChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickReplyText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.bg,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.apex,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: colors.ink3,
    opacity: 0.5,
  },
});

// Markdown rendering styles for assistant messages — keyed to react-native-markdown-display.
const markdownStyles = StyleSheet.create({
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
  paragraph: {
    marginTop: 0,
    marginBottom: 6,
  },
  strong: {
    fontFamily: fonts.bodySemiBold,
  },
  em: {
    fontStyle: 'italic',
  },
  heading1: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 18,
    lineHeight: 24,
    marginTop: 4,
    marginBottom: 4,
    color: colors.ink,
  },
  heading2: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
    lineHeight: 22,
    marginTop: 4,
    marginBottom: 4,
    color: colors.ink,
  },
  heading3: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 4,
    marginBottom: 2,
    color: colors.ink,
  },
  bullet_list: {
    marginVertical: 2,
  },
  ordered_list: {
    marginVertical: 2,
  },
  list_item: {
    flexDirection: 'row',
    marginVertical: 1,
  },
  bullet_list_icon: {
    color: colors.ink2,
    marginRight: 6,
    lineHeight: 22,
  },
  ordered_list_icon: {
    color: colors.ink2,
    marginRight: 6,
    lineHeight: 22,
  },
  code_inline: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
    backgroundColor: colors.bg,
    paddingHorizontal: 4,
    borderRadius: 4,
    color: colors.ink,
  },
  code_block: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
    backgroundColor: colors.bg,
    padding: 8,
    borderRadius: 6,
    color: colors.ink,
  },
  fence: {
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
    fontSize: 13,
    backgroundColor: colors.bg,
    padding: 8,
    borderRadius: 6,
    color: colors.ink,
  },
  blockquote: {
    backgroundColor: colors.bg,
    borderLeftWidth: 3,
    borderLeftColor: colors.apex,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginVertical: 4,
  },
  link: {
    color: colors.signal,
    textDecorationLine: 'underline',
  },
  hr: {
    backgroundColor: colors.border,
    height: 1,
    marginVertical: 6,
  },
});
