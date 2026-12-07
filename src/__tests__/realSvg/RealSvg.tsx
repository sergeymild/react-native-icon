import React from 'react'
import Svg, { Path } from 'react-native-svg'

const RealSvg = (props: any) => (
  <Svg viewBox="0 0 24 24" {...props}>
    <Path d="M0 0h24v24H0z" fill="#000" />
  </Svg>
)

export default RealSvg
