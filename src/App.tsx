import { useEffect, useRef, useState, type ReactNode } from 'react'
import catalog from './catalog.json'
import variantImages from './variant-images.json'
import { saveOrder } from './lib/supabase-orders'

const icons = {
  search: <><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></>,
  cart: <><path d="M2 4h3l2.4 11h11.8L22 7H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  diagonal: <path d="M6 18 18 6M8 6h10v10"/>,
  phone: <path d="M6 3h3l2 5-2 2c1 2.5 2.5 4 5 5l2-2 5 2v3c0 2-1 3-3 3C10 20 4 14 3 6c0-2 1-3 3-3Z"/>,
  chat: <path d="M20.5 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.5-.7L4 21l1.4-4A8.5 8.5 0 1 1 20.5 11.5ZM8 11.5h8"/>,
  spray: <><path d="M9 13V8l7-3 2 4-5 3v3H9Zm2 2v4c0 2-2 3-4 2-2-1-3-3-3-6m13-1 1 2m2-4 2 1"/></>,
  shower: <><path d="M5 20V8a4 4 0 0 1 8 0m-3 3 6-3 3 5-8 4Zm7 6v2m3-4 1 2m-8 2v2"/></>,
  tower: <><path d="M7 21V6a3 3 0 0 1 3-3h6v3m-4 1h8m-7 3v1m3-1v1m3-1v1M4 16h7m-7 3h7"/></>,
  sink: <><path d="M2 12h20v3h-2l-3 5H7l-3-5H2Zm10 0V6a3 3 0 1 1 6 0v1"/></>,
  drain: <><path d="M4 5h16M6 5v4l2 3v7h8v-7l2-3V5"/><path d="M10 15h4m-3-3h2"/></>,
  tap: <><path d="M3 12h4V9h8a5 5 0 0 1 5 5v1h-4v-1c0-1-1-2-2-2h-3v4H3Zm8-3V5m-3 0h6m5 13-1 2a1 1 0 1 0 2 0Z"/></>,
  toilet: <><path d="M6 4h8v5H6z"/><path d="M4 10h13l-1 4a5 5 0 0 1-5 4H9a5 5 0 0 1-5-5v-3Zm5 8v2m6-2v2"/></>,
  parts: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="5"/><path d="M12 7v10m-5-5h10"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  shield: <><path d="M12 22s7-3.5 7-10V5l-7-3-7 3v7c0 6.5 7 10 7 10Z"/><path d="m9 12 2 2 4-4"/></>,
  box: <><path d="m3 7 9-4 9 4v10l-9 4-9-4Zm0 0 9 4 9-4m-9 4v10m-5-16 10 4"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  check: <path d="m5 12 4 4L19 6"/>,
  pause: <path d="M9 5v14m6-14v14"/>,
  play: <path d="m9 5 10 7-10 7Z"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  qr: <><path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0v3h3v4m4-7v7m-7 0h1"/><path d="M6 6h1m10 0h1M6 17h1"/></>,
}
type IconName = keyof typeof icons
function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{icons[name]}</svg>
}

const categories = [
  { id: 'spray', name: 'Vòi xịt vệ sinh' }, { id: 'shower', name: 'Vòi sen tắm' },
  { id: 'tower', name: 'Sen cây tắm' }, { id: 'sink', name: 'Bồn rửa chén' },
  { id: 'drain', name: 'Thoát sàn' }, { id: 'tap', name: 'Vòi nước' },
  { id: 'toilet', name: 'Bồn cầu' }, { id: 'parts', name: 'Phụ kiện' },
] as const
type Product = typeof catalog[number]
type Variant = Product['variants'][number]
type Line = { productId: string; variantId: string; quantity: number }
type OrderItem = Line & { p: Product; v: Variant }
type Recipient = { name: string; phone: string; address: string; note: string }
const emptyRecipient: Recipient = { name: '', phone: '', address: '', note: '' }
const zalo = 'https://zalo.me/0333888257'
const money = (amount: number) => `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`
const normalize = (value: string) => value.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Thiết bị gia dụng'
const price = (p: Product) => Math.min(...(p.variants.some((v) => v.stock > 0) ? p.variants.filter((v) => v.stock > 0) : p.variants).map((v) => v.price))
const assetUrl = (src: string) => src.startsWith('/') ? `${import.meta.env.BASE_URL}${src.slice(1)}` : src
const photosByVariant: Record<string, Record<string, string>> = variantImages
const variantPhoto = (p: Product, v: Variant) => photosByVariant[p.id]?.[v.id]
const premium = catalog.flatMap((p) => {
  const v = p.variants.reduce<Variant | undefined>((top, option) => option.stock > 0 && (!top || option.price > top.price) ? option : top, undefined)
  return v ? [{ p, v }] : []
}).sort((a, b) => b.v.price - a.v.price).slice(0, 6)
const heroSlides = [
  { eyebrow: 'LOTTA SMART HOME', title: 'Nâng tầm tiện nghi', highlight: 'cho tổ ấm.', text: 'Từ sen tắm đến vòi rửa, chọn thiết bị phù hợp cho căn bếp và phòng tắm bạn dùng mỗi ngày.', image: '/hero.webp', imageAlt: '', kind: 'background', category: 'all', action: 'Khám phá sản phẩm' },
  { eyebrow: 'CHỌN MUA DỄ DÀNG', title: 'Thông tin rõ ràng', highlight: 'dễ chọn đúng mẫu.', text: 'Xem ảnh, giá và từng phân loại trước khi chọn mua; thông tin hiển thị ngay trên trang sản phẩm.', image: '/products/57071422811.webp', imageAlt: 'Thông tin và các lựa chọn của bộ sen cây LOTTA', kind: 'product', category: 'tower', action: 'Xem sen cây tắm' },
  { eyebrow: 'MIỄN PHÍ VẬN CHUYỂN', title: 'Giao hàng miễn phí', highlight: 'toàn quốc.', text: 'Chọn sản phẩm, nhập địa chỉ nhận hàng và gửi thông tin để cửa hàng xác nhận đơn.', image: '/products/57319767380.webp', imageAlt: 'Các lựa chọn chậu rửa chén cho không gian bếp', kind: 'product', category: 'all', action: 'Khám phá sản phẩm' },
  { eyebrow: 'TƯ VẤN TRỰC TIẾP', title: 'Cần chọn đúng mẫu?', highlight: 'Nhắn Zalo với shop.', text: 'Trao đổi trực tiếp với Thuận Đỗ qua Zalo 0333 888 257 trước khi đặt hàng.', image: '/products/47967687948.webp', imageAlt: 'Bộ sen tắm và vòi xịt LOTTA', kind: 'product', category: 'all', action: 'Xem sản phẩm' },
] as const
const shell = 'mx-auto w-full max-w-[1328px] px-5 sm:px-8 lg:px-12'
const accent = 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg bg-lime px-5 py-2.5 text-sm font-extrabold text-[#141a0a] transition hover:bg-[#ddffa4]'
const secondary = 'inline-flex min-h-12 items-center justify-center gap-2.5 rounded-lg border border-line px-4 py-2.5 text-sm font-bold text-ink transition hover:border-lime hover:text-lime'
const field = 'min-h-12 w-full rounded-lg border border-line bg-base px-3 py-2.5 text-sm text-ink placeholder:text-muted transition focus:border-lime focus:ring-2 focus:ring-lime/20'

function Image({ src, alt, className = '', eager = false, fallback }: { src: string; alt: string; className?: string; eager?: boolean; fallback?: string }) {
  const [failed, setFailed] = useState<{ src: string; fallback: boolean } | null>(null)
  const resolvedSrc = assetUrl(src)
  const resolvedFallback = fallback ? assetUrl(fallback) : undefined
  const currentSrc = failed?.src === src ? failed.fallback ? '' : resolvedFallback && resolvedFallback !== resolvedSrc ? resolvedFallback : '' : resolvedSrc
  if (!currentSrc) return <div className={`grid place-content-center gap-2 bg-panel text-center text-sm text-muted ${className}`}><span className="mx-auto"><Icon name="box" /></span>Ảnh không khả dụng</div>
  return <img src={currentSrc} alt={alt} loading={eager ? 'eager' : 'lazy'} className={className} onError={() => setFailed({ src, fallback: failed?.src === src })} />
}

function Brand() {
  return <a href="#" className="inline-flex min-h-12 shrink-0 items-center gap-3" aria-label="Thuận Trang – Lotta Smart Home, về trang chủ">
    <img src={assetUrl('/logo.webp')} alt="" width="44" height="44" className="size-11 rounded-full bg-white" />
    <span className="grid leading-tight"><strong className="text-[18px] font-extrabold tracking-[-.025em]">Thuận Trang</strong><span className="mt-1 text-[12px] font-bold tracking-[.145em] text-lime">LOTTA SMART HOME</span></span>
  </a>
}

function Modal({ title, close, children, wide = false }: { title: string; close: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { dialog.close(); document.body.style.overflow = prev }
  }, [])
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0
    heading.current?.focus({ preventScroll: true })
  }, [title])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === e.currentTarget) close() }} className={`fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] ${wide ? 'max-w-4xl' : 'max-w-3xl'} overflow-y-auto rounded-2xl border border-line bg-panel text-ink shadow-2xl backdrop:bg-black/75`}>
    <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-panel px-5 py-2 sm:px-7">
      <h2 ref={heading} tabIndex={-1} id="dialog-title" className="text-xl font-extrabold">{title}</h2><button className="grid size-11 place-items-center rounded-lg hover:bg-base" onClick={close} aria-label="Đóng"><Icon name="close" /></button>
    </div>
    <div className="p-5 sm:p-7">{children}</div>
  </dialog>
}

