import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { router, useLocalSearchParams } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { ChevronLeft, RefreshCw, ShieldCheck } from 'lucide-react-native'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  WebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
} from 'react-native-webview'
import { CAMPUS, jwxtLoginUrl } from '../config'
import { useApp } from '../state/AppProvider'
import { useTheme } from '../state/ThemeProvider'
import { useUtility } from '../state/UtilityProvider'
import {
  autoTermParams,
  hostOfUrl,
  semesterLabel,
} from '../services/jwxt'
import {
  buildTimetableScript,
  type JwxtBridgePayload,
} from '../services/jwxtScripts'
import {
  parseWebDialog,
  resolveWebDialog,
  WebDialogModal,
  type WebDialogRequest,
} from '../components/AppDialog'
import type { ThemeColors } from '../theme'

const JWXT_HOST = hostOfUrl(CAMPUS.jwxt.base).toLowerCase()

/** 判断当前页面是不是“已登录后的教务页面”（登录页 login_slogin 不算） */
function isJwxtLoggedUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.hostname.toLowerCase() !== JWXT_HOST) return false
    if (/login_slogin/i.test(parsed.pathname)) return false
    return parsed.pathname.toLowerCase().indexOf('/jwglxt') >= 0
  } catch {
    return false
  }
}

export default function JwxtLoginScreen() {
  const { colors, mode } = useTheme()
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { jwxtLogged, loginJwxt } = useUtility()
  const { applyEhallTimetable } = useApp()
  const params = useLocalSearchParams<{ setup?: string }>()
  const setupMode = params.setup === '1'

  const webRef = useRef<WebView<Record<string, unknown>>>(null)
  const injectedRef = useRef('')
  const handled = useRef(false)
  const fallback = useMemo(() => autoTermParams(), [])
  const script = useMemo(
    () => buildTimetableScript(jwxtLoginUrl(), fallback),
    [fallback],
  )

  const [loading, setLoading] = useState(true)
  const [progress, setProgress] = useState(0)
  const [reading, setReading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loginKey, setLoginKey] = useState(0)
  const [webDialog, setWebDialog] = useState<WebDialogRequest | null>(null)

  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setLoading(false), 12000)
    return () => clearTimeout(timer)
  }, [loading])

  // 读数超时保护：正方接口偶尔会一直挂着
  useEffect(() => {
    if (!reading) return
    const timer = setTimeout(() => {
      setReading(false)
      setError('读取课表超时，请确认已停在教务系统首页后重试。')
    }, 25000)
    return () => clearTimeout(timer)
  }, [reading])

  const runScript = useCallback(
    (url: string) => {
      if (handled.current || done) return
      if (!isJwxtLoggedUrl(url)) return
      if (injectedRef.current === url) return
      injectedRef.current = url
      setReading(true)
      webRef.current?.injectJavaScript(script)
    },
    [done, script],
  )

  const onNavigationStateChange = useCallback(
    (nav: WebViewNavigation) => {
      if (nav.loading) return
      runScript(nav.url || '')
    },
    [runScript],
  )

  const finish = useCallback(
    async (payload: JwxtBridgePayload) => {
      if (handled.current) return
      handled.current = true
      setReading(false)
      setError(null)
      try {
        applyEhallTimetable(String(payload.text ?? ''), {
          url: jwxtLoginUrl(),
          semester: semesterLabel(
            payload.xnm || fallback.xnm,
            payload.xqm || fallback.xqm,
          ),
          college: payload.college,
        })
        await loginJwxt()
        setDone(true)
        setTimeout(() => {
          if (setupMode || !router.canGoBack()) {
            router.replace('/(tabs)/timetable')
          } else {
            router.back()
          }
        }, 750)
      } catch (err) {
        handled.current = false
        setError(
          err instanceof Error && /[\u4e00-\u9fa5]/.test(err.message)
            ? err.message
            : '课表解析失败，请重新登录后重试。',
        )
      }
    },
    [applyEhallTimetable, fallback, loginJwxt, setupMode],
  )

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const data = event.nativeEvent.data || ''
      const dialog = parseWebDialog(data)
      if (dialog) {
        setWebDialog(dialog)
        return
      }
      let msg: { type?: string } & JwxtBridgePayload
      try {
        msg = JSON.parse(data) as { type?: string } & JwxtBridgePayload
      } catch {
        return
      }
      if (msg.type !== 'zk-kb') return
      if (msg.error) {
        setReading(false)
        injectedRef.current = ''
        setError(msg.error)
        return
      }
      void finish(msg)
    },
    [finish],
  )

  const restartLogin = () => {
    handled.current = false
    injectedRef.current = ''
    setWebDialog(null)
    setError(null)
    setReading(false)
    setDone(false)
    setProgress(0)
    setLoading(true)
    setLoginKey((n) => n + 1)
  }

  const closeWebDialog = useCallback(
    (confirmed: boolean, value = '') => {
      const current = webDialog
      setWebDialog(null)
      if (current) resolveWebDialog(webRef, current.id, confirmed, value)
    },
    [webDialog],
  )

  return (
    <View style={styles.root}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        {setupMode ? (
          <View style={styles.iconPlaceholder} />
        ) : (
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconButton}>
            <ChevronLeft size={21} color={colors.text} />
          </Pressable>
        )}
        <View style={styles.titleWrap}>
          <Text style={styles.title}>新技术学院教务系统</Text>
          <Text style={styles.subtitle}>湖北工程学院新技术学院 · 正方教务</Text>
        </View>
        <Pressable onPress={restartLogin} hitSlop={10} style={styles.iconButton}>
          <RefreshCw size={18} color={colors.text} />
        </Pressable>
      </View>

      <View style={styles.banner}>
        <ShieldCheck size={14} color={colors.indigo} />
        <Text style={styles.bannerText}>
          使用新技术学院教务系统的学号和密码登录（jwglxt.hbeutc.cn），登录成功后本页会直接读取本学期课表。账号密码只填在学校官方页面里，本应用不保存。
        </Text>
      </View>

      {error && !reading && !done ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={restartLogin} style={styles.errorButton}>
            <Text style={styles.errorButtonText}>重试</Text>
          </Pressable>
        </View>
      ) : null}

      {jwxtLogged && !done ? (
        <View style={styles.hintBanner}>
          <Text style={styles.hintText}>
            本机已有教务登录记录。若页面直接进了首页，会自动开始读取课表。
          </Text>
        </View>
      ) : null}

      {progress > 0 && progress < 100 ? (
        <View style={styles.progressTrack}>
          <View style={[styles.progressBar, { width: `${progress}%` }]} />
        </View>
      ) : null}

      <View style={styles.body}>
        <WebView<Record<string, unknown>>
          key={loginKey}
          ref={webRef}
          source={{ uri: jwxtLoginUrl() }}
          style={styles.web}
          sharedCookiesEnabled
          thirdPartyCookiesEnabled
          domStorageEnabled
          javaScriptEnabled
          mixedContentMode="compatibility"
          setSupportMultipleWindows={false}
          onNavigationStateChange={onNavigationStateChange}
          onMessage={onMessage}
          onLoadStart={() => {
            setError(null)
          }}
          onLoadProgress={({ nativeEvent }) => {
            setProgress(nativeEvent.progress * 100)
            if (nativeEvent.progress >= 1) setLoading(false)
          }}
          onLoadEnd={() => {
            setLoading(false)
          }}
          onError={({ nativeEvent }) => {
            setLoading(false)
            setReading(false)
            setError(nativeEvent.description || '教务系统页面加载失败，请检查网络')
          }}
        />
        {loading && !reading ? (
          <View style={styles.loadingPill}>
            <ActivityIndicator size="small" color={colors.indigo} />
            <Text style={styles.loadingText}>正在打开教务系统…</Text>
          </View>
        ) : null}
        {reading || done ? (
          <View style={styles.overlay}>
            <View style={styles.overlayCard}>
              <ActivityIndicator size="large" color={colors.indigo} />
              <Text style={styles.overlayTitle}>
                {done ? '课表已同步' : '正在读取课表…'}
              </Text>
              <Text style={styles.overlayText}>
                {done
                  ? '已登录新技术学院教务系统，正在返回课表页。'
                  : '登录成功，正在从新技术学院教务系统获取本学期课程。'}
              </Text>
            </View>
          </View>
        ) : null}
      </View>
      <WebDialogModal
        request={webDialog}
        onCancel={() => closeWebDialog(false)}
        onConfirm={(value) => closeWebDialog(true, value)}
      />
    </View>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingBottom: 10,
    },
    iconButton: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
    },
    iconPlaceholder: { width: 36, height: 36 },
    titleWrap: { flex: 1, minWidth: 0 },
    title: { color: colors.text, fontSize: 14.5, fontWeight: '800' },
    subtitle: { marginTop: 2, color: colors.muted, fontSize: 9.5 },
    banner: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      marginHorizontal: 14,
      marginBottom: 8,
      padding: 10,
      borderRadius: 13,
      backgroundColor: colors.indigoSoft,
    },
    bannerText: { flex: 1, color: colors.indigo, fontSize: 9.5, lineHeight: 15 },
    hintBanner: {
      marginHorizontal: 14,
      marginBottom: 8,
      padding: 9,
      borderRadius: 12,
      backgroundColor: colors.surface,
    },
    hintText: { color: colors.muted, fontSize: 9.5, lineHeight: 15 },
    errorBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: 14,
      marginBottom: 8,
      padding: 11,
      borderRadius: 13,
      backgroundColor: colors.redSoft,
    },
    errorText: { flex: 1, color: colors.red, fontSize: 10.5, lineHeight: 16 },
    errorButton: {
      paddingHorizontal: 12,
      height: 32,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.red,
    },
    errorButtonText: { color: colors.onAccent, fontSize: 10.5, fontWeight: '700' },
    progressTrack: { height: 2.5, backgroundColor: colors.line },
    progressBar: { height: '100%', backgroundColor: colors.indigo },
    body: { flex: 1, backgroundColor: '#FFFFFF' },
    web: { flex: 1, backgroundColor: '#FFFFFF' },
    loadingPill: {
      position: 'absolute',
      top: 12,
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 13,
      height: 34,
      borderRadius: 999,
      backgroundColor: colors.surface,
      shadowColor: colors.shadow,
      shadowOpacity: 0.14,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 4 },
      elevation: 4,
    },
    loadingText: { color: colors.muted, fontSize: 10.5, fontWeight: '600' },
    overlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 20,
      elevation: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.overlay,
    },
    overlayCard: {
      width: 230,
      alignItems: 'center',
      padding: 22,
      borderRadius: 22,
      backgroundColor: colors.surface,
    },
    overlayTitle: { marginTop: 12, color: colors.text, fontSize: 14, fontWeight: '800' },
    overlayText: {
      marginTop: 5,
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      textAlign: 'center',
    },
  })
}

function useStyles() {
  const { colors } = useTheme()
  return useMemo(() => createStyles(colors), [colors])
}
