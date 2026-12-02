import type { ReactNode } from "react";

const TONES = {
  brand: "bg-brand",
  ok: "bg-ok",
  bad: "bg-bad",
};

/**
 * Ícono blanco en un círculo de color lleno, como el visto verde de «¡Felicitaciones!» en la activación de la app
 * oficial. Encabeza las pantallas de estado de la cédula (lg) o acompaña una confirmación breve (sm).
 */
export function RoundIcon({ tone = "brand", size = "lg", children }: { tone?: keyof typeof TONES; size?: "sm" | "lg"; children: ReactNode }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full text-white ${size === "lg" ? "size-16" : "size-10"} ${TONES[tone]}`} aria-hidden>
      {children}
    </span>
  );
}
