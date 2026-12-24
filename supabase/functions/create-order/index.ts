const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json',
}

type OrderItem = {
  productId: string
  variantId: string
  name: string
  variantName: string
  quantity: number
  unitPrice: number
  imageUrl: string
}

type EmailNotificationStatus = 'sent' | 'not_configured' | 'failed'

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders })

async function notifyStoreByEmail(orderCode: string, supabaseUrl: string): Promise<EmailNotificationStatus> {
  const apiKey = Deno.env.get('RESEND_API_KEY')
  const recipient = Deno.env.get('ORDERS_NOTIFICATION_EMAIL')
  const sender = Deno.env.get('ORDERS_FROM_EMAIL')
  if (!apiKey || !recipient || !sender) {
    console.error('Order saved but email notification is not configured.')
    return 'not_configured'
  }

  const projectRef = new URL(supabaseUrl).hostname.split('.')[0]
  const dashboardUrl = `https://supabase.com/dashboard/project/${projectRef}/editor`
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        subject: `Đơn hàng mới ${orderCode}`,
        text: `Có đơn hàng mới ${orderCode}.\n\nXem chi tiết trong Supabase Table Editor (bảng orders): ${dashboardUrl}\n\nEmail này chỉ chứa mã đơn; thông tin khách hàng vẫn được lưu trong Supabase.`,
      }),
    })
    if (!response.ok) {
      console.error('Order email notification failed:', response.status, await response.text())
      return 'failed'
    }
    return 'sent'
  } catch (error) {
    console.error('Order email notification request failed:', error)
    return 'failed'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null
  const normalized = value.trim()
  return normalized.length > 0 && normalized.length <= maxLength ? normalized : null
}