function OrderProgress({ step }: { step: 1 | 2 }) {
  const steps = ['Thông tin nhận hàng', 'Xác nhận & gửi Zalo']
  return <ol aria-label={`Tiến trình đặt hàng, bước ${step} trên 2`} className="grid grid-cols-2 gap-2">
    {steps.map((label, index) => {
      const number = index + 1
      const active = number === step
      const complete = number < step
      return <li key={label} aria-current={active ? 'step' : undefined} className={`flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-bold ${active ? 'border-lime bg-[#252d20] text-ink' : 'border-line bg-base text-muted'}`}>
        <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${active || complete ? 'bg-lime text-[#141a0a]' : 'bg-panel text-muted'}`}>{complete ? <Icon name="check" size={15} /> : number}</span>
        <span className="min-w-0 leading-5">{label}</span>
      </li>
    })}
  </ol>
}

function Detail({ product, initialVariant, add, buyNow }: { product: Product; initialVariant?: string; add: (p: Product, v: Variant) => void; buyNow: (p: Product, v: Variant) => void }) {
  const [selected, setSelected] = useState(() => initialVariant ?? product.variants.find((v) => v.stock > 0)?.id ?? product.variants[0].id)
  const [photo, setPhoto] = useState(0)
  const v = product.variants.find((v) => v.id === selected)!
  const matched = variantPhoto(product, v)
  const gallery = [...new Set(matched ? [matched, ...product.images] : product.images)]
  return <>
    <div className="grid gap-6 sm:grid-cols-2">
      <div className="min-w-0">
        <Image src={gallery[photo]} alt={photo === 0 && matched && v.name ? `${product.title} – ${v.name}` : `Ảnh sản phẩm ${product.title}`} fallback={product.images[0]} className="aspect-square max-h-[44dvh] w-full rounded-xl bg-white object-contain sm:max-h-none" eager />
        {gallery.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto px-1 py-1">{gallery.map((src, i) => <button key={src} aria-label={i === 0 && matched ? 'Xem ảnh phân loại đã chọn' : `Xem ảnh sản phẩm ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={`size-11 shrink-0 overflow-hidden rounded-md border-2 ${i === photo ? 'border-lime' : 'border-line'}`}><Image src={src} alt="" fallback={product.images[0]} className="size-full object-cover" /></button>)}</div>}
        {!matched && product.variants.length > 1 && <p className="mt-2 text-sm text-muted">Mẫu này chưa có ảnh riêng. Đang hiển thị ảnh chung của sản phẩm.</p>}
      </div>
      <div className="min-w-0">
        <p className="mb-2 text-sm font-bold text-lime">{categoryName(product.category)}</p>
        <h3 className="text-xl leading-snug font-extrabold">{product.name}</h3>
        <p className="mt-3 text-sm text-muted">Mã sản phẩm: {product.sku || product.id}</p>
        <p className="my-4 text-2xl font-extrabold text-lime" aria-live="polite">{money(v.price)}</p>
        {v.name && <label className="mb-4 grid min-w-0 gap-2 text-sm font-semibold">Phân loại<select className={`${field} min-w-0 truncate`} value={selected} onChange={(e) => { setSelected(e.target.value); setPhoto(0) }}>{product.variants.map((option) => <option key={option.id} value={option.id}>{option.name || 'Tiêu chuẩn'} · {money(option.price)}{option.stock ? '' : ' (Hết hàng)'}</option>)}</select></label>}
        <div className="grid gap-3 sm:grid-cols-2">
          <button disabled={!v.stock} className={`${accent} w-full disabled:opacity-55`} onClick={() => buyNow(product, v)}><Icon name="arrow" size={18} />{v.stock ? 'Mua ngay' : 'Tạm hết hàng'}</button>
          <button disabled={!v.stock} className={`${secondary} w-full disabled:opacity-55`} onClick={() => add(product, v)}><Icon name="cart" size={19} />{v.stock ? 'Thêm vào giỏ hàng' : 'Tạm hết hàng'}</button>
        </div>
      </div>
    </div>
    {product.description && <div className="mt-7 border-t border-line pt-6"><h3 className="mb-3 text-lg font-extrabold">Mô tả sản phẩm</h3><p className="whitespace-pre-line break-words text-sm leading-7 text-muted">{product.description}</p></div>}
  </>
}

