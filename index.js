/**
 * Aliyun cash-coupon balance plugin - Host half.
 *
 * Exposes two authenticated web routes that the Client half calls:
 *   GET  /plugins/<pkg>/config -> { configured, accessKeyId }
 *   POST /plugins/<pkg>/config -> save (or clear) the AccessKey pair locally
 *   POST /plugins/<pkg>/query  -> QueryCashCoupons for the stored/current AccessKey
 *
 * The AccessKey pair is stored as a DSH credential record (grant payload) through
 * `ctx.credentials`, so the Secret never leaves this machine and is never returned
 * to the browser. The Aliyun call uses the BSS OpenAPI 2017-12-14 RPC signature
 * (HMAC-SHA1) against https://business.aliyuncs.com/.
 */
import { createHmac, randomUUID } from 'node:crypto'
import { request as httpsRequest } from 'node:https'
import dns from 'node:dns'

try { dns.setDefaultResultOrder('ipv4first') } catch {}

const PKG = 'dsh-aliyun-coupons'
const CREDENTIAL_KEY = 'aliyun-coupons/bss'
const BSS_ENDPOINT = 'https://business.aliyuncs.com/'

export const inject = ['webServer', 'credentials']

/** Aliyun RPC V1.0 percent-encoding (RFC 3986, `~` kept literal). */
function percentEncode(value) {
  return encodeURIComponent(value)
    .replace(/\+/g, '%20')
    .replace(/\*/g, '%2A')
    .replace(/%7E/g, '~')
}

function getJson(url, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const req = httpsRequest(url, { method: 'GET', headers: { accept: 'application/json' } }, (res) => {
      const chunks = []
      res.on('data', (chunk) => chunks.push(chunk))
      res.on('end', () => resolve({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }))
    })
    req.on('error', reject)
    req.setTimeout(timeoutMs, () => req.destroy(new Error('阿里云请求超时')))
    req.end()
  })
}

/** Sign and call Aliyun BSS QueryCashCoupons. */
async function queryCashCoupons(accessKeyId, accessKeySecret) {
  const params = {
    Action: 'QueryCashCoupons',
    Version: '2017-12-14',
    Format: 'JSON',
    AccessKeyId: accessKeyId,
    SignatureMethod: 'HMAC-SHA1',
    SignatureVersion: '1.0',
    SignatureNonce: randomUUID(),
    Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
  }
  const names = Object.keys(params).sort()
  const canonical = names.map((k) => `${percentEncode(k)}=${percentEncode(String(params[k]))}`).join('&')
  const stringToSign = `GET&${percentEncode('/')}&${percentEncode(canonical)}`
  const signature = createHmac('sha1', `${accessKeySecret}&`).update(stringToSign, 'utf8').digest('base64')
  const url = `${BSS_ENDPOINT}?${canonical}&Signature=${percentEncode(signature)}`

  const { status, body } = await getJson(url)
  let json
  try { json = JSON.parse(body) } catch { throw new Error(`阿里云返回了非 JSON 响应（HTTP ${status}）`) }
  if (json.Code !== 'Success' || json.Success !== true) {
    throw new Error(json.Message || json.Code || `阿里云 BSS 请求失败（HTTP ${status}）`)
  }
  const list = json.Data && Array.isArray(json.Data.CashCoupon) ? json.Data.CashCoupon : []
  const coupons = list.map((c) => ({
    id: c.CashCouponId == null ? '' : String(c.CashCouponId),
    no: c.CashCouponNo == null ? '' : String(c.CashCouponNo),
    nominalValue: c.NominalValue == null ? '0' : String(c.NominalValue),
    balance: c.Balance == null ? '0' : String(c.Balance),
    effectiveTime: c.EffectiveTime || '',
    expiryTime: c.ExpiryTime || '',
    grantedTime: c.GrantedTime || '',
    status: c.Status == null ? '' : String(c.Status),
    applicableProducts: c.ApplicableProducts == null ? '' : String(c.ApplicableProducts),
    applicableScenarios: c.ApplicableScenarios == null ? '' : String(c.ApplicableScenarios),
    description: c.Description == null ? '' : String(c.Description),
  }))
  let total = 0
  for (const c of coupons) {
    const n = Number(c.balance)
    if (Number.isFinite(n)) total += n
  }
  return { coupons, total: total.toFixed(2) }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    let settled = false
    const chunks = []
    const finish = (error) => {
      if (settled) return
      settled = true
      req.off('data', onData)
      req.off('end', onEnd)
      req.off('aborted', onAborted)
      req.off('error', onError)
      if (error) { chunks.length = 0; reject(error); return }
      const raw = Buffer.concat(chunks).toString('utf8')
      try { resolve(raw.trim() === '' ? {} : JSON.parse(raw)) }
      catch { reject(new Error('请求体不是合法 JSON')) }
    }
    const onData = (chunk) => {
      const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += part.length
      if (size > 1000000) finish(new Error('请求体过大'))
      else chunks.push(part)
    }
    const onEnd = () => finish()
    const onAborted = () => finish(new Error('请求体被中断'))
    const onError = () => finish(new Error('读取请求体失败'))
    req.on('data', onData)
    req.once('end', onEnd)
    req.once('aborted', onAborted)
    req.once('error', onError)
  })
}

