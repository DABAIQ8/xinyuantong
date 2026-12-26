import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AppState, StyleSheet, View } from 'react-native'
import { WebView, type WebViewMessageEvent, type WebViewNavigation } from 'react-native-webview'
import { ONECARD_SSO_URL, sessionFromAccessToken } from '../services/hbeu'
import { CAMPUS, buildJwxtUrl } from '../config'
import {
  autoTermParams,
  EHALL_JWXT_URL,
  hostOfUrl,
  semesterLabel,
} from '../services/jwxt'
import {
  buildOneCardTokenScript,
  buildTimetableScript,
  type JwxtBridgePayload,
} from '../services/jwxtScripts'
import { useApp } from '../state/AppProvider'
import { useUtility } from '../state/UtilityProvider'
import { friendlyError } from '../utils/errors'

const HIDDEN_STYLES = StyleSheet.create({
  wrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 1,
    height: 1,
    opacity: 0,
  },
  web: {
    width: 1,
    height: 1,
  },
})

const JWGLXT_RE = new RegExp(
  hostOfUrl(CAMPUS.jwxt.base).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  'i',
)

/** 抓课表时先落到新技术学院教务首页；有会话会停在首页，没有会话会被踢回登录页 */
const JWXT_HOME_URL = buildJwxtUrl('/xtgl/index_initMenu.html')

async function classifyTimetableFailure(fallbackMessage: string): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 5000)
  try {
    const res = await fetch(CAMPUS.jwxt.base, {
      method: 'GET',
      signal: controller.signal,
      headers: { Accept: 'text/html,application/xhtml+xml' },
    })
    if (res.status < 500) return '教务系统服务异常，当前无法同步课表。'
  } catch {
    // 教务系统本身也访问不到时保留原来的网络错误提示
  } finally {
    clearTimeout(timer)
  }
  return fallbackMessage
}

export function EhallSyncBridges() {
  return (
    <>
      <EhallTimetableBridge />
      <OneCardAutoBridge />
    </>
  )
}

