import { useEffect, useRef, useState } from "react";
import { Delete } from "lucide-react";

interface PinPadProps {
  length: number;
  /** Se llama al completar los dígitos. Devuelve false si el PIN no sirvió (sacude los puntos). */
  onComplete: (pin: string) => Promise<boolean> | boolean;
  disabled?: boolean;
}

/** PIN como en la app oficial: puntos en un campo y teclado numérico (también acepta el teclado físico). */
export function PinPad({ length, onComplete, disabled = false }: PinPadProps) {
  const [digits, setDigits] = useState("");
  const [shake, setShake] = useState(false);
  const busyRef = useRef(false);

  async function press(key: string) {
    if (disabled || busyRef.current) return;
    if (key === "borrar") {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    if (digits.length >= length) return;
    const next = digits + key;
    setDigits(next);
    if (next.length === length) {
      busyRef.current = true;
      const ok = await onComplete(next);
      busyRef.current = false;
      setDigits("");
      if (!ok) {
        setShake(true);
        try {
          navigator.vibrate?.([80, 50, 80]);
        } catch {
          // opcional
        }
        setTimeout(() => setShake(false), 450);
      }
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (/^\d$/.test(e.key)) void press(e.key);
      else if (e.key === "Backspace") void press("borrar");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "borrar"];

  return (
    <>
      {/* Como en la app oficial: los puntos van dentro de un campo y el teclado numérico queda pegado abajo, de
          borde a borde, como el teclado del teléfono. La pantalla deja espacio abajo (PIN_PAD_SPACE). */}
      <div
        role="status"
        aria-label={`${digits.length} de ${length} dígitos ingresados`}
        className={`flex h-11 w-full items-center gap-3 rounded-[6px] border border-[#c9cbd3] bg-surface px-3.5 ${
          shake ? "motion-safe:animate-[pin-shake_.4s_ease-in-out]" : ""
        }`}
      >
        {Array.from({ length }, (_, i) => (
          <span key={i} className={`size-2.5 rounded-full transition-colors ${i < digits.length ? "bg-ink" : "bg-[#c9cbd3]"}`} />
        ))}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 bg-[#d1d4db] px-1.5 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5">
        <div className="mx-auto grid max-w-[480px] grid-cols-3 gap-1.5">
          {keys.map((key, i) =>
            key === "" ? (
              <span key={i} />
            ) : (
              <button
                key={i}
                type="button"
                onClick={() => void press(key)}
                disabled={disabled}
                aria-label={key === "borrar" ? "Borrar último dígito" : key}
                className={`tnum grid h-[48px] place-items-center rounded-[6px] text-[25px] font-normal text-ink transition-colors disabled:opacity-40 ${
                  key === "borrar"
                    ? "enabled:hover:bg-white/40 active:bg-white/60"
                    : "bg-surface shadow-[0_1px_0_rgba(0,0,0,.3)] enabled:hover:bg-[#f4f5f7] active:bg-[#b3b8c2]"
                }`}
              >
                {key === "borrar" ? <Delete className="size-6 text-ink" strokeWidth={1.75} /> : key}
              </button>
            ),
          )}
        </div>
      </div>
    </>
  );
}

/** Espacio que una pantalla con PinPad deja abajo para que el teclado fijo no tape su contenido. */
export const PIN_PAD_SPACE = "pb-[calc(236px+env(safe-area-inset-bottom))]";
