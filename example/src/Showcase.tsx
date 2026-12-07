import React from 'react'
import {ScrollView, StyleSheet, Text, View} from 'react-native'
import {IconView} from 'react-native-typed-icons'
import type {AppIconType} from 'react-native-typed-icons'

interface ItemProps {
  label: string
  children: React.ReactNode
}

const Item: React.FC<ItemProps> = (props) => (
  <View style={styles.item}>
    <View style={styles.box}>{props.children}</View>
    <Text style={styles.label}>{props.label}</Text>
  </View>
)

Item.displayName = 'Item'

interface SectionProps {
  title: string
  children: React.ReactNode
}

const Section: React.FC<SectionProps> = (props) => (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>{props.title}</Text>
    <View style={styles.row}>{props.children}</View>
  </View>
)

Section.displayName = 'Section'

const COLORS = ['#E0245E', '#3366FF', '#17A34A', '#F59E0B']

const RECOLOR: AppIconType[] = ['ic_calendar', 'letter']

export const Showcase: React.FC = () => (
  <ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.title}>react-native-typed-icons</Text>

    <Section title="Types">
      <Item label="svg fill">
        <IconView
          testID="example.showcase.icon.fill"
          icon="ic_calendar"
          size={48}
        />
      </Item>
      <Item label="svg stroke">
        <IconView
          testID="example.showcase.icon.stroke"
          icon="letter"
          size={48}
        />
      </Item>
      <Item label="svg both">
        <IconView
          testID="example.showcase.icon.both"
          icon="badge_both"
          size={48}
        />
      </Item>
      <Item label="png">
        <IconView testID="example.showcase.icon.png" icon="cube" size={48} />
      </Item>
      <Item label="jpg">
        <IconView
          testID="example.showcase.icon.jpg"
          icon="cube_photo"
          size={48}
        />
      </Item>
      <Item label="webp">
        <IconView
          testID="example.showcase.icon.webp"
          icon="cube_webp"
          size={48}
        />
      </Item>
    </Section>

    <Section title="color">
      {RECOLOR.map((icon) => (
        <View key={icon} style={styles.row}>
          {COLORS.map((c) => (
            <Item key={c} label={c}>
              <IconView
                testID={`example.showcase.icon.color.${icon}.${c.slice(1)}`}
                icon={icon}
                size={40}
                color={c}
              />
            </Item>
          ))}
        </View>
      ))}
    </Section>

    <Section title="stroke over color">
      <Item label="color + stroke">
        <IconView
          testID="example.showcase.icon.stroke-override"
          icon="badge_both"
          size={48}
          color="#F59E0B"
          stroke="#E0245E"
        />
      </Item>
      <Item label="color only">
        <IconView
          testID="example.showcase.icon.stroke-default"
          icon="badge_both"
          size={48}
          color="#F59E0B"
        />
      </Item>
      <Item label="stroke only">
        <IconView
          testID="example.showcase.icon.stroke-only"
          icon="letter"
          size={48}
          stroke="#3366FF"
        />
      </Item>
    </Section>

    <View style={styles.pair}>
      <Section title="multi-colour">
        <Item label="drawn">
          <IconView
            testID="example.showcase.icon.multi-drawn"
            icon="flag_tricolor"
            size={40}
          />
        </Item>
        <Item label="#3366FF">
          <IconView
            testID="example.showcase.icon.multi-color"
            icon="flag_tricolor"
            size={40}
            color="#3366FF"
          />
        </Item>
        <Item label="#E0245E">
          <IconView
            testID="example.showcase.icon.multi-color-2"
            icon="flag_tricolor"
            size={40}
            color="#E0245E"
          />
        </Item>
      </Section>

      <Section title="translucent">
        <Item label="drawn">
          <IconView
            testID="example.showcase.icon.deposit-drawn"
            icon="deposit"
            size={40}
          />
        </Item>
        <Item label="#17A34A">
          <IconView
            testID="example.showcase.icon.deposit-color"
            icon="deposit"
            size={40}
            color="#17A34A"
          />
        </Item>
        <Item label="#E0245E">
          <IconView
            testID="example.showcase.icon.deposit-color-2"
            icon="deposit"
            size={40}
            color="#E0245E"
          />
        </Item>
      </Section>
    </View>

    <Section title="sizes">
      <Item label="size 48">
        <IconView
          testID="example.showcase.icon.size"
          icon="some_icon"
          size={48}
          color="#3366FF"
        />
      </Item>
      <Item label="width 72">
        <IconView
          testID="example.showcase.icon.width"
          icon="wide_pill"
          width={72}
          color="#17A34A"
        />
      </Item>
      <Item label="height 12">
        <IconView
          testID="example.showcase.icon.height"
          icon="wide_pill"
          height={12}
          color="#E0245E"
        />
      </Item>
    </Section>

    <Section title="style">
      <Item label="plain">
        <IconView
          testID="example.showcase.icon.style-plain"
          icon="some_icon"
          size={40}
          color="#3366FF"
        />
      </Item>
      <Item label="opacity 0.5">
        <IconView
          testID="example.showcase.icon.style-opacity"
          icon="some_icon"
          size={40}
          color="#3366FF"
          style={{opacity: 0.5}}
        />
      </Item>
      <Item label="arrow">
        <IconView
          testID="example.showcase.icon.style-arrow"
          icon="wide_arrow"
          width={64}
          color="#E0245E"
        />
      </Item>
      <Item label="mirrored (scaleX -1)">
        <IconView
          testID="example.showcase.icon.style-mirrored"
          icon="wide_arrow"
          width={64}
          color="#E0245E"
          style={{transform: [{scaleX: -1}]}}
        />
      </Item>
    </Section>

    <Section title="wide">
      <Item label="wide_arrow 64x16">
        <IconView
          testID="example.showcase.icon.wide-arrow"
          icon="wide_arrow"
          width={128}
          color="#3366FF"
        />
      </Item>
      <Item label="wide_pill 48x16">
        <IconView
          testID="example.showcase.icon.wide-pill"
          icon="wide_pill"
          width={96}
          color="#F59E0B"
        />
      </Item>
    </Section>
  </ScrollView>
)

Showcase.displayName = 'Showcase'

const styles = StyleSheet.create({
  content: {
    padding: 12,
    paddingBottom: 12
  },

  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 0
  },

  section: {
    marginTop: 8
  },

  pair: {
    flexDirection: 'row',
    justifyContent: 'space-between'
  },

  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#888888',
    textTransform: 'uppercase',
    marginBottom: 4
  },

  row: {
    flexDirection: 'row',
    flexWrap: 'wrap'
  },

  item: {
    alignItems: 'center',
    marginRight: 14,
    marginBottom: 4
  },

  box: {
    minHeight: 44,
    justifyContent: 'center'
  },

  label: {
    fontSize: 11,
    color: '#555555',
    marginTop: 4
  }
})
