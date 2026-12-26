import { Platform } from 'react-native'
import * as Notifications from 'expo-notifications'

/**
 * 本地通知能力封装（只用于「待办事项」的本地提醒）
 *
 * 约束：
 * - 不在首次启动时申请权限，只有用户真的设置了提醒时间才申请；
 * - 权限被拒绝时不阻塞待办本身，界面仍保留应用内提醒（列表红点/到期标识）；
 * - 通知完全由本机调度，不经过任何服务器。
 */

export const TODO_CHANNEL_ID = 'todo-reminders'

/**
 * 直接写数值，避免 eslint 的 import/namespace 规则无法解析 `export *` 出来的枚举：
 * AndroidImportance.DEFAULT = 5，AndroidNotificationVisibility.PRIVATE = 2。
 */
const ANDROID_IMPORTANCE_DEFAULT = 5
const ANDROID_VISIBILITY_PRIVATE = 2

let handlerInstalled = false

/** 应用在前台时也把提醒显示出来，否则前台收到通知会静默 */
export function installNotificationHandler(): void {
  if (handlerInstalled) return
  handlerInstalled = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  })
}

/** Android 8+ 需要先建渠道，否则通知不显示 */
export async function ensureAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return
  try {
    await Notifications.setNotificationChannelAsync(TODO_CHANNEL_ID, {
      name: '待办提醒',
      description: '待办事项到点提醒',
      importance: ANDROID_IMPORTANCE_DEFAULT,
      vibrationPattern: [0, 200, 120, 200],
      lockscreenVisibility: ANDROID_VISIBILITY_PRIVATE,
    })
  } catch {
    /* 渠道创建失败不影响后续流程，调度时会再报错 */
  }
}

export type PermissionState = 'granted' | 'denied' | 'undetermined' | 'unsupported'

/** 只查询当前权限，不弹窗 */
export async function getPermissionState(): Promise<PermissionState> {
  try {
    const settings = await Notifications.getPermissionsAsync()
    if (settings.granted) return 'granted'
    if (settings.canAskAgain) return 'undetermined'
    return 'denied'
  } catch {
    return 'unsupported'
  }
}

/** 申请权限；只有用户主动设置提醒时才会调用 */
export async function requestPermission(): Promise<boolean> {
  try {
    await ensureAndroidChannel()
    const settings = await Notifications.getPermissionsAsync()
    if (settings.granted) return true
    if (!settings.canAskAgain) return false
    const asked = await Notifications.requestPermissionsAsync()
    return Boolean(asked.granted)
  } catch {
    return false
  }
}

export interface ReminderInput {
  /** 本地待办 id，用于定位（不进入通知正文） */
  todoId: string
  title: string
  body?: string
  /** 提醒触发时间 */
  date: Date
}

/**
 * 调度一条本地提醒，返回通知 id（失败返回 null）
 * 失败原因通常是权限被拒绝或系统拒绝调度（例如时间已经过去）。
 */
export async function scheduleReminder(
  input: ReminderInput,
): Promise<string | null> {
  if (input.date.getTime() <= Date.now()) return null
  try {
    await ensureAndroidChannel()
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: input.title,
        body: input.body ?? '待办事项提醒',
        sound: true,
        data: { todoId: input.todoId, kind: 'todo' },
        ...(Platform.OS === 'android' ? { channelId: TODO_CHANNEL_ID } : {}),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: input.date,
        ...(Platform.OS === 'android' ? { channelId: TODO_CHANNEL_ID } : {}),
      },
    })
    return id
  } catch {
    return null
  }
}

/** 取消一条已调度的提醒，忽略不存在的情况 */
export async function cancelReminder(notificationId?: string | null): Promise<void> {
  if (!notificationId) return
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId)
  } catch {
    /* 已经触发或被系统清理，忽略 */
  }
}

/** 全部取消（清除数据 / 关闭功能时使用） */
export async function cancelAllReminders(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync()
  } catch {
    /* 忽略 */
  }
}