export function apply(ctx) {
  const webServer = ctx.webServer
  const credentials = ctx.credentials

  const writeJson = (res, status, payload) => {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(payload))
  }

  const rejectPeer = (peer) => {
    if (!peer || !peer.principal) return 401
    if (peer.signal && peer.signal.aborted === true) return 401
    if (peer.principal.kind !== 'owner') return 403
    return undefined
  }

  const readStored = async () => {
    const record = await credentials.readRecord(CREDENTIAL_KEY)
    if (record && record.kind === 'grant' && record.payload) {
      const p = record.payload
      if (typeof p.accessKeyId === 'string' && typeof p.accessKeySecret === 'string' && p.accessKeyId !== '' && p.accessKeySecret !== '') {
        return { accessKeyId: p.accessKeyId, accessKeySecret: p.accessKeySecret }
      }
    }
    return undefined
  }

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: `/plugins/${PKG}/config`,
    auth: 'required',
    handler: async (req, res, peer) => {
      const rejection = rejectPeer(peer)
      if (rejection !== undefined) return writeJson(res, rejection, { error: rejection === 403 ? 'forbidden' : 'unauthorized' })
      if (req.method === 'GET') {
        try {
          const stored = await readStored()
          writeJson(res, 200, { configured: stored !== undefined, accessKeyId: stored ? stored.accessKeyId : '' })
        } catch (error) {
          writeJson(res, 500, { error: error instanceof Error ? error.message : '读取配置失败' })
        }
        return
      }
      if (req.method === 'POST') {
        try {
          const body = await readJsonBody(req)
          const accessKeyId = typeof body.accessKeyId === 'string' ? body.accessKeyId.trim() : ''
          const accessKeySecret = typeof body.accessKeySecret === 'string' ? body.accessKeySecret.trim() : ''
          if (accessKeySecret === '') {
            await credentials.deleteRecord(CREDENTIAL_KEY)
            writeJson(res, 200, { ok: true, configured: false })
            return
          }
          if (accessKeyId === '') {
            writeJson(res, 400, { error: 'AccessKey ID 不能为空' })
            return
          }
          await credentials.modifyRecord(CREDENTIAL_KEY, async () => ({
            kind: 'grant',
            payload: { accessKeyId, accessKeySecret },
          }))
          writeJson(res, 200, { ok: true, configured: true })
        } catch (error) {
          writeJson(res, 400, { error: error instanceof Error ? error.message : '保存失败' })
        }
        return
      }
      writeJson(res, 405, { error: 'method not allowed' })
    },
  }), `${PKG}: config route`)

  ctx.effect(() => webServer.register({
    kind: 'exact',
    path: `/plugins/${PKG}/query`,
    auth: 'required',
    handler: async (req, res, peer) => {
      const rejection = rejectPeer(peer)
      if (rejection !== undefined) return writeJson(res, rejection, { error: rejection === 403 ? 'forbidden' : 'unauthorized' })
      if (req.method !== 'POST') return writeJson(res, 405, { error: 'method not allowed' })
      try {
        const body = await readJsonBody(req)
        const inId = typeof body.accessKeyId === 'string' ? body.accessKeyId.trim() : ''
        const inSecret = typeof body.accessKeySecret === 'string' ? body.accessKeySecret.trim() : ''
        let cred
        if (inId !== '' && inSecret !== '') cred = { accessKeyId: inId, accessKeySecret: inSecret }
        else cred = await readStored()
        if (!cred) {
          writeJson(res, 400, { error: '尚未配置 AccessKey，请先填写并保存' })
          return
        }
        const result = await queryCashCoupons(cred.accessKeyId, cred.accessKeySecret)
        writeJson(res, 200, result)
      } catch (error) {
        writeJson(res, 400, { error: error instanceof Error ? error.message : '查询失败' })
      }
    },
  }), `${PKG}: query route`)
}
