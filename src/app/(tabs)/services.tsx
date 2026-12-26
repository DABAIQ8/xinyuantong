import { useMemo } from 'react'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import {
  ChevronRight,
  CreditCard,
  GraduationCap,
  Sparkles,
} from 'lucide-react-native'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { appAlert } from '../../components/AppDialog'
import { useTheme } from '../../state/ThemeProvider'
import { CAMPUS, isConfigured, jwxtLoginUrl } from '../../config'
import type { ThemeColors } from '../../theme'

/**
 * 服务大厅：只保留 2 个入口 —— 教务系统、一卡通
 *
 * 说明：
 * - 今日校园体系（学生请假 / 扫码签到 / 辅导员通知）与智慧树已整体移除，不在本页出现。
 * - 本页不猜测任何地址：地址集中在 src/config.ts 的 CAMPUS 里，未配置就显示“待配置”，
 *   并说明要去哪里填，而不是跳到一个不存在的入口。
 * - 需要学校登录态的服务一律在官方网页内完成登录，本应用不接管账号密码。
 */

/** 打开官方网页（应用内 WebView）；未配置时给出可执行的说明 */
function openOfficial(url: string, title: string, configHint: string) {
  if (!isConfigured(url)) {
    appAlert(
      '入口待配置',
      `「${title}」的官方地址还没有在本校实测确认，因此没有写死任何猜测地址。\n\n${configHint}`,
    )
    return
  }
  router.push({ pathname: '/webview', params: { url, title } })
}

