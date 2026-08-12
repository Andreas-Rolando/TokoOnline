import { Star } from "lucide-react";

export function StarRating({
  rating,
  reviewCount,
  size = 14,
}: {
  rating: number;
  reviewCount?: number;
  size?: number;
}) {
  const filled = Math.round(rating);
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }, (_, i) => (
          <Star
            key={i}
            size={size}
            stroke="#b68235"
            strokeWidth={1.5}
            fill={i < filled ? "#b68235" : "none"}
          />
        ))}
      </div>
      {reviewCount !== undefined && (
        <span className="text-xs text-text/60">
          {rating.toFixed(1)} ({reviewCount} ulasan)
        </span>
      )}
    </div>
  );
}
