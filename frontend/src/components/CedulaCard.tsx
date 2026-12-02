import { useMemo } from "react";
import { photoDataUrl, type IdentityCore } from "../credential";
import { documentDate } from "../documentDate";
import { formatRut } from "../rut";

function Field({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium text-ink-2">{label}</p>
      <p className={`truncate text-ink ${numeric ? "tnum text-[15px] font-bold" : "text-[17px] font-extrabold leading-tight"}`}>{value}</p>
    </div>
  );
}

/**
 * Las personas demo tienen rostros generados por IA (backend/scripts/fotos_demo/FUENTES.md), y el
 * prototipo no debe usar fotos reales: por eso toda foto lleva esta etiqueta, para que nadie la tome por
 * una persona real.
 */
export function AiPhotoBadge({ large = false }: { large?: boolean }) {
  return (
    <span
      className={`absolute left-1 top-1 rounded-full bg-accent font-bold leading-none text-white ${
        large ? "px-2 py-1 text-[12px]" : "px-1.5 py-0.5 text-[9px]"
      }`}
    >
      Imagen generada por IA
    </span>
  );
}

/**
 * La cédula digital con la proporción del carnet (ID-1, 85,6 × 54 mm) y los datos firmados. Fondo claro con una
 * franja arriba, como el carnet que muestra la app oficial; la franja dice que es simulado.
 */
export function CedulaCard({ identity, photo }: { identity: IdentityCore; photo: Uint8Array }) {
  const src = useMemo(() => photoDataUrl(photo), [photo]);
  return (
    <div className="cedula-fondo relative aspect-[85.6/54] w-full overflow-hidden rounded-[14px]">
      <div className="cedula-franja flex h-[34px] items-center justify-between px-4 text-[12px] font-bold text-ink">
        <p>Cédula digital</p>
        <p className="font-semibold">Registro Civil (simulado)</p>
      </div>
      <div className="flex h-[calc(100%-34px)] gap-4 px-4 pb-3.5 pt-3">
        <div className="relative aspect-[3/4] h-full shrink-0 overflow-hidden rounded-[6px] bg-white">
          <img src={src} alt={`Foto de ${identity.name}, generada por IA`} className="size-full object-cover" />
          <AiPhotoBadge />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
          <Field label="Nombre" value={identity.name} />
          <Field label="RUN" value={formatRut(identity.rut)} numeric />
          <Field label="Emisión" value={documentDate(identity.issuedAt)} numeric />
        </div>
      </div>
      <span className="absolute bottom-2.5 right-4 rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">Prototipo</span>
    </div>
  );
}
