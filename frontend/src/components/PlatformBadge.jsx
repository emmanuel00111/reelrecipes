import clsx from 'clsx'

const PLATFORMS = {
  youtube: { label: 'YouTube', dot: 'bg-[#ff0033]' },
  tiktok: { label: 'TikTok', dot: 'bg-[#25f4ee]' },
  instagram: { label: 'Instagram', dot: 'bg-[#e1306c]' },
  upload: { label: 'Upload', dot: 'bg-ink-400' },
}

export default function PlatformBadge({ platform, className }) {
  const p = PLATFORMS[platform]
  if (!p) return null
  return (
    <span className={clsx('inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-ink-700 shadow-sm backdrop-blur', className)}>
      <span className={clsx('h-1.5 w-1.5 rounded-full', p.dot)} />{p.label}
    </span>
  )
}
