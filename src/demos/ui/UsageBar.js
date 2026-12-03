import { classes } from 'utils/style';
import styles from './UsageBar.module.css';

/**
 * A budget used over time (authorized units, seats, credits): what is used (solid), what is booked on
 * top (lighter), the rest of the budget hatched, and anything booked past the budget in the bad tone
 * beyond the end. pace (0..1) marks where use "should" be by now (time elapsed). The track is the
 * budget, or the booked total when that is larger. label is read out by screen readers.
 */
export function UsageBar({ used = 0, booked = 0, budget = 0, pace, tone = 'accent', label, className }) {
  const total = used + booked;
  const scale = Math.max(budget, total, 1);
  const pct = value => `${(Math.max(0, value) / scale) * 100}%`;
  const within = Math.min(total, budget);
  return (
    <span
      className={classes(styles.bar, className)}
      data-tone={tone}
      role="img"
      aria-label={label}
    >
      <span className={styles.budget} style={{ width: pct(budget) }} />
      <span className={styles.used} style={{ width: pct(Math.min(used, scale)) }} />
      <span className={styles.booked} style={{ left: pct(Math.min(used, budget)), width: pct(Math.max(0, within - used)) }} />
      {total > budget && <span className={styles.over} style={{ left: pct(budget), width: pct(total - budget) }} />}
      {pace != null && budget > 0 && <span className={styles.pace} style={{ left: pct(budget * Math.min(1, Math.max(0, pace))) }} />}
    </span>
  );
}
