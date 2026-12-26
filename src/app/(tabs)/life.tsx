import { useMemo } from 'react'
import { router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { LinearGradient } from 'expo-linear-gradient'
import {
  BatteryCharging,
  ChevronRight,
  Droplets,
  GlassWater,
  Shirt,
  ShowerHead,
  Zap,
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
import { useUtility } from '../../state/UtilityProvider'
import { useCharge } from '../../state/ChargeProvider'
import { CAMPUS, isConfigured } from '../../config'
import type { ThemeColors } from '../../theme'

/**
 * 生活页：把原「水电」「充电」两个 Tab 合并到一页
 *
 * 洗浴热水 / 直饮水 / 电费 都进入 /utility（页内再用分段切换），
 * 电动车充电进入 /charge；洗衣暂无平台接口，先给出明确说明与配置位。
 */
export default function LifeScreen() {
  const { colors } = useTheme()
  const styles = useStyles()
  const insets = useSafeAreaInsets()
  const { qzhq, devices, card, elec, room } = useUtility()
  const { token: chargeToken, balance: chargeBalance } = useCharge()

  const roomLabel = room.room
    ? [room.xiaoquName, room.loudongName, room.roomName].filter(Boolean).join(' · ')
    : '未选择宿舍房间'

  const openUtility = (tab: 'shower' | 'drink' | 'elec') => {
    router.push({ pathname: '/utility', params: { tab } })
  }

  const openLaundry = () => {
    if (isConfigured(CAMPUS.laundry.entryUrl)) {
      router.push({
        pathname: '/webview',
        params: { url: CAMPUS.laundry.entryUrl, title: '共享洗衣' },
      })
      return
    }
    appAlert(
      '洗衣机入口还没接上',
      '本项目没有洗衣机平台的接口，也没有实测到学校洗衣服务的官方入口，所以这里不做猜测跳转。\n\n如果学校用某个小程序或网页洗衣服，把地址填到 src/config.ts 的 CAMPUS.laundry.entryUrl，这张卡片就会直达。',
    )
  }

  const cards = [
    {
      key: 'shower',
      icon: ShowerHead,
      color: colors.sky,
      bg: colors.skySoft,
      title: '洗浴热水',
      sub: devices.shower
        ? `已绑定：${devices.shower.customName || devices.shower.name}`
        : qzhq
          ? '已登录，尚未绑定热水表'
          : '未登录 · 需扫码绑定热水表',
      onPress: () => openUtility('shower'),
    },
    {
      key: 'drink',
      icon: GlassWater,
      color: colors.green,
      bg: colors.greenSoft,
      title: '直饮水',
      sub:
        devices.left || devices.right
          ? `已绑定 ${[devices.left, devices.right].filter(Boolean).length}/2 台饮水机`
          : qzhq
            ? '已登录，尚未绑定饮水机'
            : '未登录 · 需扫码绑定饮水机',
      onPress: () => openUtility('drink'),
    },
    {
      key: 'elec',
      icon: Zap,
      color: colors.amber,
      bg: colors.amber + '22',
      title: '电费',
      sub: elec
        ? `剩余 ${elec.surplus.toFixed(1)} 度`
        : card
          ? `${roomLabel} · 未读取电量`
          : '未登录一卡通 · 需先登录',
      onPress: () => openUtility('elec'),
    },
    {
      key: 'laundry',
      icon: Shirt,
      color: colors.indigo,
      bg: colors.indigoSoft,
      title: '洗衣',
      sub: isConfigured(CAMPUS.laundry.entryUrl)
        ? '打开学校洗衣服务入口'
        : '入口待接入 · 点击查看说明',
      onPress: openLaundry,
    },
    {
      key: 'charge',
      icon: BatteryCharging,
      color: colors.green,
      bg: colors.greenSoft,
      title: '电动车充电',
      sub: chargeToken
        ? `钱包余额 ¥${Number(chargeBalance || 0).toFixed(2)}`
        : '未登录 · 扫码充电与账单',
      onPress: () => router.push('/charge'),
    },
  ]

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 92 }}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={colors.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 18 }]}
        >
          <View style={styles.heroBlob} />
          <Text style={styles.heroEyebrow}>LIFE SERVICES</Text>
          <Text style={styles.heroTitle}>生活</Text>
          <Text style={styles.heroSub} numberOfLines={1}>
            {roomLabel}
          </Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>一卡通余额</Text>
              <Text style={styles.heroStatValue}>
                {card ? `¥${card.balance.toFixed(2)}` : '未登录'}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>宿舍电量</Text>
              <Text style={styles.heroStatValue}>
                {elec ? `${elec.surplus.toFixed(1)} 度` : '--'}
              </Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.groupHead}>
            <Text style={styles.groupTitle}>用水与用电</Text>
            <Text style={styles.groupMeta}>
              {qzhq ? '趣智热水已登录' : '按需登录'}
            </Text>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.line },
            ]}
          >
            {cards.map((item, index) => {
              const Icon = item.icon
              return (
                <Pressable
                  key={item.key}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.row,
                    index === cards.length - 1 && styles.rowLast,
                    { borderBottomColor: colors.line },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <View style={[styles.rowIcon, { backgroundColor: item.bg }]}>
                    <Icon size={16} color={item.color} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.rowLabel}>{item.title}</Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {item.sub}
                    </Text>
                  </View>
                  <ChevronRight size={15} color={colors.subtle} />
                </Pressable>
              )
            })}
          </View>

          <View style={styles.note}>
            <Droplets size={12} color={colors.subtle} />
            <Text style={styles.noteText}>
              洗浴热水、直饮水、电费沿用上游项目的趣智热水 / 一卡通平台适配，
              新技术学院是否同平台尚未实测；登录失败会给出原始错误，不会伪造数据。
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
    hero: {
      paddingHorizontal: 18,
      paddingBottom: 40,
      borderBottomLeftRadius: 30,
      borderBottomRightRadius: 30,
      overflow: 'hidden',
    },
    heroBlob: {
      position: 'absolute',
      width: 190,
      height: 190,
      borderRadius: 95,
      right: -70,
      top: -80,
      backgroundColor: 'rgba(255,255,255,0.12)',
    },
    heroEyebrow: {
      color: 'rgba(255,255,255,0.7)',
      fontSize: 8.5,
      fontWeight: '800',
      letterSpacing: 2,
    },
    heroTitle: { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4 },
    heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 10, marginTop: 5 },
    heroStats: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: 16,
      paddingVertical: 10,
      paddingHorizontal: 13,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.14)',
    },
    heroStat: { flex: 1 },
    heroStatLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 8.5, fontWeight: '700' },
    heroStatValue: { color: '#fff', fontSize: 15, fontWeight: '800', marginTop: 3 },
    heroDivider: {
      width: StyleSheet.hairlineWidth,
      height: 26,
      backgroundColor: 'rgba(255,255,255,0.3)',
      marginHorizontal: 12,
    },
    body: { paddingHorizontal: 14, marginTop: -20 },
    groupHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 16,
      marginBottom: 8,
      marginHorizontal: 3,
    },
    groupTitle: { color: colors.muted, fontSize: 10.5, fontWeight: '800' },
    groupMeta: { color: colors.muted, fontSize: 9, fontWeight: '700' },
    card: {
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 13,
      shadowColor: colors.shadow,
      shadowOpacity: 0.05,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 5 },
      elevation: 2,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    rowLast: { borderBottomWidth: 0 },
    rowIcon: {
      width: 32,
      height: 32,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowLabel: { color: colors.text, fontSize: 12, fontWeight: '800' },
    rowSub: { marginTop: 2, color: colors.muted, fontSize: 8.8, lineHeight: 13 },
    note: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
      marginTop: 12,
      paddingHorizontal: 6,
    },
    noteText: { flex: 1, color: colors.subtle, fontSize: 8.8, lineHeight: 14 },
  })
}

function useStyles() {
  const { colors } = useTheme()
  return useMemo(() => createStyles(colors), [colors])
}
