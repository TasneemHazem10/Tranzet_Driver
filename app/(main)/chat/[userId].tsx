import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { messagesApi, type Message } from '../../../src/api/endpoints';
import { ApiError } from '../../../src/api/client';
import { useAuth } from '../../../src/store/auth';
import { colors, fonts, radius } from '../../../src/theme';
import { formatTime } from '../../../src/utils/format';
import { Text, directional } from '../../../src/i18n';

const CHAT_POLL_MS = 5000;

export default function Chat() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const { token, activeShipment } = useAuth();

  const id = Number(userId);
  const shipmentId = activeShipment?.customer.id === id ? activeShipment.id : null;

  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listRef = useRef<FlatList<Message>>(null);

  const load = useCallback(
    async (silent = false) => {
      if (!token || !Number.isFinite(id)) return;
      if (!silent) setLoading(true);

      try {
        const res = await messagesApi.list(token, id);
        setMessages(res.messages);
        setError(null);
      } catch (e) {
        if (!silent) setError(e instanceof ApiError ? e.message : 'تعذر تحميل المحادثة.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const poll = setInterval(() => void load(true), CHAT_POLL_MS);
    return () => clearInterval(poll);
  }, [load]);

  const send = useCallback(async () => {
    const body = text.trim();
    if (!token || !body || sending) return;

    setSending(true);
    setText('');

    // Optimistic bubble so the message appears instantly; the poll will
    // replace it with the server's copy on the next tick.
    const optimistic: Message = {
      id: Date.now(),
      body,
      is_from_driver: true,
      shipment_id: shipmentId,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimistic]);

    try {
      const res = await messagesApi.send(token, id, body, shipmentId);
      setMessages(prev => prev.map(m => (m.id === optimistic.id ? res.message : m)));
    } catch (e) {
      setMessages(prev => prev.filter(m => m.id !== optimistic.id));
      setText(body);
      setError(e instanceof ApiError ? e.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  }, [token, text, sending, id, shipmentId]);

  const customerName = activeShipment?.customer.id === id ? activeShipment.customer.name : null;

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-forward" size={22} color={colors.dark} />
        </Pressable>
        <View style={styles.avatarSmall}>
          <Text style={styles.avatarText}>{(customerName ?? '?').charAt(0)}</Text>
        </View>
        <Text style={styles.headerTitle}>{customerName ?? 'المحادثة'}</Text>
        <View style={{ flex: 1 }} />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}>
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.dark} size="large" />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={item => String(item.id)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            ListEmptyComponent={
              <View style={styles.empty}>
                <Ionicons name="chatbubbles-outline" size={44} color={colors.border} />
                <Text style={styles.emptyTitle}>ابدأ المحادثة</Text>
                <Text style={styles.emptyBody}>
                  أرسل رسالة للعميل لتأكيد مكان الاستلام أو أي تفاصيل عن الشحنة.
                </Text>
              </View>
            }
            renderItem={({ item }) => <Bubble message={item} />}
          />
        )}

        {!!error && (
          <Pressable style={styles.errorBox} onPress={() => setError(null)}>
            <Ionicons name="alert-circle" size={15} color={colors.red} />
            <Text style={styles.errorText}>{error}</Text>
          </Pressable>
        )}

        <View style={styles.inputRow}>
          <Pressable
            style={[styles.sendBtn, (!text.trim() || sending) && styles.sendBtnDisabled]}
            onPress={() => void send()}
            disabled={!text.trim() || sending}>
            <Ionicons name="send" size={20} color={colors.white} />
          </Pressable>
          <TextInput
            style={styles.input}
            placeholder="اكتب رسالة..."
            placeholderTextColor={colors.textLight}
            value={text}
            onChangeText={setText}
            onSubmitEditing={() => void send()}
            returnKeyType="send"
            textAlign="right"
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Bubble({ message }: { message: Message }) {
  const mine = message.is_from_driver;

  return (
    <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
      <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{message.body}</Text>
      <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>
        {formatTime(message.created_at)}
      </Text>
    </View>
  );
}

const styles = directional({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmall: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontFamily: fonts.bold, fontSize: 16 },
  headerTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.dark },
  listContent: { padding: 16, paddingBottom: 8, flexGrow: 1, justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '78%',
    padding: 12,
    borderRadius: radius.lg,
    marginBottom: 8,
  },
  bubbleMine: {
    backgroundColor: colors.dark,
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
  },
  bubbleTheirs: {
    backgroundColor: colors.white,
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
    borderWidth: 1,
    borderColor: colors.divider,
  },
  bubbleText: { fontFamily: fonts.medium, fontSize: 14, color: colors.dark, textAlign: 'right', lineHeight: 22 },
  bubbleTextMine: { color: colors.white },
  bubbleTime: {
    fontFamily: fonts.regular,
    fontSize: 10,
    color: colors.textLight,
    marginTop: 4,
    textAlign: 'right',
  },
  bubbleTimeMine: { color: 'rgba(255,255,255,0.6)' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.dark, marginTop: 12 },
  emptyBody: {
    fontFamily: fonts.medium,
    fontSize: 12.5,
    color: colors.textGray,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 21,
  },
  errorBox: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.red + '14',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.red + '33',
    padding: 10,
    marginHorizontal: 16,
    marginBottom: 8,
  },
  errorText: { flex: 1, fontFamily: fonts.medium, fontSize: 12.5, color: colors.red, textAlign: 'right' },
  inputRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    paddingHorizontal: 16,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.dark,
    textAlign: 'right',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.dark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.4 },
});