function ProductCard({ product, open, quick }: { product: Product; open: () => void; quick: () => void }) {
  return <article className="group min-w-0 overflow-hidden rounded-xl border border-line bg-panel transition hover:border-[#626e53]">
    <button onClick={open} aria-label={`Xem ${product.title}`} className="relative block w-full overflow-hidden bg-white">
      <Image src={product.images[0]} alt={product.title} className="aspect-square w-full object-contain transition duration-300 group-hover:scale-[1.025]" />
    </button>
    <div className="p-4 sm:p-5">
      <p className="mb-1 text-sm font-semibold text-muted">{categoryName(product.category)}</p>
      <h3><button onClick={open} className="line-clamp-2 min-h-11 text-left text-[15px] leading-snug font-bold hover:text-lime">{product.title}</button></h3>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <div className="text-[17px] font-extrabold text-lime">{product.variants.length > 1 && <span className="mr-1 text-sm font-medium text-muted">Từ</span>}{money(price(product))}</div>
        <button onClick={quick} aria-label={`Chọn mua ${product.title}`} className="grid size-11 shrink-0 place-items-center rounded-lg border border-line bg-base text-ink transition hover:border-lime hover:text-lime"><Icon name="cart" size={19} /></button>
      </div>
    </div>
  </article>
}

function PremiumBanner({ open, blocked }: { open: (product: Product, variant: Variant) => void; blocked: boolean }) {
  const region = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const lastInteraction = useRef(0)
  const [edges, setEdges] = useState({ start: true, end: false })
  const [playing, setPlaying] = useState(true)
  const [reduced, setReduced] = useState(false)
  function update() {
    const el = track.current
    if (el) setEdges({ start: el.scrollLeft < 3, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 3 })
  }
  useEffect(() => {
    const el = track.current
    if (!el) return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    function sync() { setReduced(media.matches) }
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  useEffect(() => {
    const section = region.current
    const el = track.current
    if (!section || !el || !playing || reduced || blocked) return
    let visible = false
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting }, { threshold: 0.45 })
    observer.observe(el)
    const timer = window.setInterval(() => {
      if (!visible || document.hidden || section.matches(':hover, :focus-within') || Date.now() - lastInteraction.current < 5500) return
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 3) el.scrollTo({ left: 0, behavior: 'instant' })
      else el.scrollBy({ left: (el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth) + 16 })
    }, 5500)
    return () => { observer.disconnect(); window.clearInterval(timer) }
  }, [playing, reduced, blocked])
  function move(direction: number) {
    const el = track.current
    if (!el) return
    lastInteraction.current = Date.now()
    const card = el.firstElementChild?.getBoundingClientRect().width ?? el.clientWidth
    el.scrollBy({ left: (card + 16) * direction })
  }
  return <section ref={region} className={`${shell} pt-10 sm:pt-12`} aria-labelledby="premium-heading">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 sm:gap-4">
      <div><p className="mb-2 text-[12px] font-extrabold tracking-[.16em] text-lime">TUYỂN CHỌN TỪ LOTTA</p><h2 id="premium-heading" className="text-[26px] leading-tight font-extrabold tracking-[-.035em] sm:text-[38px]">Bộ sưu tập cao cấp</h2></div>
      <div className="flex shrink-0 gap-2">
        {!reduced && <button aria-label={playing ? 'Tạm dừng tự lướt' : 'Bật tự lướt'} aria-controls="premium-track" onClick={() => setPlaying(!playing)} className="grid size-11 place-items-center rounded-full border border-line hover:border-lime hover:text-lime"><Icon name={playing ? 'pause' : 'play'} size={18} /></button>}
        <button aria-label="Sản phẩm cao cấp trước" aria-controls="premium-track" disabled={edges.start} onClick={() => move(-1)} className="grid size-11 place-items-center rounded-full border border-line hover:border-lime enabled:hover:text-lime disabled:text-muted"><span className="rotate-180"><Icon name="arrow" size={19} /></span></button>
        <button aria-label="Sản phẩm cao cấp tiếp theo" aria-controls="premium-track" disabled={edges.end} onClick={() => move(1)} className="grid size-11 place-items-center rounded-full border border-line hover:border-lime enabled:hover:text-lime disabled:text-muted"><Icon name="arrow" size={19} /></button>
      </div>
    </div>
    <div id="premium-track" ref={track} onScroll={update} onPointerDown={() => { lastInteraction.current = Date.now() }} className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-px py-1 [scrollbar-width:none] motion-reduce:scroll-auto">
      {premium.map(({ p, v }, i) => <article key={p.id} className="grid min-h-[230px] w-[91%] shrink-0 snap-start grid-cols-[minmax(0,1fr)_minmax(0,.8fr)] overflow-hidden rounded-2xl border border-[#3f513c] bg-[linear-gradient(125deg,#253324,#151c15)] sm:w-[74%] lg:w-[calc((100%-1rem)/2)]">
        <div className="flex min-w-0 flex-col items-start justify-center gap-2.5 p-3.5 sm:p-6">
          <p className="text-[12px] font-extrabold tracking-wide text-lime">{String(i + 1).padStart(2, '0')} / {String(premium.length).padStart(2, '0')}</p>
          <h3 className="line-clamp-3 text-sm leading-snug font-extrabold sm:text-xl">{p.title}</h3>
          <p className="text-sm font-extrabold text-lime sm:text-lg">{money(v.price)}</p>
          <button onClick={() => open(p, v)} className="inline-flex min-h-11 items-center gap-1.5 text-left text-sm font-bold hover:text-lime" aria-label={`Xem ${p.title}, ${v.name || 'tiêu chuẩn'}`} >Xem chi tiết <Icon name="arrow" size={16} /></button>
        </div>
        <button onClick={() => open(p, v)} aria-label={`Xem ảnh và chi tiết ${p.title}`} className="relative min-w-0 overflow-hidden bg-white focus-visible:outline-offset-[-4px]">
          <Image src={variantPhoto(p, v) || p.images[0]} alt="" fallback={p.images[0]} className="absolute inset-0 size-full object-contain" />
        </button>
      </article>)}
    </div>
  </section>
}

