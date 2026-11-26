# Resultados de la prueba de carga (generado)

Generado por `backend/scripts/load_test.py` el 2026-11-26T18:06:27+00:00. No editar a mano.

- Plataforma: Windows 11 / Python 3.13.14 / Intel64 Family 6 Model 151 Stepping 2, GenuineIntel
- Montaje: 1 proceso uvicorn, SQLite en disco, cliente httpx asincrono en la misma maquina
- Entradas por nivel: 400; cada QR se escanea desde 2 filas a la vez (800 solicitudes por nivel)

| Concurrencia (guardias) | Solicitudes/s | Ingresos/s | Cliente media (ms) | Cliente p50 / p95 / p99 (ms) | Servidor p50 / p95 (ms) | Errores | Dobles concesiones | Titulares validos no admitidos |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 54.1 | 27.1 | 27.07 | 26.27 / 32.06 / 35.57 | 7.76 / 18.31 | 0 de 800 | 0 | 0 de 400 |
| 2 | 47.1 | 23.5 | 66.56 | 61.47 / 109.41 / 158.95 | 35.9 / 79.5 | 0 de 800 | 0 | 0 de 400 |
| 4 | 53.9 | 27.0 | 102.02 | 62.89 / 203.3 / 1160.12 | 48.87 / 188.52 | 0 de 800 | 0 | 0 de 400 |
| 8 | 51.6 | 25.8 | 193.75 | 82.73 / 617.34 / 2689.56 | 64.56 / 602.21 | 0 de 800 | 0 | 0 de 400 |
| 16 | 61.8 | 30.9 | 313.73 | 118.0 / 1150.01 / 4049.38 | 7.38 / 502.44 | 0 de 800 | 0 | 0 de 400 |

Cada QR es de un titular valido: lo correcto es exactamente una concesion. *Dobles concesiones*
mide la seguridad (uso unico, ADR-8); *titulares validos no admitidos* mide la disponibilidad
(ninguno de los dos escaneos del QR concedio acceso, tipicamente por errores de SQLite bajo
saturacion; en la puerta, el guardia volveria a escanear).
