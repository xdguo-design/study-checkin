// 云函数：天气代理
// 小程序 wx.request 受 request 合法域名白名单限制，且境外域名（open-meteo）
// 无法完成备案加入白名单；云函数服务端发起 HTTP 请求不受该限制。
const https = require('https')
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

const BASE = 'https://api.open-meteo.com/v1/forecast'

// 默认请求参数（与前端原 wx.request 保持一致，北京坐标）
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
          reject(new Error(`open-meteo HTTP ${res.statusCode}`))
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

exports.main = async (event = {}) => {
  const params = Object.assign({}, DEFAULT_PARAMS, event.params || {})
  const qs = Object.keys(params)
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(params[k])}`)
    .join('&')
  return request(`${BASE}?${qs}`)
}
