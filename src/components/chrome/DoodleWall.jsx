import { useEffect, useId, useRef, useState } from "react";
import { designsConfigured, loadWall, submitDesign } from "@/lib/designs";
import { t } from "@/i18n";
import { cx } from "@/lib/utils";
import { Icon } from "@/components/ui/Icon";
import styles from "./DoodleWall.module.css";

const SIZE = 600; // square pad, exported as a 600×600 WebP
const PAPER = "#ffffff";
const UNDO = 15;
const COLOURS = ["#1a1814", "#7c1034", "#ff6d00", "#ffe600", "#2f9e5b", "#31a8ff", "#6b4fd8", "#e4007c"];

// a fixed, varied tilt per card so the row looks hand-pinned but never jumps
const tilt = (i) => [-6, 4, -3, 7, -5, 2, -7, 5][i % 8];

/* The footer's doodle wall: a star opens a small pad, the doodle is sent
   for approval (same `designs` table as /studio), and approved doodles and
   studio designs hang along the bottom of the footer as paper cards. */
export default function DoodleWall() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const starRef = useRef(null);

  useEffect(() => {
    if (designsConfigured) loadWall().then(setItems);
  }, []);

  const close = () => {
    setOpen(false);
    starRef.current?.focus();
  };

  return (
    <div className={styles.wall}>
      <div className={styles.invite}>
        <p className={styles.line}>
          {t("doodles.invite")} <span className={styles.dim}>{t("doodles.star")}</span>
        </p>
        <div className={styles.anchor}>
          <button
            ref={starRef}
            type="button"
            className={cx(styles.star, open && styles.starOn)}
            onClick={() => (open ? close() : setOpen(true))}
            aria-expanded={open}
            aria-label={t("doodles.open")}
          >
            <Icon name="spark" size={22} />
          </button>
          {open && <Pad onClose={close} />}
        </div>
      </div>

      <ul className={styles.cards} aria-label={t("doodles.wall")}>
        {items.map((item, i) => {
          const name = item.name || t("doodles.anonymous");
          return (
            <li key={item.id} className={styles.card} style={{ "--tilt": `${tilt(i)}deg` }}>
              <img src={item.image_url} alt={item.title || t("doodles.by", { name })} loading="lazy" width="600" height="600" />
              <span className="mono">{name}</span>
            </li>
          );
        })}
        <li className={cx(styles.card, styles.blank)} style={{ "--tilt": `${tilt(items.length)}deg` }} aria-hidden="true">
          <span className={styles.blankText}>{t("doodles.yours")}</span>
        </li>
      </ul>
    </div>
  );
}

/* The little drawing panel: pen / erase, eight colours, size, undo, clear,
   an optional name and Submit. */