export default function ServicesScreen() {
  const { colors, mode } = useTheme()
  const styles = useStyles()
  const insets = useSafeAreaInsets()

  const jwxtReady = isConfigured(CAMPUS.jwxt.base)
  const oneCardReady = isConfigured(CAMPUS.oneCard.home)

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 92 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ paddingTop: insets.top + 16 }}>
          <View style={styles.topRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.topEyebrow}>SERVICE HUB</Text>
              <Text style={styles.topTitle}>服务大厅</Text>
            </View>
            <View style={[styles.topBadge, { backgroundColor: colors.indigoSoft }]}>
              <Sparkles size={16} color={colors.indigo} />
            </View>
          </View>

          <View style={styles.body}>
            {/* 教务系统 */}
            <Pressable
              onPress={() =>
                jwxtReady
                  ? openOfficial(
                      jwxtLoginUrl(),
                      '教务系统',
                      '请到 src/config.ts 的 CAMPUS.jwxt 填写教务系统地址。',
                    )
                  : openOfficial('', '教务系统', '请到 src/config.ts 的 CAMPUS.jwxt 填写教务系统地址。')
              }
              style={({ pressed }) => [
                styles.heroCard,
                pressed && { opacity: 0.92, transform: [{ scale: 0.995 }] },
              ]}
            >
              <LinearGradient
                colors={colors.hero}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.heroGradient}
              >
                <View style={styles.heroBlob} />
                <View style={styles.heroTop}>
                  <View style={styles.heroIcon}>
                    <GraduationCap size={19} color="#fff" />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.heroKicker}>教务服务</Text>
                    <Text style={styles.heroTitle}>教务系统</Text>
                  </View>
                  <ChevronRight size={18} color="rgba(255,255,255,0.86)" />
                </View>
                <Text style={styles.heroSub} numberOfLines={2}>
                  {jwxtReady
                    ? '成绩 · 考试 · 选课 · 课表，在官方正方教务内登录'
                    : '教务地址尚未配置，请到 src/config.ts 的 CAMPUS.jwxt 填写'}
                </Text>
                <View style={styles.heroTags}>
                  <View style={styles.heroTag}>
                    <Text style={styles.heroTagText}>
                      {jwxtReady ? '课表已在「课表」页同步' : '待配置'}
                    </Text>
                  </View>
                  <View style={styles.heroTag}>
                    <Text style={styles.heroTagText}>官方页面登录</Text>
                  </View>
                </View>
              </LinearGradient>
            </Pressable>

            {/* 一卡通 */}
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>校园账户</Text>
              <Text style={styles.sectionCount}>1 项</Text>
            </View>

            <Pressable
              onPress={() =>
                openOfficial(
                  CAMPUS.oneCard.home,
                  '一卡通',
                  '请把新技术学院一卡通的官方入口填到 src/config.ts 的 CAMPUS.oneCard.home。',
                )
              }
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.line },
                pressed && { opacity: 0.84, transform: [{ scale: 0.99 }] },
              ]}
            >
              <View style={[styles.cardIcon, { backgroundColor: colors.skySoft }]}>
                <CreditCard size={19} color={colors.sky} strokeWidth={2.1} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.cardTitleRow}>
                  <Text style={styles.cardName}>一卡通</Text>
                  {oneCardReady ? null : (
                    <View style={[styles.badge, { backgroundColor: colors.surfaceAlt }]}>
                      <Text style={styles.badgeText}>待配置</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardDesc} numberOfLines={2}>
                  余额 · 账单 · 充值，在官方一卡通平台内登录
                </Text>
              </View>
              <ChevronRight size={16} color={colors.subtle} />
            </Pressable>

            <View
              style={[
                styles.noteCard,
                { backgroundColor: colors.surfaceAlt, borderColor: colors.line },
              ]}
            >
              <Text style={styles.noteTitle}>关于这两个入口</Text>
              <Text style={styles.noteText}>
                · 打开的都是学校或对应平台的官方页面，账号、密码与登录态由官方站点处理，本应用不接管、不代填。
              </Text>
              <Text style={styles.noteText}>
                · 标记「待配置」表示该服务地址尚未在本校实测确认。地址集中在 src/config.ts 的 CAMPUS 里，填上即可生效。
              </Text>
              <Text style={styles.noteText}>
                · 今日校园体系（学生请假、扫码签到、辅导员通知）与智慧树已整体移除：这些功能需要平台登录态与服务端签名，个人 App 拿不到稳定接口，不做半成品入口。
              </Text>
            </View>

            <Text style={styles.footnote}>
              业务地址以学校官方公布为准 · 本页不猜测任何未实测地址
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: { flex: 1 },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 18,
      paddingBottom: 12,
    },
    topEyebrow: {
      color: colors.muted,
      fontSize: 8.5,
      fontWeight: '800',
      letterSpacing: 2,
      marginBottom: 3,
    },
    topTitle: { color: colors.text, fontSize: 23, fontWeight: '800', letterSpacing: 0.2 },
    topBadge: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    body: { paddingHorizontal: 14 },
    heroCard: {
      borderRadius: 24,
      overflow: 'hidden',
      shadowColor: colors.shadow,
      shadowOpacity: 0.18,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 9 },
      elevation: 5,
    },
    heroGradient: { padding: 16, minHeight: 148, justifyContent: 'space-between' },
    heroBlob: {
      position: 'absolute',
      width: 160,
      height: 160,
      borderRadius: 80,
      right: -56,
      top: -66,
      backgroundColor: 'rgba(255,255,255,0.13)',
    },
    heroTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    heroIcon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.2)',
    },
    heroKicker: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 8.5,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    heroTitle: { color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 2 },
    heroSub: {
      color: 'rgba(255,255,255,0.82)',
      fontSize: 10.5,
      lineHeight: 16,
      marginTop: 10,
    },
    heroTags: { flexDirection: 'row', gap: 7, marginTop: 11 },
    heroTag: {
      paddingHorizontal: 9,
      height: 24,
      borderRadius: 9,
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.16)',
    },
    heroTagText: { color: '#fff', fontSize: 8.5, fontWeight: '700' },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 18,
      marginBottom: 9,
      marginHorizontal: 3,
    },
    sectionTitle: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
    sectionCount: { color: colors.muted, fontSize: 9.5, fontWeight: '700' },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 14,
      shadowColor: colors.shadow,
      shadowOpacity: 0.06,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 2,
    },
    cardIcon: {
      width: 40,
      height: 40,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    cardName: { color: colors.text, fontSize: 12.5, fontWeight: '800' },
    cardDesc: { marginTop: 3, color: colors.subtle, fontSize: 9, lineHeight: 13.5 },
    badge: { paddingHorizontal: 7, height: 19, borderRadius: 7, justifyContent: 'center' },
    badgeText: { color: colors.muted, fontSize: 7.5, fontWeight: '800' },
    noteCard: {
      marginTop: 16,
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
      padding: 14,
    },
    noteTitle: { color: colors.text, fontSize: 11.5, fontWeight: '800', marginBottom: 7 },
    noteText: {
      color: colors.muted,
      fontSize: 9,
      lineHeight: 15,
      marginTop: 3,
    },
    footnote: {
      marginTop: 14,
      textAlign: 'center',
      color: colors.subtle,
      fontSize: 8.5,
    },
  })
}

function useStyles() {
  const { colors } = useTheme()
  return useMemo(() => createStyles(colors), [colors])
}
