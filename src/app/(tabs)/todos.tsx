import { useCallback, useEffect, useMemo, useState } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import DateTimePicker, {
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker'
import { LinearGradient } from 'expo-linear-gradient'
import { StatusBar } from 'expo-status-bar'
import {
  Bell,
  CalendarDays,
  Check,
  ClipboardList,
  Plus,
  Trash2,
} from 'lucide-react-native'
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { appAlert } from '../../components/AppDialog'
import { EmptyHint, Segmented, Sheet } from '../../components/ui'
import { useTheme } from '../../state/ThemeProvider'
import {
  cancelReminder,
  installNotificationHandler,
  requestPermission,
  scheduleReminder,
} from '../../services/notifications'
import { isoDate, parseISODate } from '../../utils/date'
import type { ThemeColors } from '../../theme'

const STORAGE_KEY = 'xyt.todos.v1'

type Filter = 'all' | 'pending' | 'done'
type PickerKind = 'due' | 'remindDate' | 'remindTime'

interface TodoItem {
  id: string
  title: string
  note?: string
  done: boolean
  /** 截止日期，格式 yyyy-MM-dd，可空 */
  dueAt?: string | null
  /** 提醒时间戳（毫秒），可空 */
  remindAt?: number | null
  /** 已调度的本地通知 id，可空 */
  notificationId?: string | null
  createdAt: number
  updatedAt: number
}

interface EditorState {
  mode: 'create' | 'edit'
  id?: string
  title: string
  note: string
  dueAt: string | null
  remindEnabled: boolean
  remindAt: Date | null
}

const EMPTY_EDITOR: EditorState = {
  mode: 'create',
  title: '',
  note: '',
  dueAt: null,
  remindEnabled: false,
  remindAt: null,
}

function newId(): string {
  return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function normalize(raw: string | null): TodoItem[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const result: TodoItem[] = []
    for (const row of parsed) {
      const r = row as Partial<TodoItem>
      if (!r || typeof r.title !== 'string') continue
      result.push({
        id: typeof r.id === 'string' ? r.id : newId(),
        title: r.title,
        note: typeof r.note === 'string' ? r.note : undefined,
        done: r.done === true,
        dueAt: typeof r.dueAt === 'string' ? r.dueAt : null,
        remindAt: typeof r.remindAt === 'number' ? r.remindAt : null,
        notificationId:
          typeof r.notificationId === 'string' ? r.notificationId : null,
        createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      })
    }
    return result
  } catch {
    return []
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp)
  return `${date.getMonth() + 1}月${date.getDate()}日 ${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`
}

function formatDue(iso: string): string {
  const date = parseISODate(iso)
  return `${date.getMonth() + 1}月${date.getDate()}日`
}

function isOverdue(item: TodoItem): boolean {
  if (item.done || !item.dueAt) return false
  const due = parseISODate(item.dueAt)
  due.setHours(23, 59, 59, 999)
  return due.getTime() < Date.now()
}

interface ScheduledResult {
  notificationId: string | null
  denied: boolean
  failed: boolean
}

export default function TodosScreen() {
  const { colors } = useTheme()
  const styles = useStyles()
  const insets = useSafeAreaInsets()

  const [todos, setTodos] = useState<TodoItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [saving, setSaving] = useState(false)

  // 前台通知展示只安装一次；不在启动时申请任何权限
  useEffect(() => {
    installNotificationHandler()
  }, [])

  // 首屏水合：从本机读取已保存的待办
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY)
        if (!cancelled) setTodos(normalize(raw))
      } catch {
        /* 读取失败按空列表处理 */
      } finally {
        if (!cancelled) setHydrated(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  // 任何变更后写回本机
  useEffect(() => {
    if (!hydrated) return
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(todos)).catch(() => undefined)
  }, [todos, hydrated])

  /** 调度一条本地提醒；只有提醒时间存在且在未来时才申请通知权限 */
  const scheduleFor = useCallback(
    async (input: {
      id: string
      title: string
      note?: string
      remindAt: number | null
    }): Promise<ScheduledResult> => {
      if (!input.remindAt) return { notificationId: null, denied: false, failed: false }
      if (input.remindAt <= Date.now()) {
        return { notificationId: null, denied: false, failed: true }
      }
      const granted = await requestPermission()
      if (!granted) return { notificationId: null, denied: true, failed: false }
      const notificationId = await scheduleReminder({
        todoId: input.id,
        title: `待办提醒：${input.title}`,
        body: input.note?.trim() || '这条待办到了设定的提醒时间',
        date: new Date(input.remindAt),
      })
      return { notificationId, denied: false, failed: !notificationId }
    },
    [],
  )

  const reportReminder = useCallback((scheduled: ScheduledResult) => {
    if (scheduled.denied) {
      appAlert(
        '已保存，但提醒未开启',
        '系统通知权限被拒绝，所以这条待办不会弹出提醒。你可以到「系统设置 → 应用 → 新院通 → 通知」里打开权限后，再编辑这条待办重新设置提醒时间。',
      )
    } else if (scheduled.failed) {
      appAlert(
        '已保存，但提醒时间无效',
        '提醒时间早于当前时间时系统不会调度通知，请改成一个未来的时间。',
      )
    }
  }, [])

  const openCreate = useCallback(() => {
    setEditor({ ...EMPTY_EDITOR })
    setPicker(null)
  }, [])

  const openEdit = useCallback((item: TodoItem) => {
    setEditor({
      mode: 'edit',
      id: item.id,
      title: item.title,
      note: item.note ?? '',
      dueAt: item.dueAt ?? null,
      remindEnabled: Boolean(item.remindAt),
      remindAt: item.remindAt ? new Date(item.remindAt) : null,
    })
    setPicker(null)
  }, [])

  const onPickerChange = (event: DateTimePickerEvent, value?: Date) => {
    const kind = picker
    setPicker(null)
    if (event.type !== 'set' || !value || !kind || !editor) return
    if (kind === 'due') {
      setEditor({ ...editor, dueAt: isoDate(value) })
      return
    }
    const base = editor.remindAt ? new Date(editor.remindAt) : new Date()
    if (kind === 'remindDate') {
      base.setFullYear(value.getFullYear(), value.getMonth(), value.getDate())
    } else {
      base.setHours(value.getHours(), value.getMinutes(), 0, 0)
    }
    setEditor({ ...editor, remindAt: base })
  }

  const save = useCallback(async () => {
    if (!editor || saving) return
    const title = editor.title.trim()
    if (!title) {
      appAlert('还没有写内容', '先给这条待办起个标题再保存。')
      return
    }
    setSaving(true)
    try {
      const remindAt =
        editor.remindEnabled && editor.remindAt ? editor.remindAt.getTime() : null

      if (editor.mode === 'edit' && editor.id) {
        const current = todos.find((t) => t.id === editor.id)
        if (!current) return
        // 先取消旧调度，再按新的提醒时间重新安排
        await cancelReminder(current.notificationId)
        const scheduled = await scheduleFor({
          id: current.id,
          title,
          note: editor.note,
          remindAt,
        })
        setTodos((prev) =>
          prev.map((t) =>
            t.id === editor.id
              ? {
                  ...t,
                  title,
                  note: editor.note.trim() || undefined,
                  dueAt: editor.dueAt,
                  remindAt,
                  notificationId: scheduled.notificationId,
                  updatedAt: Date.now(),
                }
              : t,
          ),
        )
        reportReminder(scheduled)
      } else {
        const id = newId()
        const scheduled = await scheduleFor({ id, title, note: editor.note, remindAt })
        setTodos((prev) => [
          {
            id,
            title,
            note: editor.note.trim() || undefined,
            done: false,
            dueAt: editor.dueAt,
            remindAt,
            notificationId: scheduled.notificationId,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          ...prev,
        ])
        reportReminder(scheduled)
      }
      setEditor(null)
    } finally {
      setSaving(false)
    }
  }, [editor, saving, todos, scheduleFor, reportReminder])

  const complete = useCallback(async (item: TodoItem) => {
    await cancelReminder(item.notificationId)
    setTodos((prev) =>
      prev.map((t) =>
        t.id === item.id
          ? { ...t, done: true, notificationId: null, updatedAt: Date.now() }
          : t,
      ),
    )
  }, [])

  const uncomplete = useCallback(
    async (item: TodoItem) => {
      const scheduled = await scheduleFor({
        id: item.id,
        title: item.title,
        note: item.note,
        remindAt: item.remindAt ?? null,
      })
      setTodos((prev) =>
        prev.map((t) =>
          t.id === item.id
            ? {
                ...t,
                done: false,
                notificationId: scheduled.notificationId,
                updatedAt: Date.now(),
              }
            : t,
        ),
      )
    },
    [scheduleFor],
  )

  // 完成需要二次确认；取消完成直接恢复，提醒时间仍在未来则重新排一次
  const askToggle = useCallback(
    (item: TodoItem) => {
      if (item.done) {
        void uncomplete(item)
        return
      }
      appAlert('标记为已完成', `「${item.title}」完成后，已排的提醒会一并取消。`, [
        { text: '取消', style: 'cancel' },
        { text: '完成', onPress: () => void complete(item) },
      ])
    },
    [complete, uncomplete],
  )

  const remove = useCallback(async (item: TodoItem) => {
    await cancelReminder(item.notificationId)
    setTodos((prev) => prev.filter((t) => t.id !== item.id))
  }, [])

  // 删除需要二次确认
  const askDelete = useCallback(
    (item: TodoItem) => {
      appAlert('删除这条待办', `「${item.title}」将被删除，已排的提醒也会一并取消。`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => void remove(item),
        },
      ])
    },
    [remove],
  )

  const visible = useMemo(() => {
    const list = [...todos].sort((a, b) => {
      if (a.done !== b.done) return a.done ? 1 : -1
      const aDue = a.dueAt ? parseISODate(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER
      const bDue = b.dueAt ? parseISODate(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER
      if (aDue !== bDue) return aDue - bDue
      return b.createdAt - a.createdAt
    })
    if (filter === 'pending') return list.filter((t) => !t.done)
    if (filter === 'done') return list.filter((t) => t.done)
    return list
  }, [todos, filter])

  const pendingCount = todos.filter((t) => !t.done).length
  const doneCount = todos.length - pendingCount

  const openRemindDatePicker = () => {
    setPicker('remindDate')
  }

  const openRemindTimePicker = () => {
    if (!editor) return
    if (!editor.remindAt) {
      const base = new Date()
      base.setSeconds(0, 0)
      setEditor({ ...editor, remindAt: base })
    }
    setPicker('remindTime')
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 108 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <LinearGradient
          colors={colors.hero}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.hero, { paddingTop: insets.top + 18 }]}
        >
          <View style={styles.heroBlob} />
          <Text style={styles.heroEyebrow}>MY TASKS</Text>
          <Text style={styles.heroTitle}>待办事项</Text>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>待完成</Text>
              <Text style={styles.heroStatValue}>{pendingCount}</Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <Text style={styles.heroStatLabel}>已完成</Text>
              <Text style={styles.heroStatValue}>{doneCount}</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          <Segmented<Filter>
            options={[
              { value: 'all', label: '全部' },
              { value: 'pending', label: '未完成' },
              { value: 'done', label: '已完成' },
            ]}
            value={filter}
            onChange={setFilter}
          />

          {!hydrated ? (
            <Text style={styles.loadingText}>正在读取本机待办…</Text>
          ) : visible.length ? (
            <View style={{ marginTop: 12, gap: 9 }}>
              {visible.map((item) => {
                const overdue = isOverdue(item)
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.todoCard,
                      { backgroundColor: colors.surface, borderColor: colors.line },
                      item.done && { opacity: 0.62 },
                    ]}
                  >
                    <Pressable
                      onPress={() => askToggle(item)}
                      hitSlop={8}
                      accessibilityLabel={item.done ? '标记为未完成' : '标记为已完成'}
                      style={[
                        styles.checkbox,
                        {
                          borderColor: item.done ? colors.green : colors.line,
                          backgroundColor: item.done ? colors.green : 'transparent',
                        },
                      ]}
                    >
                      {item.done ? <Check size={13} color={colors.onAccent} /> : null}
                    </Pressable>

                    <Pressable
                      onPress={() => openEdit(item)}
                      style={({ pressed }) => [{ flex: 1, minWidth: 0 }, pressed && { opacity: 0.7 }]}
                    >
                      <Text
                        style={[
                          styles.todoTitle,
                          { color: colors.text },
                          item.done && {
                            textDecorationLine: 'line-through',
                            color: colors.subtle,
                          },
                        ]}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>
                      {item.note ? (
                        <Text style={styles.todoNote} numberOfLines={2}>
                          {item.note}
                        </Text>
                      ) : null}
                      <View style={styles.metaRow}>
                        {item.dueAt ? (
                          <View
                            style={[
                              styles.chip,
                              { backgroundColor: overdue ? colors.redSoft : colors.surfaceAlt },
                            ]}
                          >
                            <CalendarDays
                              size={10}
                              color={overdue ? colors.red : colors.muted}
                            />
                            <Text
                              style={[
                                styles.chipText,
                                { color: overdue ? colors.red : colors.muted },
                              ]}
                            >
                              {overdue ? '已逾期 · ' : '截止 '}
                              {formatDue(item.dueAt)}
                            </Text>
                          </View>
                        ) : null}
                        {item.remindAt ? (
                          <View style={[styles.chip, { backgroundColor: colors.indigoSoft }]}>
                            <Bell size={10} color={colors.indigo} />
                            <Text style={[styles.chipText, { color: colors.indigo }]}>
                              {`已设提醒 · ${formatDateTime(item.remindAt)}`}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </Pressable>

                    <Pressable
                      onPress={() => askDelete(item)}
                      hitSlop={8}
                      style={styles.deleteBtn}
                      accessibilityLabel="删除待办"
                    >
                      <Trash2 size={15} color={colors.subtle} />
                    </Pressable>
                  </View>
                )
              })}
            </View>
          ) : (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.line },
              ]}
            >
              <EmptyHint
                icon={ClipboardList}
                title={filter === 'done' ? '还没有已完成的待办' : '这里还没有待办'}
                text={
                  filter === 'done'
                    ? '完成一条待办后会出现在这里，方便回看。'
                    : '点右下角的加号记一件事，可以设置截止日期和提醒时间。'
                }
              />
            </View>
          )}

          <Text style={styles.note}>
            待办与提醒只保存在这台手机上，不上传、不与教务或学校系统同步；卸载或清除应用数据会一起删除。
          </Text>
        </View>
      </ScrollView>

      <Pressable
        onPress={openCreate}
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: colors.indigo, bottom: insets.bottom + 24 },
          pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
        ]}
        accessibilityLabel="新增待办"
      >
        <Plus size={22} color={colors.onAccent} />
      </Pressable>

      <Sheet
        visible={Boolean(editor)}
        onClose={() => {
          setEditor(null)
          setPicker(null)
        }}
        title={editor?.mode === 'edit' ? '编辑待办' : '新增待办'}
        subtitle="标题必填，截止日期与提醒时间都可以不设"
      >
        {editor ? (
          <View>
            <Text style={styles.fieldLabel}>要做什么</Text>
            <TextInput
              value={editor.title}
              onChangeText={(text) => setEditor({ ...editor, title: text })}
              placeholder="例如：交数字电路实验报告"
              placeholderTextColor={colors.subtle}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.line },
              ]}
              maxLength={80}
            />

            <Text style={styles.fieldLabel}>备注（可选）</Text>
            <TextInput
              value={editor.note}
              onChangeText={(text) => setEditor({ ...editor, note: text })}
              placeholder="补充说明、地点、要带的东西…"
              placeholderTextColor={colors.subtle}
              multiline
              style={[
                styles.input,
                styles.textarea,
                { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.line },
              ]}
              maxLength={300}
            />

            <View style={styles.settingRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.settingLabel}>截止日期</Text>
                <Text style={styles.settingSub}>
                  {editor.dueAt ? formatDue(editor.dueAt) : '不设置'}
                </Text>
              </View>
              <Pressable
                onPress={() => setPicker('due')}
                style={[styles.smallBtn, { backgroundColor: colors.indigoSoft }]}
              >
                <Text style={[styles.smallBtnText, { color: colors.indigo }]}>
                  {editor.dueAt ? '修改' : '选择'}
                </Text>
              </Pressable>
              {editor.dueAt ? (
                <Pressable
                  onPress={() => setEditor({ ...editor, dueAt: null })}
                  style={[styles.smallBtn, { backgroundColor: colors.surfaceAlt }]}
                >
                  <Text style={[styles.smallBtnText, { color: colors.muted }]}>清除</Text>
                </Pressable>
              ) : null}
            </View>

            <View style={styles.settingRow}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.settingLabel}>提醒</Text>
                <Text style={styles.settingSub}>
                  {editor.remindEnabled && editor.remindAt
                    ? formatDateTime(editor.remindAt.getTime())
                    : '不提醒'}
                </Text>
              </View>
              <Switch
                value={editor.remindEnabled}
                onValueChange={(on) => {
                  const base = editor.remindAt ?? new Date()
                  base.setSeconds(0, 0)
                  setEditor({ ...editor, remindEnabled: on, remindAt: on ? base : null })
                }}
                trackColor={{ false: colors.line, true: colors.indigo }}
                thumbColor={colors.onAccent}
                ios_backgroundColor={colors.line}
                accessibilityLabel="提醒开关"
              />
            </View>

            {editor.remindEnabled ? (
              <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
                <Text style={[styles.settingLabel, { flex: 1 }]}>提醒时间</Text>
                <Pressable
                  onPress={openRemindDatePicker}
                  style={[styles.smallBtn, { backgroundColor: colors.indigoSoft }]}
                >
                  <Text style={[styles.smallBtnText, { color: colors.indigo }]}>日期</Text>
                </Pressable>
                <Pressable
                  onPress={openRemindTimePicker}
                  style={[styles.smallBtn, { backgroundColor: colors.indigoSoft }]}
                >
                  <Text style={[styles.smallBtnText, { color: colors.indigo }]}>时间</Text>
                </Pressable>
              </View>
            ) : null}

            <Text style={styles.hint}>
              提醒使用系统本地通知：只有在你打开提醒开关并选好时间后才会申请通知权限；拒绝后待办照样保存，只是不会弹提醒。
            </Text>

            <Pressable
              onPress={() => void save()}
              disabled={saving}
              style={({ pressed }) => [
                styles.saveBtn,
                { backgroundColor: colors.indigo },
                (pressed || saving) && { opacity: 0.75 },
              ]}
            >
              <Text style={[styles.saveBtnText, { color: colors.onAccent }]}>
                {saving ? '保存中…' : '保存'}
              </Text>
            </Pressable>

            {editor.mode === 'edit' && editor.id ? (
              <Pressable
                onPress={() => {
                  const item = todos.find((t) => t.id === editor.id)
                  setEditor(null)
                  setPicker(null)
                  if (item) askDelete(item)
                }}
                style={({ pressed }) => [
                  styles.deleteSheetBtn,
                  { backgroundColor: colors.redSoft },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.deleteSheetBtnText, { color: colors.red }]}>
                  删除这条待办
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Sheet>

      {picker === 'due' ? (
        <DateTimePicker
          value={editor?.dueAt ? parseISODate(editor.dueAt) : new Date()}
          mode="date"
          display="default"
          onChange={onPickerChange}
        />
      ) : null}
      {picker === 'remindDate' ? (
        <DateTimePicker
          value={editor?.remindAt ?? new Date()}
          mode="date"
          display="default"
          onChange={onPickerChange}
        />
      ) : null}
      {picker === 'remindTime' ? (
        <DateTimePicker
          value={editor?.remindAt ?? new Date()}
          mode="time"
          display="default"
          onChange={onPickerChange}
        />
      ) : null}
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
    heroStatValue: { color: '#fff', fontSize: 17, fontWeight: '800', marginTop: 3 },
    heroDivider: {
      width: StyleSheet.hairlineWidth,
      height: 26,
      backgroundColor: 'rgba(255,255,255,0.3)',
      marginHorizontal: 12,
    },
    body: { paddingHorizontal: 14, marginTop: -20 },
    loadingText: {
      marginTop: 18,
      textAlign: 'center',
      color: colors.muted,
      fontSize: 10.5,
    },
    todoCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
      padding: 13,
      borderRadius: 18,
      borderWidth: StyleSheet.hairlineWidth,
      shadowColor: colors.shadow,
      shadowOpacity: 0.05,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 5 },
      elevation: 2,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 8,
      borderWidth: 1.4,
      alignItems: 'center',
      justifyContent: 'center',
    },
    todoTitle: { fontSize: 12.5, fontWeight: '800', lineHeight: 18 },
    todoNote: { marginTop: 3, color: colors.muted, fontSize: 9.5, lineHeight: 14 },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 7 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 8,
    },
    chipText: { fontSize: 8.5, fontWeight: '700' },
    deleteBtn: { padding: 4 },
    emptyCard: {
      marginTop: 12,
      borderRadius: 20,
      borderWidth: StyleSheet.hairlineWidth,
    },
    note: {
      marginTop: 14,
      marginHorizontal: 4,
      color: colors.subtle,
      fontSize: 8.8,
      lineHeight: 14,
    },
    fab: {
      position: 'absolute',
      right: 18,
      width: 52,
      height: 52,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: colors.shadow,
      shadowOpacity: 0.25,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
    fieldLabel: {
      marginTop: 10,
      marginBottom: 6,
      color: colors.muted,
      fontSize: 10,
      fontWeight: '800',
    },
    input: {
      borderRadius: 13,
      borderWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 12,
    },
    textarea: { minHeight: 72, textAlignVertical: 'top' },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.line,
    },
    settingLabel: { color: colors.text, fontSize: 11.5, fontWeight: '800' },
    settingSub: { marginTop: 2, color: colors.muted, fontSize: 9.5 },
    smallBtn: {
      paddingHorizontal: 9,
      height: 26,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
    },
    smallBtnText: { fontSize: 9, fontWeight: '800' },
    hint: {
      marginTop: 11,
      color: colors.subtle,
      fontSize: 8.8,
      lineHeight: 14,
    },
    saveBtn: {
      marginTop: 14,
      height: 46,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveBtnText: { fontSize: 13, fontWeight: '800' },
    deleteSheetBtn: {
      marginTop: 10,
      height: 42,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteSheetBtnText: { fontSize: 12, fontWeight: '800' },
  })
}

function useStyles() {
  const { colors } = useTheme()
  return useMemo(() => createStyles(colors), [colors])
}