function OrderSummary({ items, total }: { items: OrderItem[]; total: number }) {
  const units = items.reduce((sum, { quantity }) => sum + quantity, 0)
  return <section aria-label="Tóm tắt đơn hàng" className="min-w-0 overflow-hidden rounded-xl border border-line bg-base">
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-3">
      <h3 className="text-[1rem] font-extrabold text-ink">Sản phẩm đã chọn</h3>
      <span className="text-sm text-muted">{units} sản phẩm</span>
    </div>
    <ul className="max-h-72 divide-y divide-line overflow-y-auto px-4">
      {items.map(({ p, v, quantity }) => <li key={`${p.id}-${v.id}`} className="flex gap-3 py-3">
        <Image src={variantPhoto(p, v) || p.images[0]} alt="" fallback={p.images[0]} className="size-14 shrink-0 rounded-md bg-white object-contain sm:size-16" />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-5 font-bold break-words">{p.title}</p>
          <p className="mt-1 text-sm text-muted">{v.name ? `${v.name} · ` : ''}SL: {quantity}</p>
          <p className="mt-1 text-sm font-extrabold text-lime">{money(v.price * quantity)}</p>
        </div>
      </li>)}
    </ul>
    <div className="border-t border-line px-4 py-3">
      <div className="flex flex-wrap justify-between gap-2 font-extrabold"><span className="text-sm">Tạm tính</span><span className="text-lg text-lime">{money(total)}</span></div>
      <p className="mt-1 text-sm text-muted">Miễn phí vận chuyển toàn quốc.</p>
    </div>
  </section>
}

