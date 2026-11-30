# Assessment Portal Frontend

Next.js App Router application for assessment administrators and students.

## Requirements

- Node.js 24 or later
- npm 11 or later
- The backend running at `http://localhost:5000`

## Configure and run

From this directory:

```powershell
npm.cmd ci
Copy-Item .env.example .env.local
```

Set the `NEXT_PUBLIC_FIREBASE_*` values in `.env.local` to the Firebase web-app
configuration for the same development project used by the backend. Set
`NEXT_PUBLIC_API_BASE_URL=http://localhost:5000`.

Run the development server:

```powershell
npm.cmd run dev
```

Open `http://localhost:3000`. To verify the optimized production build:

```powershell
npm.cmd run build
```

## Manual checks

- Open the student page and confirm the join form renders.
- Sign in through the admin flow and verify the OTP step when email is configured.
- Create an assessment, add questions, and check the waiting-room/live pages.
- Join the assessment in a separate browser window, answer questions, submit,
  and verify the result page.

Use test accounts and a development Firebase project. Values prefixed with
`NEXT_PUBLIC_` are exposed to the browser; never put private keys or service
account credentials in this file.
