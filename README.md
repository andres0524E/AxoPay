# AxoPay — Control de Deudas, Tarjetas y Flujo Semanal

Aplicación web estática diseñada para gestionar tus ciclos mensuales de tarjetas (**BBVA** y **Nu**), suscripciones fijas, compras a meses sin intereses (**MSI**), compras del mes, abono rápido de `$500`, guardadito y tu **meta de apartado semanal** junto con un control aislado de **gastos en efectivo**.

## Funciones principales

- **Pulso semanal y Pista de semanas**: Calcula cuánto debes apartar esta semana y cuánto te queda libre de tu ingreso semanal (`$1,300 MXN` editable). Si una semana apartas más, menos o te la saltas, recalcula automáticamente las semanas restantes.
- **Cuenta abierta en vivo**: Muestra paso a paso la suma de suscripciones (con botón rápido para abonar `-$500` o no), MSI, compras del mes, ingresos/gastos extra y tu **guardadito** opcional.
- **Tarjetas físicas BBVA y Nu**: Fechas de corte y pago, días restantes y desglose por tarjeta con logos vectoriales oficiales.
- **Logos oficiales de servicios y plataformas**: Netflix, Gemini, AT&T, Apple Music, iCloud y Steam (ideal para compras de videojuegos a meses o del mes).
- **Meses sin intereses (MSI) y cierre de ciclo**: Medidores segmentados (`8/12`, `4/6`, etc.) con botón de `+1 pago` y asistente para **cerrar el ciclo y avanzar al siguiente mes**, archivando el historial.
- **Confirmación de borrado**: Ventana de confirmación antes de eliminar cualquier suscripción, compra, movimiento extra o gasto en efectivo.
- **Efectivo aislado**: Registro rápido en 2 toques (o tecla `E`) para saber en qué gastas tu efectivo sin alterar el cálculo de tus deudas de tarjetas.
- **100% privada y respaldable**: Todos los datos viven en `localStorage` de tu navegador con exportación e importación en JSON.

## Desarrollo local

```bash
npm install
npm run dev
```

Pruebas y compilación:

```bash
npm test
npm run build
```

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube este proyecto a la rama `main`:
   ```bash
   git init
   git add .
   git commit -m "Inicializar AxoPay"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/TU-REPO.git
   git push -u origin main
   ```
2. En GitHub, ve a **Settings → Pages**.
3. En **Build and deployment → Source**, selecciona **GitHub Actions**.
4. Cada `git push` a `main` compilará y publicará la web automáticamente mediante `.github/workflows/deploy.yml` (con rutas relativas `base: './'`, compatible también con Vercel, Netlify o Cloudflare Pages).
