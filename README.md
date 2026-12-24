# Admin Dashboard

Full-stack admin dashboard to manage orders, products and customers, with a React frontend and a Node.js API.

**[View the live app](https://dashbord-admin-black.vercel.app)** (login required)

## Features

- Order, product and customer management from one interface
- Admin login with protected sessions
- Performance indicators
- Responsive interface

## Tech stack

| Part | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Material UI, Radix UI |
| Backend | Node.js HTTP API |
| Data | JSON storage, with a Supabase adapter in progress |
| Hosting | Vercel (frontend), Render (backend) |

## Getting started

```bash
git clone https://github.com/YassineM123/Dashbord_Admin.git
cd Dashbord_Admin
npm install
npm run dev
```

`npm run dev` starts the frontend and the backend together. Copy `.env.example` to `.env` and fill in your own values first.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the frontend and the backend |
| `npm run build` | Builds the frontend for production |
| `npm start` | Checks the production environment, then starts the backend |
| `npm run test:e2e` | Runs the end-to-end smoke test |

## Project structure

```text
src/       React frontend
backend/   Node.js API
scripts/   Test and utility scripts
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for the production setup.

## Author

[Yassine Mansour](https://github.com/YassineM123), full-stack and mobile developer.

## License

MIT License.