function EhallTimetableBridge() {
  const {
    hydrated,
    autoSync,
    ehallSyncTick,
    applyEhallTimetable,
    syncEhallTimetable,
    failEhallSync,
  } = useApp()
  const { hydrated: utilityHydrated, jwxtLogged, loginJwxt, logoutJwxt } = useUtility()
  const [closedTick, setClosedTick] = useState(0)
  const webRef = useRef<WebView<Record<string, unknown>>>(null)
  const injectedTickRef = useRef(0)
  const doneTickRef = useRef(0)
  const navUrlRef = useRef('')
  const lastAutoRef = useRef(0)
  const activeTickRef = useRef(0)
  const fallback = useMemo(() => autoTermParams(), [])
  const script = useMemo(
    () => buildTimetableScript(EHALL_JWXT_URL, fallback),
    [fallback],
  )
  const active =
    ehallSyncTick > 0 && closedTick !== ehallSyncTick && jwxtLogged

  useEffect(() => {
    activeTickRef.current = active ? ehallSyncTick : 0
  }, [active, ehallSyncTick])

  const autoTrigger = useCallback(() => {
    if (!hydrated || !utilityHydrated || !jwxtLogged || !autoSync) return
    const now = Date.now()
    if (now - lastAutoRef.current < 5 * 60 * 1000) return
    lastAutoRef.current = now
    syncEhallTimetable()
  }, [hydrated, utilityHydrated, jwxtLogged, autoSync, syncEhallTimetable])

  useEffect(() => {
    autoTrigger()
  }, [autoTrigger])

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return
      const now = Date.now()
      if (!jwxtLogged) return
      if (now - lastAutoRef.current < 10 * 60 * 1000) return
      autoTrigger()
    })
    return () => sub.remove()
  }, [autoTrigger, jwxtLogged])

  const closeTick = useCallback((tick: number) => {
    doneTickRef.current = tick
    setClosedTick(tick)
  }, [])

  const finishWithError = useCallback(
    (message: string) => {
      const tick = activeTickRef.current
      if (!tick) return
      closeTick(tick)
      failEhallSync(message)
    },
    [closeTick, failEhallSync],
  )

  const failWithProbe = useCallback(
    (fallbackMessage: string) => {
      void classifyTimetableFailure(fallbackMessage).then(finishWithError)
    },
    [finishWithError],
  )

  useEffect(() => {
    if (!active) return undefined
    const tick = ehallSyncTick
    const timer = setTimeout(() => {
      if (doneTickRef.current === tick) return
      failWithProbe('同步课表超时，请检查网络后重试；若办事大厅登录已过期，请重新登录。')
    }, 22000)
    return () => clearTimeout(timer)
  }, [active, ehallSyncTick, failWithProbe])

  const runScript = useCallback(() => {
    const tick = activeTickRef.current
    if (!tick || doneTickRef.current === tick) return
    if (!JWGLXT_RE.test(navUrlRef.current)) return
    if (/login_slogin/i.test(navUrlRef.current)) return
    if (injectedTickRef.current === tick) return
    injectedTickRef.current = tick
    webRef.current?.injectJavaScript(script)
  }, [script])

  const onNavigation = useCallback(
    (nav: WebViewNavigation) => {
      navUrlRef.current = nav.url || ''
      if (nav.loading) return
      const url = nav.url || ''
      if (/login_slogin/i.test(url)) {
        // 会话过期被踢回登录页：清掉登录标记，让课表页重新引导登录
        void logoutJwxt()
        finishWithError('新技术学院教务登录已失效，请重新登录后再同步课表。')
        return
      }
      if (JWGLXT_RE.test(url)) {
        setTimeout(runScript, 150)
      }
    },
    [finishWithError, logoutJwxt, runScript],
  )

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const tick = activeTickRef.current
      if (!tick || doneTickRef.current === tick) return
      const data = event.nativeEvent.data || ''
      let msg: { type?: string } & JwxtBridgePayload
      try {
        msg = JSON.parse(data) as { type?: string } & JwxtBridgePayload
      } catch {
        return
      }
      if (msg.type !== 'zk-kb') return
      if (msg.error) {
        const expired = /失效|登录/.test(msg.error)
        if (expired) {
          void logoutJwxt()
          finishWithError('新技术学院教务登录已失效，请重新登录后自动同步课表。')
        } else {
          failWithProbe(msg.error)
        }
        return
      }
      try {
        applyEhallTimetable(String(msg.text ?? ''), {
          url: EHALL_JWXT_URL,
          semester: semesterLabel(msg.xnm || fallback.xnm, msg.xqm || fallback.xqm),
          college: msg.college,
        })
        void loginJwxt()
        closeTick(tick)
      } catch (err) {
        finishWithError(friendlyError(err, '课表同步失败，请稍后重试。'))
      }
    },
    [
      applyEhallTimetable,
      closeTick,
      failWithProbe,
      fallback,
      finishWithError,
      loginJwxt,
      logoutJwxt,
    ],
  )

  if (!active) return null

  return (
    <View style={HIDDEN_STYLES.wrap} pointerEvents="none">
      <WebView<Record<string, unknown>>
        key={`timetable-${ehallSyncTick}`}
        ref={webRef}
        source={{ uri: JWXT_HOME_URL }}
        style={HIDDEN_STYLES.web}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        cacheEnabled={false}
        mixedContentMode="compatibility"
        setSupportMultipleWindows={false}
        onNavigationStateChange={onNavigation}
        onLoadEnd={runScript}
        onMessage={onMessage}
        onError={() => {
          failWithProbe('无法连接教务系统，请检查网络后重试。')
        }}
      />
    </View>
  )
}

function OneCardAutoBridge() {
  const { hydrated, ehallLogged, hbeu, loginHbeu } = useUtility()
  const [closedFor, setClosedFor] = useState('')
  const script = useMemo(() => buildOneCardTokenScript(), [])
  const cardKey = `${hydrated ? 1 : 0}-${ehallLogged ? 1 : 0}-${hbeu ? 1 : 0}`
  const active = hydrated && ehallLogged && !hbeu && closedFor !== cardKey

  useEffect(() => {
    if (!active) return undefined
    const timer = setTimeout(() => {
      setClosedFor(cardKey)
    }, 25000)
    return () => clearTimeout(timer)
  }, [active, cardKey])

  const onMessage = useCallback(
    (event: WebViewMessageEvent) => {
      const data = event.nativeEvent.data || ''
      if (!data.startsWith('hgt-hbeu-token:')) return
      const token = data.slice('hgt-hbeu-token:'.length).trim()
      if (!token) return
      void (async () => {
        try {
          const session = await sessionFromAccessToken(token)
          await loginHbeu(session)
        } catch {
          setClosedFor(cardKey)
        }
      })()
    },
    [cardKey, loginHbeu],
  )

  if (!active) return null

  return (
    <View style={HIDDEN_STYLES.wrap} pointerEvents="none">
      <WebView<Record<string, unknown>>
        key={`onecard-${cardKey}`}
        source={{ uri: ONECARD_SSO_URL }}
        style={HIDDEN_STYLES.web}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        cacheEnabled={false}
        mixedContentMode="compatibility"
        setSupportMultipleWindows={false}
        injectedJavaScriptBeforeContentLoaded={script}
        injectedJavaScript={script}
        onMessage={onMessage}
      />
    </View>
  )
}
