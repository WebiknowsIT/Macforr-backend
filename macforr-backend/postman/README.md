# Postman collection

Latest Macforr Backend API collection for frontend / mobile developers.

## Share these links (no auth)

| Purpose | URL |
|--------|-----|
| **Download (recommended)** | `{host}/api/docs/postman` |
| Metadata (updated time, size) | `{host}/api/docs/postman/info` |

### Local (Express)

- http://localhost:5000/api/docs/postman
- http://localhost:5000/api/docs/postman/info

### Live

After backend + admin deploy:

- **https://macforr.webiknows.cloud/api/docs/postman**
- https://macforr.webiknows.cloud/api/docs/postman/info

Direct Express fallbacks (if `/api/docs` is not routed yet):

- https://macforr.webiknows.cloud/api/investor/docs/postman
- https://macforr.webiknows.cloud/api/corporate/docs/postman

## Import in Postman

1. Open Postman → **Import**
2. Paste the download URL under **Link**, or download the JSON and use **File**
3. Set collection variable `baseUrl` to the API host if needed
