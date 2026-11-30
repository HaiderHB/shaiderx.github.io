// Panels for the Owner demo page: the sample picker, the phone ordering page built from the typed
// menu, the owner's confirm list, the win-back pieces and the eval table. Plain React + CSS module.
import { Button, Card, CardHead, CardTitle, Pill, StatusIcon } from 'demos/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheck, FiChevronRight, FiEyeOff, FiMinus, FiPlus, FiShoppingBag, FiUpload, FiX } from 'react-icons/fi';
import { money, money2 } from './logic.mjs';
import styles from './Owner.module.css';

// --- sample picker ---------------------------------------------------------------------------------

export function MenuPicker({ samples, value, onPick, upload, onUpload, disabled }) {
  const input = useRef(null);
  return (
    <div className={styles.picker} role="group" aria-label="Sample menus">
      {samples.map(sample => (
        <button
          key={sample.id}
          type="button"
          className={styles.pick}
          aria-pressed={!upload && value === sample.id}
          disabled={disabled}
          onClick={() => onPick(sample.id)}
          data-kit={`pick-${sample.id}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sample.image.src} alt="" width={sample.image.width} height={sample.image.height} />
          <span className={styles.pickText}>
            <strong>{sample.short}</strong>
            <small>{sample.kind}</small>
          </span>
        </button>
      ))}
      <button
        type="button"
        className={styles.pick}
        data-upload
        aria-pressed={Boolean(upload)}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <span className={styles.uploadIcon} aria-hidden>
          <FiUpload />
        </span>
        <span className={styles.pickText}>
          <strong>{upload ? upload.name : 'Your menu'}</strong>
          <small>{upload ? 'Uploaded photo' : 'Photo or scan'}</small>
        </span>
        <input
          ref={input}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onUpload(file);
          }}
        />
      </button>
    </div>
  );
}

// --- the generated ordering page -------------------------------------------------------------------

const isAddOn = option =>
  option.from !== 'model' || /^\+/.test(option.priceText) || /^(add|with|sub|make|extra)\b/i.test(option.name);

export const priceOf = (item, fixes) => (fixes[item.id]?.price !== undefined ? fixes[item.id].price : item.price);
const priceBlocked = (item, fixes) => item.flags.some(flag => flag.field === 'price') && !fixes[item.id];

function ItemCard({ item, fixes, brand, onAdd, index, appear }) {
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState(null);
  const [addOns, setAddOns] = useState([]);
  const blocked = priceBlocked(item, fixes);
  const hidden = fixes[item.id]?.hidden;
  const base = priceOf(item, fixes);
  const sizes = item.options.filter(option => !isAddOn(option) && option.price != null);
  const extras = item.options.filter(option => isAddOn(option) && option.price != null);
  const flagged = item.flags.length > 0 && !fixes[item.id];
  if (hidden) return null;
  const unit = (size ? size.price : base || 0) + extras.filter(o => addOns.includes(o.name)).reduce((s, o) => s + o.price, 0);
  const add = () => {
    if (blocked) return;
    if ((sizes.length || extras.length) && !open) {
      setOpen(true);
      return;
    }
    onAdd({
      itemId: item.id,
      name: item.name,
      price: unit,
      detail: [size?.name, ...addOns].filter(Boolean).join(', '),
    });
    setOpen(false);
    setSize(null);
    setAddOns([]);
  };
  return (
    <li
      className={styles.item}
      data-flagged={flagged || undefined}
      data-blocked={blocked || undefined}
      data-appear={appear || undefined}
      style={appear ? { animationDelay: `${Math.min(index, 14) * 55}ms` } : undefined}
      data-kit={`item-${item.id}`}
    >
      <div className={styles.itemMain}>
        <div className={styles.itemText}>
          <span className={styles.itemName}>{item.name}</span>
          {item.description && <span className={styles.itemDesc}>{item.description}</span>}
          <span className={styles.itemPrice}>
            {blocked ? (
              <span className={styles.checkChip}>Price to confirm</span>
            ) : (
              <>
                {money2(base)}
                {sizes.length > 0 && <small> · {sizes.length + 1} sizes</small>}
                {extras.length > 0 && <small> · add-ons</small>}
              </>
            )}
          </span>
        </div>
        <button
          type="button"
          className={styles.addButton}
          onClick={add}
          disabled={blocked}
          aria-label={blocked ? `${item.name}: price not confirmed yet` : `Add ${item.name}`}
          style={{ '--brand': brand.accent }}
        >
          <FiPlus aria-hidden />
        </button>
      </div>
      {open && (
        <div className={styles.optionSheet}>
          {sizes.length > 0 && (
            <fieldset>
              <legend>Size</legend>
              <label>
                <input type="radio" name={`${item.id}-size`} checked={!size} onChange={() => setSize(null)} />
                <span>Regular</span>
                <em>{money2(base)}</em>
              </label>
              {sizes.map(option => (
                <label key={option.name}>
                  <input
                    type="radio"
                    name={`${item.id}-size`}
                    checked={size?.name === option.name}
                    onChange={() => setSize(option)}
                  />
                  <span>{option.name}</span>
                  <em>{money2(option.price)}</em>
                </label>
              ))}
            </fieldset>
          )}
          {extras.length > 0 && (
            <fieldset>
              <legend>Add-ons</legend>
              {extras.map(option => (
                <label key={option.name}>
                  <input
                    type="checkbox"
                    checked={addOns.includes(option.name)}
                    onChange={event =>
                      setAddOns(list =>
                        event.target.checked ? [...list, option.name] : list.filter(name => name !== option.name)
                      )
                    }
                  />
                  <span>{option.name}</span>
                  <em>+{money2(option.price)}</em>
                </label>
              ))}
            </fieldset>
          )}
          <div className={styles.optionActions}>
            <button type="button" className={styles.ghostSmall} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="button" className={styles.brandButton} style={{ '--brand': brand.accent }} onClick={add}>
              Add · {money2(unit)}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * A mobile ordering page rendered straight from the typed menu: categories, item cards with sizes
 * and add-ons, a cart. Items whose price is not confirmed show "Price to confirm" and cannot be added.
 */
export function OrderPage({ menu, brand, fixes, state, runKey }) {
  const [section, setSection] = useState(null);
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const scroller = useRef(null);
  const appear = state === 'fresh';

  useEffect(() => {
    setCart([]);
    setCartOpen(false);
    setSection(null);
    scroller.current?.scrollTo?.({ top: 0 });
  }, [runKey]);

  const count = cart.reduce((sum, line) => sum + line.qty, 0);
  const subtotal = cart.reduce((sum, line) => sum + line.qty * line.price, 0);
  const addLine = line =>
    setCart(list => {
      const key = `${line.itemId}|${line.detail}|${line.price}`;
      const found = list.find(item => item.key === key);
      return found
        ? list.map(item => (item.key === key ? { ...item, qty: item.qty + 1 } : item))
        : [...list, { ...line, key, qty: 1 }];
    });
  const jump = id => {
    setSection(id);
    const target = scroller.current?.querySelector(`[data-section="${id}"]`);
    if (target && scroller.current) scroller.current.scrollTo({ top: target.offsetTop - 52, behavior: 'smooth' });
  };

  return (
    <div className={styles.phone} style={{ '--brand': brand.accent, '--brandInk': brand.ink, '--brandSoft': brand.soft }}>
      <div className={styles.phoneNotch} aria-hidden />
      <div className={styles.screen} data-kit="phone">
        {state === 'empty' && (
          <div className={styles.screenEmpty}>
            <FiShoppingBag aria-hidden />
            <p>Your ordering page appears here.</p>
          </div>
        )}
        {state === 'loading' && (
          <div className={styles.screenLoading} aria-label="Building the ordering page">
            <span className={styles.skelHead} />
            <span className={styles.skelChips} />
            {[0, 1, 2, 3, 4].map(n => (
              <span key={n} className={styles.skelCard} />
            ))}
          </div>
        )}
        {menu && state !== 'loading' && state !== 'empty' && (
          <>
            <div className={styles.screenScroll} ref={scroller}>
              <header className={styles.storeHead}>
                <span className={styles.storeName}>{menu.restaurant}</span>
                <span className={styles.storeMeta}>Pickup · ready in 20-30 min · Open until 10 pm</span>
              </header>
              <nav className={styles.cats} aria-label="Menu sections">
                {menu.sections.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={section === item.id}
                    onClick={() => jump(item.id)}
                  >
                    {titleCase(item.name)}
                  </button>
                ))}
              </nav>
              {menu.sections.map((group, s) => (
                <section key={group.id} data-section={group.id} className={styles.menuSection}>
                  <h3>{titleCase(group.name)}</h3>
                  {group.note && <p className={styles.sectionNote}>{group.note}</p>}
                  <ul>
                    {group.items.map((item, i) => (
                      <ItemCard
                        key={`${runKey}-${item.id}`}
                        item={item}
                        fixes={fixes}
                        brand={brand}
                        onAdd={addLine}
                        index={s * 3 + i}
                        appear={appear}
                      />
                    ))}
                  </ul>
                </section>
              ))}
              <p className={styles.storeFoot}>Ordering page generated from a photo of the menu. Fictional restaurant.</p>
            </div>
            {count > 0 && !cartOpen && (
              <button type="button" className={styles.cartBar} onClick={() => setCartOpen(true)} data-kit="cartbar">
                <span>
                  <FiShoppingBag aria-hidden /> {count} {count === 1 ? 'item' : 'items'}
                </span>
                <span>
                  View cart · {money2(subtotal)} <FiChevronRight aria-hidden />
                </span>
              </button>
            )}
            {cartOpen && (
              <div className={styles.cartSheet} role="dialog" aria-label="Cart">
                <div className={styles.cartHead}>
                  <strong>Your order</strong>
                  <button type="button" onClick={() => setCartOpen(false)} aria-label="Close cart">
                    <FiX aria-hidden />
                  </button>
                </div>
                <ul>
                  {cart.map(line => (
                    <li key={line.key}>
                      <span>
                        {line.name}
                        {line.detail && <small>{line.detail}</small>}
                      </span>
                      <span className={styles.qty}>
                        <button
                          type="button"
                          aria-label={`One less ${line.name}`}
                          onClick={() =>
                            setCart(list =>
                              list
                                .map(item => (item.key === line.key ? { ...item, qty: item.qty - 1 } : item))
                                .filter(item => item.qty > 0)
                            )
                          }
                        >
                          <FiMinus aria-hidden />
                        </button>
                        {line.qty}
                        <button type="button" aria-label={`One more ${line.name}`} onClick={() => addLine(line)}>
                          <FiPlus aria-hidden />
                        </button>
                      </span>
                      <em>{money2(line.qty * line.price)}</em>
                    </li>
                  ))}
                </ul>
                <div className={styles.cartTotal}>
                  <span>Subtotal</span>
                  <strong>{money2(subtotal)}</strong>
                </div>
                <button type="button" className={styles.brandButton} disabled>
                  Checkout (not part of this demo)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

const titleCase = text =>
  /[a-z]/.test(text) ? text : text.toLowerCase().replace(/(^|\s)(\S)/g, (m, space, letter) => space + letter.toUpperCase());

// --- the owner's confirm list ------------------------------------------------------------------------

function FixRow({ flagItem, fix, onFix }) {
  const { item, flags } = flagItem;
  const priceFlag = flags.find(flag => flag.field === 'price');
  const [editing, setEditing] = useState(item.price == null && Boolean(priceFlag));
  const [value, setValue] = useState(item.price != null ? String(item.price) : '');
  const parsed = Number(String(value).replace(/[$\s]/g, ''));
  const valid = parsed > 0 && parsed < 1000;
  const reason = (priceFlag || flags[0]).text;

  if (fix) {
    return (
      <li className={styles.fixRow} data-done data-kit={`fix-${item.id}`}>
        <span className={styles.fixIcon}>
          <FiCheck aria-hidden />
        </span>
        <span className={styles.fixText}>
          <strong>{item.name}</strong>
          <small>{fix.hidden ? 'Hidden from the ordering page' : `Confirmed at ${money2(fix.price ?? item.price)}`}</small>
        </span>
        <button type="button" className={styles.linkButton} onClick={() => onFix(item.id, null)}>
          Undo
        </button>
      </li>
    );
  }

  return (
    <li className={styles.fixRow} data-kit={`fix-${item.id}`}>
      <span className={styles.fixIcon} data-tone="warn">
        !
      </span>
      <span className={styles.fixText}>
        <strong>
          {item.name}
          {item.price != null && priceFlag && <span className={styles.readAs}>read as {money2(item.price)}</span>}
        </strong>
        <small>{reason}</small>
        {editing ? (
          <span className={styles.fixEdit}>
            <span className={styles.moneyInput}>
              <span aria-hidden>$</span>
              <input
                inputMode="decimal"
                value={value}
                placeholder={priceFlag?.code === 'market' ? 'Today’s price' : 'Price'}
                aria-label={`Price for ${item.name}`}
                onChange={event => setValue(event.target.value.slice(0, 7))}
                onKeyDown={event => {
                  if (event.key === 'Enter' && valid) onFix(item.id, { price: Math.round(parsed * 100) / 100 });
                }}
              />
            </span>
            <Button size="s" disabled={!valid} onClick={() => onFix(item.id, { price: Math.round(parsed * 100) / 100 })}>
              Set price
            </Button>
            <button type="button" className={styles.linkButton} onClick={() => onFix(item.id, { hidden: true })}>
              <FiEyeOff aria-hidden /> Hide for now
            </button>
          </span>
        ) : (
          <span className={styles.fixEdit}>
            <Button size="s" onClick={() => onFix(item.id, { price: item.price })} data-kit={`confirm-${item.id}`}>
              <FiCheck aria-hidden /> {priceFlag ? `Confirm ${money2(item.price)}` : 'Looks right'}
            </Button>
            {priceFlag && (
              <button type="button" className={styles.linkButton} onClick={() => setEditing(true)}>
                Change
              </button>
            )}
          </span>
        )}
      </span>
    </li>
  );
}

/** The owner confirms only what the reader or the checks were unsure of: one tap per field. */
export function ReviewCard({ menu, fixes, onFix, status, published, onPublish, meta }) {
  const flagged = useMemo(() => {
    if (!menu) return [];
    return menu.sections.flatMap(section =>
      section.items.filter(item => item.flags.length).map(item => ({ item, flags: item.flags, section: section.name }))
    );
  }, [menu]);
  const open = flagged.filter(entry => !fixes[entry.item.id]).length;
  const items = menu ? menu.sections.reduce((sum, section) => sum + section.items.length, 0) : 0;
  const hidden = Object.values(fixes).filter(fix => fix?.hidden).length;

  return (
    <Card className={styles.review} data-kit="review">
      <CardHead
        aside={
          status === 'ready' && menu ? (
            <Pill tone={open ? 'warn' : 'ok'}>{open ? `${open} to confirm` : 'All set'}</Pill>
          ) : null
        }
      >
        <CardTitle>Before it goes live</CardTitle>
      </CardHead>
      {status !== 'ready' || !menu ? (
        <p className={styles.reviewEmpty}>
          {status === 'loading'
            ? 'Reading the menu: sections, dishes, prices, sizes and add-ons…'
            : 'Pick a menu photo. Anything the reader is unsure of lands here for one tap.'}
        </p>
      ) : (
        <>
          <p className={styles.reviewLede}>
            {flagged.length
              ? `${items} dishes read. ${flagged.length === 1 ? 'One needs' : `${flagged.length} need`} you; the rest is live.`
              : `${items} dishes read, nothing to confirm.`}
          </p>
          {flagged.length > 0 && (
            <ul className={styles.fixList}>
              {flagged.map(entry => (
                <FixRow key={entry.item.id} flagItem={entry} fix={fixes[entry.item.id]} onFix={onFix} />
              ))}
            </ul>
          )}
          <dl className={styles.readStats}>
            {meta.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className={styles.publishRow}>
            {published ? (
              <span className={styles.published} role="status">
                <FiCheck aria-hidden /> Published (simulated): {items - hidden} dishes orderable
              </span>
            ) : (
              <Button onClick={onPublish} disabled={open > 0} data-kit="publish">
                {open > 0 ? `Confirm ${open} more to publish` : 'Publish ordering page'}
              </Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

// --- win-back ---------------------------------------------------------------------------------------

export function SmsBubble({ text, name }) {
  return (
    <div className={styles.sms} data-kit="sms">
      <div className={styles.smsHead}>
        <span className={styles.smsAvatar} aria-hidden>
          NR
        </span>
        <span>
          <strong>Nonna Rosa’s</strong>
          <small>Text message to {name}</small>
        </span>
      </div>
      <p className={styles.smsBubble}>{text}</p>
    </div>
  );
}

export function EmailPreview({ subject, preview, body }) {
  return (
    <div className={styles.email} data-kit="email">
      <div className={styles.emailHead}>
        <span className={styles.emailFrom}>Rosa at Nonna Rosa’s</span>
        <strong>{subject}</strong>
        <small>{preview}</small>
      </div>
      <div className={styles.emailBody}>
        {String(body)
          .split(/\n{2,}/)
          .map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
      </div>
    </div>
  );
}

// --- eval table ------------------------------------------------------------------------------------

export function EvalCases({ cases, imageFor, active, onSelect }) {
  return (
    <div className={styles.evalTable} aria-label="Eval results per menu" data-kit="evaltable">
      <div className={styles.evalRow} data-head aria-hidden>
        <span>Menu</span>
        <span>Items found</span>
        <span>Prices exact</span>
        <span>Flagged</span>
        <span>Read time</span>
        <span>Pass</span>
      </div>
      {cases.map(item => {
        const image = imageFor(item.id);
        return (
          <button
            key={item.id}
            type="button"

            className={styles.evalRow}
            aria-pressed={active === item.id}
            onClick={() => onSelect(item.id)}
            data-kit={`eval-${item.id}`}
          >
            <span className={styles.evalMenu}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.src} alt="" width={image.width} height={image.height} loading="lazy" />
              <span>
                <strong>{item.restaurant}</strong>
                <small>{item.hard}</small>
              </span>
            </span>
            <span className={styles.num} data-label="Items">
              {item.found}/{item.gold}
            </span>
            <span className={styles.num} data-label="Prices" data-bad={item.wrong > 0 || undefined}>
              {item.pricesRight}/{item.found}
            </span>
            <span className={styles.num} data-label="Flagged">
              {item.flagged}
            </span>
            <span className={styles.num} data-label="Time">
              {(item.ms / 1000).toFixed(1)} s
            </span>
            <span className={styles.evalPass}>
              <StatusIcon status={item.pass ? 'pass' : 'fail'} variant="solid" />
            </span>
          </button>
        );
      })}
    </div>
  );
}

export { money };
