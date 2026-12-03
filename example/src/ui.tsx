import { useMemo, type ReactNode } from 'react'
import { Platform } from 'nitro-ui-core'
import { TapGestureRecognizer, Text, View } from 'nitro-ui-renderer'

export const ios = Platform.OS === 'ios'

/** One accent, one neutral ramp, two radii. */
export const palette = (dark: boolean) => ({
  background: dark ? 0x0e0f11ff : 0xf4f4f2ff,
  surface: dark ? 0x1a1c1fff : 0xffffffff,
  label: dark ? 0xf2f3f0ff : 0x131416ff,
  secondary: dark ? 0x9a9ea4ff : 0x5d6168ff,
  line: dark ? 0x2a2d31ff : 0xe7e7e3ff,
  accent: dark ? 0x6fd6a8ff : 0x0b6b4aff,
  onAccent: dark ? 0x06281bff : 0xffffffff,
  tint: dark ? 0x1d332aff : 0xe3f0eaff,
  danger: dark ? 0xff8f85ff : 0xb3261eff,
})
export type Colors = ReturnType<typeof palette>

export const radius = { card: 20, control: 14 }

export function useTap(onPress: () => void) {
  return useMemo(() => {
    const tap = new TapGestureRecognizer()
    tap.onTap = onPress
    return [tap]
  }, [onPress])
}

export function Button({ title, onPress, colors, kind = 'tonal', flex }: {
  title: string; onPress: () => void; colors: Colors; kind?: 'filled' | 'tonal' | 'danger'; flex?: number
}) {
  const gestures = useTap(onPress)
  const filled = kind === 'filled'
  return (
    <View
      gestureRecognizers={gestures}
      style={{ background: filled ? colors.accent : colors.tint, cornerRadius: radius.control }}
      layout={{ flex, height: 48, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text fontSize={15} fontWeight="semibold" color={filled ? colors.onAccent : kind === 'danger' ? colors.danger : colors.accent}>
        {title}
      </Text>
    </View>
  )
}

export function Card({ colors, children, gap = 12 }: { colors: Colors; children: ReactNode; gap?: number }) {
  return (
    <View style={{ background: colors.surface, cornerRadius: radius.card }} layout={{ padding: 16, gap }}>
      {children}
    </View>
  )
}

export function Avatar({ name, colors, size = 44 }: { name: string; colors: Colors; size?: number }) {
  const initials = name.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')
  return (
    <View
      style={{ background: colors.tint, cornerRadius: size / 2 }}
      layout={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text fontSize={Math.round(size * 0.36)} fontWeight="semibold" color={colors.accent}>{initials || '#'}</Text>
    </View>
  )
}
