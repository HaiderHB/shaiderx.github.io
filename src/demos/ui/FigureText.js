import { classes } from 'utils/style';
import styles from './FigureText.module.css';

/**
 * Text an LLM wrote, with every figure a code check looked at marked in place: verified figures as a
 * quiet chip (title: where the number came from; clickable with onFigure), blocked figures struck
 * through in the bad tone with a short tag, so a reader sees which numbers were checked and which
 * were stopped before they reached anyone.
 * text; figures: [{ start, end, ok, title }] (character offsets into text); onFigure(figure) makes
 * verified figures buttons; blockedLabel: the tag after a blocked figure; as: wrapper element.
 */
export function FigureText({ text, figures = [], onFigure, blockedLabel = 'blocked', as: Component = 'p', className }) {
  const source = String(text || '');
  const marks = [...figures].filter(fig => fig.end > fig.start && fig.end <= source.length).sort((a, b) => a.start - b.start);
  const parts = [];
  let at = 0;
  marks.forEach((fig, index) => {
    if (fig.start < at) return;
    if (fig.start > at) parts.push(<span key={`t${index}`}>{source.slice(at, fig.start)}</span>);
    const raw = source.slice(fig.start, fig.end);
    if (fig.ok) {
      parts.push(
        onFigure ? (
          <button key={`f${index}`} type="button" className={styles.figure} title={fig.title} onClick={() => onFigure(fig)}>
            {raw}
          </button>
        ) : (
          <span key={`f${index}`} className={styles.figure} title={fig.title}>
            {raw}
          </span>
        )
      );
    } else {
      parts.push(
        <span key={`f${index}`} className={styles.blocked} title={fig.title}>
          <del>{raw}</del>
          <span className={styles.tag}>{blockedLabel}</span>
        </span>
      );
    }
    at = fig.end;
  });
  if (at < source.length) parts.push(<span key="end">{source.slice(at)}</span>);
  return <Component className={classes(styles.text, className)}>{parts}</Component>;
}
