import { IconStar } from './icons';

export default function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`Рейтинг ${rating} из 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <IconStar
          key={i}
          width={size}
          height={size}
          style={{ color: i <= Math.round(rating) ? 'var(--gold)' : '#39352c' }}
        />
      ))}
    </span>
  );
}
