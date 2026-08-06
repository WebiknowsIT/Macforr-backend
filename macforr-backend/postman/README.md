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

Info (metadata only, not the collection):

- https://macforr.webiknows.cloud/api/investor/docs/postman/info

## Import in Postman

1. **Link:** Postman → Import → Link → paste the download URL  
2. **File:** open the URL in a browser → saves `Macforr-Backend.postman_collection.json` → Import → File

Response headers:

- `Content-Type: application/json`
- `Content-Disposition: attachment; filename="Macforr-Backend.postman_collection.json"`
