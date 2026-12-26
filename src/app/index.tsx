import { Redirect } from 'expo-router'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useApp } from '../state/AppProvider'
import { useTheme } from '../state/ThemeProvider'
import { useUtility } from '../state/UtilityProvider'

/**
 * 启动落点：直接进「课表」Tab。
 *
 * 这里刻意不再强制跳转登录页：课表、待办、服务大厅都不需要先登录才能看，
 * 各功能在自己页面里按需申请登录，避免一打开 App 就被拦在登录页。
 */
export default function Index() {
  const { hydrated } = useApp()
  const { hydrated: utilityHydrated } = useUtility()
  const { colors } = useTheme()

  if (!hydrated || !utilityHydrated) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.indigo} />
      </View>
    )
  }

  return <Redirect href="/(tabs)/timetable" />
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
