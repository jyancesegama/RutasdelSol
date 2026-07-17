# Matriz de trazabilidad sugerida

| Requirement | Issue | Branch | Main files | Evidence |
|---|---|---|---|---|
| Responsive catalog | `#1` | `feature/catalogo-destinos` | `public/js/app.js`, `public/css/styles.css` | Search and filters |
| Authentication | `#2` | `feature/autenticacion` | `src/auth.js`, `src/app.js` | Login with roles |
| Reservation flow | `#3` | `feature/reservas` | `src/app.js`, `public/js/app.js` | Unique code and total |
| Reference payments | `#4` | `feature/pagos-referenciales` | `src/app.js`, `public/js/app.js` | Card, Yape, transfer |
| Campaign engine | `#5` | `feature/campanas-promocionales` | `src/app.js`, `src/seed.js`, `public/js/app.js` | Code validation and discount |
| Club Sol loyalty | `#6` | `feature/programa-fidelizacion` | `src/app.js`, `public/js/app.js` | Points, tiers, rewards |
| Digital check-in | `#7` | `feature/checkin-digital` | `src/app.js`, `public/js/app.js` | Passenger and seat validation |
| Boarding passes | `#8` | `feature/pases-abordar` | `public/js/app.js`, `public/css/styles.css` | Printable passenger passes |
| Customer Travel Wallet | `#9` | `feature/travel-wallet` | `public/js/app.js` | End-to-end trip progress |
| Admin dashboard | `#10` | `feature/panel-administrativo` | `src/app.js`, `public/js/app.js` | Metrics and management |
| Automated tests | `#11` | `feature/integracion-continua` | `tests/`, `.github/workflows/ci.yml` | Green workflow |
| Container deployment | `#12` | `feature/docker-deployment` | `Dockerfile`, `docker-compose.yml` | Running container |

Para evidenciar el curso, cada issue debe cerrarse mediante un pull request o commit relacionado. Los commits pueden usar referencias como `Closes #7`.
