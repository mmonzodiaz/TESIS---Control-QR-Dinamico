# Resultados del modelo de colas (generado)

Generado por `backend/scripts/queue_model.py`. No editar a mano. Metodo y supuestos en `docs/queue-model.md`.

## Supuestos

- Llegadas en hora punta: 5.0 personas/s (18,000/h), Poisson; 45 filas con guardia
- Tiempo humano de servicio (leer QR + verificacion visual), **igual en ambas modalidades**: 8.0 s, CV 0.5 — **supuesto**
- Latencia del servidor sumada al QR dinamico (medida, `load-test.json`):
  - realista 27 ms (media con 1 escaner concurrente),
  - estres 314 ms (peor media, servidor saturado),
  - cota 1150 ms (peor p95 aplicado a todas las validaciones)

## 1. Costo en la fila de la validacion en linea

Espera media en cola Wq (s) y personas esperando por fila Lq, por tiempo humano de servicio.

| Servicio humano (s) | ρ carnet | Carnet fisico Wq / Lq | QR dinamico realista Wq / Lq | QR dinamico estres Wq / Lq | QR dinamico cota Wq / Lq | Filas extra para igualar (cota) |
|---:|---:|---:|---:|---:|---:|---:|
| 6.0 | 0.67 | 7.5 / 0.8 | 7.6 / 0.8 | 9.3 / 1.0 | 17.3 / 1.9 | 13 |
| 7.0 | 0.78 | 15.3 / 1.7 | 15.6 / 1.7 | 19.8 / 2.2 | 48.8 / 5.4 | 10 |
| 8.0 | 0.89 | 40.0 / 4.4 | 41.4 / 4.6 | 62.9 / 7.0 | inestable / inestable | 8 |
| 8.5 | 0.94 | 90.3 / 10.0 | 96.1 / 10.7 | 260.6 / 29.0 | inestable / inestable | 7 |

## 2. Capacidad del servidor

Demanda en punta: 5.0 validaciones/s. Capacidad medida (peor nivel): 23.5 ingresos/s → utilizacion **21%**.

## 3. Validacion: Pollaczek-Khinchine vs. simulacion

Recursion de Lindley, servicio Gamma, 200,000 personas por fila, semilla 20260925.

| Caso | Wq analitico (s) | Wq simulado (s) | Diferencia |
|---|---:|---:|---:|
| Carnet fisico (8 s) | 40.00 | 39.69 | -0.8% |
| QR dinamico, cota (8 s + p95) | inestable | 20780.35 | +nan% |
| Fila cedula digital (5% de adopcion) | 3.36 | 3.40 | +1.1% |
| Fila cedula digital (30% de adopcion) | 4.66 | 4.77 | +2.4% |

## 4. Fila de cedula digital (preferente, incentivo a la adopcion)

Mismo tiempo humano en ambas filas (8 s; la digital suma la latencia realista): la verificacion no es mas rapida, es mas dificil de falsear. A la fila digital se le asigna el minimo de filas que deja su espera bajo 5 s; el resto atiende al publico general. Linea base (todas normales): 40.0 s de espera.

| Adopcion digital | Filas digitales (proporcional) | Espera fila digital (s) / personas | Espera fila normal (s) / personas | Filas extra para que la normal no empeore |
|---:|---:|---:|---:|---:|
| 2% | 2 (1) | 3.4 / 0.2 | 51.6 / 5.9 | 2 |
| 5% | 5 (2) | 3.4 / 0.2 | 95.0 / 11.3 | 3 |
| 10% | 9 (4) | 4.0 / 0.2 | inestable / inestable | 5 |
| 20% | 17 (9) | 4.5 / 0.3 | inestable / inestable | 8 |
| 30% | 25 (14) | 4.7 / 0.3 | inestable / inestable | 12 |
