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

**Works now (Express — share this until admin is redeployed):**

- **https://macforr.webiknows.cloud/api/investor/docs/postman**
- https://macforr.webiknows.cloud/api/corporate/docs/postman

After admin redeploy (Next serves/proxies without hanging):

- https://macforr.webiknows.cloud/api/docs/postman
- https://macforr.webiknows.cloud/api/docs/postman/info

On the server, admin `.env` must use loopback Express, not the public URL:

```env
AUTH_API_BASE_URL=http://127.0.0.1:5000/api
```

Using `https://macforr.webiknows.cloud/api` here causes a proxy loop and LiteSpeed "Request Timeout".

## Import in Postman

1. Open Postman → **Import**
2. Paste the download URL under **Link**, or download the JSON and use **File**
3. Set collection variable `baseUrl` to the API host if needed
