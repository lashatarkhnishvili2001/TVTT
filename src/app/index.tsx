import { useVideoPlayer, VideoView } from "expo-video";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Animated,
    FlatList,
    Image,
    ListRenderItemInfo,
    Pressable,
    SafeAreaView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

// ─── Types ────────────────────────────────────────────────────────────────────

type ApiChannel = {
  id: string;
  saxeli: string;
  streamlink: string;
  logo: string;
  status: string;
};

type ApiResponse = {
  success: boolean;
  data: ApiChannel[];
};

type Channel = {
  id: string;
  name: string;
  url: string;
  logo: string;
};

type AppState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "empty" }
  | { kind: "ready"; channels: Channel[] };

// ─── Theme ────────────────────────────────────────────────────────────────────

const DARK = {
  bg: "#06080F",
  surface: "#0E1118",
  surfaceActive: "#0D1F3C",
  border: "#181E2E",
  borderActive: "#2A7FFF",
  text: "#EEF1F8",
  textMuted: "#6B7A99",
  textDim: "#2E3850",
  accent: "#2A7FFF",
  logoBg: "#141928",
  logoText: "#CBD2E0",
  statusBg: "#06080F",
  statusBar: "light-content" as const,
};

const LIGHT = {
  bg: "#EEF2FA",
  surface: "#FFFFFF",
  surfaceActive: "#DDE8FF",
  border: "#D0DAF0",
  borderActive: "#1A6FEF",
  text: "#0D1120",
  textMuted: "#4A5568",
  textDim: "#9AA5B8",
  accent: "#1A6FEF",
  logoBg: "#E2EAFF",
  logoText: "#3A4A6B",
  statusBg: "#EEF2FA",
  statusBar: "dark-content" as const,
};

type Theme = typeof DARK;

// ─── Constants ────────────────────────────────────────────────────────────────

const API_URL = process.env.EXPO_PUBLIC_TV_API ?? "";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseChannels(data: ApiChannel[]): Channel[] {
  return data
    .filter((item) => item.status === "1")
    .map((item) => ({
      id: item.id,
      name: item.saxeli ?? "",
      url: item.streamlink ?? "",
      logo: item.logo ?? "",
    }))
    .filter((item) => item.url.length > 0);
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "TV";
  const words = trimmed.split(/\s+/);
  if (words.length === 1) return trimmed.slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

// ─── Pulse Dot (ON AIR animation) ─────────────────────────────────────────────

const PulseDot = ({ color }: { color: string }) => {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.3,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <Animated.View
      style={{
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: color,
        opacity,
      }}
    />
  );
};

// ─── ChannelLogo ──────────────────────────────────────────────────────────────

const ChannelLogo = ({
  logo,
  name,
  size = 52,
  theme,
}: {
  logo: string;
  name: string;
  size?: number;
  theme: Theme;
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [logo]);

  const showImage = logo.length > 0 && !imgFailed;
  const radius = size * 0.28;

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: theme.logoBg,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      {showImage ? (
        <Image
          source={{ uri: logo }}
          style={{ width: size, height: size, borderRadius: radius }}
          resizeMode="contain"
          onError={() => {
            console.warn("[Logo] failed to load:", logo);
            setImgFailed(true);
          }}
        />
      ) : (
        <Text
          style={{
            fontWeight: "900",
            fontSize: size * 0.3,
            color: theme.logoText,
            letterSpacing: 1,
          }}
        >
          {getInitials(name)}
        </Text>
      )}
    </View>
  );
};

// ─── ChannelCard ──────────────────────────────────────────────────────────────

type ChannelCardProps = {
  item: Channel;
  index: number;
  active: boolean;
  onPress: () => void;
  theme: Theme;
};

const ChannelCard = ({
  item,
  index,
  active,
  onPress,
  theme,
}: ChannelCardProps) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => ({
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: active ? theme.surfaceActive : theme.surface,
      borderRadius: 20,
      borderWidth: active ? 1.5 : 1,
      borderColor: active ? theme.borderActive : theme.border,
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 14,
      opacity: pressed ? 0.7 : 1,
    })}
  >
    <ChannelLogo logo={item.logo} name={item.name} size={52} theme={theme} />

    <View style={{ flex: 1, gap: 3 }}>
      <Text
        style={{
          fontSize: 15,
          fontWeight: "800",
          color: active ? theme.text : theme.textMuted,
          letterSpacing: 0.1,
        }}
        numberOfLines={1}
      >
        {item.name || "–"}
      </Text>
      <Text
        style={{
          fontSize: 11,
          fontWeight: "600",
          color: theme.textDim,
          letterSpacing: 1,
        }}
      >
        #{index + 1}
      </Text>
    </View>

    {/* Status pill */}
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        borderWidth: 1,
        borderColor: active ? theme.accent + "60" : "#FF454530",
        backgroundColor: active ? theme.accent + "12" : "#FF454508",
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 10,
      }}
    >
      {active ? (
        <PulseDot color={theme.accent} />
      ) : (
        <View
          style={{
            width: 6,
            height: 6,
            borderRadius: 3,
            backgroundColor: "#FF4545",
          }}
        />
      )}
      <Text
        style={{
          fontSize: 9,
          fontWeight: "900",
          color: active ? theme.accent : "#FF4545",
          letterSpacing: 2,
        }}
      >
        {active ? "ON AIR" : "LIVE"}
      </Text>
    </View>
  </Pressable>
);