function Pad({ onClose }) {
  const id = useId();
  const canvasRef = useRef(null);
  const panelRef = useRef(null);
  const undo = useRef([]);
  const stroke = useRef(null);
  const [colour, setColour] = useState(COLOURS[0]);
  const [erase, setErase] = useState(false);
  const [size, setSize] = useState(6);
  const [name, setName] = useState("");
  const [drawn, setDrawn] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [status, setStatus] = useState("idle"); // idle · sending · sent · error
  const [error, setError] = useState("");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const ctx = () => canvasRef.current.getContext("2d", { willReadFrequently: true });
  const blank = () => {
    const c = ctx();
    c.fillStyle = PAPER;
    c.fillRect(0, 0, SIZE, SIZE);
  };

  // every new pad (first open, or "Draw another") starts as white paper
  const padRef = (el) => {
    canvasRef.current = el;
    if (el && !el.dataset.paper) {
      el.dataset.paper = "1";
      blank();
    }
  };

  useEffect(() => {
    panelRef.current.querySelector("button")?.focus();
    const onKey = (event) => event.key === "Escape" && closeRef.current();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // once per opening: re-running would wipe the doodle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (event) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: ((event.clientX - r.left) * SIZE) / r.width, y: ((event.clientY - r.top) * SIZE) / r.height };
  };

  const onDown = (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const c = ctx();
    undo.current.push(c.getImageData(0, 0, SIZE, SIZE));
    if (undo.current.length > UNDO) undo.current.shift();
    setCanUndo(true);
    const p = point(event);
    c.strokeStyle = c.fillStyle = erase ? PAPER : colour;
    c.lineWidth = erase ? size * 3 : size;
    c.lineCap = c.lineJoin = "round";
    c.beginPath();
    c.arc(p.x, p.y, c.lineWidth / 2, 0, Math.PI * 2);
    c.fill();
    stroke.current = { last: p, mid: p };
    setDrawn(true);
    setError("");
  };

  const onMove = (event) => {
    const s = stroke.current;
    if (!s || !event.isPrimary) return;
    const p = point(event);
    const mid = { x: (s.last.x + p.x) / 2, y: (s.last.y + p.y) / 2 };
    const c = ctx();
    c.beginPath();
    c.moveTo(s.mid.x, s.mid.y);
    c.quadraticCurveTo(s.last.x, s.last.y, mid.x, mid.y);
    c.stroke();
    s.last = p;
    s.mid = mid;
  };

  const onUp = () => (stroke.current = null);

  const stepBack = () => {
    const snap = undo.current.pop();
    if (snap) ctx().putImageData(snap, 0, 0);
    setCanUndo(undo.current.length > 0);
  };

  const clear = () => {
    undo.current.push(ctx().getImageData(0, 0, SIZE, SIZE));
    setCanUndo(true);
    blank();
    setDrawn(false);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!designsConfigured) return setError(t("doodles.closed"));
    if (!drawn) return setError(t("doodles.empty"));
    setStatus("sending");
    try {
      const blob = await new Promise((resolve, reject) => canvasRef.current.toBlob((b) => (b ? resolve(b) : reject(new Error())), "image/webp", 0.9));
      await submitDesign({ name, title: "", blob });
      setStatus("sent");
    } catch (err) {
      setStatus("error");
      setError(err.message || t("studio.send.error"));
    }
  };

  const again = () => {
    undo.current = [];
    setCanUndo(false);
    setDrawn(false);
    setStatus("idle");
  };

  return (
    <div ref={panelRef} className={styles.panel} role="dialog" aria-labelledby={`${id}-title`} dir="ltr">
      <header className={styles.head}>
        <div>
          <p id={`${id}-title`} className={styles.title}>
            {t("doodles.panel")}
          </p>
          <p className={styles.sub}>{t("doodles.panelSub")}</p>
        </div>
        <button type="button" className={styles.icon} onClick={onClose} aria-label={t("common.close")}>
          <Icon name="close" size={16} />
        </button>
      </header>

      {status === "sent" ? (
        <div className={styles.sent} role="status">
          <p>{t("doodles.sent")}</p>
          <button type="button" className={styles.pill} onClick={again}>
            {t("doodles.again")}
          </button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className={styles.tools}>
            <button type="button" className={cx(styles.pill, !erase && styles.on)} aria-pressed={!erase} onClick={() => setErase(false)}>
              {t("doodles.pen")}
            </button>
            <button type="button" className={cx(styles.pill, erase && styles.on)} aria-pressed={erase} onClick={() => setErase(true)}>
              {t("doodles.erase")}
            </button>
            <span className={styles.push} />
            <button type="button" className={styles.pill} onClick={stepBack} disabled={!canUndo}>
              {t("doodles.undo")}
            </button>
            <button type="button" className={styles.pill} onClick={clear} disabled={!drawn}>
              {t("doodles.clear")}
            </button>
          </div>

          <canvas
            ref={padRef}
            width={SIZE}
            height={SIZE}
            className={styles.pad}
            data-cursor="native"
            role="img"
            aria-label={t("doodles.pad")}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          />

          <div className={styles.tools}>
            {COLOURS.map((c, i) => (
              <button
                key={c}
                type="button"
                className={cx(styles.swatch, !erase && colour === c && styles.picked)}
                style={{ background: c }}
                aria-label={t("doodles.colour", { n: i + 1 })}
                aria-pressed={!erase && colour === c}
                onClick={() => {
                  setColour(c);
                  setErase(false);
                }}
              />
            ))}
            <span className={styles.push} />
            <input className={styles.size} type="range" min="2" max="24" step="1" value={size} onChange={(e) => setSize(Number(e.target.value))} aria-label={t("doodles.size")} />
          </div>

          <div className={styles.send}>
            <input className={styles.name} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("doodles.name")} aria-label={t("doodles.name")} maxLength={80} autoComplete="name" />
            <button type="submit" className={styles.submit} disabled={status === "sending"}>
              {status === "sending" ? t("doodles.sending") : t("doodles.submit")}
            </button>
          </div>
          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
