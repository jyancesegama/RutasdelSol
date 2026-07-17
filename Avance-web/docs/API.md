# API REST V2

Base local:

```text
http://localhost:3000/api
```

## Public

| Method | Route | Purpose |
|---|---|---|
| GET | `/health` | Service health |
| GET | `/destinations` | Destination catalog |
| GET | `/destinations/:slug` | Destination detail |
| GET | `/promotions` | Destinations with direct discount |
| GET | `/campaigns` | Active campaigns and eligible destinations |
| POST | `/campaigns/validate` | Validate a public campaign |
| POST | `/auth/register` | Customer registration |
| POST | `/auth/login` | Authentication |
| POST | `/contact` | Contact message |

## Authenticated customer

Header:

```text
Authorization: Bearer TOKEN
```

| Method | Route | Purpose |
|---|---|---|
| GET | `/auth/me` | Current account |
| POST | `/discounts/validate` | Validate campaign or Club Sol voucher |
| POST | `/reservations` | Create a reservation with schedule and passengers |
| GET | `/reservations/mine` | Travel Wallet data |
| PATCH | `/reservations/:id/cancel` | Cancel an eligible reservation |
| POST | `/payments` | Record a reference payment and issue points |
| GET | `/payments/mine` | Customer payments |
| GET | `/loyalty/me` | Points, tier, movements, and rewards |
| POST | `/loyalty/redeem` | Redeem points for a voucher |
| GET | `/check-ins/seats` | Seat availability for a reservation |
| POST | `/check-ins` | Complete passenger check-in |
| GET | `/check-ins/mine` | Customer check-ins and passes |

## Administrator

| Method | Route | Purpose |
|---|---|---|
| GET | `/admin/summary` | Revenue, reservations, check-ins, campaigns, and points |
| GET | `/admin/reservations` | All reservations |
| PATCH | `/admin/reservations/:id` | Update reservation status |
| GET | `/admin/payments` | All payments |
| PATCH | `/admin/payments/:id` | Review payment and issue points |
| GET | `/admin/check-ins` | Check-ins, passengers, and seats |
| GET | `/admin/campaigns` | Campaign management |
| PATCH | `/admin/campaigns/:id` | Activate or pause a campaign |
| GET | `/admin/messages` | Contact messages |
| PATCH | `/admin/messages/:id` | Update message status |
| GET | `/admin/users` | User list |
| POST | `/admin/destinations` | Create destination |
| PUT | `/admin/destinations/:id` | Update destination |
| DELETE | `/admin/destinations/:id` | Archive destination |

## Main business rules

- Combined percentage discounts are capped at 35%.
- Club Sol vouchers are applied after percentage discounts.
- Points are issued only after payment approval.
- Approved reservations can check in within 90 days before departure.
- A seat cannot be assigned twice on the same destination and travel date.
- Every passenger receives an individual boarding code.
