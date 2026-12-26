import { Tabs } from 'expo-router'
import {
  CalendarDays,
  Droplets,
  LayoutGrid,
  ListChecks,
  UserRound,
} from 'lucide-react-native'
import { FEATURES } from '../../features'
import { useTheme } from '../../state/ThemeProvider'

/**
 * 底部导航固定 5 个入口：课表｜生活｜待办事项｜服务大厅｜我的
 *
 * 说明：
 * - 原来的「水电」「充电」两个 Tab 已合并进「生活」，生活页内部用卡片与分段区分
 *   洗浴热水 / 直饮水 / 电费 / 洗衣 / 电动车充电，不再重复占用 Tab。
 * - 旧的水电、充电页面改为普通路由（/utility、/charge），由生活页卡片进入。
 */
export default function TabsLayout() {
  const { colors } = useTheme()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.indigo,
        tabBarInactiveTintColor: colors.subtle,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700' },
        tabBarStyle: {
          height: 64,
          paddingTop: 6,
          borderTopColor: colors.line,
          backgroundColor: colors.surface,
        },
      }}
    >
      <Tabs.Screen
        name="timetable"
        options={{
          title: '课表',
          href: FEATURES.timetable ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <CalendarDays size={size} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tabs.Screen
        name="life"
        options={{
          title: '生活',
          href: FEATURES.life ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <Droplets size={size} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tabs.Screen
        name="todos"
        options={{
          title: '待办事项',
          href: FEATURES.todos ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <ListChecks size={size} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tabs.Screen
        name="services"
        options={{
          title: '服务大厅',
          href: FEATURES.services ? undefined : null,
          tabBarIcon: ({ color, size }) => (
            <LayoutGrid size={size} color={color} strokeWidth={2.1} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '我的',
          tabBarIcon: ({ color, size }) => (
            <UserRound size={size} color={color} strokeWidth={2.1} />
          ),
        }}
      />
    </Tabs>
  )
}
