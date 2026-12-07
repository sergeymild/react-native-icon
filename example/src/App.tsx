import React from 'react'
import {SafeAreaView, StyleSheet, Text, TouchableOpacity, View} from 'react-native'
import {Showcase} from './Showcase'
import {Bench} from './Bench'

type Tab = 'showcase' | 'bench'

const TABS: Tab[] = ['showcase', 'bench']

export default function App() {
  const [tab, setTab] = React.useState<Tab>('showcase')

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.body}>
        {tab === 'showcase' && <Showcase />}
        {tab === 'bench' && <Bench />}
      </View>
      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity
            key={t}
            testID={`example.tab.${t}`}
            style={styles.tab}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.tabText, tab === t && styles.tabActive]}>
              {t === 'showcase' ? 'Showcase' : 'Bench'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF'
  },

  body: {
    flex: 1
  },

  tabs: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#CCCCCC'
  },

  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14
  },

  tabText: {
    fontSize: 16,
    color: '#888888'
  },

  tabActive: {
    color: '#1A1A1A',
    fontWeight: '700'
  }
})
