# Postman collection download

Always serves this file as a downloadable JSON for Postman Import:

`macforr-backend/postman/Macforr-Backend.postman_collection.json`

## Download URLs (no auth)

| Environment | Download link |
|-------------|---------------|
| **Live (use this)** | https://macforr.webiknows.cloud/api/investor/docs/postman |
| Live (alias) | https://macforr.webiknows.cloud/api/corporate/docs/postman |
| Local Express | http://localhost:5000/api/docs/postman |
| Local Express | http://localhost:5000/api/investor/docs/postman |

## Biometric / Devices (Investor & Corporate)

Same paths under `/api/investor` and `/api/corporate`:

| Method | Path | Auth |
|--------|------|------|
| POST | `/devices/register` | Bearer |
| GET | `/devices` | Bearer |
| PUT | `/devices/:deviceId` | Bearer |
| DELETE | `/devices/:deviceId` | Bearer |
| POST | `/devices/challenge` | Public |
| POST | `/devices/biometric-login` | Public |

App flow: login with MPIN/OTP → register device (+ optional publicKey) → next open use Face ID to unlock key/token → biometric-login.

## Import in Postman

1. **Link:** Postman → Import → Link → paste the download URL  
2. **File:** open the URL in a browser → saves `Macforr-Backend.postman_collection.json` → Import → File