export default function App() {
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState('featured')
  const [limit, setLimit] = useState(12)
  const [cart, setCart] = useState<Line[]>([])
  const [view, setView] = useState<'cart' | 'checkout' | 'send' | 'contact' | null>(null)
  const [detail, setDetail] = useState<{ product: Product; variant?: string } | null>(null)
  const [menu, setMenu] = useState(false)
  const [status, setStatus] = useState('')
  const [order, setOrder] = useState('')
  const [recipient, setRecipient] = useState<Recipient>(emptyRecipient)
  const [copyStatus, setCopyStatus] = useState<'idle' | 'manual'>('idle')
  const [orderSaving, setOrderSaving] = useState(false)
  const [orderError, setOrderError] = useState('')
  const [orderCode, setOrderCode] = useState('')
  const [emailNotificationStatus, setEmailNotificationStatus] = useState<'sent' | 'not_configured' | 'failed' | null>(null)
  const [orderKey, setOrderKey] = useState(() => crypto.randomUUID())
  const [activeBanner, setActiveBanner] = useState(0)
  const [bannerPaused, setBannerPaused] = useState(false)
  const orderRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 3600)
    return () => window.clearTimeout(timer)
  }, [status])

  useEffect(() => {
    if (bannerPaused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => setActiveBanner((current) => (current + 1) % heroSlides.length), 6500)
    return () => window.clearInterval(timer)
  }, [bannerPaused])

  const items = cart.flatMap((line) => {
    const p = catalog.find((p) => p.id === line.productId)
    const v = p?.variants.find((v) => v.id === line.variantId)
    return p && v ? [{ ...line, p, v }] : []
  })
  const total = items.reduce((sum, item) => sum + item.v.price * item.quantity, 0)
  const count = items.reduce((sum, line) => sum + line.quantity, 0)
  const needle = normalize(query.trim())
  const filtered = catalog.filter((p) => (category === 'all' || category === p.category) && (!needle || normalize(`${p.name} ${p.title} ${p.sku} ${p.id} ${categoryName(p.category)} ${p.variants.map((v) => `${v.name} ${v.sku}`).join(' ')}`).includes(needle)))
  if (sort === 'low') filtered.sort((a, b) => price(a) - price(b))
  if (sort === 'high') filtered.sort((a, b) => price(b) - price(a))
  if (sort === 'az') filtered.sort((a, b) => a.title.localeCompare(b.title, 'vi'))

  function choose(id: string) {
    setCategory(id); setQuery(''); setLimit(12)
  }
  function add(p: Product, v: Variant) {
    const existing = cart.find((line) => line.productId === p.id && line.variantId === v.id)
    if (!v.stock || (existing && existing.quantity >= v.stock)) { setStatus('Số lượng trong giỏ đã đạt giới hạn.'); return }
    setCart((prev) => {
      const found = prev.find((line) => line.productId === p.id && line.variantId === v.id)
      return found ? prev.map((line) => line === found ? { ...line, quantity: Math.min(line.quantity + 1, v.stock) } : line) : [...prev, { productId: p.id, variantId: v.id, quantity: 1 }]
    })
    setDetail(null)
    setStatus('Đã thêm sản phẩm vào giỏ hàng.')
  }
  function buyNow(p: Product, v: Variant) {
    if (!v.stock) return
    setCart([{ productId: p.id, variantId: v.id, quantity: 1 }])
    setRecipient(emptyRecipient)
    setOrder('')
    setCopyStatus('idle')
    setOrderError('')
    setOrderCode('')
    setEmailNotificationStatus(null)
    setOrderKey(crypto.randomUUID())
    setDetail(null)
    setView('checkout')
  }
  function showProduct(product: Product, variant?: Variant) {
    setDetail({ product, variant: variant?.id })
  }
  function change(line: Line, quantity: number) {
    setCart((prev) => prev.flatMap((item) => item.productId === line.productId && item.variantId === line.variantId ? quantity > 0 ? [{ ...item, quantity }] : [] : [item]))
  }
  async function copyOrder(): Promise<boolean> {
    const input = orderRef.current
    if (input) {
      const active = document.activeElement
      try {
        input.focus({ preventScroll: true })
        input.select()
        input.setSelectionRange(0, order.length)
        if (document.execCommand('copy')) {
          if (active instanceof HTMLElement) active.focus({ preventScroll: true })
          return true
        }
      } catch { /* fall back to the Clipboard API */ }
      if (active instanceof HTMLElement) active.focus({ preventScroll: true })
    }
    try { await navigator.clipboard.writeText(order); return true } catch { setCopyStatus('manual'); return false }
  }
  function clearOrderData() {
    setCart([])
    setRecipient(emptyRecipient)
    setOrder('')
    setCopyStatus('idle')
    setOrderError('')
    setOrderCode('')
    setEmailNotificationStatus(null)
    setOrderKey(crypto.randomUUID())
    setView(null)
  }
  function openZaloWithOrder() {
    void copyOrder().then((copied) => {
      if (copied) {
        clearOrderData()
        setStatus('Đã sao chép đơn hàng. Trong chat Zalo 0333 888 257, nhấn Ctrl+V để dán rồi nhấn Gửi.')
      }
    })
  }
  async function shareOrder() {
    try {
      await navigator.share({ title: 'Đơn hàng Thuận Trang – Lotta Smart Home', text: order })
      clearOrderData()
      setStatus('Đơn đã được chia sẻ. Trong Zalo, kiểm tra nội dung rồi nhấn Gửi.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      const copied = await copyOrder()
      if (copied) {
        clearOrderData()
        window.location.assign(zalo)
      }
    }
  }
  function closeOrderFlow() {
    if (view === 'checkout' || view === 'send') clearOrderData()
    else setView(null)
  }

  return <div className="min-h-screen bg-base text-ink">
    <div className="border-b border-line bg-[#181b18]">
      <div className={`${shell} flex min-h-10 flex-wrap items-center justify-between gap-x-4 text-sm`}>
        <span className="flex items-center gap-2 text-muted"><span className="size-1.5 rounded-full bg-lime" />Thiết bị nhà tắm & nhà bếp</span>
        <a href={zalo} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-muted hover:text-lime"><Icon name="phone" size={15} /><span className="hidden sm:inline">Tư vấn qua Zalo:</span> <span className="text-lime">0333 888 257</span></a>
      </div>
    </div>
    <header className="sticky top-0 z-30 border-b border-line bg-base shadow-[0_4px_18px_#0003]">
      <div className={`${shell} flex flex-wrap items-center justify-between gap-x-2 gap-y-2 py-2 lg:min-h-[78px] lg:flex-nowrap lg:gap-x-5`}>
        <Brand />
        <button onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="shop-navigation shop-search" aria-label={menu ? 'Đóng menu và tìm kiếm' : 'Mở menu và tìm kiếm'} className="ml-auto grid size-11 shrink-0 place-items-center rounded-lg border border-line hover:text-lime lg:hidden"><Icon name={menu ? 'close' : 'menu'} size={20} /></button>
        <nav id="shop-navigation" aria-label="Điều hướng chính" onClick={() => setMenu(false)} className={`${menu ? 'flex' : 'hidden'} order-last w-full flex-wrap items-center gap-x-4 border-t border-line pt-1 text-sm font-bold lg:order-none lg:flex lg:w-auto lg:flex-nowrap lg:gap-7 lg:border-0 lg:pt-0`}>
          <a href="#" className="inline-flex min-h-11 items-center whitespace-nowrap text-lime">Trang chủ</a>
          <a href="#san-pham" onClick={() => choose('all')} className="inline-flex min-h-11 items-center whitespace-nowrap text-muted hover:text-lime">Sản phẩm</a>
          <a href="#danh-muc" className="inline-flex min-h-11 items-center whitespace-nowrap text-muted hover:text-lime">Danh mục</a>
          <a href="#lien-he" className="inline-flex min-h-11 items-center whitespace-nowrap text-muted hover:text-lime">Liên hệ</a>
        </nav>
        <form id="shop-search" role="search" className={`${menu ? 'flex' : 'hidden'} order-2 min-w-0 basis-full items-center rounded-lg border border-line bg-panel pr-1 focus-within:border-lime lg:order-none lg:flex lg:max-w-[250px] lg:flex-1 lg:basis-auto`} onSubmit={(e) => { e.preventDefault(); setMenu(false); requestAnimationFrame(() => document.getElementById('san-pham')?.scrollIntoView()) }}>
          <input aria-label="Tìm kiếm sản phẩm" placeholder="Tìm sản phẩm..." value={query} onChange={(e) => { setQuery(e.target.value); setCategory('all'); setLimit(12) }} className="min-h-11 w-full min-w-0 rounded-lg px-3 text-sm outline-none placeholder:text-muted" />
          <button className="grid size-11 shrink-0 place-items-center rounded text-muted hover:text-lime" aria-label="Tìm kiếm"><Icon name="search" size={19} /></button>
        </form>
        <button className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-line px-2.5 text-sm font-bold hover:border-lime hover:text-lime sm:px-3" onClick={() => { setMenu(false); setView('cart') }} aria-label={`Giỏ hàng, ${count} sản phẩm`}><Icon name="cart" size={20} /><span className="hidden sm:inline lg:hidden xl:inline">Giỏ hàng</span><span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-lime px-1 text-[12px] font-extrabold text-[#141a0a]">{count}</span></button>
      </div>
    </header>

    <main>
      <section role="region" aria-label="Banner giới thiệu cửa hàng" aria-roledescription="carousel" className="overflow-hidden border-b border-line bg-[#101311]">
        <div className="overflow-hidden">
          <div className="flex transition-transform duration-700 ease-in-out motion-reduce:transition-none" style={{ transform: `translateX(-${activeBanner * 100}%)` }}>
            {heroSlides.map((slide, index) => {
              const Heading = index === 0 ? 'h1' : 'h2'
              const active = index === activeBanner
              return <article key={slide.eyebrow} aria-roledescription="slide" aria-label={`Banner ${index + 1} trên ${heroSlides.length}`} aria-hidden={!active} inert={!active} className="relative isolate flex min-h-[455px] w-full shrink-0 items-center overflow-hidden bg-[#14191d] lg:min-h-[483px]">
                {slide.kind === 'background'
                  ? <><Image src={slide.image} alt="" eager={active} className="absolute inset-0 -z-20 size-full object-cover object-[center_43%]" /><div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#101311_0%,#101311ed_29%,#10131182_58%,#10131110_100%)] max-sm:bg-[linear-gradient(90deg,#101311f8,#101311ba)]" /></>
                  : <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_75%_50%,#293321_0%,#191d19_42%,#101311_100%)]" />}
                <div className={`${shell} grid min-h-[455px] items-center gap-8 py-12 pb-16 lg:min-h-[483px] lg:py-14 ${slide.kind === 'product' ? 'md:grid-cols-[minmax(0,1fr)_minmax(220px,0.75fr)]' : ''}`}>
                  <div className="max-w-[680px]">
                    <p className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-[#727d57] bg-[#20261d] px-3.5 py-1.5 text-[12px] font-extrabold tracking-[.14em] text-lime"><span className="size-1.5 rounded-full bg-lime" />{slide.eyebrow}</p>
                    <Heading className="text-[clamp(2.5rem,5.15vw,5rem)] leading-[1.04] font-extrabold tracking-[-.057em]">{slide.title}<span className="mt-1 block text-lime">{slide.highlight}</span></Heading>
                    <p className="mt-5 max-w-[435px] text-[16px] leading-7 text-[#e0e3db]">{slide.text}</p>
                    <div className="mt-7 flex flex-wrap gap-3">
                      <a href="#san-pham" onClick={() => choose(slide.category)} className={accent}>{slide.action} <Icon name="arrow" size={19} /></a>
                      <a href={zalo} target="_blank" rel="noreferrer" className={`${secondary} border-[#777f71] bg-[#141813a6]`}><Icon name="chat" size={18} />Tư vấn qua Zalo</a>
                    </div>
                  </div>
                  {slide.kind === 'product' && <div className="relative mx-auto hidden w-full max-w-[330px] md:block">
                    <div className="absolute -inset-5 rounded-full bg-lime/10 blur-3xl" />
                    <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-white p-2 shadow-2xl">
                      <Image src={slide.image} alt={slide.imageAlt} eager={active} className="aspect-square w-full rounded-xl object-contain" />
                    </div>
                  </div>}
                </div>
              </article>
            })}
          </div>
        </div>
        <div className="border-t border-line bg-[#111510]">
          <div className={`${shell} flex min-h-14 items-center gap-1.5 sm:gap-2`}>
            <button type="button" onClick={() => setActiveBanner((activeBanner - 1 + heroSlides.length) % heroSlides.length)} aria-label="Banner trước" className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-lime hover:text-lime sm:size-10"><span className="rotate-180"><Icon name="arrow" size={18} /></span></button>
            <button type="button" onClick={() => setActiveBanner((activeBanner + 1) % heroSlides.length)} aria-label="Banner tiếp theo" className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-lime hover:text-lime sm:size-10"><Icon name="arrow" size={18} /></button>
            <button type="button" onClick={() => setBannerPaused((paused) => !paused)} aria-label={bannerPaused ? 'Tiếp tục tự chuyển banner' : 'Tạm dừng tự chuyển banner'} aria-pressed={bannerPaused} className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-lime hover:text-lime sm:size-10"><Icon name={bannerPaused ? 'play' : 'pause'} size={17} /></button>
            <span className="mx-1 text-xs font-bold tracking-[.12em] text-muted">{String(activeBanner + 1).padStart(2, '0')} / {String(heroSlides.length).padStart(2, '0')}</span>
            <div role="group" aria-label="Chọn banner" className="ml-1 flex items-center gap-1.5 sm:gap-2">
              {heroSlides.map((slide, index) => <button key={slide.eyebrow} type="button" aria-label={`Hiển thị banner ${index + 1}: ${slide.eyebrow}`} aria-pressed={activeBanner === index} onClick={() => setActiveBanner(index)} className={`h-2.5 rounded-full transition-all ${activeBanner === index ? 'w-8 bg-lime' : 'w-2.5 bg-[#6b7165] hover:bg-[#aab39c]'}`} />)}
            </div>
          </div>
        </div>
      </section>

      <div className="border-b border-line bg-[#191d19]">
        <div className={`${shell} grid gap-x-5 gap-y-3 py-5 sm:grid-cols-3`}>
          {([{ icon: 'shield', title: 'Thông tin rõ ràng', text: 'Ảnh, giá và phân loại từng mẫu' }, { icon: 'box', title: 'Chọn mua dễ dàng', text: 'Gom sản phẩm vào một giỏ hàng' }, { icon: 'chat', title: 'Chốt đơn qua Zalo', text: 'Tư vấn trực tiếp với cửa hàng' }] as const).map((feature) => <div key={feature.icon} className="flex items-center gap-3 sm:justify-center">
            <div className="grid size-11 shrink-0 place-items-center rounded-lg border border-[#48533c] bg-[#232b20] text-lime"><Icon name={feature.icon} size={21} /></div>
            <div><p className="text-sm font-extrabold">{feature.title}</p><p className="mt-1 text-sm text-muted">{feature.text}</p></div>
          </div>)}
        </div>
      </div>

      <PremiumBanner open={showProduct} blocked={!!detail || !!view} />

      <section id="danh-muc" className={`${shell} scroll-mt-20 pt-11 pb-10 sm:pt-13 lg:scroll-mt-24`} aria-labelledby="category-heading">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div><p className="mb-2 text-[12px] font-extrabold tracking-[.16em] text-lime">MUA SẮM THEO NHÓM</p><h2 id="category-heading" className="text-3xl font-extrabold tracking-[-.035em] sm:text-[38px]">Danh mục sản phẩm</h2></div>
          <a href="#san-pham" onClick={() => choose('all')} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-lime hover:underline">Xem tất cả <Icon name="arrow" size={18} /></a>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((item) => <a key={item.id} href="#san-pham" onClick={() => choose(item.id)} aria-current={category === item.id ? 'true' : undefined} className={`group relative flex min-h-[115px] flex-col items-start justify-center gap-2 rounded-xl border p-4 transition hover:border-lime ${category === item.id ? 'border-lime bg-[#222b1d]' : 'border-line bg-panel'}`}>
            <span className="absolute top-3.5 right-3.5 text-muted group-hover:text-lime"><Icon name="diagonal" size={16} /></span>
            <span className="grid size-10 place-items-center rounded-lg bg-[#272f23] text-lime"><Icon name={item.id} size={22} /></span>
            <span className="text-sm font-extrabold">{item.name}</span>
          </a>)}
        </div>
      </section>

      <section id="san-pham" aria-labelledby="products-heading" className={`${shell} scroll-mt-20 pb-16 lg:scroll-mt-24`}>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-t border-line pt-8">
          <div><p className="mb-2 text-[12px] font-extrabold tracking-[.16em] text-lime">BỘ SƯU TẬP LOTTA</p><h2 id="products-heading" className="text-3xl font-extrabold tracking-[-.035em] sm:text-[38px]">{needle ? 'Kết quả tìm kiếm' : category === 'all' ? 'Sản phẩm nổi bật' : categoryName(category)}</h2></div>
          <label className="flex items-center gap-2 text-sm font-semibold text-muted">Sắp xếp <select className={`${field} w-auto`} value={sort} onChange={(e) => { setSort(e.target.value); setLimit(12) }}><option value="featured">Nổi bật</option><option value="low">Giá thấp đến cao</option><option value="high">Giá cao đến thấp</option><option value="az">Tên A–Z</option></select></label>
        </div>
        <div className="mb-5 flex flex-wrap gap-2" aria-label="Lọc sản phẩm">
          {[{ id: 'all', name: 'Tất cả' }, ...categories].map((item) => <button key={item.id} aria-pressed={category === item.id} onClick={() => { setCategory(item.id); setLimit(12) }} className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 text-sm font-bold transition ${category === item.id ? 'border-lime bg-lime text-[#141a0a]' : 'border-line text-muted hover:border-lime hover:text-lime'}`}>{item.id === 'all' && <Icon name="grid" size={16} />}{item.name}</button>)}
        </div>
        <p className="mb-4 text-sm text-muted" aria-live="polite">{filtered.length} sản phẩm{needle ? ` cho “${query.trim()}”` : ''}</p>
        {filtered.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{filtered.slice(0, limit).map((p) => <ProductCard key={p.id} product={p} open={() => showProduct(p)} quick={() => p.variants.length === 1 && p.variants[0].stock ? add(p, p.variants[0]) : showProduct(p)} />)}</div> : <div className="rounded-xl border border-line bg-panel px-5 py-10 text-center"><h3 className="text-lg font-extrabold">Không tìm thấy sản phẩm</h3><p className="mt-2 text-sm text-muted">Thử từ khóa khác hoặc xem lại toàn bộ danh mục.</p><button className={`${secondary} mt-4`} onClick={() => choose('all')}>Xem tất cả sản phẩm</button></div>}
        {filtered.length > limit && <div className="mt-8 text-center"><button className={secondary} onClick={() => setLimit(limit + 12)}>Xem thêm sản phẩm <Icon name="plus" size={18} /></button></div>}
      </section>
    </main>

    <footer id="lien-he" className="border-t border-line bg-[#191d19]">
      <div className={`${shell} flex flex-wrap items-center justify-between gap-6 py-9`}>
        <div><Brand /><p className="mt-3 text-sm text-muted">Thiết bị nhà tắm và nhà bếp cho tổ ấm của bạn.</p></div>
        <div className="flex flex-wrap gap-3"><button className={secondary} onClick={() => setView('contact')}><Icon name="qr" size={19} />Mã QR Zalo</button><a className={accent} href={zalo} target="_blank" rel="noreferrer"><Icon name="chat" size={19} /> Zalo 0333 888 257 <Icon name="diagonal" size={17} /></a></div>
      </div>
    </footer>

    <a href={zalo} target="_blank" rel="noreferrer" className="fixed right-4 bottom-4 z-20 grid size-[54px] place-items-center rounded-full border-2 border-[#91bcff] bg-[#075ac7] text-sm font-extrabold text-white shadow-lg hover:bg-[#084996] sm:right-6 sm:bottom-6" aria-label="Nhắn Zalo cho Thuận Trang">Zalo</a>
    <div role="status" className="pointer-events-none fixed bottom-5 left-5 z-30 max-w-[calc(100%-6rem)]">{status && <span className="flex items-center gap-2 rounded-lg border border-[#526241] bg-panel px-4 py-3 text-sm font-bold shadow-xl"><span className="text-lime"><Icon name="check" size={18} /></span>{status}</span>}</div>

    {detail && <Modal title="Chi tiết sản phẩm" close={() => setDetail(null)}><Detail key={detail.product.id} product={detail.product} initialVariant={detail.variant} add={add} buyNow={buyNow} /></Modal>}
    {view && <Modal title={view === 'cart' ? 'Giỏ hàng của bạn' : view === 'checkout' ? 'Thông tin đặt hàng' : view === 'contact' ? 'Liên hệ qua Zalo' : 'Gửi đơn qua Zalo'} close={closeOrderFlow} wide={view === 'checkout' || view === 'send'}>
      {view === 'contact' && <div className="grid justify-items-center gap-4 text-center"><p className="text-sm text-muted">Quét mã QR bằng Zalo để tìm Thuận Đỗ · 0333 888 257.</p><Image src="/zalo-qr.png" alt="Mã QR liên hệ Zalo Thuận Đỗ" className="aspect-square w-full max-w-60 rounded-lg bg-white" eager /><a href={zalo} target="_blank" rel="noreferrer" className={accent}><Icon name="chat" size={18} />Mở Zalo <Icon name="diagonal" size={16} /></a></div>}
      {view === 'cart' && (items.length ? <>
        <div className="divide-y divide-line">{items.map((item) => <div key={`${item.productId}-${item.variantId}`} className="flex flex-wrap items-center gap-3 py-4 first:pt-0">
          <Image src={variantPhoto(item.p, item.v) || item.p.images[0]} alt="" fallback={item.p.images[0]} className="size-16 rounded-lg bg-white object-contain" />
          <div className="min-w-[130px] flex-1"><p className="text-sm font-extrabold">{item.p.title}</p>{item.v.name && <p className="mt-1 text-sm text-muted">{item.v.name}</p>}<p className="mt-1 text-sm font-extrabold text-lime">{money(item.v.price * item.quantity)}</p></div>
          <div className="flex items-center rounded-lg border border-line">
            <button aria-label={`Giảm số lượng ${item.p.title} ${item.v.name}`} className="grid size-11 place-items-center hover:text-lime" onClick={() => change(item, item.quantity - 1)}><Icon name="minus" size={16} /></button><span className="min-w-7 text-center text-sm">{item.quantity}</span><button aria-label={`Tăng số lượng ${item.p.title} ${item.v.name}`} disabled={item.quantity >= item.v.stock} className="grid size-11 place-items-center hover:text-lime disabled:text-muted" onClick={() => change(item, item.quantity + 1)}><Icon name="plus" size={16} /></button>
          </div>
          <button className="min-h-11 px-1 text-sm text-muted hover:text-lime" aria-label={`Xóa ${item.p.title} ${item.v.name}`} onClick={() => change(item, 0)}>Xóa</button>
        </div>)}</div>
        <div className="mt-4 flex justify-between border-t border-line pt-5 font-extrabold"><span>Tạm tính</span><span className="text-lime">{money(total)}</span></div>
        <p className="mt-2 text-sm text-muted">Miễn phí vận chuyển toàn quốc.</p>
        <button className={`${accent} mt-5 w-full`} onClick={() => setView('checkout')}>Tiếp tục đặt hàng <Icon name="arrow" size={18} /></button>
      </> : <div className="py-6 text-center"><span className="inline-flex text-lime"><Icon name="cart" size={34} /></span><h3 className="mt-3 text-lg font-extrabold">Giỏ hàng đang trống</h3><a href="#san-pham" className={`${accent} mt-4`} onClick={() => setView(null)}>Chọn sản phẩm <Icon name="arrow" size={18} /></a></div>)}
      {view === 'checkout' && <form className="grid gap-5" onSubmit={async (e) => {
        e.preventDefault()
        if (!items.length || orderSaving) return
        const data = new FormData(e.currentTarget)
        const value = (key: string) => String(data.get(key) ?? '').trim()
        const next = { name: value('name'), phone: value('phone'), address: value('address'), note: value('note') }
        setOrderSaving(true)
        setOrderError('')
        try {
          const saved = await saveOrder({
            idempotencyKey: orderKey,
            recipient: next,
            website: value('website'),
            items: items.map(({ p, v, quantity }) => ({
              productId: p.id,
              variantId: v.id,
              name: p.title,
              variantName: v.name,
              quantity,
              unitPrice: v.price,
              imageUrl: new URL(assetUrl(p.images[0]), window.location.origin).href,
            })),
          })
          setRecipient(next)
          setOrderCode(saved.orderCode)
          setEmailNotificationStatus(saved.notificationStatus)
          setOrder(['ĐƠN ĐẶT HÀNG - THUẬN TRANG LOTTA SMART HOME', `Mã đơn: ${saved.orderCode}`, 'Gửi đến Zalo: Thuận Đỗ · 0333 888 257', '', ...items.flatMap(({ p, v, quantity }) => [
            `• ${p.title} [${p.id}]${v.name ? ` – ${v.name}` : ''} × ${quantity}: ${money(v.price * quantity)}`,
            `  Ảnh: ${new URL(assetUrl(p.images[0]), window.location.origin).href}`,
          ]), '', `Tạm tính: ${money(total)}`, 'Phí vận chuyển: Miễn phí toàn quốc', `Họ tên: ${next.name}`, `Điện thoại: ${next.phone}`, `Địa chỉ: ${next.address}`, ...(next.note ? [`Ghi chú: ${next.note}`] : []), '', 'Vui lòng xác nhận còn hàng và cách thanh toán.'].join('\n'))
          setCopyStatus('idle')
          setView('send')
          setStatus(`Đã lưu đơn ${saved.orderCode}. Bạn có thể tiếp tục gửi qua Zalo.`)
        } catch (error) {
          setOrderError(error instanceof Error ? error.message : 'Không thể lưu đơn hàng. Vui lòng thử lại.')
        } finally {
          setOrderSaving(false)
        }
      }}>
        <OrderProgress step={1} />
        <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 content-start gap-4 rounded-xl border border-line bg-[#171b17] p-4 sm:p-5">
            <div><h3 className="text-[1rem] font-extrabold text-ink">Thông tin nhận hàng</h3><p className="mt-1 text-sm leading-5 text-muted">Thông tin và đơn hàng sẽ được lưu trên hệ thống để cửa hàng xác nhận và giao hàng.</p></div>
            <label className="grid gap-2 text-sm font-bold">Họ và tên<input className={field} name="name" defaultValue={recipient.name} autoComplete="name" placeholder="Ví dụ: Nguyễn Văn A" required pattern=".*\S.*" /></label>
            <label className="grid gap-2 text-sm font-bold">Số điện thoại<input className={field} name="phone" defaultValue={recipient.phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="Ví dụ: 0901 234 567" required pattern="\+?[0-9][0-9 .\-]{7,18}[0-9]" /></label>
            <label className="grid gap-2 text-sm font-bold">Địa chỉ nhận hàng<input className={field} name="address" defaultValue={recipient.address} autoComplete="street-address" placeholder="Số nhà, đường, phường/xã, tỉnh/thành" required pattern=".*\S.*" /></label>
            <label className="grid gap-2 text-sm font-bold">Ghi chú <span className="sr-only">(không bắt buộc)</span><textarea className={field} name="note" defaultValue={recipient.note} placeholder="Không bắt buộc" rows={2} /></label>
            <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
            {orderError && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-sm text-red-200">{orderError}</p>}
          </div>
          <OrderSummary items={items} total={total} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4"><button type="button" className={secondary} disabled={orderSaving} onClick={() => setView('cart')}>Về giỏ hàng</button><button disabled={orderSaving} className={`${accent} disabled:cursor-wait disabled:opacity-60`}>{orderSaving ? 'Đang lưu đơn...' : orderCode ? 'Cập nhật đơn' : 'Lưu đơn & xem lại'} {!orderSaving && <Icon name="arrow" size={18} />}</button></div>
      </form>}
      {view === 'send' && <div className="grid gap-5">
        <OrderProgress step={2} />
        <p role="status" className={`rounded-lg border px-4 py-3 text-sm font-bold ${emailNotificationStatus === 'sent' ? 'border-lime/30 bg-[#252d20] text-lime' : 'border-amber-500/40 bg-amber-950/30 text-amber-200'}`}>
          {emailNotificationStatus === 'sent'
            ? `Đơn ${orderCode} đã lưu; cửa hàng đã được báo qua email.`
            : emailNotificationStatus === 'failed'
              ? `Đơn ${orderCode} đã lưu nhưng email báo cửa hàng chưa gửi được. Vui lòng nhắn Zalo để báo đơn ngay.`
              : `Đơn ${orderCode} đã lưu nhưng email báo cửa hàng chưa được cấu hình. Vui lòng nhắn Zalo để báo đơn ngay.`}
        </p>
        <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <OrderSummary items={items} total={total} />
          <div className="grid min-w-0 gap-3">
            <section className="rounded-xl border border-line bg-base p-4" aria-label="Thông tin nhận hàng">
              <h3 className="text-[1rem] font-extrabold text-ink">Thông tin nhận hàng</h3>
              <p className="mt-2 text-sm leading-6 break-words">{recipient.name} · {recipient.phone}</p>
              <p className="text-sm leading-6 break-words text-muted">{recipient.address}</p>
              {recipient.note && <p className="mt-1 text-sm leading-6 break-words text-muted">Ghi chú: {recipient.note}</p>}
            </section>
          </div>
        </div>
        <div className="grid justify-items-start gap-3 border-t border-line pt-4">
          <p className="max-w-2xl text-sm leading-6 text-muted">Trên điện thoại, chọn Zalo trong bảng chia sẻ, chọn chat Thuận Đỗ · 0333 888 257 rồi kiểm tra nội dung và nhấn Gửi. Trên máy tính, chat Zalo sẽ mở và đơn được sao chép; nhấn Ctrl+V trong khung chat để dán. Trình duyệt không thể tự dán hoặc gửi tin thay bạn.</p>
          <p role="status" className={copyStatus === 'manual' ? 'text-sm leading-6 text-muted' : 'sr-only'}>{copyStatus === 'manual' ? 'Không thể tự sao chép. Chọn nội dung đơn bên dưới để sao chép thủ công.' : ''}</p>
          <textarea ref={orderRef} className={copyStatus === 'manual' ? `${field} mt-2 min-h-32` : 'sr-only'} tabIndex={copyStatus === 'manual' ? 0 : -1} readOnly value={order} aria-label="Nội dung đơn hàng để gửi qua Zalo" />
          <a className={`${accent} w-full sm:w-auto`} href={zalo} target="_blank" rel="noreferrer" onClick={(event) => {
            const isTouchDevice = navigator.maxTouchPoints > 0 || window.matchMedia('(pointer: coarse)').matches
            if (isTouchDevice && typeof navigator.share === 'function') {
              event.preventDefault()
              void shareOrder()
            } else {
              openZaloWithOrder()
            }
          }}><Icon name="chat" size={18} />Đặt Hàng <Icon name="diagonal" size={16} /></a>
        </div>
      </div>}
    </Modal>}
  </div>
}
