type OrderRecipient = {
  name: string
  phone: string
  address: string
  note: string
}

type OrderItemInput = {
  productId: string
  variantId: string
  name: string
  variantName: string
  quantity: number
  unitPrice: number
  imageUrl: string
}

type SaveOrderInput = {
  idempotencyKey: string
  recipient: OrderRecipient
  items: OrderItemInput[]
  website: string
}

type SavedOrder = {
  orderCode: string
  notificationStatus: 'sent' | 'not_configured' | 'failed'
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export async function saveOrder(input: SaveOrderInput): Promise<SavedOrder> {
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error('Chưa cấu hình kết nối lưu đơn. Vui lòng liên hệ cửa hàng hoặc thử lại sau.')
  }

  let response: Response
  try {
    response = await fetch(`${supabaseUrl}/functions/v1/create-order`, {
      method: 'POST',
      headers: {
        apikey: supabasePublishableKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
    })
  } catch {
    throw new Error('Không thể kết nối để lưu đơn. Vui lòng kiểm tra mạng rồi thử lại.')
  }

  const result: unknown = await response.json().catch(() => null)
  if (!response.ok) {
    const message = typeof result === 'object' && result !== null && 'error' in result && typeof result.error === 'string'
      ? result.error
      : 'Không thể lưu đơn hàng. Vui lòng thử lại.'
    throw new Error(message)
  }

  if (typeof result !== 'object' || result === null || !('orderCode' in result) || typeof result.orderCode !== 'string') {
    throw new Error('Máy chủ chưa trả về mã đơn hợp lệ. Vui lòng thử lại.')
  }

  const notificationStatus = 'notificationStatus' in result
    ? result.notificationStatus
    : 'not_configured'
  if (notificationStatus !== 'sent' && notificationStatus !== 'not_configured' && notificationStatus !== 'failed') {
    throw new Error('Máy chủ trả về trạng thái thông báo không hợp lệ. Vui lòng liên hệ cửa hàng.')
  }

  return { orderCode: result.orderCode, notificationStatus }
}
