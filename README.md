# Project Export (XSite)

This project was generated using **XSite Website Builder**.

## Overview

This package contains:

- **Frontend**: Next.js application
- **Backend**: Strapi CMS instance

You can run and customize both parts independently.

---

## Project Structure

```
/frontend   → Next.js app
/backend    → Strapi CMS
/THIRD_PARTY_LICENSES
  └── strapi.txt
```

---

## Getting Started

### 1. Install dependencies

#### Frontend

```bash
cd frontend
pnpm install
```

#### Backend

```bash
cd backend
pnpm install
```

---

### 2. Run the project

#### Start Strapi backend

```bash
cd backend
pnpm develop
```

#### Start Next.js frontend

```bash
cd frontend
pnpm dev
```

---

## Environment Setup

Make sure to configure environment variables as needed:

- Backend: `.env` inside `/backend`
- Frontend: `.env.local` inside `/frontend`

---

## Customization

- Edit content via Strapi Admin Panel
- Modify UI in the Next.js frontend
- Extend components as needed

---

## License Notice

This project includes **Strapi** (https://strapi.io), licensed under the MIT License.
See `/THIRD_PARTY_LICENSES/strapi.txt` for full license details.

---

## Notes

- This project uses the **Strapi Community Edition**
- Enterprise features are not included
- Ensure proper environment configuration before deploying

---

## Support

For issues related to this generated project, contact your project provider.

---