// ─── Main ─────────────────────────────────────────────────────────────────────

export default function App() {
  const [appState, setAppState] = useState<AppState>({ kind: "loading" });
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [isDark, setIsDark] = useState<boolean>(true);
  const [streamError, setStreamError] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  const theme = isDark ? DARK : LIGHT;

  const channels =
    appState.kind === "ready" ? appState.channels : ([] as Channel[]);
  const activeChannel: Channel | undefined = channels[activeIndex];

  const player = useVideoPlayer("", (p) => {
    p.muted = false;
  });

  // ── Fetch channels ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!API_URL) {
      setAppState({
        kind: "error",
        message: "EXPO_PUBLIC_TV_API არ არის კონფიგურირებული (.env)",
      });
      return;
    }

    let cancelled = false;
    setAppState({ kind: "loading" });

    const load = async () => {
      try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error(`სერვერის შეცდომა: HTTP ${res.status}`);
        const json: ApiResponse = await res.json();
        if (cancelled) return;
        if (!json.success)
          throw new Error("API-მ წარუმატებელი პასუხი დააბრუნა");
        const parsed = parseChannels(json.data ?? []);
        setAppState(
          parsed.length > 0
            ? { kind: "ready", channels: parsed }
            : { kind: "empty" },
        );
      } catch (err: unknown) {
        if (!cancelled) {
          setAppState({
            kind: "error",
            message: err instanceof Error ? err.message : "უცნობი შეცდომა",
          });
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  // ── Play on active channel change ──────────────────────────────────────────
  useEffect(() => {
    const url = activeChannel?.url;
    if (!url) return;
    let live = true;
    setStreamError(false);
    (async () => {
      try {
        await player.replaceAsync(url);
        if (live) player.play();
      } catch (e) {
        console.warn("[Player] replaceAsync failed:", e);
        if (live) setStreamError(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [activeChannel?.url, player]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSelect = useCallback(
    (channelId: string) => {
      const idx = channels.findIndex((c) => c.id === channelId);
      if (idx !== -1) {
        setActiveIndex(idx);
        setStreamError(false);
      }
    },
    [channels],
  );

  const handleRetry = useCallback(() => {
    setRetryCount((n) => n + 1);
  }, []);

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<Channel>) => (
      <ChannelCard
        item={item}
        index={index}
        active={activeChannel?.id === item.id}
        onPress={() => handleSelect(item.id)}
        theme={theme}
      />
    ),
    [activeChannel?.id, handleSelect, theme],
  );

  const keyExtractor = useCallback((item: Channel) => item.id, []);
  const listContent = useMemo(
    () => ({
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 40,
      gap: 12,
    }),
    [],
  );

  // ── Loading ────────────────────────────────────────────────────────────────
  if (appState.kind === "loading") {
    return (
      <SafeAreaView style={[s.center, { backgroundColor: theme.bg }]}>
        <StatusBar
          barStyle={theme.statusBar}
          backgroundColor={theme.statusBg}
        />
        <ActivityIndicator size="large" color={theme.accent} />
        <Text
          style={{
            color: theme.textDim,
            fontWeight: "700",
            marginTop: 16,
            fontSize: 13,
          }}
        >
          იტვირთება...
        </Text>
      </SafeAreaView>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────────
  if (appState.kind === "error") {
    return (
      <SafeAreaView style={[s.center, { backgroundColor: theme.bg }]}>
        <StatusBar
          barStyle={theme.statusBar}
          backgroundColor={theme.statusBg}
        />
        <View style={s.stateIconWrap}>
          <Text style={s.stateIcon}>⚠️</Text>
        </View>
        <Text style={[s.stateTitle, { color: theme.text }]}>
          კავშირის შეცდომა
        </Text>
        <Text style={[s.stateSub, { color: theme.textDim }]}>
          {appState.message}
        </Text>
        <TouchableOpacity
          onPress={handleRetry}
          style={[s.retryBtn, { backgroundColor: theme.accent }]}
          activeOpacity={0.8}
        >
          <Text style={s.retryText}>↺ ხელახლა ცდა</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── Empty ──────────────────────────────────────────────────────────────────
  if (appState.kind === "empty") {
    return (
      <SafeAreaView style={[s.center, { backgroundColor: theme.bg }]}>
        <StatusBar
          barStyle={theme.statusBar}
          backgroundColor={theme.statusBg}
        />
        <View style={s.stateIconWrap}>
          <Text style={s.stateIcon}>📡</Text>
        </View>
        <Text style={[s.stateTitle, { color: theme.text }]}>
          სერვისი გათიშულია
        </Text>
        <Text style={[s.stateSub, { color: theme.textDim }]}>
          მაუწყებლები ამჟამად მიუწვდომელია
        </Text>
        <TouchableOpacity
          onPress={handleRetry}
          style={[s.retryBtn, { backgroundColor: theme.accent }]}
          activeOpacity={0.8}
        >
          <Text style={s.retryText}>↺ ხელახლა ცდა</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  // ── Ready ──────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={[s.root, { backgroundColor: theme.bg }]}>
      <StatusBar barStyle={theme.statusBar} backgroundColor={theme.statusBg} />

      {/* ── Header ── */}
      <View style={s.header}>
        <View>
          <Text style={[s.eyebrow, { color: theme.accent }]}>IPTV</Text>
          <Text style={[s.title, { color: theme.text }]}>ტელევიზია</Text>
        </View>

        <View style={s.headerRight}>
          {/* Theme toggle */}
          <TouchableOpacity
            onPress={() => setIsDark((d) => !d)}
            style={[
              s.iconBtn,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 17 }}>{isDark ? "☀️" : "🌙"}</Text>
          </TouchableOpacity>

          {/* Live count */}
          <View style={[s.liveChip, { backgroundColor: theme.accent + "15" }]}>
            <View style={s.liveChipDot} />
            <Text style={[s.liveChipText, { color: theme.accent }]}>
              {channels.length} LIVE
            </Text>
          </View>
        </View>
      </View>

      {/* ── Player ── */}
      <View style={[s.playerContainer, { borderColor: theme.border }]}>
        <VideoView
          player={player}
          style={s.video}
          nativeControls
          contentFit="contain"
          allowsPictureInPicture
          startsPictureInPictureAutomatically
        />

        {streamError && (
          <View style={s.streamErrorOverlay}>
            <Text style={s.streamErrorIcon}>📡</Text>
            <Text style={s.streamErrorText}>სიგნალი ვერ მოიძებნა</Text>
          </View>
        )}
      </View>

      {/* ── Section label ── */}
      <View style={s.sectionRow}>
        <Text style={[s.sectionLabel, { color: theme.textDim }]}>არხები</Text>
        <Text style={[s.sectionCount, { color: theme.textDim }]}>
          {channels.length}
        </Text>
      </View>

      {/* ── Channel List ── */}
      <FlatList
        data={channels}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        contentContainerStyle={listContent}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        maxToRenderPerBatch={10}
        windowSize={7}
        initialNumToRender={8}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  root: { flex: 1 },

  // State screens
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  stateIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: "rgba(255,255,255,0.04)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stateIcon: { fontSize: 36 },
  stateTitle: { fontSize: 20, fontWeight: "900", textAlign: "center" },
  stateSub: {
    fontSize: 13,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 14,
    shadowColor: "#2A7FFF",
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  retryText: {
    color: "#fff",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 0.3,
  },

  // Header
  header: {
    paddingHorizontal: 22,
    paddingTop: 52,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 4,
    marginBottom: 3,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  liveChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 12,
  },
  liveChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#00D68F",
  },
  liveChipText: {
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 1,
  },

  // Player
  playerContainer: {
    height: 224,
    backgroundColor: "#050810",
    position: "relative",
    marginHorizontal: 20,
    borderRadius: 22,
    overflow: "hidden",
    borderWidth: 1,
  },
  video: { width: "100%", height: "100%" },

  // Stream error
  streamErrorOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.85)",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    zIndex: 10,
  },
  streamErrorIcon: { fontSize: 38 },
  streamErrorText: {
    color: "#FF4545",
    fontWeight: "900",
    fontSize: 14,
    letterSpacing: 0.5,
  },

  // Section
  sectionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: "700",
  },
});