function validateItem(value: unknown): OrderItem | null {
  if (!isRecord(value)) return null
  const productId = text(value.productId, 80)
  const variantId = text(value.variantId, 80)
  const name = text(value.name, 240)
  const variantName = value.variantName === '' ? '' : text(value.variantName, 160)
  const imageUrl = text(value.imageUrl, 2048)
  const quantity = value.quantity
  const unitPrice = value.unitPrice

  if (
    !productId ||
    !variantId ||
    !name ||
    variantName === null ||
    !imageUrl ||
    !/^https:\/\//i.test(imageUrl) ||
    typeof quantity !== 'number' ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    quantity > 99 ||
    typeof unitPrice !== 'number' ||
    !Number.isSafeInteger(unitPrice) ||
    unitPrice < 1
  ) return null

  return { productId, variantId, name, variantName, imageUrl, quantity, unitPrice }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json(405, { error: 'Phương thức gửi không được hỗ trợ.' })

  let rawBody: string
  let payload: unknown
  try {
    rawBody = await request.text()
  } catch {
    return json(400, { error: 'Không thể đọc dữ liệu đơn hàng.' })
  }
  if (rawBody.length > 24_000) return json(413, { error: 'Thông tin đơn hàng vượt quá giới hạn cho phép.' })
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return json(400, { error: 'Dữ liệu đơn hàng không hợp lệ.' })
  }

  if (!isRecord(payload)) return json(400, { error: 'Dữ liệu đơn hàng không hợp lệ.' })
  if (typeof payload.website === 'string' && payload.website.trim()) {
    return json(400, { error: 'Không thể tiếp nhận đơn hàng này.' })
  }

  const idempotencyKey = text(payload.idempotencyKey, 36)
  const recipient = payload.recipient
  const itemsInput = payload.items
  if (!idempotencyKey || !/^[0-9a-f]{8}-[0-9a-f]{4}-[4][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
    return json(400, { error: 'Mã yêu cầu lưu đơn không hợp lệ.' })
  }
  if (!isRecord(recipient) || !Array.isArray(itemsInput) || itemsInput.length < 1 || itemsInput.length > 30) {
    return json(400, { error: 'Vui lòng kiểm tra thông tin nhận hàng và sản phẩm.' })
  }

  const customerName = text(recipient.name, 120)
  const customerPhone = text(recipient.phone, 24)
  const shippingAddress = text(recipient.address, 500)
  const customerNote = recipient.note === '' ? '' : text(recipient.note, 500)
  const phonePattern = /^\+?[0-9][0-9 .-]{7,18}[0-9]$/
  const items = itemsInput.map(validateItem)
  const validItems = items.filter((item): item is OrderItem => item !== null)
  if (
    !customerName ||
    !customerPhone ||
    !phonePattern.test(customerPhone) ||
    !shippingAddress ||
    customerNote === null ||
    validItems.length !== items.length
  ) return json(400, { error: 'Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ và thông tin sản phẩm.' })

  const subtotal = validItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  if (!Number.isSafeInteger(subtotal) || subtotal > 1_000_000_000_000) {
    return json(400, { error: 'Tổng giá trị đơn hàng không hợp lệ.' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Supabase order function is missing server configuration.')
    return json(500, { error: 'Máy chủ chưa được cấu hình lưu đơn. Vui lòng thử lại sau.' })
  }

  const forwardedIp = request.headers.get('x-forwarded-for')?.split(',').map((part) => part.trim()).filter(Boolean).pop()
  const clientIp = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-real-ip') ?? forwardedIp
  if (!clientIp) {
    console.error('Supabase order function did not receive a client IP for rate limiting.')
    return json(503, { error: 'Chưa thể xác nhận yêu cầu. Vui lòng thử lại sau.' })
  }
  const rateLimitKey = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(serviceRoleKey),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const fingerprintBytes = await crypto.subtle.sign('HMAC', rateLimitKey, new TextEncoder().encode(clientIp))
  const fingerprint = Array.from(new Uint8Array(fingerprintBytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const rateResponse = await fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/consume_order_rate_limit`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_fingerprint: fingerprint }),
  })
  if (!rateResponse.ok) {
    console.error('Supabase order rate-limit check failed:', rateResponse.status, await rateResponse.text())
    return json(503, { error: 'Chưa thể xác nhận yêu cầu. Vui lòng thử lại sau.' })
  }
  let withinRateLimit: unknown
  try {
    withinRateLimit = await rateResponse.json()
  } catch {
    console.error('Supabase order rate-limit check returned invalid JSON.')
    return json(503, { error: 'Chưa thể xác nhận yêu cầu. Vui lòng thử lại sau.' })
  }
  if (withinRateLimit !== true) return json(429, { error: 'Bạn đã gửi nhiều đơn trong thời gian ngắn. Vui lòng thử lại sau.' })

  const databaseResponse = await fetch(
    `${supabaseUrl.replace(/\/$/, '')}/rest/v1/orders?on_conflict=idempotency_key&select=id,order_code`,
    {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify({
        idempotency_key: idempotencyKey,
        customer_name: customerName,
        customer_phone: customerPhone,
        shipping_address: shippingAddress,
        customer_note: customerNote,
        items: validItems,
        subtotal,
        shipping_fee: 0,
      }),
    },
  )

  if (!databaseResponse.ok) {
    console.error('Supabase order insert failed:', databaseResponse.status, await databaseResponse.text())
    return json(502, { error: 'Chưa lưu được đơn hàng. Vui lòng thử lại.' })
  }

  let rows: unknown
  try {
    rows = await databaseResponse.json()
  } catch {
    console.error('Supabase order insert returned invalid JSON.')
    return json(502, { error: 'Máy chủ chưa xác nhận được đơn hàng. Vui lòng thử lại.' })
  }
  if (!Array.isArray(rows) || !isRecord(rows[0]) || typeof rows[0].order_code !== 'string') {
    console.error('Supabase order insert returned an invalid response.')
    return json(502, { error: 'Máy chủ chưa xác nhận được đơn hàng. Vui lòng thử lại.' })
  }

  const orderCode = rows[0].order_code
  const notificationStatus = await notifyStoreByEmail(orderCode, supabaseUrl)
  return json(200, { orderCode, notificationStatus })
})
