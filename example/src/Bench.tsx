import React from 'react'
import {ScrollView, StyleSheet, Text, TouchableOpacity, View} from 'react-native'
import {IconView} from 'react-native-typed-icons'
import type {AppIconType} from 'react-native-typed-icons'

const COUNT = 500

const ICONS: AppIconType[] = [
  'badge_both',
  'ic_calendar',
  'letter',
  'some_icon',
  'wide_arrow',
  'wide_pill',
  'cube',
  'cube_photo'
]

const COLORS = ['#E0245E', '#3366FF', '#17A34A', '#F59E0B']

const DATA = Array.from({length: COUNT}, (_, i) => ({
  icon: ICONS[i % ICONS.length],
  color: COLORS[i % COLORS.length]
}))

let start = 0

export const Bench: React.FC = () => {
  const [shown, setShown] = React.useState(false)
  const [ms, setMs] = React.useState<number | null>(null)

  const run = () => {
    setShown(false)
    setMs(null)
    setTimeout(() => {
      start = performance.now()
      setShown(true)
    }, 50)
  }

  const onLayout = () => {
    if (!shown || ms !== null) return
    const value = Math.round(performance.now() - start)
    console.log(`[bench] mount-ms ${value}`)
    setMs(value)
  }

  React.useEffect(run, [])

  return (
    <View style={styles.root}>
      <Text style={styles.title}>Bench: {COUNT} icons</Text>
      <Text testID="example.bench.mount-time" style={styles.time}>
        {ms === null ? '...' : `${ms} ms`}
      </Text>
      <TouchableOpacity
        testID="example.bench.run"
        style={styles.button}
        onPress={run}
      >
        <Text style={styles.buttonText}>Run</Text>
      </TouchableOpacity>
      <ScrollView>
        {shown && (
          <View
            testID="example.bench.list"
            style={styles.list}
            onLayout={onLayout}
          >
            {DATA.map((d, i) => (
              <View key={i} style={styles.cell}>
                <IconView icon={d.icon} height={24} color={d.color} />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  )
}

Bench.displayName = 'Bench'

const styles = StyleSheet.create({
  root: {
    flex: 1,
    padding: 16
  },

  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1A1A1A'
  },

  time: {
    fontSize: 32,
    fontWeight: '700',
    color: '#3366FF',
    marginVertical: 8
  },

  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 12
  },

  buttonText: {
    color: '#FFFFFF',
    fontSize: 16
  },

  list: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },

  cell: {
    margin: 4
  }
})
