import { useEffect, useRef } from 'react';
import { classes } from 'utils/style';
import styles from './SourceText.module.css';

/**
 * A text document (a letter, a fax, a contract) with numbered lines, so extracted values can point at
 * the exact line they came from. Lines keep their spacing (tables in letters line up) and wrap on
 * phones. marks: { [line]: 'accent' | 'ok' | 'warn' | 'bad' } tints lines; active: one line number
 * outlined and scrolled into view inside the box (not the page); reading: lines up to this number are
 * read (the rest dim) while a run is in flight. onHover(line | null) for linking back to fields.
 * title / meta sit in a header strip; --uiSourceHeight sets the scroll height.
 */
export function SourceText({
  text = '',
  marks = {},
  active,
  reading,
  onHover,
  title,
  meta,
  label = 'Document',
  className,
  ...rest
}) {
  const box = useRef(null);
  const lines = String(text).split(/\r?\n/);

  useEffect(() => {
    if (!active || !box.current) return;
    const row = box.current.querySelector(`[data-line="${active}"]`);
    if (!row) return;
    const top = row.offsetTop - box.current.clientHeight / 2 + row.clientHeight / 2;
    box.current.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }, [active]);

  return (
    <figure className={classes(styles.doc, className)} aria-label={label} {...rest}>
      {(title || meta) && (
        <figcaption className={styles.head}>
          {title && <span className={styles.title}>{title}</span>}
          {meta && <span className={styles.meta}>{meta}</span>}
        </figcaption>
      )}
      <div className={styles.scroll} ref={box} onMouseLeave={onHover ? () => onHover(null) : undefined}>
        <ol className={styles.lines}>
          {lines.map((line, index) => {
            const n = index + 1;
            return (
              <li
                key={n}
                data-line={n}
                data-mark={marks[n] || undefined}
                data-active={active === n || undefined}
                data-unread={reading != null && n > reading ? true : undefined}
                className={styles.line}
                onMouseEnter={onHover ? () => onHover(n) : undefined}
              >
                <span className={styles.num} aria-hidden>
                  {n}
                </span>
                <span className={styles.text}>{line || ' '}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </figure>
  );
}
