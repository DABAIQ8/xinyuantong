import type { WeatherLocation } from '../types'

/** 天气固定定位到湖北工程学院新技术学院（孝感市孝南区学院路 158 号）。 */
export const SCHOOL_LOCATION: WeatherLocation = {
  id: 'xjsxy',
  name: '湖北工程学院新技术学院',
  city: '孝感市',
  province: '湖北省',
  lat: 30.933497,
  lon: 113.905348,
  source: 'default',
}

export const DEFAULT_LOCATION = SCHOOL_LOCATION
