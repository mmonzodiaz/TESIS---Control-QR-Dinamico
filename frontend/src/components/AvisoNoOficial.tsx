/**
 * Aviso visible en todas las pantallas: el sistema no es oficial. Se parece a la app del Registro Civil a
 * propósito (para comparar), así que nadie debe confundirlo con ella ni tomar sus datos por reales.
 */
export function AvisoNoOficial({ className = "" }: { className?: string }) {
  // <footer>: fuera de <main> cuenta como región de la página (axe: «region»).
  return (
    <footer className={`text-[12px] leading-[18px] text-ink-2 ${className}`}>
      <p>
        <strong className="text-ink">Sistema no oficial.</strong> Prototipo desarrollado para una tesis de magíster del
        Departamento de Ciencias de la Computación de la Universidad de Chile, con fines de investigación. No pertenece al
        Registro Civil ni al Estado de Chile y no sirve como documento de identidad: la cédula, los datos y las personas son
        de demostración, y sus fotos fueron generadas por IA.
      </p>
    </footer>
  );
}
