export function BrandMark({ className = 'size-6.5' }: { className?: string }) {
  return (
    <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="6" fill="var(--hr-accent)" />
      <path
        d="M5.35 19.5Q5.06 19.5 5.06 19.29Q5.06 19.06 5.48 19L5.9 18.94Q6.35 18.88 6.53 18.72Q6.71 18.56 6.79 18.12L9.62 5.88Q9.73 5.44 9.62 5.29Q9.52 5.15 9.1 5.06L8.69 4.98Q8.42 4.92 8.42 4.75Q8.42 4.5 8.79 4.5H12.54Q12.83 4.5 12.83 4.73Q12.83 4.96 12.46 5L11.96 5.06Q11.5 5.12 11.33 5.29Q11.17 5.46 11.06 5.9L9.85 11.12Q9.79 11.42 10.08 11.42H14.21Q14.5 11.42 14.56 11.12L15.77 5.9Q15.88 5.46 15.77 5.29Q15.67 5.12 15.25 5.06L14.79 5Q14.5 4.98 14.5 4.75Q14.5 4.5 14.9 4.5H18.65Q18.94 4.5 18.94 4.71Q18.94 4.94 18.52 5L18.1 5.06Q17.65 5.12 17.48 5.28Q17.31 5.44 17.21 5.88L14.38 18.12Q14.29 18.56 14.39 18.71Q14.48 18.85 14.9 18.94L15.31 19.02Q15.58 19.08 15.58 19.25Q15.58 19.5 15.21 19.5H11.46Q11.17 19.5 11.17 19.27Q11.17 19.04 11.54 19L12.04 18.94Q12.5 18.88 12.68 18.71Q12.85 18.54 12.94 18.1L14.27 12.33Q14.33 12.04 14.06 12.04H9.94Q9.62 12.04 9.56 12.33L8.23 18.1Q8.15 18.54 8.24 18.71Q8.33 18.88 8.75 18.94L9.21 19Q9.5 19.02 9.5 19.25Q9.5 19.5 9.1 19.5Z"
        fill="var(--hr-text-on-accent)"
      />
    </svg>
  )
}

export function BrandWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-brand text-[1.42rem] leading-none font-semibold tracking-[-0.02em] text-[var(--hr-text)] ${className}`}>
      <span className="text-[var(--hr-accent-text)] italic">Homeo</span>Remedica
    </span>
  )
}
