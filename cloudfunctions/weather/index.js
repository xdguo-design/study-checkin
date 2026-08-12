// 云函数：天气代理
// 小程序 wx.request 受 request 合法域名白名单限制，且境外域名（open-meteo）
// 无法完成备案加入白名单；云函数服务端发起 HTTP 请求不受该限制。
const https = require('https')
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const BASE = 'https://api.open-meteo.com/v1/forecast'
const GEO_BASE = 'https://api.bigdatacloud.net/data/reverse-geocode-client'

// 默认请求参数（前端未传定位时回退，北京坐标）
const DEFAULT_PARAMS = {
  latitude: 39.9042,
  longitude: 116.4074,
  current: 'temperature_2m,relative_humidity_2m,weather_code',
  timezone: 'auto',
  forecast_days: 1
}

function request(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error(`HTTP ${res.statusCode}`))
          return
        }
        try {
          resolve(JSON.parse(body))
        } catch (e) {
          reject(e)
        }
      })
    }).on('error', reject)
  })
}

// 免费逆地理编码（BigDataCloud，无需 key），反查城市名；失败由调用方降级
function reverseGeocode(latitude, longitude) {
  return request(`${GEO_BASE}?latitude=${latitude}&longitude=${longitude}&localityLanguage=zh`)
    .then((d) => {
      const city = d.city || d.locality || d.principalSubdivision || ''
      return city || '当前位置'
    })
}

exports.main = async (event = {}) => {
  // 前端 wx.getLocation 传入用户坐标，未传则回退默认北京坐标
  const lat = typeof event.latitude === 'number' ? event.latitude : DEFAULT_PARAMS.latitude
  const lon = typeof event.longitude === 'number' ? event.longitude : DEFAULT_PARAMS.longitude
  const params = Object.assign({}, DEFAULT_PARAMS, { latitude: lat, longitude: lon }, event.params || {})
  const qs = Object.keys(params)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&')

  const forecast = await request(`${BASE}?${qs}`)

  // 逆地理编码拿城市名，失败不阻塞天气返回（前端显示"当前位置"）
  let city = '当前位置'
  try {
    city = await reverseGeocode(lat, lon)
  } catch (e) {
    console.warn('[weather] reverse geocode failed:', e.message)
  }

  return Object.assign({}, forecast, { city })
}
