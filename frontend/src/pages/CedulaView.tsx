import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Link } from "react-router-dom";
import { ChevronDown, HelpCircle, IdCard, Info, Loader2, Lock, MapPin, Nfc, QrCode, ScanLine, Sun, X } from "lucide-react";
import { api, type PublicEvent } from "../api";
import { AvisoNoOficial } from "../components/AvisoNoOficial";
import { AiPhotoBadge, CedulaCard } from "../components/CedulaCard";
import { documentDate } from "../documentDate";
import { PIN_PAD_SPACE, PinPad } from "../components/PinPad";
import { buildQr, photoDataUrl } from "../credential";
import { formatRut } from "../rut";
import {
  clearPinAttempts,
  loadPinAttempts,
  openWallet,
  PIN_LENGTH,
  registerPinFailure,
  serverNow,
  WrongPinError,
  type SealedWallet,
  type UnlockedWallet,
} from "../wallet";

// Cada cuánto se renueva el QR. Coincide con QR_TTL_SECONDS de los lectores (docs/ttl-justification.md).
const QR_REFRESH_SECONDS = 45;

/** Tarjeta de información que se despliega: ícono, título y contenido. */
function InfoCard({
  icon,
  title,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <div className="info-card">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="info-icon">{icon}</span>
        <span className="flex-1 text-[15px] font-bold text-ink">{title}</span>
        <ChevronDown className={`size-5 shrink-0 text-ink-3 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="space-y-2.5 px-4 pb-4 text-[15px] leading-6 text-ink-2">{children}</div>}
    </div>
  );
}

// Onboarding informativo para el arquetipo "Mayoría desinformada activa" (47 % de la muestra):
// personas digitalmente capaces que nunca oyeron hablar del mecanismo, dispuestas a usarlo si
// entienden cómo funciona (Anexo A.2). Se muestra expandido solo la primera vez de cada navegador:
// queda marcado como visto al mostrarlo, no al cerrarlo.
const QUE_ES_ESTO_KEY = "control-acceso-que-es-esto-visto";

export function QueEsEstoPanel() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(QUE_ES_ESTO_KEY) !== "1";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(QUE_ES_ESTO_KEY, "1");
    } catch {
      // localStorage puede fallar (modo privado); no es crítico
    }
  }, []);

  return (
    <InfoCard icon={<Info className="size-[18px]" />} title="Qué es esto y para qué sirve" open={open} onToggle={() => setOpen((v) => !v)}>
      <p>
        El QR de tu carnet físico es siempre el mismo: una foto o fotocopia sirve igual que el original. Este código lo genera
        tu teléfono y dura unos segundos. Lleva tu foto, nombre y RUN firmados por el Registro Civil y cifrados: solo un lector
        autorizado puede verlos.
      </p>
      <p>
        Cambia cada {QR_REFRESH_SECONDS} segundos y sirve una sola vez. Una captura de tu pantalla no le sirve a nadie, y si otra
        persona lo muestra, el guardia ve tu foto, no la suya.
      </p>
    </InfoCard>
  );
}

// Mensajería comparativa explícita para el arquetipo "Escéptico" (11 %): cree que esto equivale a
// una clave como ClaveÚnica y no percibe valor diferencial (Anexo A.2).
export function DiferenciaClavePanel() {
  const [open, setOpen] = useState(false);
  return (
    <InfoCard
      icon={<HelpCircle className="size-[18px]" />}
      title="¿En qué se diferencia de una clave o contraseña?"
      open={open}
      onToggle={() => setOpen((v) => !v)}
    >
      <p>
        Una clave, como la ClaveÚnica, te identifica ante un sistema para hacer trámites en línea. Este QR acredita tu identidad
        en persona, ante quien te escanea (por ejemplo, en la entrada de un estadio), y deja de servir apenas se usa o pasan unos
        segundos. No reemplaza tu clave: resuelve otro problema.
      </p>
    </InfoCard>
  );
}

function formatEventDate(value: string) {
  // El backend guarda UTC sin zona.
  return new Date(`${value}Z`).toLocaleDateString("es-CL", { day: "numeric", month: "long", year: "numeric" });
}

type AcceptedEvents = { kind: "loading" } | { kind: "error" } | { kind: "ok"; events: PublicEvent[] };

// Para el arquetipo "Adoptante potencial informado" (25 %): dispuesto a usarla, pero no sabe dónde le
// sirve (Anexo A.2: "mostrar dónde se acepta hoy"), y para la barrera del rechazo institucional. Se
// consulta solo al abrir el panel: la cédula no necesita hablar con el recinto para funcionar (ADR-13).
export function DondeSeAceptaPanel() {
  const [open, setOpen] = useState(false);
  const [accepted, setAccepted] = useState<AcceptedEvents | null>(null);

  function load() {
    setAccepted({ kind: "loading" });
    api
      .publicEvents()
      .then((events) => setAccepted({ kind: "ok", events }))
      .catch(() => setAccepted({ kind: "error" }));
  }

  function toggle() {
    if (!open && accepted?.kind !== "ok") load();
    setOpen((v) => !v);
  }

  return (
    <InfoCard icon={<MapPin className="size-[18px]" />} title="Dónde puedes usarla" open={open} onToggle={toggle}>
      {accepted?.kind === "loading" && (
        <p role="status" className="flex items-center gap-2">
          <Loader2 className="size-4 animate-spin" /> Buscando eventos…
        </p>
      )}
      {accepted?.kind === "error" && (
        <div role="alert">
          <p>No se pudo cargar la lista. Tu cédula funciona igual: esto solo es informativo.</p>
          <button type="button" onClick={load} className="btn-link mt-1.5">
            Reintentar
          </button>
        </div>
      )}
      {accepted?.kind === "ok" && accepted.events.length === 0 && <p>Por ahora no hay eventos con fila de cédula digital.</p>}
      {accepted?.kind === "ok" && accepted.events.length > 0 && (
        <>
          <p>Eventos de este prototipo con fila de cédula digital:</p>
          <ul className="flex flex-col gap-2">
            {accepted.events.map((event) => (
              <li key={`${event.name}-${event.starts_at}`} className="rounded-[12px] bg-paper px-3 py-2.5">
                <span className="font-bold text-ink">{event.name}</span>
                {event.starts_at && <span className="block text-[14px]">{formatEventDate(event.starts_at)}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="text-[14px] leading-5">
        Tu carnet físico sigue sirviendo: quien no use la cédula digital entra por la fila normal. Al consultar esta lista no se
        envía tu RUN ni tu cédula.
      </p>
    </InfoCard>
  );
}

/**
 * Antes de cada QR se vuelve a pedir el PIN: si alguien toma el teléfono con la cédula abierta, no puede
 * mostrar un código sin saberlo. Comparte el contador de intentos y el bloqueo con la pantalla de ingreso.
 */
function PinGate({ sealed, onConfirmed, onCancel }: { sealed: SealedWallet; onConfirmed: () => void; onCancel: () => void }) {
  const [attempts, setAttempts] = useState(loadPinAttempts);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lockedFor = Math.max(0, Math.ceil((attempts.lockedUntil - now) / 1000));

  useEffect(() => {
    if (!attempts.lockedUntil) return;
    const interval = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(interval);
  }, [attempts.lockedUntil]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  async function check(pin: string) {
    setBusy(true);
    setError(null);
    try {
      await openWallet(pin, sealed);
      clearPinAttempts();
      onConfirmed();
      return true;
    } catch (err) {
      if (!(err instanceof WrongPinError)) throw err;
      const next = registerPinFailure(attempts);
      setAttempts(next);
      setNow(Date.now());
      setError(next.lockedUntil ? "Demasiados intentos. Espera un minuto." : "PIN incorrecto. Inténtalo de nuevo.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="pin-gate-title" className="fixed inset-0 z-50 flex flex-col bg-bar">
      <SheetHeader onClose={onCancel} closeLabel="Cancelar" />
      <div className={`flex flex-1 flex-col items-center overflow-y-auto rounded-t-[22px] bg-white px-5 pt-6 ${PIN_PAD_SPACE}`}>
        <div className="flex w-full max-w-[420px] flex-col items-center">
          {/* Como «Confirmar PIN» en la app oficial: título a la izquierda, una indicación y el PIN. */}
          <h2 id="pin-gate-title" className="w-full text-[23px] font-bold leading-[1.25] text-ink">
            Confirma tu PIN
          </h2>
          <p className="mt-1.5 w-full text-[14px] leading-5 text-ink-2">Para mostrar tu código QR, que se renueva cada {QR_REFRESH_SECONDS} segundos.</p>
          <div className="mt-4 w-full">
            {lockedFor > 0 ? (
              <p role="status" className="notice notice-warn py-4 text-center font-bold">
                Bloqueado por seguridad. Intenta de nuevo en {lockedFor} s.
              </p>
            ) : (
              <PinPad length={PIN_LENGTH} onComplete={check} disabled={busy} />
            )}
          </div>
          {busy && (
            <p className="mt-3 flex items-center gap-2 text-[14px] text-ink-2">
              <Loader2 className="size-4 animate-spin" /> Verificando…
            </p>
          )}
          {error && (
            <p role="alert" className="notice notice-error mt-4 w-full">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** Barra azul de «Compartir identidad» (confirmar el PIN y el QR): el título, el aviso y el botón para salir. */
function SheetHeader({ onClose, closeLabel }: { onClose: () => void; closeLabel: string }) {
  return (
    <div className="flex items-center gap-3 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] text-white">
      <span className="size-11 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-center leading-tight">
        <p className="text-[17px] font-semibold">Compartir identidad</p>
        <p className="text-[12px] font-medium">Sistema no oficial · prototipo de tesis</p>
      </div>
      <button type="button" onClick={onClose} aria-label={closeLabel} className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 hover:bg-white/25">
        <X className="size-5" />
      </button>
    </div>
  );
}

/** Cuenta regresiva circular: se entiende de un vistazo cuánto le queda al código. */
function Countdown({ secondsLeft }: { secondsLeft: number }) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative size-[76px]" aria-hidden>
      <svg viewBox="0 0 76 76" className="size-full -rotate-90">
        <circle cx="38" cy="38" r={radius} fill="none" stroke="var(--color-tint)" strokeWidth="7" />
        <circle
          cx="38"
          cy="38"
          r={radius}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - secondsLeft / QR_REFRESH_SECONDS)}
          className="transition-[stroke-dashoffset] duration-300 ease-linear motion-reduce:transition-none"
        />
      </svg>
      <span className="tnum absolute inset-0 grid place-items-center text-[20px] font-extrabold text-ink">{secondsLeft}</span>
    </div>
  );
}

/** QR a pantalla completa, con renovación automática. Así lo lee mejor una cámara o una pistola. */
function QrScreen({ wallet, onClose }: { wallet: UnlockedWallet; onClose: () => void }) {
  const [qrValue, setQrValue] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(QR_REFRESH_SECONDS);
  const expiresAtRef = useRef(0);
  const photo = useMemo(() => photoDataUrl(wallet.credential.photo), [wallet]);

  function renew() {
    // Sin conexión: todo lo necesario está en el teléfono (cédula y clave desbloqueadas con el PIN).
    setQrValue(
      buildQr({
        credential: wallet.credential,
        deviceSecret: wallet.deviceSecret,
        verifierPublic: wallet.verifierPublic,
        issuedAt: serverNow(),
      }),
    );
    expiresAtRef.current = Date.now() + QR_REFRESH_SECONDS * 1000;
    setSecondsLeft(QR_REFRESH_SECONDS);
  }

  useEffect(() => {
    renew();
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((expiresAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) renew();
    }, 250);
    // Pantalla encendida mientras se muestra el QR (si el navegador lo permite).
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock
      ?.request("screen")
      .then((l) => (lock = l))
      .catch(() => {});
    return () => {
      clearInterval(interval);
      void lock?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Misma disposición que «Compartir identidad» en la app oficial: fondo azul, una hoja blanca con la foto
  // arriba, una indicación y el QR abajo. El QR del prototipo es denso (≈1750 caracteres), así que conserva
  // casi todo el alto disponible.
  return (
    <div role="dialog" aria-modal="true" aria-label="Compartir identidad" className="fixed inset-0 z-50 flex flex-col bg-bar">
      <SheetHeader onClose={onClose} closeLabel="Cerrar QR" />

      <div className="flex flex-1 flex-col items-center gap-2.5 overflow-y-auto rounded-t-[22px] bg-white px-[18px] pb-[max(16px,env(safe-area-inset-bottom))] pt-[18px]">
        {/* Foto grande, como en la app oficial, con una franja oscura abajo que lleva el nombre y el RUN. */}
        <figure className="relative flex h-[min(22vh,260px)] w-full max-w-[400px] shrink-0 justify-center overflow-hidden rounded-[6px] border border-[#cfd7e2] bg-gradient-to-b from-[#e5eaf1] to-[#d3dbe6]">
          <img src={photo} alt={`Foto de ${wallet.identity.name}, generada por IA`} className="aspect-square h-full object-cover" />
          <AiPhotoBadge large />
          <figcaption className="absolute inset-x-0 bottom-0 bg-ink/85 px-2 py-1.5 text-center leading-tight text-white">
            <span className="block truncate text-[13px] font-extrabold">{wallet.identity.name}</span>
            <span className="tnum block text-[12px] font-medium text-white/85">RUN {formatRut(wallet.identity.rut)}</span>
          </figcaption>
        </figure>
        <p className="max-w-[320px] text-center text-[15.5px] leading-snug text-ink">Ubica este código frente al lector del guardia para entrar.</p>
        <div className="aspect-square w-full max-w-[min(88vw,40vh)] shrink-0">
          {qrValue && <QRCodeSVG value={qrValue} size={600} level="L" title="Código QR de tu cédula" className="h-auto w-full" />}
        </div>
        <div className="flex items-center gap-3">
          <Countdown secondsLeft={secondsLeft} />
          <p className="max-w-[200px] text-[15px] font-medium leading-snug text-ink-2">
            Se renueva en <span className="tnum font-extrabold text-ink">{secondsLeft}</span> s. Sirve una sola vez.
          </p>
        </div>
        <p className="flex items-center justify-center gap-2 text-[14px] font-medium text-ink-2">
          <Sun className="size-4" /> Sube el brillo al máximo para que se lea mejor.
        </p>
      </div>
    </div>
  );
}

type Section = "cedula" | "info";

/**
 * Barra de pestañas flotante, como la de la app oficial, pero solo con destinos que existen en el prototipo:
 * la cédula, la información (qué es y dónde se acepta) y el ingreso del personal que verifica.
 */
function TabBar({ section, onSection }: { section: Section; onSection: (s: Section) => void }) {
  const tab = "flex w-[104px] flex-col items-center gap-1 rounded-[18px] py-1.5 text-[12px] font-medium";
  const on = `${tab} bg-[#fbe8e7] text-[#c2352b]`;
  const off = `${tab} text-ink-2 hover:text-ink`;
  return (
    <nav
      aria-label="Secciones"
      className="mx-auto mt-3 flex h-[68px] max-w-[420px] items-center justify-around rounded-[24px] bg-white px-2 shadow-[0_2px_14px_rgba(20,30,60,.10)]"
    >
      <button type="button" onClick={() => onSection("cedula")} aria-current={section === "cedula" ? "page" : undefined} className={section === "cedula" ? on : off}>
        <IdCard className="size-[22px]" aria-hidden />
        Mi cédula
      </button>
      <button type="button" onClick={() => onSection("info")} aria-current={section === "info" ? "page" : undefined} className={section === "info" ? on : off}>
        <Info className="size-[22px]" aria-hidden />
        Información
      </button>
      <Link to="/login" className={off}>
        <ScanLine className="size-[22px]" aria-hidden />
        Personal
      </Link>
    </nav>
  );
}

function DataRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-line">
      <dt className="text-ink">{label}</dt>
      <dd className="font-semibold text-ink">{children}</dd>
    </div>
  );
}

/** La cédula abierta: el estado, el documento y el acceso al QR, que se genera sin conexión tras confirmar el PIN. */
export function CedulaView({ wallet, sealed, onLock }: { wallet: UnlockedWallet; sealed: SealedWallet; onLock: () => void }) {
  const [stage, setStage] = useState<"home" | "pin" | "qr">("home");
  const [section, setSection] = useState<Section>("cedula");

  function showSection(next: Section) {
    setSection(next);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="flex w-full flex-col">
      {section === "cedula" ? (
        // Disposición de la app oficial: el título y la fecha, el carnet, sus datos en filas y «Compartir identidad»
        // abajo, sobre la barra de pestañas. Solo se muestran datos que trae la cédula del prototipo (no tiene
        // vencimiento ni número de documento).
        <>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-[-.01em] text-ink">Cédula de Identidad</h1>
          <p className="tnum mt-1 text-[14px] text-ink-2">Última actualización el {documentDate(wallet.identity.issuedAt)}</p>
          <div className="mt-4">
            <CedulaCard identity={wallet.identity} photo={wallet.credential.photo} />
          </div>
          <dl className="mt-5 text-[15.5px]">
            <DataRow label="Fecha de emisión">
              <span className="tnum">{documentDate(wallet.identity.issuedAt)}</span>
            </DataRow>
            <DataRow label="RUN">
              <span className="tnum">{formatRut(wallet.identity.rut)}</span>
            </DataRow>
            <DataRow label="Estado">
              <span className="inline-flex items-center gap-2 text-ok">
                <span className="size-2 rounded-full bg-ok" aria-hidden /> Activa
              </span>
            </DataRow>
          </dl>
        </>
      ) : (
        <>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-[-.01em] text-ink">Información</h1>
          <p className="mt-1 text-[14px] leading-5 text-ink-2">
            Al compartir te pediremos tu PIN. El código funciona sin conexión y solo este teléfono puede generarlo.
          </p>
          <div className="mt-5 flex flex-col gap-3">
            <QueEsEstoPanel />
            <DondeSeAceptaPanel />
            <DiferenciaClavePanel />
          </div>
          <AvisoNoOficial className="mt-6" />
        </>
      )}

      {/* Abajo, fijos: compartir y bloquear (en la pestaña de la cédula) y las pestañas. El degradado evita que el
          texto que pasa por detrás se cruce con los botones. */}
      <div className="fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-paper via-paper/95 to-transparent px-3.5 pb-[max(16px,env(safe-area-inset-bottom))] pt-8">
        {section === "cedula" && (
          <div className="mx-auto flex max-w-[392px] items-center gap-3.5 px-1.5">
            <button
              onClick={() => setStage("pin")}
              className="flex h-[58px] min-w-0 flex-1 items-center gap-3.5 rounded-full bg-brand pl-1.5 pr-5 text-[17px] font-semibold text-white shadow-cta hover:bg-brand-strong"
            >
              <span className="flex size-[46px] shrink-0 items-center justify-center rounded-full bg-white text-brand" aria-hidden>
                <QrCode className="size-[22px]" />
                <Nfc className="-ml-0.5 size-4" />
              </span>
              Compartir identidad
            </button>
            <button
              onClick={onLock}
              aria-label="Bloquear"
              title="Bloquear"
              className="grid size-[58px] shrink-0 place-items-center rounded-full border-2 border-brand bg-white text-brand hover:bg-tint"
            >
              <Lock className="size-6" />
            </button>
          </div>
        )}
        <TabBar section={section} onSection={showSection} />
      </div>

      {stage === "pin" && <PinGate sealed={sealed} onConfirmed={() => setStage("qr")} onCancel={() => setStage("home")} />}
      {stage === "qr" && <QrScreen wallet={wallet} onClose={() => setStage("home")} />}
    </div>
  );
}
